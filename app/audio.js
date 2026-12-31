// Sound: the recordings, the browser's voice, the download queue, spelling aloud, and waveforms.
import { isSpellable, letterSpelling, schoolSpelling, vowelSpelling } from '../spell.js';
import { currentCard } from './cards.js';
import { clfData, loadClf } from './classifiers.js';
import { cardKey, cardSay } from './data.js';
import { finishDownloadAll, launched, offline, renderOffline } from './offline.js';
import { isMuted, mutedNotice } from './settings.js';
import { setupPending } from './setup.js';
import { els, state } from './state.js';
import { getSettings } from './store.js';
import { clamp } from './ui.js';
import { stopReadAloud } from './wordlist.js';

// Listen → English's front: the word's waveform, drawn from its recording (the user's idea,
// 2026-10-08; a big 🔊 before). It lights up as the word plays, and a tap plays it again (it plays
// by itself as the card appears). It's a button, so a tap on it never turns the card. Until the
// clip is decoded, or for a word with no recording, it shows a soft generic shape.
const WAVE_BARS = 30;
const WAVE_PLACEHOLDER = Array.from({ length: WAVE_BARS }, (_, i) => 0.18 + 0.22 * Math.sin((Math.PI * (i + 0.5)) / WAVE_BARS));

export function listenButton(thai, { play = () => speak(thai), plain = false } = {}) { // plain: no shape, and it doesn't light by its clip
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'listen-btn listen-wave';
  b.title = 'Play it again';
  b.setAttribute('aria-label', b.title);
  for (const h of WAVE_PLACEHOLDER) {
    const bar = document.createElement('i');
    bar.style.setProperty('--h', h.toFixed(3));
    b.append(bar);
  }
  const url = plain ? null : sampleUrl(thai, 'th');
  if (url) {
    b.dataset.url = url;
    waveformOf(url).then((wave) => {
      if (!wave) return;
      b.wave = wave;
      wave.peaks.forEach((h, i) => b.children[i].style.setProperty('--h', h.toFixed(3)));
    });
  }
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    play();
  });
  return b;
}

// A clip's shape: WAVE_BARS loudness levels (0–1) across the speech, with the silence edge-tts pads
// every clip with trimmed off, and where the speech starts and ends (seconds), so the bars light up
// in step. `tail` is when the voice has really stopped (a gentler threshold, so a soft ending counts,
// plus a little): the clip's last second or so is silence, and from `tail` it no longer looks like
// it's playing (tickPlayback). Cached per clip (waveInfo once decoded); null if it can't be fetched
// or decoded.
const waveforms = new Map();
const waveInfo = new Map();
const TAIL_MARGIN = 0.12;

function waveformOf(url) {
  if (!waveforms.has(url)) {
    waveforms.set(url, (async () => {
      const res = await fetch(sampleCache.get(url) || url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const audio = await new Promise((resolve, reject) => new Ctx(1, 1, 44100).decodeAudioData(buf, resolve, reject));
      const data = audio.getChannelData(0);
      let max = 0;
      for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
      if (!max) return null;
      const quiet = max * 0.04;
      let a = 0;
      let z = data.length - 1;
      while (a < z && Math.abs(data[a]) < quiet) a++;
      while (z > a && Math.abs(data[z]) < quiet) z--;
      let y = data.length - 1;
      while (y > z && Math.abs(data[y]) < max * 0.01) y--;
      const levels = [];
      const step = (z - a + 1) / WAVE_BARS;
      for (let k = 0; k < WAVE_BARS; k++) {
        let sum = 0;
        let n = 0;
        for (let i = Math.floor(a + k * step); i < Math.floor(a + (k + 1) * step); i++, n++) sum += data[i] * data[i];
        levels.push(Math.sqrt(sum / Math.max(1, n)));
      }
      const top = Math.max(...levels) || 1;
      return {
        peaks: levels.map((v) => 0.08 + 0.92 * (v / top) ** 0.7),
        start: a / audio.sampleRate,
        end: (z + 1) / audio.sampleRate,
        tail: (y + 1) / audio.sampleRate + TAIL_MARGIN,
      };
    })().catch(() => null).then((wave) => {
      waveInfo.set(url, wave);
      return wave;
    }));
  }
  return waveforms.get(url);
}

// While a clip plays, any waveform of it on screen lights up to where the voice has got to. Once
// the voice has stopped (its `tail`), the rest of the clip is silence, so the speakers and waveform
// go back to rest as if it had ended (2026-10-08: the user saw them stay lit about a second after
// สวัสดีครับ). The audio itself still runs to the end, so Read all's pacing is unchanged.
let playingUrl = null;
export let speechOver = false;

function tickPlayback() {
  const playing = !!playingUrl && !sampleAudio.paused;
  const t = sampleAudio.currentTime;
  const over = playing && t >= (waveInfo.get(playingUrl)?.tail ?? Infinity);
  lightSpokenWord(playing && !over, t);
  if (over && speakingText !== null && !speechOver) {
    speechOver = true;
    markSpeakers();
  }
  for (const w of document.querySelectorAll('.listen-wave')) {
    let lit = 0;
    if (playing && !over && w.dataset.url === playingUrl) {
      const { start = 0, end = sampleAudio.duration || 1 } = w.wave || {};
      lit = Math.round(clamp((t - start) / Math.max(0.05, end - start), 0, 1) * WAVE_BARS);
    } else if (playing && !over && w.dataset.url) {
      // Its word within a joined clip (Listen's, between two mid tones): lit while that word is said, not the others.
      const part = joinedAt.get(playingUrl)?.find((p) => p.url === w.dataset.url);
      if (part && t >= part.from && t <= part.to) lit = Math.round(((t - part.from) / Math.max(0.05, part.to - part.from)) * WAVE_BARS);
    }
    [...w.children].forEach((bar, i) => bar.classList.toggle('on', i < lit));
  }
  if (playing && !over) requestAnimationFrame(tickPlayback);
}

// Reading: the word being said lights up in its line as a sentence plays, from its own speaker,
// a story's Read (2026-10-12, the user's request; Read all too, till 2026-11-22). The timings are the voice's own
// (data/audio/timings.json, made by tools/word_timings.py): its words are finer than the passage's
// (ผู้ก่อการร้าย comes as ผู้ ก่อ การ ร้าย), and each lights the passage word it falls in, from the
// moment it starts until the next one does. A sentence without timings plays unlit.
let wordTimings = null;  // sentence -> [c, start ms, end ms, …], once loaded (loadWordTimings)
let litWord = null;

export async function loadWordTimings() {
  if (wordTimings) return;
  wordTimings = {};
  try {
    const res = await fetch('data/audio/timings.json', { cache: 'no-cache' });
    if (res.ok) wordTimings = (await res.json()).words || {};
  } catch {
    // offline and never cached: sentences play unlit
  }
}

function lightSpokenWord(playing, t) {
  let span = null;
  const times = playing && speakingText !== null && wordTimings?.[speakingText];
  if (times?.length) {
    const ms = t * 1000;
    let c = -1;
    for (let i = 0; i < times.length && times[i + 1] <= ms; i += 3) c = times[i];
    if (c >= 0) {
      // Read's lines, or the word dialog's (contextSection).
      const row = [...els.readerLines.children, ...els.wordModalBody.querySelectorAll('.ctx-line')].find((r) => r.dataset.say === speakingText);
      span = row ? [...row.querySelectorAll('[data-c0]')].find((x) => +x.dataset.c0 <= c && c < +x.dataset.c1) ?? null : null;
    }
  }
  if (span === litWord) return;
  litWord?.classList.remove('speaking');
  span?.classList.add('speaking');
  litWord = span;
}

// ---------- TTS ----------

export let thaiVoice = null;
let englishVoice = null;
export let sampleFiles = { th: {}, en: {}, sp: {}, zh: {}, yue: {}, km: {} };  // lang -> text -> MP3 in data/audio/ (see loadAudioManifest)
let sayText = new Map();  // card thai -> what to say instead, from the optional `say` field (e.g. ก -> กอ ไก่)
export function useRecordings(files, decks) {
  sampleFiles = files;
  sayText = new Map(decks.flatMap((d) => d.cards.filter((c) => c.say).map((c) => [c.thai, c.say])));
}
const sampleAudio = new Audio();
// Waveforms on screen light up as it plays, and speakers rest once the voice stops (tickPlayback).
sampleAudio.addEventListener('playing', () => requestAnimationFrame(tickPlayback));
let finishSample = null;    // settles the in-flight playSample() promise

// The current deck's clips are fetched in the background when it's selected and held as blob
// URLs, so playback never waits on the network. LRU-capped so browsing decks doesn't grow
// memory without bound (a 50-card deck is ~100 clips, ~1.2 MB).
const SAMPLE_CACHE_MAX = 600;
const sampleCache = new Map();  // clip URL -> blob URL; Map order doubles as LRU order

// Blob URL for a cached clip (marking it recently used), else the network URL.
function cachedSampleUrl(url) {
  const blobUrl = sampleCache.get(url);
  if (!blobUrl) return url;
  sampleCache.delete(url);
  sampleCache.set(url, blobUrl);
  return blobUrl;
}

function cacheSample(url, blobUrl) {
  sampleCache.set(url, blobUrl);
  for (const [oldUrl, oldBlobUrl] of sampleCache) {
    if (sampleCache.size <= SAMPLE_CACHE_MAX) break;
    if (oldBlobUrl === sampleAudio.src) continue; // never pull a clip out from under the player
    sampleCache.delete(oldUrl);
    URL.revokeObjectURL(oldBlobUrl);
  }
}

// The clips for what's on screen (a topic, or a Review session) go to the front of the audio
// queue: its Thai words, the parts their spellings are read with (in the current style), then the
// English. The Thai and English are kept in memory too, for instant playback. A newer call
// replaces the last one's clips that haven't been fetched yet.
// At most PRELOAD_MAX words: a group or category can hold hundreds, and fetching all of them at
// launch kept a phone busy for seconds (2026-10-07: 1,216 clips for a 593-word category). Then
// it's the words likely to play soon, the top of the list (Cards goes through it in order since the
// lists spike, 2026-10-20; before, the words in Cards came first). Anything else is fetched when it's played.
const PRELOAD_MAX = 80;
export function preloadDeckAudio(deck) {
  if (setupPending()) return; // not while the first run's steps show: one clip to hear, no more (finishSetup preloads)
  if (getSettings().audioSource !== 'samples') {
    queuePageAudio([]);
    return;
  }
  const cards = deck.cards.slice(0, PRELOAD_MAX);
  const entries = [];
  const add = (url, keep) => url && entries.push({ url, keep });
  for (const c of cards) add(sampleUrl(cardSay(c), 'th'), true);
  for (const c of cards) {
    for (const step of (spellingFor(c) || []).flat()) if (!step.gap && !step.word) add(sampleUrl(step.say, 'sp'), false);
  }
  for (const c of cards) add(sampleUrl(c.english, 'en'), true);
  queuePageAudio(entries);
}

// ---------- the audio queue ----------
// One queue fetches clips ahead of playback, AUDIO_JOBS at a time: the page's clips at the front
// (preloadDeckAudio), "Download all audio" behind them. A clip that's already loaded isn't queued.
// Items: { file, url, keep, page, bulk }. keep = hold it in memory (sampleCache) too; page = for
// what's on screen; bulk = for "Download all audio". `items` holds the ones not taken yet, by file;
// `order` is the fetch order (an item no longer in `items` is skipped).
const AUDIO_JOBS = 6;
const audioQueue = { order: [], items: new Map(), workers: 0 };

export function queuePageAudio(entries) {
  // The last page's clips not fetched yet are dropped, unless "Download all audio" wants them.
  for (const item of audioQueue.items.values()) {
    if (!item.page) continue;
    item.page = false;
    item.keep = false;
    if (!item.bulk) audioQueue.items.delete(item.file);
  }
  const front = [];
  for (const { url, keep } of entries) {
    const file = url.split('/').pop();
    if (keep ? sampleCache.has(url) : offline.have?.has(file)) continue; // already loaded
    let item = audioQueue.items.get(file);
    if (item?.page) continue; // listed twice
    if (!item) {
      item = { file, url, keep: false, page: false, bulk: false };
      audioQueue.items.set(file, item);
    }
    item.page = true;
    item.keep = keep;
    front.push(item);
  }
  const first = new Set(front);
  audioQueue.order = front.concat(audioQueue.order.filter((i) => !first.has(i) && audioQueue.items.get(i.file) === i));
  pumpAudio();
}

export function queueBulkAudio(files) {
  for (const file of files) {
    const item = audioQueue.items.get(file);
    if (item) {
      item.bulk = true;
      continue;
    }
    const added = { file, url: `data/audio/${file}`, keep: false, page: false, bulk: true };
    audioQueue.items.set(file, added);
    audioQueue.order.push(added);
  }
  pumpAudio();
}

export function dropBulkAudio() {
  for (const item of audioQueue.items.values()) {
    if (!item.bulk) continue;
    item.bulk = false;
    if (!item.page) audioQueue.items.delete(item.file);
  }
}

// Start workers, once the app has finished opening. When the last one finds the queue empty, a
// "Download all audio" run is over.
function pumpAudio() {
  launched.then(() => {
    while (audioQueue.workers < AUDIO_JOBS && audioQueue.order.length) {
      audioQueue.workers += 1;
      audioWorker().finally(() => {
        audioQueue.workers -= 1;
        if (!audioQueue.workers && offline.running && offline.done != null) finishDownloadAll();
      });
    }
  });
}

async function audioWorker() {
  while (audioQueue.order.length) {
    const item = audioQueue.order.shift();
    if (audioQueue.items.get(item.file) !== item) continue; // dropped, or fetched already
    audioQueue.items.delete(item.file);
    await fetchQueuedAudio(item);
  }
}

let offlineRenderedAt = 0;
async function fetchQueuedAudio(item) {
  const { file, url } = item;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // With the service worker in control it saves each clip on the way through. Before it takes
    // control (the very first visit), "Download all audio" saves them here.
    let saved = !!navigator.serviceWorker?.controller;
    if (!saved && item.bulk) {
      await ClipStore.put(file, await res.clone().arrayBuffer());
      saved = true;
    }
    const blob = await res.blob();
    if (saved) offline.have?.add(file);
    if (item.keep) cacheSample(url, URL.createObjectURL(blob));
    if (item.bulk) offline.done += 1;
  } catch {
    // Offline, say: playback fetches the clip when it's needed.
    if (item.bulk) offline.failed += 1;
  }
  if (item.bulk && offline.running && performance.now() - offlineRenderedAt > 300) {
    offlineRenderedAt = performance.now();
    renderOffline();
  }
}

export function pickVoices() {
  const voices = window.speechSynthesis?.getVoices() || [];
  thaiVoice =
    voices.find((v) => v.lang === 'th-TH') ||
    voices.find((v) => v.lang?.startsWith('th')) ||
    voices.find((v) => /thai/i.test(v.name)) ||
    null;
  englishVoice =
    voices.find((v) => v.lang === 'en-GB') ||
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang?.startsWith('en')) ||
    null;
}

// An origin's Mandarin, Cantonese and Khmer: always the recording, as the browser's Thai voice can't read them.
const isForeign = (lang) => ['zh', 'yue', 'km'].includes(lang);
export function sampleUrl(text, lang) {
  if (getSettings().audioSource !== 'samples' && !isForeign(lang)) return null;
  const file = sampleFiles[lang]?.[text];
  return file ? `data/audio/${file}` : null;
}

export function audioSourceHelpText(source) {
  if (source === 'browser') return "Your browser's own voices. Thai is usually poor.";
  return "Neural voices, recorded. Anything missing uses the browser's voice.";
}

// Settings → About: how many of the cards' Thai and English have a recording (it was under
// Voice until the settings became a list, 2026-10-12).
export function recordingsText() {
  const coverage = (lang, field) => {
    const texts = new Set(state.decks.flatMap((d) => d.cards.map((c) => c[field])));
    const have = [...texts].filter((t) => sampleFiles[lang][t]).length;
    return `${have.toLocaleString()} of ${texts.size.toLocaleString()}`;
  };
  return `Thai ${coverage('th', 'thai')}, English ${coverage('en', 'english')}.`;
}

// Stop whatever is playing, sample or TTS. Pending speakAndWait() calls resolve.
export function stopAudio() {
  spellRun += 1; // ends a spelling being read out
  partsRun += 1; // and a counted phrase being said from its parts (speakAndWait)
  if (spelling) {
    markSpelling(spelling.buttons, false);
    spelling = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  sampleAudio.pause();
  if (finishSample) finishSample(true);
}

// ---------- spelling (spell.js) ----------

// A card's spelling in the chosen style. The school method and whole vowels both need the word's
// syllables worked out, and fall back to letter names as written where they can't be. null for text
// with nothing to name.
export function spellingFor(card) {
  if (!card || !isSpellable(card.thai)) return null;
  const style = getSettings().spellingStyle;
  const read = style === 'school' ? schoolSpelling(card.thai, card.translit)
    : style === 'vowels' ? vowelSpelling(card.thai, card.translit) : null;
  return read || letterSpelling(card.thai);
}

// The current card's spell-aloud buttons. The spelling is only spoken, lighting each part of the Thai
// as it's read; its written line on the back went on 2026-10-09 (the user's call).
export function renderSpelling() {
  const groups = spellingFor(currentCard());
  els.cardSpell.hidden = !groups;
  // On the front only when it shows the Thai: in English → Thai it would give the answer away.
  els.cardSpellFront.hidden = !groups || state.direction === 'en-th'; // Thai → English and Listen
}

// Read a spelling aloud step by step: each part's recording (manifest section sp), the card's own
// recording for the whole word, and a short pause between syllables. Any other audio stops it.
let spellRun = 0;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export let spelling = null; // the spelling being read out: { key, run, buttons }
// The pace of a spelling. The parts are recorded with their silence trimmed off
// (tools/gen_audio.py), so these pauses alone set it: a beat between letters (or sounds), a
// longer one between syllables.
const SPELL_STEP_PAUSE = 180;
const SPELL_SYLLABLE_PAUSE = 450;

// The buttons of the spelling being read out light up (and their waves pulse): pressing one
// again stops it.
function markSpelling(buttons, on) {
  for (const b of buttons) {
    b.classList.toggle('playing', on);
    b.setAttribute('aria-pressed', String(on));
  }
}

// Read a card's spelling out, lighting up `buttons` meanwhile. Pressing a button for the word
// already being spelled stops it instead. Any other sound (stopAudio) stops it too.
export async function speakSpelling(card, buttons = [], { onStep } = {}) {
  if (!card) return;
  const key = cardKey(card);
  if (spelling?.key === key) {
    stopAudio();
    return;
  }
  const groups = spellingFor(card);
  if (!groups || mutedNotice()) return;
  stopAudio();
  const run = spellRun;
  spelling = { key, run, buttons };
  markSpelling(buttons, true);
  const parts = fetchSpellingParts(groups);
  try {
    let wait = 0; // the pause before the next spoken part
    for (const steps of groups) {
      for (const step of steps) {
        if (step.gap) {
          wait = SPELL_SYLLABLE_PAUSE;
          continue;
        }
        if (wait) await pause(wait);
        const part = step.word ? null : await parts.get(sampleUrl(step.say, 'sp'));
        if (run !== spellRun) return;
        onStep?.(step); // e.g. the reader's pop-up lights up the part being read
        if (step.word) await speakAndWait(cardSay(card), 'th');
        else if (!part || !(await playSample(part, speedFor('sp')))) await speakAndWait(step.say, 'sp');
        wait = SPELL_STEP_PAUSE;
      }
      wait = SPELL_SYLLABLE_PAUSE; // groups are syllables (school method) or words
    }
  } finally {
    onStep?.(null);
    if (spelling?.run === run) {
      markSpelling(buttons, false);
      spelling = null;
    }
    // The player has stopped or moved on by now, so the parts can go.
    for (const blobUrl of parts.values()) blobUrl.then((u) => u && URL.revokeObjectURL(u));
  }
}

// Fetch every part of a spelling at once, in parallel, into memory: each then plays the moment
// the one before ends, rather than waiting its turn for the service worker (or the network).
// url -> Promise of a blob URL, or null if it couldn't be fetched (speakAndWait then tries).
function fetchSpellingParts(groups) {
  const parts = new Map();
  for (const step of groups.flat()) {
    const url = !step.gap && !step.word && sampleUrl(step.say, 'sp');
    if (!url || parts.has(url)) continue;
    parts.set(url, fetch(url)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => blob && URL.createObjectURL(blob))
      .catch(() => null));
  }
  return parts;
}

export function speak(text, lang = 'th') {
  stopAudio();
  speakAndWait(text, lang);
}

export function speedFor(lang) {
  return lang === 'en' ? 1 : getSettings().thaiSpeed; // th, and sp (Thai spelling parts)
}

// Resolves true once the sample has played (or been stopped), false if it couldn't load. Muted, at
// once, without touching the player. `span` ({ from, to }, seconds): just that stretch of the clip.
export function playSample(url, speed, span = null) {
  if (isMuted()) return Promise.resolve(true);
  if (finishSample) finishSample(true);
  return new Promise((resolve) => {
    const finish = (ok) => {
      if (finishSample !== finish) return;
      finishSample = null;
      playingUrl = null;
      requestAnimationFrame(tickPlayback); // a waveform goes dark again
      resolve(ok);
    };
    finishSample = finish;
    playingUrl = url;
    waveformOf(url); // for where the voice stops (tickPlayback); decoded once, then cached
    sampleAudio.onended = () => finish(true);
    sampleAudio.onerror = () => finish(false);
    // The player emptied first (2026-12-07): the user heard a stray "tuk" landing on Stories' Listen from
    // Phrases, likely a scrap of the last clip, which iOS Safari can play as one player changes source.
    // Paused, its source removed and load() run, it holds nothing old when the new one starts.
    sampleAudio.pause();
    sampleAudio.removeAttribute('src');
    sampleAudio.load();
    // Loading a new src resets playbackRate to defaultPlaybackRate, so set both.
    // Browsers preserve pitch by default when the rate changes.
    sampleAudio.defaultPlaybackRate = speed;
    sampleAudio.src = cachedSampleUrl(url);
    sampleAudio.playbackRate = speed;
    if (span) {
      // From the voice's start (set again once the clip's length is known: a seek before can be dropped),
      // and stopped at its end, watched each frame (timeupdate comes only every quarter second or so).
      const seek = () => { if (finishSample === finish && sampleAudio.currentTime < span.from) sampleAudio.currentTime = span.from; };
      seek();
      sampleAudio.addEventListener('loadedmetadata', seek, { once: true });
      const watch = () => {
        if (finishSample !== finish) return;
        if (sampleAudio.currentTime >= span.to) {
          sampleAudio.pause();
          finish(true);
        } else requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }
    // NotAllowedError = autoplay blocked before any user gesture; TTS would be blocked too.
    sampleAudio.play().catch((e) => finish(e.name === 'NotAllowedError'));
  });
}

function makeUtterance(text, lang) {
  const u = new SpeechSynthesisUtterance(text);
  if (lang === 'en') {
    u.lang = 'en-GB';
    if (englishVoice) u.voice = englishVoice;
    u.rate = 1.0;
  } else {
    u.lang = 'th-TH';
    if (thaiVoice) u.voice = thaiVoice;
    u.rate = 0.9 * speedFor('th'); // browser Thai voices are fast; 0.9 is the "normal" baseline
  }
  return u;
}

// Speak text and wait for it to finish (or fail, or be stopped).
// `scale`: a slower or faster play than the Thai speed set (Listen's Slower, 2026-12-01); a clip only.
export async function speakAndWait(text, lang, scale = 1) {
  // While a word's Thai is being said, its speaker buttons animate (markSpeakers). A newer call
  // takes over; only the latest clears it when it finishes.
  const seq = ++speakSeq;
  speakingText = lang === 'th' ? text : null;
  speechOver = false;
  markSpeakers();
  try {
    const url = sampleUrl(text, lang);
    if (url && await playSample(url, speedFor(lang) * scale)) return;
    if (isForeign(lang)) return;
    // A counted phrase (รถสามคัน) from its words' own clips, one after another: the noun, the number,
    // the classifier (2026-12-02, the user: "recordings waste bandwidth and space for users - this app
    // is already heavy… They should all use phrases constructed from multiple samples"). The speakers
    // for the phrase stay lit throughout (speakingText); a stop or another word ends it.
    // A note's phrase can be tapped before a word dialog has loaded the classifiers: load them first.
    if (lang === 'th' && !url && !clfData && !phraseParts.has(text) && /^[\u0E00-\u0E7F]+$/.test(text)) await loadClf(); // a date's are known already
    const parts = lang === 'th' && !url && phraseParts.get(text);
    if (parts) {
      const run = partsRun;
      // One clip made of the parts' voices (joinedPhraseUrl; 2026-12-16, the user, of Date's Quiz: "there
      // are long gaps between words… sounds very weird"). Played one after another, each clip's padding
      // (about 0.2 s before the word, 1.2–1.5 s after) and each start's loading came between them.
      const joined = await joinedPhraseUrl(text, parts);
      if (run !== partsRun || seq !== speakSeq) return;
      if (joined && await playSample(joined, speedFor('th') * scale)) return;
      // Failing that (a part's clip not to be had), each part just its voice: from 0.03 s before it (its
      // waveform: waveformOf) to its `tail` (a soft ending, and 0.12 s).
      for (const part of parts) {
        if (run !== partsRun || seq !== speakSeq) return;
        const u = sampleUrl(part, 'th');
        const wave = u && await waveformOf(u);
        if (run !== partsRun || seq !== speakSeq) return;
        const span = wave ? { from: Math.max(0, wave.start - 0.03), to: wave.tail } : null;
        if (speechOver) { speechOver = false; markSpeakers(); } // lit for the whole phrase: a part's voice ending isn't the phrase's
        if (!(u && await playSample(u, speedFor('th') * scale, span))) await ttsAndWait(sayText.get(part) ?? part, 'th');
      }
      return;
    }
    // No sample for this text, or it failed to load: fall back to browser TTS.
    if (lang === 'sp') return await ttsAndWait(text, 'th');
    return await ttsAndWait(lang === 'th' ? sayText.get(text) ?? text : text, lang);
  } finally {
    if (seq === speakSeq) {
      speakingText = null;
      markSpeakers();
    }
  }
}

// A speaker button plays its word, or, pressed while that word is playing (the button's lit), stops
// it, as the spell button does (the user's request, 2026-10-08). Pressed during Read all, the lit
// row's speaker stops the reading.
export function speakerPress(btn, thai) {
  if (!btn.classList.contains('playing')) {
    speak(thai);
    return;
  }
  if (state.reading.active) stopReadAloud();
  else stopAudio();
}

// A phrase said from its parts (phraseParts) as one clip (2026-12-16): each part's voice cut from its
// clip, PHRASE_GAP of silence between them, written as a WAV and played by the same player (so the
// Thai speed keeps the pitch). Parts decoded at 22.05 kHz, kept as just their voice (a few hundred KB
// for a page of them); the joined clips, the last 40, as blob URLs.
const PHRASE_RATE = 22050;
const PHRASE_GAP = 0.06; // with the voices' own edges, about 0.13 s between words
export const phraseGaps = new Map(); // a phrase with a gap of its own (Grammar's sentences: grammar.js WORD_GAP)
const partVoices = new Map(); // a part's clip's URL -> Promise of its voice (Float32Array), or null
const joinedPhrases = new Map(); // a phrase -> Promise of its joined clip's blob URL, or null
const joinedAt = new Map(); // a joined clip's URL -> its parts, [{ url, from, to }] in seconds (tickPlayback)
function partVoice(url) {
  if (!partVoices.has(url)) {
    partVoices.set(url, (async () => {
      const res = await fetch(sampleCache.get(url) || url);
      if (!res.ok) return null;
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const buf = await res.arrayBuffer();
      const audio = await new Promise((resolve, reject) => new Ctx(1, 1, PHRASE_RATE).decodeAudioData(buf, resolve, reject));
      const data = audio.getChannelData(0);
      let max = 0;
      for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
      if (!max) return null;
      // As waveformOf: the voice from 4% of the peak, its end at a gentler 1% (a soft ending), a little either side.
      let a = 0;
      while (a < data.length && Math.abs(data[a]) < max * 0.04) a++;
      let z = data.length - 1;
      while (z > a && Math.abs(data[z]) < max * 0.01) z--;
      return data.slice(Math.max(0, a - Math.round(0.02 * PHRASE_RATE)), Math.min(data.length, z + Math.round(0.04 * PHRASE_RATE)));
    })().catch(() => null).then((v) => {
      if (!v) partVoices.delete(url); // tried again next time (offline, say)
      return v;
    }));
  }
  return partVoices.get(url);
}
function joinedPhraseUrl(text, parts) {
  if (!joinedPhrases.has(text)) {
    joinedPhrases.set(text, (async () => {
      const said = parts.filter(Boolean); // a counted phrase's middle can be empty
      const urls = said.map((p) => sampleUrl(p, 'th'));
      if (urls.some((u) => !u)) return null;
      const voices = await Promise.all(urls.map((u) => partVoice(u)));
      if (voices.some((v) => !v)) return null;
      const gap = Math.round((phraseGaps.get(text) ?? PHRASE_GAP) * PHRASE_RATE);
      const pcm = new Float32Array(voices.reduce((n, v) => n + v.length, 0) + gap * (voices.length - 1));
      let at = 0;
      const where = [];
      voices.forEach((v, i) => { pcm.set(v, at); where.push({ url: urls[i], from: at / PHRASE_RATE, to: (at + v.length) / PHRASE_RATE }); at += v.length + gap; });
      const joined = URL.createObjectURL(wavBlob(pcm, PHRASE_RATE));
      joinedAt.set(joined, where);
      return joined;
    })().catch(() => null).then((url) => {
      if (!url) joinedPhrases.delete(text);
      while (joinedPhrases.size > 40) { // the oldest goes
        const [old, made] = joinedPhrases.entries().next().value;
        joinedPhrases.delete(old);
        made.then((u) => { if (u) { URL.revokeObjectURL(u); joinedAt.delete(u); } });
      }
      return url;
    }));
  }
  return joinedPhrases.get(text);
}
// Mono 16-bit PCM WAV.
function wavBlob(pcm, rate) {
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (at, t) => [...t].forEach((ch, i) => out.setUint8(at + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Blob([out], { type: 'audio/wav' });
}

// The Thai being said now (speakAndWait), or null.
let speakingText = null;
let partsRun = 0; // stopAudio's count, to end a phrase said from its parts
// A counted phrase -> its words, said one after another (loadClf; speakAndWait): every classifier
// phrase, the Classifiers section's and the word dialog's, has no clip of its own.
export const phraseParts = new Map();
let speakSeq = 0;

// Whether this Thai is being said: its clip is playing and the voice hasn't stopped yet (tickPlayback).
export const sayingNow = (thai) => speakingText !== null && !speechOver && thai === speakingText;

// Every speaker button for the word being said lights up and its waves pulse (2026-10-08, the
// user's request): the Flashcards and Recall cards' corners when it's their word (a tap, the card
// appearing, a turn to the script), and the Topics list's and search results' rows (a tap, or Read
// all reaching the row).
function markSpeakers() {
  const on = sayingNow;
  const flash = currentCard() && cardSay(currentCard());
  const recall = state.review?.current && cardSay(state.cardIndex.get(state.review.current.key).card);
  els.speakButtons.forEach((b) => b.classList.toggle('playing', on(flash)));
  document.querySelectorAll('.review-speak').forEach((b) => b.classList.toggle('playing', on(recall)));
  document.querySelectorAll('.row-speak, .letter-tile').forEach((b) => b.classList.toggle('playing', on(b.dataset.say)));
}

export function ttsAndWait(text, lang) {
  return new Promise((resolve) => {
    if (isMuted() || !('speechSynthesis' in window)) { resolve(); return; }
    try {
      const u = makeUtterance(text, lang);
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    } catch (e) {
      console.warn('TTS failed:', e);
      resolve();
    }
  });
}
