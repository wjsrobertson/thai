"""A list row swiped (app/row-swipe.js, 2026-12-28), with touch: words in a list of yours (Remove and Undo, Move… with
none moved to yet, then the last list and Other list, long swipes, a tap elsewhere, a scroll), a topic's Add and Remove, the
Dictionary, letters, classifiers and stories; Vocabulary's suggestions (the list by name, Other list, Don't suggest) and its page's rows. Screenshots of the blocks. Needs the server on :8765.
  python3 tools/probes/row_swipe.py [390x664] [theme] [textSize] [own|rest|vocab]     (the parts can run at once: a port and profile each)"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
PART = sys.argv[4] if len(sys.argv) > 4 else 'own'
ID = PART + ''.join(sys.argv[1:4])
head = src.replace('9421', str(9561 + sum(map(ord, ID)) % 400)).replace('learnthai-gr', 'learnthai-rs-' + ID).replace("learnthai-shots-out/gr'", "learnthai-shots-out/rs'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    bad = []
    def ok(name, got, want):
        good = got == want; print('ok  ' if good else 'FAIL', name, '' if good else f'got {got!r} want {want!r}')
        if not good: bad.append(name)
    def ev(x): return json.loads(js(ws, f'JSON.stringify({x})') or 'null')
    def mod(x): js(ws, "(async () => { const [L, S, N, A, C, T] = await Promise.all(['lists', 'scopes', 'nav', 'alphabet', 'classifiers', 'story-lists'].map(m => import('./app/' + m + '.js'))); " + x + " })()"); time.sleep(.9)
    def touch(t, pts): ws.call('Input.dispatchTouchEvent', type=t, touchPoints=[{'x': x, 'y': y} for x, y in pts])
    def rect(sel): return ev(f"(() => {{ const r = document.querySelector({json.dumps(sel)}).getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }})()")
    def swipe(sel, dx, dy=0, shotas=None, lift=True):
        js(ws, f"(() => {{ const r = document.querySelector({json.dumps(sel)}).getBoundingClientRect(); if (r.top < 130 || r.bottom > innerHeight - 90) {{ scrollBy(0, r.top - 250) }} }})()"); time.sleep(.25)
        l, t, w, h = rect(sel); y = t + h / 2; x = max(30, l + 30) if dx > 0 else min(W - 30, l + w - 30)
        touch('touchStart', [(x, y)])
        for i in range(1, 13): touch('touchMove', [(x + dx * i / 12, y + dy * i / 12)]); time.sleep(.012)
        time.sleep(.2)
        if shotas: shot(ws, f'{O}/rs-{tag}-{shotas}.png')
        if lift: touch('touchEnd', []); time.sleep(.55)
    def tap(sel):
        l, t, w, h = rect(sel); touch('touchStart', [(l + w / 2, t + h / 2)]); touch('touchEnd', []); time.sleep(.6)
    LAB = "[...document.querySelectorAll('.swipe-act')].map(b => b.innerText.trim())"
    TOAST = "document.querySelector('#toast .toast-msg')?.textContent"
    st = lambda: ev("(() => { const s = JSON.parse(localStorage['learnthai:v1']); return Object.fromEntries(['lists', 'alphaLists', 'clfLists', 'storyLists'].flatMap(k => (s[k] || []).map(l => [l.name, l.words || l.letters || l.clfs || l.stories]))) })()")
    mod("const { state } = await import('./app/state.js'); window.__k = state.decks.find(d => !d.passage && !d.phrases && d.category !== 'Thai Script' && d.cards.every(c => c.thai.length < 6)); const K = (await import('./app/data.js')).cardKey; window.__keys = __k.cards.map(K).filter(k => L.keyKind(k) === 'words').slice(0, 8); const f = L.createList('Food'); L.changeList(f.id, l => l.words.push(...__keys.slice(0, 5))); window.__food = f.id; L.setTarget(f.id); N.setView('wordlist', { section: 'words' }); S.selectDeck('list:' + f.id)")
    K = ev('__keys'); row = lambda k: f'#wordtable-body tr[data-key="{k}"]'
    ok('five rows', ev("document.querySelectorAll('#wordtable-body tr[data-key]').length"), 5)
    if PART == 'own':
      k = K[2]
      swipe(row(k), 90, shotas='move-first'); ok('no list moved to: Move…', ev(LAB), ['Move…'])
      ok('no sideways scroll', ev('document.documentElement.scrollWidth - innerWidth'), 0)
      tap('.swipe-act'); ok('chooser', ev("[!document.getElementById('move-modal').hidden, document.getElementById('move-title').textContent.startsWith('Move ')]"), [True, True])
      js(ws, "document.querySelector('#move-modal [data-close]').click()"); time.sleep(.4); ok('closed: nothing changed', st(), {'Food': K[:5]})
      mod("window.__travel = L.createList('Travel plans for next year', { target: false }).id; L.createList('Verbs', { target: false })")
      swipe(row(k), 90); tap('.swipe-act'); js(ws, "[...document.querySelectorAll('.move-row')].find(b => b.textContent.includes('Travel')).click()"); time.sleep(.5)
      ok('chosen: moved', [st()['Food'], st()['Travel plans for next year']], [K[:2] + K[3:5], [k]]); print('    ', ev(TOAST))
      ok('its row faded', ev(f"document.querySelector('{row(k)}').classList.contains('row-removed')"), True)
      k = K[0]
      swipe(row(k), 190, shotas='move-two'); ok('two blocks', ev(LAB), ['Travel plans for next year', 'Other list']); shot(ws, f'{O}/rs-{tag}-move-rest.png')
      l, t, w, h = rect(row(k)); bl = rect('.swipe-act'); ok('full height', abs(bl[3] - h) <= 1.5, True)
      tap(row(K[1]) + ' .col-thai'); ok('a tap elsewhere only closes it', ev("[document.querySelectorAll('.swipe-act').length, document.getElementById('word-modal').hidden]"), [0, True])
      swipe(row(k), 190); swipe(row(K[1]), 190); ok('one open at a time', ev("document.querySelectorAll('.swipe-acts').length"), 1)
      swipe(row(K[1]), -150); ok('swiped back closes', ev("document.querySelectorAll('.swipe-acts').length"), 0)
      js(ws, "document.body.style.minHeight = '3000px'"); swipe(row(k), 190); js(ws, 'scrollBy(0, 40)'); time.sleep(.5); ok('a scroll closes', ev("document.querySelectorAll('.swipe-acts').length"), 0)
      swipe(row(k), 190); tap('.swipe-act.other'); ok('Other list opens the chooser', ev("!document.getElementById('move-modal').hidden"), True); js(ws, "document.querySelector('#move-modal [data-close]').click()"); time.sleep(.4)
      swipe(row(k), 290, shotas='move-far'); ok('long: straight to the last', st()['Travel plans for next year'], [K[2], k])
      ok('with Change', ev("document.querySelector('#toast .toast-action').textContent"), 'Change')
      was = st()['Food']; k = K[3]
      swipe(row(k), -100, shotas='remove'); ok('Remove', ev(LAB), ['Remove']); tap('.swipe-act'); ok('out', k in st()['Food'], False)
      js(ws, "document.querySelector('#toast .toast-action').click()"); time.sleep(.4); ok('Undo: where it was', st()['Food'], was)
      swipe(row(k), -280, shotas='remove-far'); ok('long: out', k in st()['Food'], False)
      swipe(row(k), -120); ok('faded, left: nothing', ev(LAB), [])
      swipe(row(k), 280); ok('faded, right: back in', k in st()['Food'], True)
      swipe(row(k), 25, 120); ok('up or down: nothing', ev(LAB), [])
      tap(row(k) + ' .col-thai'); ok('a tap still opens the word', ev("!document.getElementById('word-modal').hidden"), True); js(ws, "document.getElementById('word-modal-close').click()"); time.sleep(.4)
    elif PART == 'vocab':
      ch = lambda k: ev(f"JSON.parse(localStorage['learnthai:v1']).{k} || {{}}")
      words = lambda n: st().get(n, [])
      first = lambda sel: ev(f"document.querySelector({json.dumps(sel)})?.dataset.key || document.querySelector({json.dumps(sel)})?.dataset.id || null")
      undo = lambda: (js(ws, "document.querySelector('#toast .toast-action').click()"), time.sleep(.5))
      mod("const { state } = await import('./app/state.js'); const { loadStore, saveStore } = await import('./app/store.js'); const s = loadStore(); s.known = {}; s.knownAt = {}; for (const d of state.decks) for (const c of d.cards) if (!d.phrases && !c.thai.includes('เสือดาว')) { s.known[c.thai] = 1; s.knownAt[c.thai] = Date.now() } const cp = await (await fetch('data/compounds.json')).json(); for (const k of Object.keys(cp).slice(0, 60)) { const c = state.cardIndex.get(k)?.card; if (c) delete s.known[c.thai] } s.settings.vocabPhraseOrder = 'shortest'; saveStore(s); N.setView('vocab')")
      time.sleep(1)
      def leave(id): js(ws, f"document.getElementById('{id}').click()"); time.sleep(.5)
      for panel, body, item, choices, name, tagn, done in [('vocab-phrase-panel', '#vocab-phrase-rows', 'tr[data-key]', 'phraseChoices', 'My phrases', 'phrase', 'vocab-phrase'), ('vocab-compound-panel', '#vocab-phrase-rows', 'tr[data-key]', 'wordChoices', 'Food', 'compound', 'vocab-phrase'), ('vocab-story-panel', '#vocab-story-rows', '.vs-entry', 'storyChoices', 'My stories', 'story', 'vocab-story')]:
        leave(panel); sel = f'{body} {item}'; k = first(sel); before = words(name)
        ok(f'{tagn}: a row', bool(k), True)
        swipe(sel, 190, shotas=tagn + '-add'); ok(f'{tagn}: the list, Other list', ev(LAB), [name, 'Other list']); shot(ws, f'{O}/rs-{tag}-{tagn}-add-rest.png')
        l, t, w, h = rect(sel); b = rect('.swipe-act'); ok(f'{tagn}: full height', abs(b[3] - h) <= 2.5, True)
        ok(f'{tagn}: no sideways scroll', ev('document.documentElement.scrollWidth - innerWidth'), 0)
        tap('.swipe-act'); print('    ', ev(TOAST)); ok(f'{tagn}: in the list', [words(name), ch(choices).get(k), first(sel) != k], [before + [k], 1, True])
        undo(); ok(f'{tagn}: Undo', [words(name), ch(choices).get(k), first(sel)], [before, None, k])
        swipe(sel, 190); tap('.swipe-act.other'); ok(f'{tagn}: the chooser', ev("!document.getElementById('move-modal').hidden"), True); js(ws, "document.querySelector('#move-modal [data-close]').click()"); time.sleep(.4)
        ok(f'{tagn}: closed, nothing changed', [words(name), ch(choices).get(k), first(sel)], [before, None, k])
        two = 'Other ' + tagn; mk = {'phrase': "L.createList(N0, { target: false, kind: 'phrases' })", 'compound': 'L.createList(N0, { target: false })', 'story': 'T.STORY_LISTS.create(N0, { target: false })'}[tagn]
        mod(f'const N0 = {json.dumps(two)}; {mk}')
        swipe(sel, 190); tap('.swipe-act.other'); js(ws, f"[...document.querySelectorAll('.move-row')].find(b => b.textContent.includes({json.dumps(two)})).click()"); time.sleep(.5); print('    ', ev(TOAST))
        ok(f'{tagn}: in the other list', [words(two), words(name), ch(choices).get(k), first(sel) != k], [[k], before, 1, True])
        swipe(sel, 190); ok(f'{tagn}: which is the first now', ev(LAB), [two, 'Other list']); js(ws, 'scrollBy(0, 40)'); time.sleep(.5); js(ws, "document.querySelector('#toast .toast-msg') || 0")
        undo(); swipe(sel, 190); ok(f'{tagn}: Undo, and adds go where they did', [words(two), ch(choices).get(k), first(sel), ev(LAB)], [[], None, k, [name, 'Other list']]); swipe(sel, -150)
        swipe(sel, -100, shotas=tagn + '-no'); ok(f'{tagn}: No', ev(LAB), ["Don't suggest"]); tap('.swipe-act'); print('    ', ev(TOAST)); ok(f'{tagn}: gone, not added', [words(name), ch(choices).get(k), first(sel) != k], [before, 0, True])
        undo(); ok(f'{tagn}: Undo of No', [ch(choices).get(k), first(sel)], [None, k])
        swipe(sel, -290); ok(f'{tagn}: long left', ch(choices).get(k), 0)
        k2 = first(sel); swipe(sel, 290); ok(f'{tagn}: long right', [k2 in words(name), ch(choices).get(k2)], [True, 1])
        ok(f'{tagn}: nothing left over', ev("document.querySelectorAll('.swipe-acts, .swipe-row, .swipe-clip').length"), 0)
        leave(done + '-done-toggle'); attr = 'id' if tagn == 'story' else 'key'; one = f'{body} [data-{attr}="{k}"]'; two = f'{body} [data-{attr}="{k2}"]'
        swipe(one, -100); ok(f'{tagn}: sorted No, left: nothing', ev(LAB), [])
        swipe(two, -100, shotas=tagn + '-sorted'); ok(f'{tagn}: in the list: Remove', ev(LAB), ['Remove']); tap('.swipe-act'); ok(f'{tagn}: out', [k2 in words(name), ch(choices).get(k2)], [False, 0])
        undo(); ok(f'{tagn}: back', [k2 in words(name), ch(choices).get(k2)], [True, 1])
        swipe(one, 290); ok(f'{tagn}: No, added after all', [k in words(name), ch(choices).get(k)], [True, 1])
        leave(done + '-done-toggle'); swipe(sel, 20, 110); ok(f'{tagn}: up or down', ev(LAB), [])
        leave('vocab-stories-done' if tagn == 'story' else 'vocab-phrases-done')
      P = "JSON.parse(localStorage['learnthai:v1']).prefs"
      mod("const p = await import('./app/store.js'); const ds = (await import('./app/state.js')).state.decks.filter(d => !d.passage && !d.phrases && d.category === __k.category).slice(0, 3).map(d => d.id); p.setPreferences({ vocabRecent: ds, vocabOpen: [__k.category], vocabPasses: { [ds[1]]: { mode: 'all', since: Date.now() + 1000, total: 9 } } }); (await import('./app/vocab.js')).renderVocab()")
      ds = ev(P + '.vocabRecent'); pas = ev(P + '.vocabPasses'); r = lambda i: f'.vocab-row[data-id="{ds[i]}"]'
      swipe(r(1), 120); ok('page: right, nothing', ev(LAB), [])
      swipe(r(1), -100, shotas='source'); ok('page: Remove', ev(LAB), ['Remove']); tap('.swipe-act'); print('    ', ev(TOAST))
      ok('page: off, no question', [ev(P + '.vocabRecent'), ev(P + '.vocabPasses'), ev(f"!document.querySelector('{r(1)}')")], [[ds[0], ds[2]], {}, True])
      undo(); ok('page: Undo, pass and all', [ev(P + '.vocabRecent'), ev(P + '.vocabPasses')], [ds, pas])
      swipe(r(2), -290); ok('page: long left', ev(P + '.vocabRecent'), ds[:2])
      swipe('#vocab-sources > .vocab-row', -290); ok('page: Most used stays', ev("!!document.querySelector('#vocab-sources > .vocab-row')"), True)
      tap(r(0) + ' .vocab-row-main'); ok('page: a tap opens it', ev("!document.getElementById('word-modal').hidden"), True)
      js(ws, "[...document.querySelectorAll('#word-modal button')].find(b => b.textContent.includes('Remove from')).click()"); time.sleep(.5); ok('its button still asks', ev("[...document.querySelectorAll('.modal:not([hidden])')].some(m => m.textContent.includes('Your answers are kept'))"), True)
    else:
      mod("S.selectDeck(__k.id)")
      k = K[6]; swipe(row(k), 100, shotas='add'); ok('topic: Add', ev(LAB), ['Add']); tap('.swipe-act'); ok('added', k in st()['Food'], True); print('    ', ev(TOAST))
      swipe(row(k), 280); ok('in it: right is nothing', k in st()['Food'], True); swipe(row(k), -280); ok('in it, left: out', k in st()['Food'], False)
      mod("N.setView('dictionary')"); js(ws, "document.querySelector('.dict-letter:not(:disabled)').click()"); time.sleep(.7)
      n = len(st()['Food']); swipe('#dict-table-body tr[data-key]', 280); print('    ', ev(TOAST)); ok('Dictionary: added', sum(map(len, st().values())) > n, True)
      mod("N.setView('alphabet'); A.setAlphaSet('consonants'); A.setAlphaLayout('list')")
      AR = '#alpha-rows tr[data-key]'; swipe(AR, 280); ok('letter added', len(st().get('My letters', [])), 1); swipe(AR, -280); ok('letter out', len(st()['My letters']), 0); swipe(AR, 280)
      mod("A.setAlphaSet('list:' + JSON.parse(localStorage['learnthai:v1']).alphaLists[0].id)"); swipe(AR, 100, shotas='letters'); ok('letters: Move…', ev(LAB), ['Move…']); js(ws, 'scrollBy(0,1)'); tap('.topbar') ; swipe(AR, -280); ok('own letters: out', len(st()['My letters']), 0)
      mod("N.setView('classifiers')"); CR = '#clf-list tr[data-thai]'
      swipe(CR, 280, shotas='clf'); ok('classifier added', len(st().get('My classifiers', [])), 1); swipe(CR, -280); ok('classifier out', len(st()['My classifiers']), 0)
      mod("const s = T.createStoryList('Good ones'); T.changeStoryList(s.id, l => l.stories.push('read-cat-mat')); T.createStoryList('Others', { target: false }); N.setView('reading', { section: 'stories' }); S.selectDeck('stories:' + s.id)")
      SR = '.reading-entry'; swipe(SR, 120, shotas='story-move'); ok('story: Move…', ev(LAB), ['Move…']); tap('.topbar')
      swipe(SR, -110, shotas='story'); ok('story: Remove', ev(LAB), ['Remove']); b, h = rect('.swipe-act'), rect('.reading-item'); ok('story: full height', abs(b[3] - h[3]) <= 1.5 and abs(b[1] - h[1]) <= 1.5, True); tap('.swipe-act'); ok('story out', st()['Good ones'], [])
      js(ws, "document.querySelector('#toast .toast-action').click()"); time.sleep(.4); ok('story Undo', st()['Good ones'], ['read-cat-mat'])
    ok('no script errors', ev('__errs'), [])
    print(len(bad), 'failed', bad)
finally: proc.terminate()
''')
