// Learn Thai — flashcard app
// Plain JS modules, no build step. Loads decks from data/decks.json, schedules reviews with FSRS
// (see docs/review-design.md) and persists progress in localStorage.
//
// This file only starts the app. The rest is in app/, a module a page or part, each saying at its top what
// it is (2026-12-24, the user's call: one file of 23,900 lines till then). A comment here or in the notes
// that says "app.js" for a function from before that means its module: search app/ for the name. What isn't
// about the page (spelling, tones, times, numbers, backups) is in the modules beside this one, which node's
// checks load too. After adding a module or moving code, run `node tools/modules_check.mjs`.

import { buildAlphabet } from './app/alphabet.js';
import { useRecordings } from './app/audio.js';
import { applyBackForward } from './app/back-forward.js';
import { applyHeldParts } from './app/backup-page.js';
import { ORDER_MODES } from './app/cards.js';
import { buildCardIndex, followCardHistory, loadAudioManifest, loadCardHistory, loadDecks, useDecks } from './app/data.js';
import { bindEvents } from './app/events.js';
import { loadVocabFreq, reconcileKnownNow } from './app/known.js';
import { migrateLists, migratePhraseLists } from './app/lists.js';
import { setView, startScopes, STUDY_KINDS } from './app/nav.js';
import { launched, registerServiceWorker, syncOfflineAudio } from './app/offline.js';
import { renderToday } from './app/recall.js';
import { migrateLeitnerToItems } from './app/review.js';
import { selectDeck } from './app/scopes.js';
import { applyLayout, applyMute, applyTextSize, applyThaiFont, applyTheme } from './app/settings.js';
import { noteFirstRun } from './app/setup.js';
import { els, state } from './app/state.js';
import { getPreferences, loadStore, migrateSettings, setSettings } from './app/store.js';
import { ensureSyncKey } from './app/sync-page.js';
import { decorateButtons, toast } from './app/ui.js';

// ---------- boot ----------

async function init() {
  decorateButtons(); // Settings' buttons get their icons (data-icon) before anything sets a label
  noteFirstRun(); // first: before anything else writes to the store
  migrateSettings(); // first, so a moved default (the text size, 2026-10-18) shows on this load
  applyTextSize(); // before anything renders, so the text never jumps size
  applyTheme();
  applyThaiFont();
  applyLayout();
  applyMute();
  try {
    const [decks, recordings] = await Promise.all([loadDecks(), loadAudioManifest(), loadCardHistory()]);
    useRecordings(recordings, decks);
    useDecks(decks);
    buildAlphabet();
    buildCardIndex();
  } catch (e) {
    els.thai.textContent = '⚠';
    els.english.textContent = 'Could not load the topics (data/decks.json). Are you serving over http://?';
    console.error(e);
    return;
  }

  bindEvents();

  migrateLeitnerToItems();
  followCardHistory(); // every start: what's saved under a card's old key moves to its key now
  launched.then(() => ensureSyncKey().catch((e) => console.warn('No sync code made this time:', e))); // Settings → Sync's code, made quietly
  migrateLists(); // after the history, which fixes the old words in Cards it's made from
  migratePhraseLists(); // phrases out of word lists (2026-11-22)
  applyHeldParts();
  loadVocabFreq().then(reconcileKnownNow); // Vocabulary's answers by spelling to their meanings (2026-12-21)

  const prefs = getPreferences();
  // 2026-10-06: Wordlists' "Show first" moved from the page (prefs.primaryCol) to Settings.
  if (prefs.primaryCol === 'english' && !('wordlistFirst' in (loadStore().settings || {}))) {
    setSettings({ wordlistFirst: 'english' });
  }
  // Migrate legacy values: 'list' → 'practice', 'shuffle' → 'practice', 'learn' → 'test'.
  const legacy = { list: 'practice', shuffle: 'practice', learn: 'test' };
  const incoming = legacy[prefs.orderMode] || prefs.orderMode;
  if (ORDER_MODES.includes(incoming)) {
    state.orderMode = incoming;
  }
  els.orderButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.order === state.orderMode ? 'true' : 'false');
  });
  els.stage.dataset.order = state.orderMode;
  if (['en-th', 'th-en', 'listen'].includes(prefs.direction)) {
    state.direction = prefs.direction;
  }
  if (prefs.dictLang === 'en') state.dictLang = 'en';
  els.directionButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.direction === state.direction ? 'true' : 'false');
  });

  // Words, Phrases and Stories each start on their saved choice, in the one last shown.
  state.kindScopes = startScopes(prefs);
  state.kind = STUDY_KINDS.includes(prefs.kind) ? prefs.kind : 'words';
  state.section = state.kind;
  els.stage.dataset.section = state.kind;
  // The app opens on the home page. View first, so selectDeck's renderCard() knows the card isn't on screen.
  setView('home');
  const start = state.kindScopes[state.kind];
  if (start) {
    selectDeck(start);
  }
  renderToday(); // again, now the current deck is known
  applyBackForward();

  registerServiceWorker();
  // A message carried over a reload (loading a backup reloads the app).
  try {
    const msg = sessionStorage.getItem('learnthai:toast');
    if (msg) {
      sessionStorage.removeItem('learnthai:toast');
      toast(msg, { tone: 'good' });
    }
  } catch { /* storage blocked */ }
  // Audio housekeeping waits until the app has opened (the topic's preload waits for `launched`).
  setTimeout(syncOfflineAudio, 3000);
}

init();
