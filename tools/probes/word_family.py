"""The word family web (app/word-family.js, 2026-12-30) at a size, theme and text size: any word off it or over another, over
one word in STEP; how tall it gets and how long one takes to open; and screenshots in learnthai-shots-out/wf.
Its own server. Run: python3 tools/probes/word_family.py [390x664] [dark] [0] [STEP]; several can run at once."""
import base64, os, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [os.path.join(ROOT, 'tools/tests'), os.path.join(ROOT, 'tools')]
import app, browser  # noqa: E402
size, theme, ts, step = (sys.argv[1:] + ['390x664', 'dark', '0', '8'][len(sys.argv) - 1:])[:4]
OUT = os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/wf'); os.makedirs(OUT, exist_ok=True)
server, url = browser.serve()
with browser.App(url, size=size, theme=theme, store={'settings': {'devFeatures': True, 'textSize': int(ts)}}) as a:
    a.ev(app.USED); a.ev('loadFamilies()')
    t = time.time(); bad = a.ev(app.WEB_CLASHES.replace('START', '0').replace('STEP', step))
    print(size, theme, ts, f'{time.time() - t:.1f} s; clashes:', bad)
    def shot(n): time.sleep(.3); open(f'{OUT}/{n}-{size}-{theme}-{ts}.png', 'wb').write(base64.b64decode(a.ws.call('Page.captureScreenshot')['data']))
    key = lambda w: a.ev(f"[...Object.entries(compoundParts), ...Object.entries(links)].flatMap(([k, p]) => [k, ...p]).find((k) => k.startsWith('{w}' + ('{w}'.includes('::') ? '' : '::')))")
    for n, w in (('root', 'ใจ'), ('leaf', 'ใจดี'), ('both', 'รถไฟ'), ('linked', 'รถเมล์'), ('sense', 'เขา::hill / mountain')):
        a.ev(f'showFamilyPop({key(w)!r})'); shot(n)
        print('  ', n, a.ev("[els.wordModalEn.textContent, document.querySelector('.wf-web').offsetHeight, els.wordModalBody.clientHeight, els.wordModalBody.scrollWidth - els.wordModalBody.clientWidth].join(' | ')"))
    a.ev(f'showFamilyPop({key("ใจ")!r})'); a.js("[...document.querySelectorAll('.pop-words')].at(-1).scrollIntoView()"); shot('list')
    for n, w in (('entry-root', 'ใจ'), ('entry-leaf', 'ใจดี'), ('entry-chips', 'รถเมล์'), ('entry-long', 'เครื่อง')):
        a.ev("hideWordPop()"); a.ev(f'showWordPop(null, state.cardIndex.get({key(w)!r}).card)'); time.sleep(.2)
        a.js("document.querySelector('.pop-family').scrollIntoView({ block: 'center' })"); shot(n)
    a.ev("hideWordPop()"); t = time.time(); print('   small webs, clashes:', a.ev(app.small_clashes(int(step))), f'{time.time() - t:.1f} s')
    a.ev("hideWordPop(); goTo('vocab')"); a.js("document.querySelector('#vocab-family-panel').scrollIntoView({ block: 'center' })"); shot('vocab')
    a.js("document.querySelector('#vocab-family-panel').click()"); shot('families')
    a.js("document.querySelector('#vocab-family-more').click(); document.querySelectorAll('.wf-page-head')[1].scrollIntoView({ block: 'center' })"); shot('families-all')
    for n, q in (('search-word', 'interested'), ('search-root', 'nam')):
        a.ev(f"els.vocabFamilySearch.value = '{q}'; renderVocabFamilies(); window.scrollTo(0, 0)"); shot(n)
    print('   ms, picks and a search:', a.ev("(() => { const t = performance.now(); els.vocabFamilySearch.value = ''; renderVocabFamilies(); const u = performance.now(); els.vocabFamilySearch.value = 'nam'; renderVocabFamilies(); return [u - t, performance.now() - u].map(Math.round).join(', '); })()"))
    print('   sideways:', a.js('document.documentElement.scrollWidth - innerWidth'))
    print('   opening ใจ, ms:', a.ev(f"(() => {{ const t = performance.now(); showFamilyPop({key('ใจ')!r}); return Math.round(performance.now() - t); }})()"), 'errors', a.js('JSON.stringify(__errs)'))
