"""Words real spoken Thai uses that have no card, from the interviews in the Chulalongkorn Corpus of Spoken
Thai (C-COST; the user, 2026-12-17: "are there any more open source wordlists, like subtitles that we can use
to find top 1000 spoken thai words etc?", then "yes, add them"). Film subtitles are mostly translated and
tidied: อะ, เงี้ย, เนี้ย and ก็คือ are far commoner in real talk than they say.

The corpus (Pittayaporn et al., LREC 2026; Zenodo 17366698) has about 7 hours of interviews with 49 people,
transcribed by hand. It's CC BY-NC-SA 4.0 and stays outside the repo, in
~/Development/datasets/thai-speech/ccost/C-COST.zip, read without unzipping. This only prints: don't commit its
text or its counts. It's for choosing words from by hand, then writing our own cards and sentences.

Not for an order of the most used words (data/frequency.json stays the subtitles'): 49 people asked about
school, home and how they speak put "accent" and "dialect" far too high. Its word splits (the aligner's) leave
pieces of names and loanwords (ลัย, รี่), so most of the list isn't words; the speakers' count helps.

    python3 -I -u tools/spoken_gaps.py [--speakers N]    # no card, said by N speakers or more (4)
    python3 -I -u tools/spoken_gaps.py --use WORD [N]    # N places it's said (12), to see how it's used
"""
import collections
import json
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIP = os.path.expanduser('~/Development/datasets/thai-speech/ccost/C-COST.zip')
THAI = re.compile(r'[ก-๛]+')


def interviews():
    """(speaker, [word, …]) an interview recording, from its TextGrid's word tier (ORT-MAU)."""
    z = zipfile.ZipFile(ZIP)
    for n in z.namelist():
        if '_INT_' not in n or not n.endswith('.TextGrid'):
            continue
        raw = z.read(n)
        text = raw.decode('utf-16') if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else raw.decode('utf-8-sig')
        tier, words = None, []
        for line in text.splitlines():
            line = line.strip()
            if m := re.match(r'name = "(.*)"', line):
                tier = m[1]
            elif tier == 'ORT-MAU' and (m := re.match(r'text = "(.*)"', line)) and m[1].strip():
                words.append(m[1].strip())
        yield re.search(r'_(S\d+)_', n)[1], words


def bare(thai):
    """A card's Thai as the corpus writes it: no spaces, ๆ as the word again."""
    thai = re.sub(r'([ก-๎]+) ?ๆ', r'\1\1', thai)
    return thai.replace(' ', '')


def main(args):
    if args[:1] == ['--use']:
        want, left = args[1], int(args[2]) if len(args) > 2 else 12
        for who, words in interviews():
            line = ''.join(words)
            at = {0}  # where a word starts: โห, not the end of โมโห
            for w in words:
                at.add(max(at) + len(w))
            for m in re.finditer(re.escape(want), line):
                if m.start() not in at or m.end() not in at:
                    continue
                print(f'{who}: …{line[max(0, m.start() - 40):m.start()]}[{want}]{line[m.end():m.end() + 40]}…')
                left -= 1
                if not left:
                    return
        return
    least = int(args[args.index('--speakers') + 1]) if '--speakers' in args else 4
    count, who_says = collections.Counter(), collections.defaultdict(set)
    for who, words in interviews():
        for w in words:
            if THAI.fullmatch(w):
                w = bare(w)
                count[w] += 1
                who_says[w].add(who)
    decks = json.load(open(os.path.join(ROOT, 'data', 'decks.json'), encoding='utf-8'))['decks']
    cards = {bare(c['thai']) for d in decks if not d.get('passage') for c in d['cards']}
    rank = {}
    for line in open(os.path.join(ROOT, 'research', 'freq', 'subs_cardwords.tsv'), encoding='utf-8'):
        p = line.split('\t')
        if p[0].isdigit():
            rank[p[1]] = int(p[0])
    total = sum(count.values())
    print(f'{total} words said, {len(count)} different; {sum(n for w, n in count.items() if w in cards) / total:.1%} of what is said has a card')
    print('count  speakers  subtitle rank  word')
    for w, n in count.most_common():
        if w not in cards and len(who_says[w]) >= least:
            print(f'{n:5}  {len(who_says[w]):8}  {rank.get(w, "-"):>13}  {w}')


if __name__ == '__main__':
    main(sys.argv[1:])
