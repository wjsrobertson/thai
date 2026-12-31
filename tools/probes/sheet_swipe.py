"""The picker, Settings and the list chooser closed by a swipe down (bindSheetSwipe), and the tab you're on tapped to go to
the page's top (bindTapToTop), 2026-12-28, with touch: short and long, from a scrolled list (it scrolls), its head, up,
across; where each lands; and the taps that close something, which leave the page where it was. Needs the server on :8765.
  python3 tools/probes/sheet_swipe.py [390x664] [theme] [textSize] [sheets|top]     (the two parts can run at once)"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
PART = sys.argv[4] if len(sys.argv) > 4 else 'sheets'
ID = PART + ''.join(sys.argv[1:4])
head = src.replace('9421', str(9561 + sum(map(ord, ID)) % 400)).replace('learnthai-gr', 'learnthai-ss-' + ID).replace("learnthai-shots-out/gr'", "learnthai-shots-out/ss'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    bad = []
    def ok(name, got, want=True):
        good = got == want; print('ok  ' if good else 'FAIL', name, '' if good else f'got {got!r} want {want!r}')
        if not good: bad.append(name)
    def ev(x): return json.loads(js(ws, f'JSON.stringify({x})') or 'null')
    def mod(x): js(ws, "(async () => { const [L, S, N, W] = await Promise.all(['lists', 'scopes', 'nav', 'word-dialog'].map(m => import('./app/' + m + '.js'))); const { state, els } = await import('./app/state.js'); " + x + " })()"); time.sleep(.8)
    def touch(t, pts): ws.call('Input.dispatchTouchEvent', type=t, touchPoints=[{'x': x, 'y': y} for x, y in pts])
    def at(sel): return ev(f"(() => {{ const r = document.querySelector({json.dumps(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }})()")
    def drag(p, dx, dy, name=None):
        x, y = p; touch('touchStart', [(x, y)])
        for i in range(1, 13): touch('touchMove', [(x + dx * i / 12, y + dy * i / 12)]); time.sleep(.012)
        time.sleep(.15)
        if name: shot(ws, f'{O}/ss-{tag}-{name}.png')
        touch('touchEnd', []); time.sleep(.5)
    def tap(sel, wait=.7):
        p = at(sel); touch('touchStart', [p]); time.sleep(.04); touch('touchEnd', []); time.sleep(wait)
    shut = lambda id: ev(f"document.getElementById('{id}').hidden")
    y = lambda: ev('Math.round(scrollY)')
    MID = (W / 2, H * .45)
    mod("N.setView('wordlist', { section: 'words' }); S.selectDeck(state.decks.find(d => !d.passage && !d.phrases && d.category !== 'Thai Script' && d.cards.length > 15).id)")
    js(ws, "document.documentElement.style.scrollBehavior = 'auto'")
    if PART == 'sheets':
        def opened(): js(ws, "document.getElementById('deck-button').click()"); time.sleep(.5); return not shut('deck-picker')
        js(ws, 'scrollTo(0, 300)'); time.sleep(.3)
        ok('picker opens', opened()); js(ws, "document.getElementById('deck-picker-tree').scrollTop = 0")
        drag(MID, 0, 50); ok('short: stays, in place', [shut('deck-picker'), ev("document.querySelector('#deck-picker .modal-panel').style.transform")], [False, ''])
        drag(MID, 0, 170, 'picker'); ok('long: closed, the page where it was', [shut('deck-picker'), y()], [True, 300]); ok('page unlocked', ev("document.documentElement.classList.contains('modal-open')"), False)
        ok('opens again', opened()); js(ws, "document.querySelectorAll('#deck-picker-tree details').forEach(d => d.open = true); document.getElementById('deck-picker-tree').scrollTop = 200"); time.sleep(.3)
        top = ev("document.getElementById('deck-picker-tree').scrollTop")
        if top > 0: drag(MID, 0, 150); ok('scrolled: the list scrolls, it stays', shut('deck-picker'), False)
        else: print('     (the picker has nothing to scroll)')
        js(ws, "document.getElementById('deck-picker-tree').scrollTop = 0"); drag(MID, 150, 20); ok('right: closed', shut('deck-picker')); ok('opens once more', opened())
        drag(at('#deck-picker-title'), 0, 170); ok('from its title: closed', shut('deck-picker'))
        mod("(await import('./app/settings.js')).openSettings()"); ok('Settings open', shut('settings-modal'), False)
        js(ws, "document.getElementById('settings-section').scrollTop = 150"); can = ev("document.getElementById('settings-section').scrollTop") > 0
        if can: drag(MID, 0, 100); ok('Settings scrolled: stays', shut('settings-modal'), False)
        else: print('     (Settings all fits: nothing to scroll)')
        js(ws, "document.getElementById('settings-section').scrollTop = 0"); time.sleep(.2); drag(MID, 0, 170, 'settings'); ok('Settings closed', [shut('settings-modal'), ev("document.documentElement.classList.contains('settings-open')")], [True, False])
        mod("(await import('./app/settings.js')).openSettings()"); js(ws, "document.querySelector('#settings-section .settings-cat > summary').click()"); time.sleep(.4); ok('a section', ev("document.getElementById('settings-modal').classList.contains('in-cat')"))
        drag(MID, 170, 0); ok('right: still its list', [shut('settings-modal'), ev("document.getElementById('settings-modal').classList.contains('in-cat')")], [False, False])
        js(ws, "document.querySelector('#settings-section .settings-cat > summary').click()"); time.sleep(.4); drag(MID, 0, 170); ok('down in a section: all of Settings', shut('settings-modal'))
        mod("(await import('./app/settings.js')).openSettings()"); ok('opens on its list', ev("document.getElementById('settings-modal').classList.contains('in-cat')"), False); drag(MID, 0, 170)
        mod("L.createList('One'); L.createList('Two'); W.showWordPop(null, state.listCards[0]); L.openMoveWords([state.listCards[0].key], 'x', null)")
        drag(at('#move-title'), 0, 150, 'move'); ok('chooser closed, the word still open under it', [shut('move-modal'), shut('word-modal')], [True, False]); ok('still locked', ev("document.documentElement.classList.contains('modal-open')"))
        drag(at('#word-modal-en'), 0, 170); ok('the word dialog as before', shut('word-modal'))
    else:
        TAB = '.tabs [data-view=words]'; TOP = '.study-switch [data-study-page=wordlist]'
        far = ev('document.documentElement.scrollHeight - innerHeight'); print('     page scrolls', far)
        for name, sel in (('tab', TAB), ('pinned row', TOP)):
            js(ws, 'scrollTo(0, 600)'); time.sleep(.3); ok('down the page', y(), min(600, far)); tap(sel, 1.2); ok(f'{name}: to the top', [y(), ev("document.getElementById('wordlist-section').hidden")], [0, False])
        js(ws, 'scrollTo(0, 600)'); time.sleep(.3); down = y()
        mod("W.showWordPop(null, state.listCards[3])"); tap(TAB, 1); ok('closes a word: page left where it was', [shut('word-modal'), y()], [True, down]); tap(TAB, 1.2); ok('then to the top', y(), 0)
        js(ws, 'scrollTo(0, 600)'); time.sleep(.3); js(ws, "document.getElementById('deck-button').click()"); time.sleep(.5); ok('picker open', shut('deck-picker'), False); tap(TAB, 1); ok('closes the picker: left where it was', [shut('deck-picker'), y()], [True, down])
        tap('.tab-more'); ok('More open', ev("document.documentElement.classList.contains('more-open')")); tap(TAB, 1); ok('closes More: left where it was', [ev("document.documentElement.classList.contains('more-open')"), y()], [False, down])
        mod("(await import('./app/settings.js')).openSettings()"); tap(TAB, 1); ok('leaves Settings: left where it was', [shut('settings-modal'), y()], [True, down])
        tap('.study-switch [data-study-page=flashcards]', 1); ok('another page still opens', ev("document.querySelector('.study-switch [aria-checked=true]').dataset.studyPage"), 'flashcards')
        tap('.tabs [data-view=phrases]', 1); ok('another tab still opens', [ev("document.querySelector('.tabs [aria-selected=true]').dataset.view"), y()], ['phrases', 0])
        mod("N.goTo('dictionary')"); js(ws, "document.querySelector('.dict-letter:not(:disabled)').click()"); time.sleep(.8); js(ws, 'scrollTo(0, 900)'); time.sleep(.3)
        tap('.dict-switch [aria-checked=true]', 1.4); ok('Dictionary: top of the same letter', [y(), ev("document.getElementById('dict-table').hidden")], [0, False])
    ok('no script errors', ev('__errs'), [])
    print(len(bad), 'failed', bad)
finally: proc.terminate()
''')
