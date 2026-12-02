"""Which word cards are nouns: tools/specs/nouns.json, a tag for each word card's key (thai::english).

The user's call, 2026-12-02 ("horn doesn't have one, tree stump doesn't have one. Do we have a list of
nouns?", then "step 1 then step 2"): the cards have no part of speech, so a noun's classifier in the
word dialog could only come from the 248 nouns of data/classifiers.json. Step 1 is this list; step 2
gives the countable nouns their classifiers, most used first (tools/specs/classifiers-*.json).

Tags, for the card's meaning as its English gives it (a card with a noun sense among others is a noun):
    n   a noun you count with a classifier (horn, tree stump, teacher, idea)
    m   a noun not counted that way: a mass or abstract one (water, rice as food, love, news)
    p   a name: a person, place, brand, festival (Bangkok, Songkran)
    c   a classifier's own card ("(classifier) …")
    x   not a noun: a verb, adjective, adverb, pronoun, number, particle, phrase

Word cards: the topics' cards, not a story's, a topic of phrases', or a Script topic's (whose English
is a spelling rule), as tools/classifiers.py's.

    python3 -u tools/nouns.py check                 # every card tagged, every tag known, none stale
    python3 -u tools/nouns.py batches DIR N         # the untagged cards, in N files DIR/batch-K.json
    python3 -u tools/nouns.py merge DIR             # DIR/tags-*.json ({key: tag}) into the spec
    python3 -u tools/nouns.py rules                 # tag what a rule can: "to …" x, "(classifier)" c; drop stale keys
"""
import glob
import json
import os
import sys

import decks_io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPEC = os.path.join(ROOT, 'tools', 'specs', 'nouns.json')
TAGS = {'n', 'm', 'p', 'c', 'x'}


def word_cards():
    """key -> (card, topic) for every word card, the first topic it's in."""
    out = {}
    for d in decks_io.load()['decks']:
        if d.get('passage') or d.get('phrases') or d['id'].startswith('script-'):
            continue
        for c in d['cards']:
            out.setdefault(decks_io.key(c), (c, d))
    return out


def load():
    return json.load(open(SPEC, encoding='utf-8')) if os.path.exists(SPEC) else {}


def save(tags):
    with open(SPEC, 'w', encoding='utf-8') as f:
        json.dump(dict(sorted(tags.items())), f, ensure_ascii=False, indent=0)
        f.write('\n')


def rule(english):
    if english.startswith('(classifier)'):
        return 'c'
    if english.startswith('to '):
        return 'x'
    return None


def main(args):
    cards = word_cards()
    tags = load()
    cmd = args[0] if args else 'check'
    if cmd == 'rules':
        n = 0
        for k, (c, _) in cards.items():
            t = rule(c['english'])
            if t and k not in tags:
                tags[k] = t
                n += 1
        gone = [k for k in tags if k not in cards]  # a card whose English changed: its old key
        for k in gone:
            del tags[k]
        save(tags)
        print(f'{n} tagged by rule; {len(gone)} stale dropped')
    elif cmd == 'batches':
        out, parts = args[1], int(args[2])
        os.makedirs(out, exist_ok=True)
        todo = [{'key': k, 'thai': c['thai'], 'english': c['english'], 'topic': d['name']}
                for k, (c, d) in cards.items() if k not in tags]
        size = -(-len(todo) // parts)
        for i in range(parts):
            with open(os.path.join(out, f'batch-{i + 1}.json'), 'w', encoding='utf-8') as f:
                json.dump(todo[i * size:(i + 1) * size], f, ensure_ascii=False, indent=0)
        print(f'{len(todo)} untagged, in {parts} batches of up to {size}, in {out}')
    elif cmd == 'merge':
        n = bad = 0
        for path in sorted(glob.glob(os.path.join(args[1], 'tags-*.json'))):
            for k, t in json.load(open(path, encoding='utf-8')).items():
                if k not in cards or t not in TAGS:
                    print('SKIPPED', path, k, t)
                    bad += 1
                    continue
                tags[k] = t
                n += 1
        save(tags)
        print(f'{n} merged, {bad} skipped')
    errors = 0
    for k in cards:
        if k not in tags:
            errors += 1
    stale = [k for k in tags if k not in cards]
    unknown = [k for k, t in tags.items() if t not in TAGS]
    for k in unknown:
        print('UNKNOWN TAG', k, tags[k])
    counts = {t: sum(1 for v in tags.values() if v == t) for t in sorted(TAGS)}
    print(f'{len(cards)} word cards; {len(cards) - errors} tagged {counts}; {errors} untagged; {len(stale)} stale (no card now)')
    return 1 if unknown or (cmd == 'check' and errors) else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
