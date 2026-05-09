// supabaseStorage.js
// Drop-in replacement for storage.js that syncs between both phones in real time.
//
// SETUP (5 min):
// 1. Create a free project at https://supabase.com
// 2. Run this SQL in the Supabase SQL editor:
//
//    create table kv_store (
//      key text primary key,
//      value text not null,
//      updated_at timestamptz default now()
//    );
//    alter table kv_store enable row level security;
//    create policy "public read write" on kv_store for all using (true) with check (true);
//
// 3. Copy your project URL and anon key from Settings → API
// 4. Replace the two constants below
// 5. In src/App.js, change:
//      import storage from './storage';
//    to:
//      import storage from './supabaseStorage';

const SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';

const headers = {
  'Content-Type': 'application/json',
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  Prefer: 'resolution=merge-duplicates',
};

const TABLE = `${SUPABASE_URL}/rest/v1/kv_store`;

const storage = {
  async get(key) {
    const res = await fetch(`${TABLE}?key=eq.${encodeURIComponent(key)}&select=value`, { headers });
    const rows = await res.json();
    return rows.length ? { value: rows[0].value } : null;
  },

  async set(key, value) {
    await fetch(TABLE, {
      method: 'POST',
      headers,
      body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
    });
    return { value };
  },

  async delete(key) {
    await fetch(`${TABLE}?key=eq.${encodeURIComponent(key)}`, { method: 'DELETE', headers });
    return { deleted: true };
  },

  async list(prefix = '') {
    const res = await fetch(`${TABLE}?key=like.${encodeURIComponent(prefix + '%')}&select=key`, { headers });
    const rows = await res.json();
    return { keys: rows.map(r => r.key) };
  },
};

export default storage;
