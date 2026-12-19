"""The Alphabet's Quiz: Step by step | Just the answer keeps the word (2026-12-19). python3 tools/probes/quiz_switch.py 390x664"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9536').replace('learnthai-gr', 'learnthai-aq4').replace("learnthai-shots-out/gr'", "learnthai-shots-out/aq'")
exec(head + r'''
    def go(s, w=.4):
        m = js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 'MISSING'; e.click(); return ''; }})()"); time.sleep(w)
        if m: print(m, s)
    st = "JSON.stringify({ mode: document.querySelector('#aq-modes [aria-checked=true]').innerText, w: document.getElementById('aq-th').innerText, line: document.getElementById('aq-score').innerText, under: document.getElementById('aq-why').innerText, pills: [...document.getElementById('aq-answers').children].map(b => b.innerText.replace(/\\n/g, ' ') + (b.classList.contains('correct') ? '✓' : '')).join(' / '), next: !document.getElementById('aq-next').disabled })"
    S = lambda n: print(n, js(ws, st))
    js(ws, "(document.querySelector('.tabs [data-view=alphabet]') || document.querySelector('.more-item[data-view=alphabet]')).click()"); time.sleep(1)
    go('[data-alpha-page=quiz]', 1.2); go('#deck-button', .4); go('#grammar-menu .alpha-set-item:nth-child(4)', .8); S('final, stepping')
    go('#aq-modes .seg-btn:nth-child(2)'); S('→ just the answer')
    go('#aq-modes .seg-btn:nth-child(1)'); S('→ step by step')
    go('#aq-answers .learn-pill:nth-child(1)', .2); S('a step answered'); go('#aq-modes .seg-btn:nth-child(2)'); S('→ just, mid-step'); time.sleep(2.2); S('2 s later (no stray timer)')
    go('#aq-modes .seg-btn:nth-child(1)'); go('#aq-answers .learn-pill:nth-child(1)', 2.2); S('second step'); go('#aq-modes .seg-btn:nth-child(2)'); S('→ just, at the last step')
    js(ws, "document.getElementById('aq-q').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); go('#aq-answers .learn-pill:nth-child(1)', .2); js(ws, "document.getElementById('aq-q').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); S('answered'); go('#aq-modes .seg-btn:nth-child(1)'); S('→ step, answered: left as it is'); go('#aq-next'); S('next: stepping')
    js(ws, "location.reload()"); time.sleep(3); js(ws, "(document.querySelector('.tabs [data-view=alphabet]') || document.querySelector('.more-item[data-view=alphabet]')).click()"); time.sleep(1.2); S('after reload')
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
