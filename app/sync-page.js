// Settings, Sync: the key, its QR code, and a sync (sync.js, nostr.js).
import * as Backup from '../backup.js';
import * as Nostr from '../nostr.js';
import * as Sync from '../sync.js';
import { alphaPageNow } from './alphabet-learn.js';
import { renderAlphabet } from './alphabet.js';
import { backupContext, deviceId, deviceLabel } from './backup-page.js';
import { vocabListsChanged } from './lists.js';
import { IS_IOS } from './offline.js';
import { renderProgress } from './progress.js';
import { renderDeckButton, scopeCache } from './scopes.js';
import { setupPending } from './setup.js';
import { els, MINUTE, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { buttonLabel, popEl, setModalOpen, toast } from './ui.js';
import { renderWordlist } from './wordlist.js';

// ---------- the sync key (Settings → Sync, 2026-12-03; in App till the user's call the same day; docs/backup.md "The sync key") ----------
// Experimental: six words (sync.js) made on one device and given to another, by QR code or typed.
// Kept in prefs, which stay with the device: never in a backup file. Sync itself comes later; the
// check code shows two devices hold the same key. The camera (getUserMedia) only while scanning;
// BarcodeDetector reads the code where the browser has it, vendor/jsQR.js elsewhere (Safari, Firefox).
export let syncOpen = null; // the dialog while open: { mode: 'show' | 'join', lastFocus, stream, timer }
const syncKey = () => getPreferences().syncKey || null; // { words, check, made }

// What's on screen is "our code" and linking (the user's calls the same day: keys and check codes kept
// out of sight, the words to a minimum). The check code stays in prefs, for tests. Once linked, the row
// says when it last synced and with what (prefs.syncSeen, by device), and has Sync now.
export function renderSyncRow() {
  const p = getPreferences();
  // Shown once linked, or once this device has shown its code: without a sync of its own it learns it's
  // been linked only by a Sync now (2026-12-15: manual only).
  els.syncStatus.hidden = !p.syncLinked && typeof p.syncShown !== 'number';
  if (els.syncStatus.hidden) return;
  if (!p.syncLinked) {
    els.syncStatusText.textContent = 'Not linked yet: once the other device has scanned the code, Sync now.';
    buttonLabel(els.syncNow, syncState.busy ? 'Syncing…' : 'Sync now');
    els.syncNow.disabled = !!syncState.busy;
    return;
  }
  // Each device by name, newest first; two of a name (two iPhones) as "iPhone ×2".
  const counts = new Map();
  for (const d of Object.values(p.syncSeen || {}).sort((a, b) => b.at - a.at)) counts.set(d.name, (counts.get(d.name) || 0) + 1);
  const names = [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name));
  const with_ = names.length ? ` with ${names.join(', ')}` : '';
  // The line keeps its last result while a sync runs, and only the button says so, at one width: the
  // line swapping to "Syncing…" and back made the row jump (2026-12-03, the user's report).
  els.syncStatusText.textContent = p.syncFailed ? "Couldn't reach the sync servers."
    : p.syncAt ? `Synced ${agoText(p.syncAt)}${with_}.` : 'Not synced yet.';
  buttonLabel(els.syncNow, syncState.busy ? 'Syncing…' : 'Sync now');
  els.syncNow.disabled = !!syncState.busy;
}
const agoText = (t) => {
  const m = Math.floor((Date.now() - t) / MINUTE);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 24 * 60 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / (24 * 60))} days ago`;
};

// Every device has a code of its own, made quietly once the app has opened (the user's call: "the app
// should generate one automatically … user should not need to generate one"); another's scanned in
// replaces it. One run at a time, as Show our code may ask while the first is still making it.
let syncKeyMaking = null;
export function ensureSyncKey() {
  if (syncKey()) return Promise.resolve(syncKey());
  syncKeyMaking ||= (async () => {
    const words = Sync.makeWords(await Sync.loadWordlist());
    const check = await Sync.checkCode(words);
    if (!syncKey()) setPreferences({ syncKey: { words, check, made: Date.now() } }); // unless one was scanned in meanwhile
    return syncKey();
  })().finally(() => { syncKeyMaking = null; });
  return syncKeyMaking;
}

// Show our code: this device's (made now if the quiet run hasn't yet).
export async function showSyncCode() {
  try {
    await ensureSyncKey();
  } catch (e) {
    console.error(e);
    toast("Couldn't make a code");
    return;
  }
  openSync('show');
}

export function openSync(mode) {
  syncOpen = { mode, lastFocus: document.activeElement };
  const k = syncKey();
  els.syncShowPane.hidden = mode !== 'show';
  els.syncJoinPane.hidden = mode !== 'join';
  if (mode === 'show') {
    els.syncTitle.textContent = 'Link a device';
    els.syncWords.textContent = k.words.join(' ');
    // Watched while it's open: the other device, once it's scanned this, shows up within seconds. And
    // "here" posted, so the other can tell it has the right code before it sends anything.
    setPreferences({ syncShown: Date.now() });
    syncKeys().then(async (keys) => Nostr.publishAll([await Nostr.hereEvent(deviceId(), deviceLabel(), keys)])).catch((e) => console.warn('No "here" sent:', e));
    const seen = Object.keys(getPreferences().syncSeen || {}).length;
    syncOpen.poll = setInterval(async () => {
      await syncNow();
      const p = getPreferences();
      if (syncOpen?.mode !== 'show' || Object.keys(p.syncSeen || {}).length <= seen) return;
      const newest = Object.values(p.syncSeen).sort((a, b) => b.at - a.at)[0];
      closeSync();
      toast(`Linked with ${newest.name}`, { tone: 'good' });
    }, 4000);
    els.syncQr.replaceChildren();
    drawQr(Sync.keyText(k.words));
  } else {
    els.syncTitle.textContent = 'Scan another code';
    els.syncInput.value = '';
    els.syncInputNote.textContent = '';
    // iOS sets a field's text 3px further in from each side than its padding says, and that can't be
    // undone, so the layer that underlines a wrong word moves in the same (the known workaround).
    els.syncMirror.style.paddingInline = IS_IOS ? '15px' : '';
    checkTypedKey();
    els.syncScanNote.hidden = true;
    els.syncUse.disabled = true;
    els.syncCamera.hidden = true;
    els.syncScan.hidden = false;
  }
  els.syncModal.hidden = false;
  setModalOpen(true);
  (mode === 'join' ? els.syncScan : els.syncModal.querySelector('.modal-close')).focus({ preventScroll: true });
}

export function closeSync() {
  const o = syncOpen;
  if (!o) return;
  stopScan();
  clearInterval(o.poll);
  syncOpen = null;
  els.syncModal.hidden = true;
  renderSyncRow(); // a code shown: Sync now, under it (manual only, 2026-12-15)
  setModalOpen(!!document.querySelector('.modal:not([hidden])')); // Settings, under it
  o.lastFocus?.focus?.({ preventScroll: true });
}

// The QR code as SVG, its colours the theme's QR tokens (black on white in every theme).
async function drawQr(text) {
  const { default: qrcode } = await import('../vendor/qrcode.mjs');
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const q = 4; // the quiet zone round it, in modules, as the standard asks
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q},${r + q}h1v1h-1z`;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n + 2 * q} ${n + 2 * q}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'A code to scan on the other device');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const paper = document.createElementNS(ns, 'rect');
  paper.setAttribute('class', 'qr-paper');
  paper.setAttribute('width', '100%');
  paper.setAttribute('height', '100%');
  const ink = document.createElementNS(ns, 'path');
  ink.setAttribute('class', 'qr-ink');
  ink.setAttribute('d', d);
  svg.append(paper, ink);
  if (syncOpen?.mode === 'show') els.syncQr.replaceChildren(svg);
}

// What's typed (2026-12-03, the user: "no need to tell the user a is spelled wrong - they haven't even
// typed a word yet", autocomplete "rather than the annoying warning", a red squiggle "so long as nothing
// jumps"). The word at the caret, while it's being typed, is wrong only once no word in the list starts
// so; the rest, once they aren't whole words. A wrong one gets a wavy line (the layer over the field),
// and no note. The words the one at the caret could become are offered in the row under the field,
// in place of the note, as many as fit; tapping one puts it in, and a space after it.
function typedWord() {
  const input = els.syncInput;
  if (document.activeElement !== input || input.selectionStart !== input.selectionEnd) return null;
  const at = input.selectionEnd;
  return Sync.wordSpans(input.value).find((w) => w.start <= at && at <= w.end) || null;
}

export async function checkTypedKey() {
  const list = await Sync.loadWordlist();
  const input = els.syncInput;
  if (/[\r\n]/.test(input.value)) { // pasted lines: one line of words
    const at = input.selectionEnd;
    input.value = input.value.replace(/\r\n?|\n/g, ' ');
    input.setSelectionRange(at, at);
  }
  const text = input.value;
  const { words, ok } = Sync.readWords(text, list);
  const typing = typedWord();
  const could = typing ? Sync.wordsStarting(typing.word, list) : [];
  const bad = Sync.wordSpans(text).filter((w) => !list.set.has(w.word) && !(typing && w.start === typing.start && could.length));
  const parts = [];
  let from = 0;
  for (const w of bad) {
    parts.push(text.slice(from, w.start), popEl('span', 'sync-bad', text.slice(w.start, w.end)));
    from = w.end;
  }
  els.syncMirror.replaceChildren(...parts, text.slice(from));
  els.syncMirror.scrollTop = input.scrollTop;

  // Offered: what the word could become, unless it's whole already (no word starts another).
  const offer = could.length && !(could.length === 1 && could[0] === typing.word) ? could.slice(0, 3) : [];
  els.syncSuggest.replaceChildren(...offer.map((w) => Object.assign(popEl('button', '', w), { type: 'button' })));
  els.syncSuggest.hidden = !offer.length;
  while (els.syncSuggest.children.length > 1 && els.syncSuggest.scrollWidth > els.syncSuggest.clientWidth) els.syncSuggest.lastElementChild.remove();
  els.syncInputNote.hidden = !!offer.length;
  els.syncUse.disabled = !ok;
  els.syncInputNote.textContent = words.length > Sync.KEY_WORDS ? 'Six words only.'
    : !ok && words.length && words.length < Sync.KEY_WORDS ? `${words.length} of six words.` : '';
}

// A word offered, in place of the one at the caret, then a space (none after the sixth), the caret
// after it and the keyboard still up.
export function takeSuggestion(word) {
  const input = els.syncInput;
  const typing = typedWord();
  if (!typing) return;
  const before = input.value.slice(0, typing.start);
  const after = input.value.slice(typing.end);
  const last = Sync.wordSpans(before + word + after).length >= Sync.KEY_WORDS && !after.trim();
  const space = last || /^\s/.test(after) ? '' : ' ';
  input.value = before + word + space + after;
  const at = (before + word + space).length + (space ? 0 : after.match(/^\s*/)[0].length);
  input.focus({ preventScroll: true });
  input.setSelectionRange(at, at);
  checkTypedKey();
}

// Link: this device takes the code typed or scanned, once it's found another device under it: the
// "here" a device posts while showing its code, or a linked device's snapshot (2026-12-03, the user's
// call). So a slip that still makes six good words links to nothing and sends nothing. Which device's
// code two share doesn't matter (each sends all it has and merges the other's), so taking another's
// needs no asking.
export async function useTypedKey() {
  const list = await Sync.loadWordlist();
  const { words, ok } = Sync.readWords(els.syncInput.value, list);
  if (!ok) return;
  els.syncUse.disabled = true;
  els.syncInputNote.textContent = 'Looking for the other device…';
  let found;
  try {
    const keys = await Nostr.keysFrom(words);
    const { events, reached } = await Nostr.fetchAll(keys);
    if (!reached) throw new Error('no relay answered');
    found = await Nostr.othersFrom(events, keys, await keys.tag(deviceId()));
  } catch (e) {
    console.warn('Linking failed:', e);
    if (syncOpen?.mode === 'join') {
      els.syncInputNote.textContent = "Couldn't reach the sync servers. Try again.";
      els.syncUse.disabled = false;
    }
    return;
  }
  if (syncOpen?.mode !== 'join') return; // closed while it looked
  if (!found.length) {
    els.syncInputNote.textContent = 'No device found. Is the other one showing its code?'; // two lines at most, in the row's height (2026-12-03)
    els.syncUse.disabled = false;
    return;
  }
  if (syncKey()?.words.join(' ') !== words.join(' ')) {
    // Linked under the old code: a note there for the others to follow, so the group moves as one.
    if (syncLinked() && syncKey()) {
      try {
        const old = await syncKeys();
        await Nostr.publishAll([await Nostr.movedEvent(deviceId(), deviceLabel(), words, old)]);
      } catch (e) {
        console.warn('No moved note left:', e);
      }
    }
    setPreferences({ syncKey: { words, check: await Sync.checkCode(words), made: Date.now() }, syncSeen: {}, syncPushed: null });
  }
  setPreferences({ syncLinked: true });
  closeSync();
  renderSyncRow();
  toast(`Linked with ${found[0].name}`, { tone: 'good' });
  syncNow({ manual: true });
  // The other device sends its own once it sees this one's (within seconds, while its code is shown):
  // look again shortly, rather than in a few minutes.
  for (const wait of [12, 30, 60]) setTimeout(() => syncNow(), wait * 1000);
}

function scanNote(text) {
  els.syncScanNote.hidden = !text;
  els.syncScanNote.textContent = text || '';
}

export async function startScan() {
  const typeInstead = (why) => {
    scanNote(`${why} Type the six words instead.`);
    els.syncInput.focus();
  };
  if (!navigator.mediaDevices?.getUserMedia) return typeInstead('No camera here.');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch (e) {
    return typeInstead(e.name === 'NotAllowedError' ? 'No camera access.' : 'No camera found.');
  }
  if (!syncOpen || syncOpen.mode !== 'join') { // closed while the browser asked
    stream.getTracks().forEach((t) => t.stop());
    return;
  }
  syncOpen.stream = stream;
  els.syncVideo.srcObject = stream;
  els.syncCamera.hidden = false;
  els.syncScan.hidden = true;
  scanNote('Point it at the code on the other device.');
  await els.syncVideo.play().catch(() => {});
  let read;
  try {
    read = await qrReader();
  } catch {
    stopScan();
    return typeInstead("The camera didn't start.");
  }
  const list = await Sync.loadWordlist();
  const tick = async () => {
    if (!syncOpen?.stream) return;
    const text = await read(els.syncVideo).catch(() => null);
    if (!syncOpen?.stream) return;
    if (text) {
      const r = Sync.readWords(text, list);
      if (r.ok) {
        stopScan('Got it.');
        els.syncInput.value = r.words.join(' ');
        checkTypedKey();
        els.syncUse.focus();
        return;
      }
      scanNote("That's a different kind of code.");
    }
    syncOpen.timer = setTimeout(tick, 200);
  };
  tick();
}

// A function from a video frame to a QR code's text (or null): the browser's own reader, or jsQR.
async function qrReader() {
  if ('BarcodeDetector' in window) {
    try {
      if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        const detector = new BarcodeDetector({ formats: ['qr_code'] });
        return async (video) => (await detector.detect(video))[0]?.rawValue || null;
      }
    } catch { /* jsQR, then */ }
  }
  if (!window.jsQR) {
    await new Promise((resolve, reject) => {
      const tag = Object.assign(document.createElement('script'), { src: 'vendor/jsQR.js', onload: resolve, onerror: reject });
      document.head.append(tag);
    });
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    const scale = Math.min(1, 640 / Math.max(w, h)); // smaller frames read faster, and a key's code is coarse
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data || null;
  };
}

// The camera off, and the Scan button back. `note` says why, if anything.
export function stopScan(note = '') {
  const o = syncOpen;
  if (!o) return;
  clearTimeout(o.timer);
  o.stream?.getTracks().forEach((t) => t.stop());
  o.stream = null;
  els.syncVideo.srcObject = null;
  els.syncCamera.hidden = true;
  els.syncScan.hidden = false;
  if (note) scanNote(note);
}

// ---------- sync (Settings → Sync, 2026-12-03; docs/backup.md "Sync"; nostr.js) ----------
// Each linked device publishes its whole state, encrypted, to a few public Nostr relays, and merges in
// the others' (backup.js: safe in any order and to repeat). No progress goes out until devices are
// linked: this one scanned another's code and found a device under it, or another's state turned up
// under ours (prefs.syncLinked). Till then a device that has shown its code (prefs.syncShown, when)
// only posts "here" while showing it, and looks for a day. Settings stay each device's own.
// prefs: syncAt (last sync), syncFailed, syncSeen (each other device: { name, at }), syncPushed (what
// was sent last, so an unchanged state isn't sent again).
const syncState = { busy: null, keys: null, keysFor: '' };
const syncLinked = () => !!getPreferences().syncLinked;

// Manual only (2026-12-15, the user: "I'd like the app to not try to connect to nostr unless prompted.
// I think this means manual sync only"): it connects on Sync now, and while linking (showing the code,
// posting "here" and looking every few seconds while it shows; just after joining, a few looks for the
// other's state), each a tap's doing. Till then it synced on launch, every 3 minutes while open, on
// going to the background and on coming back after a minute; and a device that had shown its code
// looked on launch for a day. That device now finds it's linked at its next Sync now (renderSyncRow
// shows the button once the code's been shown).

async function syncKeys() {
  const k = syncKey();
  if (!k) return null;
  const id = k.words.join(' ');
  if (syncState.keysFor !== id) {
    syncState.keys = await Nostr.keysFrom(k.words);
    syncState.keysFor = id;
  }
  return syncState.keys;
}

// One sync: fetch and merge the others', then send this device's if linked and changed. One at a time;
// a second call waits on the first.
export function syncNow({ manual = false } = {}) {
  if (syncState.busy) return syncState.busy;
  syncState.busy = (async () => {
    renderSyncRow();
    try {
      await runSync(manual);
    } catch (e) {
      console.warn('Sync failed:', e);
      setPreferences({ syncFailed: Date.now() });
      if (manual) toast("Couldn't sync");
    }
  })().finally(() => {
    syncState.busy = null;
    renderSyncRow();
  });
  return syncState.busy;
}

async function runSync(manual, moved = false) {
  const keys = await syncKeys();
  if (!keys) return;
  const ctx = backupContext();
  const mine = await keys.tag(ctx.deviceId);
  const { events, reached } = await Nostr.fetchAll(keys);
  if (!reached) {
    setPreferences({ syncFailed: Date.now() });
    if (manual) toast("Couldn't reach the sync servers");
    return;
  }
  // Another device moved the group to a new code since this one joined its code: follow it, and sync
  // there. Only a move after joining counts, so two moving at once can't send a third back and forth.
  const k = syncKey();
  const move = (await Nostr.movesFrom(events, keys, mine)).filter((m) => m.at > (k.made || 0)).sort((a, b) => b.at - a.at)[0];
  if (move && !moved && move.words.join(' ') !== k.words.join(' ') && Sync.readWords(move.words.join(' '), await Sync.loadWordlist()).ok) {
    setPreferences({ syncKey: { words: move.words, check: await Sync.checkCode(move.words), made: Date.now() }, syncSeen: {}, syncPushed: null });
    toast(`Sync moved to a new code with ${move.name}`, { tone: 'good' });
    return runSync(manual, true);
  }
  const snaps = await Nostr.snapshotsFrom(events, keys, mine);
  // Merged in one go, with no wait between reading the store and saving it, so nothing done meanwhile
  // is lost.
  const before = loadStore();
  let store = before;
  const seen = { ...(getPreferences().syncSeen || {}) };
  const names = [];
  for (const snap of snaps) {
    const read = Backup.readFile(snap.text);
    if (!read.ok || read.file.device?.id === ctx.deviceId) continue;
    store = Backup.mergeInto(store, read, ctx).store;
    const name = read.file.device?.name || 'another device';
    seen[snap.base] = { name, at: snap.at };
    names.push(name);
  }
  const changed = store !== before && JSON.stringify(store) !== JSON.stringify(before);
  if (changed) {
    store.prefs = loadStore().prefs; // prefs aren't merged: this device's, as they are
    saveStore(store);
    afterSyncMerge();
  }
  const linked = getPreferences().syncLinked || snaps.length > 0;
  setPreferences({ syncSeen: seen, syncLinked: linked });
  renderSyncRow();
  // This device's state, if linked and changed since it was last sent (or asked for).
  if (linked) {
    const file = Backup.exportFrom(loadStore(), ctx);
    const text = JSON.stringify(file);
    const sig = await sha256Hex(JSON.stringify(file.sections));
    if (manual || sig !== getPreferences().syncPushed) {
      const took = await Nostr.publishAll(await Nostr.snapshotEvents(text, ctx.deviceId, keys));
      if (took) setPreferences({ syncPushed: sig });
      else if (manual) toast("Couldn't send to the sync servers");
    }
  }
  setPreferences({ syncAt: Date.now(), syncFailed: null });
  if (changed && (manual || state.view === 'home')) toast(`Synced from ${[...new Set(names)].join(', ')}`, { tone: 'good' });
}

const sha256Hex = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

// What's on screen from the store, brought up to date after a merge: the lists' caches, Home's
// progress, the page's list. A card mid-question is left as it is (its next card sees the new state).
function afterSyncMerge() {
  scopeCache.clear();
  if (state.view === 'home' && !setupPending()) renderProgress();
  if (state.view === 'wordlist') renderWordlist();
  renderDeckButton();
  if (state.view === 'alphabet' && alphaPageNow() === 'letters') renderAlphabet(); // its lists
  vocabListsChanged();
}
