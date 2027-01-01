#!/usr/bin/env python3
"""How many new words a story costs its reader, and which edits would let the most learners read one (2027-01-01, the user:
"The stories seem quite dense with words, which makes reading a new story require learning 4 or 5 words sometimes").

    python3 -u tools/story_score.py                 # how many stories can be read at each level
    python3 -u tools/story_score.py ID [ID…]        # a story's new words at each level
    python3 -u tools/story_score.py edits [N]       # the N (40) stories where swapping a word or two helps most
    python3 -u tools/story_score.py try FILE        # before and after for an `add` file (stories.py), not written

For learners in general, not one person's words (the user's call): a learner at level N knows the N most used words
(data/frequency.json), and those of EARLY's topics, which subtitles have few of though everyone learns them first (numbers are
written as digits there). A story can be read with 0 or 1 new words, as Vocabulary's Ready stories (vocab-stories.js).

- Cost at a level: 1 a new word, 0.7 if it's used twice in the story, 0.5 if three times or more, as it's learnt by the reading.
- An edit's worth: the levels (by WEIGHTS, early ones most) it makes the story readable at, over how many words it changes.
  Only a word used once in the story is offered, and one whose card another story has too, so no word is left in none.
  It can't see what a story is about: The Concert needs its คอนเสิร์ต. Read each one."""
import json
import re
import sys
from collections import Counter

import decks_io
from decks_io import is_story, key
from stories import Index, THAI, add_stories, words_of

LEVELS = {500: 3, 750: 3, 1000: 3, 1500: 2, 2000: 2, 3000: 1}  # level -> weight
READY = 1  # new words at most
EARLY = {'greetings', 'numbers', 'numbers-numbers-21-999', 'numbers-big-numbers-counting', 'days-of-week', 'time-of-day',
         'family', 'family-family-siblings-relatives', 'colors'}
EARLY_WORDS = {'ภาษาไทย', 'ภาษาอังกฤษ', 'ข้าว', 'ไทย', 'อังกฤษ', 'กรุงเทพ', 'กรุงเทพฯ', 'เชียงใหม่', 'บาท', 'ๆ'}
EARLY_AT = 500
UNRANKED = 10 ** 6
NAME = re.compile(r"\(nickname[;,)]|\(a (wo)?man's name\)")  # isPersonName, app/dictionary.js


class Ranks:
    def __init__(self, data):
        words = json.loads((decks_io.ROOT / 'data/frequency.json').read_text())['words']
        self.rank = {w: i + 1 for i, w in enumerate(words)}
        early = EARLY_WORDS | {c['thai'] for t in data['decks'] if t['id'] in EARLY for c in t['cards']}
        for w in early:
            self.rank[w] = min(self.rank.get(w, UNRANKED), EARLY_AT)

    def __call__(self, w):
        return self.rank.get(w, UNRANKED)


def tokens(t):
    """A story's words with a card of its own, and how often each comes (a digit has none; a person's name isn't one to learn)."""
    own = {c['thai'] for c in t['cards'] if not NAME.search(c['english'])}
    return Counter(w for line in t['passage'] for _, w in words_of(line['th']) if THAI.search(w) and w in own)


def new_words(toks, rank, level):
    return [w for w in toks if rank(w) > level]


def cost(toks, rank, level):
    return sum({1: 1, 2: .7}.get(toks[w], .5) for w in new_words(toks, rank, level))


def readable(toks, rank, level, without=()):
    return sum(w not in without for w in new_words(toks, rank, level)) <= READY


def summary(stories, rank):
    print('level  readable  2-3 new  median new  median cost')
    for n in LEVELS:
        new = sorted(len(new_words(tokens(t), rank, n)) for t in stories)
        costs = sorted(cost(tokens(t), rank, n) for t in stories)
        print(f'{n:5}  {sum(x <= READY for x in new):8}  {sum(2 <= x <= 3 for x in new):7}  {new[len(new) // 2]:10}  {costs[len(costs) // 2]:11.1f}')


def show(t, rank):
    toks = tokens(t)
    print(f'{t["id"]}  {t["name"]} ({t["group"]}): {len(toks)} words, {len(t["passage"])} lines')
    for n in LEVELS:
        new = new_words(toks, rank, n)
        print(f'  {n:5}: {len(new):2} new, cost {cost(toks, rank, n):4.1f}{"  READABLE" if len(new) <= READY else ""}  {" ".join(f"{w}×{toks[w]}" if toks[w] > 1 else w for w in sorted(new, key=rank)[:12])}')


def best_edit(t, rank, uses):
    """(worth, gain, the words to swap) for the best edit of up to three words, or None."""
    toks = tokens(t)
    keys = {c['thai']: key(c) for c in t['cards']}
    free = sorted((w for w in toks if toks[w] == 1 and uses[keys[w]] >= 2), key=lambda w: -rank(w))
    best = None
    for k in (1, 2, 3):
        cut = free[:k]
        gain = sum(weight for n, weight in LEVELS.items() if readable(toks, rank, n, cut) and not readable(toks, rank, n))
        if gain and (not best or gain / k > best[0]):
            best = (gain / k, gain, cut)
    return best


def main(argv):
    data = decks_io.load()
    rank = Ranks(data)
    stories = [t for t in data['decks'] if is_story(t)]
    if not argv:
        return summary(stories, rank)
    if argv[0] == 'edits':
        uses = Index(data).uses
        found = [(best_edit(t, rank, uses), t) for t in stories]
        found = sorted((x for x in found if x[0]), key=lambda x: (-x[0][0], x[1]['id']))
        print(f'{len(found)} stories an edit would help')
        for (worth, gain, cut), t in found[:int(argv[1]) if len(argv) > 1 else 40]:
            print(f'{worth:5.1f}  {t["id"]}  {t["name"]} ({t["group"]}): {" ".join(cut)}')
        return
    if argv[0] == 'try':
        before = {t['id']: tokens(t) for t in stories}
        was = Counter(n for toks in before.values() for n in LEVELS if readable(toks, rank, n))
        with open(argv[1]) as f:
            sources = json.load(f)
        if not add_stories(data, sources):
            sys.exit('fix the errors first')
        after = {t['id']: tokens(t) for t in data['decks'] if is_story(t)}
        for s in sources:
            a, b = before.get(s['id']), after[s['id']]
            print(f'{s["id"]}: ' + ' | '.join(f'{n}: {len(new_words(a, rank, n)) if a else "–"}→{len(new_words(b, rank, n))}' for n in LEVELS))
        now = Counter(n for toks in after.values() for n in LEVELS if readable(toks, rank, n))
        print('readable: ' + ' | '.join(f'{n}: {was[n]}→{now[n]}' for n in LEVELS))
        return
    by_id = {t['id']: t for t in stories}
    for sid in argv:
        if sid not in by_id:
            sys.exit(f'no story {sid}')
        show(by_id[sid], rank)


if __name__ == '__main__':
    main(sys.argv[1:])
