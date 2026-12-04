"""Check a batch of new stories before adding them, and add it (2026-12-04, the user's call: every
new expression topic gets at least 3 stories, and the stories "sound realistic - not just a jumble
of expressions").

A batch file is {"new_cards": [{"topic": id, "thai", "translit", "english", "note"?}],
"stories": [as tools/stories.py add takes]}. `new_cards` are words a story needs that have no card
yet: they're put in their topics (in memory for `check`) before the stories are built.

    python3 -u tools/story_batch.py check FILE [FILE…] [--topics ID,ID…]
    python3 -u tools/story_batch.py apply FILE [FILE…]

`check` builds every story against today's decks (the errors stories.py add would give), then for
each topic in --topics (default: the topics whose phrases the batch uses) says how many stories the
app will list under it (as app.js storiesFor: two of its words, not counting the common ones) and
which of its phrases no story uses yet. It also flags a story with more than 5 of the batch topics'
phrases (a jumble), and a story the Swearing switch would hide (it holds cards only those topics
have). `apply` adds the new cards and the stories to data/decks.json; then run the data steps in
CLAUDE.md (audit, backup check, stories check, spelling, gen_audio, word_timings)."""
import json
import sys
from collections import defaultdict

import decks_io
from decks_io import key, is_story
import stories as S

MAX_PHRASES = 5


def load_batches(paths):
    cards, stories = [], []
    for p in paths:
        b = json.load(open(p))
        cards += b.get('new_cards', [])
        stories += b['stories']
    return cards, stories


def add_cards(data, cards):
    by = {d['id']: d for d in data['decks']}
    problems = []
    for c in cards:
        t = by.get(c['topic'])
        if not t:
            problems.append(f"new card {c['thai']}: no topic {c['topic']}")
            continue
        card = {k: c[k] for k in ('thai', 'translit', 'english', 'note') if c.get(k)}
        if any(key(x) == key(card) for x in t['cards']):
            continue
        t['cards'].append(card)
        if len(t['cards']) > 25:
            problems.append(f"{c['topic']}: over 25 cards with {c['thai']}")
    return problems


def check(paths, topic_ids=None):
    data = decks_io.load()
    cards, srcs = load_batches(paths)
    problems = add_cards(data, cards)
    ix = S.Index(data)
    existing = {d['id'] for d in data['decks']}
    names = {d['name'] for d in data['decks']}
    built, seen = [], set()
    for src in srcs:
        if src['id'] in existing or src['id'] in seen:
            problems.append(f"{src['id']}: id already used")
        if src['name'] in names:
            problems.append(f"{src['id']}: name '{src['name']}' already used")
        seen.add(src['id'])
        names.add(src['name'])
        topic, notes, errors = S.build_story(src, ix)
        problems += [f"{src['id']}: {e}" for e in errors]
        built.append((topic, notes))
    # Topics in play: those whose phrase cards the batch uses (or as given).
    phrase_topics = defaultdict(set)  # key -> topic ids holding it as a phrase
    for d in data['decks']:
        if is_story(d) or not d.get('phrases'):
            continue
        for c in d['cards']:
            phrase_topics[key(c)].add(d['id'])
    by = {d['id']: d for d in data['decks']}
    if topic_ids is None:
        topic_ids = sorted({t for topic, _ in built for c in topic['cards'] for t in phrase_topics.get(key(c), ())})
    target_keys = {key(c) for tid in topic_ids for c in by[tid]['cards']}
    # Swearing-only cards.
    swear = {d['id'] for d in data['decks'] if not is_story(d) and d['category'] == 'Slang & Swearing' and d.get('group') == 'Swearing & Insults'}
    hk, sk = set(), set()
    for d in data['decks']:
        if not is_story(d):
            for c in d['cards']:
                (hk if d['id'] in swear else sk).add(key(c))
    print(f'{len(built)} stories')
    for topic, notes in built:
        used = [c['thai'] for c in topic['cards'] if key(c) in target_keys and key(c) in phrase_topics]
        hidden = any(key(c) in hk and key(c) not in sk for c in topic['cards'])
        flag = (' JUMBLE' if len(used) > MAX_PHRASES else '') + (' [hidden by Swearing]' if hidden else '')
        print(f"  {topic['id']} ({topic['group']}, {len(topic['passage'])} lines, {len(topic['cards'])} cards): {len(used)} phrases{flag}: {' '.join(used)}")
    all_stories = [d for d in data['decks'] if is_story(d)] + [t for t, _ in built]
    print('\ntopics (stories the app lists; phrases in no story):')
    for tid in topic_ids:
        t = by[tid]
        words = {c['thai'] for c in t['cards']} - S.READING_COMMON
        n = sum(1 for s in all_stories if len({c['thai'] for c in s['cards']} & words) >= S.READING_MIN_MATCH)
        in_story = {key(c) for s in all_stories for c in s['cards']}
        missing = [c['thai'] for c in t['cards'] if key(c) not in in_story]
        mark = 'ok ' if n >= 3 and not missing else 'TODO'
        print(f"  {mark} {n:>2} stories  {t['name']}" + (f"; not in a story: {' '.join(missing)}" if missing else ''))
    for p in problems:
        print('PROBLEM:', p)
    return not problems


def apply(paths):
    if not check(paths):
        sys.exit('not applied: problems above')
    data = decks_io.load()
    cards, srcs = load_batches(paths)
    add_cards(data, cards)
    if not S.add_stories(data, srcs):
        sys.exit('not applied: story errors')
    decks_io.save(data)
    print('written')


if __name__ == '__main__':
    args = sys.argv[1:]
    if len(args) < 2 or args[0] not in ('check', 'apply'):
        sys.exit(__doc__)
    topics = None
    files = [a for a in args[1:] if not a.startswith('--topics')]
    for a in args[1:]:
        if a.startswith('--topics'):
            topics = a.split('=', 1)[1].split(',') if '=' in a else None
    if '--topics' in args:
        i = args.index('--topics')
        topics = args[i + 1].split(',')
        files = [f for f in files if f != args[i + 1]]
    (check(files, topics) if args[0] == 'check' else apply(files))
