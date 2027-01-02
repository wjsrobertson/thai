"""Read and write data/decks.json in its hand-written layout: one topic key per line, one card per
line. dump(load()) reproduces the file byte for byte, so a tool that changes a few cards leaves a
small diff.

In the file a story's `cards` are card keys, thai::english, each a card some topic has (2026-12-24, the
user's call; till then each story carried its own copies, 7 of the file's 12 MB). load() puts the cards
back and dump() writes the keys, so the tools see a story's cards as dicts, as before. decks.js does the
same for the app and the node tools; keep the two in step."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DECKS = ROOT / 'data' / 'decks.json'


# What a card says about its topic, not the word: left off a story's card.
TOPIC_ONLY = ('partners', 'suggest', 'tag', 'noteHere')


def story_copy(card):
    return {k: v for k, v in card.items() if k not in TOPIC_ONLY}


def expand(data):
    """The stories' keys as cards: the first topic's that has the key. A key no topic has (its card was
    reworded or removed) comes back with no transliteration, for stories.py check to report and sync to
    follow. Data from before 2026-12-24, with the cards in place, is left as it is (card_history reads
    old commits)."""
    by_key = {}
    for t in data['decks']:
        if not is_story(t):
            for c in t['cards']:
                by_key.setdefault(key(c), c)

    def card(k):
        if isinstance(k, dict):
            return k
        if k in by_key:
            return story_copy(by_key[k])
        thai, english = k.split('::', 1)
        return {'thai': thai, 'translit': '', 'english': english}
    for t in data['decks']:
        if is_story(t):
            t['cards'] = [card(k) for k in t['cards']]
    return data


def load(path=DECKS):
    return expand(json.loads(Path(path).read_text()))


def dump(data):
    j = lambda v: json.dumps(v, ensure_ascii=False)
    out = ['{', '  "decks": [']
    for di, d in enumerate(data['decks']):
        out.append('    {')
        for k in [k for k in d if k != 'cards']:
            out.append(f'      {j(k)}: {j(d[k])},')
        if is_story(d):
            out.append(f'      "cards": {j([key(c) for c in d["cards"]])}')
            out.append('    }' + (',' if di < len(data['decks']) - 1 else ''))
            continue
        out.append('      "cards": [')
        for ci, c in enumerate(d['cards']):
            body = ', '.join(f'{j(k)}: {j(v)}' for k, v in c.items())
            out.append(f'        {{ {body} }}' + (',' if ci < len(d['cards']) - 1 else ''))
        out.append('      ]')
        out.append('    }' + (',' if di < len(data['decks']) - 1 else ''))
    out += ['  ]', '}']
    return '\n'.join(out) + '\n'


def save(data, path=DECKS):
    Path(path).write_text(dump(data))


def key(card):
    """A card's key, as app.js's cardKey: thai::english."""
    return f"{card['thai']}::{card['english']}"


def is_story(topic):
    return bool(topic.get('passage'))
