"""A topic's button to where it's taught (2026-12-20; decks.json `learn`, app.js learnPlace). Every listed topic that
has one: its page shows the button and no intro or tiles; a tap lands on the right page with the named section open,
its heading under the bar. Then every Learn page's sections are opened in turn, for errors. Needs tools/debug_serve.py
on :8770. A screenshot of the first topic and of each place landed on (…-shots-out/tl).
  python3 tools/probes/topic_learn.py [390x664] [theme] [textSize]"""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9543').replace('learnthai-gr', 'learnthai-tl').replace("learnthai-shots-out/gr'", "learnthai-shots-out/tl'").replace('localhost:8765', 'localhost:8770')
exec(head + r'''
    os.makedirs(O, exist_ok=True); time.sleep(2.5)
    ev = lambda e: js(ws, "(async () => { try { const r = await __eval(" + json.dumps(e) + "); return typeof r === 'string' ? r : JSON.stringify(r) } catch (x) { return 'ERR ' + x.message } })()")
    topics = json.loads(ev("JSON.stringify(state.decks.filter((d) => d.learn).map((d) => [d.id, d.learn, d.phrases ? 'phrases' : 'words', !!d.about, !!d.board]))"))
    bad = 0; seen = set()
    for id, to, kind, about, board in topics:
        ev(f"(setView('wordlist', {{ section: '{kind}' }}), selectDeck('{id}'), window.scrollTo(0, 0), 1)"); time.sleep(.5)
        a = json.loads(js(ws, """(() => { const b = document.querySelector('#wordlist-learn button'), r = b && b.getBoundingClientRect();
          const vis = (q) => !!document.querySelector(q)?.getClientRects().length;
          return JSON.stringify({ label: b?.innerText, w: r && Math.round(r.width), h: r && Math.round(r.height), top: r && Math.round(r.top), about: vis('#wordlist-about'), board: vis('#wordlist-letters'),
            over: document.documentElement.scrollWidth > innerWidth, table: Math.round(document.querySelector('#wordtable').getBoundingClientRect().top) }); })()"""))
        if not seen: shot(ws, f'{O}/{tag}-topic.png')
        js(ws, "document.querySelector('#wordlist-learn button').click()"); time.sleep(.9)
        place, _, sec = to.partition(':')
        b = json.loads(js(ws, """(() => { const h = [...document.querySelectorAll('.lesson-head[aria-expanded="true"]')].find((x) => x.offsetParent), r = h?.getBoundingClientRect();
          const bar = [...document.querySelectorAll('.page-switch')].find((x) => x.getClientRects().length)?.getBoundingClientRect();
          return JSON.stringify({ view: document.querySelector('main.stage').dataset.view, open: h?.id || '', title: h?.innerText.replace(/\\s+/g, ' '), top: r && Math.round(r.top), bar: bar && Math.round(bar.bottom),
            on: [...document.querySelectorAll('.page-switch .seg-btn[aria-checked="true"]')].filter((x) => x.getClientRects().length).map((x) => x.innerText.trim() || x.getAttribute('aria-label')) }); })()"""))
        want = {'tones': 'tones', 'tones-read': 'tones', 'alphabet': 'alphabet', 'time': 'time', 'date': 'time', 'classifiers': 'classifiers', 'words': 'learn', 'phrases': 'learn'}.get(place, 'grammar')
        ok = a['label'] and not a['about'] and not a['board'] and not a['over'] and a['h'] >= 44 and b['view'] == want
        if sec: ok = ok and b['open'].endswith('-' + sec) and b['top'] is not None and 0 <= b['top'] < H * .45
        bad += not ok
        print('ok ' if ok else 'BAD', id, '|', to, '|', a, '|', b)
        if to not in seen: shot(ws, f'{O}/{tag}-{to.replace(":", "_")}.png'); seen.add(to)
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
    # section's button out to its topic's list, and back to Learn with the section still open.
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
        js(ws, "[...document.querySelectorAll('#study-learn .lesson-practise')].find((b) => b.offsetParent).click()"); time.sleep(.9)
        m = json.loads(js(ws, """JSON.stringify({ view: document.querySelector('main.stage').dataset.view, deck: document.querySelector('#deck-button')?.innerText.replace(/\\s+/g, ' ').trim(), y: Math.round(scrollY) })"""))
        js(ws, "document.querySelector('.study-switch [data-study-page=learn]').click()"); time.sleep(.8)
        back = js(ws, """[...document.querySelectorAll('.lesson-head[aria-expanded="true"]')].find((x) => x.offsetParent)?.id || ''""")
        ok = m['view'] == 'wordlist' and topic in m['deck'] and back == f'study-learn-{sec}'
        bad += not ok; print('ok ' if ok else 'BAD', kind, 'out and back', m, back)
    print('bad', bad, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
