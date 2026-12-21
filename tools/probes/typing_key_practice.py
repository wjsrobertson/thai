"""A key's practice from Typing's Keys page is Keys' own (2026-12-21): no choice button over it, the saved page stays
Keys; the switch's Keys drops it, and so does leaving Typing (back at Keys on return); its end offers Back to Keys
and Again, never "Back to <the choice>"; Back to Keys lands on Keys with the key still chosen. Type afterwards is a
round of the choice, its button there.
  python3 tools/probes/typing_key_practice.py [390x664] [theme] [textSize]"""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9542').replace('learnthai-gr', 'learnthai-tkp').replace("learnthai-shots-out/gr'", "learnthai-shots-out/tkp'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    bad = 0
    def check(name, ok, got=''):
        global bad
        bad += not ok; print('ok ' if ok else 'BAD', name, '' if ok else got)
    SW = "[...[...document.querySelectorAll('.page-switch')].find(x => x.getClientRects().length).querySelectorAll('.seg-btn')]"
    def seg(name): js(ws, SW + f".find(b => /{name}/.test(b.innerText)).click()"); time.sleep(.6)
    S = """(() => { const vis = (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; };
      return JSON.stringify({ keys: vis('#ty-keys-page'), lesson: vis('#ty-lesson'), done: vis('#ty-done'), topic: vis('#deck-button'), name: document.querySelector('#ty-lname').innerText,
        on: """ + SW + """.find(b => b.getAttribute('aria-checked') === 'true').innerText.trim(), pref: JSON.parse(localStorage.getItem('learnthai:v1')).prefs.typingPage || null,
        detail: vis('.ty-key-detail'), acts: [...document.querySelectorAll('#ty-done .ty-acts button')].map(b => b.innerText), errs: __errs }); })()"""
    def st(): return json.loads(js(ws, S))
    def practise():
        js(ws, "document.querySelectorAll('.ty-layer-box')[0].querySelectorAll('.ty-keys button')[15].click()"); time.sleep(.4)
        js(ws, "document.querySelector('.ty-key-detail .ty-go').click()"); time.sleep(.6)
    def finish():
        for _ in range(60):
            if st()['done']: return
            js(ws, "(() => { const b = document.querySelector('#ty-box'); b.value = document.querySelector('#ty-word').textContent; b.dispatchEvent(new Event('input', { bubbles: true })); })()"); time.sleep(.5)
    js(ws, "(document.querySelector('.tabs [data-view=typing]') || document.querySelector('.more-item[data-view=typing]')).click()"); time.sleep(.8)
    seg('Keys'); practise(); m = st(); shot(ws, f'{O}/{tag}-practice.png')
    check('practice: the round, no choice button, the page saved still Keys', m['lesson'] and not m['topic'] and m['pref'] == 'keys' and m['name'].startswith('Practise') and m['on'] == 'Type', m)
    seg('Type'); m = st(); check('Type tapped in the practice: it stays', m['lesson'] and not m['topic'] and m['pref'] == 'keys', m)
    seg('Keys'); m = st(); check('Keys tapped: back at Keys', m['keys'] and not m['lesson'] and m['on'] == 'Keys', m)
    seg('Type'); m = st(); check('then Type: a round of the choice, its button there', m['lesson'] and m['topic'] and not m['name'] and m['pref'] == 'type', m)
    seg('Keys'); practise()
    js(ws, "(document.querySelector('.tabs [data-view=home]') || document.querySelector('[data-view=home]')).click()"); time.sleep(.8)
    js(ws, "(document.querySelector('.tabs [data-view=typing]') || document.querySelector('.more-item[data-view=typing]')).click()"); time.sleep(.8)
    m = st(); check('left for Home and back: at Keys, the practice gone', m['keys'] and not m['lesson'] and not m['done'] and m['on'] == 'Keys', m)
    practise(); finish(); m = st(); shot(ws, f'{O}/{tag}-done.png')
    check('the end: Back to Keys and Again, no choice', m['done'] and not m['topic'] and 'Back to Keys' in m['acts'] and 'Again' in m['acts'] and len([a for a in m['acts'] if a.startswith('Back to')]) == 1, m)
    js(ws, "[...document.querySelectorAll('#ty-done .ty-acts button')].find(b => b.innerText === 'Again').click()"); time.sleep(.6)
    m = st(); check('Again: the same practice', m['lesson'] and not m['topic'] and m['name'].startswith('Practise') and m['pref'] == 'keys', m)
    finish()
    js(ws, "[...document.querySelectorAll('#ty-done .ty-acts button')].find(b => b.innerText === 'Back to Keys').click()"); time.sleep(.6)
    m = st(); shot(ws, f'{O}/{tag}-back.png')
    check('Back to Keys: Keys, the key still chosen', m['keys'] and not m['done'] and m['detail'] and m['on'] == 'Keys' and not m['errs'], m)
    print('BAD' if bad else 'all ok')
finally:
    proc.terminate()
''')
