"""The Alphabet's Quiz, its three later drills' ways in and out (2026-12-19): the menu (8 rows, fitting), the empty
Step by step row, Sounds by ear said on asking and its answers said once answered, the word's dialog and each way out,
Word breaks' line (no dialog), the keys, a reload.
  python3 tools/probes/quiz_later_ways.py 390x664"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9538').replace('learnthai-gr', 'learnthai-aq6').replace("learnthai-shots-out/gr'", "learnthai-shots-out/aq'")
exec(head + r'''
    def go(s, w=.5):
        m = js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 'MISSING'; e.click(); return ''; }})()"); time.sleep(w)
        if m: print(m, s)
    nav = lambda v: (js(ws, f"(document.querySelector('.tabs [data-view={v}]') || document.querySelector('.more-item[data-view={v}]')).click()"), time.sleep(1))
    key = lambda k: (js(ws, f"document.dispatchEvent(new KeyboardEvent('keydown', {{ key: '{k}', bubbles: true }}))"), time.sleep(.4))
    # every sound asked for, by wrapping Audio's play
    js(ws, "window.__said = []; const p0 = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__said.push(decodeURIComponent((this.src || this.currentSrc).split('/').pop())); return p0.call(this).catch(() => {}); }")
    said = lambda: js(ws, "JSON.stringify(window.__said.splice(0))")
    st = "JSON.stringify({ page: document.querySelector('[data-alpha-page][aria-checked=true]')?.dataset.alphaPage, topic: document.getElementById('deck-button').innerText.replace(/\\n/g, ' '), modes: getComputedStyle(document.getElementById('aq-modes')).visibility, score: document.getElementById('aq-score').innerText, th: document.getElementById('aq-th').innerText, wave: !document.getElementById('aq-wave').hidden, play: getComputedStyle(document.getElementById('aq-play')).visibility, modal: [...document.querySelectorAll('.modal:not([hidden])')].map(m => m.id) })"
    S = lambda n: print(n, js(ws, st))
    nav('alphabet'); go('[data-alpha-page=quiz]', 1.2)
    go('#deck-button', .6); print('menu', js(ws, "(() => { const m = document.getElementById('grammar-menu'); const b = m.getBoundingClientRect(); const tabs = document.querySelector('.tabs').getBoundingClientRect(); return JSON.stringify({ rows: [...m.querySelectorAll('.alpha-set-item')].map(r => r.innerText.replace(/\\n/g, ' | ') + ' ' + Math.round(r.getBoundingClientRect().height) + (r.scrollWidth > r.clientWidth ? ' WIDE' : '')), bottom: Math.round(b.bottom), top: Math.round(b.top), sh: m.scrollHeight, ch: m.clientHeight, max: getComputedStyle(m).maxHeight, tabsTop: Math.round(tabs.top), scrolls: m.scrollHeight > m.clientHeight }) })()"))
    js(ws, "document.querySelector('#grammar-menu .alpha-set-item:nth-child(8)').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); go('#grammar-menu .alpha-set-item:nth-child(8)', 1.5); S('ear'); print('  said on asking', said())
    key('p'); time.sleep(.6); print('  P', said()); go('#aq-wave .listen-btn', .6); print('  wave tap', said())
    key('1'); js(ws, "document.getElementById('aq-q').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); time.sleep(.5); S('  answered (held)'); said()
    go('#aq-answers .learn-pill:nth-child(1)', .6); print('  pill 1 again', said()); go('#aq-answers .learn-pill:nth-child(2)', .6); print('  pill 2', said()); S('  still answered')
    js(ws, "document.getElementById('aq-q').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); time.sleep(.3)
    for way in ('escape', 'x', 'backdrop'):
        go('#aq-th .tl-tap', .8); S('  word open')
        if way == 'escape': key('Escape')
        elif way == 'x': go('.modal:not([hidden]) .modal-close, .modal:not([hidden]) [aria-label=Close]', .5)
        else: js(ws, "(() => { const m = [...document.querySelectorAll('.modal:not([hidden]) .modal-backdrop')].pop(); for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) m.dispatchEvent(new MouseEvent(t, { bubbles: true })); })()"); time.sleep(.5)
        S('  after ' + way)
    said(); key('ArrowRight'); time.sleep(.6); S('→ next'); print('  said', said())
    # comparing by the keys after a right answer holds the next word (no press in the card)
    for i in range(8):
        w0 = js(ws, "document.getElementById('aq-wave').dataset.for"); key('1')
        if json.loads(js(ws, "JSON.stringify(document.getElementById('aq-score').classList.contains('tl-good'))")):
            key('2'); time.sleep(3.2); print('right, then 2 to compare: stays', js(ws, "JSON.stringify(document.getElementById('aq-score').classList.contains('tl-good'))")); key('ArrowRight'); break
        key('ArrowRight')
    go('[data-alpha-page=letters]', .8); said(); go('[data-alpha-page=quiz]', 1); S('letters and back'); print('  said on coming back', said())
    go('#deck-button', .4); go('#grammar-menu .alpha-set-item:nth-child(7)', 1); S('breaks'); print('  said', said())
    key('2'); time.sleep(.4); S('  answered'); print('  tap targets in word', js(ws, "document.querySelectorAll('#aq-th .tl-tap, #aq-th [role=button]').length")); go('#aq-play', .6); print('  play says', said())
    go('#aq-next', .5)
    go('#deck-button', .4); go('#grammar-menu .alpha-set-item:nth-child(6)', 1); S('say'); key('3'); time.sleep(.4); S('  answered')
    js(ws, "document.getElementById('aq-q').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); go('#aq-th .tl-tap', .8); S('  word open'); key('Escape'); S('  closed')
    js(ws, "location.reload()"); time.sleep(3); nav('alphabet'); S('reload')
    go('#deck-button', .4); go('#grammar-menu .alpha-set-item:nth-child(1)', 1); S('vowels: the switch back')
    nav('progress'); time.sleep(.5)
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
