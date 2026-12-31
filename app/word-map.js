// The word family web as a map (2026-12-31, the user: "It is a shame we can't show all the links", then "just go ahead and do
// it, we can revert"): every word is on it, the most used named and the rest dots, and a dot opens into its word as zooming in
// makes the room. Only the distances grow; the words stay the size they're read at. word-family.js says what goes where at
// the start, all of it in view; this moves about in it, and decides which are named.
import { isInstalled } from './offline.js';
import { SCROLL_BEHAVIOR, swallowClicks } from './ui.js';
import { atEdge } from './word-dialog.js';

export const DOT = 6; // half a dot, with a little air

// Room for `count` dots among words already placed (`boxes`: centre and half sizes): as far apart as they'll go, on a
// staggered grid, none under a word. Each knocked off its place a little, the same way each time, so it isn't a grid to look at.
export function dotRoom(boxes, count, wide, high) {
  for (let gap = 64; ; gap -= gap > 8 ? 1 : 0.25) {
    const free = [];
    for (let row = 0, y = DOT + 4; y <= high - DOT - 4; y += gap * 0.87, row++) {
      for (let x = DOT + 4 + (row % 2) * gap / 2, col = 0; x <= wide - DOT - 4; x += gap, col++) {
        const by = (n) => ((Math.sin(row * 12.9 + col * 78.2 + n) * 43758.5) % 1) * gap * 0.08;
        const p = { x: Math.min(wide - DOT, Math.max(DOT, x + by(0))), y: Math.min(high - DOT, Math.max(DOT, y + by(9))) };
        if (!boxes.some((b) => Math.abs(b.x - p.x) < b.w + DOT + 1 && Math.abs(b.y - p.y) < b.h + DOT + 1)) free.push(p);
      }
    }
    if (free.length >= count || gap < 3) return free;
  }
}

// `at` is where it's been moved to, kept by the caller so ‹ comes back to the same place: { z, x, y }, x and y what's in the
// middle of the view, as parts of the whole; `cameBack` till it's moved, when ‹ has just come back to it. `changed` is told of each move.
export function wordMap(web, at, changed) {
  let points = []; // { el, x, y, w, h, tw, th, named, to, line }, the first to be named first; w, h half its size, tw, th without its meaning
  let wide = 1;
  let high = 1;
  let most = 1; // the furthest in: where every word has room, if only for its Thai
  let moving = 0;
  const near = () => (most > 3 ? Math.cbrt(most) : Math.sqrt(most)); // a press of + or −: two or three from end to end

  // How far the whole is moved, kept over the view, with a little past its edges once zoomed in for the words out there.
  const offsets = ({ z, x, y }) => {
    const past = Math.min(70, (z - 1) * 70);
    const keep = (v, size) => Math.max(size * (1 - z) - past, Math.min(past, v));
    return { ox: keep(wide * (0.5 - x * z), wide), oy: keep(high * (0.5 - y * z), high) };
  };

  // Which are named at a place, in order of use: one that covers no other word nor any dot, so nothing is ever hidden.
  const naming = (to) => {
    const { ox, oy } = offsets(to);
    const put = points.map((p) => ({ x: p.x * to.z + ox, y: p.y * to.z + oy, as: p.named ? 'full' : 'dot', w: p.w, h: p.h }));
    const boxes = put.filter((q) => q.as === 'full');
    points.forEach((p, i) => {
      if (p.named) return;
      const q = put[i];
      for (const [as, w, h] of [['full', p.w, p.h], ['thai', p.tw, p.th]]) {
        if (to.z === 1 && (q.x < w || q.x > wide - w || q.y < h || q.y > high - h)) continue;
        if (boxes.some((b) => Math.abs(b.x - q.x) < b.w + w && Math.abs(b.y - q.y) < b.h + h)) continue;
        if (put.some((o) => o !== q && Math.abs(o.x - q.x) < w + DOT && Math.abs(o.y - q.y) < h + DOT)) continue;
        Object.assign(q, { as, w, h });
        boxes.push(q);
        return;
      }
    });
    return put;
  };

  const draw = () => {
    const put = naming(at);
    points.forEach((p, i) => {
      const q = put[i];
      p.el.classList.toggle('dot', q.as === 'dot');
      p.el.classList.toggle('thai', q.as === 'thai');
      p.el.style.left = `${q.x}px`;
      p.el.style.top = `${q.y}px`;
      const seen = q.x > 0 && q.x < wide && q.y > 0 && q.y < high;
      p.el.tabIndex = q.as === 'dot' || !seen ? -1 : 0; // the list under the web has every word for the keyboard
      if (!p.line) return;
      const to = put[p.to];
      p.line.classList.toggle('far', q.as === 'dot' || !seen);
      for (const [k, v] of [['x1', q.x], ['y1', q.y], ['x2', to.x], ['y2', to.y]]) p.line.setAttribute(k, v);
    });
    web.classList.toggle('zoomed', at.z > 1);
    changed({ all: at.z === 1, most: at.z >= most });
  };

  const bound = (z) => { const to = Math.max(1, Math.min(most, z)); return to < 1.03 ? 1 : to; };
  const set = (to) => {
    const z = bound(to.z);
    const { ox, oy } = offsets({ ...to, z });
    Object.assign(at, { z, x: (wide / 2 - ox) / (wide * z), y: (high / 2 - oy) / (high * z) });
    draw();
  };
  const go = (to) => {
    at.cameBack = false;
    cancelAnimationFrame(moving);
    if (SCROLL_BEHAVIOR() !== 'smooth') return set(to);
    const from = { ...at };
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 260));
      const e = 1 - (1 - t) ** 3;
      set({ z: from.z * (bound(to.z) / from.z) ** e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      if (t < 1 && web.isConnected) moving = requestAnimationFrame(step);
    };
    moving = requestAnimationFrame(step);
  };
  // Straight in on the middle, the words round it would all move out of view: then it's the nearest of them that's looked at.
  const facing = (to) => {
    const { ox, oy } = offsets(to);
    const [cx, cy] = [wide / 2, high / 2];
    const off = points.slice(1).map((p) => ({ p, dx: Math.abs(p.x * to.z + ox - cx), dy: Math.abs(p.y * to.z + oy - cy) }));
    if (to.z === 1 || off.filter((o) => o.dx < cx - 20 && o.dy < cy - 20).length > 3) return to;
    const { p } = off.reduce((a, b) => (Math.hypot(b.dx, b.dy) < Math.hypot(a.dx, a.dy) ? b : a));
    return { z: to.z, x: p.x / wide, y: p.y / high };
  };
  // What of the whole is under a spot of the view, and where to look for it to be under that spot at another zoom.
  const under = (sx, sy) => { const { ox, oy } = offsets(at); return { x: (sx - ox) / (wide * at.z), y: (sy - oy) / (high * at.z) }; };
  const keeping = (w, sx, sy, zoom) => { const z = bound(zoom); return { z, x: w.x + (wide / 2 - sx) / (wide * z), y: w.y + (high / 2 - sy) / (high * z) }; };
  const spot = (e) => { const r = web.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  // A tap on a dot, or near one, goes in just far enough to name it; elsewhere, a step in.
  web.addEventListener('click', (e) => {
    if (!points.length || e.target.closest('.wf-word:not(.dot)')) return;
    const [sx, sy] = spot(e);
    const { ox, oy } = offsets(at);
    let best = -1;
    let far = 40;
    points.forEach((p, i) => {
      const d = Math.hypot(p.x * at.z + ox - sx, p.y * at.z + oy - sy);
      if (p.el.classList.contains('dot') && d < far) { far = d; best = i; }
    });
    if (best < 0) return go(keeping(under(sx, sy), sx, sy, at.z * near()));
    const to = { z: at.z, x: points[best].x / wide, y: points[best].y / high };
    while (to.z < most && naming(to)[best].as !== 'full') to.z = Math.min(most, to.z * 1.08);
    go(to);
  });

  // Two fingers zoom, at any time. One moves the map once it's zoomed in; with all of it in view there's nowhere to move, so
  // one finger is the dialog's as ever: it scrolls, and closes or goes back by a swipe (bindDialogSwipe). Zoomed in, a swipe
  // right is still back when the map has just been come back to, or has no more to its left (2026-12-31, the user, swiping
  // back along the words: "it does not swipe - it just moves the page").
  const backStill = () => at.cameBack || offsets(at).ox >= Math.min(70, (at.z - 1) * 70) - 1;
  let g = null;
  const hold = (touches) => {
    cancelAnimationFrame(moving);
    const pts = [...touches].slice(0, 2).map(spot);
    const [a, b = a] = pts;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    g = { fingers: pts.length, start: mid, w: under(...mid), apart: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: at.z, moved: pts.length > 1 || !!g?.moved };
  };
  web.addEventListener('touchstart', (e) => {
    if (!points.length) return;
    if (e.touches.length === 1 && (at.z === 1 || (atEdge(e.touches[0]) && isInstalled()))) { g = null; return; } // the screen's edge is always back
    const back = e.touches.length === 1 && backStill();
    if (e.touches.length === 1 && !back) e.stopPropagation(); // not the dialog's swipe
    hold(e.touches);
    g.back = back;
  }, { passive: true });
  web.addEventListener('touchmove', (e) => {
    if (!g) return;
    const [a, b = a] = [...e.touches].slice(0, 2).map(spot);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const [dx, dy] = [mid[0] - g.start[0], mid[1] - g.start[1]];
    if (!g.moved && g.back && dx > Math.abs(dy) && Math.hypot(dx, dy) >= 8) { g = null; return; } // the dialog's: it goes back
    e.preventDefault();
    if (!g.moved && Math.hypot(dx, dy) < 8) return;
    e.stopPropagation();
    g.moved = true;
    at.cameBack = false;
    set(keeping(g.w, ...mid, g.fingers > 1 ? g.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / g.apart : at.z));
  }, { passive: false });
  const lift = (e) => {
    if (!g) return;
    if (g.moved) swallowClicks(300); // not a tap on what was under the finger
    if (e.touches.length && at.z > 1) hold(e.touches); // one of the two lifted: the other moves it
    else g = null;
  };
  web.addEventListener('touchend', lift);
  web.addEventListener('touchcancel', lift);
  web.addEventListener('gesturestart', (e) => { if (points.length) e.preventDefault(); }); // Safari's own zoom of the page

  // A mouse drags it; Ctrl and the wheel, or a pinch on a trackpad (which is sent as that), zooms. The wheel alone scrolls the dialog.
  let m = null;
  web.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button || at.z === 1) return;
    cancelAnimationFrame(moving);
    m = { start: spot(e), w: under(...spot(e)), moved: false };
  });
  web.addEventListener('pointermove', (e) => {
    if (!m || e.pointerType !== 'mouse') return;
    if (!e.buttons) { m = null; return; }
    const p = spot(e);
    if (!m.moved && Math.hypot(p[0] - m.start[0], p[1] - m.start[1]) < 5) return;
    if (!m.moved) web.setPointerCapture(e.pointerId);
    m.moved = true;
    at.cameBack = false;
    set(keeping(m.w, ...p, at.z));
  });
  web.addEventListener('pointerup', () => {
    if (m?.moved) swallowClicks(60);
    m = null;
  });
  web.addEventListener('dragstart', (e) => e.preventDefault());
  web.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || !points.length) return;
    e.preventDefault();
    cancelAnimationFrame(moving);
    const p = spot(e);
    set(keeping(under(...p), ...p, at.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 120)));
  }, { passive: false });

  return {
    show(list, size) {
      cancelAnimationFrame(moving);
      points = list;
      ({ wide, high } = size);
      most = 1;
      while (most < 9 && naming({ z: most, x: 0.5, y: 0.5 }).some((q) => q.as === 'dot')) most *= 1.06;
      set(at);
    },
    zoom: (by) => go(facing({ ...at, z: bound(at.z * near() ** by) })),
  };
}
