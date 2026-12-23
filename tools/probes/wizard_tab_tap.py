"""One by one (Select into, Add words, Move items) closed by a tap on the tab bar or the pinned row, on a phone (2026-12-24,
the user's call), from each place that opens it: real touches, so a button redrawn under the finger would show. Needs
tools/debug_serve.py on :8770. Run: python3 tools/probes/wizard_tab_tap.py [390x664] [dark] [0]."""
import os, sys, zlib
PORT_OWN = 9800 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 90
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', str(PORT_OWN)).replace('learnthai-gr', f'learnthai-wt{PORT_OWN}').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(1); bad = 0
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail); return cond
    def tap(sel, wait=.3): js(ws, f"document.querySelector({json.dumps(sel)}).click()"); time.sleep(wait)
    def key(k): js(ws, f"(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', {{ key: {json.dumps(k)}, bubbles: true, cancelable: true }}))"); time.sleep(.3)
    def snap(name): shot(ws, os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/wt-' + name + '-' + tag + '.png'))
    # The dialog a finger in the middle of the screen would touch: 'phrase-sort', 'word-modal' or None.
    def top(): return js(ws, "document.elementFromPoint(innerWidth / 2, innerHeight / 3)?.closest('.modal')?.id ?? null")
    def select(): return js(ws, "(() => { const b = [...document.querySelectorAll('#word-modal .vocab-actions button, #vocab-run .vocab-actions button')].find((x) => x.offsetParent && x.textContent.includes('Select into')); if (b) b.click(); return !!b; })()")
    def head_(): return js(ws, "[...document.querySelectorAll('#word-modal .vocab-actions-head')].at(-1)?.textContent ?? ''")
    def at_list(): return top() == 'word-modal' and ev("vocabPopId === VOCAB_MOST_USED && !!wordPop && !phraseSort && !wordPop.back.length")
    def touch(sel, wait=.6):
        at = js(ws, f"(() => {{ const b = [...document.querySelectorAll({json.dumps(sel)})].find((e) => e.offsetParent); if (!b) return null; const r = b.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const e = document.elementFromPoint(x, y); return [x, y, b.contains(e) || e === b, e?.closest('.modal')?.id ?? null]; }})()")
        if not at or not at[2]: return at
        ws.call('Input.dispatchTouchEvent', type='touchStart', touchPoints=[{'x': at[0], 'y': at[1]}]); time.sleep(.06)
        ws.call('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[]); time.sleep(wait)
        return True
    def clear(): return ev("!phraseSort && !wordPop && !vocabPopId && els.phraseSort.hidden") and js(ws, "!document.documentElement.classList.contains('modal-open')")
    def reset(): ev("(() => { if (phraseSort) { phraseSort.vocabList = null; closePhraseSort(); } hideWordPop(); if (state.pickerOpen) closeDeckPicker(); if (state.moreOpen) closeMore(); state.vocabPhrases = null; })()"); time.sleep(.1)
    ev("Promise.all([loadVocabFreq(), loadCompounds()])")
    ev("(() => { const st = loadStore(); st.known = {}; st.knownAt = {}; vocabSource(VOCAB_MOST_USED).words.slice(0, 300).forEach((w, i) => { st.known[w] = i % 5 ? 1 : 0; st.knownAt[w] = 1000; }); saveStore(st); reconcileKnownNow(); })()")
    TOPIC = "(() => state.decks.find((d) => !d.phrases && !d.passage && d.category !== 'Thai Script' && d.cards.length > 10 && listedStories(resolveScope(d.id)).length).id)()"
    opens = {
      "a Vocabulary list's dialog": "goTo('vocab'); showVocabPop(VOCAB_MOST_USED, vocabRowButton(VOCAB_MOST_USED)); openSort('words', wordSortQueue(vocabSource(VOCAB_MOST_USED)))",
      'Phrases from your words': "goTo('vocab'); openVocabPhrases('phrases', 'known'); openPhraseSort()",
      "a topic's words": "setView('wordlist', { section: 'words' }); selectDeck(" + TOPIC + "); openSelectInto()",
      'stories': "setView('reading', { section: 'stories' }); openSort('stories', state.decks.filter((d) => d.passage).slice(0, 5).map((story) => ({ story })), { intoTarget: true })",
    }
    def start(how): ev("(() => { " + opens[how] + " })()"); time.sleep(.4)
    for how in opens:
        for tab, want in [('wordlist', 'words'), ('vocab', 'vocab'), ('more', None)]:
            reset(); start(how)
            if not ok(f'{how}: opens', top() == 'phrase-sort', top()) and top() != 'phrase-sort': continue
            sel = {'wordlist': '.tabs button', 'vocab': '.tabs [data-view=vocab]', 'more': '.tabs button:last-of-type'}[tab]
            hit = touch(sel); view = ev("[state.view, state.kind, !!state.moreOpen]")
            good = clear() if tab != 'more' else ev("!phraseSort && !wordPop && state.moreOpen")
            ok(f'{how}: {tab} tapped: there, no wizard', hit is True and good and (tab != 'vocab' or view[0] == 'vocab') and (tab != 'wordlist' or view[1] == 'words' and view[0] != 'vocab'), [hit, view, top()])
    # An Add is kept, and a word open over the wizard goes with it.
    reset(); start("a Vocabulary list's dialog"); key('ArrowRight'); n = ev("targetWords('words').size"); tap('#phrase-sort .ps-thai .ps-word')
    ok('a word over the wizard', top() == 'word-modal', top()); touch('.tabs button'); ok('one tap closes both; the Add kept', clear() and n == 1 == ev("targetWords('words').size"), [top(), n])
    # The pinned row above it does what it says.
    reset(); start("a topic's words"); hit = touch('.section-bar [data-study-page=flashcards]'); ok('Cards in the pinned row: Cards, no wizard', hit is True and clear() and ev("state.view") == 'flashcards', [hit, ev("[!!phraseSort, state.view]")])
    reset(); start('Phrases from your words'); hit = touch('#vocab-phrases-done'); ok('‹ on the phrases: the Vocabulary page', hit is True and clear() and ev("!state.vocabPhrases"), [hit, top(), ev("state.vocabPhrases")])
    # Change's dialog, over the wizard: what a tap on the tab bar reaches.
    reset(); start("a topic's words"); tap('#ps-change'); hit = touch('.tabs button'); print('     with Change open, the tab bar:', hit, '| on top', top(), '| wizard', ev("!!phraseSort"))
    # And ✕ from a Vocabulary list still goes back to its dialog.
    reset(); ev("closeMoveWords?.()"); start("a Vocabulary list's dialog"); tap('#phrase-sort .modal-close'); ok("✕: the list's dialog, as before", top() == 'word-modal' and ev("vocabPopId === VOCAB_MOST_USED"), top())
    errs = js(ws, "__errs"); ok('no script errors', not errs, errs); print('BAD' if bad else 'all ok', bad, tag)
finally: proc.terminate()
''')
