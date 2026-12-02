"""Words that Vocabulary's Most used ranks too high because the subtitle splitter cuts foreign names
and loanwords into them: เร|เชล (Rachel), เจ|เร|มี่ (Jeremy), คอร์|ปอ|เร|ชั่น. See
docs/most-used-name-splits.md (2026-12-02, the user: เร "re (D)", the music note, was asked about
near the top of Most used).

Splits subtitle chunks as research/freq/subs.py --cards does, then, for each word card, counts how
often it comes out next to a piece that isn't a card word (a name's syllable, such as เชล or มี่) or
among card words only (or alone). A word with most of its count next to such pieces is a suspect.
Rough: a real word can sit next to a rare real word (เล็บ, ฟาร์ม and ส่งเสียง are flagged too).

Since the fix (2026-12-02), subs.py --cards doesn't count a card word in a chunk it takes for a name
(subs.name_filter), so this counts only what it still credits: what's left is what the rule misses.

    python3 -u tools/name_splits.py              # the suspects among Most used's first 3,000
    python3 -u tools/name_splits.py เร มิ          # the chunks that split into these words
    python3 -u tools/name_splits.py --full ...    # th_full.txt (every chunk) for subs_chunks.tsv (the top 20,000)

subs_chunks.tsv is in the repo. th_full.txt isn't (277 MB): subs.py's docstring says where it comes from.
"""
import json
import os
import sys
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FREQ_DIR = os.path.join(ROOT, 'research', 'freq')
FIRST = 3000      # how far down Most used to look for suspects
SHARE = 0.6       # a suspect: at least this share of its count next to a piece that isn't a card word
MIN_SEEN = 50     # and seen at least this often


def chunks(full):
    if not full:
        for line in open(os.path.join(FREQ_DIR, 'subs_chunks.tsv'), encoding='utf-8'):
            w, _, n = line.rstrip('\n').partition('\t')
            yield w, int(n)
        return
    import subs
    for line in open(os.path.join(FREQ_DIR, 'th_full.txt'), encoding='utf-8', errors='replace'):
        w, _, n = line.rstrip('\n').rpartition(' ')
        if not n.isdigit() or subs.LATIN.search(w) or not subs.THAI.search(w) or subs.garbled(w):
            continue
        w = w.strip('.,!?…"\'-–—:;()[]{}*~_')
        for p in (subs.NOT_THAI_WORD.split(w) if subs.NOT_THAI_WORD.search(w) else [w]):
            if p and p != 'ๆ':
                yield p, int(n)


def main():
    full = '--full' in sys.argv
    asked = [a for a in sys.argv[1:] if not a.startswith('--')]
    sys.path.insert(0, FREQ_DIR)
    sys.argv = ['subs.py', '--cards']  # subs.build() reads its mode from argv
    import subs
    _, _, _, segment = subs.build()
    cards = subs.card_words()
    uncredited = subs.name_filter(segment)
    clean, beside, named = Counter(), Counter(), Counter()
    splits = defaultdict(Counter)  # asked word -> its chunks' splits -> count
    for chunk, n in chunks(full):
        toks = [t for t, _ in segment(chunk)]
        odd = any(t not in cards for t in toks)
        skip = {toks[i] for i in uncredited(toks)}
        for t in set(toks):
            if t in skip:
                named[t] += n  # taken for a name's syllable, so not counted (subs.py's NAME_PIECE)
            elif t in cards:
                (beside if odd else clean)[t] += n
            if t in asked:
                splits[t][('(name) ' if t in skip else '') + '|'.join(toks)] += n
    src = 'th_full.txt' if full else 'subs_chunks.tsv (the top 20,000 chunks)'
    if asked:
        for w in asked:
            alone = splits[w].get(w, 0)
            print(f'\n{w}: {sum(splits[w].values()):,} in {src}; on its own {alone:,}; '
                  f'not counted, in a name {named[w]:,}')
            for k, v in splits[w].most_common(30):
                print(f'  {v:7,}  {k}')
        return 0
    order = json.load(open(os.path.join(ROOT, 'data', 'frequency.json'), encoding='utf-8'))['words']
    rows = []
    for i, w in enumerate(order[:FIRST], 1):
        c, d = clean[w], beside[w]
        if c + d >= MIN_SEEN and d / (c + d) >= SHARE:
            rows.append((i, w, c, d))
    print(f'{len(rows)} of Most used\'s first {FIRST:,} with {SHARE:.0%}+ of their count in {src} next to a piece '
          'that is not a card word')
    print('  place  word        alone or among words   next to a piece')
    for i, w, c, d in rows:
        print(f'  {i:5}  {w:10}  {c:20,}   {d:14,}  {d / (c + d):.0%}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
