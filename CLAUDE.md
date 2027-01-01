# learnthai

A personal Thai-learning web app: plain HTML, CSS and JavaScript, no build step. Served locally
with `python3 -m http.server 8765`; GitHub Pages deploys `master` (git@github.com:wjsrobertson/thai.git).
Used mostly on an iPhone (installed to the home screen, or in Safari) and in Firefox on Linux.

## Read first

- **docs/implementation-notes.md:** what's been built and why, a section per change. Read the parts
  that touch your work, and add to it with every change.
- **docs/style-guide.md:** sizes, positions, type and colour, with the standards behind them (Apple
  HIG, WCAG 2.2). Follow it for anything on screen, and run its checklist before calling UI done.
- **docs/thai-writing.md:** the mistakes AI-written Thai keeps making. Check every Thai line you
  write or approve (stories, cards, phrases) against it.

## Working here

- Work on `master`; branch only when asked. Commit each finished change as you go (unless told
  otherwise at the time); push only when asked.
- It's in development: topic ids, card keys and the store's shape can change freely, **but saved
  progress must follow every change** (the next section).
- **Check before suggesting.** Before proposing a feature, fix or improvement, confirm in the code
  (and the app, headless, if needed) that it isn't already built and that the issue still happens. The
  notes' backlog and earlier session notes go stale. The user's call (2026-12-08), after suggestions
  for things the app already had (Stories → Build, nouns' classifiers, most-missed words) and a
  From memory issue that no longer happened.
- No installs (`sudo`, `npm`/`pip install`, `apt`, `npx … install`) without asking each time. If a
  tool is missing, say so rather than installing it. One exception (the user's call, 2026-12-15): the
  `aligner` conda env (speech tools: MFA, parselmouth, librosa, torch) may be updated without asking,
  `conda install` or `pip install` run inside it. Anything outside it, ask first.
- Reusable dev tools (builders, checkers, merge scripts) go in `tools/`, never a session scratchpad:
  the story builder was lost when one was wiped (2026-10-11). The scratchpad scripts the notes
  name are gone; don't go looking for them.
- Phones are 390–430 wide; iPhone SE widths (320, 375) aren't supported. Test heights 664 (Safari
  with its bars), 763 (installed) and 844.
- Colours come from the theme tokens on `:root` in styles.css (five themes); never hard-code one.
- Comments say why, often with the date and whose call it was; keep to that.
- **Where a close returns to:** whenever something opens a dialog, or opens one over another, check
  where every way out lands: ✕, Escape, the backdrop, a swipe down and ‹. This has caused repeated bugs
  (a word opened from a story, then from a classifier, closing to the list underneath). Pages of the
  word dialog stack with `popEnter`. A dialog in its own right (a story, a phrase, a letter, a
  classifier, a Vocabulary list) passes `{ home: true }`, so a word opened over it closes back to it.
  A plain word doesn't, so ‹ walks back along a chain of words. Test each way out headless.

## Saved progress and backups: a hard requirement

The user's call (2026-12-03): backups must be "forward and backwards compatible for any changes we
make". The design is docs/backup.md.

- **Backward:** a backup file from any version of the app loads into every later one, losing nothing
  the later one still has a place for.
- **Forward:** a newer version's file loads into an older one. What the older one doesn't understand
  is kept and exported again, never dropped.
- **Card keys:** when a card's Thai or English changes, or a card or story is removed, record where
  its key went in `data/card-history.json`, so saved progress and backups follow it. Never silently
  orphan progress.
- **The store's shape:** a change gets a migration that runs once per browser. A change to the backup
  format gets an upgrader step and a new golden file. Released upgraders and golden files are never
  edited or removed.
- Card keys are checked: `audit_decks.py --errors` and the commit hook fail on a key that's gone
  unrecorded. `python3 -u tools/card_history.py --write` records what its rules can place; decide the
  rest with `set` (the next card, or `-` for removed, and why).
- Backups are checked: `node tools/backup_check.mjs` loads every golden file in
  `tools/fixtures/backups/` into today's `backup.js` and decks. Run it after changing `backup.js`, the
  store's shape, or cards. A new store part goes in a `backup.js` section (anything unmapped falls
  into `extra`, so it's kept, but not merged well). A change to a section bumps its `v` and adds an
  upgrader step; then freeze a new golden file with `--write-current`.

## What goes in a story

The user's calls (2026-12-24), after some stories were found unsuitable. They hold for new stories and for edits:

- **Swearing and lewdness are fine, but never in a context with children:** no child says it, hears it, is called it or
  is scolded for it. No children with sex or drugs either. Make the characters clearly adults (an age, a wife, a
  job), in the Thai and in the English.
- **Show Thailand and Thai people in a good light.** A story about corruption, crime or bad service ends well: the officer
  refuses the bribe, the crook is caught, someone helps. No sweeping negative lines ("Thais are sick of corruption",
  "Government work is always slow"). Coups and protests are fine as plain news.
- **The monarchy and Article 112:** only as a word being learnt or as advice to be respectful, never a story of someone charged.
- **Slurs** are fine at all times; nobody in the story has to answer them (the user's call).
- **A real scene, not a string of target words** (2026-12-04), with Thai checked against docs/thai-writing.md.
- **Changing a story keeps its words:** same id, and any word it drops goes elsewhere in that story or into another, so no
  word is left in none and no topic falls below five stories (`python3 -u tools/stories.py coverage`).
- **Few new words** (2027-01-01): `python3 -u tools/story_score.py try FILE` says how many a story asks of learners at each level. An
  Easy or Little one should be readable (0 or 1 new) by someone who knows the 1,000 most used; say its new word three times or so.
- If an existing story seems unsuitable, list it with a suggestion; the user decides whether it changes.

## Data (data/decks.json)

Edit stories with `tools/stories.py`. After changing cards or stories, run in order:

1. `python3 -u tools/audit_decks.py --errors` (includes the card-key check: `tools/card_history.py`),
   then `node tools/backup_check.mjs`
2. `python3 -u tools/stories.py check` (and `sync`; `export` / `add` for stories)
3. `node tools/spelling.mjs --write`
4. `python3 -u tools/gen_audio.py` (edge-tts; recordings are named by a hash of what's said)
5. `python3 -u tools/word_timings.py`, if story lines changed
6. `python3 -u tools/compounds.py`, if word cards were added or renamed: which words are made of which
   (`data/compounds.json`, for Vocabulary's Compound words from your words). `todo` lists the undecided and `decide`
   records them, each split judged by hand; `--write` follows renamed keys. Step 1 fails on a split whose card has gone. `python3 -u tools/add_parts.py SPEC
   --write` adds cards from a spec with the compounds they're part of. Then `python3 -u tools/family_links.py todo`: words that have
   another in them though not every part has a card (รถเมล์, รถ), for the word family web (`data/family-links.json`); `set` decides one,
   `--write` follows renamed keys, and step 1 fails on one whose card has gone.
7. `python3 -u tools/etymology.py --write`, if a card with an origin was renamed or removed (step 1 says so). Where words come from:
   the research is `tools/specs/etymology.json`, the word dialog's lines `data/etymology.json`. `todo` lists words with none and what
   Wiktionary says, `add FILE` records them. Only what a source says goes in, never an origin from memory; then step 4, as a line's Thai is recorded, and its Chinese where a line calls it Chinese, Mandarin or Cantonese (then `tools/chinese_check.py`, in the aligner env, for its tone), and its Khmer script. An origin's word in today's Khmer goes in its spec entry's `khmer`, not its summary, and an Old Chinese word's today's Cantonese in its `cantonese`. A word of another living language (Malay, French…) goes in `tools/specs/origin-words.json`; English "in quotes" is recorded by itself, and so are Sanskrit and Pali in scholars' spelling (`python3 tools/indic.py` checks them).

A topic holds at most 25 cards, and every word in a story needs a topic card. A story's card for a word says which meaning it has there, and the word dialog's In stories goes by it: `pick` the right one, and give a line `senses` where it differs from the rest (`tools/stories.py senses FILE` corrects them). In a topic of
phrases, a drill's fill-ins (6 am, two hours, this book) get `"suggest": false`, so Vocabulary
doesn't offer them as phrases to learn. A slang, rude or regional word is marked in the Dictionary from its
topic; `"tag"` on a topic or card overrides it (`false`: an ordinary word there; or one of `USAGE_TAGS`). Commit only the new
mp3s that `data/audio/manifest.json` refers to. A topic is a plain list of words or phrases, with its stories: no intro, and no links to or
from the Learn pages (the user's calls, 2026-12-20 and 2026-12-21). A topic with `"section"` is that section's data, in no list and not opened as a topic (all of Thai Script, 2026-12-21). What explains a subject goes on that Learn page, not in a topic's `about` (the user's call, 2026-12-20). Thai that a
Learn page's text names and no card, note or story has goes in `data/learn-phrases.json`, so it's recorded. The voice's known misreadings are respelt in
`spoken_text()` (tools/gen_audio.py); a new one goes there.

## Other parts

- **Offline:** `sw.js` caches the files in its `SHELL` list; bump `SHELL_CACHE` when that list changes.
- **Version:** `version.js`'s `APP_VERSION` is MAJOR.MINOR.N; N goes up by one with every commit
  (tools/hooks/pre-commit, which also adds a `Version:` trailer). Change MAJOR.MINOR by hand; leave N.
  On a fresh clone: `git config core.hooksPath tools/hooks`.
  The hook also writes `version.json` (the version, its date and each `SHELL` file's hash), the one
  file the service worker's update check reads. tools/hooks/pre-push refuses a push whose
  `version.json` doesn't match its files. Never commit with `--no-verify`; if one slips through,
  commit again normally.
- **Grammar** (2026-12-16): its content is `grammar.js`, which uses cards' and story lines' Thai as examples.
  Run `node tools/grammar_check.mjs` after changing it, or a card or story line it uses. No sentences are recorded
  for it (the user's call): they're said from words' clips.
- **Numbers** (2026-12-16): `numbers.js` makes the Thai for any number or price, said from words' clips.
  Run `node tools/numbers_check.mjs` after changing it.
- **Handwriting model** (Write → From memory): `tools/train_writing.py` builds
  `data/write-model.bin` from Burapha-TH, which lives outside the repo
  (~/Development/datasets/burapha-th). Its terms are research and education use, not commercial,
  citing the paper; the app ships only the weights and credits it in Settings → About.
- **Layout checks:** `python3 -u tools/check_layout.py` (the server on :8765; about 10 minutes,
  phones then a 1280x800 screen; then `390x664 390x844 --text-size 2`) is expensive: **run it only
  when the user asks** (the user's call, 2026-10-21; before that, for any change likely to have moved
  something). Use quick headless probes to check your own work instead. When it is run, report what
  fails. It checks everything the user has
  asked to line up, match or stay put; the list is in docs/implementation-notes.md, "What lines up".
  A new request of that kind gets a check there too.
- **Screenshots and UI tests:** headless Chromium scripts in ~/snap/chromium/common/learnthai-shots-out
  (built from `read_one.py`). Chromium can only read files under ~/snap/chromium/common.
  Probes worth keeping are in `tools/probes/` (2026-12-19; `_head.py` is their shared start), their profiles and
  screenshots still under ~/snap/chromium/common. `tools/debug_serve.py` serves the app on :8770 with a way into
  app.js's module scope, so a probe can call its functions (`tools/probes/app_eval.py '<expression>'`).
  If the snap won't start ("transient scope could not be started"), run its binary directly:
  `/snap/chromium/current/usr/lib/chromium-browser/chrome --no-sandbox --headless=new …`.
