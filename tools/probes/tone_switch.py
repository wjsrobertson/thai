"""Tones' Read and Listen: switching kind keeps the word (2026-12-20). For each of N words, each kind in turn and back:
what's said (the card's speaker), the word shown, the question and the answers. KEPT or NEW a switch.
  python3 tools/probes/tone_switch.py [390x664] [theme] [textSize] [N]"""
import os, sys
N = int(sys.argv[4]) if len(sys.argv) > 4 else 4
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9538').replace('learnthai-gr', 'learnthai-ts').replace("learnthai-shots-out/gr'", "learnthai-shots-out/ts'")
exec(head + r'''
    def go(s, w=.5):
        m = js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 'MISSING'; e.click(); return ''; }})()"); time.sleep(w)
        if m: print(m, s)
    S = """(() => JSON.stringify({ mode: document.querySelector('#tl-modes [aria-checked=true]').innerText, say: document.getElementById('tl-play').dataset.say, shown: document.getElementById('tl-th').innerText,
      ask: document.getElementById('tl-score').innerText, opts: [...document.getElementById('tl-answers').children].map(b => b.innerText.replace(/\\n/g, ' ')).join(' / '), locked: document.getElementById('tl-answers').classList.contains('locked') }))()"""
    js(ws, "(document.querySelector('.tabs [data-view=tones]') || document.querySelector('.more-item[data-view=tones]')).click()"); time.sleep(1)
    kept = new = 0
    for page, order in (('read', (1, 2, 3, 2, 1, 3, 1)), ('listen', (2, 3, 1, 2, 1, 3, 2))):
        go(f'[data-tone-page={page}]', 1)
        for n in range(N):
            go(f'#tl-modes .seg-btn:nth-child({order[0]})', .5); go('#tl-answers .learn-pill:nth-child(1)', .2); go('#tl-next', .5)  # a fresh word in the first kind
            a = json.loads(js(ws, S)); print(page, n, '|', a['mode'], '|', a['say'], '|', a['shown'], '|', a['ask'], '|', a['opts'])
            for k in order[1:]:
                go(f'#tl-modes .seg-btn:nth-child({k})', .5); b = json.loads(js(ws, S))
                same = a['say'] in (b['say'], *b['opts'].split(' / ')) or any(o.split(' ')[0] == a['say'] for o in b['opts'].split(' / ')) or b['say'] in a['opts']
                kept += same; new += not same
                print('    →', b['mode'], '|', b['say'], '|', b['shown'], '|', b['ask'], '|', b['opts'][:90], '|', 'KEPT' if same else 'NEW', 'LOCKED' if b['locked'] else '')
                a = b
    print('kept', kept, 'new', new, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
