// Settings: the dialog, each setting, the menu's order, and the resets.
import { APP_VERSION } from '../version.js';
import { audioSourceHelpText, preloadDeckAudio, recordingsText, renderSpelling, speak, stopAudio } from './audio.js';
import { applyBackForward, placeChanging } from './back-forward.js';
import { exportBackup, loadBackup, renderBackupRow, undoLastLoad } from './backup-page.js';
import { answeringMode, currentCard, fitCardText, rebuildCurrentQueue, syncReviewOnly } from './cards.js';
import { applyTopicsIfChanged, cardSay, renderTopicBoxes } from './data.js';
import { dropStudyTime } from './day-log.js';
import { listOrderChanged } from './lists.js';
import { markMore } from './nav.js';
import { downloadAllAudio, offline, promptInstall, rememberSavedCount, renderInstall, renderOffline, stopDownloadAll } from './offline.js';
import { renderProgress } from './progress.js';
import { renderToday } from './recall.js';
import { currentScope, reloadFlashcards } from './scopes.js';
import { setupPending } from './setup.js';
import { els, state } from './state.js';
import { autoNextOn, getSettings, loadStore, saveStore, setAutoNext, setPreferences, setSettings } from './store.js';
import { stopReadStories, storyRunOn } from './stories.js';
import {
  checkTypedKey, closeSync, openSync, renderSyncRow, showSyncCode, startScan, stopScan, syncNow, syncOpen, takeSuggestion, useTypedKey,
} from './sync-page.js';
import { confirmDialog, PHONE_LAYOUT, popEl, setLayoutPref, setModalOpen, toast, TOUCH_SCREEN } from './ui.js';
import { renderVocabPhrases } from './vocab-lists.js';
import { renderWordlist, sizeLetterTiles, stopReadAloud } from './wordlist.js';
import { WRITE_CHECK } from './write.js';

// ---------- settings modal ----------

// On a phone Settings is a page (mobile.css), opened from the tab bar's Settings: it stops at the bar,
// whose Settings is lit (html.settings-open), and another tab leaves it (bindEvents). A dialog on
// wider screens. (For a day it was in More's list, which is kept, hidden.)
export function openSettings() {
  placeChanging(); // for back and forward (app/back-forward.js), as the three below
  state.settingsOpen = true;
  document.documentElement.classList.add('settings-open');
  state.lastFocus = document.activeElement;
  els.settingsModal.hidden = false;
  setModalOpen(true);
  closeSettingsCat({ focus: false }); // it opens on its list of sections
  els.settingsSection.scrollTop = 0;
  markSettingsScrolled();
  for (const b of [els.settingsButton, els.tabSettings]) b.setAttribute('aria-expanded', 'true');
  markMore();
  renderSettings();
  if (!TOUCH_SCREEN) setTimeout(() => els.settingsSearch.focus(), 0);
}

// The hairline under Settings' search once its list scrolls under it (mobile.css), as the other
// pages' pinned rows have.
export function markSettingsScrolled() {
  els.settingsModal.classList.toggle('scrolled', els.settingsSection.scrollTop > 0);
}

export function closeSettings() {
  placeChanging();
  if (applyTopicsIfChanged()) return; // Topics changed: the app reloads with them
  state.settingsOpen = false;
  document.documentElement.classList.remove('settings-open');
  els.settingsModal.hidden = true;
  setModalOpen(false);
  for (const b of [els.settingsButton, els.tabSettings]) b.setAttribute('aria-expanded', 'false');
  markMore();
  if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
    state.lastFocus.focus();
  }
}

// ---------- settings UI ----------

// Text size steps -> multiplier for the --fs CSS variable, which scales content text
// (cards, wordlist, deck picker, settings) but not the app chrome.
const TEXT_SCALES = { '-2': 0.8, '-1': 0.9, 0: 1, 1: 1.15, 2: 1.3 };

// A dropdown's row in Settings draws the setting's name over the dropdown's left and its value at the right, on one
// line. Tell the row how wide the value is (--value-w), so the name wraps when both don't fit, rather than run
// under it (2026-12-20, the user's report: "Desired retention" under "90% (Recommended)" at the larger text sizes).
// The width is the chosen option's, measured in the dropdown's own font; it needs no layout, so a closed category's
// rows are measured too.
let selectMeasure = null;
export function fitSettingSelects() {
  selectMeasure ??= document.createElement('canvas').getContext('2d');
  for (const sel of document.querySelectorAll('.setting-list .setting-row select')) {
    const cs = getComputedStyle(sel);
    selectMeasure.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const text = (sel.selectedOptions[0]?.textContent || '').trim();
    sel.closest('.setting-row').style.setProperty('--value-w', `${Math.ceil(selectMeasure.measureText(text).width)}px`);
  }
}
document.addEventListener('change', (e) => { if (e.target.matches?.('.setting-list .setting-row select')) fitSettingSelects(); });

export function applyTextSize() {
  document.documentElement.style.setProperty('--fs', TEXT_SCALES[getSettings().textSize] ?? 1);
  fitSettingSelects();
  if (els.thai) fitCardText();
  sizeLetterTiles();
}

// The colour theme: data-theme on <html> picks a palette in styles.css (dark is the default, with
// no attribute). The status-bar colour (meta theme-color) follows the page. index.html applies the
// saved theme before first paint. Anything else saved (Dim, Sepia and "Match device" were removed)
// shows as Dark.
const THEMES = ['dark', 'charcoal', 'light', 'night', 'black', 'eink'];
export function applyTheme() {
  let theme = getSettings().theme;
  if (!THEMES.includes(theme)) theme = 'dark';
  if (theme === 'dark') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  els.themeColorMeta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
}

// Mute (Settings → Audio, 2026-10-17, the user's request: somewhere quiet, or music playing on the
// phone): no sound at all. playSample and ttsAndWait, which every sound goes through, keep quiet;
// data-muted on <html> crosses out every speaker (styles.css). index.html applies it before first paint.
export const isMuted = () => getSettings().muted === true;
export function applyMute() {
  document.documentElement.toggleAttribute('data-muted', isMuted());
}

// Read, Read all and the spell buttons would only light their lines in silence: muted, they say
// so instead. True if muted.
export function mutedNotice() {
  if (!isMuted()) return false;
  toast('Muted: Settings → Mute'); // at the top of Settings since 2026-12-03
  return true;
}

// The Thai font: data-thai-font on <html> switches --thai-font in styles.css (looped is the default,
// with no attribute). index.html applies the saved one before first paint.
export function applyThaiFont() {
  if (getSettings().thaiFont === 'loopless') document.documentElement.dataset.thaiFont = 'loopless';
  else delete document.documentElement.dataset.thaiFont;
}

// The layout (Settings → Display → Layout): index.html's setLayout rewrites the stylesheets' width
// tests, applied there before first paint too; PHONE_LAYOUT follows, and a 'change' lets what differs
// between the two (More's rows, Stories' buttons, the cards' height) redo itself.
export function applyLayout() {
  const mode = ['mobile', 'desktop'].includes(getSettings().layout) ? getSettings().layout : 'auto';
  const was = PHONE_LAYOUT.matches;
  setLayoutPref(mode);
  window.setLayout?.(mode);
  if (PHONE_LAYOUT.matches !== was) {
    PHONE_LAYOUT.dispatchEvent(new Event('change'));
    window.dispatchEvent(new Event('resize'));
  }
}

// ---------- Settings → Menu ----------

// Beginner, Experienced (the menu before there was a choice) or Custom, for a phone's bar and a wider
// screen's alike (2026-12-16, the user's request; index.html's MENU has the orders and lays them out).
const MENU_CHOICES = [
  { value: 'beginner', name: 'Beginner', help: 'Reading, first words and the dictionary on the bar.' },
  { value: 'experienced', name: 'Experienced', help: 'Words, stories and vocabulary on the bar.' },
  { value: 'custom', name: 'Custom', help: 'Put the sections in your own order.' },
];
export const menuChoice = () => (MENU_CHOICES.some((c) => c.value === getSettings().menu) ? getSettings().menu : 'experienced');
const menuName = (id) => els.moreMenu.querySelector(`[data-view="${id}"] .more-label`).textContent;

export function applyMenu() {
  window.MENU.apply(getSettings());
  markMore(); // the section showing may have gone into More, or come out
}

// Custom starts from the menu in use till it has an order of its own.
function chooseMenu(value) {
  const was = getSettings();
  const own = value === 'custom' && !was.menuOrder?.length;
  setSettings({ menu: value, ...(own ? { menuOrder: window.MENU.orderOf(was) } : {}) });
  applyMenu();
  renderMenuSettings();
  els.setMenu.querySelector('[aria-checked="true"]').focus({ preventScroll: true });
}

// What the list shows, saved and put on the menu. A section another version knows and this one doesn't
// is kept, at the end.
function saveMenuOrder() {
  const order = [...els.menuList.querySelectorAll('.menu-row')].map((r) => r.dataset.id);
  const others = (getSettings().menuOrder || []).filter((id) => !order.includes(id));
  setSettings({ menuOrder: [...order, ...others] });
  applyMenu();
}

// The rows this layout has: a wider screen's Home is in the corner, so it isn't one to move there.
const menuRows = () => [...els.menuList.querySelectorAll('.menu-row:not([hidden])')];

// The strip where More starts, after the bar's last; and the first ▲ and last ▼ off.
function placeMenuStrip() {
  const rows = menuRows();
  els.menuList.insertBefore(els.menuList.querySelector('.menu-more'), rows[window.MENU.BAR]);
  rows.forEach((r, i) => {
    r.querySelector('.menu-up').disabled = i === 0;
    r.querySelector('.menu-down').disabled = i === rows.length - 1;
  });
}

function sayMenuPlace(row) {
  const at = menuRows().indexOf(row);
  els.menuSaid.textContent = `${menuName(row.dataset.id)}: ${at < window.MENU.BAR ? `${at + 1} on the bar` : `${at - window.MENU.BAR + 1} in More`}`;
}

function moveMenuRow(row, by) {
  const rows = menuRows();
  const other = rows[rows.indexOf(row) + by];
  if (!other) return;
  if (by < 0) other.before(row); else other.after(row);
  placeMenuStrip();
  saveMenuOrder();
  sayMenuPlace(row);
  row.scrollIntoView({ block: 'nearest' });
  const [first, second] = by < 0 ? ['.menu-up', '.menu-down'] : ['.menu-down', '.menu-up'];
  const again = row.querySelector(first);
  (again.disabled ? row.querySelector(second) : again).focus({ preventScroll: true });
}

// A row dragged by its handle. It follows the finger while the rows it passes step over it: they move in
// the page, not it, which would let go of the pointer. Near the top or foot, the page scrolls under it.
function dragMenuRow(e, row, grip) {
  if (e.button || els.menuList.querySelector('.dragging')) return;
  e.preventDefault();
  const held = e.clientY - row.getBoundingClientRect().top;
  const box = els.settingsSection;
  let y = e.clientY;
  let frame = 0;
  const middle = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
  const follow = () => {
    for (;;) {
      const rows = menuRows();
      const i = rows.indexOf(row);
      const at = y - held + row.offsetHeight / 2;
      if (rows[i + 1] && at > middle(rows[i + 1])) row.before(rows[i + 1]);
      else if (rows[i - 1] && at < middle(rows[i - 1])) row.after(rows[i - 1]);
      else break;
      placeMenuStrip();
    }
    row.style.transform = '';
    row.style.transform = `translateY(${y - held - row.getBoundingClientRect().top}px)`;
  };
  const scroll = () => {
    const r = box.getBoundingClientRect();
    const by = y < r.top + 48 ? -6 : y > r.bottom - 48 ? 6 : 0;
    const was = box.scrollTop;
    if (by) box.scrollTop += by;
    if (box.scrollTop !== was) follow();
    frame = requestAnimationFrame(scroll);
  };
  const move = (ev) => { y = ev.clientY; follow(); };
  const drop = () => {
    cancelAnimationFrame(frame);
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('lostpointercapture', drop);
    row.classList.remove('dragging');
    row.style.transform = '';
    saveMenuOrder();
    sayMenuPlace(row);
  };
  row.classList.add('dragging');
  grip.setPointerCapture(e.pointerId);
  grip.addEventListener('pointermove', move);
  grip.addEventListener('lostpointercapture', drop); // let go, or taken away: it stays where it got to
  frame = requestAnimationFrame(scroll);
}

export function renderMenuSettings() {
  const choice = menuChoice();
  els.menuValue.textContent = MENU_CHOICES.find((c) => c.value === choice).name;
  const { PRESETS, BAR, orderOf } = window.MENU;
  els.setMenu.replaceChildren(...MENU_CHOICES.map(({ value, name, help }) => {
    const b = Object.assign(popEl('button', 'setup-choice'), { type: 'button' });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(value === choice));
    const text = popEl('span', 'setup-choice-text');
    const bar = PRESETS[value]?.slice(0, BAR).map(menuName).join(' · ');
    text.append(popEl('span', 'setup-choice-name', name), popEl('span', 'setup-choice-help', bar || help));
    b.append(popEl('span', 'setup-choice-mark'), text);
    if (bar) b.title = help;
    b.addEventListener('click', () => chooseMenu(value));
    return b;
  }));
  els.menuCustom.hidden = choice !== 'custom';
  if (choice !== 'custom') return;
  els.menuNote.textContent = `The first four are on the bar, the rest in More${PHONE_LAYOUT.matches ? ', with Settings last' : ''}. Drag a section by its handle, or tap its arrows.`;
  const icon = (d) => {
    const span = document.createElement('span');
    span.innerHTML = `<svg class="page-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" /></svg>`;
    return span.firstChild;
  };
  const button = (className, label, d) => {
    const b = Object.assign(popEl('button', className), { type: 'button', title: label });
    b.setAttribute('aria-label', label);
    b.append(icon(d));
    return b;
  };
  const rows = orderOf(getSettings()).map((id) => {
    const row = popEl('div', 'menu-row');
    row.dataset.id = id;
    row.hidden = id === 'home' && !PHONE_LAYOUT.matches;
    const svg = els.moreMenu.querySelector(`[data-view="${id}"] svg`).cloneNode(true);
    svg.setAttribute('class', 'page-icon');
    const up = button('menu-up', `Move ${menuName(id)} up`, 'm6 15 6-6 6 6');
    const down = button('menu-down', `Move ${menuName(id)} down`, 'm6 9 6 6 6-6');
    const grip = popEl('span', 'menu-grip');
    grip.append(icon('M5 9h14M5 15h14'));
    up.addEventListener('click', () => moveMenuRow(row, -1));
    down.addEventListener('click', () => moveMenuRow(row, 1));
    grip.addEventListener('pointerdown', (e) => dragMenuRow(e, row, grip));
    grip.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true }); // not Settings' swipe back
    row.append(svg, popEl('span', 'menu-row-name', menuName(id)), up, down, grip);
    return row;
  });
  els.menuList.replaceChildren(popEl('p', 'menu-strip', 'On the bar'), ...rows, popEl('p', 'menu-strip menu-more', 'In More'));
  placeMenuStrip();
}

export function renderSettings() {
  renderMenuSettings();
  renderSyncRow();
  renderTopicBoxes();
  renderBackupRow();
  els.aboutVersion.textContent = `Version ${APP_VERSION}`; // About's head
  const s = getSettings();
  els.setWaitAgain.value = s.waitAgainMin;
  els.setWaitHard.value = s.waitHardDays;
  els.setWaitEasy.value = s.waitEasyDays;
  els.setRetention.value = String(s.retention);

  els.setMuted.checked = s.muted === true;
  els.setAudioSource.value = s.audioSource;
  els.setWriteCheck.value = WRITE_CHECK[s.writeCheck] ? s.writeCheck : 'normal';
  els.writeCheckHelp.textContent = WRITE_CHECK[els.setWriteCheck.value].help;
  els.audioSourceHelp.textContent = audioSourceHelpText(s.audioSource);
  els.aboutRecordings.textContent = recordingsText();
  els.setThaiSpeed.value = String(s.thaiSpeed);
  els.setSpelling.value = s.spellingStyle;
  els.setTheme.value = THEMES.includes(s.theme) ? s.theme : 'dark';
  els.setThaiFont.value = s.thaiFont === 'loopless' ? 'loopless' : 'looped';
  els.setLayout.value = ['mobile', 'desktop'].includes(s.layout) ? s.layout : 'auto';
  els.setTextSize.value = String(s.textSize);
  els.setWordlistFirst.value = s.wordlistFirst;
  els.setListOrder.value = s.listOrder === 'oldest' ? 'oldest' : 'newest';
  els.setVocabPhraseOrder.value = s.vocabPhraseOrder === 'shortest' ? 'shortest' : 'topic';
  els.setTopicWordGaps.checked = !!s.topicWordGaps;
  els.setReadStoryTitles.checked = s.readStoryTitles !== false;
  els.setAutoNext.checked = autoNextOn();
  els.setReadStoriesLoop.checked = s.readStoriesLoop !== false;
  els.setDevFeatures.checked = s.devFeatures === true;
  renderInstall();
  renderOffline();
  els.setReadRepeats.value = s.readRepeats;
  els.setReadPause.value = s.readPauseSec;
  els.setReadEnglish.checked = s.readSpeakEnglish;
  els.setLearnPause.value = s.learnPauseMs / 1000; // shown in seconds, saved in ms
  els.setWrongPause.value = s.wrongPauseMs / 1000;
  els.setTestOrder.value = s.testOrder;

  fitSettingSelects(); // after the dropdowns have their values
}

export function bindSettings() {
  // The Again / Hard / Easy waits: whole numbers in range, or the box goes back to the saved value.
  for (const [input, key, lo, hi] of [[els.setWaitAgain, 'waitAgainMin', 1, 1440], [els.setWaitHard, 'waitHardDays', 1, 60], [els.setWaitEasy, 'waitEasyDays', 1, 60]]) {
    input.addEventListener('change', () => {
      const n = parseInt(input.value, 10);
      if (n >= lo && n <= hi) setSettings({ [key]: n });
      input.value = getSettings()[key];
    });
  }
  els.setRetention.addEventListener('change', () => {
    const r = parseFloat(els.setRetention.value);
    if (r >= 0.7 && r <= 0.97) setSettings({ retention: r });
  });

  els.setWriteCheck.addEventListener('change', () => {
    setSettings({ writeCheck: els.setWriteCheck.value });
    els.writeCheckHelp.textContent = WRITE_CHECK[els.setWriteCheck.value].help;
  });
  // Muting stops what's playing, and a Read or Read all, which would only light their lines in silence.
  els.setMuted.addEventListener('change', () => {
    setSettings({ muted: els.setMuted.checked });
    applyMute();
    if (!els.setMuted.checked) return;
    if (state.reading.active) stopReadAloud();
    if (storyRunOn()) stopReadStories();
    stopAudio();
  });
  els.setAudioSource.addEventListener('change', () => {
    setSettings({ audioSource: els.setAudioSource.value });
    const deck = currentScope();
    if (deck) preloadDeckAudio(deck); // starts (samples) or cancels (browser) preloading
    renderSettings();
  });
  els.installBtn.addEventListener('click', promptInstall);
  // Opening Settings → Audio reads the saved clips for the count (renderOffline).
  els.offlineHelp.closest('details').addEventListener('toggle', (e) => {
    if (e.target.open) renderOffline();
  });
  els.backupExport.addEventListener('click', exportBackup);
  els.backupLoad.addEventListener('click', () => els.backupFile.click());
  els.backupUndo.addEventListener('click', undoLastLoad);
  els.syncJoin.addEventListener('click', () => openSync('join'));
  els.syncShow.addEventListener('click', showSyncCode);
  els.syncNow.addEventListener('click', () => syncNow({ manual: true }));
  els.syncModal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSync));
  els.syncScan.addEventListener('click', startScan);
  // The words field (checkTypedKey): looked at again as the caret moves, and as it's left (a word
  // left half-typed is underlined then). Enter takes the first word offered, or links; never a new line.
  els.syncInput.addEventListener('input', checkTypedKey);
  for (const ev of ['keyup', 'pointerup', 'focus', 'blur']) els.syncInput.addEventListener(ev, checkTypedKey);
  els.syncInput.addEventListener('scroll', () => { els.syncMirror.scrollTop = els.syncInput.scrollTop; });
  els.syncInput.addEventListener('beforeinput', (e) => { if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') e.preventDefault(); });
  els.syncInput.addEventListener('keydown', (e) => {
    const first = els.syncSuggest.hidden ? null : els.syncSuggest.firstElementChild;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (first) takeSuggestion(first.textContent);
      else if (!els.syncUse.disabled) useTypedKey();
    } else if (e.key === 'Tab' && !e.shiftKey && first) {
      e.preventDefault();
      takeSuggestion(first.textContent);
    }
  });
  // A word offered: tapped without taking the keyboard away (no focus moves on press).
  els.syncSuggest.addEventListener('pointerdown', (e) => e.preventDefault());
  els.syncSuggest.addEventListener('mousedown', (e) => e.preventDefault());
  els.syncSuggest.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) takeSuggestion(b.textContent);
  });
  els.syncUse.addEventListener('click', useTypedKey);
  // The camera off when the app goes to the background (a phone keeps it on otherwise): Scan again.
  document.addEventListener('visibilitychange', () => { if (document.hidden && syncOpen?.stream) stopScan('The camera stopped: try again.'); });
  // Syncing on leaving and on coming back went (2026-12-15, the user: "I'd like the app to not try to
  // connect to nostr unless prompted"): Sync now, or linking, are the only times it connects.
  els.backupFile.addEventListener('change', () => {
    const file = els.backupFile.files?.[0];
    els.backupFile.value = ''; // so picking the same file again still fires
    if (file) loadBackup(file);
  });
  els.offlineDownload.addEventListener('click', () => {
    if (offline.running) {
      setSettings({ offlineAudio: false }); // an explicit Stop also stops auto-download on load
      stopDownloadAll();
      return;
    }
    setSettings({ offlineAudio: true });
    navigator.storage?.persist?.(); // ask the browser not to evict the clips under storage pressure
    downloadAllAudio();
  });
  els.offlineDelete.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Delete downloaded audio?',
      message: 'Clips will download again as you play them.',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    setSettings({ offlineAudio: false });
    setPreferences({ audioComplete: null });
    await offline.reading; // so a read under way can't bring the old names back
    await ClipStore.clear();
    offline.have = new Set();
    offline.used = null;
    rememberSavedCount();
    renderOffline();
    toast('Downloaded audio deleted');
  });
  els.setReadStoryTitles.addEventListener('change', () => setSettings({ readStoryTitles: els.setReadStoryTitles.checked }));
  els.setAutoNext.addEventListener('change', () => setAutoNext(els.setAutoNext.checked));
  els.setReadStoriesLoop.addEventListener('change', () => setSettings({ readStoriesLoop: els.setReadStoriesLoop.checked }));
  els.setDevFeatures.addEventListener('change', () => { setSettings({ devFeatures: els.setDevFeatures.checked }); applyBackForward(); });
  els.setTopicWordGaps.addEventListener('change', () => {
    setSettings({ topicWordGaps: els.setTopicWordGaps.checked });
    els.wordtable.classList.toggle('show-spaces', els.setTopicWordGaps.checked);
  });
  els.setWordlistFirst.addEventListener('change', () => {
    setSettings({ wordlistFirst: els.setWordlistFirst.value === 'english' ? 'english' : 'thai' });
    renderWordlist();
  });
  els.setVocabPhraseOrder.addEventListener('change', () => {
    setSettings({ vocabPhraseOrder: els.setVocabPhraseOrder.value === 'shortest' ? 'shortest' : 'topic' });
    if (state.vocabPhrases) renderVocabPhrases();
  });
  els.setListOrder.addEventListener('change', () => {
    setSettings({ listOrder: els.setListOrder.value === 'oldest' ? 'oldest' : 'newest' });
    listOrderChanged();
  });
  els.setTextSize.addEventListener('change', () => {
    setSettings({ textSize: parseInt(els.setTextSize.value, 10) || 0 });
    applyTextSize();
  });
  els.setThaiFont.addEventListener('change', () => {
    setSettings({ thaiFont: els.setThaiFont.value });
    applyThaiFont();
  });
  els.setLayout.addEventListener('change', () => {
    setSettings({ layout: els.setLayout.value });
    applyLayout();
  });
  els.setTheme.addEventListener('change', () => {
    setSettings({ theme: els.setTheme.value });
    applyTheme();
  });
  els.setSpelling.addEventListener('change', () => {
    setSettings({ spellingStyle: ['school', 'letters'].includes(els.setSpelling.value) ? els.setSpelling.value : 'vowels' });
    renderSpelling();
  });
  els.setThaiSpeed.addEventListener('change', () => {
    const n = parseFloat(els.setThaiSpeed.value);
    if (n >= 0.5 && n <= 1) setSettings({ thaiSpeed: n });
    // Preview the new speed on the current card.
    const c = currentCard();
    if (c) speak(cardSay(c));
  });
  els.setReadRepeats.addEventListener('change', () => {
    const n = parseInt(els.setReadRepeats.value, 10);
    if (n >= 1 && n <= 10) setSettings({ readRepeats: n });
  });
  els.setReadPause.addEventListener('change', () => {
    const n = parseFloat(els.setReadPause.value);
    if (n >= 0 && n <= 20) setSettings({ readPauseSec: n });
  });
  els.setReadEnglish.addEventListener('change', () => {
    setSettings({ readSpeakEnglish: els.setReadEnglish.checked });
  });
  els.setLearnPause.addEventListener('change', () => {
    const sec = parseFloat(els.setLearnPause.value);
    if (sec >= 0 && sec <= 5) setSettings({ learnPauseMs: Math.round(sec * 1000) });
  });
  els.setWrongPause.addEventListener('change', () => {
    const sec = parseFloat(els.setWrongPause.value);
    if (sec >= 0 && sec <= 10) setSettings({ wrongPauseMs: Math.round(sec * 1000) });
  });
  els.setTestOrder.addEventListener('change', () => {
    setSettings({ testOrder: els.setTestOrder.value });
    if (answeringMode()) rebuildCurrentQueue();
  });

  els.settingsSearch.addEventListener('input', (e) => filterSettings(e.target.value));

  // A section's row opens it as a page of its own (openSettingsCat); while searching, the sections
  // with a match are open in the list, their names headings, not rows.
  for (const cat of els.settingsSection.querySelectorAll('.settings-cat')) {
    cat.querySelector('summary').addEventListener('click', (e) => {
      e.preventDefault();
      if (!els.settingsSearch.value.trim() && !els.settingsModal.classList.contains('in-cat')) openSettingsCat(cat);
    });
  }
  els.settingsBack.addEventListener('click', () => closeSettingsCat());
  // Menu, at the top: the same kind of page. Found by a search, the search is cleared first.
  els.menuOpen.addEventListener('click', () => {
    if (els.settingsSearch.value) { els.settingsSearch.value = ''; filterSettings(''); }
    openSettingsCat(els.settingsSection.querySelector('[data-cat="menu"]'));
  });
}

// Settings like an iPhone's (2026-12-03, the user: "When you open a settings section like 'List' or
// 'Audio', rather than scrolling to it, it should popup in a fullscreen dialog with a back button at top
// left... search should be hidden to make space, but the bottom global menu should stay"). The top is
// the search and a row a section; a section opens over it, filling Settings (on a phone, down to the tab
// bar), with ‹ and its name at the top. ‹ or Escape goes back to the list, where it was scrolled to;
// another tab, or ✕ and the backdrop on a wider screen, close Settings. It opens on the list again.
// Until then a section opened in place, in an accordion, scrolled to the top (2026-12-03).
let settingsListTop = 0;
function openSettingsCat(cat) {
  placeChanging();
  settingsListTop = els.settingsSection.scrollTop;
  for (const c of els.settingsSection.querySelectorAll('.settings-cat')) c.open = c === cat; // Audio's toggle counts the saved clips
  els.settingsModal.classList.add('in-cat');
  els.settingsBack.hidden = false;
  els.settingsTitle.textContent = cat.querySelector('summary').textContent.trim();
  els.settingsSection.scrollTop = 0;
  markSettingsScrolled();
  els.settingsBack.focus({ preventScroll: true });
}

export function closeSettingsCat({ focus = true } = {}) {
  if (!els.settingsModal.classList.contains('in-cat')) return;
  placeChanging();
  const cat = els.settingsSection.querySelector('.settings-cat[open]');
  if (cat) cat.open = false;
  els.settingsModal.classList.remove('in-cat');
  els.settingsBack.hidden = true;
  els.settingsTitle.textContent = 'Settings';
  els.settingsSection.scrollTop = settingsListTop;
  markSettingsScrolled();
  if (focus && cat) (cat.dataset.cat === 'menu' ? els.menuOpen : cat.querySelector('summary')).focus({ preventScroll: true });
}

// Settings as back and forward keep it, and put it back: its section, how far down it and the list were, and a search.
export function settingsPlace() {
  if (!state.settingsOpen) return null;
  const cat = els.settingsModal.classList.contains('in-cat') ? els.settingsSection.querySelector('.settings-cat[open]')?.dataset.cat : null;
  return { cat, scroll: els.settingsSection.scrollTop, listTop: settingsListTop, query: els.settingsSearch.value };
}
export function showSettingsPlace({ cat, scroll, listTop, query }) {
  if (!state.settingsOpen) openSettings();
  else closeSettingsCat({ focus: false });
  els.settingsSearch.value = query;
  filterSettings(query);
  if (cat) {
    els.settingsSection.scrollTop = listTop;
    openSettingsCat(els.settingsSection.querySelector(`.settings-cat[data-cat="${cat}"]`));
  }
  els.settingsSection.scrollTop = scroll;
  markSettingsScrolled();
}

function filterSettings(q) {
  const query = q.trim().toLowerCase();
  els.settingsModal.classList.toggle('searching', !!query); // the sections' names as headings, not rows
  const groups = els.settingsSection.querySelectorAll('.setting-group[data-search]');
  const cats = els.settingsSection.querySelectorAll('.settings-cat:not([data-cat="menu"])'); // Menu's is found by its row at the top
  let anyVisible = false;

  // About is never a search result (2026-12-03, the user's call): its credits and notes name voices,
  // recordings, fonts and sync, so it came up under searches meant for the settings themselves.
  for (const g of groups) {
    const haystack = (g.dataset.search + ' ' + g.textContent).toLowerCase();
    const match = !query || (!g.closest('.settings-cat[data-cat="about"]') && haystack.includes(query));
    g.classList.toggle('search-hidden', !match);
    if (match) anyVisible = true;
  }

  // A list with none left goes, and its heading.
  for (const list of els.settingsSection.querySelectorAll('.setting-list')) {
    const empty = !list.querySelector('.setting-group:not(.search-hidden)');
    list.classList.toggle('search-hidden', empty);
    const head = list.previousElementSibling;
    if (head?.classList.contains('setting-list-head')) head.classList.toggle('search-hidden', empty);
  }
  // A part's heading (Lists & Flashcards': Lists, Flashcards; 2026-12-03) and the note under it go when
  // none of the lists after it, up to the next part, is left.
  for (const head of els.settingsSection.querySelectorAll('.setting-part-head')) {
    let any = false;
    for (let el = head.nextElementSibling; el && !el.classList.contains('setting-part-head'); el = el.nextElementSibling) {
      if (el.matches('.setting-list:not(.search-hidden)')) any = true;
    }
    head.classList.toggle('search-hidden', !any);
    const note = head.nextElementSibling;
    if (note?.classList.contains('setting-cat-note')) note.classList.toggle('search-hidden', !any);
  }

  // Hide categories whose groups are all filtered out; open any with matches while searching,
  // and close those again when the search is cleared.
  for (const cat of cats) {
    const visibleGroups = cat.querySelectorAll('.setting-group:not(.search-hidden)');
    const hide = visibleGroups.length === 0;
    cat.classList.toggle('search-hidden', hide);
    if (query && !hide && !cat.open) {
      cat.open = true;
      cat.dataset.searchOpened = '1';
    } else if (!query && cat.dataset.searchOpened) {
      cat.open = false;
      delete cat.dataset.searchOpened;
    }
  }

  els.settingsEmpty.hidden = anyVisible;
}

export async function resetAllProgress() {
  const ok = await confirmDialog({
    title: 'Reset all progress?',
    message: `This wipes your study history on all ${state.decks.length} topics, and Home's record of the days you studied and the stories you read. Your settings, lists and Vocabulary answers are kept.\nThis can't be undone.`,
    confirmLabel: 'Reset all progress',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  store.items = {};
  store.daily = {};
  delete store.dailyOthers; // other devices' days, merged in from a backup (2026-12-03)
  delete store.storiesRead; // Home's stories read (Progress, 2026-12-01)
  delete store.storyPractice; // Stories' Listen and Build: each line's first try (2026-12-01)
  state.storyPractice = null;
  delete store.reviewExcluded;      // from automatic adding, gone since 2026-10-07
  delete store.reviewExcludedCards;
  saveStore(store);
  dropStudyTime(); // and the minutes not yet written
  if (state.view === 'home' && !setupPending()) renderProgress();
  if (state.currentDeckId) {
    reloadFlashcards();
    renderWordlist();
  }
  renderToday();
  toast('All progress reset');
}

// Settings → Reset → Clear Cards went with the lists spike (2026-10-20): a list is deleted from
// its List page.

// Every setting back to its default (getSettings merges DEFAULT_SETTINGS over what's saved).
// Progress and the Review list aren't settings, and nor is "Download all audio" being on: the
// audio stays downloaded and kept up to date.
export async function resetSettings() {
  const ok = await confirmDialog({
    title: 'Reset all settings?',
    message: 'Every setting goes back to its default. Your progress and your lists are kept.',
    confirmLabel: 'Reset settings',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  store.settings = store.settings?.offlineAudio ? { offlineAudio: true } : {};
  saveStore(store);
  applyTextSize();
  applyTheme();
  applyThaiFont();
  applyLayout();
  applyMute();
  renderSettings();
  renderSpelling();
  syncReviewOnly();
  renderToday();
  renderWordlist();
  toast('Settings reset to defaults');
}

// Start over (2026-11-26, the user's call: "clear everything except cached audio"): the store
// emptied, as on a new install, then the app reloaded so nothing in memory outlives it, as loading a
// backup does. Downloaded audio is in IndexedDB, not the store, so it stays; so do the notes that
// keep it in step (the prefs below), and "Download all audio" being on, as Reset settings keeps it.
export const AUDIO_PREFS = ['audioComplete', 'audioPruned', 'offlineSaved', 'oldAudioCacheGone'];

export async function startOver() {
  const ok = await confirmDialog({
    title: 'Start over?',
    message: "This deletes your progress, lists, known words and settings on this device, as on a new install. Downloaded audio stays.\nTo keep a copy, export a backup first (under Sync & Backup). This can't be undone.",
    confirmLabel: 'Start over',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  const prefs = store.prefs || {};
  const fresh = { prefs: Object.fromEntries(AUDIO_PREFS.filter((k) => k in prefs).map((k) => [k, prefs[k]])) };
  if (store.settings?.offlineAudio) fresh.settings = { offlineAudio: true };
  saveStore(fresh);
  try { sessionStorage.setItem('learnthai:toast', 'Started over'); } catch { /* no toast then */ }
  location.reload();
}
