#!/usr/bin/env python3
"""The app's checks, all at once: about a minute (2026-12-24, the user's request).

    python3 -u tools/test.py                 # everything
    python3 -u tools/test.py data            # the data and the code, no browser: a few seconds
    python3 -u tools/test.py app             # the app in headless browsers (tools/tests/app.py)
    python3 -u tools/test.py cards stories   # those alone; --list names them
    python3 -u tools/test.py app --url http://localhost:8770/   # another copy, served by its own tools/debug_serve.py

When (the user's call, the same day): now and then, and after a large feature is in, not after every change. Nothing
runs it by itself, neither the commit hook nor the push. While working, use the steps in CLAUDE.md and a probe.

Not in it: tools/check_layout.py (10 minutes; only when the user asks), and the speech checks (tools/speak*_check.mjs, which
measure how well tones are heard, against recordings kept outside the repo). Exit status 1 if anything failed."""
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'tests'))
PY = [sys.executable, '-u']
DATA = {
    'modules': ['node', 'tools/modules_check.mjs'],            # the app's modules fit together
    'decks': [*PY, 'tools/audit_decks.py', '--errors'],        # topics and cards, card keys, compounds
    'story-cards': [*PY, 'tools/stories.py', 'check'],
    'backups': ['node', 'tools/backup_check.mjs'],             # every backup file ever written still loads
    'grammar': ['node', 'tools/grammar_check.mjs'],
    'numbers': ['node', 'tools/numbers_check.mjs'],
    'dates': ['node', 'tools/date_quiz_check.mjs'],
    'recordings': [*PY, 'tools/tests/recordings.py'],          # everything said has a clip, and no more
}
AT_ONCE = min(8, max(2, (os.cpu_count() or 4) // 2))  # browsers: each uses a core or two as it loads


def command(name):
    r = subprocess.run(DATA[name], cwd=ROOT, capture_output=True, text=True, timeout=300)
    return [] if r.returncode == 0 else (r.stdout + r.stderr).strip().split('\n')[-25:], None


def in_browser(name, url):
    from app import TESTS
    from browser import App
    opened = []

    def open_app(url=url, **k):
        opened.append(App(url, **k))
        return opened[-1]
    try:
        TESTS[name](open_app)
        fails = []
    except Exception as e:  # stopped part-way: what failed before it says more
        fails = [f'stopped: {e}'[:900]]
    return [f for a in opened for f in a.fails] + fails, sum(a.count for a in opened)


def main(args):
    url = args.pop(args.index('--url') + 1) if '--url' in args else None
    args = [a for a in args if a != '--url']
    from app import TESTS
    if '--list' in args:
        print('data:', *DATA, '\napp: ', *TESTS)
        return 0
    want = [n for a in args or ['data', 'app'] for n in (DATA if a == 'data' else TESTS if a == 'app' else [a])]
    unknown = [n for n in want if n not in DATA and n not in TESTS]
    if unknown:
        sys.exit(f'no such check: {unknown} (--list)')
    if any(n in TESTS for n in want) and not url:
        from browser import serve
        _, url = serve()
    start, bad = time.time(), 0
    with ThreadPoolExecutor(AT_ONCE) as pool:
        def run(n):
            t = time.time()
            try:
                fails, count = command(n) if n in DATA else in_browser(n, url)
            except Exception as e:
                fails, count = [f'{type(e).__name__}: {e}'[:900]], None
            return n, fails, count, time.time() - t
        for f in as_completed([pool.submit(run, n) for n in want]):
            name, fails, count, took = f.result()
            bad += bool(fails)
            print(f'{"FAIL" if fails else "ok  "} {name}{f" ({count} checks)" if count else ""}, {took:.0f} s')
            for x in fails:
                print(f'       {x}')
    print(f'{len(want) - bad} of {len(want)} passed in {time.time() - start:.0f} s')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
