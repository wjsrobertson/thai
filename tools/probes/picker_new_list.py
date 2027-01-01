"""＋ New list first in the picker's own lists, under the search (2026-12-24, the user's call: under a long list it was off the
screen): Words, Phrases, Stories, letters and classifiers, with twenty lists and with none, a search, and making one. Needs
tools/debug_serve.py on :8770. Run: python3 tools/probes/picker_new_list.py [390x664] [dark] [0]."""
import os, sys, zlib
PORT_OWN = 9600 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 90
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', str(PORT_OWN)).replace('learnthai-gr', f'learnthai-nl{PORT_OWN}').replace('localhost:8765', 'localhost:8770') + r'''
    time.sleep(1); bad = 0
    def ev(expr): return json.loads(js(ws, "(async () => JSON.stringify(await __eval(" + json.dumps(expr) + ") ?? null))()"))
    def ok(name, cond, detail=''):
        global bad; bad += not cond; print('ok ' if cond else 'BAD', name, '' if cond else detail); return cond
    def tap(sel, wait=.12): js(ws, f"document.querySelector({json.dumps(sel)}).click()"); time.sleep(wait)
    def look(): return js(ws, """(() => { const t = document.getElementById('deck-picker-tree'); t.scrollTop = 0; const all = t.querySelectorAll('.new-list'), b = all[0]; if (!b) return { n: 0 };
      const r = b.getBoundingClientRect(), s = document.querySelector('#deck-picker .modal-search').getBoundingClientRect(), next = b.parentElement.nextElementSibling?.getBoundingClientRect(); // in a row with ＋ New folder (2027-01-01)
      const on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { n: all.length, first: t.firstElementChild.firstElementChild === b, under: Math.round(r.top - s.bottom), gap: next ? Math.round(next.top - r.bottom) : null, h: Math.round(r.height), hit: on === b,
        rows: t.querySelectorAll('.list-row').length, over: t.scrollHeight > t.clientHeight, sideways: t.scrollWidth > t.clientWidth }; })()""")
    def search(q): js(ws, "(() => { const i = document.getElementById('deck-picker-search'); i.value = " + json.dumps(q) + "; i.dispatchEvent(new Event('input', { bubbles: true })); })()"); time.sleep(.3)
    kinds = {
      'Words': ("goTo('words')", 'openDeckPicker()', "createList(n, { target: false })", "listsOfKind('words').length"),
      'Phrases': ("goTo('phrases')", 'openDeckPicker()', "createList(n, { kind: 'phrases', target: false })", "listsOfKind('phrases').length"),
      'Stories': ("goTo('stories')", 'openDeckPicker()', "createStoryList(n, { target: false })", 'getStoryLists().length'),
      'Letters': ("goTo('alphabet')", 'openDeckPicker({ letters: true })', 'createAlphaList(n)', 'getAlphaLists().length'),
      'Classifiers': ("goTo('classifiers')", 'openClfPicker()', 'createClfList(n)', 'getClfLists().length'),
    }
    for how, (go, picker, make, count) in kinds.items():
        def start(): ev("(() => { if (state.pickerOpen) closeDeckPicker(); " + go + "; " + picker + "; })()"); time.sleep(.3); tap('[data-picker-tab=mine]')
        start(); p = look(); ok(f'{how}: no lists: the button first, then the line', p['n'] == 1 and p['first'] and p['hit'] and p['rows'] == 0, p)
        ev("(() => { for (let i = 1; i <= 20; i++) { const n = 'List ' + i; " + make + "; } })()"); start(); p = look()
        ok(f'{how}: twenty: first, in sight, 44 or more tall, clear of the first row', p['n'] == 1 and p['first'] and p['hit'] and p['rows'] == 20 and p['over'] and p['h'] >= 44 and p['gap'] >= 8 and not p['sideways'], p)
        if how in ('Words', 'Stories'): shot(ws, os.path.expanduser(f'~/snap/chromium/common/learnthai-shots-out/nl-{how.lower()}-{tag}.png'))
        search('List 20'); p = look(); ok(f'{how}: a search: still first', p['first'] and p['rows'] == 1, p)
        search(''); tap('#deck-picker-tree .new-list', .25); js(ws, "document.getElementById('confirm-input').value = 'Made here'"); js(ws, "document.getElementById('confirm-input').dispatchEvent(new Event('input', { bubbles: true }))"); tap('#confirm-ok', .5)
        ok(f'{how}: one made from it', ev(count) == 21 and ev("!state.pickerOpen"), [ev(count), ev("state.pickerOpen")])
    ev("(() => { goTo('words'); openAddWords(listsOfKind('words')[0].id); })()"); time.sleep(.3); tap('[data-picker-tab=mine]'); p = look(); ok('Add words: no New list, as before', p['n'] == 0, p)
    errs = js(ws, "__errs"); ok('no script errors', not errs, errs); print('BAD' if bad else 'all ok', bad, tag)
finally: proc.terminate()
''')
