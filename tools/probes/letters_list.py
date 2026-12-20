"""Alphabet → Letters' Blocks | List (2026-12-20): each set as a list: its rows and headings, nothing over the page's
width, the letter opening its dialog and each way out landing back on the list, the bookmark and the speaker; Blocks
again as it was; the choice kept over a reload. Screenshots a set.
  python3 tools/probes/letters_list.py [390x664] [theme] [textSize]"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9536').replace('learnthai-gr', 'learnthai-ll').replace("learnthai-shots-out/gr'", "learnthai-shots-out/ll'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    def boot(set_, layout='list'):
        js(ws, "localStorage.setItem('learnthai:v1', JSON.stringify({settings:{muted:false, theme:'" + theme + "', textSize:" + ts + "},prefs:{setupDone:true, alphaSet:'" + set_ + "', alphaPage:'letters'" + (", alphaLayout:'" + layout + "'" if layout else '') + "},settingsMigrations:['text-size-larger']})); location.reload()"); time.sleep(3)
        js(ws, "(document.querySelector('.tabs [data-view=alphabet]') || document.querySelector('.more-item[data-view=alphabet]')).click()"); time.sleep(1)
    M = """(() => { const t = document.getElementById('alpha-rows'); const d = document.documentElement; const vis = id => !document.getElementById(id).hidden;
      const rows = [...t.querySelectorAll('tr[data-key]')]; const r0 = rows[0]; const b = e => { const x = e.getBoundingClientRect(); return [x.left, x.top, x.width, x.height].map(Math.round).join(',') };
      return JSON.stringify({ shown: ['alpha-rows', 'alpha-grid', 'alpha-vowels', 'alpha-glyphs', 'alpha-list'].filter(vis), checked: document.querySelector('#alpha-layout [aria-checked=true]').dataset.alphaLayout, sw: b(document.getElementById('alpha-layout')),
        rows: rows.length, heads: [...t.querySelectorAll('.wl-topic')].map(e => e.innerText), wide: d.scrollWidth - innerWidth, panel: !document.getElementById('alpha-panel').hidden,
        first: r0 && r0.innerText.replace(/\\n/g, ' | '), row: r0 && b(r0), tools: r0 && [...r0.querySelectorAll('button')].map(x => x.className.split(' ')[0] + ' ' + b(x)),
        cut: rows.filter(r => [...r.children].some(c => c.scrollWidth > c.clientWidth + 1)).length }) })()"""
    OPEN = "(() => { const m = document.getElementById('word-modal'); return !!m && !m.hidden && (m.open !== false) && m.getClientRects().length > 0 })()"
    for set_ in ('consonants', 'vowels', 'symbols', 'digits'):
        boot(set_); print(set_, js(ws, M)); shot(ws, f'{O}/ll-{tag}-{set_}.png')
        for way in ('close', 'escape'):
            js(ws, "document.querySelector('#alpha-rows tr[data-key] .col-thai').click()"); time.sleep(.6)
            was = js(ws, OPEN); head_ = js(ws, "document.getElementById('word-modal-tr')?.innerText")
            if way == 'close': js(ws, "document.getElementById('word-modal-close').click()")
            else: js(ws, "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))")
            time.sleep(.5); print('  dialog', way, '| opened:', was, head_, '| closed:', not js(ws, OPEN), '| list still shown:', js(ws, "!document.getElementById('alpha-rows').hidden"))
        js(ws, "document.querySelector('#alpha-rows tr[data-key] .col-translit').click()"); time.sleep(.5); print('  its name opens it too:', js(ws, OPEN)); js(ws, "document.getElementById('word-modal-close').click()"); time.sleep(.4)
        time.sleep(3); js(ws, "window.__plays.length = 0; document.querySelector('#alpha-rows tr[data-key] .row-speak').click()"); time.sleep(.25); lit = js(ws, "document.querySelector('#alpha-rows tr[data-key] .row-speak').classList.contains('playing')"); time.sleep(1.2); print('  speaker: lit', lit, '| plays', js(ws, 'window.__plays.length'))
        js(ws, "document.querySelector('#alpha-rows tr[data-key] .alpha-save').click()"); time.sleep(.5)
        print('  bookmark:', js(ws, "JSON.stringify([document.querySelector('#alpha-rows tr[data-key] .alpha-save').className, (JSON.parse(localStorage['learnthai:v1']).alphaLists || []).map(l => l.name + ':' + l.letters.length)])"))
        js(ws, "document.querySelector('[data-alpha-layout=blocks]').click()"); time.sleep(.6); print('  blocks:', json.loads(js(ws, M))['shown'], '| pref', js(ws, "JSON.parse(localStorage['learnthai:v1']).prefs.alphaLayout"))
        js(ws, "document.querySelector('[data-alpha-layout=list]').click()"); time.sleep(.4)
    # one of your own lists: the letter just saved, across sets; taken out, its row fades
    lid = js(ws, "JSON.parse(localStorage['learnthai:v1']).alphaLists[0].id")
    js(ws, "(() => { const s = JSON.parse(localStorage['learnthai:v1']); s.prefs.alphaSet = 'list:" + lid + "'; s.alphaLists[0].letters.push('x'); s.alphaLists[0].letters.pop(); localStorage['learnthai:v1'] = JSON.stringify(s); location.reload() })()"); time.sleep(3)
    js(ws, "(document.querySelector('.tabs [data-view=alphabet]') || document.querySelector('.more-item[data-view=alphabet]')).click()"); time.sleep(1)
    print('own list', js(ws, M), '| kept over a reload:', js(ws, "JSON.parse(localStorage['learnthai:v1']).prefs.alphaLayout")); shot(ws, f'{O}/ll-{tag}-own.png')
    js(ws, "document.querySelector('#alpha-rows tr[data-key] .alpha-save').click()"); time.sleep(.5); print('  taken out:', js(ws, "document.querySelector('#alpha-rows tr[data-key]').className"))
    for page in ('cards', 'write', 'quiz', 'learn', 'letters'):
        js(ws, f"document.querySelector('[data-alpha-page={page}]').click()"); time.sleep(.8); print('  page', page, '| rows shown:', js(ws, "document.getElementById('alpha-rows').getClientRects().length > 0"), '| switch shown:', js(ws, "document.getElementById('alpha-layout').getClientRects().length > 0"))
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
