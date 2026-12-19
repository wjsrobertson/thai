"""The head every probe here starts from (2026-12-19; it was the top of a script in the screenshots folder, which
isn't in the repo): headless Chromium at a size, theme and text size, the app loaded with setup done, errors and
sounds collected (window.__errs, __plays). A probe reads this file, swaps the port, the profile's and the shots
folder's names for its own, and exec's it with its own steps after; `ws`, `js`, `shot`, `tag`, `O`, `proc` are then
its to use, inside a `try:` it must close with `finally: proc.terminate()`.
The profile and the screenshots stay under ~/snap/chromium/common: the snap's Chromium reads nothing else."""
import json, os, shutil, subprocess, sys, time, urllib.request
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # the probe's own file: tools/probes/x.py
size = sys.argv[1] if len(sys.argv) > 1 else '390x664'; theme = sys.argv[2] if len(sys.argv) > 2 else 'dark'; ts = sys.argv[3] if len(sys.argv) > 3 else '0'
exec(open(os.path.join(REPO, 'tools/phone_shots.py')).read().split('def main():')[0])
W, H = map(int, size.split('x')); O = os.path.expanduser('~/snap/chromium/common/learnthai-shots-out/gr')
PORT = 9421; PROFILE = os.path.expanduser('~/snap/chromium/common/learnthai-gr'); shutil.rmtree(PROFILE, ignore_errors=True)
proc = subprocess.Popen(['/snap/chromium/current/usr/lib/chromium-browser/chrome', '--no-sandbox', '--headless=new', f'--remote-debugging-port={PORT}', f'--user-data-dir={PROFILE}', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(60):
        try: targets = json.load(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/json/list')); break
        except Exception: time.sleep(0.3)
    ws = WS(next(t for t in targets if t['type'] == 'page')['webSocketDebuggerUrl']); ws.call('Page.enable')
    ws.call('Page.addScriptToEvaluateOnNewDocument', source="""window.__plays = []; window.__errs = [];
      addEventListener('error', e => __errs.push(e.message + ' @' + e.lineno)); addEventListener('unhandledrejection', e => __errs.push('rej ' + e.reason));
      const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { __plays.push(this.src.slice(0, 5)); return play.call(this); };""")
    ws.call('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=1.5 if W < 700 else 1, mobile=W < 700)
    if W < 700: ws.call('Emulation.setTouchEmulationEnabled', enabled=True)
    ws.call('Page.navigate', url='http://localhost:8765/?v=' + str(time.time())); time.sleep(1)
    js(ws, "localStorage.setItem('learnthai:v1', JSON.stringify({settings:{muted:false, theme:'" + theme + "', textSize:" + ts + "},prefs:{setupDone:true},settingsMigrations:['text-size-larger']})); location.reload()"); time.sleep(3)
    tag = f'{size}-{theme}-{ts}'
