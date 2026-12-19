"""The Alphabet's Quiz, Step by step (2026-12-19): each drill at a size, theme and text size: where things are before and after an answer,
overflow, errors, screenshots, and N questions' words, answers and reasons printed to read through.
  python3 tools/probes/quiz_steps.py 390x664 [theme] [textSize] [N]"""
import os, sys
N = int(sys.argv[4]) if len(sys.argv) > 4 else 6
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9535').replace('learnthai-gr', 'learnthai-aq3').replace("learnthai-shots-out/gr'", "learnthai-shots-out/aq'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    def go(s, w=.5):
        m = js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 'MISSING'; e.click(); return ''; }})()"); time.sleep(w)
        if m: print(m, s)
    js(ws, "(document.querySelector('.tabs [data-view=alphabet]') || document.querySelector('.more-item[data-view=alphabet]')).click()"); time.sleep(1)
    go('[data-alpha-page=quiz]', 1.5)
    M = """(() => { const r = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(',') }; const d = document.documentElement; const tabs = document.querySelector('.tabs').getBoundingClientRect();
      const ans = document.getElementById('aq-answers'); const th = document.querySelector('#aq-th > span');
      return JSON.stringify({ page: document.querySelector('[data-alpha-page][aria-checked=true]')?.dataset.alphaPage, topic: document.getElementById('deck-button').innerText.replace(/\\n/g, ' '), score: document.getElementById('aq-score').innerText,
        card: r(document.getElementById('aq-q')), th: th && r(th), font: th && getComputedStyle(document.getElementById('aq-th')).fontSize, ans: r(ans), foot: Math.round(tabs.top - ans.getBoundingClientRect().bottom), next: r(document.getElementById('aq-next')), sw: r(document.querySelector('.alpha-switch')),
        over: d.scrollHeight - d.clientHeight, wide: d.scrollWidth - innerWidth, cut: [...document.querySelectorAll('#alpha-quiz *')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'visible').map(e => e.id || e.className).slice(0, 4),
        pills: [...ans.children].map(b => b.innerText.replace(/\\n/g, ' ') + (b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1 ? ' CUT' : '')) }); })()"""
    Q = """(() => JSON.stringify({ w: document.getElementById('aq-th').innerText, mark: [...document.querySelectorAll('#aq-th .tl-end-mark')].map(e => e.innerText).join('+'), ask: document.getElementById('aq-score').innerText.split(' · ')[0], opts: [...document.getElementById('aq-answers').children].map(b => b.innerText.replace(/\\n/g, ' ')) }))()"""
    A = """(() => JSON.stringify({ line: document.getElementById('aq-score').innerText.split(' · ')[0], right: [...document.getElementById('aq-answers').children].find(b => b.classList.contains('correct'))?.innerText.replace(/\\n/g, ' '), tr: document.getElementById('aq-tr').innerText, en: document.getElementById('aq-en').innerText, why: document.getElementById('aq-why').innerText, whyCut: document.getElementById('aq-why').scrollHeight > document.getElementById('aq-why').clientHeight + 1 }))()"""
    print('modes', js(ws, "JSON.stringify([...document.querySelectorAll('#aq-modes .seg-btn')].map(b => b.innerText + ' ' + b.getAttribute('aria-checked') + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + b.offsetHeight + '@' + Math.round(b.getBoundingClientRect().top)))")); print('first', js(ws, M)); shot(ws, f'{O}/aq-{tag}-0.png')
    go('#deck-button', .6); print('menu', js(ws, "(() => { const m = document.getElementById('grammar-menu'); const b = m.getBoundingClientRect(); return JSON.stringify({ hidden: m.hidden, label: m.getAttribute('aria-label'), box: [b.left, b.top, b.width, b.height].map(Math.round), rows: [...m.children].map(x => x.innerText.replace(/\\n/g, ' | ') + (x.getAttribute('aria-checked') === 'true' ? ' ✓' : '')) }) })()")); shot(ws, f'{O}/aq-{tag}-menu.png')
    js(ws, "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))"); time.sleep(.3); print('escape closes', js(ws, "document.getElementById('grammar-menu').hidden"))
    for n in range(5):
        go('#deck-button', .4); go(f'#grammar-menu .alpha-set-item:nth-child({n + 1})', .9)
        before = json.loads(js(ws, M)); shot(ws, f'{O}/aq-{tag}-{n}-ask.png')
        print(n, before['topic'], {k: before[k] for k in ('card', 'th', 'font', 'ans', 'foot', 'over', 'wide', 'cut', 'pills')})
        for i in range(N):
            trail = []
            for k in range(4):
                q = json.loads(js(ws, Q)); go(f'#aq-answers .learn-pill:nth-child({1 + (i + k) % len(q["opts"])})', .2); m = json.loads(js(ws, M)); a = json.loads(js(ws, A))
                moved = '' if (before['card'], before['ans']) == (m['card'], m['ans']) and not m['over'] and not m['wide'] else f" MOVED {m['card']} {m['ans']} over {m['over']}"
                cutp = (' PILLCUT' if any('CUT' in p for p in m['pills']) else '') + (' LINECUT' if json.loads(js(ws, "JSON.stringify(document.getElementById('aq-score').scrollWidth > document.getElementById('aq-score').clientWidth)")) else '')
                trail.append(f"{q['ask']} [{' / '.join(q['opts'])}] -> {a['line']} | under: {a['why']}{' WHYCUT' if a['whyCut'] else ''}{moved}{cutp}")
                if i == 0: shot(ws, f'{O}/aq3-{tag}-{n}-{k}.png')
                if json.loads(js(ws, "JSON.stringify(!document.getElementById('aq-next').disabled)")): break
                time.sleep(2.0)
            print('   ', q['w'], f"[{q['mark']}]" if q['mark'] else '', a['tr']); [print('       ', t) for t in trail]
            go('#aq-next', .2)
    print('store', js(ws, "JSON.stringify(Object.values(JSON.parse(localStorage['learnthai:v1']).daily).map(d => d.aq))")[:600])
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
