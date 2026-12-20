"""The page switch's bar on a phone (2026-12-20): the tab bar's 36 x 3 in the accent, on the switch's bottom line under
the page you're on. Every section, every page of its switch: one bar, under the lit button's middle, its foot on the
line's foot, nothing clipping it; E-ink has none. A screenshot a section (…-shots-out/sb).
  python3 tools/probes/switch_bar.py [390x664] [theme] [textSize]"""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9539').replace('learnthai-gr', 'learnthai-sb').replace("learnthai-shots-out/gr'", "learnthai-shots-out/sb'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    M = """(() => { const sw = [...document.querySelectorAll('.page-switch')].find(x => x.getClientRects().length); if (!sw) return 'null';
      const r = sw.getBoundingClientRect(), out = [];
      for (const b of sw.querySelectorAll('.seg-btn')) { if (!b.getClientRects().length) continue; const a = getComputedStyle(b, '::after'), q = b.getBoundingClientRect();
        if (a.content === 'none') continue;
        out.push({ name: b.innerText.trim(), on: b.getAttribute('aria-checked'), w: a.width, h: a.height, bg: a.backgroundColor, ink: getComputedStyle(b).color,
          mid: Math.round((q.left + q.right) / 2), foot: q.bottom + 1, lineFoot: r.bottom }); }
      let clip = ''; for (let e = sw; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if (o !== 'visible') clip += e.className + ':' + o + ' '; }
      return JSON.stringify({ bars: out, n: [...sw.querySelectorAll('.seg-btn')].filter(b => b.getClientRects().length).length, clip }); })()"""
    views = json.loads(js(ws, "JSON.stringify([...new Set([...document.querySelectorAll('.tabs [data-view], .more-item[data-view]')].map(e => e.dataset.view))])"))
    bad = 0
    for v in views:
        js(ws, f"(document.querySelector('.tabs [data-view={v}]') || document.querySelector('.more-item[data-view={v}]')).click()"); time.sleep(.8)
        n = json.loads(js(ws, M))
        if not n: print(v, '| no switch'); continue
        for i in range(n['n']):
            js(ws, f"[...[...document.querySelectorAll('.page-switch')].find(x => x.getClientRects().length).querySelectorAll('.seg-btn')].filter(b => b.getClientRects().length)[{i}].click()"); time.sleep(.6)
            m = json.loads(js(ws, M)); bars = m['bars']
            if theme == 'eink': ok = not bars
            else: ok = len(bars) == 1 and bars[0]['on'] == 'true' and bars[0]['w'] == '36px' and bars[0]['h'] == '3px' and bars[0]['bg'] == bars[0]['ink'] and abs(bars[0]['foot'] - bars[0]['lineFoot']) < .6 and not m['clip']
            bad += not ok
            print(v, i, '|', 'ok' if ok else 'BAD', '|', bars, m['clip'])
        shot(ws, f'{O}/{tag}-{v}.png')
    print('bad', bad, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
