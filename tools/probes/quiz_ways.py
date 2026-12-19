"""The Alphabet's Quiz, the ways in and out (2026-12-19): the word's dialog and each way out of it, Learn's links and back,
the topic button on the other pages, the keys, and Tones' Read and Grammar's menu, which share its parts.
  python3 tools/probes/quiz_ways.py 390x664"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9534').replace('learnthai-gr', 'learnthai-aq2').replace("learnthai-shots-out/gr'", "learnthai-shots-out/aq'")
exec(head + r'''
    def go(s, w=.5):
        m = js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 'MISSING'; e.click(); return ''; }})()"); time.sleep(w)
        if m: print(m, s)
    nav = lambda v: (js(ws, f"(document.querySelector('.tabs [data-view={v}]') || document.querySelector('.more-item[data-view={v}]')).click()"), time.sleep(1))
    key = lambda k: (js(ws, f"document.dispatchEvent(new KeyboardEvent('keydown', {{ key: '{k}', bubbles: true }}))"), time.sleep(.4))
    st = "JSON.stringify({ view: document.querySelector('.stage').dataset.view, page: document.querySelector('[data-alpha-page][aria-checked=true]')?.dataset.alphaPage, quiz: !document.getElementById('alpha-quiz').hidden, topic: !!document.getElementById('deck-button').getClientRects().length && document.getElementById('deck-button').innerText.replace(/\\n/g,' '), modals: [...document.querySelectorAll('.modal:not([hidden])')].map(m => m.id), score: document.getElementById('aq-score').innerText, w: document.getElementById('aq-th').innerText, open: [...document.querySelectorAll('.lesson-head[aria-expanded=true]')].filter(e => e.getClientRects().length).map(e => e.innerText.replace(/\\n/g,' ')), y: Math.round(scrollY) })"
    S = lambda n: print(n, js(ws, st))
    nav('alphabet'); go('[data-alpha-page=quiz]', 1.2); go('#aq-modes button:nth-child(2)', .5); S('quiz (Just the answer: this probe is from before Step by step)')
    key('2'); S('key 2 answers')
    # the word's dialog, each way out
    for way in ('escape', 'x', 'backdrop'):
        js(ws, "document.getElementById('aq-q').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); time.sleep(2.2); go('#aq-th .tl-tap', .8); S('  word open (held 2 s first)')
        if way == 'escape': key('Escape')
        elif way == 'x': go('.modal:not([hidden]) .modal-close, .modal:not([hidden]) [aria-label=Close]', .5)
        else: js(ws, "(() => { const m = [...document.querySelectorAll('.modal:not([hidden]) .modal-backdrop')].pop(); for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) m.dispatchEvent(new MouseEvent(t, { bubbles: true })); })()"); time.sleep(.5)
        S('  after ' + way)
    key('ArrowRight'); S('→ next')
    js(ws, "window.__w = document.getElementById('aq-th').innerText"); go('[data-alpha-page=letters]', .8); S('letters'); go('[data-alpha-page=quiz]', .8); S('back: same word ' + js(ws, "String(window.__w === document.getElementById('aq-th').innerText)"))
    go('[data-alpha-page=cards]', .8); S('cards'); go('[data-alpha-page=write]', .8); S('write'); go('[data-alpha-page=learn]', .8); S('learn')
    go('#alpha-learn-sounds', .6); go('#alpha-learn-sounds + .lesson-body .lesson-practise', 1); S('learn → quiz'); go('[data-alpha-page=learn]', .8); S('back to learn')
    go('#alpha-learn-final', .6); print('final links', js(ws, "[...document.querySelectorAll('#alpha-learn-final + .lesson-body .lesson-practise')].map(b => b.innerText + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + b.offsetHeight).join(' ; ')"))
    go('#alpha-learn-final + .lesson-body .lesson-practise:nth-child(4)', 1); S('learn → unwritten')
    nav('words'); nav('alphabet'); S('away and back')
    js(ws, "location.reload()"); time.sleep(3); nav('alphabet'); S('reload, then Alphabet')
    # auto-next after a right answer
    r = js(ws, "(() => { const t = document.getElementById('aq-score').innerText; const want = /between/.test(t) ? null : null; return t })()")
    for i in range(4):
        w0 = js(ws, "document.getElementById('aq-th').innerText"); go(f'#aq-answers .learn-pill:nth-child({i + 1})', .2)
        if json.loads(js(ws, "JSON.stringify(document.getElementById('aq-score').classList.contains('tl-good'))")): time.sleep(2.5); print('right: moved on by itself', w0 != js(ws, "document.getElementById('aq-th').innerText"), js(ws, "document.getElementById('aq-score').innerText")); break
        time.sleep(2.5); print('wrong: stays', w0 == js(ws, "document.getElementById('aq-th').innerText")); go('#aq-next', .3)
    # Tones' Read and Grammar's menu still as they were
    nav('tones'); go('[data-tone-page=read]', 1.2); print('tones read', js(ws, "(() => { const e = document.getElementById('tl-score'); const c = getComputedStyle(e); return JSON.stringify({ cls: e.className, size: c.fontSize, color: c.color, h: e.offsetHeight, text: e.innerText }) })()"))
    go('#tl-answers .learn-pill', .3); print('  answered', js(ws, "(() => { const e = document.getElementById('tl-score'); const c = getComputedStyle(e); return JSON.stringify({ cls: e.className, size: c.fontSize, color: c.color, weight: c.fontWeight, text: e.innerText, tr: document.getElementById('tl-tr').offsetHeight }) })()"))
    print('alphabet ask', end=' '); nav('alphabet'); print(js(ws, "(() => { const e = document.getElementById('aq-score'); const c = getComputedStyle(e); return JSON.stringify({ cls: e.className, size: c.fontSize, color: c.color, h: e.offsetHeight }) })()"))
    nav('grammar'); go('#deck-button', .6); print('grammar menu', js(ws, "(() => { const m = document.getElementById('grammar-menu'); return JSON.stringify({ hidden: m.hidden, label: m.getAttribute('aria-label'), n: m.children.length, on: m.querySelector('[aria-checked=true] b')?.innerText }) })()"))
    go('#grammar-menu .alpha-set-item:nth-child(3)', .8); print('  picked', js(ws, "document.getElementById('deck-button').innerText.replace(/\\n/g,' ') + ' hidden=' + document.getElementById('grammar-menu').hidden"))
    go('#deck-button', .5); js(ws, "document.querySelector('.stage').click()"); time.sleep(.3); print('  tap elsewhere closes', js(ws, "document.getElementById('grammar-menu').hidden"))
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
