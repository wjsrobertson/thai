"""The picker between the pinned row and the tab bar on a phone, as the word dialog is (2026-12-24, the user's call): each
way it's opened, where it sits, and every way out, with real touches on the bars. On a wider screen, a centred dialog still.
Needs tools/debug_serve.py on :8770. Run: python3 tools/probes/picker_between_bars.py [390x664] [dark] [0]."""
import os, sys, zlib
PORT_OWN = 9700 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 90
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', str(PORT_OWN)).replace('learnthai-gr', f'learnthai-pb{PORT_OWN}').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(1); bad = 0; PHONE = W <= 600
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail); return cond
    def key(k): js(ws, f"(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', {{ key: {json.dumps(k)}, bubbles: true, cancelable: true }}))"); time.sleep(.1)
    def tap(sel, wait=.12): js(ws, f"document.querySelector({json.dumps(sel)}).click()"); time.sleep(wait)
    def snap(name): shot(ws, os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/pb-' + name + '-' + tag + '.png'))
    def touch(sel, wait=.3):
        at = js(ws, f"(() => {{ const b = [...document.querySelectorAll({json.dumps(sel)})].find((e) => e.offsetParent || getComputedStyle(e).position === 'fixed'); if (!b) return null; const r = b.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const e = document.elementFromPoint(x, y); return [x, y, b.contains(e), e?.closest('.modal')?.id ?? null]; }})()")
        if not at or not at[2]: return at
        ws.call('Input.dispatchTouchEvent', type='touchStart', touchPoints=[{'x': at[0], 'y': at[1]}]); time.sleep(.06)
        ws.call('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[]); time.sleep(wait)
        return True
    def shut(): return ev("!state.pickerOpen && els.deckPicker.hidden") and js(ws, "!document.documentElement.classList.contains('modal-open')")
    def where(): return js(ws, """(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), Math.round(b.left), Math.round(b.right)]; };
      const row = [...document.querySelectorAll('.section-bar, .dict-top, .time-top, .vocab-top')].map((e) => e.getBoundingClientRect()).filter((b) => b.height);
      const tree = document.getElementById('deck-picker-tree');
      return { panel: r(document.querySelector('#deck-picker .modal-panel')), row: Math.round(Math.max(0, ...row.map((b) => b.bottom))), tabs: r(document.querySelector('.tabs'))[0],
        title: document.getElementById('deck-picker-title').textContent, tree: r(tree)[1], rows: tree.querySelectorAll('button').length, wide: tree.scrollWidth - tree.clientWidth,
        bg: getComputedStyle(document.querySelector('#deck-picker .modal-panel')).backgroundColor, page: getComputedStyle(document.body).backgroundColor }; })()""")
    def reset(): ev("(() => { if (state.pickerOpen) closeDeckPicker(); if (state.moreOpen) closeMore(); hideWordPop(); })()"); time.sleep(.1)
    ev("Promise.resolve(createList('Probe words')).then(() => 1)"); ev("createList('Probe phrases', { kind: 'phrases' }) && 1"); ev("createStoryList('Probe stories') && 1")
    W1 = "getStoryLists()[0].id"
    opens = {
      'Words': "goTo('words'); openDeckPicker()",
      'Phrases': "goTo('phrases'); openDeckPicker()",
      'Stories': "goTo('stories'); openDeckPicker()",
      'Letters': "goTo('alphabet'); openDeckPicker({ letters: true })",
      'Classifiers': "goTo('classifiers'); openClfPicker()",
      'Typing': "goTo('typing'); openDeckPicker({ typing: true })",
      'Vocabulary': "goTo('vocab'); openDeckPicker({ vocab: true })",
      'Add words': "goTo('words'); openAddWords(listsOfKind('words')[0].id)",
      'Add phrases': "goTo('phrases'); openAddWords(listsOfKind('phrases')[0].id)",
      'Add stories': "goTo('stories'); openDeckPicker({ addTo: " + W1 + ", stories: true })",
    }
    def start(how): reset(); ev("(() => { " + opens[how] + " })()"); time.sleep(.25)
    for how in opens:
        start(how); p = where()
        if PHONE:
            ok(f'{how}: from the row to the tab bar', abs(p['panel'][0] - p['row']) <= 1 and abs(p['panel'][1] - p['tabs']) <= 1 and p['panel'][2:] == [0, W] and (p['row'] > 0 or how == 'Vocabulary'), p)
            ok(f"{how}: the page's colour, its list inside, nothing sideways", p['bg'] == p['page'] and p['tree'] <= p['tabs'] + 1 and p['rows'] > 0 and p['wide'] <= 0, p)
        else: ok(f'{how}: a centred dialog', p['panel'][0] > 20 and p['panel'][1] < H - 20 and p['panel'][3] - p['panel'][2] == 640, p)
        if how in ('Words', 'Vocabulary', 'Add words'): snap(how.replace(' ', '-').lower())
        tap('#deck-picker .modal-close'); ok(f'{how}: ✕', shut())
        start(how); key('Escape'); ok(f'{how}: Escape', shut())
        if PHONE:
            start(how); hit = touch('.tabs [data-view=vocab]' if how != 'Vocabulary' else '.tabs button'); v = ev("state.view")
            ok(f'{how}: a tab tapped: there, no picker', hit is True and shut() and (v == 'vocab') == (how != 'Vocabulary'), [hit, v])
        else: start(how); tap('#deck-picker .modal-backdrop'); ok(f'{how}: the backdrop', shut())
    if PHONE:
        start('Words'); hit = touch('.section-bar [data-study-page=flashcards]'); ok('Cards in the pinned row: Cards, no picker', hit is True and shut() and ev("state.view") == 'flashcards', [hit, ev("state.view")])
        start('Words'); hit = touch('.tabs button:last-of-type'); ok('More: its list, no picker', hit is True and ev("!state.pickerOpen && !!state.moreOpen"), hit)
        # The page scrolled: the row is still over it, and the page is where it was once closed.
        reset(); ev("setView('wordlist', { section: 'words' })"); ev("selectDeck(state.decks.find((d) => !d.phrases && !d.passage && d.category !== 'Thai Script' && d.cards.length > 20).id)"); time.sleep(.4)
        js(ws, "window.scrollTo(0, 400)"); time.sleep(.3); y = js(ws, "window.scrollY"); ev("openDeckPicker()"); time.sleep(.4); p = where()
        ok('scrolled: under the row still', y > 100 and p['row'] > 0 and abs(p['panel'][0] - p['row']) <= 1, [y, p]); key('Escape'); ok('the page where it was', abs(js(ws, "window.scrollY") - y) <= 1, [y, js(ws, "window.scrollY")])
        # A field's keyboard up (html.kb): down to the foot, as the word dialog.
        start('Words'); js(ws, "document.documentElement.classList.add('kb')"); p = where(); ok('the keyboard up: to the foot', p['panel'][1] == H, p); js(ws, "document.documentElement.classList.remove('kb')")
    # What it's for: a topic picked, a search, a new list over it.
    start('Words'); js(ws, "(() => { const i = document.getElementById('deck-picker-search'); i.value = 'food'; i.dispatchEvent(new Event('input', { bubbles: true })); })()"); time.sleep(.5)
    n = where(); before = ev("state.currentDeckId"); tap('#deck-picker-tree .deck-row'); ok('a topic found and picked', n['rows'] > 0 and shut() and ev("state.view") != 'vocab', [n, before])
    start('Words'); tap('[data-picker-tab=mine]'); tap('#deck-picker-tree .new-list'); on = js(ws, "document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.modal')?.id"); key('Escape')
    ok('New list over it, Escape back to it', on == 'confirm-modal' and ev("state.pickerOpen"), on)
    errs = js(ws, "__errs"); ok('no script errors', not errs, errs); print('BAD' if bad else 'all ok', bad, tag)
finally: proc.terminate()
''')
