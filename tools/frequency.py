"""data/frequency.json: the words that have a card, most used first, for Vocabulary's "Most used"
run (app.js, vocab*). The user's request, 2026-11-14: go through the most used words, one by one,
and mark the ones you know.

The order is research/freq/subs_cardwords.tsv (spoken Thai from film and TV subtitles; see the notes'
"Frequency & slang research"), split with the app's word cards kept whole (subs.py --cards,
2026-11-29), so เมื่อวาน, ทุกคน and วันเสาร์ have ranks of their own. A doubled word's ๆ is joined
there (จริงๆ) and matched back to its card (จริง ๆ). subs_words.tsv, split as TNC splits, had them
in parts, so 2,243 of the stories' words were never asked. A word counts if a topic has a card with exactly that Thai: not a
story's card, an Alphabet letter or a phrase. A word with no card is skipped, as the run has nothing
to show or say for it; so are the list's names and fragments, which have none.

Each word keeps its subtitle rank, for an estimate of the words you know beyond those answered, and
its count, with the total of every word counted (`total`), for Progress's share of everyday Thai your
words make up (2026-12-01).

    python3 -u tools/frequency.py         # after cards change; writes data/frequency.json
"""
import glob
import json
import os
import re
import sys
from collections import defaultdict

import decks_io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUBS = os.path.join(ROOT, 'research', 'freq', 'subs_cardwords.tsv')
OUT = os.path.join(ROOT, 'data', 'frequency.json')


def is_phrase(card):
    # As app.js's isPhrase: a card listing its words, or Thai with a space (a doubled ๆ word stays).
    return len(card.get('words') or []) > 1 or ' ' in card['thai'].replace(' ๆ', 'ๆ')


# Not words to ask "do you know it?" of (2026-11-29, the user's call: "sara oo appeared in the top 500
# list - we should not have letters and vowels in here, nor numbers"):
# - a letter or a vowel: a Thai whose cards are all Thai Script's and either one letter (ก) or glossed
#   as a sound ("oo — long, like 'go'…", "g — chicken"); a real word carded only there stays (นา rice
#   field, คา stuck, ห่าง far: "mid tone — stuck" is a tone and a meaning, not a sound);
# - a number: a Thai with a number card ("2 — two", "1,000,000 — million"), whatever else it means
#   (พัน is also "to wrap").
SOUND_GLOSS = re.compile(r'^[a-zəɔʉɛ][a-zəɔʉɛ-]* — ')
NUMBER_GLOSS = re.compile(r'^[0-9][0-9,]* — ')
# Also not words to ask (2026-12-03, the user: "I wouldn't expect musical note names to appear anywhere"):
# - a note name: a Thai whose cards are all solfège ("re (D)"); โด, เร, ฟา and ซอล ranked by names (โด|โร|ต้า,
#   Saul), มี, ลา and ที stay for their other cards;
# - a spelling lesson: Thai Script topics whose English is the rule a word shows, not its meaning ("double r
#   reads a" for ธรรม, "the -k final class" for กก); a word carded only there isn't asked.
SOLFEGE_GLOSS = re.compile(r'^(do|re|mi|fa|sol|la|ti) \(')
LESSON_TOPICS = {'script-finals', 'script-final-families', 'script-spellings', 'script-word-breaks',
                 'script-loanwords', 'script-live-dead', 'script-tone-rules', 'script-five-tones',
                 'script-tone-chants', 'script-marks', 'script-vowel-names', 'script-vowels',
                 'script-diphthongs', 'script-closed-vowels'}


def card_words():
    cards = defaultdict(list)  # Thai -> [(card, its topic's category)]
    for topic in decks_io.load()['decks']:
        if topic.get('passage'):
            continue
        for card in topic['cards']:
            if not card.get('alpha') and not is_phrase(card) and topic['id'] not in LESSON_TOPICS:
                cards[card['thai']].append((card, topic.get('category')))
    words = set()
    for thai, cs in cards.items():
        script_only = all(cat == 'Thai Script' for _, cat in cs)
        if script_only and (len(thai) == 1 or all(SOUND_GLOSS.match(c['english']) for c, _ in cs)):
            continue  # a letter or a vowel
        if any(NUMBER_GLOSS.match(c['english']) for c, _ in cs):
            continue  # a number
        if all(SOLFEGE_GLOSS.match(c['english']) for c, _ in cs):
            continue  # a note name
        words.add(thai)
    return words


# Ranked, and with a card, but the rank isn't the word's. รา was here (2026-11-28: ราเชล Rachel and
# ราพันเซล Rapunzel put it at 555); since 2026-12-02 subs.py --cards leaves name syllables uncounted
# (docs/most-used-name-splits.md), which put it at 2,023. A word the rule misses goes here: from the review of
# the first 5,000 (2026-12-03), a name said whole whose card is a rarer word (แดน Dan for "realm", ทอม Tom,
# เจมส์, แฮงค์ Hank for "hungover", แนน, โบลท์, นาตาชา, นิวตัน Newton for the unit, ซอ Seo for the fiddle, หลา),
# and เอกซ์, the letter x; and a word whose count is a mis-split or a spelling of another (มานะ from มา|นะ,
# การพา, ใจ๋ in เข้าใจ๋, เมือ, ไคร, ไตร- in ไตรภาค), ชาร์ป (Sharp, for "sharp ♯") and ฮู้ (woo-hoo, for Northern "to know").
# 2026-12-17: โบ (Bo, for "ribbon") and ซับ (the subtitles' own credits, ซับไทยโดย, for "to blot").
# 2026-12-24, from a sample of what's beside each new card's word: pieces of names and of longer loanwords (เอมิลี่ Emily, เทรเวอร์
# Trevor, ดันแฮม Dunham, เซบาสเตียน Sebastian, เคเบิ้ล, แจ็คเก็ต, อินเตอร์เน็ต, ไอเฟล Eiffel, มิลเบิร์น Milburn, แคปเจอร์, เฟสบุ๊ค, อพาร์ทเมนต์,
# แมสเตอร์, อัปโชค, อิงแกรม Ingram), เพจ (Page, a name), หิวโหย (starving) for โหย "aw, come on", ฟอลโคน (Falcone) for โคน "base", จุก
# (a stopper) for "to have a tight pain", ปานนั้น (like that) for ปาน "birthmark",
# and คนใน|ครอบครัว (people in the family) for คนใน "insider": TNC has it as one word, so TWO_WORDS can't part it.
# 2026-12-29, of the compounds' parts given cards that day: names and their pieces (เจ James and Jane, ซุง Hee-sung, บัส Buster, เลียน Lilian, ร่อน
# Cameron, เครน Crane, ไทร, ลู่, โยง Yoyogi, มินิ Dominic, ไอซ์ Iceland, เบ้, เตย, คี่, บู๊, ชบา), วาย (a heart failing, Hawaii) for "BL", ต้อ from ต้อง,
# คละ from ละคะ, and วิเศษณ์, a misspelling of วิเศษ "wonderful", for "adverb".
# 2026-12-30, of the second meanings given cards that day: the insults เวร (damn!) for "shift, turn of duty" and กระจอก (lame) for "sparrow",
# and names, แรม (Ram) for "the waning moon" and ภู.
NOT_THE_WORD = {'เจ', 'ซุง', 'บัส', 'เลียน', 'ร่อน', 'เครน', 'ไทร', 'ลู่', 'โยง', 'มินิ', 'ไอซ์', 'เบ้', 'เตย', 'คี่', 'บู๊', 'ชบา', 'วาย', 'ต้อ', 'คละ', 'วิเศษณ์',
                'เวร', 'กระจอก', 'แรม', 'ภู',
                'แดน', 'ทอม', 'เจมส์', 'แฮงค์', 'แนน', 'โบลท์', 'นาตาชา', 'นิวตัน', 'ซอ', 'หลา', 'เอกซ์',
                'มานะ', 'การพา', 'ใจ๋', 'เมือ', 'ไคร', 'ไตร', 'ชาร์ป', 'ฮู้',
                'โบ', 'ซับ',
                'เอ', 'เวอร์', 'แฮม', 'บาส', 'เบิ้ล', 'เก็ต', 'เพจ', 'อินเตอร์', 'เฟล', 'เบิร์น', 'โหย', 'โคน', 'แคป', 'เฟส',
                'เมนต์', 'แมส', 'จุก', 'ปาน', 'อัป', 'อิง', 'คนใน'}


def main():
    # As subs.py writes it -> the card's Thai. A word carded both ways (ช้า ๆ and ช้าๆ) takes the spaced
    # one, as the Royal Institute writes ๆ, every time: by set order it changed between runs (2026-11-29),
    # and Vocabulary keeps answers by the Thai.
    have = {}
    for w in sorted(card_words() - NOT_THE_WORD, key=lambda w: ' ๆ' in w):
        have[w.replace(' ๆ', 'ๆ')] = w
    words, ranks, counts, total = [], [], [], 0
    with open(SUBS, encoding='utf-8') as f:
        header = f.readline().rstrip('\n').split('\t')
        at_rank, at_word, at_count = header.index('rank'), header.index('word'), header.index('count')
        for line in f:
            cols = line.rstrip('\n').split('\t')
            total += int(cols[at_count])
            if cols[at_word] in have:
                words.append(have[cols[at_word]])
                ranks.append(int(cols[at_rank]))
                counts.append(int(cols[at_count]))
    # A word's main meaning, for Most used to show first (app.js, vocabWordCard): where a card for the
    # everyday sense was added beside a rarer one (2026-12-03, tools/specs/common-senses-*.json: ประธาน
    # "president, chairman" before "subject (grammar)"), each topic having one card of it.
    lead = {}
    for path in sorted(glob.glob(os.path.join(ROOT, 'tools', 'specs', 'common-senses-*.json'))):
        for row in json.load(open(path, encoding='utf-8')):
            if row['thai'] in words:
                lead[row['thai']] = row['english']
    data = {
        'source': 'research/freq/subs_cardwords.tsv (OpenSubtitles 2018 Thai, hermitdave/FrequencyWords; split keeping word cards whole)',
        'words': words,
        'ranks': ranks,
        'counts': counts,
        'total': total,
        'lead': lead,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(f'{len(words)} words with a card, the last at subtitle rank {ranks[-1]}: {os.path.relpath(OUT, ROOT)}')
    for n in (100, 500, 1000, 2000, 5000):
        if n <= len(words):
            print(f'  the {n}th: {words[n - 1]} (rank {ranks[n - 1]})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
