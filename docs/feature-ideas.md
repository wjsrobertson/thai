# Feature ideas

Candidates suggested on 2026-12-30, when the user asked for ideas. One is built, behind Dev features (7). Each was searched
for in the code and the notes that day and not found; check again before starting one, and update its line here
when it's built or dropped.

**Built, behind Settings → Update → Dev features:** Word family web (7; 2026-12-30).

## First batch

The user: "these are cool, but I don't fancy any of these right now".

1. **Paste any Thai.** Paste a message, menu or news paragraph: it's split into words, the ones you know shown,
   a tap opening the word dialog. "You know 83% of this", and the missing words into a list. Could work offline.
   *Has:* the Dictionary (about 10,400 entries), known words. *Hard:* splitting ambiguous text; words with no card.
2. **Hands-free listening.** A playlist from fading words, a list or stories read: Thai, a pause to recall,
   English, Thai again, with lock-screen controls. *Hard:* cards' English has no recordings; an iPhone may stop
   web audio when locked, so test that first.
3. **Shadow a story line.** Hear a line, say it, see your pitch curve over the recording's, word by word.
   Tones → Speak does single syllables only. *Has:* the pitch tracker, word timings. *Hard:* fair scoring, as
   tones shift in a sentence; start with the curves and playback.
4. **Conversations where you choose.** Order food, haggle, turn down an invitation: pick or build each reply, and
   the other person reacts, also to one too blunt or too formal. *Hard:* the writing, and the recordings
   (data/audio was 498 MB on 2026-12-17; GitHub Pages' limit is 1 GB).
5. **Street Thai.** Read signs, menus and bus boards in varied typefaces, handwritten-style ones too, timed if
   wanted. *Has:* one looped and one loopless font. *Needs:* a few openly licensed fonts, and a quiz on words known.

## Second batch

The user: "these are cool".

6. **Guess the compound.** From the pieces (กฎ "rule" + ลูก "child" + โซ่ "chain") guess the whole ("chain rule"),
   or from the English build the Thai. *Has:* `data/compounds.json`, 4,063 compounds split by hand, used so far
   for finding new words to learn. Almost no new content.
7. **Word family web.** Tap a word and see what grows from it as a map to wander, from a compound to its other
   part and on. Known words lit, the rest dim, so it fills in. *Has:* the same data.
   *Mock-up* (2026-12-30): `mockups/word-web.html`, its words from `tools/word_web_mock.py --write`. Eight or so words
   at a time, the most used first, known or not (the user's call), with Whole family listing all of them.
   *Built* the same day: `app/word-family.js`, and a section in docs/implementation-notes.md.
   *Still needs:* missing links judged. compounds.json only has a word when every part has a card in the right sense,
   so รถเมล์ isn't under รถ, nor ขอบใจ and ภูมิใจ under ใจ. By spelling, 2,255 words may belong to a family they aren't
   linked to; many are chance (สามารถ and รถ). They'd go in as links to one part, apart from compounds.json, which
   Vocabulary needs whole.
8. **Daily Thai puzzle.** Wordle-style, one word a day, with hints for the consonant, vowel, tone or class. Offline.
9. **Province map.** Hear or read a province's name and tap where it is; those known get coloured in. *Has:* the
   Thai Provinces & Cities topic. *Needs:* the map, and cards for any provinces missing.
10. **คำผวน, spoonerisms.** Hear a phrase and work out what it becomes with its sounds swapped (often rude).
    Practice at hearing vowels and finals apart. *Hard:* each one checked by hand.
11. **Sprint.** Sixty seconds of words you know, as many as you can, against your own best: instant recall.
    Probably the quickest to build.
