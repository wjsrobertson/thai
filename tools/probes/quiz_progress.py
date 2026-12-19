"""Progress's Alphabet panel, its Quiz part (2026-12-19): the drills' tiles after some answers, their sizes, nothing
cut, a tile opening its drill, Open opening the Quiz.
  python3 tools/probes/quiz_progress.py 390x664 [theme] [text size]"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9539').replace('learnthai-gr', 'learnthai-aq7').replace("learnthai-shots-out/gr'", "learnthai-shots-out/aq'")
exec(head + r'''
    def go(s, w=.5):
        m = js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 'MISSING'; e.click(); return ''; }})()"); time.sleep(w)
        if m: print(m, s)
    nav = lambda v: (js(ws, f"(document.querySelector('.tabs [data-view={v}]') || document.querySelector('.more-item[data-view={v}]')).click()"), time.sleep(1))
    key = lambda k: (js(ws, f"document.dispatchEvent(new KeyboardEvent('keydown', {{ key: '{k}', bubbles: true }}))"), time.sleep(.25))
    def panel():
        return js(ws, """(() => { const h = [...document.querySelectorAll('.pg-sub b')].find(b => b.textContent === 'Quiz'); if (!h) return 'NO QUIZ PART';
          const row = h.closest('.pg-head'), g = document.querySelector('.pg-quizzes'); const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(',') };
          return JSON.stringify({ head: row.innerText.replace(/\\n/g, ' | '), headBox: r(row), open: r(row.querySelector('.pg-open')), gapAbove: Math.round(row.getBoundingClientRect().top - row.previousElementSibling.getBoundingClientRect().bottom),
            tiles: [...g.children].map(t => t.innerText.replace(/\\n/g, ' | ') + ' [' + r(t) + ']' + (t.scrollWidth > t.clientWidth || [...t.children].some(c => c.scrollWidth > t.clientWidth) ? ' CUT' : '')), wide: document.documentElement.scrollWidth - innerWidth }) })()""")
    def toPanel():
        nav('home'); time.sleep(1)
        js(ws, "(() => { const b = document.querySelector('[aria-controls=pg-fold-alphabet]'); if (b && !document.querySelector('.pg-quizzes')?.getClientRects().length) b.click(); })()"); time.sleep(.8)
    toPanel(); print('before any answers', panel())
    nav('alphabet'); go('[data-alpha-page=quiz]', 1); go('#aq-modes button:nth-child(2)', .5)
    for n in (1, 3, 4, 5, 6, 8):
        go('#deck-button', .4); go(f'#grammar-menu .alpha-set-item:nth-child({n})', .8)
        for i in range(14): key(str(1 + i % 2)); key('ArrowRight')
    toPanel(); print('dbg', js(ws, "JSON.stringify({ fold: !!document.getElementById('pg-fold-alphabet'), view: document.querySelector('.stage').dataset.view, subs: [...document.querySelectorAll('.pg-sub b')].map(b => b.textContent), aq: Object.keys(localStorage).map(k => [k, (localStorage[k].match(/\"aq\":\{.{0,80}/) || [''])[0]]).filter(x => x[1]) })")); print('after', panel())
    js(ws, "document.querySelector('.pg-quizzes').scrollIntoView({ block: 'center' })"); time.sleep(.4); shot(ws, f"{O}/aq7-{'-'.join(sys.argv[1:])}.png")
    go('.pg-quizzes button:nth-child(8)', 1.2); print('tile 8 →', js(ws, "JSON.stringify({ view: document.querySelector('.stage').dataset.view, page: document.querySelector('[data-alpha-page][aria-checked=true]')?.dataset.alphaPage, topic: document.getElementById('deck-button').innerText.trim(), y: scrollY })"))
    toPanel(); go('.pg-head-sub .pg-open[aria-label*=Quiz]', 1.2); print('Open →', js(ws, "JSON.stringify({ view: document.querySelector('.stage').dataset.view, page: document.querySelector('[data-alpha-page][aria-checked=true]')?.dataset.alphaPage, topic: document.getElementById('deck-button').innerText.trim() })"))
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
