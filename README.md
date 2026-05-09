# us. — relationship check-in app

A PWA (Progressive Web App) for couples to share daily mood check-ins.

## Quick start

```bash
npm install
npm start
```

## Deploy (5 min, free)

### Option A — Vercel (recommended)
```bash
npm install -g vercel
npm run build
vercel --prod
```
You'll get a URL like `https://us-app-xyz.vercel.app`.
Both of you open that URL on your phones and tap "Add to Home Screen".

### Option B — Netlify
```bash
npm run build
# Drag the `build/` folder to https://app.netlify.com/drop
```

---

## Storage options

### Default: localStorage only
Works out of the box. Data stays on **each phone separately**.
The couple code links you conceptually but data is not synced between devices.
Good for: testing, or if you only use one shared phone.

### For real cross-phone sync: Supabase (free tier, 5 min setup)

1. Create a free project at https://supabase.com

2. Run this SQL in **SQL Editor**:
```sql
create table kv_store (
  key text primary key,
  value text not null,
  updated_at timestamptz default now()
);
alter table kv_store enable row level security;
create policy "public read write" on kv_store
  for all using (true) with check (true);
```

3. Go to **Settings → API** and copy your project URL and anon key.

4. Open `src/supabaseStorage.js` and fill in:
```js
const SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';
```

5. In `src/App.jsx`, swap the import at the top:
```js
// change this:
import storage from './storage';
// to this:
import storage from './supabaseStorage';
```

6. Redeploy. Now both phones read/write the same database.

---

## Install on phones

### iPhone
1. Open your deployed URL in **Safari**
2. Tap the **Share** button (box with arrow)
3. Tap **"Add to Home Screen"**
4. Tap **Add**

### Android
1. Open your deployed URL in **Chrome**
2. Tap the **three-dot menu**
3. Tap **"Add to Home Screen"** or **"Install app"**

---

## App structure

```
src/
  App.jsx            — full app (login, check-in, home, history, SOS)
  storage.js         — localStorage adapter
  supabaseStorage.js — Supabase adapter (for cross-phone sync)
  index.js           — entry point + service worker registration
public/
  manifest.json      — PWA manifest (icons, theme, display mode)
  sw.js              — service worker (offline support)
  index.html         — HTML shell
```

## Customise

- **Needs lists** — edit `NEEDS_YOU` / `NEEDS_HER` in `App.jsx`
- **Moods** — edit the `MOODS` array
- **SOS steps** — edit `SOS_STEPS`
- **Colors** — `#AFA9EC` (him/purple), `#5DCAA5` (her/teal)
- **App name** — update `manifest.json` and `<title>` in `index.html`
