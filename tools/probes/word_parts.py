"""A compound's words in its dialog (madeOfSection, 2026-12-29): on the first word opened, before data/compounds.json is in,
and after; with a classifier above them; a card's own words; none on a plain word; a part opened, and every way out.
Needs the server on :8765. Run: python3 tools/probes/word_parts.py [390x664] [dark] [0]."""
import os, sys, zlib
P = 9950 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 40
head = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
exec(head.replace('9421', str(P)).replace('learnthai-gr', f'learnthai-wp{P}') + r'''
    bad = []
    def ok(n, got, want):
        print('ok  ' if got == want else 'FAIL', n, '' if got == want else f'got {got!r} want {want!r}')
        if got != want: bad.append(n)
    def ev(x): return json.loads(js(ws, f'JSON.stringify({x})') or 'null')
    def pop(k): js(ws, f"(async () => {{ const W = await import('./app/word-dialog.js'); const {{ state }} = await import('./app/state.js'); W.showWordPop(document.body, state.cardIndex.get({json.dumps(k)}).card) }})()"); time.sleep(.8)
    ROWS = "[...document.querySelectorAll('#word-modal .pw-th')].map(e => e.textContent)"
    TOP = "document.querySelector('#word-modal .pop-word')?.textContent"
    HID = "document.getElementById('word-modal').hidden"
    ORDER = "[...document.getElementById('word-modal-body').children].map(e => e.className.split(' ')[0])"
    def shut(): js(ws, "document.getElementById('word-modal-close').click()"); time.sleep(.3)
    comp = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/compounds.json')))
    key = lambda t: next(k for k in comp if k.startswith(t + '::'))
    k = key('เสือดาว')
    pop(k); ok('first word opened: its parts', ev(ROWS), ['เสือ', 'ดาว']); o = ev(ORDER); print('    ', o)
    ok('after the classifier and the tones', o.index('pop-clf') < o.index('pop-tones') == o.index('pop-words') - 1, True)
    ok('heading', ev("document.querySelector('#word-modal .pop-words .tones-head').innerText.toLowerCase()"), 'word by word')
    ok('nothing wider than the dialog', ev("(b => b.scrollWidth - b.clientWidth)(document.getElementById('word-modal-body'))"), 0)
    shot(ws, os.path.expanduser(f'~/snap/chromium/common/learnthai-shots-out/wp-{tag}.png'))
    js(ws, "document.querySelector('#word-modal .pop-words').scrollIntoView({ block: 'center' })"); time.sleep(.3)
    shot(ws, os.path.expanduser(f'~/snap/chromium/common/learnthai-shots-out/wp-{tag}-list.png'))
    js(ws, "document.querySelectorAll('#word-modal .pw-open')[1].click()"); time.sleep(.5); ok('a part opens', ev(TOP), 'ดาว')
    js(ws, "document.getElementById('word-modal-back').click()"); time.sleep(.5); ok('‹ comes back, parts and all', [ev(TOP), ev(ROWS)], ['เสือดาว', ['เสือ', 'ดาว']]); o = ev(ORDER); ok('still under the tones', o.index('pop-words') - o.index('pop-tones'), 1)
    ok('once', ev("document.querySelectorAll('#word-modal .pop-words').length"), 1)
    shut(); ok('✕ closes', ev(HID), True)
    for name, out in [('Escape', "(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))"), ('backdrop', "document.querySelector('#word-modal .modal-backdrop').click()")]:
        pop(k); js(ws, "document.querySelectorAll('#word-modal .pw-open')[0].click()"); time.sleep(.4); js(ws, out); time.sleep(.4); ok(f'{name} from a part closes it all', ev(HID), True)
    pop(key('กฎลูกโซ่')); ok('three parts', ev(ROWS), ['กฎ', 'ลูก', 'โซ่']); shut()
    pop('ไม่ดี::not good / bad'); ok("a card's own words", ev(ROWS), ['ไม่', 'ดี']); shut()
    pop(comp[k][1]); ok('a plain word: none', ev(ROWS), []); shut()
    ok('no script errors', ev('window.__errs || []'), [])
    print(len(bad), 'failed', bad)
finally: proc.terminate()
''')
