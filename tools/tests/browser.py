"""The app in a headless Chromium of its own, for tools/tests/app.py (2026-12-24): a free port and a profile each, so
any number run at once. `ev` runs an expression inside the app's modules (tools/debug_serve.py's __eval)."""
import hashlib, json, os, re, shutil, socket, subprocess, sys, threading, time, urllib.request

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, TOOLS)
import debug_serve  # noqa: E402

CHROME = '/snap/chromium/current/usr/lib/chromium-browser/chrome'
PROFILES = os.path.expanduser('~/snap/chromium/common')  # the snap's Chromium reads nothing else
# phone_shots.py runs as it's imported, so its WS (a small CDP client) is taken from its text, as the probes do.
_ns = {'__name__': 'phone_shots'}
exec(open(os.path.join(TOOLS, 'phone_shots.py')).read().split('def main():')[0], _ns)
WS, js = _ns['WS'], _ns['js']


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def serve(handler=debug_serve.Handler):
    """The working copy on a port of its own, with the way in. Returns (server, url)."""
    import http.server
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    server.handle_error = lambda *_: None  # a browser that closed while being sent something
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://localhost:{server.server_address[1]}/'


class App:
    """One browser with the app open, setup done, and the settings the checks count on (no sound's pause to wait for)."""

    def __init__(self, url, size='390x664', theme='dark', store=None, args=()):
        self.url, self.fails, self.count = url, [], 0
        self.w, self.h = map(int, size.split('x'))
        port = free_port()
        self.profile = os.path.join(PROFILES, f'learnthai-test-{port}')
        self.proc = subprocess.Popen([CHROME, '--no-sandbox', '--headless=new', f'--remote-debugging-port={port}', f'--user-data-dir={self.profile}', '--no-first-run',
                                      '--autoplay-policy=no-user-gesture-required', '--mute-audio', *args, 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            self.ws = WS(self._page(port))
            self.ws.s.settimeout(60)
            self.ws.call('Page.enable')
            self.ws.call('Page.addScriptToEvaluateOnNewDocument', source="""window.__errs = [];
              addEventListener('error', (e) => __errs.push(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
              addEventListener('unhandledrejection', (e) => __errs.push('rejected: ' + (e.reason?.stack || e.reason)));""")
            self.ws.call('Emulation.setDeviceMetricsOverride', width=self.w, height=self.h, deviceScaleFactor=1, mobile=self.w < 700)
            if self.w < 700:
                self.ws.call('Emulation.setTouchEmulationEnabled', enabled=True)
            self.ws.call('Page.navigate', url=url + 'version.json')  # the origin, to put the store there before the app starts
            time.sleep(.3)
            start = {'prefs': {'setupDone': True}, 'settingsMigrations': ['text-size-larger'], **(store or {}),
                     'settings': {'theme': theme, 'textSize': 0, 'learnPauseMs': 200, 'wrongPauseMs': 200, **((store or {}).get('settings') or {})}}
            js(self.ws, f"localStorage.setItem('learnthai:v1', {json.dumps(json.dumps(start))})")
            self.open()
        except BaseException:
            self.close()
            raise

    def _page(self, port):
        for _ in range(100):
            try:
                pages = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json/list', timeout=5))
                return next(t for t in pages if t['type'] == 'page')['webSocketDebuggerUrl']
            except Exception:
                time.sleep(.1)
        raise RuntimeError('Chromium did not start')

    def open(self):
        self.ws.call('Page.navigate', url=self.url)
        self.ready()

    def reload(self):
        js(self.ws, 'window.__left = 1; location.reload()')
        self.until("!window.__left", 'the page to reload', raw=True)
        self.ready()

    def ready(self):
        self.until("window.__eval && document.readyState === 'complete' && __eval('state.decks.length > 0 && state.cardIndex.size > 0 && !!state.view && !!vocabFreq')", 'the app to start', raw=True, wait=30)

    def ev(self, expr):
        """An expression in the app's own scope; a promise is waited for."""
        r = js(self.ws, "(async () => { try { return JSON.stringify({ v: (await __eval(" + json.dumps(expr) + ")) ?? null }); } catch (e) { return JSON.stringify({ e: String(e?.stack || e) }); } })()")
        r = json.loads(r)
        if 'e' in r:
            raise RuntimeError(f'{expr[:120]}: {r["e"][:400]}')
        return r['v']

    def js(self, expr):
        return js(self.ws, expr)

    def until(self, expr, what, raw=False, wait=10):
        """Waits for it to be true: never a fixed sleep, which is slow or too short on a busy computer."""
        end, last = time.time() + wait, None
        while time.time() < end:
            try:
                last = js(self.ws, expr) if raw else self.ev(expr)
                if last:
                    return last
            except RuntimeError as e:
                last = e
            time.sleep(.05)
        raise RuntimeError(f'waited {wait} s for {what}: {last}')

    def tap(self, sel):
        """A click on the first one shown."""
        if not js(self.ws, f"(() => {{ const e = [...document.querySelectorAll({json.dumps(sel)})].find((x) => x.checkVisibility({{ visibilityProperty: true }}) && !x.disabled); e?.click(); return !!e; }})()"):
            raise RuntimeError(f'nothing to tap: {sel}')

    def key(self, key):
        js(self.ws, f"(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', {{ key: {json.dumps(key)}, bubbles: true, cancelable: true }}))")

    def text(self, sel):
        return js(self.ws, f"document.querySelector({json.dumps(sel)})?.innerText ?? ''")

    def shown(self, sel):
        return js(self.ws, f"[...document.querySelectorAll({json.dumps(sel)})].some((e) => e.checkVisibility({{ visibilityProperty: true }}))")

    def ok(self, what, cond, detail=''):
        self.count += 1
        if not cond:
            self.fails.append(f'{what}{f": {detail}" if detail != "" else ""}'[:500])
        return cond

    def clean(self, where):
        """No script error since the last look, and nothing wider than the screen."""
        errs = js(self.ws, '__errs.splice(0)')
        self.ok(f'{where}: no script errors', not errs, errs)
        wide = js(self.ws, 'document.documentElement.scrollWidth - innerWidth')
        self.ok(f'{where}: no sideways scroll', wide <= 0, wide)

    def close(self):
        self.proc.terminate()
        try:
            self.proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self.proc.kill()
            self.proc.wait()
        for _ in range(40):  # this browser's own; its helpers go on writing for a moment after it ends
            shutil.rmtree(self.profile, ignore_errors=True)
            if not os.path.exists(self.profile):
                break
            time.sleep(.1)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


class Site:
    """The app as deployed, for its updates: files changed over the working copy's (`change`), a version.json that matches
    them, and a CDN that gives out some files' old copies for a while (`lag`: {file: seconds})."""
    HOST = 'thai.test'  # not localhost, where sw.js takes the working copy as it finds it (LOCAL)

    def __init__(self):
        site, root = self, debug_serve.ROOT
        self.now, self.before, self.lag, self.asked = {}, {}, {}, []

        class Handler(debug_serve.Handler):
            def do_GET(self):
                path = self.path.split('?')[0].lstrip('/') or 'index.html'
                site.asked.append(path)
                late = time.time() < site.lag.get(path, 0)
                body = (site.before if late else site.now).get(path)
                if body is None and os.path.isfile(os.path.join(root, path)):
                    body = site.file(path)
                self.send_response(200 if body is not None else 404)
                self.send_header('Content-Type', self.guess_type(path))
                self.send_header('Content-Length', str(len(body or b'')))
                self.end_headers()
                self.wfile.write(body or b'')
        self.server, url = serve(Handler)
        self.url = f'http://{self.HOST}:{url.split(":")[2]}'
        self.args = [f'--host-resolver-rules=MAP {self.HOST} 127.0.0.1', f'--unsafely-treat-insecure-origin-as-secure={self.url[:-1]}']
        self.publish('1.0.1', {})

    def file(self, path):
        body = open(os.path.join(debug_serve.ROOT, path), 'rb').read()
        return debug_serve.hooked(path, body.decode()).encode() if re.fullmatch(r'app(/[\w-]+)?\.js', path) else body

    def publish(self, version, change, lag=None):
        self.before, self.now = self.now, {k: v.encode() if isinstance(v, str) else v for k, v in change.items()}
        at = lambda p: self.now.get(p) or self.file(p)
        paths = json.loads(subprocess.run(['node', os.path.join(TOOLS, 'version_manifest.mjs'), '--shell'], capture_output=True, text=True, check=True).stdout)
        self.now['version.json'] = json.dumps({'version': version, 'date': '2026-12-24T00:00:00Z', 'files': {p: hashlib.sha256(at(p or 'index.html')).hexdigest()[:16] for p in paths}}).encode()
        self.lag = {p: time.time() + s for p, s in (lag or {}).items()}
