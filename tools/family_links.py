"""data/family-links.json: words that have another word really in them, though data/compounds.json has no split of them
(2026-12-30, the user's request), for the word family web (app/word-family.js).

{a word's card key: [the card keys of the words in it]}. compounds.json has a word only when every part has a card in the
right sense; here one is enough: รถเมล์ "bus" is under รถ, whatever เมล์ is. Kept apart, as Vocabulary's Compound words
from your words needs whole splits.

Which are real is decided by hand, as compounds.json's are: spelling can't tell. By the word's Origin line where it has one,
else by what it plainly means; one that can't be settled is out.
  In: the word, in the sense its card gives, is in the longer one (ภูมิใจ, ใจ), or a borrowing's or Sanskrit's own part (อีเมล).
  Out: a chance of spelling (สามารถ, รถ), and another word of the same spelling (นกเขา is no "horn", หน้าต่าง no "different").
Those decided against are in tools/specs/not-family.txt (key, tab, the word), so they aren't asked about again.
What's looked at: a word card (no phrase, Thai Script, dialect or slang) that starts or ends with another's Thai, two letters
or more, and is said so: สามารถ ends in mâat, so รถ (rót) is never asked. A word linked through another (หัวใจวาย, by หัวใจ)
isn't linked again to what that's made of.

    python3 -u tools/family_links.py                    # check (audit_decks.py --errors runs it too)
    python3 -u tools/family_links.py --write            # and follow keys that changed, by data/card-history.json
    python3 -u tools/family_links.py todo               # those not decided
    python3 -u tools/family_links.py set KEY PART_KEY   # it's in it
    python3 -u tools/family_links.py set KEY - THAI     # it isn't
"""
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

import card_history
import compounds

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'family-links.json'
NOT = ROOT / 'tools' / 'specs' / 'not-family.txt'
LEANS = re.compile(r'^[ะ-ฺ็-๎ๆ]')  # a vowel or mark that needs the letter before it: no word starts there
thai_of = compounds.thai_of


def load():
    return json.loads(OUT.read_text()) if OUT.exists() else {}


def load_not():
    return {tuple(x.split('\t')) for x in NOT.read_text().split('\n') if x} if NOT.exists() else set()


def above(key, comp, links):
    """What it's made of, and what those are, by both files."""
    seen, todo = set(), [key]
    while todo:
        k = todo.pop()
        for p in [*comp.get(k, []), *links.get(k, [])]:
            if p not in seen:
                seen.add(p)
                todo.append(p)
    return seen


def save(links, nots):
    # Not a link that another makes already. One a line, sorted, so a change is a small diff.
    comp, out = compounds.load(), {}
    for k in sorted(links):
        rest = [p for p in links[k] if not any(p in above(q, comp, links) for q in {*comp.get(k, []), *links[k]} - {p}) and p not in comp.get(k, [])]
        if rest:
            out[k] = rest
    OUT.write_text('{\n' + ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}' for k, v in out.items()) + '\n}\n')
    NOT.write_text(''.join(f'{k}\t{w}\n' for k, w in sorted(nots)))
    return out


def said(card, loose=False):
    parts = [x for x in re.split(r'[-\s]+', card.get('translit', '').lower()) if x]
    if loose:  # tones and length aside: น้ำ is náam alone and nám- in front
        parts = [re.sub(r'(.)\1', r'\1', ''.join(c for c in unicodedata.normalize('NFD', x) if not unicodedata.combining(c))) for x in parts]
    return parts


def todo(decks):
    """[(key, the word's Thai, its cards that are said so)] not decided yet."""
    comp, links, nots = compounds.load(), load(), load_not()
    words = {}
    phrases = {compounds.key_of(c) for d in decks if not d.get('passage') for c in d['cards'] if d.get('phrases') or c.get('words')}
    for d in decks:
        if not d.get('passage') and d['category'] not in compounds.ASIDE:
            for c in d['cards']:
                if ' ' not in c['thai'] and compounds.key_of(c) not in phrases:
                    words.setdefault(compounds.key_of(c), c)
    by = defaultdict(list)
    for k in words:
        by[thai_of(k)].append(k)
    out = []
    for k, card in sorted(words.items()):
        t = thai_of(k)
        have = {thai_of(p) for p in above(k, comp, links)}
        for n in range(2, len(t) - 1):
            for w, rest, end in ((t[:n], t[n:], False), (t[-n:], t[:-n], True)):
                if w not in by or w in have or (k, w) in nots or (re.search('[เ-ไ]$', rest) if end else LEANS.match(rest)):
                    continue
                for loose in (False, True):
                    a = said(card, loose)
                    ps = [p for p in by[w] if (b := said(words[p], loose)) and (a[-len(b):] if end else a[:len(b)]) == b]
                    if ps:
                        out.append((k, w, ps))
                        break
    return out


def problems(decks, links=None):
    """What's wrong with data/family-links.json, against the cards there are now."""
    links = load() if links is None else links
    comp = compounds.load()
    have = {compounds.key_of(c) for d in decks if not d.get('passage') for c in d['cards']}
    out = []
    for k, parts in links.items():
        gone = [x for x in [k, *parts] if x not in have]
        if gone:
            out.append(f'{k}: no card {", ".join(gone)} (python3 -u tools/family_links.py --write follows a renamed one)')
        out += [f'{k}: {p} is not in it' for p in parts if thai_of(p) not in thai_of(k) or p == k]
        if k in above(k, comp, links):
            out.append(f'{k}: is part of itself')
    return out


def follow(decks):
    history = card_history.load()
    have = {compounds.key_of(c) for d in decks if not d.get('passage') for c in d['cards']}
    now = lambda k: k if k in have else card_history.end_of(k, history)
    links = {}
    for k, parts in load().items():
        to = now(k)
        tos = [q for p in parts if (q := now(p)) and to and thai_of(q) in thai_of(to) and q != to]
        if tos:
            links[to] = tos
        if len(tos) < len(parts):
            print(f'dropped: {k} = {parts}')
    save(links, {(now(k), w) for k, w in load_not() if now(k)})


def main(args):
    decks = card_history.decks_now()
    if args[:1] == ['todo']:
        rows = todo(decks)
        for k, w, ps in rows:
            print(f'{k}\t{w}: ' + ' | '.join(ps))
        print(f'{len(rows)} undecided')
        return 0
    if args[:1] == ['set']:
        links, nots = load(), load_not()
        key, part = args[1], args[2]
        if part == '-':
            links[key] = [p for p in links.get(key, []) if thai_of(p) != args[3]]
            nots.add((key, args[3]))
        else:
            links[key] = [*dict.fromkeys([*links.get(key, []), part])]
            nots.discard((key, thai_of(part)))
        found = problems(decks, links)
        if not found:
            save(links, nots)
    else:
        if '--write' in args:
            follow(decks)
        found = problems(decks)
        print(f'{len(load())} words linked, {len(load_not())} decided against; {len(todo(decks))} undecided (todo)')
    for p in found:
        print('  ' + p)
    return 1 if found else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
