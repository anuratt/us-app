import { useState, useEffect, useCallback } from "react";
import storage from "./storage";
// For real cross-phone sync, swap the line above with:
// import storage from "./supabaseStorage";

// ─── Constants ───────────────────────────────────────────────────────────────

const MOODS = [
  { icon: "😔", label: "low",   val: 0, color: "#F09595" },
  { icon: "😐", label: "okay",  val: 1, color: "#EF9F27" },
  { icon: "🙂", label: "good",  val: 2, color: "#97C459" },
  { icon: "😊", label: "great", val: 3, color: "#5DCAA5" },
  { icon: "🥰", label: "loved", val: 4, color: "#AFA9EC" },
];

const NEEDS_YOU = [
  "just to be heard", "physical touch", "quality time",
  "some space too", "reassurance", "nothing specific",
];
const NEEDS_HER = [
  "space to decompress", "no pressure today", "closeness",
  "acts of care", "patience", "nothing specific",
];

const GRATITUDE_PROMPTS = [
  "Something small she did today...",
  "A moment I felt close to her...",
  "Something I don't say enough...",
  "A quality I really admire in her...",
];

const SOS_STEPS = [
  {
    badge: "right now", color: "#F09595",
    title: "Call a pause",
    body: "Either person says 'pause' — no justification needed. This is not rejection. It's protecting the relationship.",
    quote: '"I need a pause. I\'m not going anywhere. I want to work through this with you. Can we come back to it at [time]?"',
    action: "We called the pause →",
  },
  {
    badge: "during pause", color: "#AFA9EC",
    title: "Regulate separately",
    body: "Do something physical — walk, breathe, cold water. Write what you're feeling (not what they did). Don't text. Trust the return time.",
    quote: "Reminder: silence is not abandonment. They are coming back. You agreed on a time.",
    action: "Pause is done →",
  },
  {
    badge: "reconnect", color: "#5DCAA5",
    title: "Soft startup — reconnect first",
    body: "Before any words, reconnect physically — a hug, eye contact, sitting close. 60 seconds before talking. Then:",
    quote: '"I felt [feeling] when [situation]. What I need is [specific thing]. What was going on for you?"',
    action: "We talked it through →",
  },
  {
    badge: "repair", color: "#EF9F27",
    title: "End with your repair ritual",
    body: "Every resolved conflict ends the same way. A specific hug, making tea, saying 'we're okay' — whatever you agree on. The ritual tells both nervous systems: it's safe now.",
    quote: null,
    action: "We're okay — reset ✓",
  },
];

// ─── Tiny style helpers ───────────────────────────────────────────────────────

const S = {
  app: {
    minHeight: "100vh",
    background: "linear-gradient(135deg,#0f0f1a 0%,#1a1025 50%,#0d1a18 100%)",
    fontFamily: "'DM Sans',system-ui,sans-serif",
    color: "#fff",
  },
  card: {
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 16,
    padding: "1.25rem",
    marginBottom: "1rem",
  },
};

// ─── Reusable components ──────────────────────────────────────────────────────

function Avatar({ name, color, size = 40 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: color + "33", border: `1.5px solid ${color}55`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.32, fontWeight: 600, color, flexShrink: 0,
    }}>
      {name ? name.slice(0, 2).toUpperCase() : "??"}
    </div>
  );
}

function Label({ children }) {
  return (
    <div style={{
      fontSize: 11, fontWeight: 600, letterSpacing: "0.08em",
      color: "#888", textTransform: "uppercase", marginBottom: 8,
    }}>
      {children}
    </div>
  );
}

function Card({ children, style }) {
  return <div style={{ ...S.card, ...style }}>{children}</div>;
}

function Btn({ children, onClick, primary, full, small, disabled, color }) {
  const bg = primary ? (color || "rgba(175,169,236,0.2)") : "transparent";
  const border = primary ? (color ? color + "66" : "rgba(175,169,236,0.4)") : "rgba(255,255,255,0.15)";
  const textColor = primary ? (color ? "#fff" : "#AFA9EC") : "rgba(255,255,255,0.7)";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: small ? "6px 14px" : "9px 18px",
        fontSize: small ? 12 : 13,
        borderRadius: 10,
        border: `1px solid ${border}`,
        background: bg,
        cursor: disabled ? "not-allowed" : "pointer",
        color: textColor,
        fontWeight: 500,
        width: full ? "100%" : "auto",
        opacity: disabled ? 0.5 : 1,
        transition: "all 0.15s",
        fontFamily: "inherit",
      }}
    >
      {children}
    </button>
  );
}

function MoodBadge({ mood, small }) {
  if (mood === undefined || mood === null || mood < 0)
    return <span style={{ fontSize: 13, color: "#888" }}>—</span>;
  const m = MOODS[mood];
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      background: m.color + "22", border: `1px solid ${m.color}44`,
      borderRadius: 20, padding: small ? "2px 8px" : "4px 12px",
      fontSize: small ? 12 : 13, color: m.color, fontWeight: 500,
    }}>
      {m.icon} {m.label}
    </span>
  );
}

function TimeAgo({ ts }) {
  if (!ts) return null;
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  const str = days > 0 ? `${days}d ago` : hrs > 0 ? `${hrs}h ago` : mins > 0 ? `${mins}m ago` : "just now";
  return <span style={{ fontSize: 11, color: "#666" }}>{str}</span>;
}

function inp(style) {
  return {
    width: "100%", padding: "9px 12px", borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.15)",
    background: "rgba(255,255,255,0.06)", color: "#fff",
    fontSize: 14, fontFamily: "inherit", outline: "none",
    ...style,
  };
}

function isToday(entry) {
  return entry && new Date(entry.ts).toDateString() === new Date().toDateString();
}

// ─── Login ────────────────────────────────────────────────────────────────────

function LoginScreen({ onLogin }) {
  const [who, setWho] = useState(null);
  const [name, setName] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [coupleCode, setCoupleCode] = useState("");
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const ME_COLOR = "#AFA9EC";
  const HER_COLOR = "#5DCAA5";

  async function proceed() {
    if (!name.trim()) { setError("Please enter your name"); return; }
    if (!coupleCode.trim()) { setError("Please enter a couple code"); return; }
    setLoading(true);
    setError("");
    const code = coupleCode.trim().toLowerCase().replace(/\s+/g, "-");
    const profile = {
      name: name.trim(), who, color: who === "you" ? ME_COLOR : HER_COLOR,
      coupleCode: code, partnerName: partnerName.trim(),
      partnerWho: who === "you" ? "her" : "you",
    };
    try {
      await storage.set(`couple:${code}:${who}`, JSON.stringify(profile));
      // Persist login
      localStorage.setItem("us_app_session", JSON.stringify(profile));
      onLogin(profile);
    } catch (e) {
      setError("Something went wrong. Try again.");
    }
    setLoading(false);
  }

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center",
      justifyContent: "center", padding: "2rem",
    }}>
      <div style={{ maxWidth: 420, width: "100%" }}>
        <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
          <div style={{ fontSize: 36, fontWeight: 600, marginBottom: 8 }}>us.</div>
          <div style={{ fontSize: 14, color: "#888" }}>your shared relationship space</div>
        </div>

        <Card>
          {step === 1 ? (
            <>
              <Label>who are you?</Label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: "1rem" }}>
                {[["you", "💜", "Him", ME_COLOR], ["her", "💚", "Her", HER_COLOR]].map(([w, emoji, label, col]) => (
                  <button
                    key={w}
                    onClick={() => setWho(w)}
                    style={{
                      padding: "1rem", borderRadius: 12, cursor: "pointer",
                      border: `2px solid ${who === w ? col : "rgba(255,255,255,0.1)"}`,
                      background: who === w ? col + "22" : "transparent",
                      color: who === w ? col : "rgba(255,255,255,0.6)",
                      fontFamily: "inherit", fontSize: 14, fontWeight: 500,
                      display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                    }}
                  >
                    <span style={{ fontSize: 28 }}>{emoji}</span>
                    {label}
                  </button>
                ))}
              </div>
              {error && <div style={{ fontSize: 12, color: "#F09595", marginBottom: 8 }}>{error}</div>}
              <Btn full primary onClick={() => {
                if (!who) { setError("Pick one first"); return; }
                setError(""); setStep(2);
              }}>Continue →</Btn>
            </>
          ) : (
            <>
              <Label>set up your space</Label>
              {[
                ["Your name", name, setName, who === "you" ? "e.g. Aarav" : "e.g. Priya"],
                ["Partner's name", partnerName, setPartnerName, "e.g. Priya"],
              ].map(([label, val, set, ph]) => (
                <div key={label} style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 13, color: "#aaa", marginBottom: 6 }}>{label}</div>
                  <input value={val} onChange={e => set(e.target.value)} placeholder={ph} style={inp()} />
                </div>
              ))}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, color: "#aaa", marginBottom: 4 }}>Couple code</div>
                <div style={{ fontSize: 11, color: "#666", marginBottom: 6 }}>
                  Make up any code and share it with your partner — e.g. "sunflower-2024"
                </div>
                <input
                  value={coupleCode}
                  onChange={e => setCoupleCode(e.target.value)}
                  placeholder="your-couple-code"
                  style={inp()}
                />
              </div>
              {error && <div style={{ fontSize: 12, color: "#F09595", marginBottom: 8 }}>{error}</div>}
              <div style={{ display: "flex", gap: 8 }}>
                <Btn onClick={() => setStep(1)}>← Back</Btn>
                <Btn primary full onClick={proceed} disabled={loading}>
                  {loading ? "Saving..." : "Enter our space →"}
                </Btn>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

// ─── Check-in ─────────────────────────────────────────────────────────────────

function CheckInScreen({ user, onDone }) {
  const [mood, setMood] = useState(-1);
  const [needs, setNeeds] = useState([]);
  const [note, setNote] = useState("");
  const [gratitude, setGratitude] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const needsList = user.who === "you" ? NEEDS_YOU : NEEDS_HER;
  const gp = GRATITUDE_PROMPTS[new Date().getDay() % GRATITUDE_PROMPTS.length];

  function toggleNeed(n) {
    setNeeds(prev => prev.includes(n) ? prev.filter(x => x !== n) : [...prev, n]);
  }

  async function save() {
    if (mood < 0) return;
    setSaving(true);
    const entry = {
      mood, needs, note: note.trim(), gratitude: gratitude.trim(),
      who: user.who, name: user.name, ts: Date.now(),
      date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    };
    const key = `couple:${user.coupleCode}:checkin:${user.who}`;
    const histKey = `couple:${user.coupleCode}:history:${user.who}`;
    try {
      await storage.set(key, JSON.stringify(entry));
      let hist = [];
      try { const r = await storage.get(histKey); if (r) hist = JSON.parse(r.value); } catch {}
      hist.unshift(entry);
      if (hist.length > 14) hist = hist.slice(0, 14);
      await storage.set(histKey, JSON.stringify(hist));
    } catch {}
    setSaving(false);
    setDone(true);
    setTimeout(onDone, 1500);
  }

  if (done) return (
    <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>✓</div>
      <div style={{ fontSize: 18, color: "#AFA9EC", fontWeight: 600 }}>Check-in saved</div>
      <div style={{ fontSize: 13, color: "#888", marginTop: 6 }}>Your partner can now see how you're doing</div>
    </div>
  );

  return (
    <div style={{ paddingBottom: "2rem" }}>
      <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>How are you today?</div>
      <div style={{ fontSize: 13, color: "#888", marginBottom: "1.25rem" }}>
        Your partner will see this when they open the app.
      </div>

      <Card>
        <Label>your mood right now</Label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {MOODS.map(m => (
            <button
              key={m.val}
              onClick={() => setMood(m.val)}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                padding: "10px 14px", borderRadius: 12,
                border: `2px solid ${mood === m.val ? m.color : "rgba(255,255,255,0.1)"}`,
                background: mood === m.val ? m.color + "22" : "transparent",
                cursor: "pointer", fontFamily: "inherit", minWidth: 58,
              }}
            >
              <span style={{ fontSize: 22 }}>{m.icon}</span>
              <span style={{ fontSize: 11, color: mood === m.val ? m.color : "#888", fontWeight: 500 }}>
                {m.label}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <Label>what do you need today?</Label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {needsList.map(n => (
            <button
              key={n}
              onClick={() => toggleNeed(n)}
              style={{
                padding: "6px 12px", borderRadius: 20, fontSize: 12, fontFamily: "inherit",
                border: `1px solid ${needs.includes(n) ? user.color + "88" : "rgba(255,255,255,0.12)"}`,
                background: needs.includes(n) ? user.color + "22" : "transparent",
                cursor: "pointer", color: needs.includes(n) ? user.color : "#aaa", fontWeight: 500,
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <Label>anything on your mind?</Label>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Optional — something you want them to know today..."
          rows={3}
          style={inp({ resize: "vertical", lineHeight: 1.5, padding: "10px 12px" })}
        />
      </Card>

      <Card>
        <Label>one thing you appreciate about them</Label>
        <div style={{ fontSize: 12, color: "#666", marginBottom: 8 }}>{gp}</div>
        <textarea
          value={gratitude}
          onChange={e => setGratitude(e.target.value)}
          placeholder="Something specific, not just 'they're great'..."
          rows={2}
          style={inp({ resize: "vertical", lineHeight: 1.5, padding: "10px 12px" })}
        />
      </Card>

      <Btn full primary onClick={save} disabled={mood < 0 || saving} color={user.color}>
        {saving ? "Saving..." : mood < 0 ? "Pick a mood first" : "Share with partner →"}
      </Btn>
    </div>
  );
}

// ─── Partner card ─────────────────────────────────────────────────────────────

function PartnerCard({ user, partnerEntry, loading }) {
  const PARTNER_COLOR = user.who === "you" ? "#5DCAA5" : "#AFA9EC";
  const partnerLabel = user.partnerName || (user.who === "you" ? "Her" : "Him");

  if (loading) return <Card><div style={{ fontSize: 13, color: "#666" }}>Loading...</div></Card>;

  if (!partnerEntry) return (
    <Card>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
        <Avatar name={partnerLabel} color={PARTNER_COLOR} />
        <div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{partnerLabel}</div>
          <div style={{ fontSize: 12, color: "#666" }}>hasn't checked in yet</div>
        </div>
      </div>
      <div style={{ fontSize: 13, color: "#555", fontStyle: "italic" }}>
        Once they check in, you'll see their mood, needs, and note here.
      </div>
    </Card>
  );

  return (
    <Card style={{ border: `1px solid ${PARTNER_COLOR}33` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1rem" }}>
        <Avatar name={partnerEntry.name || partnerLabel} color={PARTNER_COLOR} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{partnerEntry.name || partnerLabel}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <MoodBadge mood={partnerEntry.mood} small />
            <TimeAgo ts={partnerEntry.ts} />
          </div>
        </div>
      </div>
      {partnerEntry.needs?.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: "#666", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>needs today</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {partnerEntry.needs.map(n => (
              <span key={n} style={{
                fontSize: 12, padding: "3px 10px", borderRadius: 20,
                background: PARTNER_COLOR + "22", border: `1px solid ${PARTNER_COLOR}44`, color: PARTNER_COLOR,
              }}>{n}</span>
            ))}
          </div>
        </div>
      )}
      {partnerEntry.note && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: "#666", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>on their mind</div>
          <div style={{
            fontSize: 13, color: "rgba(255,255,255,0.8)", fontStyle: "italic",
            lineHeight: 1.6, background: "rgba(255,255,255,0.04)", padding: "10px 12px", borderRadius: 10,
          }}>"{partnerEntry.note}"</div>
        </div>
      )}
      {partnerEntry.gratitude && (
        <div>
          <div style={{ fontSize: 11, color: "#666", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>grateful for you because</div>
          <div style={{
            fontSize: 13, color: PARTNER_COLOR, fontStyle: "italic",
            lineHeight: 1.6, background: PARTNER_COLOR + "11", padding: "10px 12px", borderRadius: 10,
          }}>"{partnerEntry.gratitude}"</div>
        </div>
      )}
    </Card>
  );
}

// ─── History tab ──────────────────────────────────────────────────────────────

function HistoryRow({ entry, color }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
      <span style={{ fontSize: 18 }}>{MOODS[entry.mood]?.icon || "?"}</span>
      <div style={{ flex: 1 }}>
        {entry.needs?.length > 0 && <div style={{ fontSize: 11, color: "#777" }}>{entry.needs.join(", ")}</div>}
        {entry.gratitude && <div style={{ fontSize: 12, color: color + "cc", fontStyle: "italic", marginTop: 2 }}>"{entry.gratitude}"</div>}
      </div>
      <div style={{ textAlign: "right" }}>
        <div style={{ fontSize: 11, color: "#555" }}>{entry.date}</div>
        <MoodBadge mood={entry.mood} small />
      </div>
    </div>
  );
}

// ─── SOS tab ──────────────────────────────────────────────────────────────────

function SOSTab({ partnerEntry, PARTNER_COLOR, partnerLabel }) {
  const [step, setStep] = useState(0);

  if (step >= SOS_STEPS.length) return (
    <Card style={{ textAlign: "center", padding: "2rem" }}>
      <div style={{ fontSize: 32, marginBottom: 10 }}>✓</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: "#5DCAA5", marginBottom: 6 }}>You made it through</div>
      <div style={{ fontSize: 13, color: "#888", marginBottom: "1.25rem" }}>
        Every time you do this instead of fighting, you're rewiring the pattern.
      </div>
      <Btn onClick={() => setStep(0)}>Start over</Btn>
    </Card>
  );

  const s = SOS_STEPS[step];

  return (
    <div>
      {partnerEntry && (
        <Card style={{ marginBottom: "1rem", border: `1px solid ${PARTNER_COLOR}33` }}>
          <div style={{ fontSize: 11, color: "#666", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            {partnerLabel} is feeling
          </div>
          <MoodBadge mood={partnerEntry.mood} />
          {partnerEntry.note && (
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", fontStyle: "italic", marginTop: 6 }}>
              "{partnerEntry.note}"
            </div>
          )}
        </Card>
      )}

      <div style={{ display: "flex", gap: 6, marginBottom: "1.25rem" }}>
        {SOS_STEPS.map((_, i) => (
          <div key={i} style={{
            flex: 1, height: 3, borderRadius: 2,
            background: i <= step ? s.color : "rgba(255,255,255,0.1)",
            transition: "background 0.3s",
          }} />
        ))}
      </div>

      <Card style={{ border: `1px solid ${s.color}33` }}>
        <span style={{
          fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20,
          background: s.color + "22", color: s.color, textTransform: "uppercase", letterSpacing: "0.06em",
        }}>{s.badge}</span>
        <div style={{ fontSize: 16, fontWeight: 600, color: "#fff", margin: "12px 0 8px" }}>{s.title}</div>
        <div style={{ fontSize: 13, color: "#aaa", lineHeight: 1.6, marginBottom: s.quote ? 12 : 0 }}>{s.body}</div>
        {s.quote && (
          <div style={{
            fontSize: 13, color: "rgba(255,255,255,0.85)", fontStyle: "italic", lineHeight: 1.6,
            background: "rgba(255,255,255,0.05)", padding: "10px 14px",
            borderLeft: `2px solid ${s.color}`, borderRadius: "0 10px 10px 0",
          }}>{s.quote}</div>
        )}
      </Card>

      <div style={{ display: "flex", gap: 8 }}>
        {step > 0 && <Btn onClick={() => setStep(step - 1)}>← Back</Btn>}
        <Btn full primary onClick={() => setStep(step + 1)} color={s.color}>{s.action}</Btn>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("home");
  const [myEntry, setMyEntry] = useState(null);
  const [partnerEntry, setPartnerEntry] = useState(null);
  const [myHistory, setMyHistory] = useState([]);
  const [partnerHistory, setPartnerHistory] = useState([]);
  const [loadingPartner, setLoadingPartner] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  // Restore session
  useEffect(() => {
    try {
      const saved = localStorage.getItem("us_app_session");
      if (saved) setUser(JSON.parse(saved));
    } catch {}
  }, []);

  const partnerWho = user?.who === "you" ? "her" : "you";

  const loadData = useCallback(async (u = user) => {
    if (!u) return;
    const pw = u.who === "you" ? "her" : "you";
    setLoadingPartner(true);
    try {
      const [myR, partnerR, myHR, partnerHR] = await Promise.allSettled([
        storage.get(`couple:${u.coupleCode}:checkin:${u.who}`),
        storage.get(`couple:${u.coupleCode}:checkin:${pw}`),
        storage.get(`couple:${u.coupleCode}:history:${u.who}`),
        storage.get(`couple:${u.coupleCode}:history:${pw}`),
      ]);
      if (myR.status === "fulfilled" && myR.value) setMyEntry(JSON.parse(myR.value.value));
      if (partnerR.status === "fulfilled" && partnerR.value) setPartnerEntry(JSON.parse(partnerR.value.value));
      if (myHR.status === "fulfilled" && myHR.value) setMyHistory(JSON.parse(myHR.value.value));
      if (partnerHR.status === "fulfilled" && partnerHR.value) setPartnerHistory(JSON.parse(partnerHR.value.value));
    } catch {}
    setLoadingPartner(false);
  }, [user]);

  useEffect(() => { if (user) loadData(user); }, [user]); // eslint-disable-line

  function handleLogin(u) { setUser(u); }

  if (!user) return (
    <div style={S.app}><LoginScreen onLogin={handleLogin} /></div>
  );

  const PARTNER_COLOR = user.who === "you" ? "#5DCAA5" : "#AFA9EC";
  const partnerLabel = user.partnerName || (user.who === "you" ? "Her" : "Him");
  const TODAY = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const TABS = [
    { id: "home", icon: "🏠", label: "Home" },
    { id: "history", icon: "📊", label: "History" },
    { id: "sos", icon: "⚡", label: "SOS" },
  ];

  return (
    <div style={S.app}>
      {/* Header */}
      <div style={{ padding: "1.25rem 1.25rem 0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>us.</div>
          <div style={{ fontSize: 11, color: "#555" }}>{TODAY}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: user.color }}>{user.name}</div>
            <div style={{ fontSize: 11, color: "#555" }}>code: {user.coupleCode}</div>
          </div>
          <Avatar name={user.name} color={user.color} size={36} />
        </div>
      </div>

      {/* Nav */}
      <div style={{
        display: "flex", gap: 4, padding: "1rem 1.25rem 0",
        borderBottom: "1px solid rgba(255,255,255,0.06)", marginBottom: "1.25rem", alignItems: "center",
      }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              display: "flex", alignItems: "center", gap: 5,
              padding: "6px 14px", borderRadius: "10px 10px 0 0",
              border: "none", background: tab === t.id ? "rgba(255,255,255,0.08)" : "transparent",
              cursor: "pointer", color: tab === t.id ? "#fff" : "#666",
              fontSize: 13, fontWeight: tab === t.id ? 500 : 400,
              borderBottom: `2px solid ${tab === t.id ? user.color : "transparent"}`,
              fontFamily: "inherit",
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
        <button
          onClick={() => loadData(user)}
          style={{ marginLeft: "auto", background: "transparent", border: "none", color: "#555", cursor: "pointer", fontSize: 18 }}
          title="Refresh"
        >↻</button>
        <button
          onClick={() => { localStorage.removeItem("us_app_session"); setUser(null); }}
          style={{ background: "transparent", border: "none", color: "#444", cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}
        >sign out</button>
      </div>

      {/* Content */}
      <div style={{ padding: "0 1.25rem 2rem" }}>

        {tab === "home" && (
          <div>
            <Label>{partnerLabel}'s check-in</Label>
            <PartnerCard
              user={user}
              partnerEntry={isToday(partnerEntry) ? partnerEntry : null}
              loading={loadingPartner}
            />
            <Label>your check-in</Label>
            {isToday(myEntry) && !checkingIn ? (
              <Card style={{ border: `1px solid ${user.color}33` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "0.75rem" }}>
                  <Avatar name={user.name} color={user.color} />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{user.name}</div>
                    <MoodBadge mood={myEntry.mood} small />
                  </div>
                </div>
                {myEntry.needs?.length > 0 && (
                  <div style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: 11, color: "#666", marginBottom: 4, textTransform: "uppercase" }}>you need</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {myEntry.needs.map(n => (
                        <span key={n} style={{ fontSize: 12, padding: "3px 10px", borderRadius: 20, background: user.color + "22", border: `1px solid ${user.color}44`, color: user.color }}>{n}</span>
                      ))}
                    </div>
                  </div>
                )}
                {myEntry.note && <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", fontStyle: "italic", marginBottom: 8 }}>"{myEntry.note}"</div>}
                {myEntry.gratitude && <div style={{ fontSize: 13, color: user.color, fontStyle: "italic" }}>Grateful: "{myEntry.gratitude}"</div>}
                <div style={{ marginTop: 12 }}>
                  <Btn small onClick={() => setCheckingIn(true)}>Update check-in</Btn>
                </div>
              </Card>
            ) : checkingIn ? (
              <CheckInScreen user={user} onDone={() => { setCheckingIn(false); loadData(user); }} />
            ) : (
              <Card>
                <div style={{ fontSize: 14, color: "#888", marginBottom: 12 }}>
                  You haven't checked in today yet. {partnerLabel} can't see how you're feeling.
                </div>
                <Btn full primary onClick={() => setCheckingIn(true)} color={user.color}>Do today's check-in →</Btn>
              </Card>
            )}
          </div>
        )}

        {tab === "history" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: "1rem" }}>
              <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "1rem", textAlign: "center" }}>
                <div style={{ fontSize: 26, fontWeight: 600, color: user.color }}>{myHistory.length}</div>
                <div style={{ fontSize: 11, color: "#666" }}>your check-ins</div>
              </div>
              <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "1rem", textAlign: "center" }}>
                <div style={{ fontSize: 26, fontWeight: 600, color: PARTNER_COLOR }}>{partnerHistory.length}</div>
                <div style={{ fontSize: 11, color: "#666" }}>{partnerLabel}'s check-ins</div>
              </div>
            </div>

            <Label>your recent moods</Label>
            <Card>
              {myHistory.length === 0
                ? <div style={{ fontSize: 13, color: "#666" }}>No history yet.</div>
                : myHistory.slice(0, 7).map((e, i) => <HistoryRow key={i} entry={e} color={user.color} />)
              }
            </Card>

            <Label>{partnerLabel}'s recent moods</Label>
            <Card>
              {partnerHistory.length === 0
                ? <div style={{ fontSize: 13, color: "#666" }}>{partnerLabel} hasn't checked in yet.</div>
                : partnerHistory.slice(0, 7).map((e, i) => <HistoryRow key={i} entry={e} color={PARTNER_COLOR} />)
              }
            </Card>

            {(myHistory.length > 0 || partnerHistory.length > 0) && (
              <>
                <Label>gratitude wall</Label>
                <Card>
                  {[...myHistory, ...partnerHistory]
                    .filter(e => e.gratitude)
                    .sort((a, b) => b.ts - a.ts)
                    .slice(0, 10)
                    .map((e, i) => (
                      <div key={i} style={{ padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                        <div style={{ fontSize: 11, color: e.who === user.who ? user.color : PARTNER_COLOR, marginBottom: 3, textTransform: "uppercase", letterSpacing: "0.04em" }}>{e.name}</div>
                        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.8)", fontStyle: "italic" }}>"{e.gratitude}"</div>
                        <div style={{ fontSize: 11, color: "#555", marginTop: 2 }}>{e.date}</div>
                      </div>
                    ))
                  }
                </Card>
              </>
            )}
          </div>
        )}

        {tab === "sos" && (
          <SOSTab
            partnerEntry={isToday(partnerEntry) ? partnerEntry : null}
            PARTNER_COLOR={PARTNER_COLOR}
            partnerLabel={partnerLabel}
          />
        )}
      </div>
    </div>
  );
}
