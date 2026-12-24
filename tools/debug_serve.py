#!/usr/bin/env python3
"""Serve the app for headless probes, with a way into its modules (2026-12-19).

app.js and app/ are modules, so a probe can't call their functions (alphaQuizPools, pickReadWord) from the page. This
serves the repo as `python3 -m http.server` does, but each of those files gets one more line, a direct eval that sees
the module's own names, and app.js gets `window.__eval(src)`, which finds each name in the module that declares it
(one eval in app.js till 2026-12-24, when it was one file). A probe runs e.g. `__eval("Object.keys(alphaQuizPools().ear)")`,
and can assign (`__eval("heldY = 3")`).

    python3 -u tools/debug_serve.py [port, 8770]

Never the server the app is used from: nothing here is committed to the app, and :8765 stays the plain one.
"""
import http.server, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# A module's top-level names: at the start of a line, as the code's written.
NAMES = re.compile(r'^(?:export )?(?:async )?(?:function\*?|const|let|class) (\w+)', re.M)
IMPORTS = re.compile(r'^import (?:\* as (\w+)|\{([^}]*)\})', re.M)
EVAL = """
;{ const scopes = window.__scopes; const at = (k) => (typeof k === 'string' ? scopes.own.get(k) || scopes.imported.get(k) : undefined);
  const names = new Proxy({}, { has: (_, k) => !!at(k), get: (_, k) => at(k)?.(k), set: (_, k, v) => { window.__set = v; at(k)(`${k} = window.__set`); return true; } });
  window.__eval = (src) => new Function('names', 'src', 'with (names) { return eval(src); }')(names, src); }
"""


def hooked(path, text):
    own = NAMES.findall(text)
    imported = [x for star, some in IMPORTS.findall(text) for x in ([star] if star else [n.split(' as ')[-1].strip() for n in some.split(',') if n.strip()])]
    line = ("\n;{ const s = (window.__scopes ||= { own: new Map(), imported: new Map() }); const e = (src) => eval(src);"
            f" {json.dumps(own)}.forEach((n) => s.own.set(n, e)); {json.dumps(imported)}.forEach((n) => s.imported.has(n) || s.imported.set(n, e)); }}\n")
    return text + line + (EVAL if path == 'app.js' else '')


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def do_GET(self):
        path = self.path.split('?')[0].lstrip('/')
        if not re.fullmatch(r'app(/[\w-]+)?\.js', path) or not os.path.exists(os.path.join(ROOT, path)):
            return super().do_GET()
        body = hooked(path, open(os.path.join(ROOT, path), encoding='utf-8').read()).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/javascript')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8770
    http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
