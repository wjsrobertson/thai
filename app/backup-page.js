// Settings, backups: export, load and undo (backup.js).
import * as Backup from '../backup.js';
import { APP_VERSION } from '../version.js';
import { cardHistory } from './data.js';
import { knownSenses } from './known.js';
import { keyKind } from './lists.js';
import { IS_IOS } from './offline.js';
import { splitItemKey } from './review.js';
import { DAY, els, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences, SETTINGS_MIGRATIONS } from './store.js';
import { confirmDialog, fmtCount, plural, toast } from './ui.js';

// ---------- backup (Settings → Sync & Backup) ----------
// Export and Load since 2026-10-07; since 2026-12-03 (docs/backup.md, the user: "forward and backwards
// compatible for any changes we make") the file is backup.js's: sections, each versioned, read by any
// version later or earlier, and a load merges into what's here (or replaces it) after a preview. What
// was here before a load is kept in IndexedDB for 30 days: Undo the last load.

// This device: an id made the first time it's needed, so each device's days stay apart when merged
// (backup.js combinedDaily), and a name for the file and the preview.
export function deviceId() {
  const prefs = getPreferences();
  if (prefs.deviceId) return prefs.deviceId;
  const id = 'd-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
  setPreferences({ deviceId: id });
  return id;
}
function deviceName() {
  const ua = navigator.userAgent;
  return /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad'
    : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac'
      : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'browser';
}
// What other devices call this one, in the preview and Sync's row: the browser too off the iPhone and
// iPad, so two browsers on one computer (the user tests sync between them) can be told apart.
export function deviceLabel() {
  const name = deviceName();
  if (name === 'iPhone' || name === 'iPad') return name;
  const ua = navigator.userAgent;
  const browser = /Firefox\//.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return browser ? `${browser} on ${name}` : name;
}
// The settings migrations' names (SETTINGS_MIGRATIONS): taking a file's settings brings its list of
// those with them, so the ones it hasn't had run on the next start; the store's own stay as they are.
export function backupContext() {
  return Backup.makeContext({
    decks: state.decks, history: cardHistory, deviceId: deviceId(), deviceName: deviceLabel(), app: APP_VERSION,
    isPhrase: (key) => keyKind(key) === 'phrases', settingsMigrations: SETTINGS_MIGRATIONS.map(([name]) => name),
    senses: knownSenses,
  });
}

export async function exportBackup() {
  const ctx = backupContext();
  const backup = Backup.exportFrom(loadStore(), ctx);
  const day = backup.exported.slice(0, 10);
  const name = `learnthai-${day}-${deviceName().toLowerCase()}.json`;
  const file = new File([JSON.stringify(backup, null, 1)], name, { type: 'application/json' });
  const done = () => { setPreferences({ lastExport: Date.now() }); renderBackupRow(); };
  // iPhone: the share sheet ("Save to Files"); a download link can just open the file there.
  if (IS_IOS && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Learn Thai backup' });
      done();
    } catch (e) {
      if (e.name !== 'AbortError') toast("Couldn't share the backup");
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  done();
  toast(`Saved ${name}`);
}

// A part of a backup this device loaded before its version knew it (store.held), now that it does (2026-12-16;
// docs/backup.md had promised it, and only progress on cards was tried again).
export function applyHeldParts() {
  const store = loadStore();
  if (!store.held?.sections) return;
  const next = Backup.releaseHeld(store, backupContext());
  if (next) saveStore(next);
}

// The preview: where the file's from, and what merging it would change here (a dry run).
function backupPreview(read, report) {
  const f = read.file;
  const when = f.exported ? new Date(f.exported).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'an unknown date';
  const lines = [`${f.device?.name ? `From ${f.device.name}, ${when}` : `A backup from ${when}`}${f.app ? ` (version ${f.app})` : ''}.`];
  const it = report.items;
  const cards = it.newer + it.older + it.added + it.same;
  if (cards) {
    const parts = [it.newer && `${fmtCount(it.newer)} newer than here`, it.added && `${fmtCount(it.added)} new here`, it.older && `${fmtCount(it.older)} older (kept as they are here)`].filter(Boolean);
    lines.push(`Progress on ${plural(cards, 'card')}${parts.length ? `: ${parts.join(', ')}` : ', the same as here'}.`);
  }
  const lists = report.words.added + report.stories.added + report.clfs.added + report.letters.added;
  const changed = report.words.changed + report.stories.changed + report.clfs.changed + report.letters.changed;
  if (lists || changed) lines.push([lists && `${plural(lists, 'list')} new`, changed && `${plural(changed, 'list')} with changes`].filter(Boolean).join(', ') + '.');
  if (report.known.added + report.known.newer) lines.push(`Vocabulary: ${plural(report.known.added + report.known.newer, 'answer')} to add or update.`);
  if (it.held) lines.push(`${plural(it.held, 'card')} this version doesn't have: kept for later.`);
  if (report.held.length || read.notes.includes('newer')) lines.push('Parts from a newer version: kept for later, and saved again in your exports.');
  lines.push('Merge keeps everything here and adds what the file has. Replace makes this device a copy of the file.');
  return lines.join('\n');
}

export async function loadBackup(file) {
  const read = Backup.readFile(await file.text());
  if (!read.ok) {
    toast("That file isn't a Learn Thai backup");
    return;
  }
  const ctx = backupContext();
  const store = loadStore();
  const { report } = Backup.mergeInto(store, read, ctx, { mode: 'merge' });
  const answer = await confirmDialog({
    title: 'Load this backup?',
    message: backupPreview(read, report),
    confirmLabel: 'Merge',
    alt: { label: 'Replace' },
    check: { label: 'Also take its settings', checked: false },
  });
  if (!answer.choice) return;
  const mode = answer.choice === 'alt' ? 'replace' : 'merge';
  if (mode === 'replace') {
    const ok = await confirmDialog({
      title: 'Replace this device?',
      message: `This device's progress, lists and Vocabulary answers (${backupSummary(store)}) give way to the file's. You can undo it for 30 days (Settings → Sync & Backup).`,
      confirmLabel: 'Replace',
      danger: true,
    });
    if (!ok) return;
  }
  const merged = Backup.mergeInto(store, read, ctx, { mode, takeSettings: answer.checked || mode === 'replace' });
  await safetyPut({ at: Date.now(), store });
  saveStore(merged.store);
  try { sessionStorage.setItem('learnthai:toast', mode === 'replace' ? 'Backup loaded in place of what was here' : 'Backup merged'); } catch { /* no toast then */ }
  location.reload();
}

// A line about a store, for the Replace confirm: lists and progress (from 2026-10-07).
function backupSummary(store) {
  const keys = new Set(Object.keys(store.items || {}).map((k) => splitItemKey(k)[0]));
  const alpha = [...keys].filter((k) => k.startsWith('abc:')).length;
  const studied = keys.size - alpha;
  const progress = `progress on ${studied}` + (alpha ? ` and ${alpha} from the Alphabet` : '');
  const n = (store.lists || []).filter((l) => l.kind !== 'phrases').length;
  const phrases = (store.lists || []).length - n;
  const known = Object.values(store.known || {}).filter((k) => k === 1).length;
  const stories = (store.storyLists || []).length;
  return `${plural(n, 'list')}` + (phrases ? `, ${plural(phrases, 'phrase list')}` : '')
    + (stories ? `, ${plural(stories, 'story list')}` : '') + `, ${progress}` + (known ? `, ${plural(known, 'word')} known` : '');
}

// What was here before the last load, in IndexedDB (a store can be megabytes; localStorage holds
// the live one), for 30 days.
const SAFETY_DAYS = 30;
function safetyDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('learnthai-safety', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copies');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function safetyCall(mode, fn) {
  try {
    const db = await safetyDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('copies', mode);
      const req = fn(tx.objectStore('copies'));
      tx.oncomplete = () => { db.close(); resolve(req?.result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  } catch (e) {
    console.warn('The safety copy failed:', e);
    return undefined;
  }
}
const safetyPut = (copy) => safetyCall('readwrite', (os) => os.put(copy, 'before-load'));
const safetyGet = () => safetyCall('readonly', (os) => os.get('before-load'));
const safetyClear = () => safetyCall('readwrite', (os) => os.delete('before-load'));

export async function undoLastLoad() {
  const copy = await safetyGet();
  if (!copy?.store) return renderBackupRow();
  const when = new Date(copy.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const ok = await confirmDialog({
    title: 'Undo the last load?',
    message: `This device goes back to how it was before the backup was loaded on ${when}. Anything done since is lost.`,
    confirmLabel: 'Undo the load',
    danger: true,
  });
  if (!ok) return;
  saveStore(copy.store);
  await safetyClear();
  try { sessionStorage.setItem('learnthai:toast', 'Back to how it was before the load'); } catch { /* no toast then */ }
  location.reload();
}

// The Backup row: when this device last exported, and Undo while there's a copy to go back to.
export async function renderBackupRow() {
  const last = getPreferences().lastExport;
  els.backupLast.hidden = !last;
  if (last) {
    const days = Math.floor((Date.now() - last) / DAY);
    els.backupLast.textContent = `Last exported ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}.`;
  }
  const copy = await safetyGet();
  const fresh = copy?.at && Date.now() - copy.at < SAFETY_DAYS * DAY;
  if (copy && !fresh) safetyClear();
  els.backupUndo.hidden = !fresh;
}
