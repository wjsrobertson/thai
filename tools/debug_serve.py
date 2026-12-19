#!/usr/bin/env python3
"""Serve the app for headless probes, with a way into app.js's module scope (2026-12-19).

app.js is a module, so a probe can't call its functions (alphaQuizPools, pickReadWord) from the page. This serves the
repo as `python3 -m http.server` does, but app.js gets one more line: `window.__eval = (src) => eval(src)`, a direct
eval, which sees the module's own names. A probe then runs e.g. `__eval("Object.keys(alphaQuizPools().ear)")`.

    python3 -u tools/debug_serve.py [port, 8770]

Never the server the app is used from: nothing here is committed to app.js, and :8765 stays the plain one.
"""
import http.server, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOOK = b"\n;window.__eval = (src) => eval(src);\n"


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def do_GET(self):
        if self.path.split('?')[0] != '/app.js':
            return super().do_GET()
        body = open(os.path.join(ROOT, 'app.js'), 'rb').read() + HOOK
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
