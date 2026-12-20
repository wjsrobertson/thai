"""Alphabet → Quiz → Double ร, and Learn's section on it (2026-12-20, the user's request): the drill's words by kind,
a question answered step by step and without, the pair underlined, the Learn section's chips and its button to the
drill. Needs tools/debug_serve.py (:8770). Run: python3 tools/probes/quiz_rr.py [390x664] [dark] [0]."""
import os
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', '9553').replace('learnthai-gr', 'learnthai-rr').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(2.5); O = os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/rr'); os.makedirs(O, exist_ok=True); bad = 0
    ev = lambda e: js(ws, "(async () => { try { const r = await __eval(" + json.dumps(e) + "); return typeof r === 'string' ? r : JSON.stringify(r) } catch (x) { return 'ERR ' + x.message } })()")
    pool = json.loads(ev("JSON.stringify(Object.fromEntries(Object.entries(alphaQuizPools().rr).map(([k, l]) => [k, l.map((q) => q.card.thai + ' ' + q.card.translit + (q.finalLetter ? ' +' + q.finalLetter : '') + (q.quiet ? ' quiet' : ''))])))"))
    for k, l in pool.items(): print(k, len(l), ' · '.join(l))
    ok = all(len(pool.get(k, [])) >= 3 for k in ['a', 'an', 'apart']); bad += not ok
    S = """JSON.stringify({ score: document.querySelector('#aq-score').innerText, th: document.querySelector('#aq-th').innerText, marked: [...document.querySelectorAll('#aq-th .tl-end-mark')].map((x) => x.textContent).join(''),
      opts: [...document.querySelectorAll('#aq-answers .learn-pill')].map((b) => b.innerText + (b.classList.contains('correct') ? '✓' : b.classList.contains('wrong') ? '✗' : '')), why: document.querySelector('#aq-why').innerText,
      modes: getComputedStyle(document.querySelector('#aq-modes')).visibility, deck: document.querySelector('#deck-button').innerText.replace(/\\s+/g, ' ').trim(), over: document.documentElement.scrollWidth > innerWidth,
      next: Math.round(document.querySelector('#aq-next').getBoundingClientRect().bottom), tabs: Math.round(document.querySelector('.tabs').getBoundingClientRect().top) })"""
    click = lambda label: js(ws, f"[...document.querySelectorAll('#aq-answers .learn-pill')].find((b) => b.innerText.trim() === {json.dumps(label)}).click()")
    for steps in [True, False]:
        ev(f"(setPreferences({{ alphaQuiz: 'rr', alphaQuizSteps: {str(steps).lower()} }}), state.alphaQuiz = null, goAlphaPage('quiz'), 1)"); time.sleep(.8)
        for key in ['a', 'an', 'apart']:
            ev(f"(state.alphaQuiz.comebacks = [{{ q: alphaQuizPools().rr.{key}[0], in: 0 }}], nextAlphaQuestion(), 1)"); time.sleep(.5)
            m = json.loads(js(ws, S)); first = m
            if steps and key != 'apart':
                click('Yes' if key == 'a' else 'No'); time.sleep(1.1); m = json.loads(js(ws, S))
            click({'a': 'a', 'an': 'an', 'apart': 'Two ร'}[key]); time.sleep(.4); d = json.loads(js(ws, S))
            ok = first['marked'].startswith('รร') and m['opts'] == ['a', 'an', 'Two ร'] and d['score'].startswith('✓') and d['why'] and not d['over'] and first['deck'].startswith('Double ร') \
                and (first['opts'] == ['Yes', 'No']) == (steps and key != 'apart') and (W >= 700 or d['next'] <= d['tabs'])  # a phone's tab bar is at the foot
            bad += not ok; print('ok ' if ok else 'BAD', 'steps' if steps else 'plain', key, first['score'], '|', first['opts'], '|', d['score'], '|', d['why'], '|', d['next'], d['tabs'])
            if steps and key == 'an': shot(ws, O + f'/{tag}-answered.png')
        ev("(state.alphaQuiz.comebacks = [{ q: alphaQuizPools().rr.a[0], in: 0 }], nextAlphaQuestion(), 1)"); time.sleep(.5)
        if steps: click('Yes'); time.sleep(1.1)
        if not steps: shot(ws, O + f'/{tag}-asked.png')
        click('an'); time.sleep(.4); d = json.loads(js(ws, S)); ok = d['score'].startswith('✗'); bad += not ok; print('ok ' if ok else 'BAD', 'a miss', d['score'], d['opts'])
    js(ws, "document.querySelector('#deck-button').click()"); time.sleep(.6)
    print('menu', js(ws, "JSON.stringify([...document.querySelectorAll('.alpha-set-item')].map((b) => b.innerText.replace(/\\n/g, ': ')).filter((t) => /Double/.test(t)))"))
    js(ws, "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))"); time.sleep(.4)
    ev("(goAlphaPage('learn'), 1)"); time.sleep(.6); js(ws, "document.querySelector('#alpha-learn-rr').click()"); time.sleep(.5)
    m = json.loads(js(ws, """(() => { const b = document.querySelector('#alpha-learn-rr').closest('.lesson-part') || document.querySelector('#alpha-learn-rr').parentElement; const vis = (x) => x.getClientRects().length;
      return JSON.stringify({ head: document.querySelector('#alpha-learn-rr').innerText.replace(/\\s+/g, ' '), chips: [...b.querySelectorAll('.lesson-word')].filter(vis).length, btns: [...b.querySelectorAll('.lesson-practise')].filter(vis).map((x) => x.innerText), over: document.documentElement.scrollWidth > innerWidth }); })()"""))
    ok = m['chips'] == 11 and len(m['btns']) == 2 and not m['over']; bad += not ok; print('ok ' if ok else 'BAD', 'learn', m); shot(ws, O + f'/{tag}-learn.png')
    js(ws, "window.__plays.length = 0; [...document.querySelectorAll('.lesson-word')].find((x) => x.getClientRects().length && x.innerText.includes('กรรไกร')).click()"); time.sleep(1.5)
    js(ws, "[...document.querySelectorAll('.lesson-practise')].find((x) => x.getClientRects().length && /Quiz: double/.test(x.innerText)).click()"); time.sleep(.8)
    d = json.loads(js(ws, S)); ok = d['deck'].startswith('Double ร') and d['marked'].startswith('รร') and int(js(ws, 'window.__plays.length')) >= 1; bad += not ok; print('ok ' if ok else 'BAD', 'learn to quiz', d['deck'], d['score'], '| chip plays', js(ws, 'window.__plays.length'))
    print('bad', bad, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
