// Tones, Speak: a word recorded and its tone judged (speak.js).
import {
  SHAPES as SPEAK_SHAPES, contour, deadOf, hearTone, judgeTone, lerpShape, median, moreOf, pitchAt, st as semitones, syllableIn, thin,
  trackOf, voiced,
} from '../speak.js';
import { tonesScope } from './alphabet.js';
import { sampleUrl, speakAndWait, stopAudio } from './audio.js';
import { toneOfTranslit } from './cards.js';
import { cardSay } from './data.js';
import { vocabIndex } from './known.js';
import { TONE_ORDER } from './lessons.js';
import { dayLog } from './review.js';
import { resolveScope } from './scopes.js';
import { els, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { onSpeak, renderToneDeckButton, toggleToneDecks, toneHearable, toneSets } from './tones-page.js';
import { shuffled, speakerIcon } from './ui.js';
import { showWordPop } from './word-dialog.js';

// ---------- Tones → Speak (2026-12-15) ----------
// The user: "make the speaking section real… we can work through it like we did for tones, using the mock
// up as a starting part" (mockups/speaking.html). speak.js tracks the pitch and guesses the tone (its model:
// tools/speak_train_net.py); this is the page. It was Speaking, in More, with two pages, Say and Five (Tone
// Pairs' sets, one syllable through its tones), till the user's call the same day: "remove the speaking
// section. Keep only the 'Say' part and add it as a 'Speak' subsection on Tones, after Read and Listen".
// - The most used one-syllable words of each tone (Tones' own, as Listen's), a tone at a time in turn.
// - Anyone may be speaking, so nothing is learnt about a voice (2026-12-16, the user: "assuming one speaker is
//   not correct. Might get friends to use phone"). Each take is judged by its own shape, and drawn at its
//   tone's height. Until then your middle was learnt from your last 20 takes (settings.speakVoiceEst, read
//   by nothing now): a semitone out, and half of right lows were marked wrong.
// - Wrong only when it's clear (speak.js judgeTone).
// No score (docs/speaking.md): the curves are the feature, "Heard falling" a hint. A take isn't played back
// (2026-12-16, the user's call: Hear your take and The recording, then yours went); nothing leaves the device. Shadow (a story line's melody) waits for syllable timings.
const SPEAK_HINT = {
  mid: 'Level, at your ordinary pitch.', low: 'Start under your middle and stay down.', falling: 'Start high, climb a touch, then drop right through.',
  high: 'Start at your middle and climb to the top.', rising: 'Dip low first, then climb.',
};
let speakModel = null; // data/speak-model.json (loadSpeakModel)
// The tracker the model was trained on, so a take is read as its training was (2026-12-15: pYIN, our own,
// from the paper, heard real speakers 2 points better than YIN; docs/implementation-notes.md, "pYIN").
// The live drawing stays YIN's, a frame at a time (pYIN weighs the whole take).
const spTracker = () => speakModel?.tracker || 'yin';
let spCtx = null;
const spAudio = () => (spCtx ||= new (window.AudioContext || window.webkitAudioContext)());
// say: the words, in turn (sayFor: the set they're from); pool: every word Speak has (spPool); said: the last
// take's contour; counted: the word whose first take is in the day's log (spCount); rec: while recording ({ stop }); clips: a word's clip, decoded
// and tracked, by what's said.
export const sp = { say: [], sayFor: null, sayAt: 0, pool: null, said: null, counted: null, rec: null, clips: new Map() };

async function loadSpeakModel() {
  if (speakModel) return speakModel;
  try { speakModel = await (await fetch('data/speak-model.json')).json(); } catch { speakModel = null; }
  return speakModel;
}
// A word to say: its own card (for its meaning and dialog), what's said, its tone, and whether it's dead.
function spWord(c) {
  const english = c.english.split(' — ').slice(1).join(' — ') || c.english;
  const own = state.cardIndex.get(`${c.thai}::${english}`)?.card;
  const card = c.alpha ? (own && !own.alpha ? own : { ...(vocabIndex().get(c.thai)?.cards[0]?.card || c), english }) : c;
  return { card, say: cardSay(c), tone: toneOfTranslit(c.translit), dead: deadOf(c.translit) };
}
// Every word Speak has: Tones' one-syllable words (the drill's, the most used first) with a recording, by
// tone and by Thai.
function spPool() {
  if (sp.pool) return sp.pool;
  const by = Object.fromEntries(TONE_ORDER.map((t) => [t, []])), all = new Map();
  for (const c of tonesScope().cards) {
    if (/[\s-]/.test((c.translit || '').trim()) || all.has(c.thai) || !toneHearable(c)) continue;
    const w = spWord(c);
    by[w.tone].push(w);
    all.set(c.thai, w);
  }
  return (sp.pool = { by, all });
}
// Piles dealt a round at a time, each round's in a new order: a tone at a time in turn.
function spDeal(piles) {
  const out = [];
  piles = piles.map((p) => shuffled(p));
  for (let i = 0; piles.some((p) => p.length > i); i++) for (const p of shuffled(piles)) if (p[i]) out.push(p[i]);
  return out;
}
const SPEAK_TONE_NAME = { mid: 'Mid', low: 'Low', falling: 'Falling', high: 'High', rising: 'Rising' };
// Tone Pairs' sets as Speak's words (those it has), each in the tones' order.
const spToneSets = () => toneSets().map((set) => set.map((c) => spPool().all.get(c.thai)).filter(Boolean))
  .filter((set) => new Set(set.map((w) => w.tone)).size === set.length && set.length > 1)
  .map((set) => set.sort((a, b) => TONE_ORDER.indexOf(a.tone) - TONE_ORDER.indexOf(b.tone)));
// Two tones in turn: Tone Pairs' pairs of the two first (ขา / ข้า, said one after the other), then the
// rest alternating. Each word knows the two (`among`: the model asks only "which of these?") and its pair.
function spPairWords(a, b) {
  const used = new Set(), pairs = [];
  for (const set of spToneSets()) {
    const x = set.find((w) => w.tone === a), y = set.find((w) => w.tone === b);
    if (x && y && !used.has(x.card.thai) && !used.has(y.card.thai)) { used.add(x.card.thai); used.add(y.card.thai); pairs.push([x, y]); }
  }
  const among = [a, b], out = [];
  for (const [x, y] of shuffled(pairs)) out.push({ ...x, among, partners: [y] }, { ...y, among, partners: [x] });
  const rest = [a, b].map((t) => shuffled(spPool().by[t].filter((w) => !used.has(w.card.thai)).slice(0, 40)));
  for (let i = 0; rest.some((p) => p.length > i); i++) for (const p of rest) if (p[i]) out.push({ ...p[i], among });
  return out;
}
// Speak's sets (2026-12-15, the user: "1-6 + 5 tones please", from the list suggested: Mixed, a tone, two
// tones that get confused, missed lately, my words, live or dead; and Five back, one syllable through its
// tones). { id, label, description, words() }, in the menu's order.
export function spSets() {
  const { by } = spPool();
  const scope = state.kindScopes.words ? resolveScope(state.kindScopes.words) : null;
  return [
    { id: 'mixed', label: 'Mixed', description: 'Everyday one-syllable words, the five tones in turn.', words: () => spDeal(TONE_ORDER.map((t) => by[t].slice(0, 60))) },
    { id: 'mine', label: 'My words', description: scope ? `One-syllable words from Words’ ${scope.name}.` : 'One-syllable words from the topic or list chosen on Words.',
      words: () => spDeal(TONE_ORDER.map((t) => [...new Map((scope?.cards || []).map((c) => [c.thai, spPool().all.get(c.thai)]).filter(([, w]) => w?.tone === t)).values()])) },
    { id: 'missed', label: 'Missed lately', description: 'Words that last sounded like another tone, the latest first.', words: () => {
      const last = new Map();
      return spMissed().slice().reverse().map((thai) => spPool().all.get(thai)).filter(Boolean); // the latest first
    } },
    ...TONE_ORDER.map((t) => ({ id: `tone-${t}`, label: `${SPEAK_TONE_NAME[t]} only`, description: SPEAK_HINT[t], words: () => shuffled(by[t].slice(0, 80)) })),
    ...[['high', 'rising'], ['mid', 'low'], ['falling', 'high']].map(([a, b]) => ({ id: `pair-${a}-${b}`, label: `${SPEAK_TONE_NAME[a]} or ${b}`,
      description: `The two in turn, real pairs first; it asks only which of the two.`, words: () => spPairWords(a, b) })),
    { id: 'five', label: 'Five tones', description: 'One syllable through its tones (ขา ข่า ข้า), set by set.', words: () =>
      spToneSets().filter((set) => set.length >= 3).sort((a, b) => b.length - a.length)
        .flatMap((set) => set.map((w) => ({ ...w, among: set.map((x) => x.tone), partners: set.filter((x) => x !== w) }))) },
    { id: 'live', label: 'Live syllables', description: 'Ending in a vowel or m, n, ng, y, w: held, any tone.', words: () => spDeal(TONE_ORDER.map((t) => by[t].filter((w) => !w.dead).slice(0, 40))) },
    { id: 'dead', label: 'Dead syllables', description: 'Ending in -k, -t, -p: short; low, falling or high.', words: () => spDeal(TONE_ORDER.map((t) => by[t].filter((w) => w.dead).slice(0, 40))) },
  ];
}
export const speakSetNow = () => { const id = getPreferences().speakSet; return spSets().find((x) => x.id === id) || spSets()[0]; };
export function spSayWords() {
  const set = speakSetNow();
  if (sp.sayFor !== set.id) { sp.say = set.words(); sp.sayFor = set.id; sp.sayAt = 0; }
  return sp.say;
}
export function setSpeakSet(id) {
  toggleToneDecks(false);
  if (id === speakSetNow().id && sp.say.length && id !== 'missed') return; // Missed lately: picked again, its latest
  setPreferences({ speakSet: id });
  sp.sayFor = null; // dealt afresh, from its first word
  renderSpeaking();
  renderToneDeckButton();
}
const spWordNow = () => spSayWords()[sp.sayAt] || null;

// A word's clip, decoded and tracked (its dashed curve), or null where there's none (the device's voice).
async function spClip(say) {
  if (sp.clips.has(say)) return sp.clips.get(say);
  const url = sampleUrl(say, 'th');
  let c = null;
  if (url) {
    try {
      await loadSpeakModel(); // its tracker
      const raw = await (await fetch(url)).arrayBuffer();
      const buffer = await new Promise((ok, no) => spAudio().decodeAudioData(raw, ok, no)); // the callback form: older iPhones
      c = { pts: voiced(trackOf(buffer.getChannelData(0), buffer.sampleRate, spTracker())) };
    } catch { c = null; }
  }
  sp.clips.set(say, c);
  return c;
}
function spStopAll() {
  spQuiet();
  stopAudio();
}
// The microphone stops (off Speak's page), leaving the app's own audio be.
export function spQuiet() {
  sp.rec?.stop();
}

// Record till the voice stops (or `longest` seconds, or the button again), drawing as it goes: `live(pts)`
// each frame. { pts (voiced), more (for the model) }. The iPhone plays quietly
// while a microphone is open, so the tracks stop after each take.
async function spRecord(live, { longest = 3.5, quiet = 0.45 } = {}) {
  const mic = els.spMic;
  let stopNow = false;
  sp.rec = { stop: () => { stopNow = true; } };
  const done = () => { sp.rec = null; mic.classList.remove('on'); mic.setAttribute('aria-label', 'Record'); mic.style.setProperty('--level', 0); };
  mic.classList.add('on');
  mic.setAttribute('aria-label', 'Stop');
  const pts = [];
  let buffer = null, stream = null, src = null;
  try {
    await spAudio().resume();
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    src = spAudio().createMediaStreamSource(stream);
    const an = spAudio().createAnalyser();
    an.fftSize = 4096;
    src.connect(an);
    const chunks = [], mr = window.MediaRecorder ? new MediaRecorder(stream) : null;
    if (mr) { mr.ondataavailable = (e) => chunks.push(e.data); mr.start(); }
    const raw = new Float32Array(an.fftSize), t0 = performance.now();
    let last = 0;
    await new Promise((resolve) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        an.getFloatTimeDomainData(raw);
        const [x, sr] = thin(raw, spAudio().sampleRate), need = Math.round(sr * 0.04) + Math.ceil(sr / 70) + 1;
        const f = pitchAt(x, x.length - need, sr);
        let e = 0;
        for (let i = raw.length - 1024; i < raw.length; i++) e += raw[i] * raw[i];
        mic.style.setProperty('--level', Math.min(1, Math.sqrt(e / 1024) * 8).toFixed(2));
        if (f && (!pts.length || t - pts[pts.length - 1].t > 0.008)) { pts.push({ t, f }); last = t; }
        live(pts);
        // Done once there's been a syllable (0.08 s of voice together) and then quiet: a click or a breath
        // before the word ended the take (2026-12-16).
        const s = t - last > quiet ? syllableIn(pts) : null;
        if (stopNow || t > longest || (pts.length > 6 && s && s.to - s.from >= 0.08) || !onSpeak()) return resolve();
        requestAnimationFrame(tick);
      };
      tick();
    });
    if (mr) {
      await new Promise((ok) => { mr.onstop = ok; mr.stop(); });
      try {
        const bytes = await new Blob(chunks).arrayBuffer();
        buffer = await new Promise((ok, no) => spAudio().decodeAudioData(bytes, ok, no));
      } catch { /* the frames read live are used */ }
    }
  } finally {
    stream?.getTracks().forEach((tr) => tr.stop());
    src?.disconnect();
    done();
  }
  // The take read again from its recording, as the model's clips were (trackOf every 10 ms over the whole);
  // the frames read live, which only draw it as it comes, where there's no recording.
  // more: its voicing strength and loudness, for the model (speak.js moreOf, 2026-12-16); none when read live.
  const track = buffer ? trackOf(buffer.getChannelData(0), buffer.sampleRate, spTracker()) : [];
  const { from, to } = syllableIn(track), whole = voiced(track, from, to);
  return whole.length >= 5 ? { pts: whole, more: moreOf(track, whole) } : { pts: voiced(pts), more: null };
}
// Why there's no take: the microphone refused, missing, or not allowed here.
function spMicError(err) {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return 'The microphone needs the app over HTTPS (as installed), not this address.';
  if (err?.name === 'NotAllowedError') return 'The microphone is off for this app. Allow it when asked, or in the phone’s Settings → Safari → Microphone.';
  if (err?.name === 'NotFoundError') return 'No microphone found.';
  return `The microphone didn’t start (${err?.message || err}).`;
}

// ---- Drawing: a stage, semitones from your middle top to bottom, the syllable start to end ----
const spCss = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
function spStage(range = 7.5) {
  const canvas = els.spCanvas, r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) {
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, r.width, r.height);
  const pad = { l: 56, r: 14, t: 14, b: 30 }, w = r.width - pad.l - pad.r, h = r.height - pad.t - pad.b;
  const s = { g, w: r.width, h: r.height, x: (u) => pad.l + u * w, y: (semi) => pad.t + h * (1 - (Math.max(-range, Math.min(range, semi)) + range) / (2 * range)) };
  g.font = '12px system-ui, sans-serif';
  g.textBaseline = 'middle';
  for (const [semi, name] of [[4, 'high'], [0, 'middle'], [-4, 'low']]) {
    g.strokeStyle = spCss('--border');
    g.globalAlpha = semi ? 0.35 : 0.8;
    g.lineWidth = 1;
    g.setLineDash(semi ? [2, 5] : []);
    g.beginPath(); g.moveTo(pad.l, s.y(semi)); g.lineTo(r.width - pad.r, s.y(semi)); g.stroke();
    g.globalAlpha = 1;
    g.setLineDash([]);
    g.fillStyle = spCss('--muted');
    g.fillText(name, 8, s.y(semi));
  }
  return s;
}
function spCurve(s, vals, { color, width = 3, alpha = 1, dash = [], head = false }) {
  const { g } = s;
  g.save();
  g.strokeStyle = color; g.lineWidth = width; g.globalAlpha = alpha; g.setLineDash(dash); g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  let px = 0, py = 0;
  vals.forEach((v, i) => { px = s.x(i / (vals.length - 1)); py = s.y(v); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
  g.stroke();
  if (head) { g.setLineDash([]); g.globalAlpha = 1; g.shadowColor = color; g.shadowBlur = 14; g.fillStyle = color; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); }
  g.restore();
}
// Your points while they come: x by time (a syllable is about half a second), against `ref`.
function spLive(s, pts, ref, span = 0.6) {
  if (pts.length < 2) return;
  const t0 = pts[0].t, len = Math.max(span, pts[pts.length - 1].t - t0), { g } = s, color = spCss('--accent');
  g.save();
  g.strokeStyle = color; g.lineWidth = 3.5; g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  let px = 0, py = 0;
  pts.forEach((p, i) => { px = s.x((p.t - t0) / len); py = s.y(semitones(p.f, ref)); if (i && p.t - pts[i - 1].t < 0.08) g.lineTo(px, py); else g.moveTo(px, py); });
  g.stroke();
  g.shadowColor = color; g.shadowBlur = 16; g.fillStyle = color;
  g.beginPath(); g.arc(px, py, 6.5, 0, 7); g.fill();
  g.restore();
}
// A tone's shape as a small line (the word's tone), as Tones' curves are drawn.
const spGlyph = (tone) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 26 16');
  svg.setAttribute('class', 'sk-glyph');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', lerpShape(SPEAK_SHAPES[tone], 9).map((v, i) => `${i ? 'L' : 'M'}${(2 + i * 2.75).toFixed(1)} ${(8 - v * 1.2).toFixed(1)}`).join(''));
  svg.append(path);
  return svg;
};
// What a take is drawn from (Hz): where its middle sits on the band's middle, as no voice's own middle is
// known. `so`: how much of the syllable there is yet (0-1, while it comes), matched to that much of the band,
// so the line doesn't slide as it grows.
function spRefFor(pts, tone, so = 1) {
  const own = median(pts.map((p) => p.f)), band = lerpShape(SPEAK_SHAPES[tone]);
  return own ? own / 2 ** (median(band.slice(0, Math.max(2, Math.ceil(band.length * so)))) / 12) : 120;
}

function spDrawWord(livePts = null) {
  const w = spWordNow();
  const s = spStage();
  if (!w) return;
  spCurve(s, lerpShape(SPEAK_SHAPES[w.tone]), { color: spCss(`--tone-${w.tone}`), width: 26, alpha: 0.2 });
  const c = sp.clips.get(w.say), cc = c && speakModel?.ref && contour(c.pts, speakModel.ref);
  if (cc) spCurve(s, cc, { color: spCss('--muted'), width: 2, dash: [5, 5] });
  if (livePts) spLive(s, livePts, spRefFor(livePts, w.tone, livePts.length ? Math.min(1, (livePts[livePts.length - 1].t - livePts[0].t) / 0.6) : 1));
  else if (sp.said) spCurve(s, sp.said, { color: spCss('--accent'), width: 3.5, head: true });
}
const spHeard = (...kids) => els.spHeard.replaceChildren(...kids);
const spSmall = (text) => Object.assign(document.createElement('small'), { textContent: text });
const spToneName = (tone) => { const b = document.createElement('b'); b.dataset.tone = tone; b.textContent = tone; return b; };

function spShowWord() {
  sp.said = null;
  const w = spWordNow();
  els.spListen.disabled = els.spThai.disabled = els.spMic.disabled = !w;
  if (!w) { // an empty set (Missed lately, before anything's missed): no word, nothing to say
    els.spThai.textContent = els.spTr.textContent = els.spEn.textContent = '';
    els.spTone.replaceChildren();
    delete els.speakingSection.dataset.tone;
    const set = speakSetNow().id;
    spHeard(spSmall(set === 'missed' ? 'Nothing missed yet: a word it hears as another tone comes here.'
      : set === 'mine' ? 'No one-syllable words with a recording in Words’ topic or list. Choose another on Words, or another set here.'
        : 'Nothing to say here: Settings → Topics may hide Thai Script’s tone topics.'));
    spDrawWord();
    return;
  }
  els.speakingSection.dataset.tone = w.tone; // the word's colours, and the key's band
  els.spThai.textContent = w.card.thai;
  els.spTr.textContent = w.card.translit || '';
  els.spEn.textContent = w.card.english || '';
  els.spTone.replaceChildren(spGlyph(w.tone), `${w.tone} tone`);
  spHeard(spSmall(SPEAK_HINT[w.tone]));
  spDrawWord();
  Promise.all([loadSpeakModel(), spClip(w.say)]).then(() => { if (spWordNow() === w && !sp.rec) spDrawWord(); });
}

// What it heard, in words: never a score (docs/speaking.md). Wrong only when it clearly was (judgeTone).
function spVerdict(w, c, span, more = null) {
  const model = speakModel?.shape;
  if (!model) { spHeard(spSmall('Couldn’t load what tells the tones apart. Your curve is over the tone’s.')); return; }
  // Pairs and Five tones ask only about their tones (w.among): "high or rising?" is heard far better than
  // "high, or any of the five?" (2026-12-15: on held-out real speakers, a rising let through as high 13% of
  // the time, against 29%: docs/implementation-notes.md, "Pair models and speaker range").
  const h = hearTone(c, { model, dead: w.dead, span, among: w.among, more });
  const said = judgeTone(h.p, w.tone, w.among);
  spNoteMissed(w.card.thai, said === 'wrong');
  spCount(w, said !== 'wrong');
  const line = document.createElement('span');
  const tick = () => Object.assign(document.createElement('span'), { className: 'ok', textContent: '✓ ' });
  if (said === 'right') {
    line.append(tick(), 'Heard ', spToneName(h.tone), '.');
    spHeard(line);
  } else if (said === 'close') {
    line.append(tick(), 'Close to ', spToneName(w.tone), '.');
    spHeard(line, spSmall(`It leans a little towards ${h.tone}.`));
  } else {
    const other = w.partners?.find((x) => x.tone === h.tone); // a wrong tone that's another word: which
    line.append('Sounded like ', spToneName(h.tone));
    if (other) line.append(': that’s ', Object.assign(document.createElement('span'), { lang: 'th', textContent: other.card.thai }), `, ${other.card.english}`);
    line.append('.');
    spHeard(line, spSmall(`For ${w.tone}: ${SPEAK_HINT[w.tone].toLowerCase()}`));
  }
}
// Progress's count of it (2026-12-17, the user: "add speak to progress"): the day's `sp`, each tone's words said
// and those right ("Close to" is right too, as its ✓ says). Only a word's first take each time it comes up, as
// Stories' lines count a first answer: trying it again till it's right is practice, not more answers.
function spCount(w, ok) {
  if (sp.counted === w) return;
  sp.counted = w;
  const store = loadStore();
  const log = (dayLog(store).sp ||= {});
  log[w.tone] = (log[w.tone] || 0) + 1;
  if (ok) log[`${w.tone}ok`] = (log[`${w.tone}ok`] || 0) + 1;
  saveStore(store);
}
// Missed lately's words: those whose last take sounded like another tone, the latest last, 200 at most. Only the
// words, on this device (localStorage, not the store or backups). Till 2026-12-20 every take was kept for tuning the
// guess (its word, what was heard, its pitch curve as numbers), and Settings → Update had Copy takes to hand them
// over (the user: "remove the Speak/Copy Takes feature. Stop saving user input for this, we will not be taking this
// feature further"). What a device had kept is cleared once, its missed words carried over first.
const SPEAK_MISSED_KEY = 'learnthai:speak-missed';
const SPEAK_TAKES_KEY = 'learnthai:speak-takes'; // only to clear it
let spMissedList = null;
function spMissed() {
  if (spMissedList) return spMissedList;
  try { spMissedList = JSON.parse(localStorage.getItem(SPEAK_MISSED_KEY)) || []; } catch { spMissedList = []; }
  try {
    const old = localStorage.getItem(SPEAK_TAKES_KEY);
    if (old !== null) {
      const last = new Map();
      for (const t of JSON.parse(old) || []) { last.delete(t.thai); last.set(t.thai, t); } // each word's latest take, in the order said
      if (!spMissedList.length) spMissedList = [...last.values()].filter((t) => judgeTone(t.p || {}, t.tone, t.among) === 'wrong').map((t) => t.thai);
      localStorage.setItem(SPEAK_MISSED_KEY, JSON.stringify(spMissedList));
      localStorage.removeItem(SPEAK_TAKES_KEY);
    }
  } catch { try { localStorage.removeItem(SPEAK_TAKES_KEY); } catch { /* no storage */ } }
  return spMissedList;
}
function spNoteMissed(thai, missed) {
  spMissedList = spMissed().filter((t) => t !== thai);
  if (missed) spMissedList.push(thai);
  spMissedList = spMissedList.slice(-200);
  try { localStorage.setItem(SPEAK_MISSED_KEY, JSON.stringify(spMissedList)); } catch { /* full: not kept */ }
}
async function spSay() {
  const w = spWordNow();
  if (!w) return;
  await loadSpeakModel();
  spHeard(spSmall('Listening…'));
  const got = await spRecord((pts) => spDrawWord(pts));
  if (spWordNow() !== w) return;
  const c = got.pts.length ? contour(got.pts, spRefFor(got.pts, w.tone)) : null;
  if (!c) { spHeard(spSmall('Didn’t catch a voice. Closer to the phone, and hold the vowel a little.')); spDrawWord(); return; }
  // Too short to tell: no verdict (2026-12-15, on real speech: syllables under 100 ms about half right,
  // 100–150 ms two thirds, from 200 ms about 80%). The voiced part of a take, trimmed (voiced()), is a
  // little shorter than the syllable: 0.12 s is about a 150 ms syllable.
  const span = got.pts[got.pts.length - 1].t - got.pts[0].t;
  if (span < 0.12) { spHeard(spSmall('Too quick to tell. Say it a little slower, holding the vowel.')); sp.said = c; spDrawWord(); return; }
  sp.said = c;
  spVerdict(w, c, span, got.more);
  spDrawWord();
}

// ---- The page (renderTones shows it) ----
export function renderSpeaking() {
  spStopAll();
  renderToneDeckButton();
  spShowWord();
}
function spStep(by) {
  spStopAll();
  const n = spSayWords().length;
  if (!n) return;
  sp.sayAt = (sp.sayAt + by + n) % n;
  sp.counted = null;
  spShowWord();
  const w = spWordNow();
  if (w) speakAndWait(w.say, 'th');
}
function spMicTap() {
  if (sp.rec) { sp.rec.stop(); return; }
  spAudio();
  stopAudio();
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { spHeard(spSmall(spMicError())); return; }
  spSay().catch((err) => spHeard(spSmall(spMicError(err))));
}
export function setupSpeaking() {
  els.spMic.addEventListener('click', spMicTap);
  els.spPrev.addEventListener('click', () => spStep(-1));
  els.spNext.addEventListener('click', () => spStep(1));
  els.spListen.append(speakerIcon()); // the word's speaker, top right (2026-12-15, the user: it showed empty)
  els.spListen.addEventListener('click', () => { const w = spWordNow(); if (w) speakAndWait(w.say, 'th'); });
  els.spThai.addEventListener('click', () => { const w = spWordNow(); if (w) showWordPop(els.spThai, w.card); });
  spMissed(); // clears the takes an earlier version kept (2026-12-20), whether or not Speak is opened
  addEventListener('resize', () => { if (onSpeak() && !sp.rec) spDrawWord(); });
}
