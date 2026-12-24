"""Where every card key that's gone went: data/card-history.json (2026-12-03, docs/backup.md step 1).

A card's key is its Thai and English (thai::english, app.js cardKey), and saved progress, lists and
backups refer to cards by it. When a card's English is edited, or its Thai respelt, or it's merged or
removed, its old key goes; without a record, what was saved under it is never seen again (35 keys
went that way between 2026-10-13 and 2026-12-03). The user's call, the same day: saved progress and
backups must survive any change (CLAUDE.md, "Saved progress and backups").

data/card-history.json: {old key: {"to": new key or null, "on": "YYYY-MM-DD", "why": "…"?}}.
"to" may itself have gone later; the app follows the chain (app.js followCardHistory). null means
the card was removed: what's saved under it is kept as it is, unused, in case it comes back.

How a key that's gone is placed, comparing two versions of data/decks.json (auto: rule 1–3):
  1. one new card (wasn't there before) has the same Thai: renamed to it;
  2. else the one card that has the same Thai: merged into it;
  3. else no card has the Thai, and one new card has the same English: the Thai respelt;
  each only to a card in one of the old card's topics (2026-12-03: a spelling rule's card reworded
  away had been matched to the everyday word with its Thai);
  else it's left to decide by hand (several cards with that Thai, or the card gone): `todo`.

    python3 -u tools/card_history.py              # check: the working decks against the last commit, and the file itself
    python3 -u tools/card_history.py --write      # and record what the rules can place
    python3 -u tools/card_history.py backfill REV # every commit of data/decks.json since REV, in turn (--write to record)
    python3 -u tools/card_history.py set OLD NEW|- WHY   # record one by hand (- for removed)

audit_decks.py --errors runs the check, so a key can't go unrecorded (exit 1 lists what to decide).
"""
import datetime
import json
import subprocess
import sys
from pathlib import Path

import decks_io

ROOT = Path(__file__).resolve().parent.parent
HISTORY = ROOT / 'data' / 'card-history.json'
DECKS = 'data/decks.json'


def keys_of(decks):
    """key -> (thai, english, {topic ids}) for every card of every topic (stories' too: they're keyed
    the same)."""
    out = {}
    for d in decks:
        for c in d['cards']:
            out.setdefault(f"{c['thai']}::{c['english']}", (c['thai'], c['english'], set()))[2].add(d['id'])
    return out


def decks_at(rev):
    raw = subprocess.run(['git', 'show', f'{rev}:{DECKS}'], cwd=ROOT, capture_output=True, check=True).stdout
    data = json.loads(raw)
    return decks_io.expand(data)['decks'] if isinstance(data, dict) else data


def decks_now():
    return decks_io.load()['decks']


def load():
    return json.loads(HISTORY.read_text()) if HISTORY.exists() else {}


def save(history):
    # One entry a line, sorted, so a change is a small diff.
    j = lambda v: json.dumps(v, ensure_ascii=False)
    rows = [f'  {j(k)}: {j(history[k])}' for k in sorted(history)]
    HISTORY.write_text('{\n' + ',\n'.join(rows) + '\n}\n')


def place(before, after):
    """The keys in `before` and not `after`: ({old: new or None}, [old left to decide])."""
    gone = [k for k in before if k not in after]
    new = {k for k in after if k not in before}
    by_thai, by_english = {}, {}
    for k, (t, e, _) in after.items():
        by_thai.setdefault(t, []).append(k)
        by_english.setdefault(e, []).append(k)
    placed, todo = {}, []
    for k in gone:
        t, e, topics = before[k]
        # Only a card in one of the same topics: a spelling rule's card (กัน "short a before a
        # final") reworded away isn't the word กัน "together" (found 2026-12-03).
        near = lambda xs: [x for x in xs if after[x][2] & topics]
        same = by_thai.get(t, [])
        fresh = near([x for x in same if x in new])
        respelt = near([x for x in by_english.get(e, []) if x in new])
        if len(fresh) == 1:
            placed[k] = fresh[0]
        elif len(same) == 1 and near(same):
            placed[k] = same[0]
        elif not same and len(respelt) == 1:
            placed[k] = respelt[0]
        else:
            todo.append(k)
    return placed, todo


def end_of(key, history, seen=None):
    """Where a key ends up by the history: a key, None (removed), or 'CYCLE'."""
    seen = seen or set()
    while key in history:
        if key in seen:
            return 'CYCLE'
        seen.add(key)
        key = history[key]['to']
        if key is None:
            return None
    return key


def problems(history, now_keys):
    """What's wrong with the file itself, against the cards there are now."""
    out = []
    for k, v in history.items():
        if k in now_keys:
            out.append(f'{k}: is a card again; drop its entry (python3 -u tools/card_history.py --write does)')
            continue
        end = end_of(k, history)
        if end == 'CYCLE':
            out.append(f'{k}: its chain goes round in a circle')
        elif end is not None and end not in now_keys:
            out.append(f'{k}: ends at {end}, which is not a card and has no entry')
    return out


def record(history, placed, on, why=None):
    for old, to in placed.items():
        if old not in history:
            history[old] = {'to': to, 'on': on, **({'why': why} if why else {})}


def check(write=False, quiet=False):
    """The working decks against the last commit's, and the file. Returns the errors (strings)."""
    history = load()
    now = keys_of(decks_now())
    try:
        before = keys_of(decks_at('HEAD'))
    except subprocess.CalledProcessError:
        before = {}
    placed, todo = place(before, now)
    placed = {k: v for k, v in placed.items() if k not in history}
    todo = [k for k in todo if k not in history]
    if write:
        record(history, placed, datetime.date.today().isoformat())
        for k in [k for k in history if k in now]:
            del history[k]  # a card back under its old key: its saved progress is its own again
        save(history)
        placed = {}
    errors = [f'{k}: gone, recorded by rule as {v} (python3 -u tools/card_history.py --write)' for k, v in placed.items()]
    for k in todo:
        t = before[k][0]
        cands = [x for x in now if x.startswith(t + '::')]
        errors.append(f'{k}: gone; decide by hand: tools/card_history.py set "{k}" NEW|- "why" (cards with its Thai now: {cands or "none"})')
    errors += problems(history, now)
    if not quiet:
        print(f'{len(history)} keys in the history; {len(now)} cards now')
        for e in errors:
            print('  ' + e)
    return errors


def backfill(since, write=False):
    revs = subprocess.run(['git', 'log', '--format=%H %ad', '--date=short', '--reverse', f'{since}^..HEAD', '--', DECKS],
                          cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\n')
    revs = [r.split() for r in revs if r]
    history = load()
    todo_all = []
    prev = keys_of(decks_at(revs[0][0] + '^'))
    for rev, day in revs:
        cur = keys_of(decks_at(rev))
        placed, todo = place(prev, cur)
        record(history, placed, day)
        for k in todo:
            if k not in history:
                todo_all.append((day, rev[:8], k, [x for x in cur if x.startswith(prev[k][0] + '::')]))
        prev = cur
    now = keys_of(decks_now())
    placed, todo = place(prev, now)
    record(history, placed, datetime.date.today().isoformat())
    todo_all += [('now', 'working', k, [x for x in now if x.startswith(prev[k][0] + '::')]) for k in todo if k not in history]
    print(f'{len(revs)} commits; {len(history)} keys in the history')
    for day, rev, k, cands in todo_all:
        print(f'  TODO {day} {rev} {k} -> {cands}')
    if write:
        save(history)


def main(args):
    if args[:1] == ['backfill']:
        backfill(args[1], '--write' in args)
        return 0
    if args[:1] == ['set']:
        old, new, why = args[1], args[2], args[3]
        history = load()
        history[old] = {'to': None if new == '-' else new, 'on': datetime.date.today().isoformat(), 'why': why}
        save(history)
        return 0
    return 1 if check(write='--write' in args) else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
