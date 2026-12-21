"""The Learn pages (2026-12-20). Every section of each is opened in turn, for errors and anything wider than the
screen; then Classifiers' Learn's switch and its buttons out to a set, and Words' and Phrases' Learn's switch. It began
as the probe of a topic's button to where it's taught, which went on 2026-12-21 with the lessons' buttons to topics
(the user's calls). Needs tools/debug_serve.py on :8770.
  python3 tools/probes/topic_learn.py [390x664] [theme] [textSize]"""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9543').replace('learnthai-gr', 'learnthai-tl').replace("learnthai-shots-out/gr'", "learnthai-shots-out/tl'").replace('localhost:8765', 'localhost:8770')
exec(head + r'''
    os.makedirs(O, exist_ok=True); time.sleep(2.5)
    ev = lambda e: js(ws, "(async () => { try { const r = await __eval(" + json.dumps(e) + "); return typeof r === 'string' ? r : JSON.stringify(r) } catch (x) { return 'ERR ' + x.message } })()")
    bad = 0
    # Every section of the Learn pages landed on: opened, nothing thrown, nothing wider than the screen.
    for go in ["goTonePage('learn')", "goAlphaPage('learn')", "(setPreferences({ timePage: 'learn', timeKind: 'date' }), goTo('time'))", "goClfPage('learn')", "goStudyLearn('words')", "goStudyLearn('phrases')"]:
        ev(f"({go}, 1)"); time.sleep(.8)
        n = int(js(ws, "[...document.querySelectorAll('.lesson-head')].filter((x) => x.offsetParent).length"))
        for i in range(n):
            js(ws, f"[...document.querySelectorAll('.lesson-head')].filter((x) => x.offsetParent)[{i}].click()"); time.sleep(.35)
            m = json.loads(js(ws, f"""(() => {{ const h = [...document.querySelectorAll('.lesson-head')].filter((x) => x.offsetParent)[{i}], body = h.nextElementSibling;
              const wide = [...body.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length;
              return JSON.stringify({{ t: h.innerText.replace(/\\s+/g, ' '), chips: body.querySelectorAll('.lesson-word').length, buttons: body.querySelectorAll('.lesson-practise').length, wide, over: document.documentElement.scrollWidth > innerWidth }}); }})()"""))
            if m['wide'] or m['over']: bad += 1
            print(go[:22], '|', m)
    # Classifiers' Learn: its switch (the set button gone on Learn only), and a section's buttons out to a set.
    vis = "(q) => !!document.querySelector(q)?.getClientRects().length"
    for page in ['learn', 'list', 'quiz', 'flashcards', 'learn']:
        js(ws, f"document.querySelector('.clf-switch [data-clf-page={page}]').click()"); time.sleep(.9)
        m = json.loads(js(ws, f"""(() => {{ const vis = {vis}; return JSON.stringify({{ on: [...document.querySelectorAll('.clf-switch .seg-btn[aria-checked="true"]')].map((b) => b.dataset.clfPage),
          n: [...document.querySelectorAll('.clf-switch .seg-btn')].filter((b) => b.getClientRects().length).length, topic: vis('#deck-button'), learn: vis('#clf-learn'), list: vis('#clf-explore'), quiz: vis('#clf-quiz'), y: Math.round(scrollY), over: document.documentElement.scrollWidth > innerWidth }}); }})()"""))
        ok = m['on'] == [page] and m['n'] == 4 and m['topic'] == (page != 'learn') and m['learn'] == (page == 'learn') and m['list'] == (page == 'list') and m['quiz'] == (page == 'quiz') and not m['over']
        bad += not ok; print('ok ' if ok else 'BAD', 'clf', page, m)
    for sec, label in [('container', 'Quiz: Food & drink'), ('respect', 'List: Royal & religious'), ('count', 'Grammar: Whose and which one')]:
        ev("(goClfPage('learn'), 1)"); time.sleep(.6)
        js(ws, f"document.querySelector('#clf-learn-{sec}').click()"); time.sleep(.4)
        js(ws, f"[...document.querySelectorAll('#clf-learn .lesson-practise')].find((b) => b.offsetParent && b.innerText.startsWith('{label}')).click()"); time.sleep(1)
        m = json.loads(js(ws, """JSON.stringify({ view: document.querySelector('main.stage').dataset.view, on: [...document.querySelectorAll('.page-switch .seg-btn[aria-checked="true"]')].filter((x) => x.getClientRects().length).map((x) => x.innerText.trim()),
          deck: document.querySelector('#deck-button-label')?.innerText || [...document.querySelectorAll('.topic-row button')].find((b) => b.getClientRects().length)?.innerText.trim(), open: [...document.querySelectorAll('.lesson-head[aria-expanded="true"]')].find((x) => x.offsetParent)?.id || '' })"""))
        print('out', sec, '|', label, '|', m)
    # A chip says its phrase: something plays.
    ev("(goClfPage('learn'), 1)"); time.sleep(.6); js(ws, "document.querySelector('#clf-learn-everyday').click()"); time.sleep(.4)
    js(ws, "window.__plays.length = 0; [...document.querySelectorAll('#clf-learn .lesson-word')].find((b) => b.offsetParent).click()"); time.sleep(2.5)
    print('plays after a chip', js(ws, 'window.__plays.length'))
    # Words' and Phrases' Learn: the switch's three pages (the topic button gone on Learn only), the tab lit, a
    # section with no button out to a topic (there was one till 2026-12-21).
    for kind, sec, topic in [('words', 'same', 'Homophones & Homographs'), ('phrases', 'vague', 'Staying Vague: Nosy Questions')]:
        ev(f"(goTo('{kind}'), 1)"); time.sleep(.6)
        for page in ['learn', 'wordlist', 'flashcards', 'learn']:
            js(ws, f"document.querySelector('.study-switch [data-study-page={page}]').click()"); time.sleep(.9)
            m = json.loads(js(ws, f"""(() => {{ const vis = {vis}; return JSON.stringify({{ on: [...document.querySelectorAll('.study-switch .seg-btn[aria-checked="true"]')].map((b) => b.dataset.studyPage),
              n: [...document.querySelectorAll('.study-switch .seg-btn')].filter((b) => b.getClientRects().length).length, topic: vis('#deck-button'), learn: vis('#study-learn'), list: vis('#wordlist-section'), card: vis('.card-wrap'),
              tab: document.querySelector('.tabs [aria-selected="true"]')?.dataset.view, heads: [...document.querySelectorAll('#study-learn .lesson-head')].length, y: Math.round(scrollY), over: document.documentElement.scrollWidth > innerWidth }}); }})()"""))
            ok = m['on'] == [page] and m['n'] == 3 and m['topic'] == (page != 'learn') and m['learn'] == (page == 'learn') and m['list'] == (page == 'wordlist') and m['card'] == (page == 'flashcards') and m['tab'] == kind and not m['over'] and m['heads'] == (7 if kind == 'words' else 5)
            bad += not ok; print('ok ' if ok else 'BAD', kind, page, m)
        js(ws, f"document.querySelector('#study-learn-{sec}').click()"); time.sleep(.4)
        # No button out to a topic (2026-12-21, the user: "remove those buttons"): an open section has none.
        n = js(ws, "[...document.querySelectorAll('#study-learn .lesson-practise')].filter((b) => b.offsetParent).length")
        ok = str(n) == '0'
        bad += not ok; print('ok ' if ok else 'BAD', kind, 'no buttons out', n)
    print('bad', bad, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
