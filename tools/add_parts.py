"""Word cards from a spec, with the compounds each is a part of (2026-12-29: tools/specs/compound-parts-*.txt, whose
head says its columns). Adds each card to its topic, its tag to nouns.json, and the splits to compounds.json (out of
not-compounds.txt). A part's card is found by its Thai; with several, `~words` in its English, `~=word` one whole meaning,
`~==english` all of it.
A whole alone, with no parts ("ชั่วโมง"), is a family link instead: not every part has a card (family_links.py, 2026-12-30).
Everything's checked first: nothing is written with a problem.
    python3 -u tools/add_parts.py SPEC [--write]"""
import re
import sys

import compounds
import decks_io
import family_links
import nouns

MAX = 25


def main(path, write):
    data = decks_io.load()
    topics = {d['id']: d for d in data['decks'] if not d.get('passage')}
    comp, nots, tags = compounds.load(), compounds.load_not(), nouns.load()
    bad, added, splits = [], [], []
    rows = [[x.strip() for x in line.split('|')] for line in open(path, encoding='utf-8') if line.strip() and line[0] != '#']
    for thai, translit, english, topic, tag, _ in rows:
        d = topics.get(topic)
        key = f'{thai}::{english}'
        if not d or tag not in nouns.TAGS:
            bad.append(f'{key}: no topic {topic}, or tag {tag}')
        elif any(decks_io.key(c) == key for c in d['cards']):
            print('there already', key)
        else:
            d['cards'].append({'thai': thai, 'translit': translit, 'english': english})
            tags[key] = tag
            added.append(key)
    for d in topics.values():
        if len(d['cards']) > MAX and d['category'] != 'Thai Script':
            bad.append(f"{d['id']}: {len(d['cards'])} cards")
    by, words = {}, {}
    for d in topics.values():
        for c in d['cards']:
            if d['category'] != 'Thai Script':
                by.setdefault(c['thai'], {})[decks_io.key(c)] = c
                if not d.get('phrases'):
                    words.setdefault(c['thai'], {})[decks_io.key(c)] = c

    def find(part):
        thai, _, want = part.partition('~')
        keys = list(by.get(thai, {}))
        gloss = lambda k: k.split('::', 1)[1]
        if want.startswith('=='):
            keys = [k for k in keys if gloss(k) == want[2:]]
        elif want.startswith('='):
            keys = [k for k in keys if want[1:] in [re.sub(r'\(.*?\)', '', g).strip() for g in re.split(r'[/,;]', gloss(k))]]
        elif want:
            keys = [k for k in keys if want in gloss(k)]
        if len(keys) != 1:
            bad.append(f'{part}: {keys or "no card"}')
            return None
        return keys[0]

    links, away, linked = family_links.load(), family_links.load_not(), 0
    for row in rows:
        card = f'{row[0]}::{row[2]}'
        for one in filter(None, (s.strip() for s in row[5].split(';'))):
            if ' = ' not in one:
                wholes = [k for k in words.get(one, {}) if k != card]
                if not wholes or row[0] not in one:
                    bad.append(f'{one}: no card, or {row[0]} is not in it')
                for w in wholes:
                    links[w] = [*dict.fromkeys([*links.get(w, []), card])]
                    away.discard((w, row[0]))
                    linked += 1
                continue
            whole, parts = re.split(r'\s=\s', one, maxsplit=1)
            names = [p.strip() for p in parts.split(' + ')]
            keys = [find(p) for p in names]
            if ''.join(p.partition('~')[0] for p in names) != whole:
                bad.append(f'{one}: not spelt so')
            wholes = [k for k in words.get(whole, {}) if '(classifier)' not in k]
            if not wholes:
                bad.append(f'{whole}: no card')
            for w in wholes:
                if w in comp and comp[w] != keys:
                    print('was', w, comp[w])
                splits.append((w, keys))
    print(f'{len(added)} cards, {len(splits)} compounds, {linked} family links; {len(bad)} problems')
    print('\n'.join(bad))
    if bad or not write:
        return bool(bad)
    for w, keys in splits:
        comp[w] = keys
        nots.discard(w)
        away -= {(w, k.split('::')[0]) for k in keys}
    decks_io.save(data)
    compounds.save(comp, nots)
    nouns.save(tags)
    family_links.save(links, away)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1], '--write' in sys.argv))
