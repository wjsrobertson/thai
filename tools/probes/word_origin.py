"""Where a word comes from, at the foot of its dialog (originSection, 2026-12-29): on the first word opened, before
data/etymology.json is in, and after; the right one of a spelling's cards; none on a word with no origin, or a phrase;
kept by ‹; and the credit in Settings.
Needs the server on :8765. Run: python3 tools/probes/word_origin.py [390x664] [dark] [0]."""
import os, sys, zlib
P = 9990 + zlib.crc32(' '.join(sys.argv[1:]).encode()) % 40
head = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
exec(head.replace('9421', str(P)).replace('learnthai-gr', f'learnthai-wo{P}') + r'''
    bad = []
    def ok(n, got, want):
        print('ok  ' if got == want else 'FAIL', n, '' if got == want else f'got {got!r} want {want!r}')
        if got != want: bad.append(n)
    def ev(x): return json.loads(js(ws, f'JSON.stringify({x})') or 'null')
    def pop(k): js(ws, f"(async () => {{ const W = await import('./app/word-dialog.js'); const {{ state }} = await import('./app/state.js'); W.showWordPop(document.body, state.cardIndex.get({json.dumps(k)}).card) }})()"); time.sleep(.8)
    LINE = "[...document.querySelectorAll('#word-modal .pop-origin p')].map(e => e.textContent)"
    LAST = "document.getElementById('word-modal-body').lastElementChild.className"
    def shut(): js(ws, "document.getElementById('word-modal-close').click()"); time.sleep(.3)
    here = os.path.dirname(os.path.abspath(__file__))
    app = json.load(open(os.path.join(here, '../../data/etymology.json')))
    spec = json.load(open(os.path.join(here, '../specs/etymology.json')))
    key = lambda t, has='': next(k for k in app if k.startswith(t + '::') and has in k)
    k = key('ประธานาธิบดี')
    pop(k); ok('first word opened: its origin', ev(LINE), [app[k]]); ok('at the foot', ev(LAST), 'pop-origin')
    ok('nothing wider than the dialog', ev("(b => b.scrollWidth - b.clientWidth)(document.getElementById('word-modal-body'))"), 0)
    ok('its Thai plays', ev("[...document.querySelectorAll('#word-modal .pop-origin .say')].map(e => e.textContent)"), ['ประธาน', 'อธิบดี'])
    js(ws, "document.querySelector('#word-modal .pop-origin').scrollIntoView({ block: 'end' })"); time.sleep(.4)
    shot(ws, os.path.expanduser(f'~/snap/chromium/common/learnthai-shots-out/wo-{tag}.png'))
    shut()
    for t, has in [('บน', 'on /'), ('บน', 'vow'), ('ทาง', 'way /'), ('ไทย', '')]:
        ks = [x for x in app if x.startswith(t + '::') and has in x]
        if ks: pop(ks[0]); ok(f'{ks[0]}', ev(LINE), [app[ks[0]]]); shut()
    pop(key('บน', 'vow')); js(ws, "document.querySelector('#word-modal .pop-origin').scrollIntoView({ block: 'end' })"); time.sleep(.4)
    shot(ws, os.path.expanduser(f'~/snap/chromium/common/learnthai-shots-out/wo-{tag}-2.png')); shut()
    for s in ('unknown', 'partial'):
        x = next(k for k, e in spec.items() if e['sure'] == s); pop(x); ok(f'{s} ({x}): none', ev(LINE), []); shut()
    comp = json.load(open(os.path.join(here, '../../data/compounds.json')))
    c = next(c for c, p in comp.items() if p[0] in app and c not in app)
    pop(c); js(ws, "document.querySelectorAll('#word-modal .pw-open')[0].click()"); time.sleep(.5); ok(f'a part of {c}', ev(LINE), [app[comp[c][0]]])
    js(ws, "document.getElementById('word-modal-back').click()"); time.sleep(.5); ok('‹ back to it', ev(LINE), []); shut()
    ok('credited', ev("/Word origins:.*Wiktionary.*CC BY-SA 4.0/.test(document.querySelector('.settings-page, #settings, body').textContent)"), True)
    ok('no script errors', ev('window.__errs || []'), [])
    print(len(bad), 'failed', bad)
finally: proc.terminate()
''')
