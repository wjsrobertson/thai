"""Vocabulary's Select into list, opened from a list's dialog (2026-12-24, the user's report: it opened behind the
dialog): the wizard on top and taking the keys; ✕, Escape, the backdrop and its last answer each back to the list's dialog,
counted afresh; a word opened over it back to it; from a run's end, back to the run. Needs tools/debug_serve.py on :8770.
Run: python3 tools/probes/vocab_select_from_list.py [390x664] [dark] [0]."""
import os, sys, zlib
PORT_OWN = 9900 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 90
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', str(PORT_OWN)).replace('learnthai-gr', f'learnthai-vs{PORT_OWN}').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(1); bad = 0
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail)
    def tap(sel, wait=.3): js(ws, f"document.querySelector({json.dumps(sel)}).click()"); time.sleep(wait)
    def key(k): js(ws, f"(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', {{ key: {json.dumps(k)}, bubbles: true, cancelable: true }}))"); time.sleep(.3)
    def snap(name): shot(ws, os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/vs-' + name + '-' + tag + '.png'))
    # The dialog a finger in the middle of the screen would touch: 'phrase-sort', 'word-modal' or None.
    def top(): return js(ws, "document.elementFromPoint(innerWidth / 2, innerHeight / 3)?.closest('.modal')?.id ?? null")
    def select(): return js(ws, "(() => { const b = [...document.querySelectorAll('#word-modal .vocab-actions button, #vocab-run .vocab-actions button')].find((x) => x.offsetParent && x.textContent.includes('Select into')); if (b) b.click(); return !!b; })()")
    def head_(): return js(ws, "[...document.querySelectorAll('#word-modal .vocab-actions-head')].at(-1)?.textContent ?? ''")
    def at_list(): return top() == 'word-modal' and ev("vocabPopId === VOCAB_MOST_USED && !!wordPop && !phraseSort && !wordPop.back.length")
    ev("loadVocabFreq()")
    ev("(() => { const st = loadStore(); st.known = {}; st.knownAt = {}; vocabSource(VOCAB_MOST_USED).words.slice(0, 40).forEach((w, i) => { st.known[w] = i % 5 ? 1 : 0; st.knownAt[w] = 1000; }); saveStore(st); reconcileKnownNow(); goTo('vocab'); })()"); time.sleep(.5)
    tap('.vocab-row-main'); ok('the list opens', at_list(), top()); ok('8 not known', head_().startswith('8 words'), head_())
    outs = {'x': lambda: tap('#phrase-sort .modal-close'), 'Escape': lambda: key('Escape'), 'backdrop': lambda: tap('#phrase-sort .modal-backdrop')}
    for way, out in outs.items():
        select(); time.sleep(.35)
        ok(f'the wizard is on top ({way})', top() == 'phrase-sort', top())
        if way == 'x': snap('wizard')
        out(); ok(f'out by {way}: the list, on top', at_list(), [top(), ev("[vocabPopId, !!wordPop, !!phraseSort]")])
    select(); time.sleep(.35)
    key('ArrowRight'); ok('→ adds, at 2 of 8', js(ws, "document.querySelector('#phrase-sort-count').textContent") == '2 of 8', js(ws, "document.querySelector('#phrase-sort-count').textContent"))
    tap('#phrase-sort .ps-thai .ps-word' if js(ws, "!!document.querySelector('#phrase-sort .ps-thai .ps-word')") else '#phrase-sort .ps-thai')
    if ev("!!wordPop"):
        ok('a word opens over the wizard', top() == 'word-modal', top()); key('Escape'); ok('and closes to it', top() == 'phrase-sort' and ev("!wordPop && !!phraseSort"), top())
    else: print('     (its word has no dialog here)')
    key('Escape'); ok('the list again, counted afresh', at_list() and head_().startswith('7 words'), head_()); snap('back')
    select(); time.sleep(.35)
    for _ in range(7): key('ArrowLeft')
    snap('end'); print('     after the last:', js(ws, "document.querySelector('#phrase-sort:not([hidden]) .ps-body')?.innerText.slice(0, 80) ?? 'closed'").replace('\n', ' / '))
    if ev("!!phraseSort"): key('Escape')
    ok('all gone through: the list, its Select into gone', at_list() and not select(), top())
    key('Escape'); ok('Escape: the page', top() is None and ev("!wordPop && state.view === 'vocab'"), top())
    ok('focus on its row', js(ws, "document.activeElement?.className") == 'vocab-row-main', js(ws, "document.activeElement?.className")); ok('the page scrolls', js(ws, "!document.documentElement.classList.contains('modal-open')"))
    if W < 700: # the tab bar shows under the wizard
        ev("(() => { const st = loadStore(); st.wordChoices = {}; saveStore(st); renderVocab(); })()"); tap('.vocab-row-main'); select(); time.sleep(.35)
        js(ws, "(() => { const b = document.querySelector('.tabs [data-view=home], .tabs button'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); })()"); time.sleep(.5)
        print('     a tab tapped with the wizard open: view', ev("state.view"), 'on top', top(), 'wizard', ev("!!phraseSort"))
        if ev("!!phraseSort"): key('Escape')
        ok('nothing over the other page', top() is None and ev("!wordPop && !phraseSort"), top()); ev("goTo('vocab')"); time.sleep(.3)
    # A run's end has the same buttons, with no dialog under them.
    ev("(() => { const st = loadStore(); st.wordChoices = {}; st.lists = []; const d = state.decks.find((x) => !x.phrases && !x.passage && x.cards.length > 5 && x.category !== 'Thai Script'); d.cards.forEach((c, i) => { st.known[c.thai] = i % 2; st.knownAt[c.thai] = 1000; }); saveStore(st); reconcileKnownNow(); startVocabRun(d.id); })()"); time.sleep(.6)
    if select():
        time.sleep(.35); ok("a run's end: the wizard on top", top() == 'phrase-sort', top()); key('Escape'); ok('and back to the run', top() is None and ev("!!state.vocabRun && !wordPop"), top())
    else: ok("a run's end has Select into", False, js(ws, "document.querySelector('#vocab-run').innerText.slice(0, 200)"))
    errs = js(ws, "__errs"); ok('no script errors', not errs, errs); print('BAD' if bad else 'all ok', bad, tag)
finally: proc.terminate()
''')
