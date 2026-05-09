// storage.js
// Swappable backend. Default: localStorage (works offline, no server needed).
// To sync between two phones, swap to Supabase (see instructions in README).

const PREFIX = 'us_app_';

const storage = {
  async get(key) {
    try {
      const val = localStorage.getItem(PREFIX + key);
      return val ? { value: val } : null;
    } catch {
      return null;
    }
  },

  async set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, value);
      return { value };
    } catch {
      return null;
    }
  },

  async delete(key) {
    try {
      localStorage.removeItem(PREFIX + key);
      return { deleted: true };
    } catch {
      return null;
    }
  },

  async list(prefix = '') {
    try {
      const keys = Object.keys(localStorage)
        .filter(k => k.startsWith(PREFIX + prefix))
        .map(k => k.slice(PREFIX.length));
      return { keys };
    } catch {
      return { keys: [] };
    }
  }
};

export default storage;
