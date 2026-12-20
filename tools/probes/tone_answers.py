"""The answers' Thai words, sized to their buttons (fitAnswerWords, 2026-12-20): Tones' Read and Listen, Which word, and
the Alphabet's Quiz, N questions each: how many answers, the words' size, whether any is cut or within 8 of its
button's sides, and whether the card or answers move on answering. Screenshots of each count of answers.
  python3 tools/probes/tone_answers.py 390x664 [theme] [textSize] [N]"""
import os, sys
N = int(sys.argv[4]) if len(sys.argv) > 4 else 30
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9534').replace('learnthai-gr', 'learnthai-ta').replace("learnthai-shots-out/gr'", "learnthai-shots-out/ta'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    def go(s, w=.5):
        m = js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 'MISSING'; e.click(); return ''; }})()"); time.sleep(w)
        if m: print(m, s)
    M = """((id) => { const ans = document.getElementById(id); const r = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(',') }; const d = document.documentElement;
      return JSON.stringify({ n: ans.children.length, ans: r(ans), card: r(ans.previousElementSibling), over: d.scrollHeight - d.clientHeight, wide: d.scrollWidth - innerWidth,
        px: [...new Set([...ans.querySelectorAll('.tl-opt-th')].map(w => getComputedStyle(w).fontSize))].join('/'),
        bad: [...ans.children].filter(b => { const w = b.querySelector('.tl-opt-th'); if (!w) return false; const p = b.getBoundingClientRect(), x = w.getBoundingClientRect(), u = b.querySelector('.tl-opt-en').getBoundingClientRect();
          return x.left < p.left + 8 || x.right > p.right - 8 || x.top < p.top + 2 || u.bottom > p.bottom - 2 || b.scrollHeight > b.clientHeight + 1; }).map(b => b.innerText.replace(/\\n/g, ' ')),
        words: [...ans.children].map(b => b.innerText.replace(/\\n/g, ' ')).join(' / ') }); })"""
    def run(name, id, nxt):
        seen = {}
        for i in range(N):
            a = json.loads(js(ws, M + f"('{id}')")); go(f'#{id} .learn-pill:nth-child(1)', .15); b = json.loads(js(ws, M + f"('{id}')"))
            flags = (['BAD ' + ', '.join(a['bad'] + b['bad'])] if a['bad'] or b['bad'] else []) + (['MOVED'] if (a['ans'], a['card'], a['px']) != (b['ans'], b['card'], b['px']) else []) + (['OVER'] if a['over'] > 0 or a['wide'] > 0 else [])
            k = (a['n'], a['px'])
            if k not in seen or flags: print(name, a['n'], 'answers', a['px'], '|', a['words'], '->', b['words'], *flags)
            if a['n'] not in [x[0] for x in seen]: shot(ws, f"{O}/ta-{tag}-{name}-{a['n']}.png")
            seen[k] = seen.get(k, 0) + 1
            go(nxt, .15)
        print(name, 'sizes by answers:', sorted(seen.items()))
    js(ws, "(document.querySelector('.tabs [data-view=tones]') || document.querySelector('.more-item[data-view=tones]')).click()"); time.sleep(1)
    for page in ('read', 'listen'):
        go(f'[data-tone-page={page}]', 1); go('#tl-modes .seg-btn:nth-child(3)', 1); run(page, 'tl-answers', '#tl-next')
    js(ws, "(document.querySelector('.tabs [data-view=alphabet]') || document.querySelector('.more-item[data-view=alphabet]')).click()"); time.sleep(1)
    go('[data-alpha-page=quiz]', 1.5)
    for n in range(8):
        go('#deck-button', .4); go(f'#grammar-menu .alpha-set-item:nth-child({n + 1})', .9)
        if js(ws, "!!document.querySelector('#aq-answers .tl-opt-th')"): run(f'alphabet{n}', 'aq-answers', '#aq-next')
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
