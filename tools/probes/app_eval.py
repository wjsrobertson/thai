"""Run one expression inside app.js's module scope, headless, and print what it returns (2026-12-19). Needs
tools/debug_serve.py on :8770.
  python3 tools/probes/app_eval.py 'JSON.stringify(Object.keys(alphaQuizPools().ear))'      (or a file's name holding the expression)"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9541').replace('learnthai-gr', 'learnthai-dbg').replace('localhost:8765', 'localhost:8770')
sys.argv[1:] = ['390x664'] + sys.argv[1:]
EXPR = sys.argv[2]
if os.path.exists(EXPR): EXPR = open(EXPR).read()
exec(head + r'''
    time.sleep(2.5)
    print(js(ws, "(async () => { try { const r = await __eval(" + json.dumps(EXPR) + "); return typeof r === 'string' ? r : JSON.stringify(r) } catch (e) { return 'ERR ' + e.message } })()"))
finally: proc.terminate()
''')
