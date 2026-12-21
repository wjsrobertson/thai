"""Typing's Keys page (2026-12-20): both layers, the shifted under the base, each under its title, no switch. Nothing
past the page's sides; a key tapped on either layer puts its detail under that layer, scrolled into view over the
phone's tab bar; Practise is there. No choice button on Keys (2026-12-21); it's back on Type.
A screenshot of each (…-shots-out/tk).
  python3 tools/probes/typing_keys.py [390x664] [theme] [textSize]"""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9541').replace('learnthai-gr', 'learnthai-tk').replace("learnthai-shots-out/gr'", "learnthai-shots-out/tk'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    js(ws, "(document.querySelector('.tabs [data-view=typing]') || document.querySelector('.more-item[data-view=typing]')).click()"); time.sleep(.8)
    js(ws, "[...[...document.querySelectorAll('.page-switch')].find(x => x.getClientRects().length).querySelectorAll('.seg-btn')].find(b => /Keys/.test(b.innerText)).click()"); time.sleep(.6)
    M = """(() => { const p = document.querySelector('.ty-keys-page'), W = document.documentElement.clientWidth;
      const boxes = [...p.querySelectorAll('.ty-layer-box')].map(b => { const r = b.getBoundingClientRect(), k = b.querySelector('.ty-keys').getBoundingClientRect();
        const keys = [...b.querySelectorAll('.ty-keys button')].map(x => x.getBoundingClientRect());
        return { title: b.querySelector('.ty-layer-title').innerText, top: Math.round(r.top + scrollY), foot: Math.round(r.bottom + scrollY), keys: keys.length,
          past: keys.filter(q => q.left < 0 || q.right > W + .5).length, kw: Math.round(Math.min(...keys.map(q => q.width))), kh: Math.round(keys[0].height),
          detail: !!b.querySelector('.ty-key-detail'), chosen: b.querySelectorAll('.ty-chosen').length }; });
      const d = p.querySelector('.ty-key-detail'), dr = d && d.getBoundingClientRect();
      return JSON.stringify({ boxes, topic: document.querySelector('#deck-button').getClientRects().length + p.querySelectorAll('.ty-in, .ty-in-key').length + (p.querySelectorAll('.pg-keys > span').length !== 4), seg: p.querySelectorAll('.segmented').length, wide: document.documentElement.scrollWidth > W, pageH: document.documentElement.scrollHeight,
        detail: d && { top: Math.round(dr.top), foot: Math.round(dr.bottom), go: !!d.querySelector('.ty-go') }, vh: Math.min(innerHeight, ...[...document.querySelectorAll('.tabs')].filter(x => x.getClientRects().length && getComputedStyle(x).position === 'fixed' && x.getBoundingClientRect().top > innerHeight / 2).map(x => x.getBoundingClientRect().top)), errs: __errs }); })()"""
    m = json.loads(js(ws, M)); print(m); shot(ws, f'{O}/{tag}-keys.png')
    bad = not (len(m['boxes']) == 2 and [b['title'] for b in m['boxes']] == ['Base layer', 'Shifted layer'] and m['boxes'][0]['foot'] <= m['boxes'][1]['top']
               and not m['seg'] and not m['topic'] and not m['wide'] and not any(b['past'] for b in m['boxes']) and not m['errs'])
    for i in (0, 1):
        js(ws, f"document.querySelectorAll('.ty-layer-box')[{i}].querySelectorAll('.ty-keys button')[15].click()"); time.sleep(.4)
        m = json.loads(js(ws, M)); print(i, m['boxes'], m['detail']); shot(ws, f'{O}/{tag}-key{i}.png')
        ok = m['boxes'][i]['detail'] and not m['boxes'][1 - i]['detail'] and m['boxes'][i]['chosen'] == 1 and not m['boxes'][1 - i]['chosen'] and m['detail']['go'] and not m['wide'] and not m['errs'] and m['detail']['foot'] <= m['vh']
        bad += not ok; print('key on layer', i, '|', 'ok' if ok else 'BAD', '| detail in view' if m['detail']['foot'] <= m['vh'] else '| detail below the fold')
    # Back on Type, the choice's button is there again (2026-12-21: Keys has none).
    js(ws, "[...[...document.querySelectorAll('.page-switch')].find(x => x.getClientRects().length).querySelectorAll('.seg-btn')].find(b => /Type/.test(b.innerText)).click()"); time.sleep(.6)
    back = js(ws, "document.querySelector('#deck-button').getClientRects().length"); print('Type: the choice button', 'shown' if back else 'MISSING'); bad += not back
    print('BAD' if bad else 'all ok')
finally:
    proc.terminate()
''')
