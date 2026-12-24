// The saved progress: localStorage's one store, the settings and preferences in it, and their migrations.
import { DEFAULT_SETTINGS, STORAGE_KEY } from './state.js';

// ---------- storage ----------

// The parsed store is cached: progress is read on every card, and re-parsing thousands of items
// each time would add up. Another tab writing the store drops the cache (the storage event).
let storeCache = null;
let listsOfCache = null; // listsOf: each word's lists, rebuilt after any save
export const cachedListsOf = (build) => (listsOfCache ||= build());
window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) storeCache = listsOfCache = null; });

export function loadStore() {
  if (!storeCache) {
    try {
      storeCache = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      storeCache = {};
    }
  }
  return storeCache;
}

export function saveStore(store) {
  storeCache = store;
  listsOfCache = null;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function getPreferences() {
  const store = loadStore();
  return store.prefs || { currentDeckId: null };
}

export function setPreferences(prefs) {
  const store = loadStore();
  store.prefs = { ...(store.prefs || {}), ...prefs };
  saveStore(store);
}

export function getSettings() {
  const store = loadStore();
  return { ...DEFAULT_SETTINGS, ...(store.settings || {}) };
}
// Move on after a right answer: one switch for the app (2026-12-20, the user's call). Stories and Tones had one each
// (storyAutoNext, toneAutoNext): settings saved before then, here or in a backup from any earlier version, have only
// those, so with no autoNext either of them off is off. Read here, not moved once by a migration, so an old backup
// loaded later still counts. setAutoNext writes the old two as well, for an older app that loads a newer file.
export function autoNextOn() {
  const s = loadStore().settings || {};
  return typeof s.autoNext === 'boolean' ? s.autoNext : s.storyAutoNext !== false && s.toneAutoNext !== false;
}
export const setAutoNext = (on) => setSettings({ autoNext: on, storyAutoNext: on, toneAutoNext: on });

// One-off moves of saved settings onto a new default. Settings are saved in full, so a save made
// before a default changed still holds the old one. Each step runs once per browser (recorded in
// store.settingsMigrations), so a value the user picks afterwards sticks.
export const SETTINGS_MIGRATIONS = [
  // 2026-10-03: Test-mode pause default 3000 -> 1000 ms.
  ['pause-1000', (s) => (s.learnPauseMs === 3000 ? { learnPauseMs: 1000 } : null)],
  // 2026-10-05: Test-mode pause default 1000 -> 1500 ms. Runs after pause-1000, so 3000 ends at 1500.
  ['pause-1500', (s) => (s.learnPauseMs === 1000 ? { learnPauseMs: 1500 } : null)],
  // 2026-10-06: Review became manual by default (words you add); both automatic sources move to it.
  ['review-manual', (s) => (['started', 'current'].includes(s.newSource) ? { newSource: 'manual' } : null)],
  // 2026-10-06: the default spelling style became letter names (it was the school method).
  ['spelling-letters', (s) => (s.spellingStyle === 'school' ? { spellingStyle: 'letters' } : null)],
  // 2026-10-09: the default became letter names with whole vowels (เรียน: ร เรือ · สระเอีย · น หนู).
  ['spelling-vowels', (s) => (s.spellingStyle === 'letters' ? { spellingStyle: 'vowels' } : null)],
  // 2026-10-07: "Due reviews from: Current topic only" became Review → "By topic" (prefs.reviewBy),
  // which follows Wordlists and Flashcards' topic, group or category, and narrows new words too.
  ['review-by-topic', (s, store) => {
    if (s.reviewScope === 'current') store.prefs = { ...(store.prefs || {}), reviewBy: 'topic' };
    return null;
  }],
  // 2026-10-08: Read all says each word twice by default (it was once).
  ['read-repeats-2', (s) => (s.readRepeats === 1 ? { readRepeats: 2 } : null)],
  // 2026-10-18: Thai plays at 0.7× and text is a step larger (Larger) by default (the user's call).
  ['thai-speed-0.7', (s) => (s.thaiSpeed === 1 ? { thaiSpeed: 0.7 } : null)],
  ['text-size-larger', (s) => (s.textSize === 0 ? { textSize: 1 } : null)],
  // Tones left the Alphabet for a page of its own (2026-12-14, the user's call), its marks in Symbols: an
  // Alphabet left on Tones opens on Symbols. Only this device's prefs; no setting changes.
  ['tones-own-page', (s, store) => {
    if (store.prefs?.alphaSet === 'tones') store.prefs = { ...store.prefs, alphaSet: 'symbols' };
    return null;
  }],
  // 2026-12-24: the idioms left Culture & Values → Language & Literature for a category of their own. They were all
  // of that group's phrase topics, so a saved choice of all of those is all of the new category's.
  ['idioms-category', (s, store) => {
    if (store.prefs) store.prefs = JSON.parse(JSON.stringify(store.prefs).replaceAll('pgroup:Culture & Values::Language & Literature', 'pcat:Idioms & Proverbs'));
    return null;
  }],
];

export function migrateSettings() {
  const store = loadStore();
  const done = new Set(store.settingsMigrations || []);
  for (const [id, step] of SETTINGS_MIGRATIONS) {
    if (done.has(id)) continue;
    const patch = store.settings && step(store.settings, store); // a step may also set store.prefs
    if (patch) store.settings = { ...store.settings, ...patch };
    done.add(id);
  }
  store.settingsMigrations = [...done];
  saveStore(store);
}

export function setSettings(patch) {
  const store = loadStore();
  // Saved in full, so autoNext's default would be written over a store that has only the two switches it took the
  // place of (2026-12-20): what they come to goes in first (autoNextOn).
  store.settings = { ...DEFAULT_SETTINGS, ...(store.settings || {}), autoNext: autoNextOn(), ...patch };
  saveStore(store);
}
