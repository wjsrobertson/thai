"""Where words come from (2026-12-29, the user's request: "research the etymology of each word").

The research is tools/specs/etymology.json, a line a card key (thai::english), each spelling's origin decided by
hand from its sources: {"sure", "source", "summary", "note"}. The app has the summaries only (the user's call: "keep
the summary line and longer text, but in the app we will only have the summary line"), as data/etymology.json, card
key -> summary, at the foot of the word dialog (word-dialog.js originSection). By card, as compounds.json is: ผม "I"
isn't ผม "hair", nor บน "on" the vow in สินบน.

  sure      sure: a source gives it. likely: the source hedges, or the joining of its parts is ours; the summary says
            "perhaps" where it matters. partial: relatives known (Lao …), not the origin. unknown: none found.
            The app shows sure and likely.
  khmer     the word in today's Khmer, [script, romanised, what it means if that's worth saying], from Wiktionary too (2026-12-31): Old Khmer has no voice to
            say it, and today's has. The app's line ends with it (with_khmer), and it plays there.
  cantonese an Old Chinese word in today's Cantonese, [[character, Jyutping], …] (2026-12-31, the user's pick), for the same reason; the reading
            is Unicode's (Unihan kCantonese), Wiktionary's where it has two. Not Mandarin: Cantonese kept the endings, as Thai did (針 zam, เข็ม).
  source    wiktionary; parts (each part from Wiktionary, that they're these two is ours); own (no source: a plain
            English loan, an exclamation); web (says so in the note); none.

Its source is Wiktionary's Thai entries, as kaikki.org extracts them (CC BY-SA 4.0, credited in Settings → About), kept
outside the repo: ~/Development/datasets/wiktionary-thai/thai.jsonl, from
https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl. Only what a source says goes in: an origin made
up from memory sounds as good as a real one, and nobody would notice.

    python3 -u tools/etymology.py                 # check (audit_decks.py --errors runs it too)
    python3 -u tools/etymology.py --write         # follow keys that changed (data/card-history.json), and rebuild the app's file
    python3 -u tools/etymology.py todo [N]        # the next N spellings with no entry (100), most used first, and what Wiktionary says
    python3 -u tools/etymology.py add FILE        # entries, one a line, and rebuild
    python3 -u tools/etymology.py try FILE        # the same, saving nothing
    python3 -u tools/etymology.py look WORD…      # what Wiktionary says of any words, a compound's parts say

A line for `add` is word|code|summary|note, the note optional. word@2 is its second card in `todo`'s order, word alone
all of them. The code is s, l, p or u (sure, likely, partial, unknown), then P (parts), M (own) or W (web) if it isn't
Wiktionary's. In the summary, T:*paj "to go" is short for An old Tai word (Proto-Tai *paj "to go"), ST: for
Proto-Southwestern Tai, and E:vote for From English "vote". A partial's summary is the relative alone, Lao ຜ່ານ, or a sentence.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import card_history

ROOT = Path(__file__).resolve().parent.parent
SPEC = ROOT / 'tools' / 'specs' / 'etymology.json'
OUT = ROOT / 'data' / 'etymology.json'
WIKTIONARY = Path.home() / 'Development' / 'datasets' / 'wiktionary-thai' / 'thai.jsonl'
SURE = {'s': 'sure', 'l': 'likely', 'p': 'partial', 'u': 'unknown'}
SOURCE = {'': 'wiktionary', 'P': 'parts', 'M': 'own', 'W': 'web'}
SHOWN = ('sure', 'likely')


def key_of(c):
    return f"{c['thai']}::{c['english']}"


def words(decks):
    """Thai -> its cards' keys, in the topics' order: word topics' cards, but Thai Script's."""
    out = defaultdict(list)
    for d in decks:
        if d.get('passage') or d.get('phrases') or d['category'] == 'Thai Script':
            continue
        for c in d['cards']:
            if key_of(c) not in out[c['thai']]:
                out[c['thai']].append(key_of(c))
    return out


def every_key(decks):
    return {key_of(c) for d in decks if not d.get('passage') for c in d['cards']}


def load(path=SPEC):
    return json.loads(path.read_text()) if path.exists() else {}


def lines(data):
    # One a line, sorted, so a change is a small diff.
    j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    return '{\n' + ',\n'.join(f'{j(k)}:{j(data[k])}' for k in sorted(data)) + '\n}\n'


def with_today(e):
    # Without Jyutping's tone number, which nothing here explains (2026-12-31, the user of 六 (luk6): "why does the chinese say (luk6)").
    text = with_khmer(e)
    if 'cantonese' in e:
        text += ' Cantonese today: ' + ' or '.join(f'{w} ({said.rstrip("123456")})' for w, said in e['cantonese']) + '.'
    return text


def with_khmer(e):
    """The line with today's Khmer word: in its place where the line has it romanised already, or at the end."""
    text = e['summary']
    if 'khmer' not in e:
        return text
    word = e['khmer'][0] + (f" ({e['khmer'][1]})" if e['khmer'][1:] else '') + (f', "{e["khmer"][2]}"' if e['khmer'][2:] else '')
    if e['khmer'][1:]:
        said = re.compile(r'(?<!Old )(?<!Middle )(?<!Mon-)(Khmer (?:has )?)' + re.escape(e['khmer'][1]) + r'(?![^\W\d_])')
        if said.search(text):
            return said.sub(lambda m: m[1] + word, text, count=1)
    return f'{text} Khmer today: {word}.'


def for_app(spec):
    return {k: with_today(e) for k, e in spec.items() if e['sure'] in SHOWN}


def save(spec):
    SPEC.write_text(lines(spec))
    OUT.write_text(lines(for_app(spec)))


def problems(decks):
    """What's wrong with the two files, against the cards there are now."""
    spec, have = load(), every_key(decks)
    out = [f'{k}: no such card (python3 -u tools/etymology.py --write follows a renamed one)' for k in spec if k not in have]
    if load(OUT) != for_app(spec):
        out.append("data/etymology.json isn't what tools/specs/etymology.json makes (--write)")
    return out


def follow(decks):
    history, have, spec = card_history.load(), every_key(decks), {}
    for k, e in load().items():
        to = k if k in have else card_history.end_of(k, history)
        # A card reworded to another Thai word has another origin.
        if to and to in have and to.split('::')[0] == k.split('::')[0]:
            spec.setdefault(to, e)
        else:
            print(f'dropped: {k}')
    save(spec)


def summary(code, text):
    """The full summary of `add`'s short one."""
    m = re.match(r'(S?)T:(.*)$', text)
    if m:
        form, from_ = re.match(r'(.*?)(, (?:or |perhaps |in the end )*(?:from|borrowed|perhaps)\b.*)?$', m[2]).groups()
        text = f"An old Tai word (Proto-{'Southwestern ' if m[1] else ''}Tai {form}){from_ or ''}"
    elif text.startswith('E:'):
        text = f'From English "{text[2:]}"'
    elif code == 'p' and not text.endswith('.'):
        text = f'Shared with a neighbour ({text}); not traced further back'
    elif code == 'u' and not text:
        text = 'Origin not found'
    return text if re.search(r'[.?!]"?$', text) else text + '.'


def add(decks, path, dry=False):
    spec, have, bad = load(), words(decks), []
    new = {}
    for n, line in enumerate(Path(path).read_text().splitlines(), 1):
        if not line.strip():
            continue
        word, code, *rest = line.split('|')
        text, note = (rest + ['', ''])[:2]
        thai, _, which = word.partition('@')
        keys = have.get(thai, [])
        if which:
            keys = keys[int(which) - 1:int(which)]
        if not keys or len(rest) > 2 or code[0] not in SURE or code[1:] not in SOURCE or (code[0] in 'slp' and not text):
            bad.append(f'{n}: {line}')
            continue
        entry = {'sure': SURE[code[0]], 'source': 'none' if code[0] == 'u' else SOURCE[code[1:]], 'summary': summary(code[0], text)}
        if note:
            entry['note'] = note
        for k in keys:
            new[k] = {**entry, **{x: spec[k][x] for x in ('khmer', 'cantonese') if x in spec.get(k, {})}}
    if bad:
        print('Nothing added:', *bad, sep='\n  ')
        return 1
    spec.update(new)
    if not dry:
        save(spec)
    print(f'{len(new)} cards; now {len(spec)}:', dict(Counter(e['sure'] for e in spec.values())))
    # A spelling with some of its cards left out.
    left = [k for t in {k.split('::')[0] for k in new} for k in have[t] if k not in spec]
    if left:
        print('no entry for:', *left, sep='\n  ')
    return 0


def undecided(decks):
    """Spellings with no entry, not made of others (compounds.json, a card's own `words`), most used first."""
    comp = json.loads((ROOT / 'data' / 'compounds.json').read_text())
    split = {key_of(c) for d in decks for c in d['cards'] if len(c.get('words') or []) > 1}
    rank = {w: i for i, w in enumerate(json.loads((ROOT / 'data' / 'frequency.json').read_text())['words'])}
    spec = load()
    out = [t for t, ks in words(decks).items() if ' ' not in t and any(k not in spec and k not in comp and k not in split for k in ks)]
    return sorted(out, key=lambda t: (rank.get(t, len(rank)), t))


def said(text):
    """Wiktionary's etymology, short: without the relatives' own scripts, and only the first few of them."""
    text = re.sub(r'[\u1000-\u109f\u1780-\u17ff\u1950-\u19df\u1a00-\u1aff\u0900-\u097f\ua9e0-\ua9ff\uaa60-\uaadf\ufe00\U00011700-\U0001173f]+', '', text)
    parts = re.split(r'(?<=[.)])\s+(?=[A-Z])|\n', text)
    return re.sub(r'\s+', ' ', ' '.join(p[:75] if re.match(r'In \w+ ?\w* Tai, c|Cognate|In other', p) else p for p in parts))[:420]


def show(words_, have):
    entries = defaultdict(list)
    for line in WIKTIONARY.open():
        e = json.loads(line)
        entries[e['word']].append(e)
    for t in words_:
        print(f'# {t} | ' + ' | '.join(k.split('::', 1)[1] for k in have.get(t, [])))
        seen = {}
        for e in entries.get(t, []):
            means = ';'.join((s.get('glosses') or ['-'])[-1][:32] for s in e['senses'][:2])
            seen.setdefault(said(e.get('etymology_text', '')), []).append(f"{e['pos'][:4]} {means}")
        for text, senses in seen.items():
            print('  ', ' / '.join(senses[:2]), '||', text or '-')


def main(args):
    decks = card_history.decks_now()
    if args[:1] == ['todo']:
        left = undecided(decks)
        show(left[:int(args[1]) if len(args) > 1 else 100], words(decks))
        print(f'{len(left)} left')
        return 0
    if args[:1] == ['look']:
        show(args[1:], words(decks))
        return 0
    if args[:1] in (['add'], ['try']):
        return add(decks, args[1], dry=args[0] == 'try')
    if '--write' in args:
        follow(decks)
    found = problems(decks)
    spec = load()
    print(f'{len(spec)} cards:', dict(Counter(e['sure'] for e in spec.values())), f'; {len(undecided(decks))} spellings left (todo)')
    for p in found:
        print('  ' + p)
    return 1 if found else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
