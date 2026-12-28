"""data/compounds.json: which words are made of which (เสือดาว "leopard" is เสือ "tiger" + ดาว "star"),
for Vocabulary's Compound words from your words (app.js, 2026-12-23, the user's request).

{compound's card key: [its parts' card keys, in order]}, a card's key being thai::english. By card, not by
spelling, as the app keeps what's known (Known by meaning, 2026-12-21): หลัง "back" is a part of ปวดหลัง,
the classifier for houses isn't. The parts are the ones it was put together from, not the smallest there
are: ห้องน้ำสาธารณะ is ห้องน้ำ + สาธารณะ, and ห้องน้ำ has an entry of its own. Not on the cards themselves
(decks.json's `words`): a word is on a card in every story that has it, and `words` makes a card a phrase
to the reader and the lists.

Which splits are real is decided by hand, as spelling alone can't tell: กำลัง is no กำ + ลัง, and บาทหลวง's
บาท is Portuguese, not the money. What's looked at: every card of a word topic (not Thai Script, a dialect
or slang, which Vocabulary leaves out) whose Thai is other such cards' end to end. Ones decided against are
in tools/specs/not-compounds.txt, so they aren't asked about again.
  In: a word whose parts, in the sense given, are really in it, though the sum be odd (ดีใจ, รถไฟ, น้ำตาล).
  Out: a chance of spelling; a part whose card means something else and no card has the right sense; and
  what isn't a word but a phrase or sentence put together as you speak (อาบน้ำหมา, รักนะ, a number).
  Which card, of several: the one with the sense it has there, and of two with it the everyday one (ส่วน "part /
  as for", not Mathematics' "part / portion"), as that's the one Most used asks by. A classifier's card and the
  thing's own are one to the app (partKnown), so the thing's, which reads better: กล่อง "box".

    python3 -u tools/compounds.py                    # check (audit_decks.py --errors runs it too)
    python3 -u tools/compounds.py --write            # and follow keys that changed, by data/card-history.json
    python3 -u tools/compounds.py todo [N]           # the first N undecided (400), numbered, under the part they share
    python3 -u tools/compounds.py decide N [no 3 17 …] [sense 12.2b …]
                                                     # those N: all in but the `no`s; 12.2b: number 12's 2nd part is its b
    python3 -u tools/compounds.py set COMPOUND PART PART… | set COMPOUND -   # one by hand: keys; - for not a compound
"""
import json
import sys
from collections import Counter, OrderedDict, defaultdict
from functools import lru_cache
from pathlib import Path

import card_history

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'compounds.json'
NOT = ROOT / 'tools' / 'specs' / 'not-compounds.txt'
ASIDE = {'Thai Script', 'Southern Thai', 'Isan Thai', 'Northern Thai', 'Slang & Swearing'}  # app.js VOCAB_ASIDE, vocabSlangOnly


def key_of(c):
    return f"{c['thai']}::{c['english']}"


def thai_of(key):
    return key.split('::', 1)[0]


def load():
    return json.loads(OUT.read_text()) if OUT.exists() else {}


def load_not():
    return set(NOT.read_text().split('\n')) - {''} if NOT.exists() else set()


def save(compounds, nots):
    # One a line, sorted, so a change is a small diff.
    j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    OUT.write_text('{\n' + ',\n'.join(f'{j(k)}:{j(compounds[k])}' for k in sorted(compounds)) + '\n}\n')
    NOT.write_text('\n'.join(sorted(nots)) + '\n')


def word_cards(decks):
    """Thai -> its cards in the word topics Vocabulary has, the everyday sense first (as app.js
    vocabWordCard: frequency.json's lead, Top 500 Spoken Words', a classifier last, then the one in the most topics)."""
    lead = json.loads((ROOT / 'data' / 'frequency.json').read_text()).get('lead', {})
    phrases = {key_of(c) for d in decks if d.get('phrases') for c in d['cards']}
    seen = OrderedDict()
    for d in decks:
        if d.get('passage') or d.get('phrases') or d.get('section') or d.get('dialect') or d['category'] in ASIDE:
            continue
        for c in d['cards']:
            if key_of(c) not in phrases:
                seen.setdefault(key_of(c), (c, []))[1].append(d)
    out = defaultdict(list)
    for c, ds in seen.values():
        out[c['thai']].append((c['english'] != lead.get(c['thai']), not any(d.get('group') == 'Top 500 Spoken Words' for d in ds), c['english'].startswith('(classifier)'), -len(ds), c))
    return {t: [x[-1] for x in sorted(v, key=lambda x: x[:4])] for t, v in out.items()}


def split(thai, have):
    """The fewest cards that spell it (the longest first part, of several ways), or None."""
    @lru_cache(None)
    def rest(i):
        if i == len(thai):
            return ()
        best = None
        for j in range(len(thai), i + 1, -1):
            if thai[i:j] in have and thai[i:j] != thai and rest(j) is not None and (best is None or len(rest(j)) + 1 < len(best)):
                best = (thai[i:j],) + rest(j)
        return best
    return rest(0)


def todo(decks):
    """[(key, card, parts' Thai)] not decided yet, those sharing a part together (the part in the most)."""
    cards = word_cards(decks)
    decided = set(load()) | load_not()
    rows = []
    for thai, cs in cards.items():
        parts = split(thai, cards) if ' ' not in thai else None
        rows += [(key_of(c), c, parts) for c in cs if parts and key_of(c) not in decided]
    n = Counter(p for _, _, parts in rows for p in set(parts))
    head = lambda parts: max(parts, key=lambda p: (n[p], p))
    return cards, sorted(rows, key=lambda r: (-n[head(r[2])], head(r[2]), r[0])), head


def show(decks, count):
    cards, rows, head = todo(decks)
    sense = lambda p, w: (cards[p][0]['english'][:w] if len(cards[p]) == 1
                          else ' | '.join(f'{chr(97 + i)} {c["english"][:w]}' for i, c in enumerate(cards[p])))
    last = None
    for i, (_, c, parts) in enumerate(rows[:count], 1):
        h = head(parts)
        if h != last:
            print(f'# {h}: {sense(h, 40)}')
            last = h
        # Its parts, the shared one as ~, the others with their meaning; then the word's own.
        print(f'{i} ' + ' + '.join('~' if p == h else f'{p} ({sense(p, 26)})' for p in parts) + f' = {c["english"][:60]}')
    print(f'{len(rows)} undecided')


def decide(decks, count, args):
    cards, rows, _ = todo(decks)
    compounds, nots = load(), load_not()
    mode, no, senses = None, set(), {}
    for a in args:
        if a in ('no', 'sense'):
            mode = a
        elif mode == 'no':
            no.add(int(a))
        else:
            n, which = a.split('.')
            senses[int(n), int(which[:-1]) - 1] = ord(which[-1]) - 97
    for i, (key, _, parts) in enumerate(rows[:count], 1):
        if i in no:
            nots.add(key)
        else:
            compounds[key] = [key_of(cards[p][senses.get((i, k), 0)]) for k, p in enumerate(parts)]
    save(compounds, nots)
    print(f'{len(compounds)} compounds, {len(nots)} not; {len(rows) - min(count, len(rows))} undecided')


def problems(decks, compounds=None):
    """What's wrong with data/compounds.json, against the cards there are now."""
    compounds = load() if compounds is None else compounds
    have = {key_of(c) for d in decks if not d.get('passage') for c in d['cards']}
    out = []
    for k, parts in compounds.items():
        gone = [x for x in [k, *parts] if x not in have]
        if gone:
            out.append(f'{k}: no card {", ".join(gone)} (python3 -u tools/compounds.py --write follows a renamed one)')
        if len(parts) < 2 or ''.join(map(thai_of, parts)) != thai_of(k):
            out.append(f'{k}: its parts do not spell it: {parts}')
    return out


def follow(decks):
    """Keys that have changed, by data/card-history.json; a compound removed, or with a part removed, goes."""
    history = card_history.load()
    have = {key_of(c) for d in decks if not d.get('passage') for c in d['cards']}
    now = lambda k: k if k in have else card_history.end_of(k, history)
    compounds = {}
    for k, parts in load().items():
        to, tos = now(k), [now(p) for p in parts]
        if to and all(tos) and ''.join(map(thai_of, tos)) == thai_of(to):
            compounds[to] = tos
        else:
            print(f'dropped: {k} = {parts}')
    save(compounds, {now(k) for k in load_not()} - {None})


def main(args):
    decks = card_history.decks_now()
    if args[:1] == ['todo']:
        show(decks, int(args[1]) if len(args) > 1 else 400)
        return 0
    if args[:1] == ['decide']:
        decide(decks, int(args[1]), args[2:])
        return 0
    if args[:1] == ['set']:
        compounds, nots = load(), load_not()
        key, parts = args[1], args[2:]
        compounds.pop(key, None)
        nots.discard(key)
        if parts == ['-']:
            nots.add(key)
        else:
            compounds[key] = parts
        found = problems(decks, {key: parts} if parts != ['-'] else {})
        if not found:
            save(compounds, nots)
    else:
        if '--write' in args:
            follow(decks)
        found = problems(decks)
        print(f'{len(load())} compounds, {len(load_not())} decided against; {len(todo(decks)[1])} undecided (todo)')
    for p in found:
        print('  ' + p)
    return 1 if found else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
