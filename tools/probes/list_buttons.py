"""The List page's Select into list, Add all to list and Read all (2026-12-24, the user's screenshot: with every word in the
list, Select into was meant to go and showed still, squeezed): a word topic, a phrase topic and one of Try next's sets, with
none, some and all of it in your list. Needs tools/debug_serve.py on :8770. Run: python3 tools/probes/list_buttons.py [390x664] [dark] [0]."""
import os, sys, zlib
PORT_OWN = 9500 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 90
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', str(PORT_OWN)).replace('learnthai-gr', f'learnthai-lb{PORT_OWN}').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(1); bad = 0; PHONE = W <= 600
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail); return cond
    def tap(sel, wait=.3): js(ws, f"document.querySelector({json.dumps(sel)}).click()"); time.sleep(wait)
    def snap(name): shot(ws, os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/lb-' + name + '-' + tag + '.png'))
    def row(): return js(ws, """(() => [...document.querySelectorAll('.wordlist-bar-right > button')].map((b) => { const r = b.getBoundingClientRect(), c = document.createRange(); c.selectNodeContents(b); const t = c.getBoundingClientRect();
      return { id: b.id, hidden: b.hidden, shown: r.width > 0, l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), spill: Math.round(Math.max(r.left - t.left, t.right - r.right)) }; }))()""")
    def right(name, want):
        time.sleep(.2); b = row(); s = [x for x in b if x['shown']]; wide = js(ws, "document.documentElement.scrollWidth - innerWidth")
        apart = all(x['r'] <= y['l'] or y['r'] <= x['l'] or x['b'] <= y['t'] or y['b'] <= x['t'] for i, x in enumerate(s) for y in s[i + 1:])
        ok(f'{name}: {", ".join(want)}', [x['id'] for x in s] == want and all(x['shown'] != x['hidden'] for x in b), b)
        ok(f'{name}: on the screen, apart, their text inside, 44 tall', wide <= 0 and apart and all(x['l'] >= 0 and x['r'] <= W and x['spill'] <= 0 and (x['b'] - x['t'] >= 44 or not PHONE) for x in s), [wide, s])
        if PHONE and len(s) == 2: ok(f'{name}: the two fill one row', s[0]['t'] == s[1]['t'] and s[0]['b'] == s[1]['b'] and s[0]['l'] == 12 and s[1]['r'] == W - 12, s)
    ALL3, TWO = ['wordlist-select', 'wordlist-add-all', 'read-aloud'], ['wordlist-add-all', 'read-aloud']
    ev("loadVocabFreq().then(() => 1)")
    pick = "state.decks.find((x) => {} x.phrases && !x.passage && !x.section && x.category !== 'Thai Script' && x.cards.length > 5 && x.cards.length < 26).id"
    opens = {
      "Try next's set": "openTrySet('next-step', 'Next 6 words to 60%', vocabSource(VOCAB_MOST_USED).words.slice(0, 6).map((w) => cardKey(vocabWordCard(w).card)), 'words', 'wordlist')",
      'a topic': "setView('wordlist', { section: 'words' }); selectDeck(" + pick.replace('{}', '!') + ")",
      'a phrase topic': "setView('wordlist', { section: 'phrases' }); selectDeck(" + pick.replace('{}', '') + ")",
    }
    for how, go in opens.items():
        ev("(() => { " + go + " })()"); right(f'{how}, none in the list', ALL3)
        tap('#wordtable-body tr .row-review'); right(f'{how}, one in it', ALL3)
        tap('#wordlist-add-all'); tap('#confirm-ok', .4); right(f'{how}, all in it', TWO); snap(how.replace(' ', '-').replace("'", ''))
        tap('#wordtable-body tr .row-review'); right(f'{how}, one taken out', ALL3)
    errs = js(ws, "__errs"); ok('no script errors', not errs, errs); print('BAD' if bad else 'all ok', bad, tag)
finally: proc.terminate()
''')
