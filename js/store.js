// Everything lives in this phone's browser storage. Nothing is sent anywhere except feed requests to your relay.
import { DEFAULT_COMPETITORS, DEFAULT_TOPICS } from './sources.js';

const KEYS = { edition: 'dp.edition', saved: 'dp.saved', settings: 'dp.settings', read: 'dp.read' };

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const DEFAULT_SETTINGS = {
  relayUrl: '',
  competitors: DEFAULT_COMPETITORS,
  topics: DEFAULT_TOPICS,
  disabledSources: [],
  hiddenPublishers: ['Wisevoter', 'Crypto Briefing', 'TradingView', 'Superpower Daily', 'Dealroom'],
  customSources: [],
  theme: 'system',
  style: 'classic',
};

export const store = {
  getSettings: () => ({ ...DEFAULT_SETTINGS, ...load(KEYS.settings, {}) }),
  setSettings: (patch) => save(KEYS.settings, { ...store.getSettings(), ...patch }),

  // The current edition stays exactly as it is until you tap Refresh.
  getEdition: () => load(KEYS.edition, null),
  setEdition: (ed) => save(KEYS.edition, ed),

  getSaved: () => load(KEYS.saved, []),
  isSaved: (id) => store.getSaved().some((s) => s.id === id),
  toggleSaved(item) {
    const list = store.getSaved();
    const i = list.findIndex((s) => s.id === item.id);
    if (i >= 0) list.splice(i, 1);
    else list.unshift({ ...item, savedAt: Date.now(), done: false });
    save(KEYS.saved, list);
    return i < 0;
  },
  markSavedDone(id, done) {
    const list = store.getSaved().map((s) => (s.id === id ? { ...s, done } : s));
    save(KEYS.saved, list);
  },
  setSaved: (list) => save(KEYS.saved, list),

  getRead: () => new Set(load(KEYS.read, [])),
  markRead(id) {
    const read = [...store.getRead()];
    if (!read.includes(id)) read.push(id);
    save(KEYS.read, read.slice(-1500));
  },
};
