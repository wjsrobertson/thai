"""Stories → Listen and Build: the lines' ‹ › each side of their bar (2026-12-20, the user's request). They move a
line at a time, stop at the ends (hidden, the bar not moving), match the stories' arrows above in size and column,
and nothing runs past the screen's side. Run: python3 tools/probes/story_lines.py [390x664] [dark] [0]."""
import os
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
head = open(os.path.join(REPO, 'tools/probes/_head.py')).read().replace('os.path.abspath(__file__)', repr(os.path.abspath(__file__)))
exec(head.split("    def fit(")[0].replace('9421', '9551').replace('learnthai-gr', 'learnthai-sl') + r'''
    time.sleep(2); O = os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/sl'); os.makedirs(O, exist_ok=True); bad = 0
    Q = """(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
      const row = document.querySelector('.sp-lines'), a = [...row.querySelectorAll('.sp-nav')], s = [...document.querySelectorAll('.sp-head .sp-nav')];
      return JSON.stringify({ where: document.querySelector('.sp-line-where').innerText, off: a.map((b) => b.disabled), line: a.map(r), story: s.map(r), dots: r(row.querySelector('.sp-dots')),
        n: row.querySelectorAll('.sp-dot').length, now: [...row.querySelectorAll('.sp-dot')].findIndex((d) => d.classList.contains('now')), over: document.documentElement.scrollWidth > innerWidth }); })()"""
    for page in ['listen', 'build']:
        js(ws, "document.querySelector('.tabs [data-view=stories]').click()"); time.sleep(.8)
        js(ws, f"document.querySelector('.story-switch [data-story-page={page}]').click()"); time.sleep(1.2)
        m = json.loads(js(ws, Q)); first = m; n = m['n']
        ok = m['off'] == [True, False] and m['now'] == 0 and not m['over'] and all(b[2] == 44 and b[3] == 44 for b in m['line']) \
            and [b[0] for b in m['line']] == [b[0] for b in m['story']] and m['line'][0][1] >= m['story'][0][1] + m['story'][0][3]
        bad += not ok; print('ok ' if ok else 'BAD', page, 'first', m)
        st = json.loads(js(ws, "JSON.stringify([...document.querySelectorAll('.sp-head .sp-nav')].map((b) => b.disabled))"))
        js(ws, "document.querySelectorAll('.sp-head .sp-nav')[1].click()"); time.sleep(.6)
        st2 = json.loads(js(ws, "JSON.stringify([...document.querySelectorAll('.sp-head .sp-nav')].map((b) => b.disabled))"))
        js(ws, "document.querySelectorAll('.sp-head .sp-nav')[0].click()"); time.sleep(.6)
        w = js(ws, "document.querySelector('.sp-where').innerText")
        ok = st == [True, False] and st2 == [False, False] and w.startswith('Story 1 of'); bad += not ok
        print('ok ' if ok else 'BAD', page, 'story 1 has no back', st, st2, w)
        if page == 'listen': shot(ws, O + f'/{tag}-first.png')
        for i in range(1, n):
            js(ws, "document.querySelectorAll('.sp-lines .sp-nav')[1].click()"); time.sleep(.5)
        m = json.loads(js(ws, Q)); ok = m['now'] == n - 1 and m['off'] == [False, True] and m['dots'] == first['dots'] and m['where'].startswith(f'Line {n} of')
        bad += not ok; print('ok ' if ok else 'BAD', page, 'last', m['where'], m['off'], m['now'])
        js(ws, "document.querySelectorAll('.sp-lines .sp-nav')[0].click()"); time.sleep(.5)
        m = json.loads(js(ws, Q)); ok = m['now'] == n - 2 and m['off'] == [False, False]
        bad += not ok; print('ok ' if ok else 'BAD', page, 'back one', m['where'], m['off'])
        if page == 'listen': shot(ws, O + f'/{tag}-mid.png')
    print('bad', bad, '| errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
