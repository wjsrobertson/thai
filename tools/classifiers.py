"""data/classifiers.json: the Classifiers section's data (app.js, clf*), from a spec in tools/specs.

The user's call, 2026-11-29: classifiers as a section of their own ("not something bolted on top of
existing sections"), Explore | Cards | Quiz, the everyday set first. The spec lists each classifier
with what it counts and its nouns, each with the number it's shown with, its English as counted
("three cars"), and any alternative classifier with a note. This adds the Thai's transliterations
from the cards (every classifier and noun must have one: the word dialog opens on it, and its
recording is the card's) and the counted phrase's, joined from its parts.

    python3 -u tools/classifiers.py          # writes data/classifiers.json from the newest spec
    python3 -u tools/classifiers.py check    # checks the spec, writes nothing

Each classifier names its card in Words' Grammar → Classifiers topics (`card`, its key): Classifiers'
Flashcards are those cards, so their progress is shared.

Then `python3 -u tools/gen_audio.py` records the counted phrases.
"""
import glob
import json
import os
import sys

import decks_io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPECS = sorted(glob.glob(os.path.join(ROOT, 'tools', 'specs', 'classifiers-*.json')))
OUT = os.path.join(ROOT, 'data', 'classifiers.json')
NUMBERS = ['สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า', 'สิบ']


def cards_by_thai():
    """Thai -> the first word card with it (not a story's): its translit and English."""
    out = {}
    for d in decks_io.load()['decks']:
        if d.get('passage'):
            continue
        for c in d['cards']:
            out.setdefault(c['thai'], c)
    return out


def classifier_cards():
    """Thai -> the key of its classifier card in Words' Grammar → Classifiers topics ('classifier' in
    its English): Classifiers' Flashcards are those cards, sharing their progress (the user's call,
    2026-11-29: "share progress")."""
    out = {}
    for d in decks_io.load()['decks']:
        if d.get('group') != 'Classifiers' or d.get('phrases'):
            continue
        for c in d['cards']:
            if 'classifier' in c['english']:  # '(classifier) …', or ช่อ's and แท่ง's "classifier for …"
                out.setdefault(c['thai'], decks_io.key(c))
    return out


def build(spec, cards):
    errors = []
    keys = classifier_cards()
    cats = {k['id'] for k in spec.get('categories', [])}
    out = []
    for c in spec['classifiers']:
        card = cards.get(c['thai'])
        if not card:
            errors.append(f"{c['thai']}: the classifier has no card")
            continue
        nouns = []
        for n in c['nouns']:
            where = f"{c['thai']} / {n['thai']}"
            noun = cards.get(n['thai'])
            if not noun:
                errors.append(f'{where}: the noun has no card')
                continue
            num = n['phrase'][len(n['thai']):-len(c['thai'])] if n['phrase'].startswith(n['thai']) and n['phrase'].endswith(c['thai']) else None
            if num not in NUMBERS:
                errors.append(f"{where}: the phrase {n['phrase']} isn't noun + number + classifier")
                continue
            if n.get('alt') and n['alt'] not in cards:
                errors.append(f"{where}: the alternative {n['alt']} has no card")
            nouns.append({
                'thai': n['thai'], 'translit': noun['translit'], 'english': n['english'],
                'phrase': n['phrase'], 'phraseTranslit': ' '.join([noun['translit'], cards[num]['translit'], card['translit']]),
                'phraseEnglish': n['phrase_en'],
                **({'alt': n['alt'], 'altTranslit': cards[n['alt']]['translit']} if n.get('alt') else {}),
                **({'note': n['note']} if n.get('note') else {}),
            })
        if not nouns:
            errors.append(f"{c['thai']}: no nouns")
        if c['thai'] not in keys:
            errors.append(f"{c['thai']}: no classifier card in the Grammar → Classifiers topics, for Flashcards")
        if c.get('category') not in cats:
            errors.append(f"{c['thai']}: no category, or one not in the spec's categories")
        out.append({'thai': c['thai'], 'translit': card['translit'], 'counts': c['counts'], 'tier': int(c['tier']),
                    'category': c.get('category'), 'card': keys.get(c['thai']), 'nouns': nouns})
    return out, errors


def main():
    if not SPECS:
        sys.exit('No tools/specs/classifiers-*.json')
    spec = json.load(open(SPECS[-1], encoding='utf-8'))
    data, errors = build(spec, cards_by_thai())
    for e in errors:
        print('ERROR', e)
    n = sum(len(c['nouns']) for c in data)
    print(f'{len(data)} classifiers, {n} nouns, from {os.path.relpath(SPECS[-1], ROOT)}; {len(errors)} errors')
    if errors or sys.argv[1:] == ['check']:
        return 1 if errors else 0
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'source': os.path.relpath(SPECS[-1], ROOT), 'categories': spec['categories'], 'classifiers': data}, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(f'wrote {os.path.relpath(OUT, ROOT)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
