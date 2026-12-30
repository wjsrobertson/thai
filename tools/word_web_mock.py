"""mockups/word-web.json: the words and links the Word family web's mock-up draws (docs/feature-ideas.md, 7).

One record a line: t Thai, r transliteration, e English, k its place in Most used (0: not there),
p its parts (record numbers, data/compounds.json), s words it looks to be part of by spelling alone:
their Thai splits into this word and other cards, or this word is one end of it, and no link says so.
Those are candidates to judge by hand, not links (กำลัง is no กำ + ลัง).

    python3 -u tools/word_web_mock.py          # what's missing, counted
    python3 -u tools/word_web_mock.py --write
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASIDE = {'Thai Script', 'Southern Thai', 'Isan Thai', 'Northern Thai', 'Slang & Swearing'}  # as tools/compounds.py


def main():
    data = json.loads((ROOT / 'data/decks.json').read_text())
    decks = data['decks'] if isinstance(data, dict) else data
    comp = json.loads((ROOT / 'data/compounds.json').read_text())
    rank = {w: i + 1 for i, w in enumerate(json.loads((ROOT / 'data/frequency.json').read_text())['words'])}
    cards, phrases = {}, set()
    for d in decks:
        if d.get('category') in ASIDE or d.get('category') == 'Reading':
            continue
        for c in d.get('cards', []):
            k = f"{c['thai']}::{c['english']}"
            cards.setdefault(k, c)
            if d.get('phrases') or c.get('words'):
                phrases.add(k)
    nodes = set(comp) | {p for ps in comp.values() for p in ps}
    kids = defaultdict(set)
    for k, ps in comp.items():
        for p in ps:
            kids[p].add(k)

    def under(k, seen):
        for c in kids[k] - seen:
            seen.add(c)
            under(c, seen)
        return seen

    parts = [p for p in kids if len(p.split('::')[0]) >= 2]
    reach = {}
    for p in parts:
        reach.setdefault(p.split('::')[0], set()).update({x.split('::')[0] for x in under(p, set())})
    # Each spelling's candidates go to the card of it with the most compounds.
    best = {}
    for p in parts:
        t = p.split('::')[0]
        if t not in best or len(kids[p]) > len(kids[best[t]]):
            best[t] = p
    spell = defaultdict(set)
    for k in cards:
        t = k.split('::')[0]
        if ' ' in t or k in phrases:
            continue
        for i in range(len(t)):
            for j in (i + 2, i + 3, i + 4, i + 5, i + 6, i + 7, i + 8):
                w = t[i:j]
                if j > len(t) or w == t or w not in best or t in reach[w]:
                    continue
                if i and j < len(t):
                    continue
                rest = t[:i] or t[j:]
                # No cut before a vowel or mark that leans on the letter before it, or after a leading vowel.
                if len(rest) < 2 or rest[0] in 'ะาำิีึืุู็่้๊๋์ๆั' or t[j:j + 1] in tuple('ะาำิีึืุู็่้๊๋์ๆั') or t[:i][-1:] in tuple('เแโใไ'):
                    continue
                spell[best[w]].add(k)
    n = sum(map(len, spell.values()))
    print(f'{len(nodes)} words, {len(comp)} compounds; {n} unlinked by spelling, over {len(spell)} words,'
          f' {len(set().union(*spell.values()))} different')
    for w in ('ใจ', 'น้ำ', 'หน้า', 'รถ', 'ตา'):
        print(w, len(kids[best[w]]), 'linked;', len(spell[best[w]]), 'more:', ' '.join(sorted(x.split('::')[0] for x in spell[best[w]])))
    if '--write' not in sys.argv:
        return
    want = sorted(nodes | set().union(*spell.values()))
    at = {k: i for i, k in enumerate(want)}
    rows = []
    for k in want:
        c = cards.get(k) or {}
        t, e = k.split('::', 1)
        rows.append(json.dumps(dict(t=t, r=c.get('translit', ''), e=e, k=rank.get(t, 0), p=[at[p] for p in comp.get(k, [])],
                                    s=sorted(at[x] for x in spell.get(k, ()))), ensure_ascii=False, separators=(',', ':')))
    (ROOT / 'mockups/word-web.json').write_text('[\n' + ',\n'.join(rows) + '\n]\n')
    print('wrote', len(rows), 'no translit:', sum('"r":""' in r for r in rows))


if __name__ == '__main__':
    main()
