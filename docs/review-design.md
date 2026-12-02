# Review flow design

Agreed on 2026-10-05; **phase 1 was built the same day** (see "Today review and scheduling" in
`implementation-notes.md`). The research behind it is summarised under "Why" below. The build is in
four phases; implementation details go in `implementation-notes.md` as each phase lands.

## Decisions

- **2026-10-08: "Review" is renamed Recall** in the app (Flashcards → Learn | Test | Recall), and
  the list of words you add is called "Flashcards". This document keeps the old name.
- **2026-10-08: Review is a continuous stream,** with no start, end, counts or "new" labels.
  Again brings a card back 2–4 cards later and Hard 6–9 later; due cards come weakest first, with a
  new word every 4 cards; when nothing's due, the cards most likely forgotten. Every grade still
  goes to FSRS. The daily maximum and Practise again went. See "Views" in `implementation-notes.md`.
- **2026-10-08: Review became a Flashcards mode** (Learn | Test | Review), following the
  Flashcards direction toggle and its Everything / By topic scope. The Review tab, its own scope
  switch, the "Both directions" setting and the English → Thai unlock rule went. See "Views" in
  `implementation-notes.md`.
- **Today** is the landing tab.
- **New cards** get multiple choice for their first one or two goes, then switch to recall and
  self-grading. *Superseded 2026-10-07:* Review is recall only, new cards too; recognition
  (multiple choice) is left to Flashcards' Test mode.
- **Existing Leitner progress** is converted into rough FSRS starting points (it could have been
  dropped, since progress never needs preserving).
- **15 new cards a day** is the default. *Superseded 2026-10-07:* there's no daily limit; the
  words you add all show up.
- **No personal notes field:** the user didn't want one.
- **2026-10-06: shorter intervals for a beginner.** Three changes to plain FSRS: Hard caps the next
  gap at 1.2× the last one (at least +1 day), a correct multiple-choice answer counts as Hard (as
  Good since 2026-12-02: see "Recognition counts as a right answer" in `implementation-notes.md`),
  and answers repeated on the same day don't lengthen the gap. See "Changes to plain FSRS" in
  `implementation-notes.md`.
- **2026-10-07: Review is only the words you add.** Automatic adding and "New cards per day" were
  removed.
- **2026-10-06: Review is manual by default.** It only holds words you add: from a deck Test
  round's score screen (a dialog, nothing pre-ticked), Wordlists (a button on each row), or a
  Flashcards card. (Since 2026-10-07, only Wordlists: Flashcards shows only Review words.)
  There's
  no daily limit on added words. It started empty. Automatic adding stays available as a setting.

## Why (research summary)

- **Recall beats recognition** ("testing effect", Roediger & Karpicke 2006; Dunlosky et al.
  2013). Multiple choice is recognition.
- **Spacing:** Cepeda et al. 2006/2008. The FSRS scheduler gets the same retention as older
  methods with fewer reviews; it is Anki's default.
- **Successive relearning** (Rawson & Dunlosky): repeat a missed item in the same session until
  it's right once, then space it.
- **Same-category words interfere when learned together** (Tinkham 1993, Waring 1997, Nation
  2000). So new cards are mixed across decks.
- **Production needs its own practice**, so each direction is scheduled separately.
- **Saying words aloud helps** ("production effect", MacLeod et al. 2010).
- **Varied speakers and minimal pairs train tone perception** (Wang et al. 1999).
- **Learn high-frequency words first** (Nation).

## 1. Progress model

- **An item is one card in one direction:** `th>en` (understanding) and `en>th` (producing).
  `en>th` unlocks once `th>en` has been recalled correctly after a gap of at least a day.
- **Progress is global, not per deck.** It's keyed by `cardKey` + direction, so a word that
  appears in several decks is learned once.
- **FSRS state per item:** stability, difficulty, due, last review, reps, lapses, and a learning
  stage. Desired retention is a setting (default 90%).

## 2. Screens

- **Tabs:** `Today | Decks | Wordlist`. Decks is the old Flashcards view.
- **Today** shows the due and new counts, a Start button, where new cards come from, and a
  forecast (the forecast was later dropped as noise). Phase 2 adds the streak and phase 3 the tone trainer.
- **A review card has three steps:**
  1. **Recall:** "Say it aloud, then tap Show".
  2. **Reveal:** translit, meaning, note and audio.
  3. **Grade:** Again / Hard / Good / Easy, each showing its next interval. *Since 2026-10-07:*
     Again / Hard / Easy, with Easy scheduling as FSRS Good. The buttons no longer show
     intervals; the Again wait and the Hard/Easy first waits are settings.
- **en>th fronts** play no audio, so the answer isn't given away; the audio plays on reveal.
- **New cards** go straight to recall (since 2026-10-07; at first they started with multiple
  choice).

## 3. A session

1. **Due reviews first,** weakest first, mixed across all decks.
2. **New cards** are mixed in: every word you've added that hasn't started (since 2026-10-07; at
   first, up to a daily limit of 15, drawn across decks with at most 5 from any one deck a day).
3. **Missed items come back** 5–8 cards later until right once, then FSRS schedules them.
4. **End screen:** reviewed, accuracy, new words learned, due tomorrow.

Deck Test mode answers update the same items; Learn (flip) mode doesn't.

## 4. Start here path (phase 2)

New cards come from a frequency-ordered path: survival basics, then the spoken Top 500, with
core words from other decks woven in. Other sources: a single deck, or all decks started.

## 5. Tone trainer (phase 3)

- **Minimal-pair sets,** about 40 of them, heard and picked by ear.
- **Two voices:** each word plays at random in Niwat's or Premwadee's voice.
- **Scoring:** it has its own score, not FSRS.

## 6. Example sentences (phase 4)

An optional example sentence with audio on the back of the card, then gap-fill items, starting
with the spoken Top 500.

## 7. Settings

- **Removed:** interval presets, queue mode and "Again" mode.
- **Added:** desired retention, new cards per day, maximum reviews per day, both directions,
  and the say-it-aloud prompt. Typed answers come in phase 3.
- **Kept:** Test card order and auto-progress, for deck Test mode.

## 8. Phases

1. **Core:** item model, FSRS, Today tab, recall and grading, in-session relearning, both
   directions, end screen, Leitner conversion.
2. **Start here path,** due badges in the picker, streak and forecast.
3. **Tone trainer** (Premwadee audio) and typed answers.
4. **Example sentences and gap-fill.**
