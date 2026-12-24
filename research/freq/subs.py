"""Parse the OpenSubtitles-2018 Thai frequency list into a clean spoken-Thai word list.

Thai subtitles put spaces between phrases, not words, so each entry is a chunk ("ขอโทษนะคะ").
Steps: drop noise (Latin, no-Thai, mis-decoded UTF-8, credits) -> segment each chunk into words
by dictionary DP (TNC + TTC + slang lexicon + our decks) -> aggregate counts -> compare with
written frequency (TNC) to find what's characteristic of speech.

    python3 -u subs.py           # writes subs_*.tsv next to this file
    python3 -u subs.py --cards   # writes subs_cardwords.tsv: split with the app's word cards too (below)

--cards (2026-11-29, the user's call: เมื่อวาน "should be its own word in there"): TNC splits many
words a learner learns whole (เมื่อ|วาน, ทุก|คน, วัน|เสาร์, ภาษา|ไทย), so they had no rank, and
Vocabulary's Most used never asked them: 2,243 of the stories' 7,290 words. With --cards, every word
card (not a phrase, an Alphabet letter or a story's own) joins the dictionary, scored just above the
best split of its own letters, so where it appears it stays whole. Its parts lose those counts (วาน
alone is rarer than เมื่อวาน). The plain run stays as it was, for the spoken-vs-written comparison.

Needs th_full.txt (277 MB, not kept in the repo) next to this file:
    curl -L -o th_full.zip https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/th/th_full.zip
    python3 -c "import zipfile; zipfile.ZipFile('th_full.zip').extractall('.')"
tnc_freq.txt / ttc_freq.txt come from PyThaiNLP (CC0): github.com/PyThaiNLP/pythainlp, pythainlp/corpus/.
"""
import json, math, re, sys, time
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.resolve().parents[1] / 'tools'))
import decks_io  # noqa: E402  a story's cards are keys in the file, put back by its load()
SLANG = HERE.parent / 'slang' / 'lexicon.json'
DECKS = HERE.parents[1] / 'data' / 'decks.json'  # this checkout's own (it named the main one's, wrong in a worktree)
MIN_COUNT = 1          # entries are phrases, so many genuine ones occur once
MAX_WORD = 20          # longest dictionary word considered, in code points
CARDS = '--cards' in sys.argv
CARD_EDGE = math.log(4)  # how far a card word's score is over its best split: it wins, but only just

THAI = re.compile(r'[ก-๛]')
LATIN = re.compile(r'[A-Za-z]')
# UTF-8 Thai mis-decoded as cp874 shows up as เ + ธ/น + a char from ก..ฟ (the continuation byte).
MOJI = re.compile(r'เ[ธน][ก-ฟ]|เ[ธน]$')
CREDITS = {'บรรยายไทยโดย', 'แปลโดย', 'ซับไทย', 'ซับไตเติ้ล', 'คำบรรยายไทย', 'แปลไทย', 'ถอดความ',
           'ตรวจทาน', 'ซับ', 'บรรยายไทย', 'ทีมงาน', 'เรียบเรียง', 'ปรับปรุงโดย', 'ซิงค์'}
NOT_THAI_WORD = re.compile(r'[^ก-๛]+')

# Spoken forms neither TNC nor the slang lexicon has, which otherwise split into card words: เรอะ ("huh?",
# งั้นเรอะ) came out เร|อะ, crediting เร, the note "re" (2026-12-02, docs/most-used-name-splits.md).
SPOKEN_EXTRA = {'เรอะ'}

# Foreign names and loanwords (2026-12-02, the user: เร "re (D)" near the top of Most used, "this can't be a
# real word"): the splitter cuts a name it doesn't know into short syllables it does know, เร|เชล (Rachel),
# เอ|มิ|ลี่ (Emily), แอน|ดี้ (Andy), คอร์|ปอ|เร|ชั่น, so เร, มิ, ซี่ and ดี้ ranked in Most used's first 450.
# With --cards, a short piece (NAME_PIECE code points or fewer) that's no card's Thai and no slang form is
# taken for a name's syllable, and a short card word right beside it isn't credited there (เร in เร|เชล).
# Long ones are (อัยการ in อัยการ|อี|ดง|อุค), and so are the titles and particles that go with a name
# (คุณ|รีส, แซม|นะ). Only beside it: a whole sentence with a name in it keeps its other words (a first try
# dropped every short word of such a chunk, and สอน, ครู, ปลา, นก fell out of the first 1,000). Checked
# with tools/name_splits.py.
# A second pass catches a name all of whose pieces are card words, เซ|เร|น่า (Serena), เท|เร|ซ่า (Teresa):
# the card words mostly beside such a piece (NAME_SHARE of their count in subs_chunks.tsv, the commonest
# chunks) are name syllables, and a run of two of them, or of one and an unknown piece of any length
# (เท็ด|ดี้ Teddy), is a name too.
# Pieces that look unknown but aren't names: a sound drawn out (อืม|มม, โอ้|ววว), an interjection or swear
# (บ้า|เอ้ย, บ้า|ชิบ, ฮ่า|ๆ) and a common misspelling (ใช่|มัย, เอา|หละ, นั่น|แห|ล่ะ).
NAME_PIECE = 3
NAME_SHARE = 0.5
WITH_NAMES = {'คุณ', 'นาย', 'นาง', 'นะ', 'ครับ', 'ค่ะ', 'คะ'}
# Card words the review of Most used's first 5,000 (2026-12-03) found still ranked by names: syllables of
# Japanese, Korean and Western names the learned set missed (นา|โอ|มิ Naomi, ทา|เค|รุ Takeru, คา|โอ|รุ),
# taken as name syllables whatever their share, and not counted beside any other short piece either: a
# real use loses a little (ไป|ทา), but they're rare as words in these films.
NAME_SYLLABLES = {
    'นา', 'ทา', 'ฮา', 'กา', 'เล', 'คา', 'วิน', 'นิ', 'ซี่', 'อิน', 'โด', 'ชิ', 'วา', 'เท', 'มิ', 'ยะ', 'บอน',
    'วาน', 'เลน', 'ชู', 'ติ', 'ไซ', 'โท', 'ดี้', 'ปี้', 'รา', 'เซ', 'ริน', 'เมน', 'เรียว', 'ชาน', 'เคียว', 'ฟา',
    'นานา', 'เดน', 'ชี', 'นากา', 'ซอ', 'แคน', 'เคส', 'รัน', 'ซอล', 'ไพ', 'เอม', 'ฮอด', 'คีย์', 'มอ', 'ยอก',
    'ตู', 'ซึง', 'พอร์ต', 'พู', 'กุ๊ก', 'แกน', 'ฮัว', 'ลิด', 'เหม็ด', 'เร',
    'ตัน', 'บาร์',  # วอชิงตัน, มิลตัน; บาร์บาร่า, บาร์ท (2026-12-17, carded as "ton" and "bar")
}
NOT_NAMES = {'เอ้ย', 'ชิบ', 'ฉิบ', 'ฮ่า', 'ฮึ', 'มัย', 'หละ', 'แห', 'ใม', 'เปน', 'ใช'}
# Card words that are nearly always two words in speech, so not kept whole (2026-12-17): ขอบคุณ|ที่|มา (thanks for
# coming) isn't ที่มา (source), nor is ไม่|ว่า|ที่|ไหน ว่าที่ (-to-be). Kept whole, ที่มา came 614th.
# 2026-12-24: เกิดอะไร|ขึ้น|กับ|คุณ (what happened to you) isn't ขึ้นกับ (to depend on), ทำ|ดี|มาก
# (well done) ทำดี (to do good), พยายามหา|ว่า (to find out that) หาว่า (to accuse), nor ยึดติด|กับ ติดกับ (next to).
TWO_WORDS = {'ที่มา', 'ว่าที่', 'ขึ้นกับ', 'ทำดี', 'หาว่า', 'ติดกับ'}
DRAWN_OUT = re.compile(r'^(.)\1+$')

WORD_START = re.compile('[\u0e01-\u0e2e\u0e40-\u0e44]')  # consonant or leading vowel เ แ โ ใ ไ
MARKS_ONLY = re.compile('^[\u0e30-\u0e3a\u0e45-\u0e4e]+$')  # dependent vowels / tone marks only

def garbled(w):
    return sum(len(m.group()) for m in MOJI.finditer(w)) / len(w) >= 0.5

def load_freq(path):
    out = {}
    for line in open(path, encoding='utf-8'):
        w, _, n = line.rstrip('\n').partition('\t')
        if n.strip().isdigit() and THAI.search(w):
            out[w] = out.get(w, 0) + int(n)
    return out

def card_words():
    """As tools/frequency.py's: the Thai of every word card, not a story's, a letter or a phrase."""
    out = set()
    for d in decks_io.load(DECKS)['decks']:
        if d.get('passage'): continue
        for c in d['cards']:
            if c.get('alpha') or len(c.get('words') or []) > 1 or ' ' in c['thai'].replace(' ๆ', 'ๆ'): continue
            out.add(c['thai'].replace(' ๆ', 'ๆ'))  # จริง ๆ as subtitles write it, จริงๆ (frequency.py maps it back)
    return out

def name_filter(segment):
    """A function of a chunk's tokens (as segment, build()'s, splits it): the places of the card words in
    it not to credit, as they're a name's syllables (above)."""
    known = card_words() | slang_forms() | SPOKEN_EXTRA | NOT_NAMES
    for d in decks_io.load(DECKS)['decks']:
        for c in d['cards']:
            known.add(c['thai'].replace(' ', ''))  # a phrase card (ไม่เป็นไร) is a real piece too
    odd = lambda t: t not in known and WORD_START.match(t) and not DRAWN_OUT.match(t)
    piece = lambda t: len(t) <= NAME_PIECE and odd(t)
    credited = lambda t: (len(t) <= NAME_PIECE or t in NAME_SYLLABLES) and t in known and t not in WITH_NAMES
    def beside_piece(toks):
        return {j for i, t in enumerate(toks) if piece(t) for j in (i - 1, i + 1)
                if 0 <= j < len(toks) and credited(toks[j])}
    named, seen = Counter(), Counter()
    for line in open(HERE / 'subs_chunks.tsv', encoding='utf-8'):
        w, _, n = line.rstrip('\n').partition('\t')
        toks = [t for t, _ in segment(w)]
        near = beside_piece(toks)
        for i, t in enumerate(toks):
            if credited(t):
                seen[t] += int(n)
                if i in near: named[t] += int(n)
    syllables = {t for t in seen if seen[t] >= 50 and named[t] / seen[t] >= NAME_SHARE} | NAME_SYLLABLES
    def uncredited(toks):
        out = beside_piece(toks)
        for k, t in enumerate(toks):  # NAME_SYLLABLES: not beside another short piece (ทา|เค|รุ, นา|โอ|กิ)
            if t in NAME_SYLLABLES and any(0 <= j < len(toks) and len(toks[j]) <= NAME_PIECE
                                           and toks[j] not in WITH_NAMES for j in (k - 1, k + 1)):
                out.add(k)
        i = 0
        while i < len(toks):  # runs of name syllables and unknown pieces
            j = i
            while j < len(toks) and (toks[j] in syllables or odd(toks[j])):
                j += 1
            run = toks[i:j]
            n = sum(t in syllables for t in run)
            if len(run) > 1 and (n >= 2 or (n and any(odd(t) for t in run))):
                out.update(k for k in range(i, j) if credited(toks[k]))
            i = max(j, i + 1)
        return out
    return uncredited

def slang_forms():
    out = set()
    if SLANG.exists():
        for e in json.load(open(SLANG)):
            out.update(p for p in re.split(r'\s+|\.\.\.', e['thai']) if THAI.search(p))
    return out

def best_split(s, logp, unk, whole=True):
    """The log probability of s's most probable split into dictionary words (unknown letters at unk);
    whole=False leaves out s itself, for how it splits into other words."""
    best = [-math.inf] * (len(s) + 1); best[0] = 0.0
    for i in range(len(s)):
        if best[i] == -math.inf: continue
        for j in range(i + 1, min(len(s), i + MAX_WORD) + 1):
            w = s[i:j]
            if not whole and i == 0 and j == len(s): continue
            sc = logp.get(w, unk if j == i + 1 else None)
            if sc is not None and best[i] + sc > best[j]: best[j] = best[i] + sc
    return best[len(s)]

def build():
    t0 = time.time()
    tnc = load_freq(HERE / 'tnc_freq.txt')
    tnc_total = sum(tnc.values())

    slang = {}
    if SLANG.exists():
        for e in json.load(open(SLANG)):
            for part in re.split(r'\s+|\.\.\.', e['thai']):
                if THAI.search(part):
                    slang.setdefault(part, e['register'])
    deck_words = set()
    for d in decks_io.load(DECKS)['decks']:
        for c in d['cards']:
            for part in re.split(r'\s+|\.\.\.', c['thai']):
                if THAI.search(part): deck_words.add(part)

    # Dictionary = TNC words + slang lexicon only, so word boundaries match TNC's and the
    # spoken-vs-written comparison is like for like. (TTC and deck words brought in compounds
    # such as ไม่มี / ทำอะไร that TNC splits, which inflated their "speech skew".)
    SLANG_PRIOR = 50  # pseudo-count for lexicon forms TNC lacks: used when they match, not dominant
    weight = {w: n for w, n in tnc.items() if n >= 2}
    for w in slang: weight[w] = max(weight.get(w, 0), SLANG_PRIOR)
    for w in SPOKEN_EXTRA: weight[w] = max(weight.get(w, 0), SLANG_PRIOR)
    # A Thai word can't start with a dependent vowel or tone mark; such entries are fragments.
    weight = {w: n for w, n in weight.items()
              if len(w) <= MAX_WORD and not NOT_THAI_WORD.search(w) and WORD_START.match(w) and w != 'ๆ'}
    print(f'dictionary: {len(weight):,} words ({len(slang):,} slang forms) in {time.time()-t0:.1f}s', flush=True)

    total_w = sum(weight.values())
    logp = {w: math.log(n / total_w) for w, n in weight.items()}
    UNK = math.log(0.01 / total_w)  # per character: far less likely than any dictionary word
    cache = {}
    if CARDS:
        cards = {w for w in card_words() - TWO_WORDS if len(w) <= MAX_WORD and not NOT_THAI_WORD.search(w) and WORD_START.match(w)}
        # Only where its letters would split otherwise, shortest first, so a compound is scored over its
        # parts as they end up. (Raising every card, parts too, left เมื่อ|วาน winning: 2026-11-29.)
        added = 0
        for w in sorted(cards, key=len):
            sc = best_split(w, logp, UNK, whole=False)
            if sc > logp.get(w, -math.inf):
                logp[w] = sc + CARD_EDGE
                added += 1
        print(f'cards: {len(cards):,} word cards, {added:,} scored up to stay whole', flush=True)

    def segment(s):
        """Most probable segmentation under a unigram model; unknown runs grouped."""
        if s in cache: return cache[s]
        n = len(s)
        best = [None] * (n + 1); best[0] = (0.0, [])   # best[i] = (log prob, path) for s[:i]
        for i in range(n):
            if best[i] is None: continue
            bs, bp = best[i]
            for j in range(i + 1, min(n, i + MAX_WORD) + 1):
                w = s[i:j]
                if w in logp:
                    cand = (bs + logp[w], bp + [(w, True)])
                elif j == i + 1:
                    cand = (bs + UNK, bp + [(w, False)])
                else:
                    continue
                if best[j] is None or cand[0] > best[j][0]:
                    best[j] = cand
        toks, run = [], ''
        for w, known in best[n][1]:            # merge consecutive unknown chars into one span
            if known:
                if run: toks.append((run, False)); run = ''
                toks.append((w, True))
            else:
                run += w
        if run: toks.append((run, False))
        if len(cache) < 2_000_000: cache[s] = toks
        return toks

    return tnc, slang, deck_words, segment


def main():
    t0 = time.time()
    tnc, slang, deck_words, segment = build()
    tnc_total = sum(tnc.values())
    noise = Counter(); chunks = Counter(); words = Counter(); unknown = Counter()
    uncredited = name_filter(segment) if CARDS else (lambda toks: ())
    entries = 0
    with open(HERE / 'th_full.txt', encoding='utf-8', errors='replace') as f:
        for line in f:
            w, _, n = line.rstrip('\n').rpartition(' ')
            if not n.isdigit(): continue
            n = int(n)
            if LATIN.search(w): noise['latin'] += n; continue
            if not THAI.search(w): noise['no_thai'] += n; continue
            if garbled(w): noise['garbled'] += n; continue
            if n < MIN_COUNT: noise['singleton'] += n; continue
            w = w.strip('.,!?…"\'-–—:;()[]{}*~_')
            if w in CREDITS: noise['credits'] += n; continue
            if NOT_THAI_WORD.search(w):                     # digits/punctuation inside: keep Thai runs
                parts = [p for p in NOT_THAI_WORD.split(w) if p]
            else:
                parts = [w]
            for p in parts:
                if p == 'ๆ': continue
                chunks[p] += n
                toks = segment(p)
                skip = uncredited([t for t, _ in toks])
                for i, (tok, known) in enumerate(toks):
                    if tok == 'ๆ': continue
                    if i in skip: noise['name_syllables'] += n
                    elif known: words[tok] += n
                    elif MARKS_ONLY.match(tok): noise['stray_marks'] += n
                    else: unknown[tok] += n
            entries += 1
            if entries % 200_000 == 0:
                print(f'{entries:,} entries, {time.time()-t0:.0f}s', flush=True)

    total = sum(words.values()) + sum(unknown.values())
    print(f'done: {entries:,} entries; {total:,} word tokens; unknown spans {sum(unknown.values())/total:.1%}', flush=True)
    print('noise (occurrences):', dict(noise), flush=True)

    tnc_rank = {w: i + 1 for i, (w, _) in enumerate(sorted(tnc.items(), key=lambda x: -x[1]))}
    words_out = 'subs_cardwords.tsv' if CARDS else 'subs_words.tsv'
    with open(HERE / words_out, 'w') as f:
        f.write('rank\tword\tcount\tper_million\ttnc_rank\tspeech_skew\tslang\tin_decks\n')
        for i, (w, n) in enumerate(words.most_common(), 1):
            pm = n / total * 1e6
            # Ratio only where TNC has a real count; otherwise the form is speech-only.
            skew = f'{pm / (tnc[w] / tnc_total * 1e6):.2f}' if tnc.get(w, 0) >= 5 else 'speech-only'
            f.write(f'{i}\t{w}\t{n}\t{pm:.1f}\t{tnc_rank.get(w, "")}\t{skew}\t{slang.get(w, "")}\t{"y" if w in deck_words else ""}\n')
    if not CARDS:  # the same either way
        with open(HERE / 'subs_chunks.tsv', 'w') as f:
            for w, n in chunks.most_common(20000): f.write(f'{w}\t{n}\n')
        with open(HERE / 'subs_unknown.tsv', 'w') as f:
            for w, n in unknown.most_common(5000): f.write(f'{w}\t{n}\n')
    print(f'wrote {words_out} ({len(words):,} words){"" if CARDS else ", subs_chunks.tsv, subs_unknown.tsv"} in {time.time()-t0:.0f}s')

if __name__ == '__main__':
    main()
