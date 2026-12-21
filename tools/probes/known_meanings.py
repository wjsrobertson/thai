"""Known by meaning (2026-12-21, the user: หลัง's classifier counted as known because its "back" was). An old answer
by spelling goes to the card Most used leads with; a topic's list asks by its own card; the word dialog's button is
its card's; Undo puts a spelling's cards back; the count of words stays by spelling. Needs tools/debug_serve.py on
:8770. Run: python3 tools/probes/known_meanings.py [390x844]."""
import os
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', '9561').replace('learnthai-gr', 'learnthai-km').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(2.5); bad = 0
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail)
    T = 'หลัง'; CLF = 'classifiers-classifiers-food-vehicles-places-time'; BODY = 'body-parts-body-lower-body-pain'
    S = "Object.fromEntries(vocabIndex().get('หลัง').cards.map((x) => [x.card.english, knownLook().card(x.card) ?? null]))"
    ev("loadVocabFreq()")
    # An old store: หลัง known by spelling.
    ev("(() => { const st = loadStore(); st.known = { 'หลัง': 1 }; st.knownAt = { 'หลัง': 1000 }; delete st.knownCards; saveStore(st); reconcileKnownNow(); })()")
    m = ev(S); ok('an old Yes: the back and after, not the classifier', m['back'] == 1 and m['behind / after'] == 1 and m['(classifier) houses, mosquito nets'] is None, m)
    ok('the count by spelling', ev("vocabTotals().words") == 1)
    # Classifiers' list asks about it; Body Parts' doesn't.
    v = ev(f"[knownView(vocabSource('{CLF}')).known['{T}'] ?? null, knownView(vocabSource('{BODY}')).known['{T}'] ?? null, knownView(vocabSource(VOCAB_MOST_USED)).known['{T}'] ?? null]")
    ok('by list: Classifiers not answered, Body Parts and Most used known', v == [None, 1, 1], v)
    # The run over a list of just the classifier: No, then Undo, then Yes.
    ev(f"(() => {{ knownCheckSrc = {{ id: VOCAB_CHECK_KNOWN, name: 'T', words: ['{T}'], shown: (t) => {{ const card = vocabSource('{CLF}').shown(t).card; return {{ card, meanings: [card.english] }}; }} }}; setVocabPass(VOCAB_CHECK_KNOWN, null); return startVocabRun(VOCAB_CHECK_KNOWN); }})()"); time.sleep(.8)
    q = js(ws, "document.querySelector('#vocab-en')?.innerText || document.querySelector('.vocab-en')?.innerText"); ok('the run asks by the classifier', 'classifier' in (q or ''), q)
    ev("answerVocab(false)"); m = ev(S); ok('No to the classifier leaves the back known', m['(classifier) houses, mosquito nets'] == 0 and m['back'] == 1 and ev("loadStore().known['หลัง']") == 1, m)
    ev("undoVocab()"); m = ev(S); ok('Undo: not answered again', m['(classifier) houses, mosquito nets'] is None and m['back'] == 1, m)
    ev("answerVocab(true)"); m = ev(S); ok('Yes: known', m['(classifier) houses, mosquito nets'] == 1, m)
    ev("leaveVocabRun()")
    # The word dialog's button, by card.
    ev("(() => { const st = loadStore(); delete st.knownCards['หลัง::(classifier) houses, mosquito nets']; saveStore(st); })()")
    ev(f"showWordPop(null, vocabSource('{CLF}').shown('{T}').card)"); time.sleep(.8)
    b = js(ws, "document.querySelector('.know-btn')?.getAttribute('aria-pressed')"); ok("the classifier's dialog: not known", b == 'false', b)
    js(ws, "document.querySelector('.know-btn').click()"); time.sleep(.3)
    m = ev(S); ok('its button marks it alone', m['(classifier) houses, mosquito nets'] == 1 and js(ws, "document.querySelector('.know-btn').getAttribute('aria-pressed')") == 'true', m)
    js(ws, "document.querySelector('.know-btn').click()"); time.sleep(.3); m = ev(S)
    ok('and unmarks it alone', m['(classifier) houses, mosquito nets'] == 0 and m['back'] == 1, m)
    ev("hideWordPop()")
    ev(f"showWordPop(null, vocabSource('{BODY}').shown('{T}').card)"); time.sleep(.6)
    ok("the back's dialog: known", js(ws, "document.querySelector('.know-btn')?.getAttribute('aria-pressed')") == 'true'); ev("hideWordPop()")
    # A story with หลัง the classifier: new there.
    r = ev("(() => { const d = state.decks.find((x) => x.passage && x.cards.some((c) => c.thai === 'หลัง' && /classifier/.test(c.english)) && storyWordsOf(x).includes('หลัง')); const e = state.decks.find((x) => x.passage && x.cards.some((c) => c.thai === 'หลัง' && c.english === 'back') && storyWordsOf(x).includes('หลัง')); const look = knownLook(), k = knownMap(); return [storyKnows(d, 'หลัง', k, look), storyKnows(e, 'หลัง', k, look)]; })()")
    ok('stories: new where it is the classifier, known where it is the back', r == [False, True], r)
    # The page draws, and one word's answer by spelling still works.
    js(ws, "document.querySelector('.tabs [data-view=vocab]')?.click()"); ev("goTo('vocab')"); time.sleep(1.2)
    ok('Vocabulary: the count', '1 word' in (js(ws, "document.querySelector('#vocab-total').innerText") or ''), js(ws, "document.querySelector('#vocab-total')?.innerText"))
    ev("(() => { const c = [...state.cardIndex.values()].map((x) => x.card).find((c) => !c.alpha && !multiCard(c.thai) && !isPhraseCard(c)); setKnown(c, true); window.__one = c.thai; })()")
    ok('a spelling with one card: by spelling, no card entry', ev("[loadStore().known[window.__one], Object.keys(loadStore().knownCards).some((k) => k.startsWith(window.__one + '::'))]") == [1, False])
    shot(ws, os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/km-' + tag + '.png'))
    print('bad', bad, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
