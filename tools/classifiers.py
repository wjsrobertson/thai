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

Each noun lists the word cards it's the same word as (`cards`, their keys), for the word dialog's
Classifier (2026-12-02, the user: "add classifiers to the word page for nouns"): the cards with its
Thai whose English shares a word with the noun's ("car / vehicle", "cars"), or that were checked by
hand (SAME); never a classifier's own card, a Script topic's (its English is a spelling rule), or one
checked and found another sense (DIFFERENT: แก้ว the material isn't glasses). `check` lists any card
with a noun's Thai and no shared word that isn't in SAME or DIFFERENT yet, to be decided.

More nouns, for the word dialog only (2026-12-02, step 2 of the user's "step 1 then step 2": every
countable noun its classifier, most used first): tools/specs/noun-classifiers.json, a word card's key
(thai::english; tools/nouns.py tags it `n`) to its classifier and counted phrase,
    {"clf": "ตัว", "english": "dogs", "phrase": "หมาสามตัว", "phrase_en": "three dogs"}
or {"clf": "self", "english": "countries", "phrase": "สามประเทศ", "phrase_en": "three countries"} for
a noun counted by itself (a number and the noun: units, places, ประเทศ, คน), which go in the data's
top-level `self` (`link` when a classifier of the same Thai is the same word: คน, not งาน the land
measure); {"clf": "ร้าน", "plain": true, "counts": "shops", …} for a classifier the section doesn't
have (no card or dialog: ร้าน, ฝ่าย, แอป; and งาน for events, as the section's งาน is the land measure),
in the top-level `plain`; or {"clf": null, "why": "…"} for a noun decided to have none worth teaching. They go in each
classifier's `more`, not its `nouns`: the Classifiers section's examples, Flashcards' notes and Quiz
stay the hand-picked ones. A classifier not in the spec (a repeater such as ตอ, ตอไม้สามตอ) is listed
as WANTS, not built, till it has an entry and a card.

The counted phrases have no recordings: the app says each from its words' clips, the noun's, the
number's and the classifier's (app.js, speakAndWait; 2026-12-02, the user: "recordings waste
bandwidth and space for users"). So a plain classifier needs a card of its own, to have a clip.
"""
import glob
import json
import os
import re
import sys

import decks_io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPECS = sorted(glob.glob(os.path.join(ROOT, 'tools', 'specs', 'classifiers-*.json')))
OUT = os.path.join(ROOT, 'data', 'classifiers.json')
# Checked by hand (2026-12-02): the noun's sense, though no word of the English is shared.
SAME = {
    'กลอน::klon (rhyming verse)', 'ของขวัญ::gift', 'คำศัพท์::vocabulary', 'น้ำอัดลม::fizzy drink',
    'พระมหากษัตริย์::the monarch', 'ยา::medicine / drug', "ลูก::child / kid (one's own)", 'สมุด::exercise book',
    'หมู::pig', 'หมู::fatso (lit. pig)', 'อาจารย์::professor / instructor', 'อาหาร::food', 'เครื่องบิน::airplane',
}
# Checked by hand (2026-12-02): another sense of the Thai (a word shared, or none), not the noun counted.
DIFFERENT = {
    'แก้ว::glass (the material)', 'นก::Nok (nickname; lit. bird)', 'ตา::grandfather (maternal)', 'หนัง::leather',
    'เวลา::time / when', 'นก::to strike out (lit. bird)', 'แกง::to prank / set up / stitch up (lit. curry)',
    'ไข่::balls (lit. eggs)', 'นม::tits (lit. milk)', 'แขก::Indian / South Asian / Muslim (lit. guest)',
    'ตั๋ว::to lie, fib (Northern, Isan)', 'ส้ม::sour (Northern)', 'ตา::grandpa (any old man)', 'นม::breast / teat',
    'ข้าวสาร::Khao San Road', 'ชา::numb', 'ลูก::young (of an animal)', 'หนัง::hide, skin', 'ประตู::goal',
    'ฟัน::to slash, hack (with a blade or elbow)', 'พิซซ่า::Article 112 (code word, lit. pizza)',
}
MORE = os.path.join(ROOT, 'tools', 'specs', 'noun-classifiers.json')
NO_LINK = set()  # a self noun not to link to the classifier of its Thai (งาน was, till its entry took events, 2026-12-02)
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


def word_cards():
    """Thai -> every word card with it: not a story's, a topic of phrases', or a Script topic's."""
    out = {}
    for d in decks_io.load()['decks']:
        if d.get('passage') or d.get('phrases') or d['id'].startswith('script-'):
            continue
        for c in d['cards']:
            if decks_io.key(c) not in {decks_io.key(x) for x in out.get(c['thai'], [])}:
                out.setdefault(c['thai'], []).append(c)
    return out


def words_of(english):
    """An English's words, each with its singulars (cars: car; knives: knife; stories: story)."""
    out = set()
    for w in re.findall(r'[a-z]+', re.sub(r'\(.*?\)', '', english.lower())):
        if w in {'a', 'an', 'the', 'of', 'to', 'and', 'or', 'for', 'in', 'on', 'with', 'one', 'some', 'kind', 'piece'}:
            continue
        out.add(w)
        if w.endswith('ies'):
            out.add(w[:-3] + 'y')
        if w.endswith('ves'):
            out |= {w[:-3] + 'fe', w[:-3] + 'f'}
        if w.endswith('es'):
            out.add(w[:-2])
        if w.endswith('s'):
            out.add(w[:-1])
    return out


def same_cards(thai, english, words, undecided):
    """The keys of the word cards that are this noun (see the docstring); an undecided one noted."""
    out = []
    for c in words.get(thai, []):
        k = decks_io.key(c)
        if c['english'].startswith('(classifier)') or k in DIFFERENT:
            continue
        if k in SAME or words_of(c['english']) & words_of(english):
            out.append(k)
        else:
            undecided.add(f'{k}  (the noun: {english})')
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


def build(spec, cards, undecided=None):
    errors = []
    words = word_cards()
    undecided = set() if undecided is None else undecided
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
                'cards': same_cards(n['thai'], n['english'], words, undecided),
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


def build_more(data, cards, errors, wants):
    """tools/specs/noun-classifiers.json into each classifier's `more` (see the docstring)."""
    if not os.path.exists(MORE):
        return
    by = {c['thai']: c for c in data}
    words = {decks_io.key(c): c for d in decks_io.load()['decks'] for c in d['cards']}
    selfs, plains = [], []
    for key, e in json.load(open(MORE, encoding='utf-8')).items():
        if not e.get('clf'):
            continue
        noun = words.get(key)
        if not noun:
            errors.append(f'{key}: no card with that key')
            continue
        if e['clf'] == 'self':
            num = e['phrase'][:-len(noun['thai'])] if e['phrase'].endswith(noun['thai']) else None
            if num not in NUMBERS:
                errors.append(f"self / {key}: the phrase {e['phrase']} isn't number + noun")
                continue
            selfs.append({
                'thai': noun['thai'], 'translit': noun['translit'], 'english': e['english'],
                'phrase': e['phrase'], 'phraseTranslit': f"{cards[num]['translit']} {noun['translit']}",
                'phraseEnglish': e['phrase_en'], 'cards': [key],
                'link': noun['thai'] in by and noun['thai'] not in NO_LINK,
            })
            continue
        if e.get('plain'):
            num = e['phrase'][len(noun['thai']):-len(e['clf'])] if e['phrase'].startswith(noun['thai']) and e['phrase'].endswith(e['clf']) else None
            if num not in NUMBERS:
                errors.append(f"plain / {key}: the phrase {e['phrase']} isn't noun + number + classifier")
                continue
            if e['clf'] not in cards:
                errors.append(f"plain / {key}: {e['clf']} has no card, so no clip to say the phrase from")
                continue
            ct = cards[e['clf']]['translit']
            plains.append({
                'thai': noun['thai'], 'english': e['english'], 'clf': e['clf'], 'counts': e['counts'],
                'phrase': e['phrase'], 'phraseTranslit': ' '.join(filter(None, [noun['translit'], cards[num]['translit'], ct])),
                'phraseEnglish': e['phrase_en'], 'cards': [key],
            })
            continue
        c = by.get(e['clf'])
        if not c:
            wants.add(f"{e['clf']} (for {key})")
            continue
        where = f"{e['clf']} / {key}"
        num = e['phrase'][len(noun['thai']):-len(c['thai'])] if e['phrase'].startswith(noun['thai']) and e['phrase'].endswith(c['thai']) else None
        if num not in NUMBERS:
            errors.append(f"{where}: the phrase {e['phrase']} isn't noun + number + classifier")
            continue
        c.setdefault('more', []).append({
            'thai': noun['thai'], 'translit': noun['translit'], 'english': e['english'],
            'phrase': e['phrase'], 'phraseTranslit': ' '.join([noun['translit'], cards[num]['translit'], cards[c['thai']]['translit']]),
            'phraseEnglish': e['phrase_en'], 'cards': [key],
        })
    return selfs, plains


def main():
    if not SPECS:
        sys.exit('No tools/specs/classifiers-*.json')
    spec = json.load(open(SPECS[-1], encoding='utf-8'))
    undecided = set()
    data, errors = build(spec, cards_by_thai(), undecided)
    wants = set()
    selfs, plains = build_more(data, cards_by_thai(), errors, wants) or ([], [])
    for w in sorted(wants):
        print('WANTS A CLASSIFIER ENTRY', w)
    for e in errors:
        print('ERROR', e)
    for u in sorted(undecided):
        print('UNDECIDED (SAME or DIFFERENT?)', u)
    n = sum(len(c['nouns']) for c in data)
    more = sum(len(c.get('more', [])) for c in data)
    print(f'{more} more nouns for the word dialog, {len(selfs)} counted by themselves, {len(plains)} by a classifier the section lacks, {len(wants)} wanting a classifier entry')
    print(f'{len(data)} classifiers, {n} nouns, from {os.path.relpath(SPECS[-1], ROOT)}; {len(errors)} errors')
    if errors or sys.argv[1:] == ['check']:
        return 1 if errors else 0
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'source': os.path.relpath(SPECS[-1], ROOT), 'categories': spec['categories'], 'classifiers': data, 'self': selfs, 'plain': plains}, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(f'wrote {os.path.relpath(OUT, ROOT)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
