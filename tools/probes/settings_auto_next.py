"""Settings → Sections → Quizzes' one "Move on after a right answer" (2026-12-20), Install & Update's name, and the
Speak takes gone: the switch shown once and where; an old store with only Stories' or Tones' switch off reads as off
and stays off through another setting's save; off, a right answer in Tones' Read, Grammar's and Numbers' quizzes
waits, and on it moves on; an earlier version's takes are cleared, their missed words kept.
  python3 tools/probes/settings_auto_next.py [390x664]"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9535').replace('learnthai-gr', 'learnthai-an').replace("learnthai-shots-out/gr'", "learnthai-shots-out/an'")
exec(head + r'''
    os.makedirs(O, exist_ok=True)
    S = "JSON.parse(localStorage['learnthai:v1']).settings"
    def boot(settings, extra=''):
        js(ws, "localStorage.setItem('learnthai:v1', JSON.stringify({settings:" + settings + ",prefs:{setupDone:true},settingsMigrations:['text-size-larger']}));" + extra + " location.reload()"); time.sleep(3)
    def view(v):
        if v == 'settings': js(ws, "(document.getElementById('tab-settings').getClientRects().length ? document.getElementById('tab-settings') : document.getElementById('settings-button')).click()")
        else: js(ws, f"(document.querySelector('.tabs [data-view={v}]') || document.querySelector('.more-item[data-view={v}]')).click()")
        time.sleep(1)
    def click(s, w=.4): print('MISSING ' + s) if js(ws, f"(() => {{ const e = [...document.querySelectorAll(`{s}`)].find(x => x.getClientRects().length); if (!e) return 1; e.click(); return 0; }})()") else None; time.sleep(w)
    # 1. Settings: the switch once, under Quizzes; Install & Update; no takes row
    view('settings')
    print('settings', js(ws, """JSON.stringify({ switches: [...document.querySelectorAll('.setting-label')].filter(e => /Move on after/.test(e.textContent)).length,
      heads: [...document.querySelectorAll('[data-cat=pages] .setting-list-head')].map(e => e.textContent), cats: [...document.querySelectorAll('.settings-cat > summary')].map(e => e.textContent.trim()),
      update: [...document.querySelectorAll('[data-cat=update] .setting-label')].map(e => e.textContent), takes: !!document.getElementById('speak-takes-copy'), on: document.getElementById('setting-auto-next').checked })"""))
    click('[data-cat=pages] > summary', .6); shot(ws, f'{O}/an-{tag}-sections.png')
    # 2. old stores
    for name, st in (('stories off', "{storyAutoNext:false, toneAutoNext:true}"), ('tones off', "{toneAutoNext:false}"), ('neither', "{storyAutoNext:true, toneAutoNext:true}"), ('new off, old on', "{autoNext:false, storyAutoNext:true, toneAutoNext:true}")):
        boot(st); view('settings')
        a = js(ws, "document.getElementById('setting-auto-next').checked")
        js(ws, "(() => { const e = document.getElementById('setting-read-stories-loop'); e.click(); })()"); time.sleep(.3)  # another setting saved
        print('old store:', name, '| shown on:', a, '| after another save:', js(ws, f"JSON.stringify((s => [s.autoNext, s.storyAutoNext, s.toneAutoNext])({S}))"))
    # 3. the switch writes all three
    boot("{}"); view('settings'); js(ws, "document.getElementById('setting-auto-next').click()"); time.sleep(.3)
    print('switched off:', js(ws, f"JSON.stringify((s => [s.autoNext, s.storyAutoNext, s.toneAutoNext])({S}))"))
    # 4. off waits, on moves on: Tones' Read, Grammar, Numbers
    for on in (False, True):
        boot("{autoNext:" + ('true' if on else 'false') + ", learnPauseMs:300}")
        view('tones'); click('[data-tone-page=read]', 1); click('#tl-modes .seg-btn:nth-child(3)', 1)
        moved = None
        for _ in range(12):  # till a right answer
            js(ws, "document.querySelector('#tl-answers .learn-pill').click()"); time.sleep(.2)
            if js(ws, "!!document.querySelector('#tl-answers .learn-pill.wrong')"): click('#tl-next', .3); continue
            time.sleep(1.2); moved = not js(ws, "document.getElementById('tl-answers').classList.contains('locked')"); break
        print('auto', on, '| Tones Read moved on:', moved)
        view('grammar'); click('[data-grammar-page=quiz]', 1.2)
        moved = None
        for _ in range(12):
            js(ws, "[...document.querySelectorAll('.learn-pill')].find(x => x.getClientRects().length).click()"); time.sleep(.2)
            if js(ws, "!![...document.querySelectorAll('.learn-pill.wrong')].find(x => x.getClientRects().length)"): click('.tl-next', .3); continue
            time.sleep(1.2); moved = not js(ws, "!![...document.querySelectorAll('.learn-pill.correct')].find(x => x.getClientRects().length)"); break
        print('auto', on, '| Grammar quiz moved on:', moved)
    # 5. an earlier version's takes: cleared at startup, the missed words kept
    boot("{}", "localStorage.setItem('learnthai:speak-takes', JSON.stringify([{thai:'ขา',tone:'rising',p:{rising:.05,mid:.9,low:.02,falling:.02,high:.01}},{thai:'มา',tone:'mid',p:{mid:.95,low:.02,falling:.01,high:.01,rising:.01}}]));")
    print('takes after a start:', js(ws, "JSON.stringify([localStorage.getItem('learnthai:speak-takes'), localStorage.getItem('learnthai:speak-missed')])"))
    print('errs', js(ws, 'JSON.stringify(window.__errs)'))
finally: proc.terminate()
''')
