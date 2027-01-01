// A word tile dragged to its place, in Stories' Build and Grammar's Put in order (2026-12-02's tiles were only tapped; 2027-01-01,
// the user: "Can you add drag/drop to the word buttons here - it is a bit painful redoing long sentences where the mistake is
// early"). From the tiles into the line, along the line, or off it. A copy follows the finger, a bar shows where it'd go, and
// nothing else moves till it's let go, so the line doesn't wrap about under it. A tap does what it did.
import { popEl, swallowClicks } from './ui.js';

const START = 8;  // px before a press is a drag
const ROUND = 28; // px round the line that still count as in it

// `box` holds a line (.sp-slots) of tiles and the rest in a pool, each with data-tile. `drop(tile, at)`: put it `at`th in the line,
// counted without it; null, off the line.
export function bindTileDrag(box, drop) {
  let g = null;

  // Where in the line (x, y) is: the row nearest, then before the first tile there whose middle is past it.
  const placeAt = (x, y) => {
    const line = g.line.getBoundingClientRect();
    if (x < line.left - ROUND || x > line.right + ROUND || y < line.top - ROUND || y > line.bottom + ROUND) return null;
    const all = [...g.line.querySelectorAll('.sp-tile')].filter((e) => e !== g.tile).map((e) => ({ fixed: e.matches('.fixed'), r: e.getBoundingClientRect() }));
    if (!all.length) return { at: 0, x: line.left + 8, y: line.top + 8, h: g.tile.offsetHeight };
    const off = ({ r }) => Math.abs(r.top + r.height / 2 - y);
    const near = all.reduce((a, b) => (off(b) < off(a) ? b : a)).r;
    const row = all.filter(({ r }) => Math.abs(r.top - near.top) < r.height / 2);
    const next = row.find(({ r, fixed }) => !fixed && x < r.left + r.width / 2); // never before who's speaking
    const last = row.at(-1);
    return { at: all.slice(0, all.indexOf(next ?? last) + (next ? 0 : 1)).filter((t) => !t.fixed).length, x: next ? next.r.left - 3 : last.r.right + 3, y: near.top, h: near.height };
  };

  const end = () => {
    g?.copy?.remove();
    g?.bar?.remove();
    g?.tile.classList.remove('dragged');
    g = null;
  };

  box.addEventListener('pointerdown', (e) => {
    if (g) return; // a second finger
    const tile = e.target.closest('.sp-tile[data-tile]:not(:disabled)');
    const line = tile && box.querySelector('.sp-slots');
    if (line && e.button === 0) g = { id: e.pointerId, tile, line, x: e.clientX, y: e.clientY, copy: null, to: null };
  });
  document.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.tile.isConnected) { end(); return; } // the page was drawn again under it
    const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
    if (!g.copy) {
      if (Math.hypot(dx, dy) < START) return;
      const r = g.tile.getBoundingClientRect();
      g.from = [r.left + r.width / 2, r.top + r.height / 2];
      g.copy = g.tile.cloneNode(true);
      g.copy.classList.add('dragging');
      g.copy.setAttribute('aria-hidden', 'true');
      Object.assign(g.copy.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      g.bar = popEl('div', 'sp-drop');
      document.body.append(g.bar, g.copy);
      g.tile.classList.add('dragged');
    }
    g.copy.style.transform = `translate(${dx}px, ${dy}px)`;
    g.to = placeAt(g.from[0] + dx, g.from[1] + dy);
    g.bar.hidden = !g.to;
    if (g.to) Object.assign(g.bar.style, { left: `${g.to.x}px`, top: `${g.to.y}px`, height: `${g.to.h}px` });
  });
  document.addEventListener('pointerup', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const { copy, tile, to } = g;
    end();
    if (!copy) return;
    swallowClicks(300); // not a tap on the tile, or on what's under the finger
    if (tile.isConnected) drop(+tile.dataset.tile, to ? to.at : null);
  });
  document.addEventListener('pointercancel', (e) => { if (g && e.pointerId === g.id) end(); });
}

// The line with `tile` put `at`th, or off it; null if that's how it is.
export function movedTile(placed, tile, at) {
  const line = placed.filter((t) => t !== tile);
  if (at !== null) line.splice(at, 0, tile);
  return line.length === placed.length && line.every((t, k) => t === placed[k]) ? null : line;
}
