"""Home's headline (2026-12-24, the user's request): "The next N common words take you to P%" and "more with the next 25 most
used words" each open those words on Words' List, a set of their own: the words and their share checked against
frequency.json, none that Vocabulary never asks; Select into list, Add all to list and Read all there; your own choice
kept for the picker; Home's lines after some are known. Needs tools/debug_serve.py on :8770.
Run: python3 tools/probes/home_next_words.py [390x664] [dark] [0]."""
import os, socket, sys
with socket.socket() as s_: s_.bind(('127.0.0.1', 0)); PORT_OWN = s_.getsockname()[1]  # a free one, so several sizes run at once (a hash of the size gave two the same)
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', str(PORT_OWN)).replace('learnthai-gr', f'learnthai-nw{PORT_OWN}').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(1); bad = 0
    FREQ = json.load(open(os.path.join(REPO, 'data/frequency.json')))
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail)
    def q(sel, prop='innerText'): return js(ws, f"document.querySelector({json.dumps(sel)})?.{prop}")
    def tap(sel, wait=.4): js(ws, f"document.querySelector({json.dumps(sel)}).click()"); time.sleep(wait)
    def snap(name): shot(ws, os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/nw-' + name + '-' + tag + '.png'))
    def know(expr): ev("(() => { const st = loadStore(); st.known = {}; st.knownAt = {}; delete st.knownCards; vocabFreq.words.forEach((w, i) => { const k = (" + expr + ")(i, w); if (k !== undefined) { st.known[w] = k; st.knownAt[w] = 1000; } }); saveStore(st); reconcileKnownNow(); goTo('home'); renderProgress(); })()"); time.sleep(.5)
    def listed(): return ev("[state.view, state.kind, state.currentDeckId, currentScope().name, currentScope().cards.map((c) => c.thai)]")
    def shows(sel): return js(ws, f"!!document.querySelector({json.dumps(sel)})?.offsetParent")
    def wide(): return js(ws, "document.documentElement.scrollWidth - innerWidth")
    share = dict(zip(FREQ['words'], FREQ['counts'])); total = FREQ['total']
    MORE, STEP = '.pg-hero button.pg-key', '.pg-hero button.pg-milestone:not(.pg-newest)'
    ev("loadVocabFreq()")
    # A topic chosen on Words first, to be kept for the picker.
    own = ev("(() => { const d = state.decks.find((x) => !x.phrases && !x.passage && !x.section && x.cards.length > 10); setView('wordlist', { section: 'words' }); selectDeck(d.id); return d.id; })()")
    # About 600 known, with gaps near the top (some No, some not asked): the user's shape.
    know("(i) => (i > 640 ? undefined : i < 90 && i % 4 === 1 ? 0 : i < 90 && i % 9 === 2 ? undefined : i === 156 || i === 239 ? undefined : 1)")
    known = set(w for w, k in ev("loadStore().known").items() if k == 1)
    never = set(ev("vocabFreq.words.filter((w) => !vocabSource(VOCAB_MOST_USED).words.includes(w) || vocabIndex().get(w).phrase)"))
    mine = sum(share[w] for w in known if w in share)
    want = [w for w in FREQ['words'] if w not in known and w not in never]
    snap('home'); js(ws, f"document.querySelector({json.dumps(STEP)}).scrollIntoView({{ block: 'center' }})"); time.sleep(.2); snap('step'); js(ws, f"document.querySelector({json.dumps(MORE)}).scrollIntoView({{ block: 'center' }})"); time.sleep(.2); snap('more')
    step, more = q(STEP), q(MORE); print('    ', repr(step), repr(more))
    boxes = js(ws, f"[...document.querySelectorAll({json.dumps(MORE + ', ' + STEP)})].map((b) => {{ const r = b.getBoundingClientRect(); const o = b.querySelector('.pg-open').getBoundingClientRect(); const h = b.closest('.pg-hero').getBoundingClientRect(); const x = b.querySelector('.pg-open').previousSibling; const xr = x.getBoundingClientRect(); return [Math.round(r.height), Math.round(h.right - o.right), Math.max(x.scrollWidth - x.clientWidth, Math.round(xr.right - o.left))]; }})")
    ok('44 tall or more, Open inside the card', all(b[0] >= 44 and b[1] >= 12 and b[2] <= 0 for b in boxes), boxes); print('     heights, gap at the right:', boxes)
    ok('no sideways scroll', wide() <= 0, wide())
    sizes = js(ws, f"[...document.querySelectorAll({json.dumps(MORE + ' .pg-key-text, ' + STEP + ' span')})].map((e) => getComputedStyle(e).fontSize)"); fs = js(ws, "getComputedStyle(document.querySelector('.pg-hundred-key')).fontSize"); ok('both lines in the text size chosen', sizes[0] == fs and sizes[-1] == fs, [sizes, fs])
    import re
    m_ = re.search(r'next (?:(\d+) )?common words? takes? you to (\d+)%', step); n, pct = int(m_[1] or 1), int(m_[2])
    def pc(ws_): return (mine + sum(share[w] for w in ws_)) / total * 100
    ok(f'the next {n} do reach {pct}%, one fewer does not', pc(want[:n]) >= pct > pc(want[:n - 1]), [pc(want[:n]), pc(want[:n - 1])])
    ok('the 25 add what it says', int(re.search(r'(\d+) more', more).group(1)) == int(pc(want[:25]) + .5) - int(pc([]) + .5), [more, pc(want[:25]), pc([])])
    tap(STEP); v = listed()
    ok('its line opens those words, in order, on the List', v[0] == 'wordlist' and v[1] == 'words' and v[4] == want[:n], v); ok('named for it', v[3] == f"Next {n} word{'s' * (n != 1)} to {pct}%" and v[3] in q('#deck-button'), [v[3], q('#deck-button')])
    snap('list-step'); ok('at the top', js(ws, "scrollY") == 0)
    ev("goTo('home')"); time.sleep(.4); tap(MORE); v = listed()
    ok('the 25, in order', v[4] == want[:25] and v[3] == 'Next 25 most used words', v); ok('none Vocabulary never asks', not set(v[4]) & never)
    ok('rows drawn', js(ws, "document.querySelectorAll('#wordlist-section tbody tr').length") == 25); snap('list')
    ok('its name fits the button', js(ws, "(() => { const e = document.querySelector('#deck-button-label, .deck-button-label') || document.querySelector('#deck-button span'); return e.scrollWidth - e.clientWidth; })()") <= 0)
    ok('Select into, Add all, Read all', all(ev(f"!els.{b}.hidden && !!els.{b}.offsetParent") for b in ['wordlistSelect', 'wordlistAddAll', 'readAloud']))
    ev("els.wordlistSelect.click()"); time.sleep(.4); ok('Select into: 1 of 25', q('#phrase-sort-count') == '1 of 25', q('#phrase-sort-count')); snap('select')
    tap('#ps-yes'); tap('#ps-yes'); tap('#ps-no'); tap('#phrase-sort .modal-close')
    ok('two in My words, back at the set', ev("targetWords('words').size") == 2 and listed()[2:4] == v[2:4] and len(listed()[4]) == 25)
    ev("els.wordlistAddAll.click()"); time.sleep(.4); msg = q('#confirm-message'); ok('Add all: the 23 left', '23 words' in msg and 'Next 25 most used words' in msg, msg); tap('#confirm-ok', .6)
    ok('all 25 in My words', ev("targetWords('words').size") == 25 and 'All in list' in ev("els.wordlistAddAll.innerText"), ev("els.wordlistAddAll.innerText"))
    ok('a list of yours is not made of the set itself', ev("loadStore().lists.map((l) => l.name)") == ['My words'], ev("loadStore().lists.map((l) => l.name)"))
    ok('the choice before it kept, for the picker', ev("getPreferences().tryFrom?.words") == own, [ev("getPreferences().tryFrom"), own])
    # One marked known: still in the set; Home's next set moves on.
    ev("(() => { const st = loadStore(); markCards(st, " + json.dumps(want[0]) + ", [vocabWordCard(" + json.dumps(want[0]) + ").card], true); saveStore(st); renderWordlist(); })()")
    ok('one now known stays in the open set', listed()[4] == want[:25]); ev("goTo('home')"); time.sleep(.4); tap(MORE); ok('and leaves the next one', listed()[4] == want[1:26], listed()[4])
    js(ws, "location.reload()"); time.sleep(1)
    for _ in range(30):
        time.sleep(.3)
        if js(ws, "(async () => { try { return !!(await window.__eval?.('state.decks.length && currentScope()')) } catch { return false } })()") is True: break
    ok('there after a reload', ev("[currentScope()?.name, currentScope()?.cards.length]") == ['Next 25 most used words', 25], ev("currentScope()?.name"))
    tap('[data-study-page=flashcards]', .6); ok('Cards: the same words', ev("[state.view, flashScope().name]") == ['flashcards', 'Next 25 most used words'])
    ev("loadVocabFreq()")
    # The edges: nothing known; one to go; all known.
    know("() => undefined"); snap('none'); ok('nothing known: the 25, no milestone', not js(ws, f"!!document.querySelector({json.dumps(STEP)})") and '25 most used words' in q(MORE), q(MORE)); tap(MORE); ok('opens the first 25', len(listed()[4]) == 25)
    LAST = json.dumps(want[-1]); know("(i, w) => (w === " + LAST + " ? undefined : 1)"); ok('one to go', 'next most used word' in (q(MORE) or ''), q(MORE)); tap(MORE); ok('it alone', listed()[3:] == ['Next 1 most used word', [want[-1]]], listed()[3:])
    know("() => 1"); ok('all known: no lines to tap', not js(ws, f"!!document.querySelector({json.dumps(MORE + ', ' + STEP)})"), q('.pg-hero'))
    errs = js(ws, "__errs"); ok('no script errors', not errs, errs); print('BAD' if bad else 'all ok', bad, tag)
finally: proc.terminate()
''')
