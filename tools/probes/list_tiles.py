"""A list of your own letters (Alphabet → Letters): each tile's text against its tile, long vowels above all (เออะ,
เอียะ: fitListTiles, 2026-12-20). Prints each tile's font size, its text's width and the tile's, and CUT if the text
is wider than the tile.
  python3 tools/probes/list_tiles.py 390x844 [theme] [textSize] [key,key…]"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9540').replace('learnthai-gr', 'learnthai-lt').replace("learnthai-shots-out/gr'", "learnthai-shots-out/lt'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    V = ['อึ', 'อือ', 'เอะ', 'เออะ', 'เออ', 'เอิ', 'เอียะ', 'เอีย', 'เอือะ', 'เอือ', 'เอาะ', 'อัวะ', 'อัว', 'แอะ', 'โอะ', 'เอา', 'อำ', 'ไอ', 'ใอ', 'ฤๅ', 'ฦๅ']
    keys = [f'abc:vowels:{v}' for v in V] + ['abc:ก', 'abc:ฐ', 'abc:ฒ'] + (sys.argv[4].split(',') if len(sys.argv) > 4 else [])  # more keys: a set's wide ones
    js(ws, "(() => { const s = JSON.parse(localStorage['learnthai:v1']); s.alphaLists = [{ id: 'p1', name: 'Current vowels', letters: " + json.dumps(keys, ensure_ascii=False) + " }]; s.prefs.alphaSet = 'list:p1'; localStorage['learnthai:v1'] = JSON.stringify(s); location.reload(); })()"); time.sleep(3)
    js(ws, "(document.querySelector('.tabs [data-view=alphabet]') || document.querySelector('.more-item[data-view=alphabet]')).click()"); time.sleep(1)
    js(ws, "document.querySelector('[data-alpha-page=letters]')?.click()"); time.sleep(1.5)
    print(js(ws, """(() => { const out = [...document.querySelectorAll('#alpha-list .letter-tile')].map(t => { const r = document.createRange(); r.selectNodeContents(t); const w = r.getBoundingClientRect().width, b = t.getBoundingClientRect();
      return `${t.textContent} ${getComputedStyle(t).fontSize} text ${w.toFixed(1)} of ${b.width.toFixed(1)}${t.classList.contains('long') ? ' long' : ''}${w > b.width - 2 ? ' CUT' : ''}`; });
      const d = document.documentElement; return out.join('\\n') + `\\nwide ${d.scrollWidth - innerWidth} errs ${JSON.stringify(window.__errs)}`; })()"""))
    shot(ws, f'{O}/lt-{tag}.png'); print(f'{O}/lt-{tag}.png')
finally: proc.terminate()
''')
