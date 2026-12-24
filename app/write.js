// Alphabet, Write: tracing and From memory, with the handwriting model.
import {
  alphaCards, alphaListCards, alphaListNow, alphaSetNow, alphaSets, fillAlphaText, GLYPH_SETS, isToneMark, isVowelMark, picSrc,
} from './alphabet.js';
import { speak, speakerPress } from './audio.js';
import { cardSay } from './data.js';
import { bumpDay } from './day-log.js';
import { showLetterPop, showMarkPop, showVowelPop } from './letter-dialogs.js';
import { els } from './state.js';
import { getPreferences, getSettings, setPreferences } from './store.js';
import { EINK, PHONE_LAYOUT, speakerIcon } from './ui.js';
import { showWordPop } from './word-dialog.js';

// ---------- the Alphabet: Write ----------

// Tracing (2026-10-14, the user's go-ahead after the plan): the consonant shows faintly on a square
// pad, in the app's looped font, as large as fits; you trace it with a finger and press Check. Scored against the font's
// own shape at WRITE_N × WRITE_N: how much of your line is on the letter (within a band either side)
// and how much of the letter your line covers. What it missed shows red. Where a letter has one head
// loop (found in the glyph as its one loop-sized hole), a green dot marks where to start, and starting
// elsewhere gets a tip; letters with two such loops (ฆ ฉ ฌ ญ ฎ ฏ ฐ ฒ ณ น ม ษ ห) have no dot, which loop
// is the head being unsure, and ก ธ have no head.
const WRITE_N = 240;
const WRITE_INK = 14;        // the line's width as the checks take it, at WRITE_N
const WRITE_LINE = 7;        // the line as the pad shows it: half that (2026-10-15, the user's call: too thick)
// Loosened 2026-10-14 after the user found the check too strict: a finger wobbles more than the
// simulated tracing did (it was band 10, reach 6, passing at 75% on and 85% covered).
const WRITE_BAND = 16;       // how far off the letter a line may stray
const WRITE_REACH = 12;      // how near a line must pass to cover the letter
const WRITE_PASS = { onLetter: 0.6, covered: 0.7 };
const MEMORY_PASS = { f1: 0.65 }; // From memory without the model: its score at the tolerances above, to pass
const MODEL_PASS = { rival: 0.6 }; // From memory with it: another letter named at this; to pass, WRITE_CHECK
// How strict From memory is (Settings → Writing, 2026-10-15, the user's call: Lenient, the first rule,
// passed a loose ธ). A consonant: the model's first pick (among the consonants) at `own`, or Lenient's
// first pick or 10%; Strict, the drawing's shape on the letter's (writeScore's f1) too. A vowel's or
// mark's part: first among its place's shapes at `place` of them, and `whole` of the model's belief.
// Calibrated on Burapha-TH's test writers: right consonants pass 98.8% / 95.6% / ~89%, another
// letter 0.2% / 0.03% / 0.01%; right parts 98.5% / 97.2% / 95.0%.
export const WRITE_CHECK = {
  lenient: { own: 0.1, either: true, part: { whole: 0.1, either: true },
    help: 'Your letter passes if the model thinks it at all likely: a loose drawing can pass.' },
  normal: { own: 0.6, part: { place: 0.8, whole: 0.1 },
    help: 'It must be the model\'s first choice, and fairly sure of it.' },
  strict: { own: 0.85, shape: 0.6, part: { place: 0.9, whole: 0.2 },
    help: 'First choice and very sure, and its shape must match the letter\'s.' },
};
const writeCheck = () => WRITE_CHECK[getSettings().writeCheck] || WRITE_CHECK.normal;
const surePct = (p) => ` · ${Math.round(p * 100)}%`;
// From memory tells letters apart at the first, tighter tolerances, or a look-alike's small part
// (ป's tail) would vanish in the loose band: the letter asked for must be within `behind` of the best
// match there, and a rival is named if it wins by more and scores `rival`.
const TELL_APART = { band: 10, reach: 6, behind: 0.05, rival: 0.8 };
const writeFont = (px) => `${px}px "Learn Thai Looped"`;
const write = { strokes: [], drawing: false, result: null, back: [], shown: null }; // back: From memory's letters so far, for ‹; shown: the set and item drawn on (renderWrite)
// From memory needs the handwriting model to know the item. Since the third model (2026-12-06, the user:
// "writing digits is very valuable") it knows every set's: the digits and ๆ too (tools/train_writing.py).
// A set here would be Trace only.
const TRACE_ONLY_SETS = new Set();
const writeMemory = () => getPreferences().writeMode === 'memory' && !TRACE_ONLY_SETS.has(writeSet());
// Consonants a learner mixes up by their look: the Look-alike Letters topic's groups (LOOKALIKE_GROUPS: its
// board in decks.json till 2026-12-20, when topics' boards went; the letter's dialog shows these as "Looks
// like") and these, which it didn't have. The Alphabet's
// Recognition offers them as the wrong answers (2026-12-02, the user's call: "too easy as-is", with
// ด/ต, ค/ฅ and ผ/พ as examples). Written for Write's messages (WRITE_LOOKALIKES), which never used them;
// its check scores all 44. ฌ/ณ added from a pixel comparison of the app's font (0.94, as close as ม/ฆ).
const MORE_LOOKALIKES = [['บ', 'ป', 'ษ'], ['ค', 'ศ', 'ฅ'], ['ด', 'ต', 'ค'], ['ข', 'ช', 'ซ', 'ฃ'], ['ผ', 'พ'], ['ฝ', 'ฟ'],
  ['ถ', 'ภ'], ['ฎ', 'ฏ'], ['ท', 'ฑ'], ['ม', 'ฆ'], ['น', 'ม'], ['ห', 'ฬ'], ['ฌ', 'ณ']];
export const LOOKALIKE_GROUPS = [['บ', 'ป'], ['ผ', 'ฝ'], ['พ', 'ฟ'], ['ค', 'ศ'], ['ร', 'ธ'], ['ด', 'ต'], ['ข', 'ช', 'ซ'], ['ล', 'ส'], ['อ', 'ฮ']];
export const lookalikesOf = (ch) => {
  return [...new Set([...LOOKALIKE_GROUPS, ...MORE_LOOKALIKES].filter((g) => g.includes(ch)).flat())].filter((x) => x !== ch);
};
const writeShapes = new Map(); // letter -> { target, band, count, head }

// What Write practises, by the Alphabet's set (2026-10-15, the user's call): the consonants; the
// vowels, written round a faint อ that holds the consonant's place; the marks (Symbols: the four tone marks among them), on a faint
// อ. Each set keeps its place (prefs).
const WRITE_CARRIER = 'อ';
let writeSymbolItems = null;
// A mark as Write has it, on its faint อ. Made once: checkWrite knows the item by identity. card: for its dialog.
const writeSymbol = (c) => (writeSymbolItems ||= new Map()).get(c) || writeSymbolItems.set(c, { ...c, thai: c.thai.replace('◌', WRITE_CARRIER), card: c }).get(c);
const canWrite = { symbols: (c) => !isVowelMark(c.thai) || /[็ั]/.test(c.thai), digits: (c) => /^[๐-๙]$/.test(c.thai) }; // the vowel marks are written in Vowels
export function writeItems() {
  const list = alphaListNow();
  if (list) return alphaListCards(list).filter((c) => !canWrite[c.alphaSet] || canWrite[c.alphaSet](c)).map((c) => (c.alphaSet === 'symbols' ? writeSymbol(c) : c));
  const set = alphaSetNow();
  if (set === 'vowels') return alphaSets.vowels.cards;
  // Symbols: a mark on the faint อ, the tone marks among them (theirs was Tones' Write till 2026-12-14);
  // Digits: the ten (2026-12-06).
  if (set === 'symbols') return alphaSets.symbols.cards.filter(canWrite.symbols).map(writeSymbol);
  if (set === 'digits') return alphaSets.digits.cards.filter(canWrite.digits);
  return alphaSets.consonants.cards;
}
const WRITE_INDEX_PREF = { consonants: 'writeIndex', vowels: 'writeVowelIndex', symbols: 'writeSymbolIndex', digits: 'writeDigitIndex' };
const writeIndexPref = () => (alphaListNow() ? 'writeListIndex' : null) || WRITE_INDEX_PREF[alphaSetNow()] || 'writeIndex';
const writeIndex = () => Math.min(Math.max(getPreferences()[writeIndexPref()] | 0, 0), writeItems().length - 1);
export const writeCard = () => writeItems()[writeIndex()];
const writeSet = () => (alphaListNow() ? writeCard()?.alphaSet : null) || alphaSetNow(); // the set the item's from
// Where a vowel's or mark's carrier อ is in its form (เอือ: 1), or -1 (the consonants; ฤ ฤๅ).
const writeCarrierAt = (ch) => (writeSet() !== 'consonants' && ch.length > 1 ? ch.indexOf(WRITE_CARRIER) : -1);
// The carrier rubbed out of a drawing of the whole form (its fill and a hair round it), so only
// the vowel's or mark's own strokes are left: at the form's origin plus the advance of what's before it.
function eraseCarrier(x, ch, at, p) {
  if (at < 0) return;
  x.save();
  x.globalCompositeOperation = 'destination-out';
  x.lineWidth = 3;
  x.lineJoin = 'round';
  const dx = x.measureText(ch.slice(0, at)).width;
  x.fillText(WRITE_CARRIER, p.x + dx, p.y);
  x.strokeText(WRITE_CARRIER, p.x + dx, p.y);
  x.restore();
}

// Where the letter sits on a pad `size` across: as large as fits in 80% of it, its ink centred. `scale`
// is its font size against 62% of the pad, the size the head-loop limits were measured at.
function placeGlyph(x, ch, size) {
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  x.font = writeFont(100);
  let m = x.measureText(ch);
  const px = Math.min(size * 0.8 * 100 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    size * 0.8 * 100 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), size * 0.95);
  x.font = writeFont(px);
  m = x.measureText(ch);
  return {
    x: size / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    y: size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    scale: px / (size * 0.62),
  };
}

function writeMask(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = WRITE_N;
  const x = c.getContext('2d', { willReadFrequently: true });
  draw(x);
  const d = x.getImageData(0, 0, WRITE_N, WRITE_N).data;
  const m = new Uint8Array(WRITE_N * WRITE_N);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 100 ? 1 : 0;
  return m;
}

// The letter's shape, the band around it, and its head: the one loop-sized enclosed hole, or none.
function writeShape(ch) {
  const at = writeCarrierAt(ch);
  const key = `${ch}|${at}`;
  if (writeShapes.has(key)) return writeShapes.get(key);
  const target = writeMask((x) => { const p = placeGlyph(x, ch, WRITE_N); x.fillText(ch, p.x, p.y); eraseCarrier(x, ch, at, p); });
  const bandOf = (w) => writeMask((x) => {
    const p = placeGlyph(x, ch, WRITE_N);
    x.lineWidth = w * 2;
    x.lineJoin = 'round';
    x.strokeText(ch, p.x, p.y);
    x.fillText(ch, p.x, p.y); // the carrier's place too: tracing the faint อ as well is no fault
  });
  const band = bandOf(WRITE_BAND);
  const bandTight = bandOf(TELL_APART.band);
  const N = WRITE_N;
  const k = placeGlyph(document.createElement('canvas').getContext('2d'), ch, N).scale ** 2; // the loop limits, at this size
  const seen = new Uint8Array(N * N);
  const loops = [];
  for (let s = 0; s < N * N; s++) {
    if (target[s] || seen[s]) continue;
    let area = 0, sx = 0, sy = 0, edge = false;
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const p = stack.pop();
      const px = p % N, py = (p / N) | 0;
      area++; sx += px; sy += py;
      if (!px || !py || px === N - 1 || py === N - 1) edge = true;
      for (const [q, ok] of [[p - 1, px > 0], [p + 1, px < N - 1], [p - N, py > 0], [p + N, py < N - 1]]) {
        if (ok && !target[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    if (!edge && area >= 100 * k && area <= 150 * k) loops.push([sx / area, sy / area]); // a head-sized loop
  }
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  target.forEach((v, i) => { if (v) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  const head = writeSet() === 'consonants' && loops.length === 1 ? loops[0] : null; // where to start: consonants' heads
  // The carrier's box, 0..1 (From memory sorts a vowel's strokes by where they are against it).
  let carrierBox = null;
  if (at >= 0) {
    const cm = writeMask((x) => { const p = placeGlyph(x, ch, WRITE_N); x.fillText(WRITE_CARRIER, p.x + x.measureText(ch.slice(0, at)).width, p.y); });
    let cx0 = N, cy0 = N, cx1 = 0, cy1 = 0;
    cm.forEach((v, i) => { if (v) { const x = i % N, y = (i / N) | 0; cx0 = Math.min(cx0, x); cx1 = Math.max(cx1, x); cy0 = Math.min(cy0, y); cy1 = Math.max(cy1, y); } });
    carrierBox = [cx0 / N, cy0 / N, cx1 / N, cy1 / N];
  }
  const shape = { target, band, bandTight, count: target.reduce((n, v) => n + v, 0), head, box: [x0, y0, x1, y1], carrierBox };
  writeShapes.set(key, shape);
  return shape;
}

// The strokes, drawn `width` wide on a pad `size` across; `fit` maps a point first (From memory's
// drawing, scaled onto a letter's box).
function drawStrokes(x, size, width, fit = (p) => p) {
  x.lineWidth = width;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  for (const s of write.strokes) {
    x.beginPath();
    s.map(fit).forEach(([u, v], i) => (i ? x.lineTo(u * size, v * size) : x.moveTo(u * size, v * size)));
    if (s.length === 1) { const [u, v] = fit(s[0]); x.lineTo(u * size + 0.01, v * size); }
    x.stroke();
  }
}

// ---------- From memory's handwriting model (tools/train_writing.py, 2026-10-15) ----------
// A small network trained on Burapha-TH, real handwriting of the 44 consonants by over a thousand
// Thai writers (the user's call, when the shape matching proved too strict): it says which letter a
// drawing is, as a probability for each. data/write-model.bin: a header (the layers, their weights'
// places) and float16 weights; run here in plain JavaScript (a few tens of milliseconds).
const WRITE_MODEL_LINE = 2.8; // the lines' width in its 48 box: the handwriting's median (train_writing.py prep)
let writeModelLoad = null;
function writeModel() {
  writeModelLoad ||= fetch('data/write-model.bin').then((r) => {
    if (!r.ok) throw new Error(`write model: ${r.status}`);
    return r.arrayBuffer();
  }).then((buf) => {
    const len = new DataView(buf).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
    const half = new Uint16Array(buf, 4 + len);
    const f16 = (h) => {
      const e = (h >> 10) & 31, f = h & 1023, s = h & 0x8000 ? -1 : 1;
      return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15);
    };
    const take = ({ offset, shape }) => Float32Array.from(half.subarray(offset, offset + shape.reduce((a, b) => a * b, 1)), f16);
    head.layers = head.layers.map((l) => (l.w ? { ...l, shape: l.w.shape, w: take(l.w), b: take(l.b) } : l));
    return head;
  });
  writeModelLoad.catch(() => { writeModelLoad = null; }); // try again next time
  return writeModelLoad;
}

// The model on one image (size × size, 0..1): a probability per letter (model.letters' order).
function runWriteModel(m, input) {
  let x = input;
  let c = 1;
  let h = m.size;
  let w = m.size;
  for (const l of m.layers) {
    if (l.type === 'conv') {
      const [co, ci, k] = l.shape;
      const r = (k - 1) / 2;
      const out = new Float32Array(co * h * w);
      for (let o = 0; o < co; o++) {
        const ob = o * h * w;
        out.fill(l.b[o], ob, ob + h * w);
        for (let i = 0; i < ci; i++) {
          const ib = i * h * w;
          for (let ky = 0; ky < k; ky++) {
            for (let kx = 0; kx < k; kx++) {
              const wt = l.w[((o * ci + i) * k + ky) * k + kx];
              if (!wt) continue;
              const dy = ky - r, dx = kx - r;
              const y0 = Math.max(0, -dy), y1 = Math.min(h, h - dy), x0 = Math.max(0, -dx), x1 = Math.min(w, w - dx);
              for (let y = y0; y < y1; y++) {
                const orow = ob + y * w, irow = ib + (y + dy) * w + dx;
                for (let xx = x0; xx < x1; xx++) out[orow + xx] += wt * x[irow + xx];
              }
            }
          }
        }
      }
      x = out;
      c = co;
    } else if (l.type === 'relu') {
      for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0;
    } else if (l.type === 'pool') {
      const h2 = h >> 1, w2 = w >> 1;
      const out = new Float32Array(c * h2 * w2);
      for (let i = 0; i < c; i++) {
        for (let y = 0; y < h2; y++) {
          for (let xx = 0; xx < w2; xx++) {
            const a = i * h * w + 2 * y * w + 2 * xx;
            out[(i * h2 + y) * w2 + xx] = Math.max(x[a], x[a + 1], x[a + w], x[a + w + 1]);
          }
        }
      }
      x = out;
      h = h2;
      w = w2;
    } else if (l.type === 'dense') {
      const [no, ni] = l.shape;
      const out = new Float32Array(no);
      for (let o = 0; o < no; o++) {
        let s = l.b[o];
        for (let i = 0; i < ni; i++) s += l.w[o * ni + i] * x[i];
        out[o] = s;
      }
      x = out;
      c = no;
      h = w = 1;
    }
  }
  const top = Math.max(...x);
  const e = Array.from(x, (v) => Math.exp(v - top));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}

// The drawing as the model sees it (train_writing.py normalize): cropped to its ink, fitted into the
// model's box with `inner` on the long side, centred, shape kept, its lines WRITE_MODEL_LINE wide.
function writeImage(m, strokes = write.strokes) {
  const pts = strokes.flat();
  const ux0 = Math.min(...pts.map((p) => p[0])), ux1 = Math.max(...pts.map((p) => p[0]));
  const uy0 = Math.min(...pts.map((p) => p[1])), uy1 = Math.max(...pts.map((p) => p[1]));
  const k = (m.inner - WRITE_MODEL_LINE) / Math.max(ux1 - ux0, uy1 - uy0, 1e-3);
  const cx = (ux0 + ux1) / 2, cy = (uy0 + uy1) / 2;
  const canvas = Object.assign(document.createElement('canvas'), { width: m.size, height: m.size });
  const x = canvas.getContext('2d');
  x.strokeStyle = '#000';
  x.lineWidth = WRITE_MODEL_LINE;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const at = ([u, v]) => [(u - cx) * k + m.size / 2, (v - cy) * k + m.size / 2];
  for (const s of strokes) {
    x.beginPath();
    s.map(at).forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v)));
    if (s.length === 1) { const [u, v] = at(s[0]); x.lineTo(u + 0.01, v); }
    x.stroke();
  }
  const d = x.getImageData(0, 0, m.size, m.size).data;
  return Float32Array.from({ length: m.size * m.size }, (_, i) => d[i * 4 + 3] / 255);
}

// The model's probabilities for some strokes, as a map from character to probability (all of its
// classes: the consonants' model has 44, the second 68).
function modelProbs(model, strokes) {
  const p = runWriteModel(model, writeImage(model, strokes));
  return new Map([...model.letters].map((ch, i) => [ch, p[i]]));
}

// ---------- From memory: vowels and tone marks (2026-10-15) ----------
// Written round the faint อ: the strokes sorted by where they are against it (before, above, below,
// after; on it, the carrier itself, set aside), each place's strokes read by the model, and the
// parts compared with the form's. A part passes if the model gives it PART_PASS of its whole
// belief (all 68 shapes: among a place's few, a scribble would score); another shape is named only
// when the model is sure of it among those that go there.
const PART_SLOT = (ch) => ('เแโใไ'.includes(ch) ? 'before' : 'ัิีึื็่้๊๋์'.includes(ch) ? 'above' : 'ุู'.includes(ch) ? 'below' : 'after');
const SLOT_SHAPES = { before: 'เแโใไ', above: 'ัิีึื็่้๊๋์', below: 'ุู', after: 'ะาำอยว' };
const SLOT_WORDS = { before: 'in front', above: 'above', below: 'below', after: 'after the อ' };
const SLOT_HEADS = { before: 'In front', above: 'Above', below: 'Below', after: 'After' };
const TONE_MARKS = '่้๊๋';
const PART_PASS = { rival: 0.6 }; // another shape named at this, among its place's; to pass, WRITE_CHECK's `part`
const partName = (ch) => ('ัิีึื็่้๊๋์ุู'.includes(ch) ? `◌${ch}` : ch);
const writeParts = (form) => {
  const at = form.indexOf(WRITE_CARRIER);
  return [...form].filter((_, i) => i !== at).map((ch) => ({ ch, slot: PART_SLOT(ch) }));
};
const strokeBox = (s) => [Math.min(...s.map((p) => p[0])), Math.min(...s.map((p) => p[1])), Math.max(...s.map((p) => p[0])), Math.max(...s.map((p) => p[1]))];

// Strokes that touch (a point of one within `gap` of the other's) are one part, however many pieces
// it was drawn in, and its place is the whole part's.
function joinTouching(strokes, gap = 0.015) {
  const parent = strokes.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const near = (a, b) => a.some((p) => b.some((q) => Math.abs(p[0] - q[0]) < gap && Math.abs(p[1] - q[1]) < gap));
  for (let i = 0; i < strokes.length; i++) {
    for (let j = i + 1; j < strokes.length; j++) if (find(i) !== find(j) && near(strokes[i], strokes[j])) parent[find(i)] = find(j);
  }
  const parts = new Map();
  strokes.forEach((s, i) => parts.set(find(i), [...(parts.get(find(i)) || []), s]));
  return [...parts.values()];
}

// A part's place against the carrier's box: its middle left of it is before (เ แ โ ใ ไ, tall,
// beside the อ); all of it over the อ's top is above, wherever across (a tone mark sits over the
// อ's right edge); all of it under the อ's foot is below; its middle right of it is after; the rest
// is the carrier itself (a learner who writes the อ too).
function partSlot(strokes, b) {
  const [x0, y0, x1, y1] = strokeBox(strokes.flat());
  const cx = (x0 + x1) / 2;
  const w = b[2] - b[0], h = b[3] - b[1];
  if (cx < b[0]) return 'before';
  if (y1 < b[1] + h * 0.15) return 'above';
  if (y0 > b[3] - h * 0.15) return 'below';
  if (cx > b[2] - w * 0.15) return 'after';
  return 'carrier';
}

// Strokes in a place, split into `n` parts at the widest gaps between them, left to right.
function splitParts(strokes, n) {
  if (n <= 1 || strokes.length <= 1) return [strokes];
  const sorted = [...strokes].sort((a, b) => strokeBox(a)[0] - strokeBox(b)[0]);
  let right = strokeBox(sorted[0])[2];
  const gaps = [];
  for (let i = 1; i < sorted.length; i++) {
    const [x0, , x1] = strokeBox(sorted[i]);
    gaps.push({ i, gap: x0 - right });
    right = Math.max(right, x1);
  }
  const cuts = gaps.sort((a, b) => b.gap - a.gap).slice(0, n - 1).map((g) => g.i).sort((a, b) => a - b);
  const bounds = [0, ...cuts, sorted.length];
  return bounds.slice(0, -1).map((from, k) => sorted.slice(from, bounds[k + 1]));
}

// { pass, text, detail } for a vowel's or tone mark's drawing (the set's form c.thai, its shape).
function checkParts(c, shape, model) {
  const tones = isToneMark(c.thai); // a tone mark (in Symbols): read among the four, and its messages
  const parts = writeParts(c.thai);
  const read = (strokes, shapes) => {
    const probs = modelProbs(model, strokes);
    const among = [...shapes].map((ch) => ({ ch, p: probs.get(ch) || 0 }));
    const sum = among.reduce((a, x) => a + x.p, 0) || 1;
    return { probs, best: among.sort((a, b) => b.p - a.p)[0], sure: among[0].p / sum, share: (ch) => (probs.get(ch) || 0) / sum };
  };
  const rule = writeCheck().part;
  let least = 1; // the least sure part, for the feedback
  // ฤ ฤๅ ฯ ฯลฯ ๆ and the digits have no carrier: each part, left to right, read among the consonants and
  // ฤ ฦ ฯ ๆ, or a digit among the digits (Symbols and Digits, 2026-12-06); ๅ, which the model doesn't
  // know, only has to be there.
  if (!shape.carrierBox) {
    const groups = splitParts(write.strokes, parts.length);
    const among = writeSet() === 'digits' ? [...model.letters].filter((ch) => /[๐-๙]/.test(ch)).join('')
      : [...model.letters].filter((ch) => alphaCards.some((a) => a.thai === ch) || 'ฤฦฯๆ'.includes(ch)).join('');
    if (parts.some((p) => !among.includes(p.ch) && /[๐-๙ๆ]/.test(p.ch))) return { pass: false, text: 'Needs the newer handwriting model: reload the app' }; // an older model, cached
    let least = 1;
    const detail = {};
    for (const [k, p] of parts.entries()) {
      if (!groups[k]) return { pass: false, text: `Missing ${p.ch}${k ? ' after' : ''}`, detail };
      if (!model.letters.includes(p.ch)) continue;
      const r = read(groups[k], among);
      const own = r.probs.get(p.ch) || 0;
      detail[`${k}${p.ch}`] = +own.toFixed(3);
      const first = r.best.ch === p.ch;
      const ok = rule.either ? first || own >= rule.whole : first && r.share(p.ch) >= rule.place && own >= rule.whole;
      if (!ok) return { pass: false, text: parts.length > 1 ? `Not quite: the ${['first', 'second', 'third'][k] || 'last'} part should be ${p.ch}` : 'Not quite', detail };
      least = Math.min(least, r.share(p.ch));
    }
    return { pass: true, text: `✓ ${c.thai}${surePct(least)}`, detail };
  }
  const bySlot = { before: [], above: [], below: [], after: [] };
  for (const part of joinTouching(write.strokes)) {
    const slot = partSlot(part, shape.carrierBox);
    if (slot !== 'carrier') bySlot[slot].push(...part);
  }
  const want = (slot) => parts.filter((p) => p.slot === slot);
  // ำ's circle sits over the อ's right edge: with nothing wanted above, it's part of ำ.
  if (!want('above').length && want('after').some((p) => p.ch === 'ำ')) bySlot.after.push(...bySlot.above.splice(0));
  const problems = [];
  const detail = {};
  for (const slot of ['before', 'above', 'below', 'after']) {
    const wanted = want(slot);
    const strokes = bySlot[slot];
    if (!wanted.length) {
      if (strokes.length) problems.push(tones ? 'A tone mark goes above' : `Nothing goes ${SLOT_WORDS[slot]}`);
      continue;
    }
    if (!strokes.length) {
      problems.push(tones ? 'Write the mark above the อ' : `Missing ${wanted.map((p) => partName(p.ch)).join(' ')} ${SLOT_WORDS[slot]}`);
      continue;
    }
    const groups = splitParts(strokes, wanted.length);
    wanted.forEach((p, k) => {
      if (!groups[k]) { problems.push(`Missing ${partName(p.ch)} ${SLOT_WORDS[slot]}`); return; }
      const r = read(groups[k], tones ? TONE_MARKS : SLOT_SHAPES[slot]);
      const own = r.probs.get(p.ch) || 0;
      const share = r.share(p.ch);
      least = Math.min(least, share);
      detail[p.ch] = { own: +own.toFixed(3), share: +share.toFixed(3), best: r.best.ch, sure: +r.sure.toFixed(2) };
      const first = r.best.ch === p.ch;
      if (rule.either ? own >= rule.whole || first && own >= rule.whole / 4 : first && share >= rule.place && own >= rule.whole) return;
      problems.push(r.best.ch !== p.ch && r.sure >= PART_PASS.rival
        ? `${SLOT_HEADS[slot]}: ${partName(p.ch)}, not ${partName(r.best.ch)}`
        : `${SLOT_HEADS[slot]}: should be ${partName(p.ch)}`);
    });
  }
  const pass = !problems.length;
  return { pass, text: pass ? `✓ ${tones ? c.say : c.thai}${surePct(least)}` : problems[0], detail }; // the first problem: one line
}

// From memory: the drawing, wherever and however big, scaled (keeping its shape) and centred onto a
// letter's box on the pad, so it can be laid over the letter.
function fitTo(shape) {
  const pts = write.strokes.flat();
  const ux0 = Math.min(...pts.map((p) => p[0])), ux1 = Math.max(...pts.map((p) => p[0]));
  const uy0 = Math.min(...pts.map((p) => p[1])), uy1 = Math.max(...pts.map((p) => p[1]));
  const [gx0, gy0, gx1, gy1] = shape.box.map((v) => v / WRITE_N);
  const k = Math.min((gx1 - gx0) / Math.max(ux1 - ux0, 1e-3), (gy1 - gy0) / Math.max(uy1 - uy0, 1e-3));
  const ucx = (ux0 + ux1) / 2, ucy = (uy0 + uy1) / 2, gcx = (gx0 + gx1) / 2, gcy = (gy0 + gy1) / 2;
  return ([u, v]) => [gcx + (u - ucx) * k, gcy + (v - ucy) * k];
}

// How well the drawing (through `fit`) matches a letter: on (the line's share on it), covered (its
// share under the line), and the two together (f1).
function writeScore(shape, fit, tight = false) {
  const ink = writeMask((x) => drawStrokes(x, WRITE_N, WRITE_INK, fit));
  const reach = writeMask((x) => drawStrokes(x, WRITE_N, WRITE_INK + (tight ? TELL_APART.reach : WRITE_REACH) * 2, fit));
  const band = tight ? shape.bandTight : shape.band;
  let inked = 0, onLetter = 0, covered = 0;
  const missed = new Uint8Array(ink.length);
  for (let i = 0; i < ink.length; i++) {
    if (ink[i]) { inked++; if (band[i]) onLetter++; }
    if (shape.target[i]) { if (reach[i]) covered++; else missed[i] = 1; }
  }
  const on = inked ? onLetter / inked : 0;
  const cov = covered / shape.count;
  return { on, cov, f1: on + cov ? (2 * on * cov) / (on + cov) : 0, ink: inked / shape.count, missed }; // ink: the line's area against the letter's
}

export function renderWrite() {
  const c = writeCard();
  if (!c) return;
  const set = writeSet();
  // Another item (another set, or any way but ‹ ›, which clear it themselves): a clean pad (2026-10-16,
  // the user's report: a vowel traced stayed on the pad over the consonant after switching sets).
  // From memory's ‹ history is the set's places, so it goes with the set.
  const where = alphaListNow()?.id || set; // a list's history runs across its sets
  const shown = `${where}:${set}:${c.thai}`;
  if (write.shown !== shown) {
    if (write.shown?.split(':')[0] !== where) write.back = [];
    write.strokes = [];
    write.result = null;
    write.drawing = false;
    write.shown = shown;
  }
  document.querySelectorAll('[data-write-mode]').forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.writeMode === (writeMemory() ? 'memory' : 'trace') ? 'true' : 'false');
    b.disabled = b.dataset.writeMode === 'memory' && TRACE_ONLY_SETS.has(set); // no model for them yet
  });
  if (writeMemory()) writeModel().catch(() => {}); // ready by the first Check
  // The Letters page's line (alphaLineText), the user's call (2026-10-15): the letter, then its rows.
  // From memory names it without showing it: a consonant's picture in the letter's place; a vowel or
  // mark, which have none, an empty box. The letter keeps its room either way (hidden From memory,
  // its slot at least the picture's width), so the rows don't move between Trace and From memory.
  const slot = Object.assign(document.createElement('button'), { type: 'button', className: 'write-slot', title: 'Hear it' });
  slot.addEventListener('click', () => speak(cardSay(c)));
  const glyph = Object.assign(document.createElement('span'), { className: 'alpha-line-glyph', lang: 'th', textContent: c.thai });
  slot.append(glyph);
  if (writeMemory()) {
    glyph.style.visibility = 'hidden';
    slot.append(c.pic ? Object.assign(document.createElement('img'), { className: 'alpha-line-pic write-cover', src: picSrc(c.pic), alt: '', width: 52, height: 52 })
      : Object.assign(document.createElement('span'), { className: 'write-blank write-cover' }));
  }
  const words = Object.assign(document.createElement('span'), { className: 'alpha-line-text' });
  // Details, as on the Letters page (the user's call): its dialog. From memory it would give the
  // answer away, so it's there (taking its room) only once the drawing is checked (drawWritePad).
  // A speaker (the user's call, 2026-10-15): the name or sound again; lit while it plays (markSpeakers).
  // At the row's right end, so it stays put From memory, where Details waits hidden before it.
  const say = Object.assign(document.createElement('button'), { type: 'button', className: 'row-speak write-speak', title: 'Hear it' });
  say.setAttribute('aria-label', 'Hear it');
  say.dataset.say = cardSay(c);
  say.append(speakerIcon());
  say.addEventListener('click', () => speakerPress(say, cardSay(c)));
  const details = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost alpha-line-more', textContent: 'Details ›' });
  details.addEventListener('click', () => (set === 'vowels' ? showVowelPop(details, c) : isToneMark(c.thai) ? showMarkPop(details, c.card)
    : GLYPH_SETS.has(set) ? showWordPop(details, c.card || c) : showLetterPop(details, c)));
  els.writeName.replaceChildren(slot, words, details, say); // the speaker at the right, Details before it (the user's call)
  fillAlphaText(words, c, set);
  sizeWritePad();
  document.fonts.load(writeFont(100), c.thai).then(drawWritePad);
  drawWritePad();
}

// The pad as big as the screen leaves (2026-10-15, the user's reports: on an iPhone 12 Pro in Safari
// the ‹ Check › row sat under the tab bar; then, as Cards' card does): on a phone the width it has and
// the height down to the buttons, which sit 12 px above the tab bar (taller than wide on a tall screen,
// shorter on a short one; the buttons 18 px under it and 18 above the tab bar, as Cards'); on a wider screen, square. Its drawing square, the largest that fits, is
// in its middle (writeSquare): the letter, the strokes and the checks are in that square's terms.
function sizeWritePad() {
  const pad = els.writeCanvas.parentElement;
  if (els.alphaWrite.hidden || !pad.offsetParent) return;
  if (document.documentElement.classList.contains('kb')) return; // a field's keyboard up, the tab bar hidden: as it was
  pad.style.height = '';
  const full = pad.clientWidth;
  if (!PHONE_LAYOUT.matches) { pad.style.height = `${full}px`; return; }
  const floor = document.querySelector('.tabs').getBoundingClientRect().top;
  const top = pad.getBoundingClientRect().top + window.scrollY; // where it sits with the page at its top
  pad.style.height = `${Math.max(200, Math.floor(floor - top - 18 - els.writeActions.offsetHeight - 18))}px`; // the buttons in the middle of 36 px, as Cards'
}

// The pad's drawing square: its side and where it starts in the pad (CSS pixels).
function writeSquare(w, h) {
  const S = Math.min(w, h);
  return { S, ox: (w - S) / 2, oy: (h - S) / 2 };
}

function drawWritePad() {
  const canvas = els.writeCanvas;
  const PW = canvas.clientWidth, PH = canvas.clientHeight;
  if (!PW || !PH) return;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(PW * dpr) || canvas.height !== Math.round(PH * dpr)) {
    canvas.width = Math.round(PW * dpr);
    canvas.height = Math.round(PH * dpr);
  }
  const x = canvas.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, PW, PH);
  // Everything from here in the drawing square, W across (writeSquare).
  const { S: W, ox, oy } = writeSquare(PW, PH);
  const toSquare = () => x.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
  toSquare();
  const css = getComputedStyle(document.documentElement);
  const ch = writeCard().thai;
  const shape = writeShape(ch);
  const memory = writeMemory();
  // The letter to trace, faint; From memory shows it only once checked, to compare. A vowel's or a
  // mark's carrier อ fainter still: it only holds the place (eraseCarrier: the rest drawn on its own).
  const ink = css.getPropertyValue('--ink').trim() || '#ccc';
  const at = writeCarrierAt(ch);
  const details = els.writeName.querySelector('.alpha-line-more');
  if (details) details.style.visibility = memory && !write.result ? 'hidden' : ''; // From memory: once checked
  // E-ink (2026-12-03, docs/eink-theme.md): a faint fill is a grey, which a fast refresh drops or
  // dithers, so the letter is drawn as its outline instead, and the carrier's outline dashed.
  const eink = EINK();
  const ghost = (c, text, gx, gy, carrier) => {
    if (!eink) return c.fillText(text, gx, gy);
    c.save();
    c.globalAlpha = 1;
    c.strokeStyle = ink;
    c.lineWidth = carrier ? 1.5 : 2;
    c.setLineDash(carrier ? [3, 4] : []);
    c.strokeText(text, gx, gy);
    c.restore();
  };
  x.fillStyle = ink;
  const p = placeGlyph(x, ch, W);
  if (at < 0) {
    x.globalAlpha = memory ? (write.result ? 0.35 : 0) : 0.3;
    if (x.globalAlpha) ghost(x, ch, p.x, p.y);
  } else if (!memory || write.result) { // From memory: the อ alone until checked
    x.globalAlpha = 0.1;
    ghost(x, ch, p.x, p.y, true);
    const part = document.createElement('canvas');
    part.width = part.height = Math.round(W * dpr);
    const px = part.getContext('2d');
    px.setTransform(dpr, 0, 0, dpr, 0, 0);
    px.fillStyle = ink;
    const q = placeGlyph(px, ch, W);
    ghost(px, ch, q.x, q.y);
    eraseCarrier(px, ch, at, q);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = eink ? 1 : 0.3;
    x.drawImage(part, Math.round(ox * dpr), Math.round(oy * dpr));
    toSquare();
  } else {
    x.globalAlpha = 0.1;
    ghost(x, WRITE_CARRIER, p.x + x.measureText(ch.slice(0, at)).width, p.y, true);
  }
  x.globalAlpha = 1;
  // After a Check that fell short: what the line missed, red (tracing).
  if (write.result && !write.result.pass && !memory) {
    const m = document.createElement('canvas');
    m.width = m.height = WRITE_N;
    const mx = m.getContext('2d');
    const img = mx.createImageData(WRITE_N, WRITE_N);
    // E-ink: hatched black, not red, unsmoothed so the lines stay crisp (the line drawn is solid).
    const hatched = (i) => ((i % WRITE_N) + Math.floor(i / WRITE_N)) % 6 < 2;
    write.result.missed.forEach((v, i) => {
      if (v && !eink) img.data.set([224, 68, 58, 230], i * 4);
      else if (v && hatched(i)) img.data.set([0, 0, 0, 255], i * 4);
    });
    mx.putImageData(img, 0, 0);
    x.imageSmoothingEnabled = !eink;
    x.drawImage(m, 0, 0, W, W);
    x.imageSmoothingEnabled = true;
  }
  canvas.dataset.head = shape.head ? shape.head.map(Math.round).join(',') : ''; // where the head is, at WRITE_N (for tests)
  // Where to start (tracing).
  if (shape.head && !memory) {
    x.fillStyle = '#3c9d61';
    x.beginPath();
    x.arc(shape.head[0] * W / WRITE_N, shape.head[1] * W / WRITE_N, Math.max(6, W * 0.022), 0, Math.PI * 2);
    if (eink) { // a black ring: the green would be a mid-grey
      x.strokeStyle = ink;
      x.lineWidth = 3;
      x.stroke();
    } else x.fill();
  }
  // Your line.
  x.strokeStyle = css.getPropertyValue('--accent').trim() || '#f7b733';
  drawStrokes(x, W, WRITE_LINE * W / WRITE_N);
  if (!write.result) {
    els.writeFeedback.className = 'write-feedback';
    // One short line (2026-10-15, the user's call: the feedback pushed the buttons under the tab bar).
    els.writeFeedback.textContent = write.strokes.length ? ''
      : memory && writeSet() === 'vowels' ? (at >= 0 ? 'Write this vowel round the faint อ' : 'Write this vowel')
      : memory && writeSet() === 'symbols' ? (at >= 0 ? 'Write this mark on the faint อ' : 'Write this symbol')
      : memory && writeSet() === 'digits' ? 'Write this digit'
      : memory ? 'Write the letter for this picture'
      : shape.head ? `Trace it, starting at the ${eink ? 'ring' : 'green dot'}`
      : writeSet() === 'symbols' ? (at >= 0 ? 'Trace the mark on the faint อ' : 'Trace the symbol')
      : writeSet() === 'digits' ? 'Trace the digit'
      : at >= 0 ? 'Trace the vowel round the faint อ'
      : writeSet() === 'vowels' ? 'Trace the vowel' : 'Trace the letter';
  }
}

async function checkWrite() {
  if (!write.strokes.length) return;
  const c = writeCard();
  const memory = writeMemory();
  const model = memory ? await writeModel().catch(() => null) : null; // without it (offline, first time), the shapes
  if (!write.strokes.length || writeCard() !== c) return; // cleared, or moved on, meanwhile
  const shape = writeShape(c.thai);
  if (memory && writeSet() !== 'consonants') { // a vowel or tone mark (checkParts)
    const r = model && model.letters.length > alphaCards.length ? checkParts(c, shape, model)
      : { pass: false, text: 'Needs the handwriting model: try online' };
    els.writeFeedback.dataset.score = JSON.stringify(r.detail || {}); // for tuning
    write.result = { pass: r.pass, missed: new Uint8Array(WRITE_N * WRITE_N) };
    bumpDay('wr', r.pass); // Progress
    els.writeFeedback.className = 'write-feedback ' + (r.pass ? 'good' : 'bad');
    els.writeFeedback.textContent = r.text;
    drawWritePad();
    return;
  }
  const fit = memory ? fitTo(shape) : undefined;
  const score = writeScore(shape, fit);
  // The head and loop-first tips went with the long feedback (2026-10-15, the user's call); the green
  // dot still shows where to start.
  let pass;
  let text;
  if (model) {
    // The handwriting model: the letter asked for passes if it's the model's first pick or likely
    // enough (MODEL_PASS); another letter is named only when the model is sure of it. A drawing
    // that's mostly fill (more ink than twice the letter's) isn't a try.
    // Among the consonants only (the second model knows vowels and marks too).
    const probs = modelProbs(model, write.strokes);
    const cons = alphaCards.map((a) => a.thai).filter((ch) => probs.has(ch));
    const sum = cons.reduce((a, ch) => a + probs.get(ch), 0) || 1;
    const ranked = cons.map((ch) => ({ ch, p: probs.get(ch) / sum })).sort((a, b) => b.p - a.p);
    const own = (probs.get(c.thai) || 0) / sum;
    const fair = score.ink <= 2;
    els.writeFeedback.dataset.score = JSON.stringify({ model: 1, own: +own.toFixed(3), best: ranked[0].ch, bestP: +ranked[0].p.toFixed(3), next: ranked[1].ch, nextP: +ranked[1].p.toFixed(3), ink: +score.ink.toFixed(2) }); // for tuning
    const level = writeCheck();
    const first = ranked[0].ch === c.thai;
    pass = fair && (level.either ? first || own >= level.own : first && own >= level.own && (!level.shape || score.f1 >= level.shape));
    text = pass ? `✓ ${c.thai}${surePct(own)}`
      : fair && ranked[0].ch !== c.thai && ranked[0].p >= MODEL_PASS.rival ? `Looks more like ${ranked[0].ch} than ${c.thai}`
      : `Not quite${first ? surePct(own) : ''}`;
  } else if (memory) {
    // Which letter it looks like: against every consonant, each with the drawing fitted to its box,
    // at the tighter tolerances.
    const own = writeScore(shape, fit, true).f1;
    const rivals = alphaCards.filter((o) => o.thai !== c.thai).map((o) => ({ ch: o.thai, f1: writeScore(writeShape(o.thai), fitTo(writeShape(o.thai)), true).f1 }));
    const best = rivals.reduce((b, x) => (x.f1 > b.f1 ? x : b), { ch: c.thai, f1: own });
    els.writeFeedback.dataset.score = JSON.stringify({ f1: +score.f1.toFixed(3), own: +own.toFixed(3), best: best.ch, bestF1: +best.f1.toFixed(3), ink: +score.ink.toFixed(2) }); // for tuning
    // Calibrated 2026-10-14 on every consonant drawn in two other looped fonts (FreeSerif, Noto Serif
    // Thai) as stand-ins for other hands, then loosened (MEMORY_PASS) when the user found it strict.
    // A drawing that's mostly fill (more ink than twice the letter's) isn't a try.
    const fair = score.ink <= 2;
    pass = fair && score.f1 >= MEMORY_PASS.f1 && best.f1 <= own + TELL_APART.behind;
    text = pass ? `✓ ${c.thai}`
      : fair && best.ch !== c.thai && best.f1 >= TELL_APART.rival ? `Looks more like ${best.ch} than ${c.thai}`
      : 'Not quite';
  } else {
    pass = score.on >= WRITE_PASS.onLetter && score.cov >= WRITE_PASS.covered;
    const missed = score.cov < WRITE_PASS.covered, off = score.on < WRITE_PASS.onLetter;
    const red = EINK() ? 'hatched' : 'red'; // E-ink draws them hatched (renderWrite)
    text = pass ? '✓ Well done' : missed && off ? `Trace the ${red} parts; keep to the letter` : missed ? `Trace the ${red} parts too` : 'Keep your line on the letter';
  }
  write.result = { pass, missed: score.missed, on: score.on, cov: score.cov, f1: score.f1 };
  bumpDay('wr', pass); // Progress
  els.writeFeedback.className = 'write-feedback ' + (pass ? 'good' : 'bad');
  els.writeFeedback.textContent = text;
  drawWritePad();
}

function clearWrite() {
  write.strokes = [];
  write.result = null;
  drawWritePad();
}

function moveWrite(step) {
  const n = writeItems().length;
  let to = (writeIndex() + step + n) % n;
  if (writeMemory()) { // at random, so the next letter can't be guessed; ‹ goes back through them
    if (step > 0) {
      write.back.push(writeIndex());
      do to = Math.floor(Math.random() * n); while (to === writeIndex() && n > 1);
    } else if (write.back.length) to = write.back.pop();
  }
  setPreferences({ [writeIndexPref()]: to });
  clearWrite();
  renderWrite();
  speak(cardSay(writeCard()));
}

export function bindWritePad() {
  const canvas = els.writeCanvas;
  const at = (e) => { // in the drawing square's terms, 0..1 (writeSquare); outside it, beyond them
    const r = canvas.getBoundingClientRect();
    const { S, ox, oy } = writeSquare(r.width, r.height);
    return [(e.clientX - r.left - ox) / S, (e.clientY - r.top - oy) / S];
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer that can't be captured still draws */ }
    if (write.result) { write.strokes = []; write.result = null; } // a new try after a Check
    write.drawing = true;
    write.strokes.push([at(e)]);
    drawWritePad();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!write.drawing) return;
    write.strokes[write.strokes.length - 1].push(at(e));
    drawWritePad();
  });
  const end = () => { write.drawing = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  document.getElementById('write-clear').addEventListener('click', clearWrite);
  document.getElementById('write-check').addEventListener('click', checkWrite);
  document.getElementById('write-prev').addEventListener('click', () => moveWrite(-1));
  document.getElementById('write-next').addEventListener('click', () => moveWrite(1));
  document.querySelectorAll('[data-write-mode]').forEach((b) => b.addEventListener('click', () => {
    setPreferences({ writeMode: b.dataset.writeMode === 'memory' ? 'memory' : 'trace' });
    write.back = [];
    clearWrite();
    renderWrite();
  }));
  window.addEventListener('resize', () => { if (!els.alphaWrite.hidden) { sizeWritePad(); drawWritePad(); } });
}
