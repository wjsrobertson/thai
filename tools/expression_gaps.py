"""Expressions we're missing (2026-12-04, the user's call after the ชีวิต topic: "makes me think we
must be missing more cool stuff"). ชีวิต had ten compound cards and no expressions; this finds words
like it, and the phrases the app lacks, from spoken Thai rather than hunches.

Two reports, from research/freq (film and TV subtitles, see subs.py):
  words    common words (subs_cardwords.tsv rank) with few or no phrase cards that contain them:
           the ชีวิต kind of blind spot. Ranked by how common the word is over how many phrases use it.
  chunks   subtitle chunks (subs_chunks.tsv: Thai subtitles space phrases, not words) of two or more
           words that no card covers, once a closing particle (นะ, ครับ, เลย…) is set aside. With a
           word, only the chunks that hold it.

    python3 -u tools/expression_gaps.py words [N]          # N words (default 60)
    python3 -u tools/expression_gaps.py chunks [WORD] [N]  # N chunks (default 80)

Its lists are for choosing from by hand: a chunk can be a fragment, a name or a subtitle's quirk,
and a saying still gets checked against Thai sources before it's added (docs/thai-writing.md)."""
import json
import sys
from collections import defaultdict
from pathlib import Path

import decks_io

FREQ = decks_io.ROOT / 'research' / 'freq'
# Set aside at a chunk's end (and the polite ones anywhere): they make a chunk new, not a phrase.
PARTICLES = ['ครับ', 'ค่ะ', 'คะ', 'นะ', 'จ้ะ', 'จ้า', 'สิ', 'ซิ', 'ล่ะ', 'เหรอ', 'หรอ', 'หรอก', 'เลย', 'ซะ', 'น่ะ',
             'มั้ย', 'ไหม', 'เถอะ', 'แล้ว', 'ด้วย', 'อีก', 'ก็', 'จ๊ะ', 'ละ', 'เนี่ย', 'นี่', 'นั่น', 'ไง', 'วะ', 'ว่ะ', 'โว้ย']


def tsv(name):
    rows = [l.rstrip('\n').split('\t') for l in open(FREQ / name, encoding='utf8')]
    return rows[1:] if rows and not rows[0][-1].isdigit() and rows[0][0] in ('rank', 'word') else rows


def load_cards():
    data = decks_io.load()
    words, phrases, every = set(), [], set()
    for d in data['decks']:
        if d.get('passage') or d['id'].startswith('alpha') or d['id'].startswith('script'):
            continue
        for c in d['cards']:
            t = c['thai'].replace(' ', '')
            every.add(t)
            if d.get('phrases') or c.get('words'):
                phrases.append(t)
            elif not any(ch in t for ch in '…/'):
                words.add(t)
    return words, phrases, every


def split(chunk, words):
    """The chunk as card words, fewest pieces first (letters no card covers count as one piece each)."""
    n = len(chunk)
    best = [None] * (n + 1)
    best[0] = []
    for i in range(n):
        if best[i] is None:
            continue
        for j in range(i + 1, min(n, i + 20) + 1):
            piece = chunk[i:j]
            if piece in words or j == i + 1:
                cand = best[i] + [piece]
                if best[j] is None or len(cand) < len(best[j]):
                    best[j] = cand
    return best[n]


def strip(chunk):
    changed = True
    while changed:
        changed = False
        for p in PARTICLES:
            if chunk.endswith(p) and len(chunk) > len(p):
                chunk, changed = chunk[: -len(p)], True
    return chunk


def chunks_report(word, limit):
    words, phrases, every = load_cards()
    out = []
    for row in tsv('subs_chunks.tsv'):
        if len(row) < 2 or not row[1].isdigit():
            continue
        chunk, count = row[0].replace(' ', ''), int(row[1])
        core = strip(chunk)
        if core in every or chunk in every:
            continue
        parts = split(core, words)
        if len([p for p in parts if len(p) > 1]) < 2 or any(len(p) == 1 for p in parts):
            continue  # one word, or letters no card covers (a name, a typo)
        if word and word not in parts:
            continue
        out.append((count, chunk, '|'.join(parts)))
    for count, chunk, parts in out[:limit]:
        print(f'{count:>6}  {chunk:<24} {parts}')
    print(f'\n{len(out)} uncovered chunks{f" with {word}" if word else ""}; {min(limit, len(out))} shown')


def words_report(limit):
    words, phrases, _ = load_cards()
    rows = [r for r in tsv('subs_cardwords.tsv') if len(r) > 2 and r[0].isdigit()]
    in_phrases = defaultdict(int)
    for p in phrases:
        for w in set(split(p, words)):
            in_phrases[w] += 1
    # A compound counts for a word that's one of its parts, split without the compound's own card
    # (ข้าว isn't a compound of ข้า).
    in_compounds = defaultdict(int)
    for x in words:
        if len(x) > 3:
            for w in set(split(x, words - {x})):
                if len(w) > 1:
                    in_compounds[w] += 1
    out = []
    for r in rows[:3000]:
        rank, w = int(r[0]), r[1]
        if len(w) < 2 or w not in words:
            continue
        compounds = in_compounds[w]
        out.append((in_phrases[w], -compounds, rank, w, compounds))
    out = [o for o in out if o[0] <= 2 and o[4] >= 3]  # used in many words, in hardly any phrase
    out.sort(key=lambda o: (o[0], o[2]))
    print(f'{"rank":>5}  {"word":<12} phrases  compounds')
    for ph, _, rank, w, comp in out[:limit]:
        print(f'{rank:>5}  {w:<12} {ph:>7}  {comp:>9}')


if __name__ == '__main__':
    args = sys.argv[1:]
    if not args or args[0] not in ('words', 'chunks'):
        sys.exit(__doc__)
    nums = [int(a) for a in args[1:] if a.isdigit()]
    if args[0] == 'words':
        words_report(nums[0] if nums else 60)
    else:
        rest = [a for a in args[1:] if not a.isdigit()]
        chunks_report(rest[0] if rest else None, nums[0] if nums else 80)
