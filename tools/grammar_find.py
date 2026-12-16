#!/usr/bin/env python3
"""Finds examples for the Grammar section (grammar.js): recorded cards and story lines with some Thai in them.

  python3 tools/grammar_find.py ให้ ถูก=12        each word's matches, shortest first (default 14, or =N)
  python3 tools/grammar_find.py --lines ให้=12    only story lines of 3 to 7 words, as Quiz wants; not dialect or rude ones
  python3 tools/grammar_find.py --topic ID ...    a topic's cards, with their notes

A story line shows its word breaks (|), which Put in order's tiles are cut at. Only what has a recording is
listed: no sentence is recorded for Grammar (the user's call, 2026-12-16)."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DECKS = json.loads((ROOT / 'data/decks.json').read_text())['decks']
RECORDED = json.loads((ROOT / 'data/audio/manifest.json').read_text())['th']['files']


def main(args):
    if args[:1] == ['--topic']:
        for deck in DECKS:
            if deck['id'] in args[1:]:
                print(f"\n== {deck['id']}: {deck['name']}. {deck.get('description', '')}")
                for c in deck['cards']:
                    print(f"{c['thai']} [{c.get('translit', '')}] {c['english']}" + (f"  -- {c['note']}" if c.get('note') else ''))
        return
    quiz = args[:1] == ['--lines']
    args = args[1:] if quiz else args
    seen, rows = set(), []
    for deck in DECKS:
        for c in deck['cards']:
            if c['thai'] not in seen and c['thai'] in RECORDED:
                seen.add(c['thai'])
                rows.append((c['thai'], 'card', c['english'], c['thai']))
    for deck in DECKS:
        for line in deck.get('passage', []):
            th = line['th'].replace('|', '').replace('_', ' ')
            if not re.match(r'^[^ ]+: ', line['th']) and th in RECORDED and th not in seen:
                seen.add(th)
                rows.append((th, deck['id'], line['en'], line['th']))
    if quiz:
        aside = re.compile(r'south|isan|north|fight|rage|locker|swear|rude|assault|hit$|brothel|raid|porn|sex')
        rows = [r for r in rows if r[1] != 'card' and 3 <= len(re.findall(r'[^| ]+', r[3])) <= 7 and not aside.search(r[1]) and '"' not in r[2]]
    for arg in args:
        word, _, n = arg.partition('=')
        # A word as a story line breaks it (|word|), or anywhere with several words; a card's is anywhere.
        whole = re.compile(r'(^|[| ])' + r'\|?'.join(map(re.escape, word)) + r'($|[| ])')
        hits = [r for r in rows if word in r[0] and (r[1] == 'card' or whole.search(r[3]))]
        hits = [h for h in hits if h[0] != word]
        hits.sort(key=lambda r: len(r[0]))
        print(f'\n## {word} ({len(hits)})')
        for th, src, en, marked in hits[:int(n or 14)]:
            print(f'{marked}  = {en}' + ('' if src == 'card' else f'  ({src})'))


main(sys.argv[1:])
