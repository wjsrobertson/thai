"""Settings' dropdown rows (2026-12-20, the user's report: "Desired retention" drawn under "90% (Recommended)"): a
row's name and its value share one line, so for every dropdown the name, a gap and the widest option must fit the
row; where they don't, the name wraps (app.js's fitSettingSelects). Chooses every option of every dropdown in
turn (so run it on a throwaway profile, as it does) and prints each row's tightest, and the ones that collide.
  python3 tools/probes/settings_selects.py [390x664] [theme] [text size]"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9536').replace('learnthai-gr', 'learnthai-ss').replace("learnthai-shots-out/gr'", "learnthai-shots-out/ss'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    js(ws, "(document.getElementById('tab-settings').getClientRects().length ? document.getElementById('tab-settings') : document.getElementById('settings-button')).click()"); time.sleep(1)
    out = json.loads(js(ws, """(() => {
      document.querySelectorAll('details.settings-cat').forEach(d => d.open = true);
      document.querySelectorAll('.settings-cat, .setting-group').forEach(e => e.hidden = false);
      const cv = document.createElement('canvas').getContext('2d'), rows = [];
      for (const sel of document.querySelectorAll('.setting-list .setting-row select')) {
        const row = sel.closest('.setting-row'), name = row.querySelector('.setting-label');
        if (!sel.getClientRects().length) { rows.push({ id: sel.id, hidden: true }); continue; }
        const cs = getComputedStyle(sel); cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const was = sel.value, opts = [];
        for (const o of sel.options) {  // each option chosen in turn, as a tap would: the name's own text against the value's left
          sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); sel.value = o.value;
          const r = document.createRange(); r.selectNodeContents(name); const rects = [...r.getClientRects()];
          const box = sel.getBoundingClientRect(), valueLeft = box.right - parseFloat(cs.paddingRight) - cv.measureText(o.textContent.trim()).width;
          opts.push({ t: o.textContent.trim(), gap: Math.round(valueLeft - Math.max(...rects.map(x => x.right))), lines: new Set(rects.map(x => Math.round(x.top))).size,
            inRow: rects.every(x => x.left >= box.left - 1) && valueLeft >= box.left - 1, h: Math.round(box.height) });
        }
        sel.value = was; sel.dispatchEvent(new Event('change', { bubbles: true }));
        rows.push({ id: sel.id, name: name.textContent.trim(), worst: opts.reduce((a, b) => a.gap < b.gap ? a : b), lines: Math.max(...opts.map(o => o.lines)), inRow: opts.every(o => o.inRow) });
      }
      return JSON.stringify(rows);
    })()"""))
    bad = 0
    for r in out:
        if r.get('hidden'): print('  hidden   ', r['id']); continue
        ok = r['worst']['gap'] >= 8 and r['inRow']; bad += not ok
        print('  ok       ' if ok else '  COLLIDES ', f"{r['id']}: \"{r['name']}\" (up to {r['lines']} line) | tightest \"{r['worst']['t']}\" leaves {r['worst']['gap']}px")
    print(tag, 'rows', len(out), 'colliding', bad, 'errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
