"""Vocabulary's Compound words from your words (2026-12-23): เสือ and ดาว known suggest เสือดาว; one part short lights
the other, by meaning; a tap on the word or a part and every way back out; I know this word takes it off; Select into
list, Undo and Add all; the phrases' list on the same page left as it was. Needs tools/debug_serve.py on :8770.
Run: python3 tools/probes/vocab_compounds.py [390x844] [dark] [0]."""
import os, sys, zlib
PORT_OWN = 9600 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 300  # its own port and profile, so several sizes run at once
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', str(PORT_OWN)).replace('learnthai-gr', f'learnthai-vc{PORT_OWN}').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(1); bad = 0
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail)
    def q(sel, prop='innerText'): return js(ws, f"document.querySelector({json.dumps(sel)})?.{prop}")
    def tap(sel, wait=.15): js(ws, f"document.querySelector({json.dumps(sel)}).click()"); time.sleep(wait)
    def key(k): js(ws, f"(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', {{ key: {json.dumps(k)}, bubbles: true, cancelable: true }}))"); time.sleep(.15)
    def snap(name): shot(ws, os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/vc-' + name + '-' + tag + '.png'))
    def know(*words): ev("(() => { const st = loadStore(); st.known = {}; st.knownAt = {}; delete st.knownCards; for (const t of " + json.dumps(words, ensure_ascii=False) + ") { st.known[t] = 1; st.knownAt[t] = 1000; } saveStore(st); reconcileKnownNow(); if (state.view === 'vocab') renderVocab(); })()")
    def rows(): return js(ws, "[...document.querySelectorAll('#vocab-phrase-rows tr[data-key]')].map((r) => r.dataset.key.split('::')[0])")
    def wide(): return js(ws, "document.documentElement.scrollWidth - innerWidth")
    def counts(): return js(ws, "[...document.querySelectorAll('[data-phrase-kind]:not([hidden]) .seg-kind-count')].map((e) => +e.textContent.replace(',', ''))")
    PANEL = '#vocab-compound-panel'
    ev("Promise.all([loadVocabFreq(), loadCompounds()])")
    ev("goTo('vocab')"); time.sleep(.35)
    ok('nothing known: the row says so and is off', q(PANEL, 'disabled') is True and 'None yet' in q(PANEL), q(PANEL))
    know('เสือ', 'ดาว'); time.sleep(.3)
    ok('its row: 1 ready', '1 ready' in q(PANEL) and q(PANEL, 'disabled') is False, q(PANEL)); snap('home')
    order = js(ws, "[...document.querySelectorAll('.vocab-home > button:not([hidden]) .vocab-phrase-title')].map((e) => e.textContent)")
    ok('third, after Stories', order[-2:] == ['Stories from your words', 'Compound words from your words'], order)
    tap(PANEL)
    ok('the page is named for it', q('#vocab-phrases-name') == 'Compound words from your words' and js(ws, "document.querySelector('#vocab-phrases-name').scrollWidth - document.querySelector('#vocab-phrases-name').clientWidth") <= 0, q('#vocab-phrases-name'))
    ok('two tabs', js(ws, "[...document.querySelectorAll('[data-phrase-kind]')].filter((b) => b.offsetParent).length") == 2)
    tap('#vocab-phrase-expand')
    ok('เสือดาว is there', rows() == ['เสือดาว'], rows())
    ok('and how it is made', q('.vp-made') == 'เสือ tiger + ดาว star', q('.vp-made')); snap('ready')
    # The word, and a part, each opening its dialog; every way out back to the list.
    outs = {'x': lambda: tap('.word-modal:not([hidden]) .modal-close, .word-modal:not([hidden]) [data-close]'), 'Escape': lambda: key('Escape'),
            'backdrop': lambda: js(ws, "[...document.querySelectorAll('.modal:not([hidden]) .modal-backdrop, .modal:not([hidden]) [data-close]')][0].click()")}
    for what, sel, th in [('the word', '#vocab-phrase-rows td.col-thai', 'เสือดาว'), ('a part', '.vp-made .ps-word:last-of-type', 'ดาว')]:
        for way, out in outs.items():
            tap(sel, .35); t = ev("wordPop ? document.querySelector('.modal:not([hidden])')?.innerText.slice(0, 80) : null")
            ok(f'{what} opens', bool(t) and th in t, t)
            if way == 'x' and what == 'the word': snap('word')
            out(); time.sleep(.2)
            ok(f'{what}, out by {way}: the list', ev("!wordPop") and q('#vocab-phrases', 'hidden') is False and rows() == ['เสือดาว'], ev("[!!wordPop, state.view, state.vocabPhrases]"))
    # One part short, by meaning.
    know('เสือ'); ev("renderVocab()"); tap('[data-phrase-kind=short]'); ev("state.vocabPhraseOpen.words.clear()"); ev("renderVocab()"); tap('#vocab-phrase-expand')
    lit = js(ws, "(() => { const r = [...document.querySelectorAll('#vocab-phrase-rows tr[data-key]')].find((x) => x.dataset.key.startsWith('เสือดาว::')); return r ? [...r.querySelectorAll('.vp-missing')].map((e) => e.textContent) : null; })()")
    ok('one part short: ดาว lit', lit == ['ดาว'], lit); snap('short'); ok('no sideways scroll', wide() <= 0, wide())
    js(ws, "[...document.querySelectorAll('#vocab-phrase-rows tr[data-key]')].find((x) => x.dataset.key.startsWith('เสือดาว::')).querySelector('.vp-missing').click()"); time.sleep(.35)
    tap('.know-btn'); key('Escape'); time.sleep(.3)
    ok('I know this word on the part: over to the first tab', 'เสือดาว' not in rows() and ev("vocabCompoundSets().known.map((p) => p.card.thai)") == ['เสือดาว'], rows())
    know('กำลัง', 'ใจ')
    pw = ev("(() => { const f = (s) => s.find((p) => p.card.thai === 'กำลังใจ')?.missing || null; const s = vocabCompoundSets(); return [!!s.known.find((p) => p.card.thai === 'กำลังใจ'), f(s.short)]; })()")
    ok('กำลัง the "-ing" is not กำลังใจ\'s "power"', pw == [False, ['กำลัง']], pw)
    # The classifier of the thing itself is its meaning (Most used asks กล่อง by "(classifier) boxes, cartons"); a No to the part's own stands.
    BOX = "(() => { const s = vocabCompoundSets(); return s.known.some((p) => p.card.thai === 'ข้าวกล่อง'); })()"
    know('ข้าว'); ev("(() => { const st = loadStore(); st.known['กล่อง'] = 1; (st.knownCards ||= {})['กล่อง::(classifier) boxes, cartons'] = { k: 1, at: 5 }; saveStore(st); })()"); ok('กล่อง by its classifier: ข้าวกล่อง', ev(BOX) is True)
    ev("(() => { const st = loadStore(); st.knownCards['กล่อง::box'] = { k: 0, at: 6 }; saveStore(st); })()"); ok('but not over a No to "box"', ev(BOX) is False)
    # The compound marked known leaves.
    know('เสือ', 'ดาว'); tap('[data-phrase-kind=known]'); ev("renderVocab()")
    if not rows(): tap('#vocab-phrase-expand')
    tap('#vocab-phrase-rows td.col-thai', .35); tap('.know-btn'); key('Escape'); time.sleep(.3)
    ok('I know this word on the compound: gone from both', rows() == [] and ev("vocabCompoundSets().known.length") == 0, rows())
    # Select into list, Undo, the parts on its card; Add all.
    know('เสือ', 'ดาว', 'น้ำ', 'ตา', 'ใจ', 'ดี', 'รถ', 'ไฟ', 'แม่', 'พ่อ', 'ห้อง', 'นอน'); ev("renderVocab()"); n = counts()[0]
    ok('more known, more made', n > 8, n)
    tap('#vocab-phrase-sort', .35); made = q('.ps-made'); ok('its card has the parts', bool(made) and ' + ' in made, made); snap('sort')
    # Most of its cards at once, by how far each runs over (a long one scrolls, as a phrase's does).
    over = ev("(() => { const at = phraseSort.i, q = phraseSort.queue; phraseSort.queue = compoundCandidates.filter((_, i) => i % 40 === 0); const r = phraseSort.queue.map((_, i) => { phraseSort.i = i; renderPhraseSort({ say: false }); return els.psCard.scrollHeight - els.psCard.clientHeight; }); phraseSort.queue = q; phraseSort.i = at; renderPhraseSort({ say: false }); return r; })()")
    print('     of', len(over), 'cards, over:', sorted(x for x in over if x > 1), 'card', js(ws, "document.querySelector('.ps-card').clientHeight"), 'high')
    ok('its cards hold them', sum(x > 1 for x in over) <= len(over) * .1, over)
    first = q('#phrase-sort .ps-thai'); tap('#phrase-sort .ps-thai .ps-word', .35); ok('the word opens whole', first in (ev("document.querySelector('.word-modal:not(.phrase-sort):not([hidden])')?.innerText.slice(0, 60) ?? ''") or ''))
    key('Escape'); ok('and closes to the card', ev("!wordPop && !!phraseSort"))
    tap('#ps-yes', .35); ok('Add: in My words, kept as a word', ev("[loadStore().lists.find((l) => l.name === 'My words')?.words.length, Object.values(loadStore().wordChoices), loadStore().phraseChoices ?? null]") == [1, [1], None], ev("loadStore().lists"))
    tap('#ps-undo', .5); ok('Undo: out again', ev("[loadStore().lists.find((l) => l.name === 'My words').words.length, Object.keys(loadStore().wordChoices).length]") == [0, 0])
    tap('#ps-no', .35); key('Escape'); time.sleep(.4); ok('No: off the list', counts()[0] == n - 1, counts())
    ok('Show 1 already sorted', '1 already sorted' in q('#vocab-phrase-done-toggle'), q('#vocab-phrase-done-toggle'))
    tap('#vocab-phrase-done-toggle'); ev("(() => { for (const k of vocabPhraseTreeKeys(vocabPhraseList('known', { done: true }))) state.vocabPhraseOpen.words.add(k); renderVocab(); })()"); ok('shown as Not added', 'Not added' in q('#vocab-phrase-rows'), q('#vocab-phrase-rows')[:200]); snap('sorted'); tap('#vocab-phrase-done-toggle')
    tap('#vocab-phrase-add', .6); msg = js(ws, "[...document.querySelectorAll('.modal:not([hidden])')].map((e) => e.innerText).join('|')"); ok('Add all asks, of words', f'these {n - 1} words' in msg and "'My words'" in msg, msg)
    snap('addall'); js(ws, "[...document.querySelectorAll('.modal:not([hidden]) button')].find((b) => /^Add \\d/.test(b.textContent)).click()"); time.sleep(.7)
    ok('all in My words', ev("loadStore().lists.find((l) => l.name === 'My words').words.length") == n - 1 and counts()[0] == 0, counts())
    # ‹ and Escape leave for Vocabulary; the phrases' page is still its own.
    tap('#vocab-phrases-done'); ok('‹: Vocabulary', q('#vocab-home', 'hidden') is False)
    tap(PANEL); key('Escape'); ok('Escape: Vocabulary', q('#vocab-home', 'hidden') is False)
    ev("(() => { const st = loadStore(); for (const p of vocabPhraseSets().short.slice(0, 1)) for (const t of p.missing) st.known[t] = 1; saveStore(st); renderVocab(); })()")
    tap('#vocab-phrase-panel'); ok("Phrases': its name, three tabs, no parts line", q('#vocab-phrases-name') == 'Phrases from your words' and js(ws, "[...document.querySelectorAll('[data-phrase-kind]')].filter((b) => b.offsetParent).length") == 3 and q('.vp-made') is None)
    tap('#vocab-phrase-expand'); ok("Phrases' rows", len(rows()) > 0, rows()); snap('phrases'); tap('[data-phrase-kind=short]'); ok('its missing word lit in the Thai', js(ws, "document.querySelectorAll('#vocab-phrase-rows td.col-thai .vp-missing').length") > 0 or q('#vocab-phrase-expand') == 'Expand all')
    ok('no sideways scroll', wide() <= 0, wide())
    # The time it takes with a lot known: the 1,500 most used.
    r = ev("(() => { const st = loadStore(); st.known = {}; delete st.knownCards; st.knownAt = {}; for (const t of vocabFreq.words.slice(0, 1500)) { st.known[t] = 1; st.knownAt[t] = 1; } saveStore(st); reconcileKnownNow(); const t0 = performance.now(); const s = vocabCompoundSets(); const t1 = performance.now(); openVocabPhrases('words', 'short'); return [s.known.length, s.short.length, Math.round(t1 - t0), Math.round(performance.now() - t1)]; })()")
    print('1,500 known: ready, almost, ms to work out, ms to draw', r); snap('many')
    print('bad', bad, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate(); proc.wait(); shutil.rmtree(PROFILE, ignore_errors=True)  # a profile a size: not left behind
''')
