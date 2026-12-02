# Most used ranks name syllables as common words

Found 2026-12-02; **fixed the same day** by the recount (option 1 below): see "Most used: name
syllables not counted" in docs/implementation-notes.md. The rest is the write-up as it was.

The user, from an iPhone screenshot of Vocabulary → Most used asking เร "ree, re (D)": "this can't be a real word, right? what happened here?" Then: "write this issue up -
I'll have another claude fix it, who has the files". The files are `research/freq/th_full.txt`, the
full subtitle list (277 MB, not in the repo; `research/freq/subs.py`'s docstring says where it's from).

## What the user sees

Vocabulary's Most used asks about เร, the music note "re" (its cards are in `music-notes`,
`rs-do-re-mi` and `rs-school-concert-solo`), as word 394 of the 6,737 in `data/frequency.json`. It's
a real word, but nowhere near that common. Others like it are worse: มิ (formal "not") is 234th, and
ดี้, ซี่ and ล่า are in the first 450.

## Why

- `data/frequency.json` comes from `tools/frequency.py`, which takes the order of
  `research/freq/subs_cardwords.tsv`, written by `research/freq/subs.py --cards`.
- Thai subtitles don't space words, so subs.py splits each chunk by dictionary: TNC's words, the slang
  lexicon and, with `--cards`, the app's word cards, choosing the most probable split.
- A foreign name or loanword it doesn't know gets split into whatever short syllables it does know.
  เร is in TNC (count 2,800, probably from the same effect there), so it's one of them. In
  `subs_chunks.tsv` (the 20,000 commonest chunks), 2,112 of เร's occurrences come from split chunks.
  Only 68 are a bare เร.

  | Count | Split | What it is |
  |------:|-------|------------|
  | 617 | เร\|เชล | Rachel |
  | 193 | เจ\|เร\|มี่ | Jeremy |
  | 192 | เซ\|เร\|น่า | Serena |
  | 184 | เร\|เน่ | Renée |
  | 123 | เร\|จิ\|น่า | Regina |
  | 52 | งั้น\|เร\|อะ | the particle เรอะ ("huh?"), not in the dictionary |
  | 18 | คอร์\|ปอ\|เร\|ชั่น | corporation |
  | 17 | โอ\|เปอ\|เร\|เตอร์ | operator |

  Overall เร has 8,113 occurrences, subtitle rank 421 in `subs_cardwords.tsv`.
- **It's not only เร.** `tools/name_splits.py` flags 67 of Most used's first 3,000 words that get
  60% or more of their count next to a piece that isn't a card word. The worst:
  - มิ (234th): เอ\|มิ\|ลี่ (Emily) 880, มิ\|ตะ\|ซัง, มิ\|โฮ, มิ\|เชล; on its own 226
  - ซี่ (348th, the classifier for teeth): เจส\|ซี่, ลู\|ซี่ (Lucy), เคน\|ซี่; on its own 90
  - ดี้ (423rd, "dee", a tom's femme partner): แอน\|ดี้ (Andy), เอ็ด\|ดี้, เท็ด\|ดี้; on its own never
  - also คา, นา, ล่า, ชิ, นิ, ทา, กะ, โต, เซ, วา, กา, โด, ซ่า, วิน, เท, ติ, ไซ, ฟา, ไก…

  Some of these are everyday words that are just ranked too high (คอ, รู, กะ, นา). Some shouldn't be
  near the top at all (เร, ดี้, ซ่า). The measure is rough: it also flags real words that sit next to
  rare real ones (เล็บ, ฟาร์ม, ส่งเสียง).
- **It has happened before:** `tools/frequency.py` has `NOT_THE_WORD = {'รา'}` (2026-11-28), for
  ราเชล (Rachel) and ราพันเซล (Rapunzel) putting รา at 555.

## What it affects

Everything that reads `data/frequency.json` (app.js, `vocabFreq`):
- Most used's order.
- The estimate of the words you know beyond those answered (from the ranks).
- Home's share of everyday Thai your words make up (from the counts and `total`).

## Fixing it

The user hasn't chosen between these.

1. **Recount (recommended; needs th_full.txt).** In `subs.py --cards`, stop transliterated names and
   loanwords from adding to the syllables they're cut into. Then rerun `subs.py --cards` and
   `tools/frequency.py`.
   - Add เรอะ to the dictionary (the slang lexicon, or as card words are added), so it stays whole.
     Look for other particles split the same way.
   - Ways to spot a name chunk, to try and compare:
     - Credit words only in chunks whose split is all card words (or the word alone). It's simple and
       even-handed, but check what it does to long words and real phrases with one rare word in them.
     - Treat a chunk as a name when it splits into several short syllables, most of them not card
       words.
   - With `--full`, `tools/name_splits.py` reads th_full.txt and does the same for every chunk.
2. **Quick patch.** Add the clear cases to `NOT_THE_WORD` in `tools/frequency.py` (เร, ดี้, ซ่า…),
   then rerun `tools/frequency.py`. It only removes words. Real ones ranked too high (มิ, คา, คอ) stay
   where they are, and the next new card that matches a name syllable will bring the problem back.

## Checking the fix

- `python3 -u tools/name_splits.py` before and after. The list should be much shorter, and the words
  left in it should be real ones.
- `python3 -u tools/name_splits.py เร มิ ดี้` shows what each word's count is made of.
- Compare the first 500 / 1,000 / 2,000 of `data/frequency.json` before and after. One-syllable
  pieces of names should be gone, and everyday words should move up.
- Rerunning subs.py also picks up every card added since 2026-11-29, so the new list will change for
  that reason too. Don't count those changes as the fix.
- Add a section to `docs/implementation-notes.md` (see "Frequency & slang research" and "Vocabulary:
  how many words you know"), and remove this file's Backlog line there.
