# Implementation notes

How learnthai is built and why. It's a personal Thai-learning site: single user, browser-only,
served from localhost. There's one section per feature; update them in place when things change.

## Constraints

These come from the user; don't break them without asking.

- No build step, no framework, no backend dependencies.
- No installs (`sudo`, `npm`/`pip install`, `apt`) without explicit approval. If tooling is
  missing, say so rather than installing it.
- Central Thai is the default. Dialect content lives in its own category, with a deck-level
  `dialect` field, and is never mixed into Central decks. Southern Thai was added on 2026-10-03
  at the user's request; Northern and Isaan are not planned.
- **Study progress never needs preserving** (user, 2026-10-05: "We don't need to worry about
  progress on existing decks. Not ever"). Restructure, rename, merge or delete decks and cards
  freely.

## Running

```bash
python3 -m http.server 8765    # from the project root, then open http://localhost:8765/
```

It must be served over HTTP, not `file://`, because `app.js` fetches `data/decks.json` and
`data/audio/manifest.json`.

**Live site:** https://wjsrobertson.github.io/thai/ is served by GitHub Pages from `master` (root,
with `.nojekyll`). Every push to `master` deploys within a minute or two. The git remote is
`git@github.com:wjsrobertson/thai.git`.

```
index.html            all markup
styles.css            all styles
mobile.css            phone overrides (see Phone layout)
app.js                all JS (ES module); imports spell.js
spell.js              spelling a Thai word aloud: school method and letter names (see Spelling)
tones.js              each syllable's tone and the rule that gives it (see Tones)
typing.js             Cards' Type: the Thai keyboard's layout and the typed-answer checker (see Cards: Type)
sw.js                 service worker (see Offline & install)
version.js            APP_VERSION, bumped by tools/hooks/pre-commit
app.webmanifest       web app manifest; icons/ holds its icons
data/decks.json       all vocabulary
data/audio/           generated MP3s + manifest.json (see Audio / TTS)
tools/gen_audio.py    audio generator (dev-time only)
tools/phone_shots.py  phone-size screenshots via headless Chromium (dev-time only)
tools/audit_decks.py  content audit of decks.json; exits 1 on errors (dev-time only)
tools/spelling.mjs    spelling coverage report; writes data/spelling-parts.json (dev-time only)
tools/stories.py      Reading stories: check, sync, add, export, coverage (see Story tools)
tools/decks_io.py     reads and writes decks.json in its own layout (for the Python tools)
tools/tones_check.mjs the audit's tone check; tools/tone_exceptions.txt lists the known exceptions
tools/word_timings.py when each word of every story sentence is said (data/audio/timings.json)
docs/                 these notes
```

## Content — `data/decks.json`

```jsonc
{ "decks": [ { "id": "greetings", "category": "Basics", "group": "optional", "name": "…", "description": "…",
  "cards": [ { "thai": "สวัสดี", "translit": "sà-wàt-dii", "english": "hello / hi", "note": "optional" } ] } ] }
```

A card can also have an optional `say`: what the Thai voice reads instead of `thai` (see
Audio / TTS → Generator).

- Edit and reload; new categories appear in the deck picker automatically, in file order.
- **`group` (optional)** nests decks one level deeper in the picker: category → group → deck.
  Use it for long lists, for example "Spoken Top 500" as 25 topics of 20. Decks sharing a
  `group` within a category form one collapsible block, placed where the first of them appears.
- **`description` (optional on a topic, required on a story):** one line under the topic's name, and
  under its row in the picker. **Only when it says something the name and cards don't** (2026-12-03,
  the user: Catching Up & Good Wishes' line "basically lists the phrases in the list. It would be
  better with no paragraph there at all… review and remove the crud"):
  - **Kept:** a rule (สี before the colour; ขี้- = "prone to"; a final 1 is เอ็ด), a cultural fact
    (Thais ask age and salary freely; the 1323 mental-health hotline), how the cards work (the note
    gives the pattern / the literal image / the everyday word), a warning (slurs: "here so you
    recognise them"; the Central voice for dialect topics), and the first Spoken topic's source.
  - **Gone:** lists of what's in it ("Long time no see, what are you up to, see you later…"), taglines
    ("Get unstuck in real conversations.", "Build sentences fast with these."), "X is in topic Y",
    and Spoken 21–500's repeated "Ranks … by frequency in Thai film & TV subtitles".
  - Of 592 word and phrase topics: 73 kept their line, 79 kept only its useful part, 440 have none.
    Script, Word Building and Sentence Patterns mostly kept theirs; most themed vocabulary has none.
  - `audit_decks.py` asks for a description on stories only, and rejects an empty one (leave the key
    out). The app already hid an empty one: no paragraph on the page, the name alone in the picker.
  - Checked (`topic_desc_probe.py`, 390×844): Catching Up's page goes from its name to the phrases;
    Colors and Numbers 21–999 show their lines; in the picker a row has a line only where one is left
    (Farm Animals: ควาย and หมู double as insults and slang); no script errors. Audit, backup check and `stories.py check` pass (no card changed).
- **Topic size: about 20 cards, never over 25** (the user's rule since 2026-10-06; bigger topics
  are a pain to study). Split a growing topic along real sub-themes and name the parts
  "Topic: Sub-theme" when the sub-theme alone wouldn't say which topic it is.
- **`phrases: true` (optional, on a topic):** a topic of phrases, sayings or sentences rather than
  words (Small Talk, Sentence Patterns, Idioms & Proverbs). Left out of Vocabulary (see there); the
  rest of the app shows it as before. Absent means words; audit_decks.py allows only `true`.
  **A topic is all one or the other** (see "Word lists and phrases"): a new card goes in a topic of
  its kind, and `python3 -u tools/topic_kinds.py report` lists any that don't.
- **`formerIds` (optional, on a topic):** old topic ids it replaces. The app resolves a saved current
  topic through them, so splitting or regrouping topics doesn't strand anyone. When splitting,
  give the first part the original id instead.
- **New or changed content isn't done until it has audio:** run `node tools/spelling.mjs --write`
  (spelling parts) and then `tools/gen_audio.py` (the user expects this without being asked).
- **Card identity is `cardKey()` = `${thai}::${english}`.** Changing either text resets that
  card's progress. That's acceptable: see Constraints.
- Adding optional fields is fine; restructuring the file breaks the app and the curated content.
- **The file is hand-formatted:** one card per line, 2-space indent. Rewrite it in that style
  (not `json.dump(indent=2)`) so diffs stay readable.
- As of 2026-10-08 there are 8315 cards in 471 topics across 26 categories (see Topic list order,
  Topic splits, Verb topics, New topics, Business topics, More idioms, Tone Pairs, Sound Pairs,
  Thai school mnemonics and Learning tricks, 2026-10-08).

**Writing cards.** Match the existing style:

- **Transliteration** is Paiboon-style:
  - vowels: ɔ, ɛ, ʉ, ə; long vowels doubled (`aa`, `ii`)
  - tones: à á â ǎ (mid tone unmarked)
  - consonants: ก = g, ป = p, ต = t, จ = j; aspirated sounds are kh, th, ph, ch
  - spacing: hyphens between syllables of a word, spaces between words
- **Consistency:** the same Thai should have the same transliteration in every deck, so check
  against existing cards. App conventions: ไม้ is `máai` and ช่าง is `châng`; น้ำ is mixed
  (`náam`/`nám`).
- **Content:**
  - Notes are short and practical: a literal meaning, an everyday second sense, or a usage
    pattern.
  - Within a deck, `thai` and `english` must each be unique, because Test-mode distractors are
    drawn from the same deck.
  - Each deck needs at least 3 cards.
  - **Keep Thai script out of `english`** and put it in the note instead. An English gloss
    containing Thai gets read by the Thai voice (see Audio / TTS → Voices).
    The 2026-10-02 merge moved bracketed Thai, like "(cutesy จังเลย)", into notes automatically.
  - **Same word, same meaning → reuse the exact existing `english`.** Card identity is
    `thai::english`, so "above / upstairs" and "upstairs / above" are two cards. You'd review the
    word twice, and a ✓ in one topic wouldn't show in the other. A genuinely different sense
    (เข่า "knee" vs "knee (strike)") should stay a separate card.
  - **Alternatives are written "a / b"** with spaces, not "a/b" or "a, b". Fixed terms like
    "yes/no" are fine.
- **Run `python3 -u tools/audit_decks.py` after content changes.** It exits 1 on errors (always
  fix: duplicates within a topic, Thai typing slips, Thai in `english`, "a/b" slashes, the same
  meaning worded differently) and lists judgement calls under "Worth a look". Add `--errors` for
  errors only. Known intentional cases are allowed in the script (เขา's two transliterations).
- **Audit, 2026-10-06** (now `tools/audit_decks.py`; the fixes were scratchpad `decks/merge16.py`):
  - **Folded:** 40 same-meaning glosses worded differently (order, commas, plurals). Each word kept
    an existing wording, so no new audio was needed.
  - **Rewritten:** two English glosses that contained Thai (พึ่ง, เถิด), with the Thai moved to the
    note, and five "a/b" slashes.
  - **Clean:** the audit found no Thai typing errors, no duplicates within a topic, and nothing
    structural.
  - **Left alone on purpose:** broader vs narrower glosses (mostly the multi-sense Spoken Top-500
    cards), different senses of one word, the plain example meanings in Tone Rules and Final
    Consonant Sounds notes, and notes that differ by topic.

**Mathematics and Science** were added on 2026-10-02.

- **Mathematics** (10 decks) runs from Arithmetic up to Calculus, Linear Algebra, and Logic,
  Sets & Proof, plus two statistics decks (Descriptive; Probability & Inference).
- **Science** has 9 decks: Method, Forces & Energy, Heat/Temperature/Pressure, Electricity/Light/
  Sound, Chemistry, Biology, Body Systems, Astronomy and Earth Science.
- **Related additions:** Numbers was extended from 0–10 up to a billion (plus ordinals and Thai
  digits), and "Comparing & Quantities" went into **Grammar** rather than a science category, at
  the user's request.
- **Two vocabularies:** advanced maths often has an official Royal Institute coinage and a
  classroom loanword (ปริพันธ์ / อินทิกรัล). Both are included where both are in real use.
- **Groups**, also added 2026-10-02 (deck IDs and progress unchanged):
  - Mathematics: Foundations, Advanced, Statistics
  - Science: Physics, Life Sciences, Earth & Space; Method and Chemistry stay ungrouped

**Spoken Thai, Slang, and Swearing & Insults** were added on 2026-10-02 (889 cards, 22 decks),
built from `research/` (see that section).

- **Spoken Thai → "Top 500 Spoken Words"** (group) is 25 topics of 20 in subtitle frequency
  order (10 of 50 until 2026-10-06; see Topic splits).
  - **Duplicates are allowed** (user's call): many words also have cards in other decks.
  - **Removed:** character-name fragments, letters and abbreviations, plus a few ambiguous
    syllables (มิ, ชิ, นา, ลา…) and a duplicate spelling (มั๊ย).
  - **Kept with a note:** words inflated by translated films, like พระเจ้า, ที่รัก and ข้า.
  - **Grammar words** get an example in the note.
  - **Other Spoken Thai decks** are ungrouped: Casual Particles (complements Grammar → Polite
    Particles), Interjections, and Spoken Contractions (each note gives the written form).
- **Slang:** Everyday Slang, Internet & Gen Z, and LGBTQ+ Slang (ศัพท์เทย). The Gen-Z
  entries will date quickly.
- **Swearing & Insults:** Rude Pronouns & Particles, Curses & Intensifiers, Insults, Sex & Body,
  Slurs, and Film & Dubbing Insults.
  - **Chosen from the slang lexicon, not by frequency**, because subtitles soften real profanity.
  - **Every note starts with a strength:** Mild / Medium / Strong / Very strong, plus who it's OK
    with.
  - **Court rulings:** insults Thai courts have ruled unlawful (per Sanook's list of 16) say so.
  - The user explicitly wanted very offensive terms included, slurs too.

**Crime & Law** was added on 2026-10-02 (338 cards, 11 decks).

- **Groups:**
  - "Crimes": Violent Crime, Theft & Burglary, Scams & Fraud, Drugs/Gambling/Vice, Corruption &
    Organised Crime
  - "Police & Courts": Police & Investigation, Courts & Law, Prison & Punishment
  - Ungrouped: Reporting a Crime (whole phrases a victim needs), Traffic Offences, Crime Slang
- **Facts to recheck over time:**
  - Emergency numbers: police 191, Tourist Police 1155, ambulance 1669.
  - Cannabis: decriminalised in 2022 and tightened since.
  - Casinos are illegal.
  - Article 112 carries 3–15 years per count.
  - The last execution was in 2018.
- **Crime Slang sources:** mostly the slang lexicon's Wiktionary entries (ซิว, เป่า, กินข้าวแดง,
  บัญชีหนังหมา, พิซซ่า = ม.112…). Drug slang came from a single Pantip thread, so only terms
  that were also well established were used.

**Grammar → Prepositions & Small Words** (45 cards) sits after Connectors & Conjunctions.

**Medicine** was added on 2026-10-02 (373 cards, 13 decks). It complements Health & Doctor,
Body Parts and Body Systems; duplicates are allowed.

- **Groups:**
  - "At the Doctor": Symptoms & Describing Pain; Talking to the Doctor (the doctor's lines are
    marked in notes); Formal vs Everyday Words (the formal word is the card, the everyday one is
    in the note)
  - "Pharmacy": Medicine & Labels (how to read Thai dosing labels); Thai Traditional Medicine
  - "Hospital": Hospital & Departments, Medical Staff, Costs/Insurance/Paperwork, Dentist & Optician
  - "Conditions": Illnesses & Diseases, Injuries & First Aid, Mental Health, Pregnancy & Sexual Health
- **Facts to recheck over time:**
  - Mental-health hotline 1323.
  - Abortion: legal on request to 12 weeks, and to 20 with counselling.
  - Rabies shots after any dog or cat bite.
  - Vinegar for box-jellyfish stings.
  - About a million อสม. (village health volunteers).

**Big expansion, 2026-10-02** (859 cards, 28 decks; only 2% repeat a Thai word from older
decks, by design).

- **Reorganised** (deck IDs unchanged, so progress is kept):
  - House & Home moved from Daily Life to the new **Home** category.
  - Cooking & Recipes moved from Culture to **Food & Drink**.
- **Home**, with groups:
  - "Rooms": Kitchen, Bathroom, Bedroom, Living Room, Garden & Outside
  - "Housework & Repairs": Laundry & Cleaning, Repairs & Tools, Renting & Utilities
- **Food & Drink** gained Thai Dishes, Fruit & Vegetables, Meat/Seafood & Ingredients, Tastes &
  Ordering, and Drinks & Desserts.
- **Culture** gained Ghosts & Superstition, Life Events, Royal Language (ราชาศัพท์), and Idioms &
  Proverbs. For idioms, the English is the meaning and the note gives the literal image.
- **Money & Finance** (new, placed after Travel): Banking & Payments, Investing & Trading.
  Shopping & Money stays in Travel.
- **Politics & Military** (new, placed after Crime & Law), with groups:
  - "Politics": Government & Parliament, Elections & Protest
  - "Military": Modern Weapons, Traditional Thai Weapons, Armed Forces & Ranks, War/Coups &
    Conflict
- **Single decks:** Activities → Football & Sport, Travel → Driving & Scooters, Practical →
  Computing & Programming.
- **Facts to recheck over time:**
  - VAT has been 7% for years.
  - 13 successful coups since 1932, the last in 2014.
  - 20 constitutions.
  - Conscription draw each April (red card = serve).
  - Royal news at 8 pm.
  - The royal anthem plays before cinema screenings.

**Vehicles** was added on 2026-10-05, after Travel (144 new cards, 5 new decks).

- **Groups:**
  - "On the Road": Driving & Scooters (moved from Travel), Types of Vehicle, Car Parts,
    Motorcycle Parts
  - "Air & Sea": Aircraft, Ships & Boats
- **No word appears twice in Vehicles.** Car Parts leaves the controls (brake, clutch, steering
  wheel, mirrors, lights) to Driving & Scooters.

**Home → Appliances & Gadgets** was added on 2026-10-05 (32 cards, ungrouped, after House &
Home). It covers the appliances the room decks lacked:
- Kitchen: dishwasher, toaster, coffee machine, freezer, induction hob, cooker hood, hotpot.
- Water: hot-water flask, water dispenser and filter.
- Around the home: hairdryer, robot vacuum, sewing machine, doorbell, torch.
- Mosquitoes: the electric racket and repellent.
- Using them: switch on/off, timer, broken, warranty, power-hungry, the No. 5 energy label.

**Eleven categories added on 2026-10-05** (1211 cards, 48 decks). The user asked for everything
on a brainstormed list except History.

- **Thai Values & Etiquette** (after Culture): Thai Values, Etiquette & Taboos, Hierarchy & Forms
  of Address.
- **Describing People** (after People & Life): Appearance, Personality (the ขี้- family),
  ใจ Words (50 cards), Compliments & Criticism.
- **Dating & Relationships:** Dating & Flirting, Being a Couple, Marriage & Family Life, Jealousy
  & Break-ups. Wedding ceremony words stay in Culture → Life Events.
- **Errands & Services** (after Travel):
  - "Shops & Deliveries": At 7-Eleven, Delivery & Ride Apps, Post Office & Parcels, Phone & SIM
  - "Personal Services": Hair & Beauty Salon, Massage & Spa, Tailor & Repairs
- **Visas & Paperwork:** Immigration & Visas (90-day report, TM30, work permit), Government
  Offices & Forms, ID & Documents.
- **Work & Careers** (after Money & Finance):
  - "Getting a Job": Jobs & Professions, Job Hunting & Interviews
  - "At Work": Work & Office (moved from People & Life), Business & Meetings, Email & Formal
    Phrases
  - Ungrouped: The Economy
- **Education:** School & Classroom, School & University Subjects, Exams & Grades, University &
  Studying Abroad.
- **Activities** gained More Sports and Games & Esports. Five sports already in Gym were left out
  of More Sports.
- **Nature & Environment** (after Food & Drink): Plants & Trees, Thai Flowers, Landscapes,
  Environment & Pollution (PM2.5, burning season), Floods & Natural Disasters.
- **Places & Geography:** Regions & Provinces; Countries, Nationalities & Languages; Bangkok &
  Transit.
- **News & Media:** Reading Thai News (headline verbs like เผย, ชี้, ซัด, ปัด), TV & Lakorn, Film,
  Social Media & Influencers.
- **Talking About Language** (after Grammar): Asking About Words, Grammar & Linguistics Terms
  (including the tone names), Reading & Writing, Thai Literature & Poetry.

**How duplicates were handled:**
- No Thai word appears twice within a category; that check includes the old decks in Activities
  and Work & Careers.
- 156 cards repeat a word from another category, e.g. the core ใจ words that are also in Emotions.
  That's allowed.
- Older duplicates inside Activities (แพ้, กรรมการ, ว่ายน้ำ) were left as they were.

**Translit fixes made on the way:**
- Home → รีโมท `rii-mòot` → `rii-móot`.
- Music → ไม้กลอง → `máai-glɔɔng`.
- New cards whose Thai already existed took the existing transliteration.

**Music** was added on 2026-10-05, after Activities (356 cards, 15 decks).

- **Groups:**
  - "Instruments": Thai Instruments, Western Instruments, Learning an Instrument
  - "Theory": Notes, Scales & Chords; Rhythm & Reading Music
  - "Singing & Songs": Singing & the Voice, Genres & Thai Styles, Describing Music, Love-Song
    Words
  - "The Music Scene": Making & Performing Music; Concerts, Festivals & Fan Culture; Listening &
    Audio Gear; The Music Industry
  - "Thai Traditions": Thai Music Traditions & Folk Forms, Dance & Thai Performing Arts
- **No Thai word appears in two Music decks.** Hobbies still has song, music and "to sing".
- **The playing verb depends on the instrument:** Thai Instruments opens with ดีด / สี / ตี / เป่า
  (pluck / bow / strike / blow). Western instruments take เล่น.
- **Science → Electricity, Light & Sound** gained 11 acoustics cards: pitch, amplitude, loudness,
  decibel, speed of sound, medium, resonance, ultrasonic waves, noise, soundproof and acoustics.
  The user didn't want a separate acoustics deck.
- **Translit fix:** Interjections → กรี๊ด was `grìit`. A mid-class consonant with ๊ is high tone,
  so it's now `gríit`.

**Animals** was added on 2026-10-05, after People & Life (268 cards, 12 decks). It replaced People
& Life → Animals (31 cards), whose cards were spread across the new decks.

- **Groups:**
  - "Kinds of Animal": Pets, Farm Animals, Wild Animals, Birds, Sea & River Life, Reptiles &
    Amphibians, Insects & Pests
  - "Talking About Animals": Animal Words (classes, male/female, the classifier ตัว,
    conservation), Animal Body Parts, Animal Sounds (onomatopoeia and the verbs), Animal Actions
  - Ungrouped: Thai Zodiac Years (ปีชวด…ปีกุน, plus ปีนักษัตร, ปีชง and "what year were you
    born?")
- **No Thai word appears in two Animals decks.** Duplicates with other categories are fine, e.g.
  Food (crab, shrimp), Beach and Thai Script.
- **Notes flag slang senses:** ควาย, หมู, แรด, ชะนี, งูเห่า, ปลาไหล, หอย, นกเขา, แมงดา. The water
  monitor card is its polite name ตัวเงินตัวทอง; the note explains why เหี้ย is avoided.
- **เขา "horn"** is transliterated khǎo, its written tone. The pronoun เขา is kháo, as spoken. The
  validation flagged this, and it's deliberate.
- **เม่นทะเล "sea urchin"** was added to Sea & River Life (now 24) on 2026-11-09, after the user found
  it missing; until then it was only a note on the เม่น card, which keeps it. No story uses it yet.
  Audit (0), stories.py check and sync (nothing to change), spelling.mjs --write, gen_audio.py (1 new,
  the English; the Thai clip already existed for that note). "sea urchin" and "urchin" find it first
  (tools/search_check.mjs); data only, so no browser check.

**Southern Thai** was added on 2026-10-03 and sits after Slang. It has 171 cards in 7 decks:
Fruit, Food & Plants; Everyday Words; Phrases; Time, Amounts & Questions; People & Personality;
Home & Everyday Things; and Southern Idioms.

- **Batch 2** (107 cards) came mostly from a 108-word "ภาษาใต้วันละคำ" blog list and a Postjung
  thread. Its sources are tagged per row in `research/dialects/southern.tsv`.
- **Two gloss errors** in the summariser's output were corrected using their Central
  equivalents: หวัก is a ladle (ทัพพี), not "buttocks"; เปรว is a cemetery (ป่าช้า), not "wild
  tamarind".

- **Dialect field:** each deck has `"dialect": "southern"`. The app ignores the field; it's for
  the data.
- **Notes** give the Central equivalent ("Central: มะม่วง.").
- **Source:** `research/dialects/southern.tsv` (about 60 words from Wiktionary, PSU, MuslimThaiPost,
  tidjor, Learn Thai with Mod and Midtown Ratsada).
  - Only glosses with agreement or a strong source were kept.
  - Phuket Hokkien words (โก่ปี้, กิ้ดเหล้ง) are marked as such.
- **Audio uses the Central voice**, so the tones are Central, not Southern. Each deck description
  said so, and the user accepted this. Transliterations follow the Thai spelling. (Since the 2026-12-03
  trim, the dialect topics that kept a line say so; see `description` under Content.)

**Learning tricks, 2026-10-08** (scratchpad `decks/trick_topics.py` + `decks/merge_tricks.py`,
backup `decks.backup28.json`).
- **Look-alike Letters** (Thai Script → Consonants, 19 cards, all reused letter cards). The
  pairs: บ/ป, ผ/ฝ, พ/ฟ, ค/ศ, ร/ธ (the tail trick), ด/ต, ข/ช/ซ, ล/ส and อ/ฮ.
  - Each note says what tells the letters apart.
  - The cards have `partners`, so Recognition offers the look-alikes as the wrong answers.
    Checked: 19 of 19.
  - **Bug, fixed later the same day:** the merge script copied each letter card without its
    `say` ("บอ ใบไม้", how the voice reads a lone letter).
    - The manifest is keyed by the Thai, so the generator mapped all 19 letters to a bare-letter
      clip, everywhere in the app. It printed "said two ways" warnings, unnoticed until the
      Reading work.
    - `say` is restored on the 19 cards, and `merge_new.py` and `build_reading.py` now copy it.
      The 19 bare clips were pruned.
    - **Check:** a gen_audio run should print no "said two ways" warnings.
- **A Word Building group in Grammar** (52 cards, 24 new), each card with its parts or literal
  meaning:
  - **Word Building: น้ำ:** น้ำตา "eye water", น้ำแข็ง "hard water", …
  - **Word Building: ลูก & นัก:** ลูกตา, ลูกค้า; นักเรียน, นักข่าว, …
  - **Word Building: ความ & การ:** ความสุข, ความรู้; การเรียน, การเดินทาง, and the fixed
    การเมือง, การบ้าน.
- **Eight more Word Building topics the same day** (scratchpad `decks/wordbuild_topics.py` +
  `decks/merge_wordbuild.py`, backup `decks.backup29.json`; 129 cards, 67 new). The user found word
  building the most interesting part.
  - **People:** ผู้, ชาว, คน, หมอ. **Places:** โรง, ร้าน, ห้อง, ที่, สนาม. **Things:** เครื่อง, ที่,
    ตู้, รถ, ผ้า.
  - **น่า Words:** น่า + verb = worth …-ing.
  - **Paired Words:** คำซ้อน, two near-synonyms. The note gives each half.
  - **Opposite Pairs:** ซื้อขาย, ขึ้นลง, ผิดชอบ, …
  - **Doubled Words:** ๆ, softening, stressing or making plural.
  - **Formal Endings:** ศาสตร์, วิทยา, ภาพ, กรรม, กร.
  - 21 drafts reused existing cards with the same meaning, e.g. ตู้เย็น "refrigerator" and
    เครื่องบิน "airplane".
- **Two "like" words** were added after the user asked how to say "like": ยังกับ "just like
  (casual, exaggerating)" in Comparing, and the filler แบบว่า in Interjections: Ouch, Hmm & Ugh.
  เหมือน, เหมือนกับ, แบบ and เช่น already existed.
- **Telling the time and sentence patterns** (scratchpad `decks/time_pattern_topics.py` +
  `decks/merge_time_patterns.py`, backup `decks.backup30.json`; 108 cards, 97 new):
  - **Basics → Time & Date** gets three topics after Time of Day:
    - **Telling the Time: Day:** …โมงเช้า, บ่าย…โมง, …โมงเย็น.
    - **Night:** …ทุ่ม, ตี…, ดึก, สองยาม.
    - **Minutes & 24-Hour:** ครึ่ง, minutes, "quarter to" with อีก, and …นาฬิกา written 14.00 น.
  - The clock โมง is a new card. The existing โมง card is the Southern "bottom / backside".
  - **A Sentence Patterns group in Grammar,** before Word Building:
    - Past, Present & Future
    - Can, Must & Don't
    - Make, Let & Get (ให้, โดน, ถูก, ได้)
    - Linking Ideas
  - Each card is a short sentence; the note gives the pattern. Five sentences reuse existing
    phrase cards, e.g. กินข้าวหรือยัง and ห้ามสูบบุหรี่.
- **The alphabet order** (the user asked for a mnemonic): `about` paragraphs on Alphabet in Order
  (All Consonants ก–ถ and ท–ฮ until 2026-10-09).
  - **The song ก เอ๋ย ก ไก่:** only its opening lines are quoted, as a pointer. Its modern words
    are copyrighted (by Mansiga Lewanich), so the full song isn't in the app.
  - **The rows:** the order is grouped by place in the mouth, each row ending in a nasal: ง ญ ณ น ม.
- **Vowel tricks** (the user asked for vowel mnemonics) were added to the `about` paragraphs:
  - **Short & Long Vowels** (appended):
    - ะ cuts a vowel short;
    - an extra stroke makes it long;
    - "U is Under";
    - three mouth shapes, with อือ as อู said with a smile.
  - **Diphthongs & Special Vowels:**
    - each glide is two vowels run together;
    - อำ ไอ ใอ เอา have their ending built in (สระเกิน).
- **Four more tricks** were added to the `about` paragraphs:
  - **Tone Rules** (prepended): live or dead, "can you hum it?". Then the two defaults: high
    class with no mark rises, and dead syllables on mid and high are low.
  - **Tone Marks & Symbols** (appended): ๊ and ๋ only go on mid-class letters.
  - **Days of the Week:** the same planets as French and Spanish, and the day colours.
  - **Polite Particles:** ค่ะ vs คะ, "the mark means telling".
- **"Same same"** (the user asked): เหมือน ๆ กัน (where the Thinglish comes from) and พอ ๆ กัน went
  into Doubled Words, and เหมือนแต่ไม่เหมือน ("same same but different") into Comparing.
- **New `about` paragraphs:**
  - **Short & Long Vowels:** the five vowels written first but said after (เ แ โ ไ ใ).
  - **Tone Rules:** low-class marks give a tone one step higher than on mid-class letters.
  - **Grammar Terms: Sounds & Tones:** each tone as an English intonation.
  - **Both classifier topics:** rules of thumb. ตัว for anything with a body or legs, ใบ for flat
    or hollow things, คัน for things with a handle, and the container as the classifier.

**Thai school mnemonics, 2026-10-08** (scratchpad `decks/mnemonic_topics.py` +
`decks/merge_mnemonics.py`, backup `decks.backup27.json`). The user asked for the common
mnemonics, after our consonant-class memory scenes.
- **The class rhymes,** as a card (recorded) in each class topic and a sentence added to its
  `about`:
  - **Mid:** ไก่จิกเด็กตายบนปากโอ่ง.
  - **High:** ผีฝากถุงข้าวสารให้ฉัน.
  - **Low sonorants:** งูใหญ่นอนอยู่ ณ ริมวัด โมฬีโลก.
- **อย่าอยู่อย่างอยาก,** the four silent-อ words: a card in Clusters & Odd Spellings, moved to
  Leading ห & อ on 2026-10-13 (same card key, and its `words`, since a story uses it as a phrase).
- **The 20 ใ Words,** a new topic in Vowels (20 cards). The rhyme ผู้ใหญ่หาผ้าใหม่… is its `about`.
- **Final Sound Families,** a new topic in Tones & Reading (9 cards): แม่ ก กา, แม่กก, แม่กด, แม่กบ,
  แม่กง, แม่กน, แม่กม, แม่เกย, แม่เกอว, each with its letters and an example. Final Consonant
  Sounds' description points to it.
- **Tone marks:** Tone Marks & Symbols' `about` says the names count up: เอก, โท, ตรี, จัตวา =
  1–4.
- **`about` caution:** the renderer keeps each "(…)" on one line (for "(ด เด็ก)" pairs), so the
  rhymes' translations are in quotes, not brackets.
- **`about` paragraphs** (2026-10-08, the user's request): a blank line (`\n\n`) in `about`
  starts a new paragraph. `#wordlist-about` is now a `<div>` of `<p>`s, 10 px apart. What Thai
  schools teach always gets its own paragraph, apart from our tricks and explanations:
  - the class rhymes (Mid, High, Low Sonorants, and since 2026-10-09 Low Paired);
  - the ก เอ๋ย ก ไก่ song (Alphabet in Order);
  - สระเกิน (Diphthongs & Special Vowels).
  
  The 20 ใ Words' `about` is only the school rhyme, so it stays one paragraph.
- **School class mnemonics, complete** (2026-10-09, the user's request: "the low class mnemonic
  isn't very good"; scratchpad `decks/class_rhymes.py`).
  - **What changed:** Low Paired had only our scene, a long one in which an owl bared its
    teeth. It now has both school rhymes as cards (16 cards):
    - พ่อค้าฟันทองซื้อช้างฮ่อ, "a gold-toothed merchant buys a Haw elephant";
    - โชคภูโซ พุทโธ ไฮไฟ, which some schools use.
  - **Its `about`:** the school paragraph comes first. Then come our tricks: each letter is the
    low twin of a letter in ผีฝากถุงข้าวสารให้ฉัน, and a letter in neither the mid rhyme nor the
    high rhyme is low. The user preferred the school rhyme to a new story for the rarer
    letters.
  - **Rhymes as sound keys:** schools read each rhyme this way. Every word stands for its
    sound, and the rarer letters with that sound join it.
    - Low Paired: พ่อ for พ ภ, ค้า for ค ฅ ฆ, ทอง for ท ธ ฑ ฒ, ช้าง for ช ฌ.
    - Mid: เด็ก for ด ฎ, ตาย for ต ฏ. The full form names them: ไก่จิก เด็กตาย เฎ็กฏาย บนปากโอ่ง.
    - High: ถุง for ถ ฐ, สาร for ส ศ ษ, ข้าว for ข ฃ.
    - Mid's and High's card notes and school paragraphs now say this.
  - **Sources:** mthai.com/campus/55768, kawtung.com (อักษรต่ำ), tutor-vip.com
    (thai-letters-and-tones), nectec schoolnet 10000-5244, and fonee85.wordpress.com (ไก่จิกเด็กตาย).
    No school rhyme covers only the rarer seven.
  - **Already present:** อย่าอยู่อย่างอยาก (Clusters & Odd Spellings), the ใ rhyme, สระเกิน, and
    the alphabet song (as a pointer).
  - **High Class's story** (same day, the user's pick of four drafts) is now a tiger after
    breakfast: one character with a goal, an obstacle (a bee in the chest) and a punchline (the
    hermit laughing). It replaced a busier scene of the hermit, the tiger and the bee
    (scratchpad `decks/high_story.py`).
- **Text cleanup** (2026-10-08, the user asked "any other cleanup to text needed?"):
  - **Topics page heading:** the name is bold (`.wordlist-title`) and the description sits under it
    in normal weight (`.wordlist-desc`). Before, both were one bold line, "Name — description",
    which made five bold lines for Mid Class on a phone.
  - **Sentence glosses** follow the phrase-card style: lowercase, no full stop, "I" kept. That's
    60 cards in Sentence Patterns and Telling the Time, e.g. "I've eaten (already)" and "what
    time is it now?".
  - **The pair topics:** all nine Tone Pairs and Sound Pairs topics moved the listening tip ("use
    Recall with Show Thai script turned off in Settings") from the description into `about`.
    Sound Pairs also moved the hand-in-front-of-your-mouth test there, leaving a one-line
    description.
  - **One idea per paragraph:** Short & Long Vowels (3), Tone Rules (2), Tone Marks (2), Days of
    the Week (2).
  - **"Thai schoolchildren"** throughout, and "…" for "..." (13 cards, so new Thai audio for those).
  - `gen_audio.py --prune` removed 95 clips no card uses.
  - **Convention for new content:** glosses are lowercase with no full stop, even for sentences.
    Tips and explanations go in `about`; the description stays short.

**Sound Pairs, 2026-10-08** (scratchpad `decks/sound_topics.py` + `decks/merge_sounds.py`, backup
`decks.backup26.json`).
- **What:** a Sound Pairs group in Thai Script after Tone Pairs: three topics, 42 cards, 15 new.
  Each pair has the same tone and vowel, and only the first sound differs.
  - **Sound Pairs: g and kh, j and ch:** ไก่ ไข่, กา คา, กาง คาง, กัน คัน, กว้าง ขว้าง, จาน ชาน, จุด ฉุด.
  - **Sound Pairs: p and ph, t and th:** ปา พา, เป็ด เผ็ด, ปิด ผิด, ป้า ผ้า, ตา ทา, ไต ไทย, ตก ถก, ตี ที.
  - **Sound Pairs: b and p, d and t:** บ้า ป้า, ใบ ไป, บ่า ป่า, บก ปก, ดี ตี, ดำ ตำ.
- **Why the third topic:** ป and ต are unaspirated, so English ears hear them as b and d.
- **Notes and descriptions:** notes name the sound and the partner ("p, no puff. Compare เผ็ด (ph)
  spicy."). The descriptions give the hand-in-front-of-your-mouth test and suggest Recall with
  Show Thai script off.

**Tone Pairs, 2026-10-08** (scratchpad `decks/tone_topics.py` + `decks/merge_tones.py`, backup
`decks.backup24.json`).
- **What:** a Tone Pairs group at the end of Thai Script, in three topics (53 cards, 11 new). The
  user picked this as the quick option. The full tone trainer (`review-design.md` §5: hear a word,
  pick it from its set, two voices) wasn't built.
  - **Tone Pairs: Five Tones & Common Words:** คา ข่า ค่า ค้า ขา, ใหม่ ไม่ ไหม้ ไม้ ไหม, มา ม้า หมา,
    ข่าว ข้าว ขาว, ไกล ใกล้.
  - **Tone Pairs: Body, Family & Animals:** เสื่อ เสื้อ เสือ, ปา ป่า ป้า, นา หน้า น้า หนา, คอ ข้อ ขอ,
    ปู ปู่, เข่า เข้า เขา.
  - **Tone Pairs: Everyday Words:** ฮา ห้า หา, ซวย สวย, สื่อ ซื่อ ซื้อ, นำ น้ำ, ชา ช้า, ยา ย่า หญ้า, ไฟ ไฝ.
  - **Every set in tone order** (2026-10-13, the user's call; 23 sets in the six topics had been in
    no order): mid, low, falling, high, rising, the order schools chant (สามัญ เอก โท ตรี จัตวา).
    The cards follow their tiles' order. Two words on one tone keep their order (ไม่ before ไหม้).
- **Recognition offers the partners as the wrong answers** (2026-10-08, the user's request; at
  first they were random picks from the topic).
  - **The data:** each card in a Tone or Sound Pairs topic has `partners`, the card keys
    (`thai::english`) of the rest of its set in that topic. The sets were derived from the
    "Compare …" notes, linked together within each topic. The audit checks that every partner is a
    card in the same topic.
  - **The answers:** `buildLearnTrial` takes up to two partners (seeded random), then fills the
    rest from the usual pool, so two-word pairs get one partner and one other.
  - **Which partners:** `partnersOf` uses the card's own topic in scope. On Everything or a
    category, where the card may come from another topic, it uses every pair topic's partners: ป้า
    can get ผ้า (Sound Pairs) and ปา (Tone Pairs).
  - **Checked in Chromium:** on Five Tones & Common Words, all 16 cards with two or more partners
    got only partners, in both directions. ใกล้ / ไกล got one partner and one other.
- **Notes:** each names the word's tone and its partners ("Rising tone. Compare ข้าว (falling)
  rice, ข่าว (low) news"). Existing cards are reused, with these notes for this group.
- **เขา:** the set uses "hill", said rising as written. เขา "he / she" is usually said high (kháo).
- **Descriptions suggest Recall with Show Thai script off,** for a pure listening test.
- **Three more topics the same day** (scratchpad `decks/tone_topics2.py` + `decks/merge_tones2.py`,
  backup `decks.backup25.json`; 51 cards, 18 new). Six topics and 104 cards in all.
  - **Tone Pairs: Numbers, Directions & Particles:** สี สี่ ซี้, เก้า เก่า เกา, ทราย ส่าย ซ้าย สาย,
    มี หมี่ หมี, ไว ไหว ไหว้, ค่ะ คะ.
  - **Tone Pairs: Body, Home & Nature:** หาง ห่าง ห้าง, ไหล ไหล่ ไล่, ฟัน ฝัน, หมอ หม้อ, ใส ใส่,
    นอน หนอน, ลม ล้ม, ต้ม ตม.
  - **Tone Pairs: Buying, Selling & More:** ขาย คาย ค่าย, เสีย เสี่ย, ห่อ หอ, เล่น เลน, เต่า เตา,
    น้อย หน่อย, ปี ปี่.
  - **New everyday cards:** ซ้าย "left" (only เลี้ยวซ้าย existed) and ล้ม "to fall over" (only the
    crime-slang sense existed).

**More idioms, 2026-10-08** (scratchpad `decks/idiom_topics.py` + `decks/merge_idioms.py`,
backup `decks.backup23.json`).
- **Why:** the user asked about important idioms. There were already 41: Wisdom (16), People &
  Behaviour (16) and Southern: Idioms (9).
- **Two new topics** after them in Culture & Values → Language & Literature (34 new cards):
  - **Idioms & Proverbs: Work, Effort & Luck:** ดินพอกหางหมู, จับแพะชนแกะ, เอามะพร้าวห้าวไปขายสวน,
    ไก่ได้พลอย, หนามยอกเอาหนามบ่ง, ชาติหน้าตอนบ่าย ๆ, …
  - **Idioms & Proverbs: Talk & Relationships:** หมาเห่าใบตองแห้ง, ปลาหมอตายเพราะปาก,
    มือถือสาก ปากถือศีล, กินบนเรือน ขี้บนหลังคา, นกสองหัว, ข้าวใหม่ปลามัน, …
- **Style:** as Southern: Idioms, the English gives the meaning and the note gives the literal
  image ("Lit. 'a dog barking at a dry banana leaf'").

**Business topics, 2026-10-08** (scratchpad `decks/biz_topics.py` + `decks/merge_biz.py`, backup
`decks.backup22.json`).
- **Why:** the user asked about business terms for professionals. The basics existed (meetings,
  money and deals, email phrases), but not the working language.
- **A Business group** in Work & Education, after At Work, holds the two existing Business topics
  (moved in) and seven new ones (112 cards, 94 new):
  - Meeting Phrases: let's start, may I add, who's responsible, by when, the minutes.
  - Management & HR.
  - Sales & Marketing.
  - Finance & Accounting, with the Thai tax paperwork: ใบกำกับภาษี, withholding tax and its 50 ทวิ
    certificate.
  - Contracts & Company Admin: the company stamp, certified true copies, BOI, registered capital.
  - Customer Service.
  - Workplace Manners: seniority, รุ่นพี่ / รุ่นน้อง, ขออนุญาต, saving face, who pays.
- **Reuse and fixes:**
  - Matching meanings reused existing cards (สวัสดิการ "benefits", รุ่นพี่ "senior (at school or
    work)", ไว้หน้า "to spare someone's face").
  - The existing โฆษณา card's transliteration was fixed: khoo-sà-naa → khôot-sà-naa.
  - ไหว้ stays "wâai" everywhere on purpose: it's pronounced with a long vowel.

**New topics, 2026-10-08** (scratchpad `decks/new_topics.py` + `decks/merge_new.py`, backup
`decks.backup21.json`).
- **Why:** the user asked what was missing. A sample-word check found the library broad but thin
  on everyday conversation: no "what's your name?", "I think", "I agree", "are you free?" or
  "hello" on the phone. Hotels, signs, materials, babies, Isan and Northern Thai were missing
  too.
- **The 18 topics (355 cards, 292 new):**
  - **Conversation**, a new category after Basics: Small Talk: Questions · Small Talk: About You ·
    Opinions & Reactions · Everyday Responses · Plans & Invitations · Phone Calls & Messages.
  - **Getting Around:** Signs & Notices (in Travel), and a new Staying & Sightseeing group with
    Hotels: Booking & Checking In, Hotels: Rooms & Problems and Sightseeing & Tours.
  - **Basics → Everyday Words:** Materials.
  - **People & Relationships:** a new Family Life group with Babies & Toddlers and Raising Kids.
  - **Nature & Animals:** Pet Care & the Vet, after Pets. Pets already had the vet, vaccines,
    neutering and walks, so this adds fleas, worming, grooming, litter, adopting and commands.
  - **Isan Thai** (4 topics) and **Northern Thai** (3), new categories after Southern Thai.
    - They follow the Southern pattern: the note gives the Central word ("Central: ไม่."), and the
      description says the audio uses the Central voice.
    - Topic names carry the region ("Isan: Food", "Northern: Food"), since topic names must be
      unique. At the user's suggestion, Southern Thai's topics took the same prefix the same day:
      "Southern: Phrases", "Southern: Idioms" (was "Southern Idioms"), and "Southern: Verbs &
      Describing" / "Southern: Places & Things" (were "Everyday Words: …"). Ids are unchanged.
    - The app spells the region "Isan", as the existing ภาคอีสาน card does.
- **Same meaning, same card.** The merge script reuses an existing card when the Thai and the
  meaning match. 20 drafts were switched to the existing English, e.g. ก็ได้ "that's fine too /
  whatever" and เลื่อนนัด "to reschedule an appointment".
  - **Real differences stayed separate cards:** Isan หลาย "very" against Central "several",
    แซ่บ "delicious" against the slang "hot", and Northern ปี้ "older sibling", whose note warns it's
    crude Central slang.
- **Checks:** audit 0 errors; spelling parts and audio regenerated (`spelling.mjs --write`,
  `gen_audio.py`).

**Verb topics, 2026-10-07** (scratchpad `decks/verbs.py`, backup `decks.backup20.json`).
- **Why:** the user couldn't find need, have or want. Common Verbs had 23 words, and most everyday
  verbs were only in the Spoken frequency topics, mixed in with other kinds of word.
- **Five new topics** after Common Verbs. All six now form a **Verbs** group in Grammar, so "All
  Verbs" covers the lot. The topics:
  - Want, Need, Can & Must (18 words)
  - Everyday Actions: Body & Day (20)
  - Everyday Actions: Things & Errands (21)
  - Thinking & Talking (21)
  - Coming & Going (21)
  Everyday Actions was one topic in the plan; it's two because of the 25-card limit.
- **Reused cards:** words already in the app reuse their exact `thai` and `english`, so progress
  and audio are shared. A few notes differ by topic, with usage patterns added here.
- **21 new cards**, recorded with the usual voices:
  - อยากได้, ไม่ต้อง, ห้าม
  - ล้าง, ยืน, หัวเราะ
  - ถือ, สั่ง, ชิม, ยืม, หัก
  - เป็นห่วง, ตอบ, แปล, สะกด, เถียง
  - ออกจาก, เลี้ยว, แวะ, ไปรับ
  - ข้าม as "to cross", beside the preposition "across / over"

**Topic list order, 2026-10-06** (scratchpad `decks/merge17.py`). The list had grown in the order
things were added: 37 categories, beginner material scattered (Survival #28, Grammar #26), many
two- or three-topic categories, and the middle level used only by big categories. The user asked
for Talking About Language early and a review of the order and hierarchy.
- **Now 22 categories**, from beginner essentials to specialist. Small categories became groups
  in bigger ones, so nothing is nested deeper than category → group → topic:
  1. Basics (First Words, Everyday Words, Time & Date)
  2. Talking About Language
  3. Thai Script
  4. Grammar
  5. Spoken Thai
  6. Slang & Swearing
  7. Southern Thai
  8. People & Relationships
  9. Culture & Values
  10. Food & Drink
  11. Home
  12. Shopping & Errands (Shopping, Services, Money, Visas & Paperwork)
  13. Getting Around (Travel, Places, On the Road, Air & Sea)
  14. Work & Education
  15. Health & Medicine (Health & Doctor joined At the Doctor)
  16. Nature & Animals
  17. Sport & Leisure (with TV, Film & Social Media)
  18. Music
  19. News & Politics (News, Politics, Military)
  20. Crime & Law
  21. Mathematics
  22. Science
- **Moves:**
  - Thai Literature & Poetry went to Culture & Values.
  - Common Adjectives went to Basics; Weather to Nature & Animals; Clothing and Negotiation &
    Bargaining to Shopping; Hobbies to Sport & Leisure; The Economy to News & Politics.
  - Categories that already had their own groups (Thai Script, Spoken Thai, Home, Music, Crime &
    Law, Mathematics, Science, Medicine) kept them.
- **Only `category`, `group` and file order changed;** topic ids, names and cards didn't, so
  progress and Review are untouched.
- **A new user now starts on Greetings & Politeness,** the first topic in the file (it was Time of
  Day).
- **The history paragraphs below use the category names of their time.**

**Topic splits, 2026-10-06** (scratchpad `decks/splits.py`, applied by `decks/merge18.py`). The
user found topics over ~20 cards a pain. Every topic over 25 cards was split, by hand, along real
sub-themes, so nothing is now over 25.
- **The one exception** (the user's call, 2026-10-09): **Alphabet in Order**
  (`script-consonants-all`), all 44 consonants ก to ฮ, because the unbroken order is the point.
  - It was two topics, All Consonants ก–ถ and ท–ฮ, which held the same cards as the four class
    topics; the alphabet order was all they added. Mixed review of every consonant is the Thai
    Script › Consonants group.
  - The second topic's id is in `formerIds`, so a saved position still finds it. Three stories
    that targeted it now target the merged topic (scratchpad `decks/alphabet_merge.py`).
  - `tools/audit_decks.py` enforces the rule. Any word topic over 25 cards is an error unless its
    id is in `OVER_MAX_OK`, which holds only this one.
- **The numbers:** 130 topics became 272; there are 373 topics in all. Parts are 12–22 cards,
  averaging about 16.
- **Naming:** parts are named for their content, prefixed with the old topic when needed, for
  example "Family: Parents & Children" or "Body: Head & Upper Body".
- **Where parts go:** each part stays in the old topic's category and group. The first part keeps
  the old topic's id.
- **Spoken Top 500** was regrouped by rank into 25 topics of 20: "Spoken 1–20" and so on. Each new
  topic lists the old ids it absorbed in `formerIds`, on the topic holding the old one's first
  word.
- **Cards are unchanged:** exactly the same cards, only regrouped. Progress is per card, so
  nothing is lost.
- **Checks:** the merge script checks that every card is placed exactly once, part sizes, unique
  names and ids, and no duplicate Thai or English within a part.

**Register ladders, 2026-10-06** (+39 new cards, +32 existing cards shared into these topics).
The user asked for slang and casual versions beside the polite words, starting with pronouns and
people. A shared card is copied exactly from its other topic (same `cardKey`, progress and audio).
Script: scratchpad `decks/merge15.py`.
- **Pronouns & People** (13 → 46) was rebuilt as a ladder from formal to rude:
  - I: ข้าพเจ้า, กระผม, ผม, ดิฉัน, ฉัน, ชั้น, หนู, เรา, ข้า, อั๊ว, กู
  - you: ท่าน, คุณ, เธอ, ตัวเอง, นาย, แก, ลื้อ, มึง, พวกคุณ, ทุกคน
  - he/she/they/we: เขา, เค้า, หล่อน, มัน, พวกเรา, พวกเขา, พวกเค้า
  - people: formal ชาย, หญิง, สุภาพบุรุษ, สุภาพสตรี; หนุ่ม, สาว, วัยรุ่น; ผู้สูงอายุ (polite) vs
    คนแก่ (blunt); เพื่อนซี้; ฝรั่ง, ชาวต่างชาติ
  - Each note says who uses the word with whom.
- **Family:** ป๊า, หม่าม๊า; คุณพ่อ, คุณแม่; บิดา, มารดา (forms); บุตร; ผัว, เมีย, คู่สมรส; and plain
  gaps: พี่น้อง, ลูกพี่ลูกน้อง (cousin), ลูกคนโต, ลูกคนเล็ก.
- **Greetings & Politeness:** หวัดดี, ดีจ้า, ว่าไง, ขอบใจ, แต๊งกิ้ว, โทษที, บ๊ายบาย, ไปก่อนนะ, ฝันดี, จ้า.
- **Second pass:**
  - Common Verbs: รับประทาน, แดก (beside กิน, ทาน)
  - Shopping & Money: ตังค์
  - Bathroom: ห้องน้ำ, สุขา (beside ส้วม)
  - Body Parts: ศีรษะ, พุง, ก้น, ตูด. หน้าอก was skipped because อก is already there.
  - Life Events: ตาย, เสียชีวิต, ถึงแก่กรรม, ม่องเท่ง, ซี้แหงแก๋
- **เขา's two transliterations are deliberate:** kháo for the pronoun (as it's said), khǎo for horn
  or mountain.

**Thai Script** was added on 2026-10-03, right after Basics (185 cards, 12 decks).

- **Groups:**
  - "Consonants": Mid Class, High Class, Low Class — Paired, Low Class — Sonorants, and All 44
    Consonants (alphabet order, for mixed review)
  - "Vowels": Short & Long Vowels, Diphthongs & Special Vowels, Vowels Before a Final
  - "Tones & Reading": Tone Marks & Symbols, Tone Rules, Final Consonant Sounds, Clusters & Odd
    Spellings
  - "Words & Spelling" (2026-10-13): Reading Compounds, Homophones & Homographs, Native or
    Borrowed, Commonly Misspelt Words. Topics added since are in their own sections.
- **Consonant cards:**
  - The card is the bare letter; `translit` is its name (gɔɔ gài).
  - `english` is the sound plus the word in the name ("g — chicken"), which keeps the glosses
    unique (there are six th letters).
  - The note gives the class and the final sound.
  - `say` is the name, spelled with a plain same-sound letter (ฃอ ขวด → ขอ ขวด) so the voice
    can't stumble.
- **Vowel cards:** written on อ as a placeholder (อะ, เอีย). The audio is the sound itself.
- **Mark cards:** shown on a dotted circle (◌่), with `say` as the mark's name. They render
  correctly in Chromium, but haven't been checked on iPhone.
- **Rule decks** (Vowels Before a Final, Tone Rules, Final Consonant Sounds, Clusters & Odd
  Spellings): each card is an example word, `english` names the rule, and the meaning is in the
  note.
- **Love songs** (2026-12-04, the user: "Really good way to learn some Thai words"): Music → Singing
  & Songs has three. Falling in Love and Heartbreak are filled to 25 (ดวงใจ, เนื้อคู่, ฟ้าลิขิต,
  หวั่นไหว, เพียง; ช้ำใจ, หมดรัก, คนใหม่, คนเดิม…), reusing the key of any word already carded
  elsewhere (ที่รัก, ลืม, ตัดใจ…). **Lines You'll Hear** (`music-love-songs-lines`, phrases) is 19
  whole lyric lines in songs' ฉัน/เธอ (รักเธอทั้งหัวใจ, ลืมเธอไม่ได้, ขอบคุณที่เคยรักกัน). เจ็บแต่จบ
  was left out: no source confirmed it as a set phrase. Then ซึ้งใจ and จริงใจ (the user heard
  "sing-jai" in a song), as words in ใจ Words: Feelings (the love-song topics were full) and in
  two lines: รักจริงใจ, ซึ้งใจในความรักที่เธอให้.
- **ชีวิต (Life)** (2026-12-04, the user: "I don't see any in the app but assume there must be"):
  `cul-idioms-life`, phrases, with the other idioms (Culture & Values → Language & Literature). 20
  cards: everyday phrases (ใช้ชีวิต, ชีวิตประจำวัน, เอาชีวิตรอด…), sayings (ชีวิตไม่สิ้น ต้องดิ้นต่อไป,
  ชีวิตต้องสู้, ชีวิตคือละคร, ชีวิตแขวนอยู่บนเส้นด้าย) and slang (ชีวิตติดลบ, ชีวิตรันทด, ชีวิตดี๊ดี),
  each searched first (GotoKnow, Pantip, Thairath, Khaosod). The saying is ชีวิตคือละคร, not
  เหมือนละคร. ชีวิตชีวา, ชีวิตรันทด and ชีวิตดี๊ดี have no `words`: ชีวา, รันทด and ดี๊ดี have no card.
- **Expressions from the gap finder** (2026-12-04, the user: "makes me think we must be missing
  more cool stuff… do both"). `tools/expression_gaps.py` finds them from spoken Thai (subtitles,
  research/freq): `words` lists common words used in many compounds but no phrase (ชีวิต's kind of
  blind spot: เพื่อน, บ้า, โลก, ฝัน, สติ, ยอม…); `chunks [WORD]` lists subtitle phrases no card
  covers (10,668 of 20,000 before; the top ones left are pronoun + verb, ฉันรู้, ผมขอโทษ, which
  need no card). From it, 162 phrase cards in 11 topics, built with `add_idioms.py` from
  `tools/specs/expressions-2026-12-04-{film,idioms}.json`:
  - Spoken Thai → Film & TV Talk: **Dubbing's Stock Lines** (ให้ตายเถอะ, พระเจ้าช่วย, ไม่เอาน่า,
    ความเดิมตอนที่แล้ว…) and **Questions & Comebacks**: the subtitles' most used uncovered lines.
  - Culture & Values → Language & Literature, Idioms & Expressions: ตาย, บ้า, เรื่อง, โลก, เวลา,
    Luck, Merit & Karma, ฝัน, เพื่อน, Holding It Together (สติ, ทน, ยอม); 7 new words in
    Idioms & Proverbs: Words in Expressions (หอบ "carry in your arms", จี้ "poke", ด้าน "numb"…).
  - Every saying and slang term was checked first (Royal Institute dictionary, Sanook/LEXiTRON,
    thai-language.com, Pantip, Thairath): meanings fixed for ตายด้าน, ไปตายเอาดาบหน้า, บ้าจี้,
    ไม่เป็นเรื่อง, ฝันค้าง, ยอมใจ; บุญมาวาสนาส่ง in its dictionary form. Dropped: ตายเป็นตาย (no
    use found), บ้าบอ, บ้าบิ่น and สาธุ (no halves to card), and ~20 drafts already cards elsewhere
    (ตายแล้ว, เสียเวลา, ทำบุญ, ฝันดี, โลกสวย…).
- **Rude sayings** (2026-12-04, the user: "same shit, different day… really good topic for those
  who chose to see it"): Slang & Swearing → Swearing & Insults, so the Swearing switch hides them.
  `tools/specs/rude-sayings-2026-12-04.json`: **Grumbles** (15: ชีวิตวนลูป, เช้าชามเย็นชาม,
  กลัวจนขี้หดตดหาย…), **Put-downs** (12: โง่ดักดาน, ปากไม่มีหูรูด, ขี้ไม่ให้หมากิน…) and **Film &
  Dubbing Curses** (11, from the subtitles: เหี้ยเอ๊ย, ไอ้เด็กเวร, กูจะฆ่ามึง…); 12 new words in
  Swearing: Words in Rude Sayings. Each note says how rude (mild, rude, crude). Checked first
  (Royal Institute dictionary, Wiktionary, Pantip, Thairath): dropped ขี้ไม่สุด and ขี้ไก่ (no
  figurative use found) and ตดไม่หอม (the saying is ตดก็หอม, thinly sourced); spelt ขี้ปะติ๋ว and
  หมาไม่แดก as the sources do; left out สะเหล่อ (one word, no halves to card) and those already
  cards (ช่างหัวมัน, ตายห่า, งานเข้า, หมาหัวเน่า, กินบนเรือนขี้บนหลังคา).
- **Stories for them** (2026-12-04, the user: "create some stories using the phrases we added"):
  eight, from `tools/specs/stories-expressions-2026-12-04.json` (`stories.py add`): Mafia Night
  (dubbing's lines), Uncle's Comeback (ชีวิต), Heartbreak at Karaoke (love songs), Too Hot to
  Think (ตาย, บ้า), The Long Meeting (เรื่อง), Small World (โลก, ฝัน), Auntie's Lottery Dream
  (luck, merit) and Same Old Grind (the rude sayings: the Swearing switch hides it, as it holds
  cards only those topics have; the other seven use none). Six words got cards for them (the
  user: "you can add five words, no problem"): เจ๊ง, สักที, พร้อมกัน, ราเมน, โตเกียว, ข้างบ้าน.
  Small World became Small World in Tokyo (an older story was already Small World).
- **Every new topic in at least 3 stories** (2026-12-04, the user: "each topic should have at
  least 3 stories… sound realistic - not just a jumble of expressions"; "add word cards as
  required"). 57 more stories, so all 241 phrases are in one, and each of the 18 new topics has
  3 to 7 stories the app lists under it (app.js storiesFor: two of the topic's cards).
  - `tools/story_batch.py` checks a batch before it's added: the errors `stories.py add` would
    give, each target topic's story count and the phrases no story uses, a story with more than
    5 target phrases (JUMBLE) and one the Swearing switch would hide. `apply` adds the batch's
    `new_cards` (words a story needed) and its stories. Its count with no `--topics` takes in
    every phrase topic a story touches, older ones too (ไม่ใช่, ไปกันเถอะ), so scope it.
  - Batches: `tools/specs/stories-2026-12-04-{film,rude,life,tai-ba,love-luck}.json`. Five writers
    took related topics each (3–5 phrases a story, said where a Thai would say them; a real scene
    with a turn), then three fresh reviewers went through every line against docs/thai-writing.md
    (about 170 lines changed: calques, mid-line colons read as speakers, quotes with no speaker,
    plot holes such as a hospital surprised by twins, sayings used off their meaning).
  - The rude batch's 10 stories are hidden by the Swearing switch; no other story is.
  - New words for better lines: แฝด, ซอง (a driving test's bay), เลี้ยง (bring up a child), แท้ๆ,
    ซ้ำซาก, เลี่ยน, ข้อเท้าพลิก, นักพากย์, หนังบู๊.
  - Two more for the words added to Love Songs: Falling in Love and Heartbreak (ดวงใจ, เนื้อคู่,
    ฟ้าลิขิต, หวั่นไหว; ช้ำใจ, หมดรัก, คนเดิม): Written in the Stars and Same Old Him
    (`tools/specs/stories-2026-12-04-love-words.json`), so 59 in all.
  - ทันเวลา's English became "in time, before time runs out" (its word ทัน is "in time" too, and a
    story can't hold two cards with one English); recorded in data/card-history.json.

## Views

**Each mode keeps its own place** (2026-10-08, the user's call).
- **What each keeps:** Browse its position, Recognition its stream (queue, position, words being
  relearnt, carried comebacks), and Recall its stream (`state.review`, kept when you switch away).
- **Saving and restoring:** `setOrderMode` saves the place you leave (`snapMode` →
  `state.modeSnap`) and restores the one you return to (`restoreMode`).
  - **Recognition left mid-pause** comes back on the next card, since the answer was already
    saved.
  - **Recall** comes back on its current card, from the front.
- **Starting afresh:** a place is dropped if words went into or out of Flashcards meanwhile (the
  `reviewOnlySig` check). Changing direction or topic starts every mode afresh (`discardModes`).
  Leaving Flashcards keeps all three (see "Flashcards reopens as you left it").
- **Tried first:** the same day, switching mode kept the word on screen, but the user didn't like
  it.
- **Checked in Chromium:**
  - Browse at 3/8 stayed there across every switch.
  - Recognition came back mid-stream, with a missed word returning 3 cards later.
  - Recall came back on its own card.
  - A direction change reset all three, and leaving the page kept only Browse.

**The modes are Browse | Recognition | Recall (2026-10-08).** Learn became Browse (the user's
placeholder; a better name is being discussed) and Test became Recognition.
- **Where:** the mode buttons, Home's rows, Settings → Flashcards → "Recognition", "Scheduling
  (Recognition and Recall)", and the help that mentioned Learn or Test.
- **Code values are unchanged:** `orderMode` `practice` / `test` / `review`. Settings search still
  finds "test" and "learn".
- **Phone:** the row fits from 375px up (Recognition is 81px). At 320px the modes wrap onto
  their own full-width row under the directions, which looks tidy.

**"Review" is gone from the app's wording (2026-10-08).** The user called Review "a dead
concept".
- **The mode is now Recall:**
  - Learn | Test | Recall.
  - Home's row: "**Recall** Remember each word yourself; the hard ones come back sooner".
  - Settings → Flashcards → "Recall" and "Scheduling (Test and Recall)".
  - "Recall cards" in Show Thai script.
  - The card's aria-label.
  - The manifest: "spaced recall".
- **The list of words you add is "Flashcards":**
  - "None of this topic's words are in Flashcards yet" (and "No words in Flashcards yet").
  - Settings → Reset → **Clear Flashcards** (was "Reset Review list"), with its dialog and the
    "Flashcards cleared" toast.
  - "the words in Flashcards" in the Backup, Reset progress and Reset settings text, and in the
    backup summary.
  - The topic picker's "Every word you've added to Flashcards".
  - (The Add-all button and its toasts changed earlier the same day.)
- **Desired retention** says "words come back less / more often" instead of "fewer / more
  reviews".
- **Code names are unchanged:** `orderMode: 'review'`, `state.review`, `reviewWords`,
  `#review-card`, `.today-only` and the rest. "review" stays in settings search words, so the old
  name still finds things.
- **Below:** the notes from earlier on 2026-10-08 still say "Review mode"; read it as Recall.

**Review moved into Flashcards (2026-10-08).** The user asked to get rid of the Review tab and
make it a Flashcards mode. Where older notes below say "Review" for the page, it's now
**Flashcards → Review**.
- **The page:** the tabs are **Topics | Flashcards**, and Home has two cards.
- **Home's cards** (restyled 2026-10-08 at the user's request: the bullets were cramped, and Topics
  needed balancing). Each card has a title and three lines.
  - **Flashcards' rows:** `.home-card-list` is a two-column grid (label | description), so the
    descriptions line up. Each label has an accent dot. The rows use spans, since a button can
    only hold phrasing content.
  - **No topic line:** the cards used to end with their topic ("Topic: …", or "Everything" for
    Flashcards). The user found it redundant and had it removed, `renderHome` included
    (2026-10-08). Home is now static.
  - **Topics: plain sentences**, one per line (`.home-card-text`, at the rows' size, with more
    space between them, 26px or 22px on the phone, so the card fills out beside Flashcards'):
    "Every word, sorted by topic, with audio and spelling.", "Tap 🔁 on a word to practise it in
    Flashcards." and "Hear a whole topic read out with Read all."
    - They replace "Browse words by topic" and the 🔁 note.
    - The user didn't want the Flashcards-style rows (Browse / Add / Listen) here.
  - **Flashcards:** "**Learn** Flip through the cards to memorise words", "**Test** Pick the right answer to check
    you recognise each word" and "**Review** Recall each word; the hard ones come back sooner".
  - **Earlier:** Flashcards' stat also counted what Review had waiting ("12 to review ·
    Everything"), and its description was one line: "Learn, test your recognition, then review
    to build recall".
- **Modes:** Flashcards' modes are **Learn | Test | Review** (`state.orderMode`: `practice`,
  `test`, `review`; `stage[data-order]`).
  - Review mode hides the card and the Test summary, and shows the old Review section
    (`.today-only`, `#today-section`) in their place.
  - Its card already matched the Flashcards card's size. It gained the spelling button
    (`#review-spell`, bottom left; on the front only for Thai → English). Tapping the card shows
    the answer, as Show does.
- **Direction:** Review follows Thai → English / English → Thai. `planReview(now, dir)`,
  `planPractice`, `dueTomorrow` and `nextReviewText` all take one direction.
  - The buttons read the same in every mode. A count of cards to review on each was tried for a
    day and removed at the user's request (2026-10-08).
  - **English → Thai is open for any added word.** It used to unlock once the meaning was known
    (`it.u`, still set by `gradeItem` but unused). The "Both directions" setting is gone.
- **Scope:** Review follows Flashcards' Everything / By topic (`flashScope()`;
  `reviewScopeDeckIds()`). Review's own switch (`prefs.reviewBy`) is gone. The dialog's help now
  reads "Shared with the Topics page" or "Every word you've added to Review".
- **A continuous stream, no sessions** (2026-10-08, the user's request, later the same day).
  - **What the user asked for:** no single test of "6 things" with a start and an end. The hard
    things should come back quickly and the easy ones less. New words still appear, but aren't
    marked as new: just a stream of words from the selection, in an order that helps recall.
  - **Gone:** the start panel (counts and Start), "All caught up", Practise again (and practice
    rounds that didn't touch the schedule), the end screen, the badge ("12 left · New") and
    Settings → "Maximum reviews per day". `planReview`, `planPractice`, `dueTomorrow` and the
    daily `rv` count went with them.
  - **`state.review`** is the stream: `count` (cards shown), `shownAt` and `returnAt` (item →
    count), `sinceNew`, `lastKey` and `current`. `enterReview()` starts it when you choose the
    mode, a direction or a topic. Changing mode, direction or topic starts afresh
    (`leaveReviewSession`). Grades are saved as you go.
  - **Flashcards reopens as you left it** (the user's request, 2026-10-08).
    - **What's kept:** the direction and the mode (both in prefs, so they survive a reload too),
      and each mode's place, Recall's and Recognition's streams included. A Recognition card
      answered just before leaving moves on to the next one on return.
    - **History:** earlier that day it always opened on Browse (then "Learn"), and leaving ended
      the streams. The user found that unhelpful. The old migration from the Review tab went then.
  - **`pickReviewEntry()` picks each card**, from `reviewPool()`: every added word in scope, with
    its item in the current direction, or null if not started.
    1. **Returning cards** whose turn has come, longest waiting first. **Again** sets a return 2–4
       cards later, and **Hard** 6–9 later (`REVIEW_RETURN`). **Easy** clears it, so the card
       drops out of the rotation.
    2. **Due cards** (`it.due <= now`), lowest recall probability (`fsrsR`) first. A new word
       comes in every `NEW_EVERY` (4) cards.
    3. **New words** in the order added, when nothing is due. They look like any other card.
    4. **Nothing due:** the lowest recall probability first. Elapsed time ÷ stability ranks them,
       so low-stability (hard) words come round more often than easy ones in a big pool.
    - **No repeats:** a card isn't shown again within `RECENT` (5) cards, fewer in a small pool,
      and never twice in a row. When everything is recent or waiting to return, the card shown
      longest ago comes next.
  - **The schedule:** every grade goes to FSRS (`gradeItem`, recall). Reviews ahead of time use
    FSRS's early-review maths, and the same-day tweak (repeats never lengthen a gap) stops a long
    sitting from pushing words out. Across days, due words come first.
  - **Home:** the Flashcards card shows cards due now plus words not started, in both
    directions (`reviewToDo`).
  - With none of the scope's words in Review (or all taken out mid-stream), Flashcards' empty
    message shows (`.stage.review-only-none .today` is hidden).
  - **Tested in Chromium (6 words):**
    - Again on w1 brought it back 3 cards later, twice.
    - Hard on w2 brought it back 8 and then 6 cards later.
    - Once all were Easy they rotated, never back to back.
    - With 4 overdue cards and 8 new words, the due cards came weakest first (by elapsed ÷
      stability), then the new words.
    - Leaving and returning kept the card, and removing every word showed the empty message.
- **No header:** the old session header (topic, "12 left", End review) is gone.
- **The card flips** (2026-10-08, the user's request). Review's card is now built like the
  Flashcards card: `#review-card` is a `.card` with a front and a back `.face`.
  - **Before:** the answer appeared under the large prompt.
  - **The front** has the prompt (large, fitted by `fitText`, which `fitCardText` now runs for both
    cards), the eye button, the hint, and the 🔊 and spelling buttons (Thai → English only).
  - **The back** is laid out as Flashcards' (`renderCard`): for Thai → English, the Thai at the
    English's size, then the transliteration, English and note (the spelling line went on 2026-10-09). English → Thai
    leads with the transliteration, then the large Thai.
  - **Turning it:** Show, Enter or a tap turns it to the back (`setReviewFlipped`). After that a
    tap turns it either way.
  - **The next card** is set up on the front without the turn (`instant`), so the next answer
    never shows mid-turn.
  - **Checked in Chromium:** the card is the same size and position as Learn's (366×354 at 390px,
    296×269 at 320px, 900×506 on desktop). The back's text sizes match Learn's, the 30-character
    phrase fits, and there were no JS errors.
- **Show and the grades are Test's answer-button size** (2026-10-08, the user's request).
  - **Sizes:** the grades sit three across, as `.learn-pill` in `.learn-pills`: a 12px gap and
    120px minimum height on desktop, 8px and 72px on the phone. Show is the middle button's size,
    `calc((100% - 2 gaps) / 3)` wide and centred. The card-to-buttons gap matches `.card-wrap`
    (16px, 12px on the phone).
  - **Measured in Chromium:** the same widths and x-positions as Test's buttons (117px at 390,
    93px at 320, 292px on desktop).
  - **Heights:** Test's buttons grow when an answer wraps (up to about 114px on the phone).
    Review's stay at the one-line height.
  - **Easy is outlined green** (`--good`, as it schedules as FSRS Good). It was blue (`--easy`).
- **"Again" is labelled "Very Hard"** (2026-10-08, the user's request). This covers the grade
  button and Settings → Flashcards → "Very Hard: wait (minutes)", whose help now says "a word you
  mark Very Hard".
  - Code and notes still say Again: grade 1, `waitAgainMin`, `.grade-again`.
  - The button wraps to two lines at 320px, inside its 72px.
- **Show moved into the card as a yellow ⟳** (2026-10-08, the user's idea).
  - **The button:** it's the Flashcards card's flip button (`.flip-btn`, bottom right, on both
    faces), the same size as Learn's (72px desktop, 48px phone). On the front it's filled yellow
    (`.reveal`, `--accent`) until the card has been turned, then grey as on Learn.
  - **What turns the card:** ⟳, a tap or Enter turns it to the answer, then either way. Nothing
    sits under the card until the grades appear.
  - **Gone:** the Show button, the "Say it aloud, then tap Show" hint (also removed at the user's
    request), and with it Settings → "Say it aloud" (`sayAloud`), which only chose that hint's
    wording.
  - The "Show Thai script" setting now says "before you turn them over".
- **Short direction labels on the phone:** "TH → EN" / "EN → TH" (`.dir-long` / `.dir-short`).
  Direction and Learn | Test | Review then share one row from 320 to 430px.
  - At 320px the buttons are slightly tighter (`padding: 8px 4px`); otherwise that width is 4px
    short. Measured in Chromium.
  - The 340px rule sits after the general `.seg-btn` rule, which would otherwise override it.
- **Settings:** Review's settings joined Flashcards under a "Review mode" subheading
  (`.setting-subhead`). The sections are now Display, Audio, Topics, Flashcards, App, Reset.
- **Quiet card:** the hidden Flashcards card doesn't speak in Review mode (`renderCard`).
- **Migration:** a saved `prefs.view = 'today'` (the Review tab) opens Flashcards in Review mode.
- **Tested in Chromium:**
  - A 6-word session, then Done gave "All caught up · More words are due in 3 days".
  - English → Thai then started its own 6-card session, with no spelling button on the front.
  - Enter revealed the answer, and 1 graded Again.
  - Learn showed the card again.
  - Switching scope started a 4-card session.
  - Practise again worked, and a topic with no Review words showed the empty message.
  - Test mode was unaffected, and there were no JS errors.

The app opens on a **Home** page: three cards (Wordlists, Flashcards, Review; the top tabs match. Wordlists moved first on 2026-10-07), each with a short
description. Flashcards and Wordlists show the current deck ("Topic: Time of Day"), and Review shows today's due/new counts
(`renderHome`).
Tapping "Learn Thai" (top left) returns there. No tab is selected on Home. It was added on
2026-10-05 at the user's request; before that, the app opened on Review.
The descriptions (2026-10-07) start with a verb and name what each page trains: Wordlists "Browse
words by topic", Flashcards "Flip cards to learn, then test your recognition", and Review
"Practise recalling the words you've added".
The Wordlists card also says "Words you add with the 🔁 button appear in Flashcards and Review"
(`.home-card-note`, the Review icon drawn inline; added 2026-10-07).

The tabs are **Flashcards | Wordlists | Review** (see "Today review and scheduling" below).
- **Internal ids:** Review's view id and code still say `today` (`renderToday`, `#today-section`,
  `.today-only`). Flashcards has view id `flashcards`, and Wordlists `wordlist`.
- **History:**
  - 2026-10-05: the user renamed Today to Review and moved it to the end.
  - 2026-10-06: Decks went back to being called Flashcards (tab, Home card, the Settings section
    that was "Deck mode") and Wordlist became Wordlists.
  - 2026-10-06: a set of words is now called a **topic** on Home ("Topic: Time of Day") and
    throughout Settings: "All topics" / "Current topic only", "Reset current topic" (since removed), the reset
    dialogs, and the Test card order option "List order" (was "Deck order"). The same day the rest
    of the UI followed: the picker ("Choose a topic", "Search topics…", "3 topics" counts, "No
    topics match"), Review's "across all topics" / "mixed from your topics", and the empty and
    load-error messages. No "deck" is left on screen. The code, the data (`decks.json`), element
    ids and setting values still say deck; Settings groups that mention it accept both words in
    search.
- **Phone top bar:**
  - **Spacing:** tabs 7px side padding, 5px at 380px or less; 4px gaps; no letter-spacing on the
    title. At 340px or less, the title is 14px and the tabs 12px.
  - **Spare width:** in Chromium it's ~30px at 390px, 27px at 375px and 8px at 320px. iOS's
    system font is wider. With only 9px spare after the Flashcards rename, the bar was a few px
    too wide on the user's iPhone, so every page could pan sideways.
- **No pull-down bounce:** `html, body { overscroll-behavior: none }` (iOS Safari 16+) stops the
  rubber-band pull and pull-to-refresh. The page background also has a solid `var(--bg)` under its
  gradient; without it, anything showing past the edge, such as a bounce on older iOS, was the
  browser's default white.
- **No sideways panning:** `html, body { overflow-x: clip }`, with a `hidden` fallback on html for
  iOS before 16. It's a safety net, so anything a pixel too wide is clipped instead of pannable.
  `clip` doesn't create a scroll container, so the sticky top bar still works (checked).

**Flashcards** shows one card at a time. The corner buttons (position pill, 🔊, flip) exist on
*both* faces, so they rotate with the card when it flips.

**Auto-play follows the Thai** (2026-10-06):
- **Thai → English:** moving to a card plays its Thai.
- **English → Thai:** moving to a card stays quiet, since the sound would give the answer away. The
  Thai plays when the card is flipped to it, or when a Test answer reveals it.
- **An answered Test card** opens on its Thai back, so moving to it plays the Thai.

**Moving on from a flipped card** jumps straight to the front, with no animation
(`setFlipped(false, { instant: true })` in `renderCard`, using `.card.no-anim`). Before
2026-10-06 it flipped back with the animation after the new text was in, so the next card's
answer showed for about the first 140ms of the turn. Flips you make yourself still animate.

The controls row holds:

- The **deck picker**, a modal with collapsible categories and optional collapsible groups
  inside them, search, and per-deck progress.
  - **On every open,** only the current deck's category and group are open, and the current deck
    is scrolled to the centre (`openDeckPicker`). Group headers show the deck count and combined
    progress.
  - **Accordion** (since 2026-10-05): opening a category closes the other open category, and
    opening a group closes the other groups in that category (`pickerHeader`). What you open
    lasts until the picker closes; reopening starts from the current deck again.
  - Search matches deck name, category and group, and opens everything that matches.
    Descriptions were matched too until word search came (2026-10-08). Common words like "like"
    then found nine topics, which pushed the word results off a phone screen.
  - **Word search** (2026-10-08) was added because the user kept asking "do we have X?". The
    same box ("Search topics and words…") lists matching words below the topics, in
    `wordSearch`, `wordHitsSection` and `wordHitRow`:
    - A Thai query matches the Thai, ignoring spaces. Any other query matches the English, or a
      loose transliteration: no tone marks, hyphens or doubled letters; ʉ ɔ ɛ ə become u o e e;
      ue and ae are accepted for them. So "nuea", "nua" and nʉ̂a all meet.
    - **Ranking:**
      1. Exact match.
      2. One of several meanings ("time" in "once / time").
      3. A whole English word ("about the same").
      4. An exact transliteration.
      5. A word start.
      6. Contains.
      
      Ties go to the shorter Thai. An English match beats a transliteration match of the same
      kind, so "same" isn't led by เสมอ (sà-mə̌ə), but "nam" still finds น้ำ before "name".
    - There is one row per card key. The best 40 are shown with the total.
    - **Each row has:**
      - ✓ / ⇄ to add to or remove from Flashcards;
      - 🔊 to play it;
      - the row itself, which opens the word's topic on the Topics page (`showWordInTopic`).
        It prefers the current topic if the word is in it. The word is scrolled to the centre
        and highlighted for 2.5 s (`tr.search-hit`).
    - The search is hidden, with the list, when Flashcards is on Everything.
  - `pickerModel()` builds the tree as plain data; the render functions only draw it.
- The **direction** toggle (Thai→English / English→Thai), which sets the language on the front.
- The **mode** toggle, Learn / Test. Internally these are `practice` / `test`; legacy pref values
  are migrated in `init()`. Learn has no scoring and flips freely.

**Wordlists was renamed Topics** (2026-10-07, at the user's request). The change covers:
- the tab, the Home card and the Settings section;
- every line of help or message text that named the page, e.g. "Add some on the Topics page using
  the 🔁 button", "Shared with the Topics page and Flashcards", and the confirm dialog's "Settings →
  Topics";
- the page title, now just "Learn Thai" (it was "Learn Thai — Flashcards", although the app opens
  on Home);
- the install description in `app.webmanifest`.

Code names (`data-view="wordlist"`, `wordlist-*` classes, `wordlistFirst`) are unchanged, and
"wordlists" stays in settings search keywords. Older notes below still say Wordlists.

**Wordlists** shows the topic as a table, in list order, and each row has a 🔊 button. Its
headings sorted it (and Read all followed the sorted order) until 2026-10-12, when the user asked
for that to go. The filter box
above it was removed on 2026-10-07 at the user's request. Which
column comes first, Thai or English, is the Settings → Wordlists "Show first" setting
(`settings.wordlistFirst`). It moved off the page on 2026-10-06; an English choice saved in the
old `prefs.primaryCol` carries over once. "Read all" walks the rows in their sorted order,
highlighting and scrolling to the current one. A view or deck change cancels it.

**A topic's `about`** (optional, in decks.json; added 2026-10-07) is a second paragraph under
Wordlists' heading (`#wordlist-about`), for single topics only. The topic picker doesn't show it.
- **The four consonant-class topics** have memory scenes, at the user's request: Mid (theirs),
  High, Low Paired and Low Sonorants.
- **Each scene happens at its class's height:** high up a mountain, mid on the ground, and both
  lows down by the river.
- **Each names every letter of its class once,** with the app's own keyword, e.g. "a hermit (ษ
  ฤๅษี)". The scratchpad script `decks/mnemonics.py` checked that against `spell.js` before
  writing.
- **Each bracketed pair stays on one line** (a `.nowrap` span). Otherwise a line could break at
  its space, or inside a Thai word: นกฮูก split as นก | ฮูก.

Keyboard: Space flips, `P` plays, ←/→ navigate.

**Flashcards → "Review words only"** (2026-10-07; the user wants Review to be more central).
It's the only behaviour. The history, all on the same day:
- It was a checkbox on the Flashcards page.
- Then a setting, Settings → Flashcards → Review words only (`settings.reviewOnly`, on by
  default).
- Then the user removed the setting.

- **What it does:** Flashcards goes through just the current topic's words that are in Review.
  Wordlists and Test-mode answer choices still use the whole topic: `state.cards` stays the
  topic, and `buildFlashcardQueue()` builds the usual queue, then keeps only the indices of words
  in Review.
- **No note under the card** (removed 2026-10-07). There used to be one reading "Showing only
  words in Review: 3 of 24"; the user found it redundant once this was the only behaviour.
  - The page-filling layout it needed stays, for the empty-topic message below: body is a
    column, the stage grows, and the Flashcards stage is a column.
  - `.round-summary` still needs `width: 100%` in that column: with `margin: 0 auto`, a flex item
    shrinks to its content instead of filling its 640 px maximum.
- **None of the topic in Review** (changed 2026-10-07): no card. A message takes its place,
  centred in the space under the controls (`#review-only-empty`; the stage gets
  `.review-only-none`, which hides `.card-wrap`): "None of this topic's words are in Review yet /
  Add some on the Wordlists page using the 🔁 button and they'll show up here" (the Review icon
  drawn inline, `.inline-icon`; Review's message has the same line). The box is centred, with the
  title centred and the rest left-aligned (the user's call). The text under the title is narrower,
  at 70% of the box (about 80% of the title's width, as asked). Its third line, "Or turn off Review
  words only in Settings → Flashcards…", went with the setting.
  - **Showing nothing, not the whole topic, was the user's call.** At first, the whole topic
    showed in this case.
  - **No sound plays** and the keys do nothing: the queue is empty.
  - **Class-name clash:** the stage's class must not be `review-only-empty`. That's the message's
    class, and the stage briefly picked up its panel styling and 460 px max-width.
- **Always on.** There's no automatic adding any more (removed 2026-10-07), so Review is always
  the words you add.
- **Adding and removing words** (`syncReviewOnly()`, from `setInReview`, Reset Review list,
  Reset settings, and a change of adding mode):
  - **On Flashcards:** since the card's Review button went, this only happens via Settings opened
    over it. If the set changed, the queue is rebuilt at once, around the card on screen if it's
    still in; in a Test round that card moves to the front. If it is still in, the card isn't
    redrawn (`updateStats()` only), so it doesn't flip back or replay.
  - `renderReviewOnly()` runs from `renderCard()`, so the note and the message follow every
    queue change.
  - **Elsewhere** (Wordlists, Review): coming back to Flashcards rebuilds the queue if the set
    changed (`setView` compares `reviewOnlySignature()` with the one the queue was built with).
    The first test of this showed 1 / 1 after adding 3 words from Wordlists.

**Scopes: a topic, a group or a whole category** (2026-10-07; the user wanted to study and review
a category alone, on every page).

- **A scope id** is a topic's id, `group:<category>::<group>`, `cat:<category>`, or (Review and
  Flashcards only) `all`.
  - `resolveScope(id)` gives `{ id, kind, name, label, description, decks, cards, deckOf }`.
    `cards` drops repeats (a word in two topics counts once). `deckOf` maps a card key to the first
    of the scope's decks with it, used for Wordlists' headings and Test answers' deck.
  - Results are cached (`scopeCache`): the decks never change while the app runs.
- **Wordlists and Flashcards share one scope:** `state.currentDeckId` / `prefs.currentDeckId`
  holds a scope id; the name is kept from when it was always a topic. `currentScope()` resolves it.
- **The topic button** shows the scope as "📚 Basics · all 19 topics" (📖 for a single topic).
  On Review it shows what Review covers (`renderDeckButton`).
- **Picking in the topic picker:** each category and group heading has an "All N" pill on its
  right (`pickerHead` → `.scope-all`; N is the word count). Tapping the heading's name still opens
  or closes it.
  - The user chose this over a separate "All Basics" first row, which felt untidy, and over making
    the name pick and only the ▸ expand, since those targets are small on a phone.
  - Counts in headings don't wrap (`white-space: nowrap`); a long name wraps instead.
- **Wordlists for several topics:** a heading row per topic (`tr.wl-topic`), in list order. There
  were no headings while it was sorted by a column. The header reads "Basics — All 19 topics".
- **Flashcards:** works as for a topic. Since it shows only Review words, "All of Food & Drink"
  means your Review words from it. The empty-topic message names the scope.
- **Flashcards: Everything or By topic** (`prefs.flashcardsBy`: `topic` by default, or `all`;
  2026-10-07, the user asked for Review's options on Flashcards too).
  - **The dialog:** opened from Flashcards (`state.pickerFor = 'flashcards'`), it is titled "What
    to study" and has the same switch as Review's. The help reads "Shared with the Topics page and
    Review" or "Every word you've added to Review". The Topics page's dialog has no switch.
  - **Separate switches, one topic:** Review and Flashcards each keep their own Everything / By
    topic. By topic means the one shared topic.
  - **Everything** means every word in Review, from all topics (`flashScope()` →
    `resolveScope('all')`). The topic button and the Home card say "Everything".
  - **Two card lists:** `state.listCards` is the topic's words, for the Topics page.
    `state.cards` is Flashcards' list: the same array By topic, every card on Everything
    (`loadCards`). The queue then keeps the Review words.
  - **Test's wrong answers** on Everything come from your Review words (`distractorPool()`;
    the user's call). All 6,000-odd cards made them easy to rule out. With fewer than 3 words in
    Review, they come from all cards. By topic, they still come from the topic's words.
  - **`state.flashScopeId`** is what Flashcards was built for: the topic's id or `all`.
    `selectDeck` rebuilds Flashcards (`reloadFlashcards`) only if that changes. So picking a
    topic on the Topics page leaves an Everything round where it was.
  - **Empty message:** on Everything with nothing in Review, "No words in Review yet". By topic,
    the message gains Review's "Or switch to Everything…" line (`#review-only-empty-hint`), hidden
    when Review is empty.
    - **Reworded 2026-10-10 (the user's text, then their layout):** under the title, three ways
      out, each a button on the left with what it does on the right (`.review-only-actions`, one
      grid, so the buttons share a width):
      1. **Add all words:** "Add every word from 'Time of Day' to Flashcards". It adds them at
         once, with a toast.
      2. **Choose words:** "Add words from 'Time of Day' individually with the 🔁 button" ("Add
         words in Topics individually…" on Everything). It opens the Topics page.
      3. **View all topics:** "Switch to Everything to see all your added words from all topics"
         (`setFlashcardsBy('all')`). It's hidden when nothing is in Flashcards at all.
      - **History:** first it was sentences with the buttons inside them ("Add all words from
        '…'? [Yes]", "…individually in [Topics]…", "Or switch to [Everything]…"). The user then
        asked for buttons on the left with longer names, and suggested these labels.
    - **On Everything:** there's no topic to add, so row 1 is hidden.
    - **Tested in Chromium:** Yes added Time of Day's 24 words and its first card showed; the link
      opened the topic's Topics page; Everything showed the words added elsewhere.
  - **Tested in Chromium:**
    - All 7 Review words from two topics showed on Everything.
    - Changing the Topics page's topic left the round on the same card.
    - Test mode had 3 answer choices.
    - The empty cases, the Home card and Review's dialog were all as above.
- **Review: Everything or By topic** (`prefs.reviewBy`: `all` by default, or `topic`). It's set in
  Review's topic dialog, "What to review", which has an Everything / By topic switch above the
  topic list (`renderReviewBy`, `state.pickerFor = 'review'`).
  - **By topic** is the topic, group or category Wordlists and Flashcards show; there is only one
    shared scope. Picking in Review's dialog changes it for all three pages.
  - **Everything** hides the search and the list (hidden, not disabled: a greyed-out list of 22
    categories is noise). The dialog then shrinks to fit (`#deck-picker.review-all`): a short
    sheet from the top on a phone.
  - **Taps apply at once.** Everything closes the dialog. By topic shows the list with the shared
    topic highlighted; picking closes it, and closing without picking keeps By topic.
  - **History:** the first version (same day) had Review's own separate choice, with a Settings →
    "What Review covers" option to follow Wordlists/Flashcards instead. The user then chose this
    simpler model, and the setting was removed.
  - **Migration:** an old "Due reviews from: Current topic only" (`settings.reviewScope:
    'current'`) starts on By topic (the `review-by-topic` migration). Migration steps get the
    store as a second argument so they can set prefs.
  - `planReview` and `dueTomorrow` filter to the scope's decks (`reviewScopeDeckIds()`). The Home
    card adds the scope's name after the counts, e.g. "3 due · 2 new · Food & Drink". Putting the
    scope first, on its own line, was tried and reverted at the user's request.
- **Tested in Chromium:**
  - Scopes: All of Basics gave 340 words in 19 topics, and a group worked the same way.
  - Review: a Food & Drink session held exactly its words, and Everything / By topic behaved as
    above.
  - The choices survived a reload, and the migration from `reviewScope: 'current'` worked.

**"Add all to Review" became "Add all to Flashcards"** (2026-10-08, the user's request).
- **What changed:**
  - The Topics page button and its states ("✓ All in Flashcards", "− Remove all").
  - Both dialogs ("Add all to Flashcards?", "Remove all from Flashcards?").
  - Every add and remove toast ("✓ Added 24 words to Flashcards", "Removed สวัสดี from
    Flashcards").
  - The 🔁 button's tooltip and the inline icon's label.
  - The two Settings → Topics confirmations named after the button.
- **Not changed:** other wording still calls the list "Review", e.g. "None of this topic's words
  are in Review yet", "Reset Review list" and the backup text. Code names (`reviewWords`,
  `setInReview`) are unchanged.
- **Phone layout:** the longer label wrapped in its half of the row, so the button now takes the
  room "Read all" doesn't need (`flex: 1 1 auto` against `0 0 auto`) and stays on one line. At
  320px the two buttons' text is 13px: 202px + 86px there, 258px + 100px at 390px.

**The card's back repeats the Thai** (2026-10-08, the user's request), for Learn and Test,
Thai → English only.
- **Order:** the Thai script, then the transliteration, English, note and spelling
  (`#card-back-thai`, filled in `renderCard`).
- **Style:** the same size, colour and weight as the English (class `english` plus
  `back-script`), not the front's large Thai.
- **English → Thai** already leads its back with the Thai, so the extra line is hidden there.
- **Checked in Chromium:** 20px on a 390px phone and 32px on desktop, the same as the English.
  Nothing overflowed, even on a card with a long note.

## Tones (2026-10-11), the word pop-up

**What:** a Tones row under the word pop-up's buttons (now the word dialog, below), tried there
first (the user's choice; the flashcard backs may follow). Closed, it shows "Tones" and a small curve per syllable. Tapped, it
opens to:
- a strip with each syllable's tone, drawn as a pitch curve on a faint three-line staff (the
  user's pick over Chao tone letters, which don't join into one line in phone fonts, and The Five
  Tones' arrows, which draw mid and low alike), with its transliteration and the tone's name;
- the rule for the picked syllable: class (and why: ห or อ in front, a cluster, อักษรนำ), tone
  mark, live or dead and why (only with no mark, which is when it matters), and the tone, with its
  Thai name (เสียงสามัญ…). For an exception it
  shows "Rules give" and "Said", and a note.

Picking a syllable lights its letters in the big word and says it (its school-spelling recording,
`sp`). The panel's open or closed state was remembered (`prefs.popTones`); since 2026-10-14 it's always
open, under a plain "Tones" heading, with no toggle or small curves (the user's call). Each tone has a colour
token (`--tone-mid` …) per theme.

**The word dialog (2026-10-11, experiment, branch `2026-10-11-tones-modal`):** the word pop-up had
too little room, so it became a dialog (`showWordPop` / `hideWordPop`, `#word-modal`; the
`#reader-pop` pop-up is gone). The same dialog opens for a story's word, a Topics row's Thai, and
the Thai on the back of a Flashcards or Recall card.
- **Card backs** (the user's request, same day): a tap on the back's Thai opens the dialog instead
  of saying the tapped letter's name (`tapCardThai` with `back`). The letters can be tapped inside
  the dialog. This covers the English → Thai answer and the smaller Thai on the Thai → English and
  Listen backs. On the front, tapping a letter still says its name, and a tap off the Thai still
  turns the card.
- **Transliteration and English** (the user's request, same day): on the Topics page, a row's
  transliteration or English cell opens the dialog for the row's card. That's the whole phrase for
  a phrase row, whose Thai opens its words one by one. On a card back, a tap on the
  transliteration's or English's text (`tapCardText`) opens it; a tap beside the text still turns
  the card.
- **Layout:** a card sized to its content; a long one scrolls inside. On a phone it's a full-width
  sheet from the top of the screen, its top edge flush (the user's call, 2026-10-12; it had been a
  card with a gap above). Elsewhere it's held near the top, not centred. Centred, picking another syllable changed its height and moved
  the syllable buttons out from under the pointer (the user's report, in Firefox).
  The transliteration and meaning are in its head, with ✕.
- **Body:** the word, large (tap a letter to hear it), the Topics rows' three buttons, and Tones.
- **Tones:** expands in place, and whether it's open is remembered. Open, it shows:
  - the syllable strip;
  - the picked syllable's rule, one fact per row:
    - Class, and why (ห or อ in front, อักษรนำ, ฑ said d);
    - Mark;
    - Vowel: long or short, its name, whether it's unwritten, and whether it's written one length
      but said the other;
    - Final: its sound and letter, or the vowel it's part of (ำ ใ ไ เ-า), and whether it stops
      the sound or can be held;
    - Syllable: live คำเป็น or dead คำตาย;
    - Tone; for an exception, "Rules give" and "Said".
  - An unwritten vowel says why under the Vowel row (`HIDDEN_WHY`, from tones.js `hiddenVowel`),
    added 2026-10-12 after the user asked about กก:
    - short o between two consonants (สระโอะลดรูป: คน, กก);
    - short a before the next syllable (สบาย);
    - ɔɔ in Pali and Sanskrit words (บริษัท);
    - ɔɔ before a final ร said -n (อักษร, ละคร).

    The Vowels Before a Final card คน now names สระโอะลดรูป and gives more examples.
  - Under a tone mark, which decides on its own, the Syllable row says so. Dimming Vowel, Final
    and Syllable for it read as a glitch to the user, so it went.
  - The whole tone table: class against live, dead short, dead long and the four marks. Each cell
    is a tone curve, the rule's cell is picked out, and a key follows.
- **Closing:** the backdrop, ✕ or Escape.
- **Removed:** the old pop-up's placing code (`placeWordPop`), its following a redrawn Topics row
  (`reanchorWordPop`, `data-pop`), and its close-on-outside-tap and close-on-resize handlers.
- `tones.js` gives each syllable's vowel and final as separate facts, and its table column;
  `tableTone()` fills the table.

**Audit check:** `tools/audit_decks.py` runs `tools/tones_check.mjs` (tones.js over every topic
card). It reports any syllable whose transliterated tone isn't the rules' as an error, unless the
syllable is listed in `tools/tone_exceptions.txt`. There are 141 listed, as said form and
transliteration (เตอร์ tə̂ə): loanwords, letter names, เขา, ก็ and a few exclamations and dialect
words. The check found four more typos when it was added: คราด khrâat, เป่ายิ้งฉุบ yíng,
ซาเล้ง saa-léeng and ก็ต่อเมื่อ gɔ̂.

**How:** `tones.js` `toneBreakdown(thai, translit)`, on `spell.js`'s new `syllableReading()` (the
school method's syllable match, with `at` and the said form) and `consonantClass()`.
- The tone said, and the vowel's length, come from the transliteration's marks. The rules give
  their own tone, and the two are compared.
- Where they differ, it tries อักษรนำ next: a lone low sonorant after a high or mid consonant
  with a short open syllable or ำ (ตำรวจ, ประโยค, สนุก). That rule is applied only when the
  transliteration agrees, since ขโมย and สมาชิก don't follow it. It also tries ฑ said d as mid
  class (บัณฑิต).
- What's left is an exception. Of 18,287 syllables, 264 (1.4%) are exceptions, nearly all
  loanwords, plus ก็ and เขา kháo.

**Live & Dead Syllables** (`script-live-dead`, Thai Script → Tones & Reading, between Tone Marks
& Symbols and Tone Rules), added after the user asked what "live" meant:
- 19 cards: คำเป็น and คำตาย; each way to be live (a long vowel; -m, -n, -ng; -i, -o; ไ ใ เ-า ำ)
  and to be dead (a short vowel; -k, -t, -p);
- the trap: ปาก is long but dead;
- one pair per class: ดุ/ดี, ขับ/ขา, มาก/มา.

The Five Tones and Tone Rules descriptions now point to it.

**Data fixes on the way:** 33 cards' transliterations had wrong tone marks, found by comparing them
with the rules:
- sa-baai → sà-baai, a-rɔ̀i → à-rɔ̀i, a-rai → à-rai, khuk → khúk, muk → múk, phǒn-la-máai →
  phǒn-lá-máai, naa-li-gaa → naa-lí-gaa;
- phûu-lîi-phai → phûu-líi-phai, ôong → òong, hân → hàn, met-taa → mêet-taa;
- -paa-raa-khaa → -pà-raa-khaa (eclipses), phǒk-phǎn → phòk-phǎn, sàn-phaa-gɔɔn → sǎn-phaa-gɔɔn;
- sák phák → sàk phák, hàk-hee → hàk-hěe, phǎn-phuan → phǎn-phǔan, gaa-lá-thêe-sà →
  gaa-lá-thee-sà, wí-sǎa-khá- → wí-sǎa-khà-.

## Core Words (2026-10-11), category `Core Words`

**Why:** measured against three Thai corpora in `research/freq/`, the decks had a card for only
56–59% of the commonest 3,000 words, and covered 88.7% of running spoken text, 83.6% of textbook
text and 80.5% of written text. Much of the vocabulary was topic-specific; frequent "glue" words
were missing (หาก, ดังกล่าว, สังคม, พัฒนา, ยอมรับ, ช่วยเหลือ). The corpora are spoken subtitles
(OpenSubtitles), written (TNC) and textbooks (TTC). The user chose option 1: about 700 words, aiming
for about 90%.

- **Choosing the words** (scratchpad `core/candidates.py`):
  - Missing words were ranked by their geometric-mean frequency across the three corpora. That
    favours words common in every kind of Thai and pushes down subtitle-only name fragments.
  - The top 850 were cleaned by hand. Out went foreign-name syllables split by the segmenter (ซี,
    รา, รี่, ลิ…), variant spellings (ปรกติ, เป้น), colours and days already carded in another form,
    and the 34 words just added for the story agents.
  - That left **756 words** in four shares (`core/shares.py`):
    1. linking words, grammar, time and quantity (206)
    2. society, government, history, religion, places and public life (180)
    3. verbs (197)
    4. feelings, people, describing words and things (173)
- **Cards and stories:** four agents, one per share (brief `core/brief_core.md`).
  - Each made themed topics of 8–25 cards (`decks/cards_core_N.py`) and stories using every new
    card (`decks/stories_core_N.py`).
  - `core/check_core.py` validates a draft. It uses `build_reading.py --extra-topics` with
    `--extra`, so drafts are tested without touching decks.json.
  - I read every card and story before `core/integrate_core.py` merged the share. The merge adds
    the topics after Spoken Thai, groups in share order, registers the stories, rebuilds and runs
    the checks. Each share was committed and pushed with its audio.
- **Result:**
  - **43 topics**, in groups Linking & Grammar, Society & Public Life, Actions, People &
    Description. Names start "Core Linking:", "Core Society:", "Core Verbs:", "Core Words:".
  - **756 cards** and **153 stories**, every new card in a story.
  - **Running-text coverage:** spoken 91.8%, textbook 90.8%, written 88.9%.
  - **Commonest 3,000 words with a card:** 73% spoken, 78% textbook, 81% written.
  - **Totals:** 490 topics, 1,299 stories, 8,023 Thai entries.
  - Cards outside Thai Script that appear in a story: 99.7%.
- **On the way:**
  - The audit allows stories up to 90 cards (`STORY_MAX`). Some Core Words stories, eight full
    sentences each, reach about 80.
  - เดือด became "to boil, come to the boil (of a liquid)" so it doesn't share "to boil" with ต้ม in
    a story.
- **Words the agents still found missing** (plainer wording was used instead):
  - เวทมนตร์, มิตรภาพ, ลุกลาม;
  - แต่ as "only", คำ as "mouthful", ตน and องค์ as classifiers;
  - pipe, pump, placenta;
  - โปรด as "favourite", ขน as "to carry".
- **Next step for 95%:** about 2,000 more words, mostly formal and written.

## Leading ห & อ topic (2026-10-13)

The user asked why ห in front of ม makes หมา high class; the answer (ห นำ, อ นำ ย, and a letter
lending its class across syllables, all อักษรนำ) became a topic in Thai Script → Tones & Reading,
after Tone Rules: `script-leading`, 25 cards.
- The two rules as cards (ห นำ, อ นำ ย, with `say` หอ นำ / ออ นำ ยอ so the letters are read by
  name) and the four-word mnemonic อย่าอยู่อย่างอยาก.
- Seven pairs, a low sonorant alone and led by ห: มา/หมา, นา/หนา, มี/หมี, ลาย/หลาย, เงา/เหงา,
  วาน/หวาน, and ไม้/ไหม้ (a marked one: high, then falling). The four อ words, with notes comparing
  ย่า, ย่าง, ยาก. Four two-syllable words where the first letter lends its class: ขนม, สนุก, อร่อย,
  ขยัน.
- All 22 words already had cards in other topics, so they use the same English and
  transliteration (no new Words page entries); only the notes are this topic's.
- A tile board (its `board`): the seven pairs, the four อ words, the four two-syllable words. The
  word dialog's Tones panel already explains each case ("ห in front makes ม high class").
- อย่าอยู่อย่างอยาก moved here from Clusters & Odd Spellings (one card, not two).

**Poetry** (2026-10-14, the user's pick of all four suggestions: rhyme, the forms, poems to read,
poetic synonyms).
- **Rhyme & Alliteration** (Thai Script → Words & Spelling, 25): six rhyming sets as a board, the
  tones mixed (ดาว ข้าว ขาว), two pairs that don't rhyme (กัน/การ on length, เรียน/เรือน on the
  vowel), and three alliterating words. The words are existing cards with this topic's notes.
- **Culture & Values → Language & Literature**, after Literature: Classics & Stories:
  - **Poetry: How Verse Works** (20): the กลอนแปด line names (วรรคสดับ…ส่ง), the rhyme chain and
    preferred end tones in the `about`, สัมผัสนอก/ใน, กาพย์ยานี, โคลงสี่สุภาพ, คำเอก/โท, ครุ/ลหุ,
    ทำนองเสนาะ, ฉันทลักษณ์, กลอนเปล่า, นิราศ.
  - **Poetic Words: Nature** (25) and **People & Things** (23): คำไวพจน์, several words for one
    thing, so each gloss says how it differs (the audit forbids the same English twice in a topic:
    "moon (lit. "hare-bearer")"). จันทร์ "the moon (literary)" is here, and the old story Grandma's
    Lullaby now uses it (it had only the Thai Script spelling example).
  - **Poetry: Words in the Poems** (21): the poems' words no other topic had (every story word
    has a topic card).
- **Four poems on the Reading page**, a line per วรรค, named "Poem: …":
  - **First Rain** (Easy) and **The Morning Market** (Medium): กลอนแปด written for the app, one
    and two stanzas, keeping the rhyme chain and the preferred end tones. Their descriptions point
    out the rhymes.
  - **O Moon, Dear Moon** (Easy): the traditional lullaby จันทร์เจ้าเอ๋ย, its widely sung opening.
    Folk versions vary, and no authoritative text could be fetched (search 2026-10-14), so the
    description says it's one common version.
  - **Two Verses by Sunthorn Phu** (Harder): the ถึงบางพูด stanza from นิราศภูเขาทอง as Thai
    Wikisource has it (from ประชุมนิราศ, 1938: "เป็นศรีศักดิ์"; ThaiPBS quotes "มีศรีศักดิ์"), and
    the couplet รู้สิ่งไรไม่สู้รู้วิชา… from พระอภัยมณี, spelt ไร as ThaiPBS and others have it (old
    Thai for ใด; its stanza wasn't found to check against).
  - The voice reads verse flatly, not in ทำนองเสนาะ.

**What schoolkids learn that the app didn't have: five topics** (2026-10-13). The user asked what
Thai schools teach about script and language that the app lacked; of the gaps found, they picked
these five. Each is in Thai Script, with an `about`:
- **Vowel Symbol Names** (Vowels, 17 cards): the 21 รูปสระ less ฤ ฤๅ ฦ ฦๅ (already in Diphthongs &
  Special Vowels). Cards are the marks on ◌ (◌ะ, เ◌; ◌ั and ◌็ copied from Tone Marks & Symbols),
  `translit` the name, `english` the job, `say` the name. ฝนทอง and ฟันหนู have no character of
  their own, so they are shown as ◌ี and ◌ื. A `letters` board by position: before, after, above
  (two rows of three: six overflowed a phone), below, and อ ย ว.
- **Words & Spelling**, a new group after Tones & Reading:
  - **Reading Compounds** (17): สมาส with the linking sound (รัฐบาล, ภูมิศาสตร์ against ภูมิใจ,
    ผลไม้ and พลเมือง linked anyway), and สนธิ, merged vowels (ธนาคาร, สุโขทัย, นโยบาย).
  - **Homophones & Homographs** (20): six same-sound sets (ค่า ฆ่า ข้า, บาท บาตร, ศาล สาร สาน,
    พัน พันธุ์ ภัณฑ์, จันทร์ จันทน์, โจทย์ โจทก์) as a board; สระ, ตากลม and พยาธิ read two ways;
    ขัน and ตา, one word with several meanings. The audit forbids the same Thai twice in a topic and
    two readings in one `translit`, so each homograph is one card: the main reading as `translit`,
    both in `english` ("pond (sà); also vowel (sà-rà)"), and both in `say` (สะ สะหระ) so the
    audio has the two. สระ is in `SAME_THAI_TRANSLIT_OK`.
  - **Native or Borrowed** (20): a rule deck (`english` names the sign, the meaning starts the
    note): native, Pali and Sanskrit, Khmer, Chinese and English words, by the signs schools teach.
  - **Commonly Misspelt Words** (20): the right spelling, its meaning, and the usual mistake in
    the note. The wrong forms in the notes are tap-to-hear like any Thai there; left as they are.
- อ ย ว are in `SAME_THAI_TRANSLIT_OK`: the letters' names against tua ɔɔ, tua yɔɔ, tua wɔɔ.
- **Bare marks in text:** a combining mark after a space (", add ำ") draws on the space, so 38 in
  notes and `about`s, in these topics and older ones, got a ◌ base (◌ำ, ◌่). The older "–" base
  (เ–็) was already fine and is left.

**Clusters & Odd Spellings, 11 more cards** (2026-10-13, after the user asked for more rules like
ห นำ; now 24), with an `about` for them:
- ฑ read as d (บัณฑิต) or, usually, th (มณฑล).
- ฤ's three readings: rʉ alone or after ค น พ ม ห (ฤดู), ri after ก ต ท ป ศ ส (อังกฤษ), rəə in
  ฤกษ์.
- A final ติ / ตุ not read (ญาติ, เหตุ), and the ติ back in a compound (อุบัติเหตุ).
- Spoken against written tone: ฉัน chán, ไหม mái, เขา kháo, with `say` ชั้น / มั้ย / เค้า so the
  audio has the spoken tone. Everywhere else ฉัน and ไหม keep the spelt chǎn, mǎi (เขา was already
  kháo), so both are in `SAME_THAI_TRANSLIT_OK` (tools/audit_decks.py) and `tone_exceptions.txt`.
- As a rule deck, `english` names the rule in romanisation (no Thai in `english`: tho montho,
  the letter rʉ), and the meaning starts the note.

## Touch targets, pressed state, reduced motion, focus (2026-10-13)

The user asked what other display and button guidelines the app should follow. A check of every
tappable thing on a 390px phone, and of the styles, found four, all fixed:
- **Tap targets at least 44px tall on a phone** (Apple's guideline; WCAG 2.5.5, with 24px the
  WCAG 2.2 floor). They were: the segmented rows 29px, the reader's toggles 27px, the picker's
  "All of" buttons 25px, Spelling's ⓘ 21px, ghost buttons 31–36px, number boxes 32px, ✕ 38px,
  setting headings 40px. mobile.css sets `min-height: 44px` on them; desktop keeps its sizes.
  Left as they are: words in text and story lines (WCAG exempts targets inside a sentence), the
  table's translit and English lines (with the Thai, one 76px target), the switches (their 52px
  row is the target) and the A badge (a 50px `::before`). Cards still fits a phone screen; its
  card is ~30px shorter.
- **The text in them sized to match** (the user's next ask): 15px at least on a phone (the segmented
  rows, the reader's toggles and the picker's "All of" buttons were 13px, its headings 14px), the
  everyday buttons 16px (Add all, Read all, Read, ‹ All letters, the topic button, the settings
  buttons; from 15px). Icons are em-sized and grew with it. Nothing is cut off at 320 or 390px
  (at 320 the reader's toggles take two lines beside Read, as they already did at 13px).
- **A pressed state:** phones have no hover, so a tap showed nothing until its action happened.
  `button:active` (and role=button, summary, setting rows) gets an inset tint (`--press`: white
  10% on the dark themes, black 8% on Light), which moves nothing. iOS shows `:active` only with
  a touchstart listener, so app.js adds an empty one.
- **Reduce Motion** (`prefers-reduced-motion`): only the sound waves honoured it. Now every
  animation and transition is instant (the card flip, the pulsing Next, the accordion, toasts),
  and the JS scrolls jump instead of gliding (`SCROLL_BEHAVIOR`).
- **Keyboard focus:** the flashcard (focusable; Space flips it) hid its focus ring; it now shows
  an accent outline with `:focus-visible`.
- Not done (low priority): about 20 controls explain themselves only in hover tooltips (`title`),
  which phones never show; the important ones say the same on screen.

## From memory: how strict, a setting (2026-10-15)

The user sent a screenshot: a loose ธ passed. Replayed in the app (its yellow line taken from the
screenshot, cut to its centre line, drawn on the pad as ธ): the model was **14% sure** of ธ, its
first pick by a little (อ 10%), and the rule then, first pick or 10%, passed it.
- **Settings → Writing → Check** (settings.writeCheck, WRITE_CHECK): **Lenient** is that rule;
  **Normal** (the default now) the first pick and 60% sure (a part: first among its place's shapes,
  80% of their share, and 10% of the whole belief); **Strict** 85% (a part 90% and 20%), and the
  drawing's shape on the letter's too (writeScore's f1 ≥ 0.6). The help line under it says which.
  Calibrated on Burapha-TH's test writers: right consonants pass 98.8% / 95.6% / ~89% (the model is
  97.9% sure of a right one in the median, over 83% for nine in ten); right parts 98.5% / 97.2% / 95.0%.
- **The feedback says how sure:** "✓ That's ธ! · 97% sure", "Not quite: here's ธ. · 14% sure" (when
  it was the first pick but not sure enough); for a vowel or mark, its least sure part.
- Checked: the screenshot's ธ passes Lenient and fails Normal and Strict; the font letters (88) pass
  Normal and Strict, the wrong ones (10) fail; tone marks 4/4 and vowels 30/30 at Normal, look-alikes
  caught as before. The fonts' letters warped hard still read 100% first: the model sees through a
  shaky line, so it's a loose letter's low confidence, not its wobble, that fails it.

## What lines up: tools/check_layout.py (2026-10-16)

The user asked for a list of everything they'd asked to line up, match or stay put, and for it all
to be checked after each new request. `python3 -u tools/check_layout.py` (the server on :8765) checks
each at 390 × 664, 763, 844 and 430 × 932 (or the sizes given; `--text-size 2` for the largest text),
with real taps through CDP, and exits 1 on a failure; screenshots go to
~/snap/chromium/common/learnthai-shots-out/layout. It measures relationships (as tall as, level
with, where the other is), not pixels, so it holds at any phone size. What it keeps, with when the
user asked:
- **The top row:** the page switch across it, the topic or set picker the row under it, as wide
  (12-16; till then beside it, as tall, tops level: 10-14); the Dictionary's the same, Thai | English
  across, the search under it (12-16); the Dictionary's Thai | English where the Alphabet's Letters |
  Cards | Write is (10-14); Settings' search as tall as the Dictionary's and as far in (10-14; at its
  top too till 12-16); the row pinned as Topics, a Dictionary letter
  and Settings scroll, its line only once scrolled (10-14); the word dialog between the top row and
  the tab bar (10-14).
- **Alphabet → Letters:** the hint / letter row pinned (10-15); one height for the hint and a
  letter's line, the grid not moving (10-15); one height on Consonants, Vowels and Tones (10-15); the
  hint 16 px in from each end (10-15); every vowel tile one width (10-15).
- **Write's row:** as the Letters row, part for part (10-15); Trace → From memory moves nothing
  (10-14, 10-15); the speaker at the right end, Details before it (10-16), as on Letters (10-16).
- **Write and Cards:** Trace | From memory level with Browse | Recognition | Recall (10-15); the pad
  where the card is (10-15); ‹ › where Cards' are (10-14), 18 px above and below, clear of the tab bar
  (10-15).
- **Cards:** the card one shape in Browse, Recognition and Recall, the answers and grades where ‹ ›
  are, the card's size held question to question with answers at 12 px or more, Recall's card the
  same arriving from elsewhere (10-16); Type's card and box the same (10-19), and with a phone's
  keyboard up the card and box above it, the box keeping the focus, the page held at its top
  (10-19); a letter or
  short word filling the card's front, long text inside it (10-16); an Alphabet card's back whole,
  the letter twice the words (10-16); Browse's 🔀 in the middle of ‹ ›, level with them (10-21).
- **Tile boards:** the Thai Script topics' rows centred, tiles one width (10-13).
- **A wider screen** (1280 × 800, `web_checks`): each section's switch in one place on all its pages,
  in a row of its own above the topic button, the three centred alike at one height; the topic
  button in one place on every page, scrolling or not; each page's name beside its icon at 16 px;
  the switches 16 px under the top bar (10-18); Cards' 🔀 centred under the card, Browse fitting
  without a scroll (10-21); a Stories topic's Add all to list, Select into list and Read all where
  Words' are, as wide, level with the topic button (11-28).
- **A field's keyboard up:** the tab bar hidden, and back when it goes (the Dictionary's search,
  10-19).
- **The new-version bar:** one line, Reload 44 tall, the page's width, 12 over the tab bar (10-19).
- **The phone's bar:** Words, Phrases, Stories, Vocabulary, More; More's list Home, Alphabet,
  Dictionary, Time and Settings, Settings last (10-22; More had Time and Settings from 10-21, Home on
  the bar; Vocabulary from 11-14; Phrases and Stories tabs, Dictionary and Time in More, 11-22;
  Alphabet into More and Vocabulary onto the bar, 11-27).
- And no script errors, no sideways scroll.
A new request of the kind gets a check here.

## Your lists: what List, Cards and Reading show (2026-10-20, a spike: branch `2026-10-20-spike-custom-topics`)

**Status: an experiment** ("if it is good we will keep it, if it is shit we'll drop it"). The user
found the old split "a bit weird": Cards held only the words added with 🔁, while Reading showed the
topic's stories. Their idea: Cards and Reading show what the picker chose, which is a topic,
Everything, or a list of your own, kept up on the List page. The details below were proposed and
the user said yes to all of them.
- **The picker's tabs:** **Topics | My lists | Everything** (`renderPickerTabs`; data-picker-tab).
  They replace Cards' Everything / By topic. Everything shows only from Cards and Reading. It picks
  at once and closes the dialog, as before. Topics and My lists only switch the pane; a choice is
  made by tapping a row. My lists has a row per list (with its progress, as a topic's) and
  **＋ New list**, which asks for a name in the confirm dialog's new text box (`askListName`;
  `confirmDialog({ input })`). The new list is picked and, since 2026-10-22, its List page shown,
  whichever page the picker was opened on (the user's call: from Cards it stayed on Cards, an empty
  list's; the List page has Add words). Cancel leaves you where you were. Checked (scratch
  `newlist.py`) from Cards, Read and List at 390 × 844 and 1280 × 800: each on List, the new list
  picked; Cancel on Cards; no script errors.
- **One choice for the three pages:** `state.currentDeckId` can now be `list:<id>` (resolveScope's
  `kind: 'list'`, with no decks; deckOf is each word's first topic). Everything (prefs.flashcardsBy
  `'all'`, the old name kept) applies to Cards and Reading (`studyScope()`). The List page keeps
  showing the topic or list underneath, as it did when Everything was Cards' alone.
- **Cards shows every word in its scope** (`buildFlashcardQueue`, `reviewPool`). It used to show only
  the words you'd added. Recall's new words come in the scope's order; a list's order is the order
  you added. Everything is the topics' 8,743 words (stories left out, since they reuse those words).
  Recognition's wrong answers there come from the card's own topic (`distractorPool(card)`), as all
  8,743 would be easy to rule out. A list with no words shows "'…' has no words yet" with **Add
  words** where the card would be. The old three-way message went.
- **Reading:** a list's stories are matched as a topic's are (two or more of its words, `storiesFor`).
  **Everything lists every story** (`renderAllStories`). That reverses the 2026-10-08 call that there
  would be too many; the user agreed to it here. They're shown by level (Little Stories 23, Easy 811,
  Medium 439, Harder 64), each under a heading styled as the picker's categories, one level open at a
  time. Only the open level is drawn.
- **Reading in pages, with a search** (the user's call the same day: a list's stories ran to hundreds,
  216 for all of Food & Drink). Any Reading list shows 10 stories, then **Show 10 more · N left**
  (`pagedStories`, `READING_PAGE`); the open story always shows. **Search stories** (`#reading-search`)
  sits left of Read all, in the row that was empty on a phone, at Read all's height. A Thai query
  matches the stories' Thai (word breaks ignored); anything else matches the title, description and
  English (`storyMatches`). A search's matches come 10 at a time too. Showing every match was
  tried first, because paging them "seems weird", but the user found it looked worse. On Everything,
  a search covers every level at once, with no headings.
- **A list matches fewer stories** (the user's pick from three fixes, with the paged search): a story
  shows if at least a quarter of its words (`READING_LIST_SHARE`, the common ones aside) are in the
  list, those mostly in it first. All of Food & Drink: 45 of the 216 that two words found;
  People & Relationships: 42 of 168. When that leaves fewer than a page, the list keeps the two-word
  rule, in the same order, or a short list finds almost nothing (Greetings: 2 of 13). Topics,
  groups and categories are as they were. A new topic, list or
  level starts again at the first page with the search cleared (`readingFor`).
- **Read all reads the whole list** (the user's request, the same day; it read only the stories
  drawn, so nothing on Everything with every level closed). It takes the list from `readAllStories`,
  pages included, and a story it reaches that isn't drawn redraws the list: past a page, the next 10
  show, as Show more does; on Everything, its level opens, at the first page. On Everything, with a
  level open it reads that level; with all closed, every level in turn (1,337 stories). Checked in
  headless Chromium with the audio stubbed: Little Stories into Easy, a page added every 10, on
  Everything and on all of Food & Drink; Pause and carry on (`readall_probe.py`, `readall_probe2.py`).
- **Change, on the add toast** (the user's request, the same day: a word added to the wrong list).
  "✓ Added กิน to 'My words'" (🔁 anywhere, or Add all's "Added 22 words") has a **Change** button
  and stays 5 s (`TOAST_ACTION_MS`), longer while a finger, the mouse or focus is on it
  (`holdToast`). Only the button takes taps: a tap on the message reaches the row under it. The
  message wraps to two lines rather than cut off a long list name. Change opens **"Put กิน in"**
  (`openMoveWords`, `#move-modal`, the confirm dialog's small card): **Add new words there too**, then
  your lists with their word counts, the one it's in ✓, then ＋ New list. A tap on a list moves the
  words and closes it, saying "✓ Moved … to '…'", with Change again. With the box ticked, that list
  becomes the target as well (and the adding bar's, while adding from a topic). ＋ New list asks a
  name, then moves the words there; it's the target only if ticked (`createList`'s `target`). Of the
  three designs offered, the user was torn between a choose-then-Done dialog and a tap-to-move one
  with a second toast offering "Always add here"; this is the second, with that offer as the tick box
  instead, since a second toast is easily missed.
  - The word dialog's and word search's 🔁 (`reviewButton`) read the target list each time they're
    painted, and `listsChanged` repaints them (`b.paint`), so they're right after a move. They kept
    their own added flag before.
  - Checked in headless Chromium at 390 × 664 (text size 1 and 2) and 1280 × 800 (`move_probe.py`,
    `move_probe2.py`): the 5 s, a move with and without the tick, from the word dialog, ＋ New list,
    Escape, Add all's 22 words, a long name wrapping, taps passing under the message.
  - **Move, on the remove toast** (the user's request, 2026-11-01). "Removed กิน from 'My words'"
    (🔁's ✓ anywhere, or Add all's Remove all: "Removed 25 words") has a **Move** button, opening the
    same "Put … in" with no list ticked, since the words are in none of them now (`toastRemoved`;
    `openMoveWords` with `fromId` null, so `moveWordsTo` only adds). A tap puts them in that list,
    the one they came out of included, saying "✓ Moved … to '…'" with Change. No Move while adding
    words, as there's no Change there. Checked in headless Chromium at 390 × 664 (text size 1 and 2)
    and 1280 × 800 (`remove_move_probe.py`): a word and Remove all's 25 moved to another list, a word
    put back in its own, Escape changing nothing, no Move while adding.
- **The List page in pages, with a search** (the user's call, the same day: a list can grow without
  end). As Reading's stories, but 25 rows at a time (`WORD_PAGE`; 10 is too few for words), with
  **Show 25 more · N left** under the table (`#wordlist-more`, `pagedWords`). **Search these words**
  (`#wordlist-search`) sits over the table once there's more than a page. It keeps list order: a
  Thai query matches the Thai (spaces ignored), anything else the English, or the transliteration
  loosely (`wordMatches`, `looseTranslit`). Lists, groups and categories page; a topic shows whole
  (they're 25 at most, but the 44 consonants are one). A new scope starts at the first page with the
  search cleared (`wordsFor`). Read all reads every match, showing the next page as it gets there.
  Add all still adds all the scope's words, not just a search's. Checked in headless Chromium at
  390 × 664 and 1280 × 800 (`words_probe.py`, `words_probe2.py`): all of Food & Drink (273 words),
  Show more, "rice", ข้าว, "khao", no match, Read all past three pages, My words, a topic and the
  consonants whole. The layout check wasn't run (the user's call).
- **Add words' bar pinned** (the user's call, the same day, for the phone: it scrolled away, under
  Add all and Read all). "Adding words to … Done" (`#adding-bar`, now `.adding-pin` round the bar)
  moved out of the List page into the top bar, after the pinned topic row and before Add all and
  Read all. On a phone it's pinned under that row (`top: var(--pinned-h)`), taking the gutters, the
  page's colour with a hairline once scrolled, as the Alphabet's letter line is; `scroll-padding-top`
  grows to 162 while it shows, so Read all's rows stop under it. On desktop it's a full-width row at
  the head of the bar (`order: -1`), over the topic button, and scrolls away. Checked at 390 × 664,
  390 × 844 (text size 2) and 1280 × 800 (`adding_probe.py`): under the row at rest and scrolled
  1200, a row scrolled to stopping at 162, gone on Cards and Reading and after Done.
- **Everything dropped** (the user's call, the same day: not useful). The picker's Everything tab is
  gone, so it's the same dialog from List, Cards and Reading: "Choose a topic or list", Topics | My
  lists (`pickerFor` is 'add' or 'study'; 'flashcards' and "What to study" went). Cards and Reading
  show the List page's topic or list (`flashScope` is `currentScope`; `flashcardsByAll`, `studyScope`
  and `setFlashcardsBy` went, and a saved `prefs.flashcardsBy` is ignored). Reading's levels went with
  it (`renderAllStories`, `storyLevels`, `state.readingLevel`), as did Recognition's own-topic wrong
  answers on Everything and the picker's short sheet for it (`.review-all`). `resolveScope('all')`
  stays: a list of fewer than 3 words takes its wrong answers from every topic. The bullets above
  that describe Everything are history. Checked in headless Chromium at 390 × 664 (`noall_probe.py`):
  the picker from each page, a list picked from Reading reaching Cards, Recognition on a 2-word
  list.
- **A word taken out of the list shown is faded** (the user's call, the same day). On a list's List
  page, a row whose word is no longer in that list (✓ tapped, or moved away by Change) has its text
  at 40% opacity (`tr.row-removed`), fading into whichever theme's panel, its buttons as they are: it
  still opens the word dialog, and 🔁 puts it back, unfading it. It's gone the next time the page
  opens (`freshListCards`). Checked in headless Chromium at 390 × 664 in Dark and Light
  (`faded_probe.py`). Putting one back there (its row's 🔁, or its dialog's over the page) says "✓ Re-added …",
  without Change (the user's call, the same day: it's going back where it was; `toggleInTarget`).
  Adding from anywhere else keeps "Added" and Change (`readd_probe.py`).
- **My lists has a search** (the user's request, the same day), the same box and hairline as Topics'
  ("Search your lists and their words…"): a list shows if its name has the text, or one of its
  words matches it as the List page's search does (`wordMatches`: Thai, English, transliteration).
  ＋ New list stays under them; none found says so. Changing tab clears the search (a topic's and a
  list's are different searches); Enter picks the first. Checked in headless Chromium at 390 × 664
  (`listsearch_probe.py`): "food", "rice" and ข้าว finding Food words, no match, the tabs, Enter.
- **"Wordlist", not "list"** (the user's calls, the same day): the picker's title is "Choose a topic
  or wordlist", its second tab "My Wordlists", its search "Search your wordlists"; ＋ New wordlist
  (and its dialog's Make wordlist), Rename wordlist, Delete wordlist, the empty texts, the Home card,
  Settings' help and confirms, and a backup's summary ("2 wordlists, …") say it too. "List" as the
  page's name (List | Cards | Reading, Settings → List) stays. Then, seeing it, the user found "My Wordlists"
  awful: the tab is **My Words**, its search "Search your words", and the button ＋ New list again
  (its dialog New list, Make list). Everything else went back to "list" too (the user's call, on a table of
  them): "Choose a topic or list", Rename list, Delete list, the empty texts, Home, Settings and the
  backup's summary. So only the tab and its search say "words".
- **No known count on a list's row** (the user's call, the same day: "what is it for?"). The picker's
  rows show how many words are known (the meaning held 10 days or more, `deckProgress`) as
  "known/total", with a bar on desktop. A list's row leaves both out (`pickerDeckRow`'s `progress`),
  since its "N words" says the total, and takes the whole width (`.deck-row.list-row`). Topics keep
  theirs. Checked at 390 × 664 and 1280 × 800.
- **The tabs' taglines went** (the user's call, the same day): "The app's words, by subject" and
  "Words you've chosen, from any topic" under Topics | My Words. The line under the tabs shows only
  when adding words ("Pick a topic, then add its words to '…'"; `renderPickerTabs`). Topics' search
  says just "Search topics" (it was "Search topics and words…"; it still finds words too).
- **No "N words" under a list's name on the List page** (the user's call, the same day); the picker's
  row keeps it. Rename and Delete list sit 12 under the name, as the table sits 12 under them (they
  were pulled up 4 to tuck under the count).
- **No Change while adding words** (the user's call, the same day: "I am conceptually inside the
  list"). With Add words' bar over a topic, its 🔁, its word dialog's and its Add all say "✓ Added …
  to '…'" without Change (`toastAdded`). Elsewhere they keep it. Checked at 390 × 664. A word taken out
  there (its ✓) is faded too, as on the list's own page (`state.takenOut`, kept by `setInTarget` while
  `addingFrom()`), and putting it back says "Re-added". The fades clear with a new topic or when the
  page opens afresh, the topic's rows staying (they're its words). A word put in on this visit and
  taken out again isn't faded (the user's call, 2026-10-21): it's as it was, 🔁, and only a word that
  was in the list before fades (`state.addedHere`, kept by `setInTarget`, cleared with the fades).
  Checked at 390 × 664 (scratch `addedhere_probe.py`): a new word in and out plain, in again
  "Added"; a word from before faded, "Re-added", faded again.
- **The toast's ✓ beside its message** (the user's call, the same day: on a two-line message it sat
  at the start of the first line). A toast with a button splits a leading ✓ into its own `.toast-tick`,
  centred against the message, which wraps beside it (`toast`). Every toast now wraps that way, not
  just those with a button (a long one ran off a phone).
- **Which lists a word is in** (the user's pick of three ideas, the same day; tooltips don't work on
  a phone):
  - **🔁 has three states** (`reviewButton`, now on the List page's and the Dictionary's rows too):
    ✓ in the list 🔁 adds to; 🔁 with a green dot at its top right in another of your lists
    (`.row-review.elsewhere`); plain 🔁 in none. Its title names the others, for desktop.
  - **The add toast says where else:** "✓ Added กิน to 'My words' · also in 'Food words'" (two names,
    or "3 other lists"; `toastAdded`, `listNames`).
  - **The word dialog listed your lists, for a few minutes** (the user's trial): a "Lists" row of
    chips under its buttons, a tap putting the word in a list or taking it out. The user didn't
    like it there and took it out: the dialog stays information about the word, for now.
  - `listsOf(key)` gives a word's lists from a map rebuilt after any save (`listsOfCache`).
  - Checked in headless Chromium at 390 × 664 and 1280 × 800 (`three_probe.py`): the states on
    Greetings, the toast, the dialog's 🔁, the Dictionary.
- **🔁 adds to a list:** the topic rows, the Dictionary, word search and the word dialog all add to
  the **target list** (prefs.targetListId). That's the list last picked, made, or opened with Add
  words, else the first list; if there's no list yet, the first 🔁 makes "My words". Toasts and
  titles name the list. On a topic, Add all says "Add all to My words" (a long name ends in …), or
  "✓ All in …" to take them out (`setInTarget`).
- **The List page for a list:** its name and "N words", **Rename** and **Delete list** under it, and
  **＋ Add words** where Add all is. Its rows show ✓ (they're in it): a tap takes one out but
  leaves the row, showing 🔁, so a second tap puts it back. The rows are refreshed next time the
  page opens (`freshListCards`). Add words opens the picker ("Add words to '…'", Topics | My lists,
  without this list). Picking a topic or list shows it with a bar over it, "Adding words to …" and
  **Done** (`state.addingTo`, `#adding-bar`). Its 🔁 and Add all go into the list, and Done goes back to it.
  **More topics while adding** (the user's report, 2026-10-22: a second topic picked from the topic
  button lost the bar, a plain pick ending adding): while the List page is adding (`addingFrom`), the
  topic button opens the picker as Add words does (its title, without the list), so each topic
  picked keeps the bar; Done ends adding, and the button's picker is plain again. Checked (scratch
  `addmore.py`) at 390 × 844 and 1280 × 800: the bar through three topics, gone after Done and after a
  plain pick; no script errors.
- **Storage:** `store.lists`, `[{ id, name, words: [cardKey…] }]`. `migrateLists` makes "My words" from
  `store.reviewWords` (in the order added) on the first load and **leaves reviewWords as it was**, so
  dropping the spike loses nothing on master. Settings → Reset → Clear Cards went (lists are deleted
  on their page). The texts saying "the words in Cards" now say "your lists" (Reset, Backup, Settings
  → List's confirms, the Home card's 🔁 line). A backup lists its lists, and one from before the
  spike becomes My words when loaded.
- **Checked** in headless Chromium at 390 × 664 and 1280 × 800 (scratch probes `lists_probe.py` and
  `lists_probe2.py` in learnthai-shots-out). Checked: the migration; 🔁 on a topic; the tabs from List
  and from Cards; Cards in Browse, Recognition and Recall on a list and on Everything (1 / 8743);
  Reading on a list and on Everything's levels, a story opened inside one; Add words from a topic and
  from another list, Add all and Done; the Dictionary's 🔁 reaching Cards on that list; New list,
  Rename and Delete. No script errors and no sideways scroll. `check_layout.py` no longer taps Add
  all before Cards, since Cards no longer needs words added. Not yet on the iPhone.
- **A list's name with the keyboard up** (the user's screenshots, 2026-10-21): iOS let the page be
  dragged by as much as the keyboard covers, the dialog off the top, and its buttons sat under the
  keyboard's bar. While the dialog's box has a touch screen's keyboard (`html.dialog-kb`,
  `fitDialogKeyboard`) a drag is stopped and a scroll put back, as for Type's box (`holdStill`,
  `holdTop`, now taking both), and the dialog is centred in what the keyboard leaves (bottom padding
  `--kb-h`, the page's height less the visible one; 0 where a browser shrinks the page instead).
  Checked headless with a faked keyboard (scratch `dialogkb_probe.py`, 390 × 844 and 390 × 664 at
  text size 2): the dialog clear above it, drags stopped but in the box, and as before once it goes.
  No layout check (the user's call). It's held where the page behind it was, not at the top (A field's keyboard: a
  drag closes it).

## Topics: Saying the Date, and How Long & How Long Ago (2026-10-21)

The user's call: of the Time section's ideas, Dates and "How long and when" go in Words as topics,
where they weren't already. The words were (Months & Calendar has the months, วันที่, พ.ศ.; Days of
the Week the days; Time Markers เมื่อ, ก่อน, นาน), but not the phrases, as Telling the Time: Minutes
has them. Two topics in Basics → Time & Date, after the three Telling the Time ones:
- **Saying the Date** (20): what's the date and what day (วันนี้วันที่เท่าไหร่, วันนี้วันอะไร), a
  date the Thai way round (วันที่ยี่สิบเอ็ดตุลาคม; วันอังคารที่ยี่สิบเอ็ดตุลาคม), the year
  (ปีสองพันห้าร้อยหกสิบเก้า, พุทธศักราช, คริสต์ศักราช), the start, middle and end of the month
  (ต้นเดือน, กลางเดือน, ปลายเดือน, สิ้นปี), a birthday and the zodiac year (เกิดปีอะไร, the
  Questions topic's card as it is), every 1st, from the 5th to the 10th, by the 30th, once a month,
  putting off to Friday, a long weekend.
- **How Long & How Long Ago** (22): how long (นานเท่าไหร่, ใช้เวลาประมาณสองชั่วโมง), hours and
  halves (สองชั่วโมง, ครึ่งชั่วโมง, ชั่วโมงครึ่ง), from now (อีกสิบนาที, อีกไม่นาน), ago
  (สามวันก่อน, สองปีที่แล้ว, นานแล้ว, ไม่นานมานี้), all day / night (ทั้งวัน, ทั้งคืน, ตลอดทั้งปี),
  up to now (อยู่ที่นี่มาสองปีแล้ว), within a week, have you waited long (รอนานไหม / ไม่นานเลย).
  Its description puts ชั่วโมง (how long) beside โมง (what time), the mix-up learners make.
- **Phrases** list their `words` (each word's card, the right sense picked: วัน "day", ที่ the
  ordinal, ถึง "until", เลย "at all"); เดือนละครั้ง is เดือน + ละ + ครั้ง (the longest-word split
  found ละคร, "drama"). ต้นเดือน, กลางเดือน, ปลายเดือน and สิ้นปี are words, as ข้าวเหนียว is (no
  ต้น card means "beginning"). Spoken เท่าไหร่ in the questions, with a note that it's เท่าไร in
  writing. Checked against docs/thai-writing.md.
- **The steps:** audit 0 errors (and nothing worth a look on the new cards; the tones as spelt),
  stories.py check and sync (nothing to change), spelling.mjs --write, gen_audio.py.

## Browse: a random card, and ‹ › going round (2026-10-21)

The user's request, from a screenshot of Browse on Hard Vowels: a random button between ‹ and ›,
‹ › going back round at either end, and "? / 17" for a random card.
- **🔀** (`#random-btn`, `goRandom`): between ‹ › on a phone, in the grid's middle column (`1fr auto
  1fr`, so it's centred on the card), 56 px and level with them; on a wider screen under the card,
  centred, 12 px under it as ‹ › are beside it. A crossed-arrows icon (`.shuffle-icon`), plain like
  ‹, since › keeps the accent. **R** draws one from the keyboard. It's Browse's, on Topics' and the
  Alphabet's Cards; Recognition and Type hide it with ‹ › (`.nav-btn`).
- **The draws:** a shuffled bag of the queue's places (`state.randomBag`, kept with the queue it was
  drawn from, so a new queue or scope starts a new one): every card comes once before any comes
  again, never the card on screen. ‹ › go on from the card drawn.
- **"? / 17":** till ‹ › move on from the card drawn (`state.randomAt`, `{ queue, pos }`, which ‹ ›
  clear, as does a rebuilt queue); in a topic's own order the number would give the word away. Come
  round to it again and it has its number (the user's report, the same day: the "?" came back).
- **Going round:** › on the last card is the first, ‹ on the first the last; the buttons are
  disabled only with a single card (› plain then, as it was at the end).
- **A wider screen's foot:** 🔀 put Browse 11 px over 1280 × 800, so Browse's stage there has 24 px
  under it rather than 32 (`@media (min-width: 601px)`); it fits again.
- **Checked** headless (scratch `random_probe.py`) at 390 × 664, 390 × 844 at text size 2 and
  1280 × 800: 🔀 centred between ‹ › and level with them, ‹ from 1 / 25 to 25 / 25 and › back, 24
  draws reaching every other card, "? / 25" then › showing a number, R, none of it in Recognition,
  the Alphabet's Cards the same, no scroll and no script errors. `check_layout.py` checks the place
  (What lines up).

## Time: Explore (2026-10-21, a spike: branch `2026-10-21-spike-time`)

The user's call, after a sketch they liked: a **Time** section, Explore first (Quiz to come), on a
spike branch as they're unsure of it; **More** back on a phone's bar, with Time and Settings in it,
Settings always last.
- **Where:** a phone's bar is Home, Words, Alphabet, Dictionary, **More** (`#tab-more`, kept hidden
  since 10-14, its list and code ready); its list is Time, then Settings. `#tab-settings` and the
  new `.tab-time` are hidden on a phone (mobile.css); More is lit on Time or Settings (`MORE_VIEWS`,
  from the list's `data-view`s). A wider screen has Time in the top switch after Dictionary, and
  ⚙ for Settings as before. The view is `time` (`setView`, `renderTime`); the app still opens on
  Home.
- **Less on the page** (the user's call, 2026-10-21: "too busy"): the time's words as buttons
  (`#time-parts`, each said and explained when tapped) and the caption under them (`#time-caption`,
  the tapped word's meaning, or a note on the time such as "could be 6 am or 6 pm…") went, with
  their code and styles. Explore is the clock and its ‹ ›, the band, and the Thai with its ▶,
  transliteration and English (and "written 14.30 น." for Official). time.js still makes `parts`
  and `note`, unused. It fits without a scroll now at 390 × 664 too. Checked (scratch `time_probe.py`
  without the parts' steps, `timescroll.py`): the hands, the band, ‹ ›, Official; no script errors.
- **Behind a setting** (the user's call, the same day): Settings → App → **Dev features**, off by
  default (`devFeatures`, `applyDevFeatures`, `html.dev`). Off, the bar is as it was on master: Home,
  Words, Alphabet, Dictionary, Settings, no More, and no Time tab on a wider screen (styles.css,
  mobile.css); turned off while Time shows, the page goes Home. On, it's as above. Checked (scratch
  `devprobe.py`) on a phone and 1280 × 800: off by default, on and off from Settings, kept over a
  reload, Settings still opening from the bar; no script errors. check_layout.py checks the bar both
  ways (not run).
  **Out from behind it, 2026-10-22** (the user's call: "Time is no longer in dev mode"; the setting
  kept, as it may be used again): Time's tab, More on a phone's bar (Time and Settings in its list)
  and Home's Time card are always there (the `html:not(.dev)` rules went; on a phone `.tab-settings`
  and `.tab-time` are always hidden). The Dictionary's Home card no longer spans both columns, as
  Time's is beside it. Dev features is still in Settings → App, off by default, and still sets
  `html.dev`, with nothing behind it ("Pages still being tried out. There are none at the moment.");
  turning it off no longer closes More or leaves Time. check_layout.py now checks the bar once: More
  last, Time and Settings in its list, and opens Settings from More (not run). Checked (scratch
  `undev.py`) at 390 × 844 and 1280 × 800, with the setting off and on: the same bar, More's list,
  Home's cards (Dictionary and Time side by side on the wider screen), Time opening from its tab,
  More and its card; no script errors.
- **Home's Time card** (the user's call, the same day), after the Dictionary's, with dev features
  on only: "Telling the time in Thai, everyday and official, with a quiz." (`.home-card-time`,
  `data-go="time"`). Across both columns on a wider screen, as Words' is, not half a row on its own.
  Checked (scratch `homeprobe.py`): absent with dev features off, so Home is as it was; present
  with them on, opening Time with More (a phone) or Time's tab lit; no script errors.
- **The Thai** (`time.js`, no page code): any time said the everyday way or the official one
  (`timePhrase`, `timeParts`), in the Telling the Time topics' forms: …โมงเช้า, เที่ยง, บ่ายโมง,
  บ่ายสอง/สามโมง, สี่–หกโมงเย็น, หนึ่ง–ห้าทุ่ม, เที่ยงคืน, ตีหนึ่ง–ตีห้า; with minutes เช้า and เย็น
  go (แปดโมงครึ่ง, สี่โมงสี่สิบห้านาที), 7 pm is ทุ่ม (ทุ่มครึ่ง), half past is ครึ่ง and other
  minutes the number and นาที. Official: the hour, นาฬิกา, the minutes and นาที (สิบเก้านาฬิกา
  สามสิบนาที), written 19.30 น. A note where one's easy to get wrong: หกโมงครึ่ง is 6:30 am or pm;
  เที่ยง never สิบสองโมง; บ่ายโมง without หนึ่ง; the short forms the topics give (บ่ายสอง,
  แปดโมง, ทุ่ม); an official hour's everyday one.
- **The page** (Explore): Everyday | Official (`prefs.timeStyle`); a clock (SVG, drawn once:
  `drawClock`) with ‹ › either side (5 minutes, round past midnight; ← → on a keyboard); the band;
  the time's Thai with its ▶ (on one line, smaller for a long one: `fitTimeText`), its
  transliteration and English ("2:30 pm"; official "14:30 · written 14.30 น."); its parts as
  chips, a part of the day's word in its colour, each saying itself and what it means underneath
  when tapped; and that line otherwise the time's note. It opens on the time now, to 5 minutes.
- **The clock:** drag the long hand (within the outer 40%) by 5 minutes, carrying the hour on past
  12 or back, or the short one (the inner 60%) by the hour, the nearer of its am and pm hours so a
  drag goes on round; it says the time when let go. The rim is the half of the day it's in, an
  hour's arc each in its part's colour, the hour's lit. Dragging doesn't scroll (`touch-action`).
- **The band:** the 24 hours in two rows, am and pm, each cell its part of the day's colour with the
  count the Thai uses (ตี 1–5, เช้า 6–11, บ่าย 1–3, เย็น 4–6, ทุ่ม 1–5; 12 for midnight and noon),
  the part's name under its hours (a single hour's from its start, running on). A tap sets the hour.
  The cells are 30 px wide on a phone, under the style guide's 44: the hands and ‹ › are the main
  way; the band is the picture.
  **Four rows since 2026-10-21** (the user's call: "a 6 hours split, each on a new line; this is
  how Thais have the split, right?"): the six-hour clock's quarters, each counting one to six and
  ending on the day's markers, as the traditional clock does: 1–6 am (ตี 1–5, then six in the
  morning), 7 am–noon, 1–6 pm (บ่าย, เย็น), 7 pm–midnight (ทุ่ม 1–5, then midnight, once หกทุ่ม,
  the sixth ทุ่ม). Not 12–5, 6–11…: those split the quarters' counts. `TIME_QUARTERS`; under each run
  of a part, its name, and a quarter's last hour's (เช้า, เที่ยง, เที่ยงคืน) centred under it, its end
  at the row's if it's wider (`.end`). The cells are now 59 px wide on a phone (still 32 tall). To
  keep Explore fitting 390 × 664, the phone's clock is 24vh (29 before): 159 px there, 183 at 763,
  200 from 844. Checked (scratch `timescroll.py` and a label check): no scroll at 390 × 664, 763,
  844, 430 × 932 and 390 × 844 at text size 2; no label outside the band; no script errors.
- **Explore fills the screen on a phone** (the user's call, 2026-10-21: the clock, the band and the
  time with room between them, the page's height): `.time-explore` grows to the tab bar and shares
  the room left evenly above, between and below its three parts (`space-evenly`, 10 apart at the
  least): at 390 × 844 about 46 between them, at 664 the 10 it had (nothing to share). So that
  nothing moves as the time changes, the time's lines keep one height: the transliteration on one
  line too, shrunk to fit as the Thai is (`fitTimeSay`, down to 13 px; it wrapped for a long time at
  text size 2, moving the clock and band 6 px), its line height its full size's. Checked (scratch
  `exspace.py`) at 390 × 664, 763, 844, 430 × 932 and 390 × 844 at text size 2: the gaps the same
  for 2 pm and 11:55 am, no scroll, Quiz unchanged; desktop as before.
- **The time in the word dialog** (the user's call, 2026-10-22: "so I can see tones etc. for each
  syllable"; per phrase, their lean): a tap on Explore's Thai, transliteration or English opens the
  word dialog (`showWordPop`) for what they say (`timeCard`): the time's phrase in the style shown
  (บ่ายสองโมงครึ่ง, สิบเก้านาฬิกา, its English as the page's), or a picked name's (ทุ่ม, "a drum's
  beat, 7–11 pm"). It's the whole phrase, as a Topics phrase row's transliteration and English give:
  the big Thai (a letter tapped says its name), spell and play, Tones with a syllable each, and the
  stories' lines that use it. No add to a list (`card.time`): a list holds topics' cards, and of
  the 576 times only the 24 on the hour (Everyday) and a few more are one; the user was happy
  without it. Every time phrase and name reads into syllables (`toneBreakdown`, all 570 and the
  seven, none an exception: scratch `time_tones.mjs`). On a phone the dialog starts under Time's top
  row, as under the other sections' (`showWordModal`, `.time-top`). Checked (scratch `timeword.py`,
  real clicks) at 390 × 844, 390 × 664 and 1280 × 800: each line opens 2:30 pm's (bàai low, sɔ̌ɔng
  rising, moong mid, khrʉ̂ng falling), said once; a picked ทุ่ม's; Official's; Escape closes; no
  script errors.
- **Official's band: the 24 hours, no names** (the user's call, 2026-10-22: "should the time names be
  there?"): official time is the hour 0–23 and นาฬิกา (สิบสามนาฬิกา, ศูนย์นาฬิกา), none of the day's
  names, and Everyday's counts (บ่าย's 1, midnight's 12) said otherwise there. With Official the
  cells are 1–23 and 0 in the same four rows, day and night tinted as before, with no names under
  them (`renderTimeBand`, by `timeStyle()`); a cell's label is "14:00: สิบสี่นาฬิกา". The names
  aren't preloaded then. Checked (scratch `official.py`) at 390 × 664, 844, 844 at text size 2 and
  1280 × 800: Official, Everyday, Official again; 0 says ศูนย์นาฬิกา; no scroll; no script errors.
  **Nothing moves between the two** (the user's call, the same day: the page jumped as they were
  switched): Official keeps the names' line under each row, a hidden placeholder
  (`.time-band-label.blank`), so the band is Everyday's height (it was 146 px to 238); and the
  English line is one line of a set height (16 px × 1.2, Everyday's), as Official's
  "written 14.00 น." took the Thai font's taller line, 4–7 px more. Checked (scratch `stylejump.py`)
  at 390 × 664, 763, 844, 430 × 932, 390 × 844 at text size 2 and 1280 × 800, at 2 pm and 9 pm: the
  clock, band and three lines at the same place and size in both; no scroll; no script errors.
- **The band's names say themselves; the band sets the hour** (the user's calls, 2026-10-21): each
  name under the hours (ตี, เช้า, เที่ยง, บ่าย, เย็น, ทุ่ม, เที่ยงคืน; all recorded) is a button
  that says it (`speakerPress`), lit while it does (`markSpeakers`, as the speaker buttons; a tint
  of its colour), its target wider than the word and down into the gap below, not up over the cells.
  A tap on an hour or a name puts the clock on the hour (an hour's tap kept the minutes before): an
  hour's says the time; a name's says just the name, and keeps the hour if it's one of the name's,
  or else goes to its first (ทุ่ม at 9:35 pm → 9 pm; from 3:35 pm → 7 pm; เที่ยงคืน → midnight).
  Checked (scratch `bandtap.py`, `bandtap2.py`, real clicks) at 390 × 844 and 1280 × 800: each
  name its own clip, lit while it plays, the times as above; a point just under a cell still the
  cell's; no script errors.
  **A name tapped is picked** (the user's call, 2026-10-22): it's highlighted as an hour's cell is
  when it's the time (`.time-band-label.on`, the accent; only the one tapped, as เช้า has two), and
  the time's lines show the name instead: its Thai, transliteration and meaning (`gloss` in
  time.js's PERIODS: "afternoon, 1–3 pm", "struck (a gong), 1–5 am", "a drum's beat, 7–11 pm"…),
  ▶ saying the name. The rim lights the name's hours, and no cell is lit. The clock still goes to
  the hour as above. Any other change of time ends it (`state.timeName`, cleared by `setTime`): an
  hour, ‹ ›, a hand, Official, or a tap on the clock that moves nothing. A name's tap now says it
  from the start even while it's playing (it was a speaker's press, which stopped it: the second
  เช้า tapped while the first played was silent). Checked (scratch `namepick.py`, `namepick2.py`,
  real clicks) at 390 × 664, 390 × 844 at text size 2 and 1280 × 800: each name's lines, its clip,
  it alone lit, its hours on the rim; the page's gaps the same as for a time; each way back to the
  time; no script errors.
- **Its clips preloaded** (the user's call, 2026-10-21: "Download all audio" had them, all 605
  times and the band's names being in the manifest's Thai, but nothing fetched them ahead, so each
  came from the network the first time it played). `preloadTimeAudio`, through the queue a topic's
  preload uses (`queuePageAudio`, held in memory to play at once): on Explore the clock's time and
  those within half an hour of it, nearest first, the band's seven names and the 24 hours on the
  hour, in the style shown (about 45 clips, ~450 KB), again as the clock moves (only what's new is
  fetched: › fetched just the half-hour's new edge); in Quiz the question's and the next one's, the
  next new time picked a question ahead (`quiz.ahead`), so it's loaded before it's asked. Nothing
  with Settings → Audio's browser voice. As with a topic, a time said as it changes is fetched twice
  the first time (the player's waveform and the queue). Checked (scratch `timepre.py`, the fetches
  logged): Explore at 2 pm, ›, Official; Quiz's next question loaded before it came; no script errors.
- **Colours:** from the theme's own tokens, so all five themes have them (`.period-*`, `--period`):
  midnight and ทุ่ม `--tone-high` (purple), ตี `--easy` (blue), เช้า `--good` (green), เที่ยง
  `--accent` (gold), บ่าย a mix of `--accent` and `--again` (orange), เย็น `--again` (red).
  **Day and night since 2026-10-21** (the user's call: the six, in the band's cells and round the
  clock's rim, looked like "Freddy Krueger jumper colours"; of three mock-ups, all one grey, day and
  night, and one gold tint strongest at noon, they took day and night, but its gold day tint came out
  "poo coloured", brown on the dark themes, so the day is grey): the day's hours (เช้า, เที่ยง,
  บ่าย, เย็น) a grey a step up from the panel (`--ink` 14% into `--panel`), their names `--muted`;
  the night's (ตี, ทุ่ม, เที่ยงคืน, the counts for the dark) a blue tint (`--tone-low` 18%), their
  names in it. `--tone-low` as it's the blue in every theme (`--easy` is sage in Night). The time's
  hour, its cell and its arc on the rim, is in `--accent` (`--on-accent` text); the rest of the rim
  is faint, day grey and night blue (`--period-fill`, `--period-name`, `--period-rim`). The names
  still say themselves, lit with a tint of the day's grey or the night's blue. Checked (scratch
  `colreal.py`) in all five themes at 2 pm and 9 pm; Quiz's clocks unchanged; no script errors.
- **Audio:** every time every 5 minutes both ways (576) and their parts, 605 texts
  (`node tools/time_phrases.mjs --write` → data/time-phrases.json, which tools/gen_audio.py now
  records under `th`; a part that's a card's Thai keeps its sample). A change says the time when
  Cards' auto-play (its A) is on. `time.js` is in sw.js's SHELL (v22).
  **Always since 2026-10-22** (the user's report: a tap on an hour was sometimes silent, with
  auto-play off; "clock sound should always be played if clicked"): Explore says the time whenever
  it's set, whatever auto-play: an hour tapped, ‹ ›, a hand let go or the clock tapped, Everyday |
  Official switched (`setTime`'s `say`, `dropHand`). Mute still silences it. Quiz still asks by
  auto-play (`timeSaysOnChange`), as Cards does. Checked (scratch `timesay.py`, real clicks, auto-play
  off) at 390 × 844 and 1280 × 800: each of those said its time, a name its name; with Mute, nothing;
  no script errors.
- **Fits** 390 × 664 for a time on one line (16 px over with the parts' caption line); a long one
  (บ่ายสองโมงสามสิบห้านาที) shrinks to its line; at text size 2 the parts take two rows and the page
  scrolls. `check_layout.py` opens Settings through More now (`#tab-settings` is hidden on a phone)
  and checks More's list.
- **Checked** headless at 390 × 664, 390 × 844 at text size 2 and 1280 × 800 (scratch
  `time_probe.py`): More's list and its lit tab; the band's 2 pm; dragging the long hand 12 → 6
  (2:30) and on round to 3 pm; the short hand to the evening (ทุ่ม); a part's caption; Official
  (ยี่สิบนาฬิกา, written 20.00 น.); › past midnight (เที่ยงคืนสี่สิบนาที); Settings from More; no
  script errors. Not on the iPhone, and the recordings not yet listened to.
- **Everyday only** (the user's call, 2026-10-23: "remove the 'Official' option, keeping only
  Everyday"): the Everyday | Official switch went from the top row, leaving Explore | Quiz at the
  width it had (280 px, centred), and with it what was Official's above, in Explore and Quiz
  alike: the band's 0–23 and its blank names' line (`.time-band-label.blank`), "written 14.30 น.",
  the official clock's Quiz decoys, `prefs.timeStyle` (a saved `official` is now ignored).
  time.js says the time the everyday way only (`timeParts`, `timeEnglish`, `timePhrase` lost their
  `style`, and นาฬิกา its word); git has the rest. The recordings: data/time-phrases.json is 304
  texts (605 before), and the 290 recordings only Official used were deleted, so Download all
  audio doesn't fetch them. Home's card says "the everyday way". The English line keeps its set
  height. Checked (scratch `everyday_only.py`, real clicks, a saved `timeStyle: official`) at 390 ×
  664, 763, 844, 430 × 932, 390 × 844 at text size 2 and 1280 × 800: no Official, the band's names
  under every row, 2:30 pm said บ่ายสองโมงครึ่ง, the word dialog's tones, a name picked, Quiz's
  three directions asked and answered; no scroll; no script errors.
- **No names on the band, and a clock that only shows the time** (the user's call, 2026-10-25: the
  names under the hours "are redundant", and "only the number buttons and arrows should be
  clickable"): the band is its four rows of hours, 12 px apart (the names' line kept them about
  29 apart), and with the names went their picking (`state.timeName`, `timeNamePicked`, the
  periods' `gloss`), their clips' preloading and their styles (`.time-band-label`,
  `--period-name`). The clock's hands aren't dragged or tapped any more (`clockAt`, `moveHand`, the
  pointer handlers, its grab cursor gone); ‹ ›, ← → and the band set the time, and the Thai, its
  transliteration and English still open the word dialog. Checked (scratch `nonames.py`, real
  mouse events) at 390 × 664, 763, 844, 430 × 932, 390 × 844 at text size 2 and 1280 × 800: no
  names, rows 12 apart; a drag of either hand and a tap on the clock change nothing and say
  nothing; ›, ‹ and an hour set and say the time; midnight's rim lit; no scroll; no script errors.
- **Explore | Quiz closes the word dialog** (the user's report, 2026-10-25: Quiz tapped with the
  time's dialog open left it open): on a phone the dialog leaves the pinned row uncovered, and a tap
  on Words', the Alphabet's or the Dictionary's row, or the tab bar, closes it first (pointerdown,
  capture); `.time-top` was missing from that list. On a wider screen the dialog's panel covers the
  switch, as every section's, so it's closed first there as anywhere (Escape, or beside it).
  Checked (scratch `timepop_quiz.py`, real clicks) at 390 × 664 and 844: the Thai's and the
  English's dialog, Quiz: closed, Quiz shown; Explore back; no script errors.

## Time: Quiz (2026-10-21, the same spike)

The user's pick from the subsections suggested (Quiz, Dates, How long): Quiz here; Dates and How
long as topics in Words (on master: Saying the Date, How Long & How Long Ago).
- **Explore | Quiz** (`prefs.timePage`) beside Everyday | Official at the top (which both pages
  use); `renderTimeSection` shows one. Explore's clock code makes Quiz's too (`drawClock(svg)`,
  `setClock`).
- **Directions** as Cards' (`prefs.timeQuizDir`): TH → Time (the Thai, its ▶; said when Cards'
  auto-play is on), Time → TH (a clock and its time in English, four Thai answers), Listen → Time
  (a large ▶; said at once). Four answers in two rows, Recognition's buttons (`.learn-pill`).
- **The wrong answers** (`timeDecoys`) are the likely mistakes, the question's minutes in all four:
  the same number in the day's other parts (ตีสาม: 3 pm, and 9 pm, สามทุ่ม), the hour twelve away,
  and those hours' twins; the official clock's, the hour twelve away and the one ending in the same
  digit (สิบสี่ and สี่), then the hours either side. Four different answers always (300 checked).
- **A question's time:** half on the hour, a quarter half past, the rest any 5 minutes; a time got
  wrong comes back three questions later (`comebacks`).
- **Answering:** right green, wrong red with the right one green, the rest dimmed; the Thai's
  transliteration and English (or, from a clock, the Thai and its transliteration) under the
  question; the clock's hands, blank till then for TH and Listen, so the card keeps its height and
  the answers stay put (they moved down 12–71 px when the clock came in; at text size 2 the answer
  line wrapped). The time's said (unless Listen, which said it), then the next after Settings'
  pauses (Cards → Pause after a right / wrong answer), unless the page was left meanwhile. 1–4 answer
  from a keyboard. The question's Thai keeps to one line (`fitTimeText`, as Explore's).
- **One size in every direction** (the user's call, 2026-10-21: switching TH → Time, Time → TH and
  Listen moved the card and the answers): the card's parts have fixed heights (the clock always
  there, blank till answered; the line with the Thai or ▶ as tall as Listen's ▶, 96 px, 80 on a
  phone; the answer line two lines), and the answers one height (64, 60 on a phone); what's too long
  shrinks (`fitTimeQuiz`, down to 12 px; the question's line spans the card so a long time's Thai
  shrinks inside it). Checked (scratch `timequiz3.py`, `timequiz5.py`): the card and the four answers
  the same in all 24 states (three directions, asked and answered, Everyday and Official, each
  visited twice) at 390 × 664, 390 × 844 at text size 2 and 1280 × 800; nothing overflowing; 60
  questions' Thai inside the card. **To come:** a check in check_layout.py for this, once the
  pages are settled (the user's call: not yet). The answer line's height is in px
  (17 × 1.4 × 2 × text size), not 2.8 em: when `fitTimeQuiz` shrank a long answer line's text, an
  em height shrank with it, 3 px at text size 2.
- **The top row as other sections'** (the user's call, 2026-10-21: Time had no padding over it): on
  a phone Explore | Quiz and Everyday | Official are pinned like the Dictionary's search
  (`.time-top` with `.section-bar` and `.dict-top` in mobile.css): 12 px above, below and at the sides,
  and the page's colour with a hairline once it scrolls. To keep Quiz fitting 390 × 664 with the
  12 px, the gaps inside Explore and Quiz are 10 on a phone, as `.time`'s (they were 14), and the
  page's foot 18, as Cards'. Explore still scrolls a little at 664 (20 px with a two-line note; 30
  before). On a desktop the row was already where the Dictionary's switch is (91 px), with the
  same space on each side: no change. Checked (scratch `pad_probe.py`, `timescroll.py`, `timepin.py`).
- **The switches as Words'** (the user's call, 2026-10-21: Quiz's TH → Time, Time → TH and ▶ → Time
  were shorter than Cards' TH → EN): on a phone both of Time's rows are 44 tall (styles.css's 40 had
  beaten mobile.css's 44 tap targets), with 15px text and 8 × 6 padding, as `.deck-picker-bar
  .seg-btn`; the directions' own flex, gap and 20px ▶ went, so the arrows and ▶ are Cards' too.
  Quiz's clock 142 on a phone (was 150), so it still fits 390 × 664. Explore scrolls 24 at 664. On a
  desktop too (the user's call, the same day): its min-height of 40 went, so both rows are Cards' 26
  (34 with the group's frame). Checked (scratch `dirh.py`, `dirh2.py`): 44 / 15px /
  the same arrow and ▶ sizes as Words' and the Alphabet's; Quiz the same 24 states over (`timequiz3.py`).
- **Quiz fills the screen on a phone** (the user's call, 2026-10-21: a gap under the answers on a
  taller phone): the answers at the foot, 18 over the tab bar as Cards' are, and the card taking the
  height between, its contents in the middle of it. CSS only (mobile.css): the stage a column on
  Time, `.time`, Quiz and the card growing (`flex: 1 0 auto`); the card's still one size in every
  direction, as it's the room left, not its contents. Explore unchanged. Checked (scratch
  `timequiz3.py`, `timescroll.py`) at 390 × 664, 763 and 844, 430 × 932, and 390 × 844 at text
  size 2: the answers 18 over the bar, no scroll, the card and answers the same in all 24 states;
  1280 × 800 as before.
- **Checked** headless at 390 × 664, 390 × 844 at text size 2 and 1280 × 800 (scratch
  `timequiz_probe.py`, `timequiz2.py`): the three directions; a wrong answer marked and the next
  after the pause; Official; 300 questions with four different answers; the answers not moving when
  answered, in all three directions; Quiz fitting 390 × 664; no script errors.

## The word dialog: the word in the stories (2026-10-21)

The user's pick from a list of ideas ("words in context at the bottom of the word popup"): under the
Tones, **In stories**, the story lines that use the word (`contextSection`).
- **A line** is as Read has it: its ▶ (the sentence's recording, the words lit as it plays:
  `lightSpokenWord` now looks in the dialog's lines too), the Thai with the word in the accent, the
  transliteration from the story's own cards, the English, and the story's name with an arrow, which
  opens the story on Read with the word lit (`openReading`, as the Dictionary's story hits do).
  Three to start; **Show 5 more** adds more (the most is ไป's 800-odd). No section for a word in no
  story (18% of them, e.g. ขมับ) or a letter.
- **Which lines** (`storyExamples`, over `allStoryLines`, built once): whole sentences only (not the
  rest of one carried over, whose English starts in lower case or the line's ends in a comma: the
  shortest lines were often those); the Easy stories first, then Little Stories, Medium, Harder,
  shortest first within each, one line a story before a second from any, a sentence once. A
  speaker's label (คนขับ:) doesn't count. The Southern, Isan and Northern stories (those with a word
  only in those topics) only for those topics' own words, so a standard word isn't shown among
  dialect ones (ข้าว's shortest was an Isan line).
- **Matching:** the word as a run of a line's words, whole: ไป not inside ไปรษณีย์, and
  นักวิทยาศาสตร์ where a story splits it นัก|วิทยาศาสตร์; a phrase (หนุ่ม ๆ) the same way.
- **A lone ๆ:** 15 story lines write มาก ๆ with a real space rather than มาก_ๆ, and Read's
  transliteration gave the ๆ its name (mái yá-mók). It now says the word before it again, on Read
  and in the dialog (nùm nùm).
- **Checked** headless at 390 × 664 and 1280 × 800 (scratch `context_probe.py`, `context2.py`):
  ข้าว's three (กินข้าวสิ, หิวข้าวงะ, กินข้าวหรือยัง) and Show 5 more; ไป's; หนุ่ม ๆ and
  นักวิทยาศาสตร์ as runs; the Southern ลูกม่วง's Southern line; none for ขมับ; ▶ playing; the story's
  name opening Eat Up! on Read with ข้าว lit; no script errors. No layout check (inside the dialog's
  scrolling body; its place is unchanged).

## The Topics section is Words (2026-10-21)

The user's call: with your lists in it as well as the topics, the section isn't Topics any more.
It's **Words**: the tab (the phone's bar and the wider screen's top switch), Home's card and the
page switch's `aria-label` ("Words page"). Words beside Alphabet reads as words beside letters; the
Dictionary is where you look one up. The picker's Topics | My Words tabs, and Search topics, stay:
they're the topics. The code keeps `study` (the view, `data-view`, `studyPage`).
- **Settings, reviewed:** none of it names the section. Its headings are the pages (List, Cards,
  Reading, Writing), which stay; Reading and Writing read better as headings than Read and Write.
  The List and Read all settings' search words now include "words" as well as "topics".
- **Checked** headless at 390 × 664 and 1280 × 800: the tab, Home's card and the top switch say
  Words; no script errors.

## Thai Numerals, a topic (2026-10-21)

The user asked if there was one; there wasn't (the digits were one card in Numbers 0–20, and เลขไทย
a word in Reading & Writing). Now **Basics → First Words → Thai Numerals** (`numbers-thai-numerals`),
after Big Numbers & Counting, 24 cards: the ten digits one a card (๑ → "1 — one"), and the all-ten
card as it is; numbers with a lesson (๑๑ and ๒๑: a final one is เอ็ด; ๒๐ is ยี่สิบ; ๑๐,๐๐๐ is
หมื่น), ๕๐, ๑๐๐, ๑,๐๐๐; what you meet: ๒๕๐ บาท, the year ๒๕๖๙ (B.E.), ๑๙.๓๐ น. (said as
สิบเก้านาฬิกาสามสิบนาที, its `say`: the voice reads the written form badly); เลขไทย (the existing
card as it is) and เลขอารบิก. No `words`: they're numbers, not phrases. An Alphabet set for them
was the other choice; a topic for now (the user's call).
- The voice skips Thai digits, so gen_audio reads them as Arabic ones (`THAI_DIGITS`, already
  there); spell-aloud says a number digit by digit (๑๐: หนึ่ง, ศูนย์), as spell.js already did.
- Checked: the audit, stories, spelling and recordings (29 new, none missing); the topic picked in
  the app, its List and Recognition (scratch `numerals.py`). The Dictionary's search finds nothing
  for a digit (๙), as before for the all-ten card: not changed.

## The Alphabet before Words (2026-10-21)

The user's call: the Alphabet before Words in the tabs, on Home and in Settings.
- **The tabs:** a phone's bar is Home, Alphabet, Words, Dictionary, Settings (or More, with dev
  features); a wider screen's switch Alphabet, Words, Dictionary (and Time). Nothing goes by their
  order: the code and check_layout.py find a tab by its `data-view`.
- **Home:** the Alphabet's card, then Words', each across both columns on a wider screen (Words was
  first and across both, the Alphabet and the Dictionary side by side under it; a half-width
  Alphabet first would have stood alone). Then the Dictionary beside Time, or without Time (dev
  features off) across both (`html:not(.dev)` in styles.css). A phone has one column, as before.
- **Settings:** its sections are the pages', not the sections': Writing, the Alphabet's, now comes
  before Words' List, Cards and Reading (Display, Audio, Writing, List, Cards, Reading, App,
  Reset). Cards stays with Words', though the Alphabet has Cards too.
- **Checked** (scratch `order.py`) at 390 × 664 and 1280 × 800, dev features off and on: the tabs,
  Home's cards and their places, Settings' sections, its search; no script errors.

## Your lists' words newest first (2026-10-21)

The user's call: a list's words newest added first, and a setting for it, newest first by default.
Until now they were oldest first (the order they went in).
- **Settings → List → "Your lists' words":** Newest first (default) or Oldest first
  (`settings.listOrder`). A list keeps its words in the order they went in (`list.words`), and
  `resolveListScope` turns that round for newest first, so the List page, Cards (Browse's order;
  Recognition's "List order") and Read all follow it. A word put back goes in again, so it's the
  newest; Add all's words go in the topic's order, so newest first shows them the other way round.
- **Changing it** (`listOrderChanged`): every list's scope again, the List page redrawn behind
  Settings, and Cards' queue rebuilt round the card shown (`syncReviewOnly`), or on coming back.
- **Checked** at 390 × 664 (scratch `listorder_probe.py`): a list saved oldest first shown newest
  first on the List page and in Browse; Oldest first in Settings re-ordering the page behind it and
  Cards; Settings' search finding it by "newest"; a word added from a topic first in the list.
  No layout check (a settings row like the others).

## Topics' third page says Read (2026-10-21)

The user's call: the page switch's Reading is **Read** (its label, `aria-label` and `title`), and so is
Home's Topics card row, so the three are List | Cards | Read. The page is still `reading` in the
code, and Settings' section is still Reading.

## The phone's bar: Time on it, Home in More (2026-10-22)

The user's call: the phone's tab bar is **Alphabet, Words, Dictionary, Time, More**, and More's list
is **Home, Settings** (it was Home, Alphabet, Words, Dictionary, More, with Time and Settings in the
list). `#tab-home` and `#tab-settings` are hidden on a phone (mobile.css), and More's Time row is a
Home row (`data-view="home"`). A wider screen is as it was: Home in the corner, Time a tab, ⚙.

**More lit on Home, but not at launch** (the user's call): More is lit while one of its pages shows
(`markMore`, `MORE_VIEWS`, now Home), but the app opens on Home, and there More stays unlit until
you've been somewhere else (`state.leftHome`, set by `setView` for any other page); coming back to
Home, by More or a Home card's page and More, lights it. Settings opened and closed at launch doesn't
count (it's a sheet, not a page). More's list marks Home as the current page either way.
Checked (scratch `morehome.py`) at 390 × 844 and 1280 × 800: the bar and More's list in that order;
More unlit at launch and after a reload, unlit on Words and Time, lit back on Home, lit with Settings
open; the wider screen's bar unchanged; no script errors. check_layout.py's bar check is now the
exact order and list (not run).

## Write's ‹ › gone with Cards on Recognition or Type (2026-10-22)

The user's report: Write's row had Clear and Check but no ‹ ›. The stage keeps Cards' order
(`data-order`) on every page, and the rule hiding ‹ › in Recognition and Type, Cards' streams, hid
every `.nav-btn`: Write's ‹ › and Time Explore's too, while Words' Cards were on either (Alphabet's
Cards put Words' order back when left, so they didn't). The rule now names Cards' own,
`#prev-btn`, `#next-btn`, `#random-btn`. Checked (scratch `writenav2.py`, `writenav3.py`) at
390 × 844 and 1280 × 800, with Words' Cards on Learn, Recognition and Type: Write's and Time's ‹ ›
shown each time; Cards' ‹ › 🔀 shown in Learn and hidden in the other two; no script errors.

## Vocabulary: how many words you know (2026-11-14)

The user's request: a count of the words you know, filled in by going through a list a word at a
time, most used first, its sound playing, answering "do you know this word?" with No or Yes; slang
too; a topic or topic group instead if you like. The English shows with the word (the user's call: "we
can trust our users"), so Undo is for a slip of the thumb rather than a check.

- **Where:** a page, `vocab` (`renderVocab`, `#vocab-section`): in More's list on a phone (Home,
  Vocabulary, Settings), a tab after Time on a wider screen (`.tab-vocab`, hidden on a phone), and a
  Home card across both columns at the end ("You know 1,240 words…", `renderHomeVocab`). The bar fits
  from 640 wide (Vocabulary's tab ends at 567, ⚙ at 587).
- **The answers:** `store.known`, Thai → 1 (known) or 0 (not), per Thai word, not per card: ไป
  counts once however many topics have it, a list skips words answered in another, and a word with
  two meanings (ผม "I" and "hair") is one answer. A No is kept too, so a run picks up where it left
  off. In the backup (the whole store), its summary ("…, 13 words known"); Settings → Reset →
  **Clear vocabulary** forgets them (`resetVocab`). Reset all progress leaves them; Start over doesn't.
- **The count:** words known; phrases (`isPhrase`) are counted apart ("and 1 phrase"), so a topic of
  sayings doesn't swell it. Under it, how many answered.
- **The lists** (`vocabSource`), each a panel with Start, Continue or See and a bar (known green, not
  known red, the rest to go) with known/total:
  - **Most used words:** `data/frequency.json` (`tools/frequency.py`, fetched on the first visit, and
    in sw.js's SHELL, cache v23): the 5,126 words with a card (not a story's, a letter or a phrase),
    in the subtitle list's order (`research/freq/subs_words.tsv`), with bars for the top 100, 500,
    1,000, 2,000 and all. A word shows Top 500 Spoken Words' card first (its gloss gives the main
    senses), else the card in the most topics; then the word's other meanings, quieter (muted,
    15 px), three lines at most, leaving out one that adds nothing (ที่'s "at", นาย's "Mr", ของ's
    "of / belonging to": compared sense by sense, `glossParts`) and cards only in Thai Script (a
    spelling rule) or a dialect's topics (Southern ยัง "to have") unless there's nothing else
    (`vocabWordCard`).
    - **Fixed the same day** (the user's report: มี showed only "mi (E)"): a card was ranked by the
      first topic it's in. มี's "to have" is first in a Thai Script topic, so Music's "mi (E)" came
      first and "to have" was dropped as a spelling rule. A card is now ranked by every topic it's
      in. Checked: Most used's first 300 words (scratch `vocab_glosses_probe.py`), each with its main
      meaning first.
  - **Slang & Swearing** (the category, 332 words): its own list, as subtitles soften swearing and
    frequency ranks real slang far down (เหี้ย #2890, ควย #9080). **Not by default since 2026-11-26**
    (the user's call: "slang and swearing should not be in the vocabulary section by default - only
    top xxx words. Users can still add it of course"):
    - Its fixed row went: the page has Most used, then what you've gone through lately. The category
      is any other's, from ＋ Another topic or list (its All · 332), then a recent row with Remove.
      Nothing was moved for a list already started: answers are per word, so they stay and show again
      if it's added back.
    - Most used leaves out a word whose cards are all in Slang & Swearing (`vocabSlangOnly`): 172 of
      5,131, 10 in the top 1,000 (ดี้ 431, เจ๋ง 618, เลว, อิน, ทอม, เท, หุบปาก, ยัย, งี่เง่า, แม่ง 976), so it's
      4,959. Filtered in the app, not frequency.json, which stays the words with a card. A word with
      a card elsewhere too stays, without its slang meaning beside the others (`vocabWordCard`). The
      bands count the list as filtered.
    - Checked headless (scratch `vocab_no_slang_probe.py`) at 390 × 664 and 1280 × 800, with the first
      980 most used known: Most used alone on the page, 970/1,000, the run on at 971 / 4,959 (ผี, past
      แม่ง); the picker's Slang & Swearing All 332 starting a run, then its row (25/332, Remove); no
      script errors.
  - **Go through a topic or list:** the topic picker (`openDeckPicker({ vocab: true })`,
    `pickerFor` 'vocab'): a topic, a group's or category's All, or a list of yours starts a run
    rather than choosing the topic. Nothing is lit as current, the word hits and ＋ New list are left
    out. A topic's words show that topic's card (ฉัน in Monks is "to eat (of a monk)"). The last six
    gone through are listed after Slang (`prefs.vocabRecent`); after Most used since Slang's row went.
- **The count, one line** (2026-11-26, the user's call: "this massive title is not needed. Just have
  normal text, one line saying: 'you know 18 words'"): "You know 18 words" (words only: for an hour it
  added "and 3 phrases", which the user didn't want), 16 px in the ink colour, left-aligned (`#vocab-total`). Till then the number in 48 px
  accent, centred, over "words you know" and "22 answered"; how many you've answered isn't shown now.
  Checked headless (scratch `vhome_probe.py`) at 390 × 664 and 1280 × 800: one line, 22 tall.
- **Words to learn, removed** (2026-11-27, the user's call: "'Words to learn' and 'phrases to
  learn' are not needed any more"). From 2026-11-26 My Words and My Phrases had a first row, built
  from the words you'd said No to in Vocabulary (`resolveLearnScope`, ids `learn:words` and
  `learn:phrases`), for List and Cards. It's gone with its code (`isLearnScope`,
  `vocabAnswersChanged`); a list's Didn't know still goes over those words. A saved `learn:` choice
  now resolves to nothing, so the section falls back to a topic. Checked headless (scratch
  `probe.py`) at 390 × 664: My Words and My Phrases show only your lists; with `learn:words` and
  `learn:phrases` saved as the choice, a topic is chosen; no script errors.
- **A run** (`state.vocabRun`, `renderVocabRun`): ‹ Done, the list's name and the place (6 / 5,126);
  a card with "Do you know this word?" (or phrase), the Thai on one line (shrunk to fit,
  `fitPopWord`; a tap opens the word dialog), its ▶, the transliteration and the meanings; the last
  answer ("คุณ ✗ No") with **Undo**; **No** and **Yes** (Recall's grade buttons, red and green
  outlined). The word is the list's first not answered anywhere, so leaving and coming back, or an
  Undo, lands in the right place. Each new word is said (`speak`, so Mute holds), the next eight
  clips fetched ahead. Keys: → or Y Yes, ← or N No, Backspace or U Undo, P play, Esc Done. At the
  end, "All 18 answered · You know 11 of them" and Again's buttons (below). On a phone it fills the screen as Time's Quiz does: the card takes the height,
  the answers 56 tall, 18 over the tab bar; the row pinned as Time's is (`.vocab-top`).
- **Going through again** (the user's request, the same day: the words you didn't know, without the
  whole list again; or every word, in case you've forgotten some). Nothing is cleared: each answer
  has a time (`store.knownAt`, ms), and a pass (`prefs.vocabPasses[id]`: `{ mode, since, total }`)
  is due the words answered before it began, `unknown` those you said No to, `all` every one
  (`vocabPassDue`). A Yes on a No word makes it known; a No on a known one (all) takes it back.
  - **Where:** under a list's bars, "Again: Didn't know · 7 · All · 18" (`vocabAgainRow`, each 44
    tall), and the same at the end of a list or a pass, with "New words · 5,121" there when the list
    has words not answered yet (`startVocabRun(id, 'new')`).
  - **A pass** asks "Do you know it now?" (or "Do you still know it?"), counts its own place (1 / 7),
    and pauses as a run does: the panel says "Again, the ones you didn't know: 3 of 7 left", its
    Continue carries on with it, and **Stop going through again** ends it. Its end: "Done: the 7 you
    didn't know · You know 4 of them now". A pass with nothing left is dropped when the page next
    shows. An answer in another list counts, as everywhere.
  - **The words you didn't know into My words** (2026-11-26, the user's request: "an option to add the
  words the user didn't know into 'My words'"): under Again, on a list's panel and at the end of a
  run or a pass, **Add the 4 you didn't know to My words** with the bookmark (`vocabAddUnknownRow`;
  your word list, the target, as a bookmark's). It asks first, as Add all does (`confirmAddAll`):
  "Add the 4 words in Most used words you didn't know to 'My words'?" (Add 4). Each word's card is
  the one the list shows (`src.shown`). With some in the list already it's "Add 1 more you didn't know
  to My words" (the confirm: "…the 1 word of 4… (the others are in it already)"); with all of them
  in, a line instead: "The 4 words you didn't know are in My words". A phrase among them isn't added.
  Fits one line at 390. Checked headless (scratch `addunknown_probe.py`) at 390 × 664 and 1280 × 800:
  the button (4), its confirm, Add 4 (My words 4) and the line after; one taken out of the list and
  a pass of No's to its end: "Add 1 more…", then the line; no script errors.
- **Sort into My words** (2026-11-26, the user's request: "add a 'sort into xxxx' option as well"):
  before Add the 4 you didn't know, **Sort into My words** with the bookmark, on the list's panel and
  at a run's end. It opens One by one's dialog for words (`openSort('words', wordSortQueue(src))`; the
  dialog's code now takes `of`, 'phrases' or 'words'): "Add to 'My words'?", 1 of 4, a card with the
  word's topic (an ordinary one before a Thai Script one: ให้ is Everyday Actions, not The 20 ใ
  Words), Thai, transliteration, meaning, ▶; No or Add, the swipe, Undo, keys, Change ("Add words
  to", your word lists; it makes the chosen one your word list). Its queue: the words you said No to
  that aren't in your word list or sorted yet. A sorted word is kept in `store.wordChoices` only so
  it isn't asked again; it hides nothing (unlike phrases, there's no list here to leave). Gone when
  none are left to sort. Checked headless (scratch `sortwords_probe.py`) at 390 × 664 and 1280 × 800:
  both buttons; the dialog (เขา, 1 of 4); Add, No, Undo (the No taken back); Change's lists; Esc twice;
  the row then "Add 3 more…" and Sort into asking 3, not the one added; all three added (My words 4)
  and both buttons gone; the phrases' Sort into unchanged (My phrases 1); no script errors.
- **Change on an add's confirm** (2026-11-26, the user's call: Add all's "Add to 'xxx'?" "should have
  the 'change' button to allow selecting a different list"): the confirm dialog takes `change` ({ kind,
  text }); its title then has **Change** right after it (`.confirm-head`, as One by one's), which opens
  the lists dialog (`openListChooser`, "Add words to" / "Add phrases to", the current list ticked) over
  it. A pick makes that list your list of the kind (`setTarget`), and the title, message and button
  are made again (text()); the page under it is redrawn too, so its buttons name the new list even if
  you then Cancel. Each caller works out what to add once confirmed, from the list then chosen. Used
  by all three adds that ask: Vocabulary's Add unknown into My words, the phrases' Add all, and the
  List page's Add all. Over a confirm the lists dialog had no ＋ New list till 2026-11-28 (a new list's
  name is asked in the same confirm dialog, which can't be open twice; see the next note); Esc closes it first (the key handler checks
  `state.moving && state.confirm` before the confirm). Checked headless (scratch
  `confchange_probe.py`) at 390 × 664 and 1280 × 800: each of the three, Change → the lists, Esc
  closing only them, a pick → the new title and message, the focus back on Change; adds into the
  list picked (Food words 4, My words 25); Cancel after a pick leaves "Sort into Travel phrases";
  no script errors.
- **The words' buttons reworded** (the user's call, the same day): **Sort unknown into My words** and
  **Add unknown into My words** (was "Sort into My words", "Add the 4 you didn't know to My words" /
  "Add 3 more…"); the confirm says how many.
- **Remove from this page asks first** (2026-11-26, the user's call): "Remove 'Greetings & Politeness'
  from this page?", "Your answers are kept, and it comes back if you go through it again (＋ Another
  topic or list).", Cancel or Remove (`removeVocabSource`). Every time, no Don't ask again (no setting:
  it's seldom used), and not red (nothing is lost). Checked headless (scratch `remove_probe.py`) at
  390 × 664 and 1280 × 800: the dialog, Cancel keeping the row, Remove taking it off with its toast.
- **A grid, not rows of buttons** (2026-11-26, the user's screenshot: "the buttons look messy"; offered
  three ways, the user took the grid, and asked for Remove from this page to be thought of too): under
  a list's bars and at a run's end (`vocabActions`, in place of `vocabAgainRow` and the add row), equal
  buttons two to a row (`.vocab-actions`, 1fr 1fr), each pair under a small muted heading across both:
  **Go through again** [Didn't know · 4] [All · 23]; **Words you didn't know → My words** [Sort one by
  one] [Add all (4)] (with both bookmarks; or "All 4 are in My words"); then, for a topic or list you
  chose, [Remove from this page] across both, 8 apart. The list's name is said once, in the heading,
  so the buttons are short (they were "Sort unknown into My words", "Add unknown into My words";
  "Again:" pushed the first row in, the second had no label, and each button was its own width).
  The buttons keep to one line (6 px side padding, nowrap): 162 wide at a run's end at 390, 164 on
  the page, 261 on a wide screen, all 44 tall. Checked headless (scratch `grid_probe.py`) at 390 ×
  664 and 1280 × 800: Most used's grid, a topic's with Remove, the note after Add all, a run's end; no
  sideways scroll, no script errors.
- **Tidier, with icons** (2026-11-28, the user's screenshot: "the highlighting is a bit untidy with
  most words the same faded gray. all buttons should have icons here too"; offered ideas, the user
  said try it): Most used's bands show the one the row's named by (`vocabBand(…, current)`,
  `.vocab-band.current`) in ink and semibold, the others' names and counts muted (the counts were all
  ink). Each pair's heading is semibold; a hairline above each at first (the first too on a list's
  panel), till the user had the one between the two pairs taken out the same day, leaving only the
  dialog's, between Continue and the actions. The panel's buttons were in ink, not the
  ghost's grey, till the user asked for the grey back later that day. Every button has an icon (`VOCAB_ICONS`, `vocabIcon`, 18 px): Didn't know a circled
  arrow round with a cross, All the same without the cross, Select into list and Add all to list
  the bookmark, as elsewhere in the app (the user's call, the same day; a card stack and a
  bookmark-plus at first), Remove from vocabulary a circled minus,
  Stop going through again a square, New words and the row's Start / Continue a solid play, See an
  eye. Start / Continue / See are in the accent (text and outline), as the row's main action. The
  words' heading carries the count Add all's label lost, and no longer the list's name (the user's call, the
  same day): "9 words you didn't know" (the confirm still names the list).
  Checked headless (scratch `vpanel.py`) at 390 × 844, Dark and Light, Larger and Largest text: one
  line per button, no overflow.
- **The open row apart, the others roomier** (2026-11-28, the user's screenshot: the rows under an
  open one "look a bit cramped… don't look like they are separate from the expanded top 100 words
  section. Also the 3 highlighted continue buttons looks weird - perhaps only have it highlighted when
  the list is expanded"): the open row is a card of its own inside the panel (`.vocab-row.open`: 4 px
  in, a 1 px outline of the accent at 70 %, rounded 10, the hairlines either side dropped, its padding
  less by those 5 px so its contents line up with a closed row's). It was on the raised `--panel-2` at
  first, which the user didn't like ("makes the section look bad… Maybe try a highlighted border
  instead?"). Each row's line has 12 above and below (8 till then); Start /
  Continue / See are in the accent only in the open row (and One by one's Done), plain elsewhere.
  Checked headless (scratch `vrows.py`) at 390 × 844, Dark and Light,
  Most used open over two topics.
- **No count on a list's card** (2026-11-28, the user's call: "remove the 21/100 for each item - it
  uses space better given to the title and it isn't that useful"): a card's top line is the name and
  the ›; the bar under it shows how far, and the dialog's bands keep the numbers.
- **First run: a title, the steps as tabs, Back / Next pinned** (2026-11-28, the user's call, after
  trying it: "1. have some kind of title to let the user know that this is setup 2. be much more
  clear how many stages and what they are (maybe tabs at the top). 3. the next and back buttons
  should not jump around in y location from page to page"): **Set up Learn Thai**, "Three quick
  choices before you start.", then a switch of the three steps (`.setup-tabs`: a number in a circle
  and the name, the one shown lit and its number filled, `aria-current="step"`; any can be tapped)
  over the step's own heading (19, in place of "Welcome · step n of 3"). Back and Next are fixed to
  the screen's foot (`.setup-nav`: over the tab bar on a phone, in the page's column on a wide
  screen, a hairline above), both 48 tall and Next / Start 120 wide, so they're at one place on
  every step; the page keeps 84 px clear under its content. Checked headless (scratch `setup2.py`,
  `setup3.py`) at 390 × 844, 390 × 664 and 1280 × 800: Next at (258, 730) on all three steps at 844,
  (258, 550) at 664, (1013, 740) wide, Back at x 12 / 133; the tabs fit at Largest, no sideways
  scroll; no script errors.
- **First run: text size, theme and voice** (2026-11-28, the user's request: on a first visit, or
  after Start over, a wizard on Home, "they can change them live and see the results. recorded
  sounds do not start downloading immediately though, perhaps one sample… prompted to check if their
  browser handles Thai text to speech ok and be told the tradeoff of space usage… notified they can
  change later in settings"). Home shows `#setup-section` in place of its cards while
  `prefs.setupDone === false` (`renderSetup`, from `setView`): Welcome · step n of 3, then **Text
  size** (Settings' five, from its select), **Theme** (Settings' five, darkest first) and **Voice**
  (Recorded, recommended, with its space: each clip downloads the first time it plays and stays, a
  few MB a topic, up to about 350 MB for everything (`setupAllMb`, Download all's estimate); or the
  browser's voice: nothing to download, but Thai often poor, and "This browser has no Thai voice"
  when there's none (`thaiVoice`, redrawn on voiceschanged)). Each choice is saved and put on as it's
  tapped (applyTextSize, applyTheme), so the page is the preview, with a sample word card on the
  first two; on Voice a tap plays สวัสดีครับ in that voice, and Play a recording / Play the browser's
  Thai play either (`previewVoice`, whatever's set). "You can change these any time in Settings."
  under each; Back, Next, then Start, which sets `setupDone`, preloads the topic's audio and toasts
  the same. Nothing downloads meanwhile: `preloadDeckAudio` and `preloadVocabAudio` wait on
  `setupPending()`. The tabs still go elsewhere; Home shows the steps till Start. **Who sees it**
  (`noteFirstRun`, first in init): a store with nothing in it but Start over's audio prefs (a new
  install, or Start over) gets `setupDone: false`; one already in use, true, so nobody using the app
  sees it unasked. Checked headless (scratch `setup.py`, `startover.py`) at 390 × 844: a fresh store
  → the steps, Home's cards hidden, no clips fetched; Largest → --fs 1.3; Light → data-theme light;
  Voice: one clip fetched (สวัสดีครับ's) for Recorded, none for the browser's; Start → Home's cards,
  the toast, then the topic's 85 clips; the settings saved; a reload, and a store in use, no steps;
  Start over → the steps again; no script errors.
- **Vocabulary's head tidied** (2026-11-28, the user's screenshot: "the top of the vocabulary section
  is a bit weird"; offered three ideas, the user took two): "You know 52 words" is the page's heading
  (22, semibold, as a topic's name on Words), with a compact **＋ Add** at its right (`.vocab-head`;
  accent text, 44 tall, "Add another topic or list" for its label and tooltip), in place of the
  "＋ Another topic or list" card; Remove's confirm says "＋ Add". The phrases card is **Phrases from
  your words**, "16 ready · 107 one word short" (two lines at 390, not four; it was "Phrases from
  your known vocabulary", "16 with all words known · 107 with one word short", the user's wording
  of 2026-11-26), and the phrases page's title the same (it ran out at 390). Later that day (the
  user's call) the heading went to 19 (from 22) and the button to **＋ Add list**. Checked headless (scratch
  `vhead.py`) at 390 × 844, Dark and Light, Larger and Largest text: one row, the card two lines;
  ＋ Add opens the picker; no script errors.
- **Swipe to skip in Recognition and Type** (2026-11-28, the user's pick, though offered as not
  recommended: a swipe only skips): Cards' swipe (`bindCardSwipe`) works there too: left skips the
  card unanswered to the next (`advance`, as an answer does, cancelling a pending move on; it comes
  round again in its pass); right springs back, a stream having no card before. Browse is as it
  was. Checked headless (scratch `skipswipe.py`) at 390 × 844: Recognition and Type 140 px left →
  the next card, 140 right and 30 left nothing; Browse left → 2 / 25, right → 1 / 25; no script
  errors.
- **Swipe the dialog down to close, right to go back** (2026-11-28, the user's pick): the word
  dialog (a word's, phrase's, story's or Vocabulary list's) on a touch screen (`bindDialogSwipe`,
  touch events, as the body's pan-y would cancel a pointer's drag down). Down closes it when it's
  scrolled to its top (scrolled down, the drag scrolls); right goes back while ‹ shows. It follows
  the finger and acts past 80 px (DIALOG_SWIPE), or eases back. Not from the screen's left 24 px,
  where Safari's own back swipe starts. Checked headless (scratch `dlgswipe.py`, touch emulation) at
  390 × 844 and 520 tall: a phrase, one of its words, 40 px right nothing, 150 right → back to the
  phrase, left nothing, 50 down nothing, 160 down → closed; a story scrolled 120 → a drag down
  scrolls it, at its top → closed; no script errors.
- **Swipe Time's clock** (2026-11-28, the user's pick): on Explore a drag across the clock moves the
  time 5 minutes each 30 px (`bindTimeSwipe`, TIME_SWIPE), left later and right earlier (as Cards'
  left is next), the hands following as it goes, the time said once on letting go; a drag up or down
  scrolls. The ‹ › and arrow keys are as they were; the Quiz's clock doesn't move. Checked headless
  (scratch `timeswipe.py`) at 390 × 844: 95 px left 2:45 → 3 pm, 65 px right → 2:50, 20 px nothing;
  no script errors.
- **Swipe in Recall** (2026-11-28, the user's pick from a list of places to swipe): once the card's
  turned over, right is Easy, left Very Hard (`bindYesNoSwipe` on `#review-card`, `gradeCurrent(3 or
  1)`); Hard stays a button. Before the turn it doesn't move (a drag there ends in a tap, which turns
  it, as before). It lights on its faces, which have the background; `gradeCurrent` puts a swiped
  card back at once (not eased back from off the side). `bindYesNoSwipe` now adds `.swiping` while
  it follows the finger (no easing, as Cards' `.card` has one). **Fixed on the way:** a card moved
  by a swipe, Recall's or Browse's (bindCardSwipe), flattened its turn, so a turned card showed both
  faces, one mirrored; `.card` is now `transform-style: preserve-3d`. Checked headless (scratch
  `recswipe.py`, `browseswipe.py`) at 390 × 844 with mouse drags: turned, right → graded and the
  next word, left the same, a short drag nothing; a turned Browse card mid-swipe shows its back
  only; no script errors.
- **Swipe Yes / No in a Vocabulary run** (2026-11-28, the user's call: "when navigating through the
  list of words, we should allow swiping for yes / no actions"): the card swipes as One by one's
  does: right Yes, left No, following the finger and tilting, green or red past 80 px (PS_SWIPE),
  then off that way and answered (`answerVocab`); short of it, it springs back; a vertical drag
  still scrolls (touch-action: pan-y); reduced motion answers without the flight. One by one's swipe
  is now `bindYesNoSwipe(card, { can, answer, alive })`, used by both; `renderVocabRun` puts the
  card back for the next word. The No / Yes buttons and keys are as they were. Checked headless
  (scratch `vswipe.py`, `psswipe.py`) at 390 × 844 with mouse drags: right → Yes and the next word,
  left → No, a 40 px drag nothing (back in place), Undo; One by one's left and right still record
  No and Yes; no script errors.
- **A Stories topic's buttons where Words' are on a wider screen** (2026-11-28, the user's call: "the
  Add all to list, select into list and read all buttons appear in a different location to Words And
  Phrases. Words and Phrases is correct"): they were under the topic button, at the head of the list,
  44 tall; above 600 wide `renderReadingList` now puts `storyTopicActions` in the bar
  (`#reading-bar-right`, beside `.wordlist-bar-right`), at the bar's button size (15 px, 6 / 10
  padding; Read all at least 130, Add all's bookmark Words' 1.05em), so they're at Words' x and
  widths to the pixel, level with the topic button. A phone keeps them at the list's head (where they
  already matched Words'); the layout's change moves them (`PHONE_LAYOUT`'s listener). A new check in
  `web_checks` (What lines up). Checked headless (scratch `bar.py`, `bar2.py`) at 1280 and 900 wide:
  Words 737 / 878 / 1029, widths 129 / 139 / 130, and Stories the same; Read all plays, Add all asks
  then turns to All in list; at 390 they're in the list, none in the bar; no script errors.
- **One page width** (2026-11-28, the user's call: "On web it is a bit jarring navigating from Words
  -> Phrases -> Stories -> Vocabulary as Stories and Vocab have narrower pages"): `--page-width`
  (1000, on `:root`) for Words' and Phrases' list (`.wordlist`), Stories (`.reading`, 760 till then),
  Vocabulary (`.vocab`, 560), Time (`.time`, 560), Dictionary and Alphabet; then Home (`.home`, 760;
  the user's call, the same day). A run's card and its No /
  Yes, and Time's grids, stretch to it. Checked headless (scratch `wide.py`) at 1280 × 800: all seven
  at 133–1133; no script errors. The phone layout is unchanged (each was full width there already).
- **50 at a time by topic too** (2026-11-28, the user's call: "only load the first 50 then have a
  button that loads 50 more at the bottom (other sections have buttons like these - e.g. stories)"):
  the tree shows at most `state.vocabPhraseShown` phrases (`vocabPhraseTree(list, row, limit)`), then
  stops (the heads after it too, and a head with nothing shown under it), and Show 50 more · 104 left
  (`#vocab-phrase-more`, as shortest-first had) follows on. With no open phrase past the limit,
  every closed head stays. Expand all / Collapse all and the two kinds start at 50 again; opening a
  single category or topic doesn't. An open topic showed whole till then. Checked headless (scratch
  `vphr.py`) at 390 × 844: One word short, Expand all → 50 and "Show 50 more · 104 left" → 100 →
  154 (the button gone) → Collapse all → the 15 heads; no script errors.
- **Expand all / Collapse all on Phrases from your known vocabulary** (2026-11-28, the user's call:
  "it should have an expand all button somewhere sensible (not at the same place as select into list
  and add all to list)"): plain text with a double chevron at the tree's right, on a line of its own
  just over it (`.vocab-phrase-tree-bar`, the page's 14 gap taken back to 2 either side), so it reads
  as the tree's, apart from the bookmark buttons. It opens every category and topic in the tree
  (`vocabPhraseTreeKeys`, the keys `vocabPhraseTree` uses, into `state.vocabPhraseOpen`), then says
  Collapse all, which closes them; hidden when sorted shortest first or with nothing to open. Checked
  headless (scratch `vphr.py`) at 390 × 844, Dark: 10 categories → Expand all → 31 heads and 39
  phrases → Collapse all → 10; on One word short it said Expand all, as its topics weren't all open (what's open is shared); no script errors.
- **A card a list, its dialog with the rest** (2026-11-28, the user's call, after the open row tried a
  raised background and then an accent outline: "nah that is messy too… I think this needs to look
  more like the stories section. We see each item in a separated list. when we click on one it pops
  up a dialog box with the full thing. We can move the '+ Another topic or list' to the top of the
  page for now, just under the phrases bit"): the page's lists are cards 8 apart, as Stories' rows are
  (`.vocab-row`: its name, known/total and a ›, its bar, and a plain Start / Continue / See; the
  accent outline on hover and while its dialog is open). The rest of the card opens its dialog
  (`showVocabPop`, in the story dialog: `popEnter`, `showWordModal`): its name, every band (the one
  it's named by in ink and semibold; a topic's one, "All 44"), the pass's line, Start / Continue /
  See across it in the accent, then `vocabActions` (Again, the words you didn't know, Remove). The
  open row (`state.vocabOpen`, `toggleVocabRow`, `.vocab-row-more`) is gone. The dialog is drawn
  again after each change (`renderVocabHome`, `{ refresh }`, so Back's history isn't added to); Start
  and the Again buttons close it (`startVocabRun`), as Remove does once confirmed. ＋ Another topic or
  list is a card of its own under the phrases (index.html), not the lists' panel's foot. Checked
  headless (scratch `vpop.py`) at 390 × 844, Dark and Light: the page, Most used's dialog, Add all
  (the dialog stays, "All 9 are in My words"), Continue (the dialog shut, the run on), a topic's
  dialog, Remove (shut, its card gone); no script errors.
- **＋ New list under an add's Change** (2026-11-28, the user's call: "I should have the option in
  the list selecter to create a new list. This is true for all 'Add all to list' and 'select into
  list' buttons in the app"): every Add all asks through `confirmDialog({ change })`, whose lists
  dialog now has ＋ New list too (`openListChooser`'s `newName`, in place of `noNew`). Its name is
  asked in the confirm dialog itself (askListName), so the add's confirm steps aside: its state held
  (the promise, Don't ask again's tick), then shown again (`show()`) with the new list chosen ("Add to
  'Food words'?", "Add 9"); a cancelled name brings it back unchanged, the focus on Change. Select
  into list's Change (One by one) had ＋ New list already. Checked headless (scratch `newlist.py`) at
  390 × 844, Vocabulary's Add all: cancel the name → the confirm back, then closes; make "Food words"
  → its 9 words added; One by one's Change still offers it; no script errors.
- **Remove from vocabulary** (the user's wording, the same evening): the button, its confirm ("Remove
  'Greetings & Politeness' from vocabulary?") and its toast, for "Remove from this page".
- **Phrases from your known vocabulary, not clickable at 0** (the user's call, the same evening: "if
  there are 0 then this should not even be clickable"): with none in either list (all sorted), the row
  still says "0 with all words known · 0 with one word short" but is disabled, without its ›, and
  doesn't light on hover (`renderPhrasePanel`; `.vocab-phrase-link:disabled`, its text kept in the
  ink colour). Hidden, as before, when there are no such phrases at all. Checked headless (scratch
  `panel_probe.py`) at 390 × 664 and 1280 × 800: 16 · 99 clickable; both Add all'd, then 0 · 0,
  disabled, a tap staying on the page; no script errors.
- **Done ends a pass** (2026-11-26, the user's call: after Done, the row "should not say 'Stop going
    through again'… they have already stopped. Just make it display the two buttons as before"):
    `leaveVocabRun` drops it, its answers kept, so the row has Didn't know · 3 and All · 22 again
    rather than the pause above (Continue on with the pass, Stop going through again); that code
    stays for a pass saved before. A plain run still pauses (Continue). Checked headless (scratch
    `pass_probe.py`) at 390 × 664 and 1280 × 800: Didn't know · 4, a Yes, Done → Didn't know · 3,
    All · 22, no pass saved; All, then Done at once → the same; a plain run's Done → Continue.
  - **Undo** puts back the answer before (and its time), not "unanswered", so in a pass the word is
    due again. It replaced the end's **Go through again**, which cleared the list's answers after a
    confirm (`againVocab`, gone).
  - Clear vocabulary forgets the times and passes too. Answers from before have no time and count as
    old: every pass covers them.
  - Checked (scratch `vocab_again_probe.py`) at 390 × 664 and 1280 × 800: five answered (Y N Y N Y);
    Didn't know · 2 asked ฉัน then จะ; Yes and Undo (back to No); Done mid-pass and the panel's "1 of 2
    left" and Stop row; Continue to its end ("You know 1 of them now", New words · 5,121, Didn't
    know · 1, All · 5); All · 5 through to "You know 4 of the 5"; New words back to word 6; Stop; no
    script errors, no scroll.
- **Topics of phrases left out** (the user's call, the same day: "Small Talk: Questions are phrases
  and should not be in this vocab section… exclude based on a new flag"): a topic can be
  `phrases: true` (decks.json), and Vocabulary's picker leaves those out (`pickerModel`), a group's or
  category's All skips their cards and counts without them (`vocabSource`, `pickerHead`), and a run
  of one started before drops off the page. Cards are still per topic: a word in a phrase topic
  and a word topic is still there through the word topic, and through Most used.
  - **The 40 flagged**, chosen by hand from two measures (the share of cards that are phrases by
    `isPhrase`, and of English glosses that read as something said: a question, a request, "I…"),
    as either alone misleads (Colors is 75% "phrases" by `isPhrase`, สีแดง being two words; Question
    Words read as questions): Conversation's Small Talk (both), Plans & Invitations, Saying No,
    Staying Vague, Opinions & Reactions, Everyday Responses, Phone Calls & Messages, Spoken Chunks:
    Orders and Linking; Survival Phrases, Catching Up & Good Wishes, Pronouns in Practice, Asking
    About Words, Doctor Talk (both), Reporting a Crime (both), Negotiation & Bargaining, Ordering &
    Paying, Business: Meeting Phrases and Customer Service; the four Sentence Patterns and
    Classifiers: This One, How Many & Each; Telling the Time (three), Saying the Date, How Long &
    How Long Ago; the four Idioms & Proverbs, Southern: Idioms, Tone Chants, Isan: Phrases and
    Southern: Phrases.
  - **Left as words, mixed:** Northern: Phrases & People (half greetings, half family words), Spoken
    Chunks: Reactions and Time & Amounts (ทุกอย่าง, อีกครั้ง), Greetings & Politeness, Hotels: Rooms
    & Problems, Signs & Notices, Medicine: Reading the Label. **Then split for real** the same day
    (next section): no topic is mixed now.
  - Checked (scratch `vocab_phrases_probe.py`, 1280 × 800): Small Talk, Sentence Patterns, Idioms and
    Telling the Time not found in Vocabulary's picker; Conversation 2 topics, All 32 (230 in the
    normal picker, which still lists all 12); Classifiers 4 topics; a recent Small Talk run gone from
    the page; Conversation's All run (1 / 32); no script errors.
- **Checked** headless (scratch `vocab_probe.py`, `vocab_bar_probe.py`) at 390 × 664, 763 and 844
  (text 1.3 at 844) and 1280 × 800: no scroll on a run (664: card 68–470, Undo's row 480–524, the
  answers 534–590, the bar at 608), no sideways scroll; Yes, No, Undo and the keys; the word dialog;
  a topic run through to its end, its long phrases shrunk to fit (ทำดีได้ดี ทำชั่วได้ชั่ว at 36 px);
  the page's counts and Home's line after; the bar at 640, 768 and 1024; no script errors.
  check_layout.py's bar check now expects Vocabulary in More's list (not run).
- **Next, offered:** a quick estimate past what's answered (about 20 words from each frequency band,
  scaled up); a Known switch in the word dialog and ticks on List's rows; words held in Recall
  counting; the No words handed to a list for Cards.

## Word lists and phrases: a real split (2026-11-14)

The user's call, after the phrases flag: "we should have a real split. topics should either be word
lists or phrases. please rejig them to be so". Every topic (not Thai Script's, which are about the
script, nor the stories) is now all words or all phrases: 493 word lists and 47 of phrases, 19 of
them new. No card was changed or lost: 264 moved, 34 left a topic where the very same card stays
in another of its kind, and where the copy left lacked a note, it took the leaving card's (เที่ยง's
"Never สิบสองโมง", เชิญ's, ยินดี's, เที่ยงคืน's; เรียกรถพยาบาล's into Calling for Help's).

- **Which is which** (`tools/topic_kinds.py`, its docstring): a **word** is what you'd look up as a
  word: one word, a compound (สีแดง, ห้องเตียงเดี่ยว), a doubled word (เรื่อย ๆ), a "to …" verb or
  collocation (สั่งอาหาร), a set chunk working as one word (อาจจะ, ยังไม่, ใช่ไหม, ไม่เป็นไร, ก็ได้),
  or a one-word reply (ใช่, โอเค, ฮัลโหล). A **phrase** is said as a whole and built from words: a
  sentence, question, request, greeting or reply (ขอบคุณมาก, สบายดีไหม, ใช่เลย), a sign (ห้ามเข้า), a
  time, date, duration or counted noun (หกโมงเช้า, สองชั่วโมง, หนังสือเล่มนี้), an idiom or saying.
  A guess from each card (its `words` or a space, and an English gloss that reads as said) was
  checked by hand where it misfiled one (364 cards in 110 topics); the decisions are the tool's
  WORDS and PHRASES, so `report` stays quiet about them. ขโมย "thief!" is a phrase (the shout; a story
  uses it), ไม่เป็นไร "no thanks" too; ก็ได้ a word, so Spoken 161–180 keeps it.
- **Where the odd ones went:** into a topic of their kind on the same theme with room (Greetings &
  Politeness' ขอบคุณมาก, ยินดีที่ได้รู้จัก, สบายดีไหม, เป็นไงบ้าง to Survival Phrases, and its new words
  from Catching Up; Small Talk: Questions took the questions from Weather, Hobbies, Work, Dating and
  Music; the karma sayings went to Idioms & Proverbs: Wisdom), or a new topic beside the one they
  left. Four topics kept their kind by what they're for though their count said otherwise: Phone
  Calls & Messages, Southern: Idioms, Business: Meeting Phrases and Customer Service (phrases). Two
  changed kind: Spoken Chunks: Linking What You Say and Ordering & Paying are words now.
- **The new topics** (by where they sit):
  - Words: Time Words: Dates, Hours & How Long (24); Conversation: Everyday Words (13); Phone Calls
    & Messages: Words (9); Southern: Greetings, Questions & Particles (11); Southern: Words in the
    Idioms (11); Idioms & Proverbs: Words in Wisdom & People (14) and in Work & Talk (15); Business:
    Meeting & Service Words (22); Doctor Talk: Words (6).
  - Phrases: Northern: Phrases (5); Feelings & Compliments: Phrases (10); Etiquette: Phrases (6);
    Ordering Food: Phrases (12); Home: Phrases (4); At 7-Eleven: Phrases (8); Shops & Services:
    Phrases (13); Getting Around: Phrases (9); Hotels & Sightseeing: Phrases (13); Business: Polite
    Phrases (4).
  - Renamed: Northern: Phrases & People is Northern: Polite Words & People; Email & Formal Phrases is
    Email & Formal Writing.
- **Done by** a one-off script (the moves as a plan: each source topic's destination, the new
  topics, the kinds), checked with a dry run first; a first write was undone when a check showed
  21 card versions (mostly notes) would be lost, and the script changed to keep them. Then:
  audit_decks.py (0 errors), stories.py sync (72 story cards took the notes) and check (0 problems),
  topic_kinds.py report ("Every topic is all words or all phrases"), frequency.py and spelling.mjs
  (unchanged), gen_audio.py (every clip already there). In the app (scratch `split_probe.py`): Time
  Words opens with its 24 cards, the picker lists the new topics, Vocabulary's lists none of phrases;
  no script errors.

## The phrase dialog, and the dialog's ‹ (2026-11-22)

The user's next feature: phrases a part of the app as words and letters are, starting with a dialog
of their own. A phrase had the word dialog, which left out what a phrase needs: its note (398 of the
660 have one: an idiom's "Lit. …", a pattern's "Verb + ได้ = can", Saying No's "Means: I'm not
coming") wasn't shown, its words weren't told apart (602 list them in `words`), and Tones gave every
syllable's rule and the whole table (30 syllables for the longest).

- **Which cards** (`isPhraseCard`): a card in a topic of phrases (`phrases: true`; every topic is
  one kind since the split), not `isPhrase`'s guess, which takes สีแดง for one. Not a Time card or a
  letter. `showWordPop` hands a phrase to `showPhrasePop`, so every way in opens it: a Topics row's
  transliteration or English (its Thai still opens its words one by one), a card's back, a story's
  word, Vocabulary.
- **Top to bottom** (`showPhrasePop`), in the word dialog's frame:
  - **The phrase, large** (44 px × the text size, against the word's 64), wrapping; past two lines it
    shrinks, to 28 px at the least (`fitPopPhrase`; the longest, a Tone Chants definition, takes four
    lines at 28). **A tap on a word opens that word**, which says it (the user: "open or say it… both
    are sensible… open sounds cool, let's try it and see how it feels"). It stays one piece of text,
    as the word dialog's, so the Tones can light a syllable's letters; the tapped letter (`partAt`)
    finds its word from where each word is in the Thai (in order, nothing but spaces between: checked
    over all 624 with words). A phrase with no words (ช้าๆ ได้พร้าเล่มงาม, the chants) plays on a tap.
  - **Add to Cards and Play.** No Spell: a sentence spelt aloud isn't something you'd use.
  - **The note.**
  - **Word by word** (`phraseWordList`): each word in order, a repeated one again (read down, they
    give a saying's literal sense: enter, town, eye, squint, must, squint, eye, follow), with its
    transliteration over its meaning; the columns line up across rows (CSS subgrid). A tap opens it.
  - **Tones, the strip only** (`toneSection(…, { stripOnly: true })`; the user: "strip only. user can
    get the details from the word pages"): smaller syllables (52 wide, not 76), each word's kept
    together so a line breaks between words; a tap says the syllable and lights its letters; nothing
    picked to start.
  - **In stories**, as the word dialog's (it already matched a phrase as a run of words; 609 of the
    660 are in a story).
  - **Topic** (or Topics, for the 20 in two): each opens the topic on the List with the phrase lit
    (`showWordInTopic`).
- **The dialog's ‹** (`popEnter`, `popBack`), at the head's left: phrase → word, letter → word and
  the rest each took the last one's place with no way back. Each view that fills the frame (word,
  phrase, letter, vowel, tone, mark) says how to show itself again; going on to another keeps the
  one left with how far down it was scrolled, and ‹ or Backspace goes back to it, without saying it
  again (`popSay`) and scrolled where it was. Closing forgets them. The user: "the back button will
  come in handy in other places in the app".
- **Two changes after trying it** (the same day, the user's calls):
  - **A mouse over a word in the big phrase lights it** in the accent, as a word on a Topics row
    does. By the CSS Custom Highlight API (`::highlight(pop-word-hover)`, Firefox 140+, Safari 17.2+,
    Chromium 105+), so the phrase stays one piece of text; the word is found as a tap's is, with a
    short reach (6 px), once a frame. Only for a mouse; cleared when the dialog shows something else
    or closes.
  - **A phrase row's Thai on the List opens the phrase dialog**, as its transliteration and English
    do ("the same as English and transliteration do"); its words are a tap away in there. Word gaps
    still show in it. A word topic's card of several words (สีแดง, สวัสดีครับ: 1,018 of them) still
    opens its words one by one.
  - Checked (scratch `phrase_hover_probe.py`, 1280 × 800): the mouse over ว่าง lights ว่าง, over
    ไม่ค่อย that, off it nothing, and a tap's word dialog and closing clear it; the accent drawn
    (screenshot); Saying No's first row's Thai opens ไม่ค่อยว่าง's dialog; Colors' สี แดง still opens
    สี; no script errors.
- **The word dialog's Topic section** (the same day, the user's request: "a Topics section at the end
  of the word dialog, similar to phrases"): `topicsSection`, the phrase dialog's, under In stories.
  Every topic the word is in, Thai Script's too (a word there is a rule's example, and the topic
  shows the rule): at most six (มา), 7,674 words in one, so no Show more. Not the stories (In stories
  has them); none for a letter or a time. Checked (scratch `word_topics_probe.py`, 390 × 664 and
  1280 × 800): มา's six, Spoken 1–20 opening on the List with มา lit; ว่าง from ไม่ค่อยว่าง's Word by
  word with its one topic, and ‹ back to the phrase; no script errors.
- **‹ more prominent** (the same day, the user's call): it was the muted ‹ glyph, like ✕; it's now a
  raised round button, 44 × 44, `--panel-2` with a `--control-border` ring and a bold chevron (SVG,
  stroke 2.6) in `--ink`, the accent on hover. Checked (scratch `back_button_probe.py`) in Dark and
  Light at 390 × 664 and 1280 × 800: in the head's padding (no taller head), no script errors.
- **Word by word's rows get Add to Cards, Play and a bigger ›** (the same day, the user's request:
  "add play and 'save word' icons to each word row… make the navigate to word > more prominent too,
  to match the size"): the Topics rows' 🔁 and speaker and a chevron, each 50 × 50 (`.pw-actions`).
  With 150 px of buttons, the lined-up columns (Thai | transliteration over meaning, subgrid) left the
  meaning 100 px on a phone, so the Thai and its transliteration share a line and the meaning goes
  under (`.pw-open`, still opening the word). Checked (scratch `word_rows_probe.py`) at 390 × 664
  (text Larger and 1.3) and 1280 × 800: rows 71–79 tall, the text 194 wide on a phone, no sideways
  scroll; 🔁 on เมือง adds it (✓, the toast) and again takes it out; › on หลิ่ว opens it and ‹ comes
  back; no script errors.
- **Next, offered and put off** (the user: "we can defer any work… until we get the basic dialog
  working nicely"): an **In phrases** section in the word dialog (the phrases that use it, from
  `words`), as the letter dialog lists words that start with it; a Phrases page beside the
  Dictionary; each word lit as the phrase plays (`tools/word_timings.py` covers story lines only).
- **Checked** headless (scratch `phrase_dialog_probe.py`, `phrase_dialog_big_probe.py`) at 390 × 664
  (text Larger and 1.3) and 1280 × 800: ไม่ค่อยว่าง from its row (note, two words, three syllables,
  one story line, its topic); a tap on ว่าง in the big phrase opens ว่าง with ‹, and ‹ comes back
  (no ‹ then); a Word by word row and Backspace back, scrolled where it was (213); the topic link
  (the List on Saying No, the row lit); เข้าเมืองตาหลิ่วต้องหลิ่วตาตาม on two lines, eight rows, หลิ่ว
  tapped; ช้าๆ ได้พร้าเล่มงาม with no words; the longest chant; a verb still on the word dialog; a
  card's back; the letter ก → ก็ → ‹ ก; no sideways scroll, no script errors. No layout check (inside
  the dialog's scrolling body; nothing outside it moved).

## My Stories: story lists on Read, and a search over every story (2026-11-22)

The user's request: save the app's stories to lists of your own, "several, like word lists"; not
stories of your own ("no saving outside stories for now"). On Read only, not the topic picker ("the
navigation for this app is getting cumbersome - we can revisit later"). Of the improvements offered
with it (read marks, how much of a story you know, its level on the row, a search over every story,
saving a sentence), only the search for now.

- **The lists:** `store.storyLists`, `[{ id, name, stories: [story id…] }]`, as `store.lists` is for
  words; shown newest first; a story gone from the data is left out quietly. In the backup with the
  rest; its summary counts them ("2 lists, 1 story list, …").
- **Saving:** a bookmark on every story's row (`storySaveButton`), left of the ›; on the open story,
  Read moves left of it (on a phone, Read and the bookmark go under the title and description, which
  beside them had 140 px). Three states as a word's 🔁: filled in ✓'s green when it's in the list it
  saves to, an outline with a dot when it's in another, an outline. It saves to the **target**
  (`prefs.storyTargetId`): the list last opened on My Stories, made, or chosen with "Save new stories
  there too"; with no list yet, it makes **My stories**. The toast, as a word's: "✓ Saved "Grandma's
  Maybe" to 'My stories'" with **Change**, "Removed … from '…'" with **Move**; both open the words'
  "Put … in" dialog, now for either (`openMoveWords(…, STORY_LISTS)`: the lists, the counts in
  stories, its own tick-box line). Nothing is redrawn on a change (`storyListsChanged` repaints the
  bookmarks and counts), so a story being read carries on; one taken out of the list on show stays,
  faded, to save again ("✓ Re-added", without Change), as a word taken out of its list's page does.
- **Read's switch, Topic | My Stories** (`.reading-mode`, `setReadingMine`, `prefs.readingMine`),
  over the list: Topic is Read as it was. **My Stories** (`renderMyStories`) is your lists, each a
  heading (its name, how many stories, a ›) that opens it, one at a time (`prefs.storyListOpen`; the
  target when none chosen), its stories under it, 10 a page, then **Rename list** and **Delete list**
  (its stories stay on Read); **＋ New list** at the end. Opening a list makes it the target, so its
  stories' bookmarks are filled. With no lists, how to save one, and ＋ New list. Read all reads the
  open list.
- **Search over every story** (`listedStories`): it found only the topic's (or list's) stories. Now
  the topic's (on My Stories, your lists') matches come first, under "In Saying No Without Saying No ·
  1" (or "In your lists"), then every other story's under "Other stories · 46" ("All stories" when
  the first part is empty), 10 a page as before; Read all reads them all.
- **Checked** headless (scratch `my_stories_probe.py`, `my_stories_big_probe.py`) at 390 × 664 (text
  Larger and 1.3) and 1280 × 800: My Stories empty; two saved from Saying No (My stories made, the
  toast); Change → ＋ New list "Isan" (moved, the row's bookmark then an outline with a dot); a third
  saved to My stories still; My Stories with both lists, My stories open; Isan opened (the target),
  its story taken out (faded, 0 stories, Move) and put back (Re-added); a story opened in a list (the
  phone's Read and bookmark under the text, the text 312 wide); Rename to Favourites; "boss" on My
  Stories (In your lists · 1, Other stories · 46) and on Topic (In Saying No… · 1); no match; the
  mode kept over a reload; Read all opening the list's first; Delete Isan; no sideways scroll, no
  script errors. No layout check (nothing that lines up moved; the switch is new, under the bar).

## The picker by kind: Words | Phrases | Stories; phrase lists (2026-11-22)

The user's question: "what are the implications of making My Phrases… so that phrases and word lists
get separated out". Offered with where it gets awkward (Add all on a choice holding both kinds, Add
words, the lists you have, four tabs), the user asked whether keeping phrases apart from words in
Topics would solve it; it does for categories and groups, and the other two places (a story list's
cards, Thai Script's Tone Chants) were offered fixes. The user: "go ahead with Words | Phrases |
Stories. I agree with your suggestions", and phrases already in word lists "add them in My Phrases".

- **The picker's tabs are kinds** (Topics | My Words | My Stories until now): **Words** shows your word
  lists ("Your word lists", ＋ New list), then the word topics ("Topics"); **Phrases** your phrase lists,
  then the topics of phrases ("Topics of phrases"), in the same categories and groups; **Stories** your
  story lists. A search covers the tab's lists, topics and cards of its kind (`wordSearch`'s `keep`).
  It opens on the current choice's kind. Vocabulary's picker has only Words; Add words (or phrases)
  only the list's kind ("Pick a topic or list, then add its phrases to 'My phrases'"). A section of
  lists is left out when empty, but for the plain picker's offer to make one.
- **A category's or group's All is one kind:** `cat:` and `group:` its word topics, `pcat:` and
  `pgroup:` its topics of phrases ("Conversation · all 9 phrase topics", 155 phrases; Words'
  Conversation 5 topics, 70 words). 16 of the 25 categories and 12 of the 64 groups held both.
  `scope.phrases` says a choice holds phrases (`scopeKind`).
- **Phrase lists** are kept with the word lists (`store.lists`), marked `kind: 'phrases'`, so a
  list's page, Rename, Delete, Change and Move work for both. Each kind has its own target
  (`prefs.targetListId`, `prefs.phraseTargetId`; `targetList(kind)`). A card's bookmark goes by its
  kind (`keyKind`: `isPhraseCard`): a phrase to My phrases, its words (Word by word's rows) to My
  words; the toasts say which, and Change offers lists of that kind ("Add new phrases there too").
  Add all, Add words / Add phrases, the empty texts, Cards' empty message and the adding bar ("Adding
  phrases to …") say phrases for a choice of phrases. Vocabulary's phrase lists add to My phrases.
  Read on a phrase list shows the stories with any of its phrases (the word lists' rule, a quarter of
  a story's words, would find almost none). The backup's summary counts them apart.
- **Phrases in word lists moved** (`migratePhraseLists`, once, `store.phraseListsMoved`): every word
  list's phrases into one list, My phrases, in their order; progress is per card, so untouched.
- **A story list's List and Cards** are its stories' words only, not their phrases (291 stories have
  some), so its Add all is words.
- **Tone Chants isn't a topic of phrases** any more (decks.json): its chants are script drills, and the
  word dialog's full rule for each syllable suits กา ก่า ก้า ก๊า ก๋า better than the phrase dialog's
  strip; Thai Script is all words. topic_kinds.py still finds every topic one kind; audit 0 errors.
- Checked headless (scratch `kinds_probe.py`, `kinds_shot.py`) at 390 × 664 (text Larger and 1.3) and
  1280 × 800, from a word list holding ไป, ข้าว and ไม่ค่อยว่าง: ไม่ค่อยว่าง moved to My phrases; the
  tabs and sections; Phrases' Conversation All (155) → Add all, 154 to My phrases; Words' Conversation
  (70); a phrase's bookmark to My phrases and its word's to My words; My phrases on List (＋ Add
  phrases, its picker Phrases only), Cards and Read (Next Time); a story list's rows no phrases; "busy"
  finding ยุ่ง on Words and ไม่ค่อยว่าง on Phrases; Tone Chants in the word dialog; Vocabulary's picker
  Words only; no script errors.

## Words, Phrases and Stories as sections; Dictionary and Time in More (2026-11-22)

The user's call: "The Words section is getting too cumbersome. Let's split Words, Phrases, Stories
into main sections, at the level of Alphabet | Words ... move Dictionary and Time into More... for
now". The topic picker's three tabs (the section above) became three sections, each with List | Cards
| Read; the picker shows the section's kind and has no tabs.
- **The tabs:** a phone's bar is **Alphabet, Words, Phrases, Stories, More**; More's list **Home,
  Dictionary, Time, Vocabulary, Settings**. A wider screen has **Alphabet, Words, Phrases, Stories,
  Vocabulary, More**, and More is a tab there too now: a list under it of Dictionary and Time (the
  `.more-phone` rows are left out: Home is the corner's, Settings ⚙; `moreRows`, `openMore` places
  it). Its tab is lit on either page. Home's cards: Alphabet, Words, then **Phrases** and **Stories**
  side by side, Dictionary and Time, Vocabulary. Phrases' icon is a speech bubble, Stories' Read's
  open book. With six tabs the icons go under 900 px wide (700 before) and under 760 the tabs and the
  bar are tighter, so ⚙ stays on screen down to 601 (measured: it was off by up to 107 px at 620–850).
- **Each section keeps its own** choice (`state.kindScopes`, `prefs.scopes`), page (`prefs.pages`;
  Words and Phrases open on List, Stories on Read), Cards (place, mode, Recall stream: the engines
  `useSection` already kept for the Alphabet, one per kind now, the List page's cards with them) and
  Add words in progress (`state.kindAdding`). `state.kind` is the section showing (or last shown;
  `prefs.kind`), and `state.currentDeckId` its choice: `setView(view, { section: kind })` swaps them
  in (`switchKind`) before the engine. Cards' mode and direction are shared prefs, as before, so a
  section's first visit starts in the last one used. Going to another section stops List's Read all
  and Read's.
- **The picker** (`renderPickerHead`; its tabs and `pickPickerTab` gone, back the same day as Topics |
  My Words, the section below): Words your word lists, then
  the word topics; Phrases your phrase lists, then the topics of phrases; **Stories your story lists,
  then "Stories by topic"**: the word topics, each picking the stories that use its words (Read's
  rule, as Words' Read has), so Stories has stories without a list of your own. Its rows leave out
  the words-known bars and counts, its All has no number (the choice is of stories), and a search
  finds lists and topics but no words. Vocabulary's picker is words; Add words (or phrases) the
  list's kind, as before.
- **Read first on Stories' switch** (Read | List | Cards; CSS `order` on `data-kind="stories"`).
  Words and Phrases keep Read (the stories using a topic's words, or a phrase list's phrases); a
  word topic in Stories shows the same stories.
- **Going to a topic** from a word's Topics (or a search hit) opens it in Words, or in Phrases for a
  topic of phrases (`showWordInTopic`).
- **The first start after this** (`startScopes`): each section takes the old shared choice
  (`prefs.currentDeckId`) if it's of its kind, else its first topic; Stories your first story list,
  else Words' topic. `prefs.studyPage` becomes Words' page.
- **check_layout.py** knows the new tabs (`go`: a page by its tab, or through More) and the bar's
  check is the new one. Not run (the user's call: only when asked).
- Checked headless (scratch `sections_probe.py`, `sections_probe2.py`, `sections_fit.py`) at 390 ×
  664 (text Larger and 1.3) and 1280 × 800, and the wide bar at 601–1000: the bar and More's rows;
  Words' Cards two cards on, kept through Phrases and Stories (3 / 24); Phrases' and Stories' pickers;
  a topic in Stories (Food & Eating, 100 stories) and its List; a phrase's word's topic opening Words;
  Dictionary from More (More lit); each section's choice and page over a reload; Home's Stories card;
  Stories with no lists (Greetings' stories, the picker's "None yet"), a new story list and its
  Delete; Add words in Words, kept through a visit to Phrases, then Done; Add phrases; Vocabulary's
  picker; a story's word to its topic in Words; no script errors, no sideways scroll.

## Alphabet in More, Vocabulary on the bar (2026-11-27)

The user's call: "Move alphabet into More... after Home, before Dictionary. Move Vocabulary to the
main area after stories".
- **The tabs:** a phone's bar is **Words, Phrases, Stories, Vocabulary, More**; More's list **Home,
  Alphabet, Dictionary, Time, Settings**. A wider screen has **Words, Phrases, Stories, Vocabulary,
  More**, More's list there **Alphabet, Dictionary, Time** (Alphabet's row isn't `.more-phone`).
  The Vocabulary tab lost `.tab-vocab`, which hid it on a phone; its `.more-phone` row went. More is
  lit on the Alphabet's pages (`markMore`, from the rows), its Cards page too (`pageNow`).
- Home's cards are as they were (Alphabet first): not asked.
- **check_layout.py**'s bar check is the new order (not run: only when asked).
- Checked headless (scratch `tabs_probe.py`) at 390 × 664, 430 × 844, 620 × 800 and 1280 × 800:
  the bar and More's list as above, no label clipped (76 wide a tab at 390), Alphabet from More opens
  it with More lit, the Vocabulary tab lit on Vocabulary, ⚙ on screen at 620; no script errors.

## Phrases in the Dictionary (2026-11-27)

The user's call: "now that [phrases] are [first class], I think we should add phrases to the search
results and browsing in dictionary... go ahead with all of them, mixed in. use the app's definition".
The Dictionary had been words only since 2026-10-12, by `isPhrase`'s guess (several `words`, or a
space), which also left out 968 word-topic cards (สีแดง, สวัสดีครับ, ไม่เป็นไร, ลูกคนเดียว,
สองพันห้าร้อย).
- **What's in:** every card `buildDictionary` took before, plus the 645 of the topics of phrases and
  those 968: still not Thai Script, stories' copies or self-counting classifiers. Phrases file as
  words do (first consonant; English by each meaning's headword) and sit among them; a phrase's row
  opens the phrase dialog (`wordRow`, `isPhraseCard`), the word-topic ones the word dialog split by
  word, as on a List page.
- **Counts:** a letter's tooltip says "356 words · 22 phrases" (`dictCount`, by `isPhraseCard`),
  or just one when there are none of the other. Its heading said so too, for an hour: the user then
  had the heading go when browsing (2026-11-27: "remove the 'ท ทหาร · 356 words · 22 phrases' bit at
  the top"), so a letter's page has ‹ All letters alone over the table; a search keeps "12 matches".
  Checked headless at 390 × 664 (ท and English L: no heading, ‹ All letters; searches' counts kept). The search box's label and Thai |
  English's tooltips say words and phrases.
- **The Alphabet's letter dialog:** "Words that start with ก" stays words (it leaves out
  `isPhraseCard`s); its "All N in the Dictionary" counts everything under the letter.
- `isPhrase` stays: Vocabulary goes by it.
- Checked headless (scratch `dict_probe.py`) at 390 × 664 and 1280 × 800: ท "356 words · 22
  phrases" with ทำอะไรอยู่ in it; "long time no see" finds ไม่ได้เจอกันนาน, whose Thai opens the
  phrase dialog; "red" 110 matches with สีแดง; สวัสดีครับ found; English L "457 words · 15 phrases"
  with "long time no see"; no sideways scroll, no script errors.

## A list's Add words goes One by one (2026-11-27)

The user's request: "when in My Phrases or My words and you click 'Add words' or 'Add phrases', after
you select a topic or my phrases/words list you should have the same 'select' wizard used by the
vocabulary section. The dialog should differ very slightly in that you can't change the list the
words are being selected into. Once the wizard is closed, the user is dropped back at their list".
- **The way:** Add words (or the empty Cards' Add words) opens the picker as before (`openAddWords`,
  pickerFor 'add'); a topic or list picked there now opens One by one's dialog (`sortIntoList` →
  `openSort(kind, queue, { listId })`) over the list's own page, rather than showing the topic on the
  List page with its 🔁 adding and the "Adding words to" bar.
- **Its queue:** the choice's cards of the list's kind not in the list yet, in the choice's order,
  each with its topic over it (`scope.deckOf`). None left: a toast, "All of 'Greetings & Politeness'
  is in 'Food words' already", and the picker closes.
- **The dialog** is Vocabulary's ("Add to 'Food words'? 1 of 25", the card, No and Add, the swipe,
  Undo, keys, the end's Done) without **Change** (`#ps-change` hidden): each Add goes into that list
  at once (`changeList`), Undo takes it out. It doesn't touch `wordChoices` or `phraseChoices`, so
  nothing said here hides a word or phrase in Vocabulary. The last answer's ✓ Added / ✗ Not added now
  comes from the answer itself (`history[].yes`), in both uses.
- **Closed** (✕, Esc): the list's page, its new words in it (`freshListCards`), at its top.
- **No end page** (the same day, the user's call: "no need for the 'All 20 gone through [Done]' at
  the end - once the last selection has been made just go back to the original list"): the last
  answer closes it, with a toast, "✓ 7 phrases added to 'Chat phrases'" (or "0 words added…").
  Vocabulary's own use keeps its end page. Checked headless (scratch `addsort_end.py`) at 390 × 664:
  all 25 of Greetings & Politeness answered → Food words with its 16, the toast; the same for 11
  phrases (7 added); no script errors.
- The old way's code stays for a word search's hit in that picker (`showWordInTopic` still opens the
  topic with the bar and Done, `doneAdding`).
- Checked headless (scratch `addsort_probe.py`) at 390 × 664 and 1280 × 800, a word list "Food words"
  and a phrase list "Chat phrases": Add words → Greetings & Politeness → "Add to 'Food words'? 1 of
  25", no Change; Add, No, Add, Undo (1 in the list); ✕ → the list with สวัสดี, no bar; the same for
  phrases from Catching Up & Good Wishes (1 of 11); no choices saved; no script errors.

## A story list's Add stories (2026-11-27)

The user's request: an empty story list's page was "a lot more bare then Phrases or Words. There is
no 'Add stories' button. I think for consistency we should have an add stories wizard".
- **The button:** **＋ Add stories** across the top of a story list's Read page, over its stories, or
  over "Nothing in 'My stories' yet. Add stories from a topic, or save one with its bookmark." when
  empty (`storyAddButton`, `.story-add`, 44 tall). It makes the list the target (`setStoryTarget`).
- **The picker** (`openDeckPicker({ addTo, stories: true })`, `state.addToStories`, `addToName`):
  "Add stories to 'My stories'", "Pick a topic, then add its stories to 'My stories'"; Topics is
  Stories by topic, My Stories your other story lists (not this one; no ＋ New list), as on Read.
- **One by one** (`sortStoriesIntoList` → `openSort('stories', [{ story }], { listId })`): the
  topic's stories as Read lists them (best matches first) or the other list's, not in this one yet.
  The card: the story's group (its level: Easy…), title, what it's about, its first line in Thai and
  English, ▶ (the first line, said as it shows; P or a tap on the card too). Add puts it in the list
  at once (`changeStoryList`), Undo takes it out; no Change. The last answer closes it, with a toast
  ("✓ 9 stories added to 'My stories'"), back on the list (`renderReadingList`). None to go
  through: a toast ("All of … is in … already", or "No stories for … yet").
- **Read all beside it** (the same day, the user's call: "a 'Read all' button as well to match the
  Words and Phrases pages"; Stories' Read all, for any choice, went on 2026-11-22): on a story list
  with stories, Add stories and **Read all** share the row (`storyListBar`), on a phone as a word
  list's do (253 and 105 wide, 44 tall, 16 px: measured against Words' at 390). Read all reads the
  list's stories in turn in the story dialog, as Read reads one (`readStories` with every id;
  `storyReading.all` marks such a run, kept over a pause); while it runs it's **■ Stop**
  (`paintStoryReadAll`, from `markStoryButtons`), and the dialog's Read pauses and carries on as
  before; closing the dialog ends it. Settings → Reading's Loop goes back to the list's first. Not on
  an empty list. Checked headless (scratch `readall_probe.py`) at 390 × 664 and 1280 × 800: the
  row's sizes; Read all → the first story open, Read ❚❚ Pause, the button ■ Stop; closing → Read all;
  Stop → Read all; an empty list with Add stories alone (366 wide); no script errors. (Headless
  plays no sound, so going on to the next story wasn't watched: that's the old Read all's loop.)
- **The top as a word list's** (the same day, the user's call: "Make the top layout the same on
  Stories as Words and Phrases... [add phrases] [read all] / title / [Rename] [delete..]"): Add stories
  and Read all, the list's name (`.wordlist-deck-name` > `.wordlist-title`), then Rename and Delete
  list (`.list-actions`, moved from under the stories; `.story-list-actions` gone), then the stories
  or the empty line (`storyListHead`). Measured headless (scratch `storyhead_probe.py`) against a word
  list at 390 × 664: every one of the five at the same place and size (the buttons at 76, the name
  at 132, Rename and Delete at 171). At 1280 × 800 the order's the same, but a word list's Add words
  and Read all sit in the top bar, right, and Stories' in a row over its 760 column, so the name is 4
  higher there; no script errors.
- Checked headless (scratch `addstories_probe.py`) at 390 × 664 and 1280 × 800: an empty My stories
  (the button 366 × 44 at 390); the picker's title and line, My Stories listing only Isan; Greetings
  & Politeness → "Add to 'My stories'? 1 of 19", Old Friends' card; Add, No, Add, Undo (1 saved); P;
  the other 18 answered → the list with 9 and the toast; no sideways scroll, no script errors.

## Settings' wording up to date (2026-11-28)

The user asked "Are all the settings still relevant in the settings section?"; every one still does
something but App → Dev features (no page uses its `dev` class now: kept for now, the user's call),
and five were worded for how the app used to be. Changed ("just the five wording points please"):
- The headings **Cards** → **Flashcards** and **Reading** → **Stories**, as the pages are named.
- List → Your lists' words: "…here and in Flashcards" (was Cards).
- List → Confirm Add all / Remove all: "every item shown" (was word: they ask on Phrases, Stories and
  Vocabulary too).
- Vocabulary: **Phrases from your words** (was "…from your known vocabulary"), as the page has it.
- Display → Text size: "Text across the app." (was "Cards, word lists, the topic picker and settings.").
Checked headless (scratch `sett.py`): the headings read Display | Audio | Writing | List | Flashcards |
Stories | Vocabulary | App | Reset, the new lines there; no script errors.

## Home's lines one shape (2026-11-28)

The user's call: "review each of the sentences on the home page to see if the section sentence can be
improved. They should be consistent and simple". They were three shapes (a description, an
instruction for Vocabulary, a fragment with no full stop for the Dictionary) and some ran long. Now
each is what's there, then what you do with it, with a full stop:
- Words: "Words by topic, with flashcards and your own lists." (was "…to study with flashcards and
  save to lists of your own.")
- Phrases: "Everyday phrases and sayings, with flashcards and your own lists." (was "…each with its
  words one by one.")
- Stories: "Short stories to read and listen to, with your own lists." (was "…to read and hear, by
  topic, and your own lists of them.")
- Vocabulary: "The most used words, to mark the ones you know."; with some known, "You know 53 words.
  Mark more, most used first." (renderHomeVocab; was "Go through…")
- Alphabet: unchanged, "Consonants, vowels and tones, with flashcards and writing practice."
- Dictionary: "Every word and phrase, to search in Thai, English or transliteration." (was "Browse or
  search in Thai, English or transliteration", no full stop)
- Time: "Telling the time in Thai, with a quiz." (", the everyday way," dropped)
Checked headless (scratch `home.py`) at 390 × 844 (Larger and Largest text) and 1280 × 800: two lines
a card on a phone at Larger, the Alphabet's three at Largest; no script errors.

## The list pages' title centred (2026-11-28)

The user's call: "can you center the title on the lists pages. only the title, not description etc.":
`.wordlist-title` is `text-align: center`, so a topic's or list's name on Words' and Phrases' List
page, and on Stories (a topic's or a story list's), is centred over the page; the description under it
(`.wordlist-desc`), the `about` text and everything else stay left. Checked headless (scratch
`centre.py`) at 390 × 844 and 1280 × 800: the title's gaps left and right equal (57 / 57, 362 / 362)
on Words and Stories, the description starting at the left; no script errors.

## Lists' buttons over their name, Select into first, the other-list dot grey (2026-11-28)

The user's calls, together:
- "When viewing a user list in My Words, My Phrases or My Stories, the list title should come after
  the add/move/remove/read all buttons - this is more similar to how topics are displayed. also
  currently stories does not list the topic title - I think it should, although it doesn't need the
  tagline": a word or phrase list's `#list-actions` is now before `#wordlist-deck-name` in index.html;
  a story list's head is its buttons then its name (storyListHead); a Stories topic shows its name
  (storyTitle, the same `.wordlist-deck-name` / `.wordlist-title`, no description) under its buttons on
  a phone, at the head of the list on a wider screen, where the buttons are in the bar.
- "throughout the app pages 'select into list' button should come before 'add all to list'": Words'
  and Phrases' bar (`#wordlist-select` before `#wordlist-add-all`) and a Stories topic's
  (storyTopicActions; its Add all is `.story-add-all` now, which the bar's bigger-bookmark rule names,
  as it was the first child). Vocabulary's panel and phrases page had it that way already.
- "the luminous green dot you can see on an item in a list when it is saved in a list which is not
  the current selection list should not be luminous green - please change it to be just normal grey,
  same as the bookmark icon": `.row-review.elsewhere::after` and `.story-save.elsewhere::after` are
  `--muted`, the bookmark's colour.
Checked headless (scratch `listhead.py`, `listhead2.py`, `storytopic.py`) at 390 × 844 and 1280 × 800:
My words' and My stories' buttons at 76 and their name at 184 on a phone (213 / 269, 153 / 209 wide);
Words' bar and a Stories topic's: Select into list | Add all to list | Read all; the Stories topic's
name under its buttons on a phone, over the stories wide; both dots rgb(147, 160, 179), --muted; no
script errors.

## Classifiers, a section of its own (2026-11-29)

The user's calls: a classifier section (offered among "what else could this app have"); "flashcards
would be a good way to learn these too"; then "I would like a new classifier section for now, not
something bolted on top of existing sections"; the everyday set first; the list checked on the web;
and "can't you build it now while waiting for the results?"

- **Where:** a page, `classifiers` (`renderClf`, `#clf-section`), in More after the Alphabet (a grid
  icon with a +; after Dictionary for its first hours), and a Home card (the user's call, the same
  day: "link from home page"): "The words for counting people, animals and things, with flashcards
  and a quiz." Home keeps the menu's order: the Alphabet and Classifiers side by side (the Alphabet's
  card was across both columns till then), then Dictionary and Time, as before. Checked headless at
  390 × 664 and 1280 × 800: the cards (on a wide screen 492 wide, a row each pair), the card opening
  the page with More lit, More's order.
- **Its bar, as the Alphabet's** (the user's call, the same day: "Rather than Explore | Cards | Quiz…
  a category picker for the section - just now Everyday and More Classifiers - with small List |
  Flashcards | Quiz next to it, more like the Words/Phrases/Stories/Alphabet sections"; for a few hours
  it had its own Explore | Cards | Quiz row, and Everyday | All under it for Cards and Quiz): the shared
  bar (`.deck-picker-bar`) shows on the page. The topic button says the set, **Everyday** (tier 1, 16)
  or **More classifiers** (tier 2, 12), or one classifier ("Bottles of"), with the page's icon
  (`PAGE_ICONS.classifiers`); `prefs.clfSet` ('everyday', 'more', 'clf:' + its Thai).
- **The set, a tree in the topic dialog** (the user's call, the same day: "make the menu options a
  tree, like Words/Phrases/Stories topics - e.g. everyday has people, bottles of etc. as
  subcategories"; for an hour the button opened a small menu of the two sets, as the Alphabet's): the
  button opens the topic dialog (`openClfPicker` → `openDeckPicker({ clf: true })`, `pickerFor` 'clf',
  `renderClfPicker`), "Choose classifiers", without Topics | My Words (`#review-by` hidden). Its sets
  are categories (Everyday · 16 classifiers, More classifiers · 12), each with **All 63** / **All 28**,
  the one chosen open (`state.clfPickerOpen`); their classifiers are topics' rows, in English only
  (the user's call, the same day: "no thai on the classifiers subsections - just Everyday -> people,
  pieces, bottles of"; for an hour the Thai and its translit led): what it counts ("People", "Bottles
  of"), its first three nouns ("teachers, students, doctors…"), how many nouns. The button says the
  same when one is chosen. A row picks that classifier
  alone (List opens it); All the set (`pickClfSet`). The search finds a classifier by its Thai,
  translit, what it counts or a noun ("bottle": ขวด); Enter picks the first. One classifier's Quiz
  takes its wrong answers from the classifier's tier, not the set (which has none to offer). Beside it **List | Flashcards | Quiz**
  (`.clf-switch`, `prefs.clfPage` list / flashcards / quiz), an icon and its name, laid out with the
  study and Alphabet switches (on a wide screen centred on its own row; on a phone beside the button,
  50 / 73 / 50 wide). All three pages show the set; a new set closes List's open classifiers and starts
  Flashcards and Quiz afresh. On a wide screen the button sits at
  the bar's left (107) and the page at 133, as on the Alphabet's page.
- **The data:** `data/classifiers.json`, built by **tools/classifiers.py** from
  **tools/specs/classifiers-2026-11-29.json** (the newest spec): 28 classifiers (16 everyday, 12 more)
  and 91 nouns. Each noun has the number it's shown with (two to ten: หนึ่ง moves after the
  classifier, a step for later), its English as counted ("three cars"), the counted phrase (รถสามคัน,
  its translit joined from the cards'), and any alternative and note (ช้อน: also อัน, casually). The
  builder checks every classifier, noun and alternative has a card (each opens the word dialog, and
  its recording is the card's), no noun is under two classifiers, and each phrase is noun + number +
  classifier. In sw.js's SHELL (cache v24), fetched on the first visit (`loadClf`).
- **Audio:** gen_audio records each counted phrase (`CLASSIFIERS`), keyed under 'th' as a card's Thai:
  85 new (one, ผมสามเส้น, since unused).
- **List's heading** (the user's call, the same day: "when I choose people - People should be a
  heading, like in Words/Phrases/Stories. People/khon should also be a list item, like any other";
  one classifier showed as its card, open, its head only closing it): the set's name over the page
  (`#clf-title`, Words' `.wordlist-title`): People, Everyday. **One classifier** is a list as a topic's
  (`.clf-one`): its own row first (`clfClassifierRow`: its Thai, which opens it, "classifier: people",
  its translit and ▶), then its nouns' rows.
- **List:** a set's classifiers, each a card (its Thai, translit, what
  it counts, ▸) opening to its nouns (`state.clfOpen`): the noun and its English, the counted phrase
  with ▶ and its translit, the alternative and note. Every Thai word opens its dialog (`clfWord`). Its
  search box went the same day (the user's call: "remove the search from the classifier item list
  page - keep it in the picker only"); the topic dialog's finds a classifier by a noun.
- **Flashcards** (`state.clfStream`, `store.clfCards`: noun Thai -> { box, due }): the front "Which
  classifier?", the noun (said) with ▶, its translit and English; Show (or a tap on the card, Space)
  turns it: the classifier in the accent, the counted phrase (said) with ▶, its translit and English,
  the alternative and note. **Again** (1): box 0, back 3 cards later; **Hard** (2): due still, back 7
  later; **Easy** (3): a box on (`CLF_DAYS` 0, 1, 3, 7, 16, 35 days), out till due. Picked as Recall
  picks: those coming back first, then due ones (lowest box), a new one every 4th (`CLF_NEW_EVERY`),
  new ones in the list's order. Over it "63 new · 0 due · 0 learnt"; with nothing new or due, "All done
  for now" and Keep going (the soonest due).
- **Quiz** (`state.clfQuiz`): "three pairs of socks", ถุงเท้าสาม___, four classifiers in two rows
  (keys 1–4); answered, the blank filled, the phrase said with its translit (and an alternative), then
  the next after the usual pause, as Time's Quiz. A miss comes back 3 questions later. "2 of 3 right".
  Wrong answers: for food and drink the other containers (`CLF_CONTAINERS`: แก้ว, ขวด, จาน, ชาม), for
  anything else never a container (the first try offered ชาม, จาน, แก้ว for socks).
- **The web check:** three agents, a third of the list each, against the Royal Institute's
  classifier list (legacy.orst.go.th, page 641), Thai and English Wiktionary and real usage. None of
  the pairings was wrong. Applied: ตำรวจ's นาย note (women officers too; news uses it); แปรงสีฟัน's
  ด้าม isn't "the formal" one (the dictionaries give อัน; packs say ด้าม); ไม้บรรทัด also เล่ม; กรรไกร
  casually อัน or ด้าม; ตู้ also ตู้ itself; notes on ชา (hot tea is ถ้วย), น้ำ (say น้ำเปล่า), เบียร์ (cans
  are กระป๋อง), food and drink counted by their container (a takeaway box กล่อง, a cup ถ้วย), one shoe,
  sock or chopstick ข้าง, a whole cake ก้อน, a whole pizza ถาด. From the third: notes on ไข่ (ใบ, sometimes
  ลูก), ปากกา (ด้าม standard; แท่ง casual, and right for pencils), กุญแจ (strictly ลูกกุญแจ; a padlock ลูก or
  ตัว), ขนมปัง (a loaf ก้อน), ดอกไม้ (a bunch ช่อ), กุหลาบ (often without ดอก), ถนน (เส้น day to day, สาย
  formal); ละคร "dramas (TV or stage)", นิทาน "tales". ผมสามเส้น (three hairs) dropped: out of context ผม
  reads as "I", and ผมหงอกสามเส้น isn't noun + number + classifier. Not applied, as the agents couldn't
  back them: แอร์ also ตัว, planes also เครื่อง, a flag on its pole คัน.
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/clf_probe.py`) at 390 × 664 and
  1280 × 800: the bar (Everyday, the three pages), the dialog (its two sets, 16 rows open, no tabs),
  "bottle" finding ขวด, ขวด picked (the button, its two nouns, a Quiz of four), All 63, Escape, Words'
  dialog after (its tabs back), More classifiers' 12 (ฟอง … สาย);
  Everyday's 16; คัน opened (รถสามคัน…); "umbrella" found under คัน; Flashcards' counts, front and back,
  Again bringing ครู back three cards later, the answers kept; Quiz's question, answer and score;
  leaving for Vocabulary (Words' topic back on the button, the switch hidden); no sideways scroll, no
  script errors.

## The quizzes' answers as wide as their card (2026-11-29)

The user's screenshot of Classifiers' Quiz on a wide screen: "looks screwy on web". The four answers
(`.learn-pills`, max-width 900) stopped 100 short of the question's card (1,000 wide). Time's Quiz had
the same. `:is(.clf-answers, .time-answers) { max-width: none; }`: both now span their card (at 1458 ×
750, 222–1222 each); a phone's as before (12–378). Checked headless; no script errors.

## Updates that couldn't install, and a version line that didn't move (2026-11-29)

The user's report: on the iPhone, after many pushes, Check for updates "always says: A new version is
downloaded… This version is from 20 Nov at 22:23". Then, the same evening: "the app has been updating,
I've been seeing the changes - it is just the message that seemed wrong". So installs weren't failing:
the cause was the version line reading an old leftover cache, and the check's false "downloaded" (the
weak/strong ETags, and "updated" said without a takeover). The install changes below are kept as a
safety net, not the fix. Three faults:
- **A new worker that couldn't install kept the old version for good, and the check said otherwise.**
  sw.js's install stored every file with one `addAll`; if that threw (on a phone short of room the new
  set, ~17 MB, can't sit beside the old one, the saved audio besides), the install failed and the old
  worker stayed, each launch trying again. checkForUpdate waited 20 s for the new one to take over and
  said "downloaded" whether it had or not.
  - Now the install doesn't fail: on an error it deletes the older versions' copies and tries again,
    and failing that stores what it can one by one (a file it hasn't comes from the network,
    cacheFirst), then takes over. The error is kept in the `learnthai-meta` cache (`noteInstall`).
  - checkForUpdate says "updated" only on `controllerchange` (30 s), else "A new version is out, but it
    couldn't be installed on this device." A check that fetched a newer set but couldn't store it (the
    worker's `check-update`) says that too, not "Couldn't reach the server".
- **The version line read the wrong cache.** appVersionText took the first `learnthai-shell-` cache the
  browser listed. It asks the worker in charge now (`version` message): its own cache's app.js
  Last-Modified, and the last install's failure. With one, the line says "The last update couldn't be
  saved on this device (QuotaExceededError…). Reset app files fetches it afresh; your progress, lists and
  audio stay." and **Reset app files** shows (`resetAppFiles`: the worker unregistered, the
  `learnthai-shell-` caches and `learnthai-meta` deleted, a reload; localStorage and the audio's IndexedDB
  untouched).
- **A check could report a new version when there wasn't one.** GitHub Pages' CDN sends a file's ETag
  weak (W/"…", gzipped) from some edges and strong ("…") from others; `versionOf` drops the W/. Seen
  headless against the live site: the third of three checks said "downloaded" with nothing pushed.
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/upd/upd_local.py`, with
  `upd/flaky_server.py` on :8766 serving a changed sw.js and a missing file on demand): a normal check
  ("latest", the date); a broken build's check (taken over, "couldn't be saved… (TypeError)", Reset
  shown, still so after a reload); Reset with the file back (reinstalled, Reset hidden, "latest"); no
  script errors. The iPhone itself can't be tested from here.

## Closing a word opened from a classifier goes back to the classifier (2026-11-29)

The user's report: on Classifiers, a classifier's dialog → a word (an example's noun, or The word) →
closing the word went to the classifier list, not back to the classifier's dialog. `showClfPop` entered
the dialog without `{ home: true }`, so `closeWordPop` found no home page under the word and shut the
lot (the story bug of 2026-11-28 again). Now it passes it, as a story's, a phrase's and a letter's do;
so does Vocabulary's list dialog (`showVocabPop`), the one other page that didn't (nothing opens over
it yet, but it is a dialog in its own right). At the user's request, CLAUDE.md now says to check where
every way out of a dialog lands. Checked headless (`~/snap/chromium/common/learnthai-shots-out/
clfclose_probe.py`) at 390 × 664 and 1280 × 800: คน's dialog → ครู → ✕, Escape and the backdrop each back
on "classifier: people", then ✕ closed; no script errors.

## Most used: no letters, vowels or numbers (2026-11-29)

The user's call: "sara oo appeared in the top 500 list - we should not have letters and vowels in here,
nor numbers if they are in there". tools/frequency.py took any Thai with a card, and Thai Script's
topics card every letter (ก "g — chicken") and vowel (โอ "oo — long, like 'go'…"), which the subtitles
rank (โอ at 184, ห at 269); the number cards too (หนึ่ง 144, สอง 159).

- **Left out now** (`card_words`): a letter or a vowel, a Thai whose cards are all in Thai Script and
  either one letter or glossed as a sound (`SOUND_GLOSS`, "oo — …", "g — …"); and a number, a Thai with
  a number card (`NUMBER_GLOSS`, "2 — two", "1,000,000 — million"), whatever else it means (พัน "to wrap"
  and ร้อย "to thread" go with them). A real word carded only in Thai Script stays: นา, คา, ทา, ไล่, ห่าง,
  ไหว ("mid tone — stuck" is a tone and a meaning, not a sound).
- 113 left the list (6,850 → 6,737; 6,515 without slang): the 44 consonants and the vowels, หนึ่ง to
  เก้าสิบเก้า, ร้อย, พัน, หมื่น, แสน, ล้าน, พันล้าน, ศูนย์.
- **A word carded both ways** (ช้า ๆ and ช้าๆ) took whichever spelling a set gave last, so it changed
  between runs; it's the spaced one now, every time (ช้า ๆ, เบา ๆ, จริง ๆ). Vocabulary keeps answers by
  the Thai, so an answer to เบาๆ from before reads as unanswered under เบา ๆ.
- Answers already given to the words that left stay in store.known (they count in "You know N words" if
  Yes); they're just not asked any more. Checked headless at 390 × 664: Most used's dialog (All 6,515),
  no script errors.

## Classifiers: formal, royal, religious and specialist, under their own heading (2026-11-29)

The user's call: "add the formal, royal, religious or specialist classifiers - they can be separated
out in categories. user does not need to use them if he/she doesn't want to".

- **32 more** (103 → 135 classifiers, 216 → 248 nouns), in four categories marked `special` in the
  spec (the builder passes `categories` through whole):
  - **Royal & religious:** พระองค์ (kings, senior royals and the Buddha), ช้าง (royal elephants:
    ช้างเผือกสามช้าง), กัณฑ์ (sermons), จบ (complete recitations: นะโมสามจบ), ไตร (sets of monk's robes),
    ผูก (bundles of palm-leaf scripture).
  - **Formal & official:** ประการ, มาตรา (sections of a law), คดี, ตำแหน่ง (ตำแหน่งว่าง), อัตรา (posts in job
    adverts), ประเด็น, หน่วย (units of electricity).
  - **Farming & land:** ไร่, งาน, ตารางวา (one ไร่ = 4 งาน = 400 ตารางวา = 1,600 m²), เกวียน (a measure of
    paddy, 2,000 litres; a tonne in the trade), ถัง (20 litres), กระสอบ, กอ, ทะลาย, หน่อ, ฟ่อน, โขลง.
  - **Crafts, music & sets:** เถา (tiffin carriers, graded sets of pots), พับ (bolts of cloth), สำรับ (decks
    of cards), ปึก, ตั้ง, มัด, ราง (Thai xylophones), เลา (flutes, pipes).
- **The picker:** after Measures & money, a heading, **Formal & specialist** ("For reading, ceremonies
  and trades: there if you want them.", `.clf-picker-head`), then the four. **Quiz:** a specialist
  classifier is never a wrong answer to an ordinary question (its fallback leaves `special` categories
  out); a specialist question takes its own category's first, then any. Everyday is unchanged.
- **Cards:** two new topics after Kinds, Times & Measures: **Classifiers: Royal, Religious & Formal**
  (`classifiers-royal-formal`, 13) and **Classifiers: Farming, Crafts & Old Measures**
  (`classifiers-farming-crafts`, 19), each card's note its first example. Twelve classifiers had no card
  at all (กัณฑ์, ไตร, เกวียน, กอ, ทะลาย, หน่อ, ฟ่อน, โขลง, เถา, สำรับ, ปึก, เลา). Nouns that had none, as word
  cards: เทศน์ and นะโม (Religion: Merit, Karma & Faiths), คัมภีร์ใบลาน (Temples, Beliefs & Spirits),
  ผ้าไตร (Life Events: Death, Funerals & Ordination), ช้างเผือก (Royal Language: Ceremony & Address),
  ปิ่นโต and ฟืน (Kitchen: Equipment); ตำแหน่งว่าง and ระนาดเอก stood in for two others. The audit's "no
  Thai script in a card's English" caught two descriptions (เกวียน's, เลา's), now English only.
- **The web check** (two agents, mostly the Royal Institute dictionary by POST, which gave ten of the
  exact phrases as its own examples; Silpa magazine on elephants): one wrong, บทสวดสามจบ (จบ counts
  complete recitations, so นะโมสามจบ, "the Namo, recited three times"; the บทสวด card became นะโม). Changed:
  พระองค์'s description; "three bundles of palm-leaf scripture", "three sections of a law" (with
  แก้กฎหมายสามมาตรา); descriptions for เกวียน, กอ, ทะลาย, เถา (sets, not vines), ปึก, ราง, เลา; notes on ช้าง
  (the news also writes เชือก; the official term ช้างสำคัญ), กัณฑ์เทศน์, ผ้าไตร at กฐิน, ฟ่อน (straw is
  ฟางสามฟ่อน), โขลง (only elephants), a ถัง of rice about 15 kg, electricity about four baht a unit.
- Data: audit_decks (0 errors), stories.py sync and check (0 problems), spelling.mjs (new parts),
  gen_audio (102 new).
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/sp_probe.py` and the four probes) at
  390 × 664 and 1280 × 800: the picker's 18 rows and the heading; Royal & religious (6) and its Quiz;
  twelve Everyday questions offering no specialist classifier; no sideways scroll, no script errors.

## Classifiers: the gaps filled, 103 of them (2026-11-29)

The user asked "Are you sure you have the majority of classifiers anybody will ever need?"; checked
against the subtitle list (research/freq/subs_cardwords.tsv), the answer was no: อย่าง is rank 39,
แบบ 71, ชั้น 118, รอบ 411. Then: "yes, add them, check on the web, commit and push".

- **23 more** (80 → 103 classifiers, 181 → 216 nouns), and two new categories:
  - **Kinds & types** (after Things around the house): อย่าง, แบบ, ชนิด (formal: species, medicines,
    sports), ประเภท (formal: categories).
  - **Measures & money** (last): กิโล, ขีด (100 g), ลิตร, เมตร, บาท (money; a baht of gold, about 15.2 g).
    Units go where a classifier goes: ข้าวสารสองกิโล, หมูสองขีด.
  - Time & events: รอบ, นัด. Buildings & places: ชั้น (its phrase a description, which its English says:
    บ้านสองชั้น "a two-storey house"; the note counts the floors), จุด. People & groups: ทีม. Things
    around the house: ซี่, ตู้. Fruit, vegetables & flowers: กลีบ, พวง, พู, กระถาง. Food & drink: ถาด,
    หม้อ. Shopping & packaging: มวน.
  - Two nouns for classifiers already in: รูป's photos (รูปสามรูป) and ใบ's banknotes (ธนบัตรสองใบ).
- **Cards:** 22 had no classifier card (ชั้น's was in Monks, Films & More): a new topic, **Classifiers:
  Kinds, Times & Measures** (`classifiers-kinds-measures`, Grammar → Classifiers, after Monks, Films &
  More, 22 cards; each card's note its classifier's first example). พู and มวน had no card at all.
  Every noun had one; ทีมฟุตบอล didn't, so ทีม counts itself (ทีมสองทีม; the note has ทีมฟุตบอลสองทีม).
- **The web check** (two agents, against the Royal Institute dictionary, reached by POSTing to
  dictionary.orst.go.th/func_lookup.php with word, funcName=lookupWord and status=lookup, and both
  Wiktionaries): one wrong, ส้มสามพู: an orange's segments are กลีบ (ส้มสามกลีบ, under กลีบ), พู a durian's
  lobes ("two lobes of durian"). Moved: กีฬาสามประเภท reads as three event categories, so sports went to
  ชนิด (กีฬาสามชนิด) and ประเภท has สินค้าสามประเภท. Notes on what's said: ทางออกสามทาง at stations, ดูบอล
  สามนัด, ยาสองอย่าง, หนังฉายวันละสามรอบ, ตู้เสื้อผ้าสองหลัง, half a kilo ครึ่งกิโล or ห้าขีด, a quarter-baht of
  gold สลึง, plants out of pots ต้น, milk by the กล่อง or ขวด; descriptions for ใบ (banknotes), พวง, จุด.
- **Also fixed:** the last batch made the merged โหล card "dozen; (classifier) dozens", but a story
  (Saving for Old Age) kept "dozen" (stories.py check: "โหล::dozen is in no topic"). `stories.py sync`
  brought it in step.
- Data: audit_decks (0 errors), stories.py sync and check (0 problems), spelling.mjs, gen_audio (59 new).
  Counts by category: People & groups 9, Animals 3, Food & drink 12, Fruit, vegetables & flowers 14,
  Shopping & packaging 11, Shapes & materials 10, Things around the house 13, Kinds & types 4, Vehicles &
  machines 5, Buildings & places 5, Writing, music & study 6, Time & events 6, Measures & money 5;
  Everyday 16.
- Checked headless with the four probes at 390 × 664 and 1280 × 800: the picker's 14 rows, List,
  Flashcards (People & groups, 9), Quiz (three photos, two teams), Read all, the Quiz's fill; no
  sideways scroll, no script errors.

## Classifiers' Quiz fills a phone's screen (2026-11-29)

The user's call: "the classifiers quiz doesn't fit the page nicely like other sections / quiz. is there
anything we can do?" On a phone its card and answers stopped half way down (390 × 844: the answers'
foot at 461, the tab bar at 788). Now as Time's Quiz (mobile.css): while Quiz shows, the page is a
column down to the tab bar (`:has(.clf-quiz:not([hidden]))`, so List still scrolls as a page), the
answers at its foot 18 over the bar, the question's card (`.clf-q`) taking the height between, its
lines centred; the answers 72 tall at the least. A wide screen as it was. Checked headless at 390 ×
664, 763 and 844, 430 × 932 (the answers' foot 18 over the bar each time, nothing scrolling) and
1280 × 800; List's rows as before; no script errors.

## Classifiers: 80 of them, in categories (2026-11-29)

The user's request: "add a comprehensive list of classifiers, add any missing audio and organise into
categories for the picker… make it a large list, check on the web".

- **The list:** 28 → **80 classifiers, 181 nouns** (tools/specs/classifiers-2026-11-29.json; the
  builder writes data/classifiers.json). The 52 new: the 45 classifier cards Words' Grammar →
  Classifiers topics already had (ท่าน, นาย, ราย, รูป, องค์, ตน, เชือก, ถ้วย, ที่, คำ, ผล, หวี, หัว, กำ, ช่อ,
  ถุง, กล่อง, กระป๋อง, ห่อ, ซอง, แพ็ก, ลัง, แผง, หลอด, ก้อน, แท่ง, ดวง, กระบอก, เรือน, บาน, วง, ข้าง, ชุด, ขบวน,
  แห่ง, ตอน, เพลง, บท, ข้อ, ครั้ง, วัน, ปี, ชั่วโมง; not ชั้น, whose usual phrase, ตึกสิบชั้น, is "a ten-storey
  building", a description, nor ลักษณนาม, ประการ or นึง), and nine common ones with no card: ฝูง, คณะ
  (Classifiers: People, Animals & Objects, now 25), มื้อ, เที่ยว, ฝัก, เครือ (Food, Vehicles, Places &
  Time, 21), ม้วน, กอง (Shops, Packs & Bunches), and โหล, whose card there ("dozen") became "dozen;
  (classifier) dozens" rather than a second (the audit's duplicate). Every noun had a card already.
  ช่อ's and แท่ง's cards say "classifier for…": the builder now takes any card with "classifier" in
  its English in those topics.
- **A noun under more than one classifier** is allowed now (the builder's check went): กล้วย is สองหวี
  and สองเครือ, ไข่ สามฟอง, สองแผง and สองโหล, กาแฟ สองแก้ว, สองถ้วย and ห้าซอง (a list holds classifiers
  since the day before, so nothing keys on a noun). Quiz's wrong answers leave out every classifier that
  counts the noun anywhere in the data, as well as its alternative.
- **Categories** (the spec's `categories`, each classifier's `category`, checked by the builder): People
  & groups (8), Animals (3), Food & drink (10), Fruit, vegetables & flowers (10), Shopping & packaging
  (10), Shapes & materials (10), Things around the house (11), Vehicles & machines (5), Buildings &
  places (3), Writing, music & study (6), Time & events (4). Everyday stays (tier 1, the 16, across
  them); "More classifiers" (tier 2) went.
- **The picker:** Everyday, then a row a category (`clfSet` 'everyday' or 'cat:' + its id), each with a
  noun of each of its first four classifiers ("teachers, guests, soldiers, patients…"; the start of each
  description read "people, people (polite, …") and how many; its search as before ("bottle": Everyday
  and Food & drink, 1 each). Quiz's wrong answers come from the question's category first (the most
  useful near-misses: แก้ว, ถ้วย, ขวด for a drink; คัน, ลำ, เที่ยว for "two phones"), then Everyday,
  then any; `CLF_CONTAINERS` went with it.
- **The web check:** three agents, a third each, against Thai Wiktionary, the Royal Institute
  dictionary (dictionary.orst.go.th, reached by one of them) and real usage. None of the 91 pairings was
  wrong; applied: alternatives and notes on what's said day to day (คน for soldiers and clients, องค์ for
  monks, ตัว for giants and ghosts, แก้ว for coffee, ชาม for a big bowl of soup, ลูก for cabbages, ดวง for
  eyes, โรง for schools), contrasts worth knowing (a clove กลีบ, a whole pizza ถาด, a tray of eggs 30, one
  egg ฟอง, pills เม็ด, a cigarette มวน, ice cubes ก้อน, an empty can ใบ, one plate ใบ, one sofa ตัว, a
  carriage ตู้, a bus itself คัน, a whole drama เรื่อง), descriptions (นาย formal; ราย, องค์, กำ, กระบอก, ลัง),
  น้ำดื่ม for packs and cases of water, "cases of beer", "two hours". วัน, ปี, ชั่วโมง are marked as units of
  time. Dropped: เที่ยวบินสองเที่ยว (Thais say สองเที่ยวบิน).
- Data: audit_decks (0 errors), stories.py check (0 problems), spelling.mjs, gen_audio (97 new clips:
  the counted phrases, the new cards' English).
- Checked headless with the probes (clf_lists_probe.py, fc_probe.py, ra_probe.py) at 390 × 664 and
  1280 × 800: the picker's 12 rows, Everyday's 16 and its lists, People & groups' Flashcards (8), Quiz,
  Read all; no sideways scroll, no script errors.

## Classifiers' Flashcards: the Flashcards page, its cards shared with Words (2026-11-29)

The user's calls: "flashcards in classifiers - can you think about how it can use the same layout and
features as Alphabet/Words/Phrases"; offered a card a classifier (A) or a card a noun pairing (B, a
new direction), and shared or separate progress: "go with A, share progress".

- **A section of the Flashcards page, as the Alphabet's:** `OWN_SECTIONS` (alphabet, classifiers),
  `ownSection()`; Classifiers' switch's **Flashcards** is `setView('flashcards', { section:
  'classifiers' })` (`goClfPage`), List and Quiz its own page. Every hook the Alphabet had takes it:
  `flashScope` (`clfFlashScope`), `loadCards`, `reviewPool` (Recall: every card of the set, nothing to
  add first), `distractorPool` (the set's, or with fewer than four every classifier's), `pageNow`
  (More lit), `setView`'s section rules, its own mode and direction (`SECTION_PREFS`: `clfOrderMode`,
  `clfDirection`), the topic button (its set, `openClfPicker`; a new set reloads the cards), the bar
  (`.clf-switch` beside the button; the study switch hidden, as for the Alphabet). Browse, Recognition,
  Recall and Type, Thai → English, English → Thai and Listen, swipes, spelling: all of them.
- **The cards are Words' Grammar → Classifiers cards** (`(classifier)` in their English; each
  classifier's `card` in data/classifiers.json, written by tools/classifiers.py, which errors on one
  missing), so their progress is theirs: grading คน on Classifiers moves `คน::(classifier) people` on
  Words' topic too. สาย had none: **"(classifier) roads, rivers, lines"** went into Classifiers: Monks,
  Films & More (17 cards; its note ถนนสองสาย, แม่น้ำสองสาย). แผ่น's is "sheet; (classifier) flat things".
- **A card's back** (Flashcards' and Recall's, `cardNote`): its first three examples, "ครูสามคน three
  teachers · นักเรียนสิบคน ten students · หมอสองคน two doctors", in place of the card's note.
- **Gone:** Classifiers' own card page (a noun a card, Again / Hard / Easy, `store.clfCards`,
  `#clf-cards`). The Quiz stays for the noun → classifier skill.
- Data: audit_decks (0 errors), stories.py check (0 problems), spelling.mjs, gen_audio (สาย's new
  English).
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/fc_probe.py`) at 390 × 664 and
  1280 × 800: the bar (Everyday; List | Flashcards* | Quiz; the directions and modes); คน, 1 / 16, More
  lit; its back and examples; Recognition's meanings; English → Thai's classifiers; Recall's back; Easy
  saving `คน::(classifier) people##en-th`; More classifiers (12, ฟอง first); Words' Flashcards with its
  own switch and mode; back to Classifiers on its Flashcards, then List (12 rows) and Quiz; no
  sideways scroll, no script errors.

## Classifiers' List: a table, as Words' (2026-11-29)

The user's call: "can you make the list page a table more like the words/phrases/stories sections,
rather than separate items". List is now a `.wordtable` (`.clf-table`, drawn by renderClfExplore): its
head (Thai, Transliteration, **Counts**, in Settings → List's "Show first" order, `wordlistColumns`),
then a row a classifier (`clfRow`): its Thai (a tab stop), translit and what it counts, each opening
its dialog (`showClfPop`); then its bookmark and ▶ (`.col-audio`). It takes the table's looks: on a
phone a row stacks (Thai, translit, meaning, the buttons at the right), on a wide screen the columns;
Read all's row is the table's `.now-playing`; a classifier taken out of the list shown is Words'
`.row-removed`. The cards of each classifier (`.clf-row`) went. Checked headless at 390 × 664 and
1280 × 800 with both probes (clf_lists_probe.py, ra_probe.py): every step as before; no script errors.

## Classifiers' List: Read all (2026-11-29)

The user's request: "Can we add a Read All button to the list page please".
- **The button**, last of the List's buttons (`clfActions`): a set's Select into list, Add all to list,
  **Read all** (on a phone across under the two, as a Stories topic's); a list's Add classifiers, **Read
  all**, Move items, Remove items (two by two on a phone, as a story list's: no `.topic-actions`).
  ■ Stop while it reads.
- **What it reads** (`readAllClf`, `state.clfReading`), as a word list's Read all (startReadAloud):
  each classifier in turn, its row lit (`.now-playing`, the accent border and tint) and scrolled to;
  its Thai said Settings → List's repeats times (its English after each, if that's on), then its
  examples' counted phrases (ครูสามคน…), half the pause between them, the full pause after. About 20
  seconds a classifier at the defaults (คน: two and six examples).
- Leaving the page, switching to Flashcards or Quiz, or choosing another set stops it (`stopReadAllClf`).
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/ra_probe.py`) at 390 × 664 and 1280 ×
  800: the buttons' places; Read all → ■ Stop and คน lit, ตัว after about 20 s (10 clips played);
  Stop; a page switch stopping it; a list's four buttons two by two; no script errors.

## Classifiers: classifiers as the items, a dialog each, the picker flat (2026-11-29)

The user's calls, the same evening: "1. … People should not be a subsection in the picker as teacher
etc. is not a different classifier… When we add more classifiers later, maybe we can have
subsections then. 2. only the classifier item itself (people/khon) should be bookmarkable, not
teacher etc. 3. when clicking on a classifier item (e.g. people) there should be a popup dialog, like
the word dialog - it can have the full details and the examples (teachers etc.)". This replaces parts
of the two sections below (the tree in the picker, a classifier as a set, lists of nouns).

- **The picker:** Classifiers is two rows, **Everyday** and **More classifiers**, as topics' rows
  (`renderClfPicker`): the name, the first four things they count, how many classifiers. No rows
  under them; a classifier alone is no longer a set (`clfSet` 'everyday', 'more' or 'list:'). Its
  search keeps a set with a classifier that matches (its Thai, translit, what it counts, a noun):
  "bottle" shows Everyday, "1 of 16".
- **List** is the set's classifiers (or a list's, newest first), a row each (`clfRow`): its Thai,
  translit and what it counts, then ›, its bookmark and ▶. The accordion of nouns went.
- **A classifier's dialog** (`showClfPop`, in the word dialog's frame as a story's is): in the head its
  translit and "classifier: people"; the classifier large, its bookmark and ▶; **The word** (คน:
  person / people →, the word's own dialog, ‹ back); **Examples**, each noun's row (the noun opens its
  word, ‹ back here), its counted phrase with translit and ▶, its alternative and note. Flashcards'
  answer (the classifier) opens it too (`clfLink`).
- **Lists hold classifiers:** `store.clfLists[].clfs` (classifier Thai; a list of an hour before with
  nouns reads as empty), `CLF_LISTS` one classifier, many classifiers ("Add new classifiers there
  too"). Only a classifier's row and dialog have a bookmark; a noun's went. Select into list and Add
  all to list go over the set's classifiers (One by one's card: its set, the classifier, translit, what
  it counts, three counted phrases, it said); a list's **Add classifiers** picks a set or another list.
  Flashcards and Quiz go over the nouns of the set's or list's classifiers.
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/clf_lists_probe.py`) at 390 × 664 and
  1280 × 800: Everyday's 16 rows and bookmarks; คน's dialog (The word, six examples; ครู's word and
  back); a bookmark (ตัว); Select into (Add, No, Undo, Add: ตัว คน อัน); Add all, then All in list; the
  picker's two rows and "bottle"; the list picked (16 rows, Add classifiers | Move items | Remove
  items); one taken out, faded; Add classifiers from More classifiers (two); the list's Flashcards (65
  new) and its answer's dialog; Quiz; Remove items; Delete; Words' tabs after; no sideways scroll, no
  script errors.

## My Classifiers: lists of nouns (2026-11-29)

The user's call: "We need to have a My Classifiers part in the classifiers picker - it should behave
like Words/Phrases/Stories, with add all, select into functionality etc."

- **What a list holds:** nouns (their counted pairings, รถสามคัน), the items Flashcards and Quiz go
  over. As story lists are: `store.clfLists`, `[{ id, name, nouns: [noun Thai…] }]`, in the order
  added (shown newest first), `CLF_LISTS` the kind (one noun, many nouns) for the shared dialogs
  (Change's "Put … in", the list chooser, One by one's Move and Remove items). The target is
  `prefs.clfTargetId` (the list last picked or made, or chosen with "Add new nouns there too"); with
  none, the first add makes **My classifiers**. A list is a set: `prefs.clfSet` 'list:' + its id, its
  name on the button and as the List's heading; Flashcards and Quiz go over its nouns.
- **The picker:** **Classifiers | My Classifiers** (the dialog's tabs, relabelled; Words' read Topics |
  My Words again after). My Classifiers (`renderClfListsPane`): your lists, newest first, a row each
  with Rename and Delete (`listRowTools`, now for Classifiers' too), ＋ New list (made, picked and its
  List shown). It opens on My Classifiers when a list is the set. Search finds a list by its name or a
  noun in it.
- **A noun's bookmark** (`clfSaveButton`, beside its ▶): filled in the target, a dot in another list;
  a tap adds or takes out, the toast offering Change or Move. On the list shown, a noun taken out fades
  (`.unsaved`) till it's next drawn.
- **Over the List** (`#clf-actions`, `clfActions`), as a Stories topic's: a set's or a classifier's
  **Select into list** (One by one, `openSort('clf', …, { intoTarget })`) and **Add all to list** (asks
  first, `confirmAddAll`, with Change), or with every noun in your list **All in list**, which takes
  them out (`confirmRemoveAll`). A list's **Add nouns** (the picker with "Add nouns to 'My
  classifiers'": pick a set, classifier or another list, then One by one over its nouns not in it,
  `{ listId }`), **Move items** and **Remove items**.
- **One by one with nouns** (`p.clf`): the card is its classifier's set ("People"), the noun, its
  translit and English, the counted phrase with its translit and English, ▶, the phrase said;
  `sortKey` gives each kind's key, and the list helpers (`listKindsOf`, `ofTarget`, `ofCount`…) take
  'clf'.
- **Fixed on the way, for every section:** a toast from just before (a bookmark's "✓ Added… Change")
  lay over One by one's No and Add on a phone, so the first taps hit it (its Change first). Opening
  One by one now clears it. And with a classifier as the set at launch, the button said its Thai till
  the data came: it's drawn again once it has.
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/clf_lists_probe.py`) at 390 × 664 and
  1280 × 800: People's buttons and six bookmarks; a bookmark making My classifiers; Select into (Add,
  No, Undo, Add); Add all, then All in list; the tabs; My Classifiers' row and ＋ New list; the list
  picked (its heading, six nouns, Add nouns | Move items | Remove items); a noun taken out, faded;
  Add nouns from Bottles of (two in); the list's Flashcards (7 new) and Quiz; Remove items; Delete
  (back to Everyday); Words' tabs after; no sideways scroll, no script errors.

## Most used: compounds ranked as words (2026-11-29)

The user's call, on why stories stayed out of reach: "it sounds like a frequency list problem. e.g.
เมื่อวาน = yesterday should be its own word in there. If it isn't then we should ensure it is."

- **Why it wasn't:** research/freq/subs.py splits each subtitle chunk into words with a dictionary of
  the Thai National Corpus's words (and slang) only, on purpose, so its spoken-vs-written comparison is
  like for like. TNC splits เมื่อ|วาน, ทุก|คน, วัน|เสาร์, ภาษา|ไทย, so they had no rank, and 2,243 of the
  stories' 7,290 words were never asked in Most used.
- **`subs.py --cards`** writes **research/freq/subs_cardwords.tsv**: the app's word cards (not phrases,
  letters or a story's own) join the dictionary. A card is raised only where its letters would otherwise
  split into other words, to just over that split (`CARD_EDGE`, ×4), shortest first so a compound is
  scored over its parts as they end up. Raising every card, parts too, left เมื่อ|วาน winning (the first
  try). 2,064 of 7,378 raised. Phrases still split (ไม่มี, ทำอะไร, ขอบคุณครับ: they list their words).
  A doubled word is joined as subtitles write it (จริงๆ), and frequency.py maps it back to the card's
  จริง ๆ. The plain run and subs_words.tsv are as they were.
- **tools/frequency.py** reads it: Most used has 6,828 words with a card (5,126 before; 6,606 without
  slang). New in its top 1,000 (61): ที่นี่, จริง ๆ, อาจจะ, ทุกคน, น่าจะ, หรือเปล่า, คืนนี้, ด้วยกัน, สบายดี,
  เมื่อคืน, ล้อเล่น… เมื่อวาน is at subtitle rank 1,296 (เมื่อวานนี้ goes to เมื่อ|วานนี้, TNC having วานนี้).
  Their parts lose those counts (ทุก 71 → 103, วาน 756 → 1,427).
- **รา is left out** (`NOT_THE_WORD`): its rank (555) is pieces of foreign names (ราเชล, ราพันเซล), and
  it only came in with ขิงก็รา's card for "mould" (2026-11-28).
- **What it did:** story words not in Most used fell from 2,243 to 603. At a fixed number known the
  lists barely move, as compounds now take places in the top N (stories at 1,500: 41 / 111 → 44 / 122;
  phrases much the same): the gain is that a run now asks เมื่อวาน and ทุกคน at all.
- The raw list (th_full.txt, 277 MB, and its zip) is downloaded as subs.py's header says, and ignored
  by git. A run with --cards takes about 4 minutes.
- Checked headless at 390 × 664: Most used's dialog (All 6,606), no script errors.

## Most used: name syllables not counted (2026-12-02)

The user, from Vocabulary → Most used asking เร "re (D)": "this can't be a real word, right? what
happened here?" The write-up, and the user's "the most used problem is yours to fix", are in
docs/most-used-name-splits.md. Fixed by the recount it recommends.

- **Why:** subs.py splits each subtitle chunk by dictionary, so a foreign name it doesn't know comes
  out as short syllables it does know: เร|เชล (Rachel), เอ|มิ|ลี่ (Emily), แอน|ดี้ (Andy), each crediting
  a card word. เร was 394th of Most used, มิ 234th, ซี่ 348th, ดี้ 423rd.
- **The rule** (`subs.py --cards`, `name_filter`):
  - a piece of three code points or fewer that is no card's Thai (phrases too) and no slang form is
    a name's syllable, and a short card word right beside it isn't counted (`noise['name_syllables']`);
  - card words that are mostly beside such pieces in the commonest 20,000 chunks are name syllables,
    so a run of two of them (เซ|เร|น่า Serena), or of one and an unknown piece of any length (เท็ด|ดี้
    Teddy), isn't counted either;
  - kept: long card words (อัยการ in อัยการ|อี|ดง|อุค), the titles and particles that go with a name
    (คุณ|รีส, แซม|นะ), and pieces that are real but missing from the dictionaries: drawn-out sounds
    (อืม|มม), interjections and swearing (บ้า|เอ้ย, บ้า|ชิบ), common misspellings (ใช่|มัย, เอา|หละ).
  - เรอะ ("huh?", งั้นเรอะ) joins the dictionary (`SPOKEN_EXTRA`): it came out เร|อะ.
- **A first try was too broad:** it dropped every short word of a chunk with a name piece anywhere in
  it. Subtitle chunks are often whole sentences, so สอน, ครู, ปลา, นก and ต้น fell out of the first
  1,000. Only the words beside a name are left out now; those words stay where they were (สอน 493 → 485).
- **What it did** (data/frequency.json, its place in Most used): เร 394 → 1,499, มิ 234 → 692, ซี่ 348 →
  940, ดี้ 423 → 1,649, ซ่า 687 → 2,251, เซ 507 → 1,829. 15 left the first 500 (for เดียวกัน,
  ความรู้สึก, เช้า, ยอมรับ…), 25 the first 1,000 (for อรุณสวัสดิ์, กัปตัน, ส่วนใหญ่, วินาที…). 611,020
  occurrences (2%) aren't counted, so `total` is 29.46M (30.07M), which moves Home's share of everyday
  Thai a little. The rerun also took in the cards added since 2026-11-29 (6,737 → 6,751 words).
- **รา** no longer needs `NOT_THE_WORD` in tools/frequency.py (555 → subtitle rank 2,023); the set is
  kept, empty, for a word the rule misses.
- **What's left:** `tools/name_splits.py` now counts only what's credited. Its suspects in Most used's
  first 3,000 went from 67 to 30, mostly longer words beside long names (คาล|วิน, จา|เน็ต) or real words
  next to rare ones (เล็บ, ฟาร์ม). ทา (628th, from ทา|ร่า Tara) is the highest.

### Settings: Stories, Vocabulary & Writing in one section (2026-12-03)

The user asked whether any of Settings' sections could merge sensibly. Of eleven, three were small:
Writing (1 setting), Stories (2) and Vocabulary (1). The user's call: "yes merge them, Stories,
Vocabulary & Writing".

- **One section,** `data-cat="pages"`, with the book icon, where Stories was (after Flashcards). It has
  three sub-headings (`setting-list-head`), as Flashcards has: Stories (Say the title, Loop),
  Vocabulary (Phrases from your words), Writing (Check). The settings, their ids and search words are
  unchanged.
- **Now nine sections:** Display, Audio, List, Flashcards, Stories, Vocabulary & Writing, App, Sync,
  Reset, About.
- **Search:** a sub-heading hides with its list as before, so "loop" shows only Stories.
- **Checked headless** (`learnthai-shots-out/merged_probe.py`): the order; opening it brings its title
  to the top, with the three headings; Loop still saves; searching "loop", "strict" and "shortest"
  shows only Stories, Writing and Vocabulary in turn; no script errors.

### Settings' buttons: an icon each, two to a row (2026-12-03)

The user: "sync now should have an icon. all buttons of that sort in settings should have an icon and
be tidy. export to a file | import... these could be 50% width, with icons".

- **Icons:** a button names its icon in `data-icon`. `decorateButtons` (first thing in `init`) puts the
  icon (`BUTTON_ICONS`, line icons that follow the theme) before the words, which go in a
  `.btn-label`. The icons:
  - download: Download all audio, Export to a file;
  - a bin: Delete audio;
  - a phone with an arrow: Install app;
  - a turning arrow: Check for updates;
  - an arrow going back round: Reset app files;
  - upload: Load from a file;
  - undo: Undo the last load;
  - Sync's two arrows: Sync now.
- **Labels that change** go through `buttonLabel`, so the icon stays or swaps with them: Stop gets a
  square, Restart now a power sign, and Syncing… keeps the arrows.
- **Layout:** `.setting-actions` is two even columns, so each button is half the row (one alone takes
  the left half). Icon and words are centred, 48px tall at least. **Sync now** is 9.2em wide, for
  either label.
- **Delete downloaded audio** became **Delete audio**, as it wrapped to three lines beside its
  partner. Its confirm still says "Delete downloaded audio?".
- **Checked headless** (`learnthai-shots-out/settings_buttons_probe.py`): all 16 checks pass with no
  script errors. At 390 (normal and largest text, Dark and E-ink) and 1280 (Light), every visible
  button has its icon and label, and in Audio, App and Sync each pair is one width and nothing is cut
  off. The steady Sync row still holds.

### Leaving topics out: the setup's Slang step, and Settings → Display → Topics (2026-12-03)

The user: "some users may not want to see Swearing / Slang / Isan / Northern or other dialects. Can
you please allow user to unselect these and any other relevant from a '4 Slang' option". Then: "To
save space Text size can become 'Text'".

- **`TOPIC_GROUPS`:**
  - Swearing and insults: Slang & Swearing → Swearing & Insults, 11 topics and their sub-topics.
  - Slang: the rest of Slang & Swearing.
  - Isan (north-east), Northern Thai and Southern Thai: their categories.

  37 word topics in all. `settings.hiddenTopics` holds the ids left out (none by default).
- **Left out as the decks load** (`shownDecks`), so no page has them: `allDecks` is all of them, and
  `state.decks` and so the card index are what's shown.
  - That covers the topic picker, Everything, the Dictionary, Vocabulary (Most used included) and
    Stories.
  - **Stories:** a story goes too if it uses a word that only a left-out topic has: 81 with
    swearing, 36 slang, 26 Southern, 14 Northern, 12 Isan, of 1,508.
  - **Words in an ordinary topic as well stay:** 18 of the 209 swearing cards, e.g. กู and มึง in
    Pronouns, ตูด in Body parts; and dialect words that are also standard Thai, e.g. ลาบ, ข้าวซอย.
  - **Saved progress and list entries stay:** a list skips a card it can't find, so they're back
    when the box is ticked again.
- **Applied by a reload,** as caches throughout are built from the decks once.
  - The setup reloads on Start if any box changed, with "All set …" after it.
  - Settings reloads on closing if a box changed ("Topics updated").
- **The setup:** a fourth step, **4 Slang**, last: "Slang and dialects", "Untick any you'd rather not
  see. Their stories go too.", and the five as ticked boxes (`role="checkbox"`, a square mark with ✓).
  The first tab is now **Text** (its page is still titled Text size), and the intro says "Four quick
  choices".
- **Settings → Display → Topics:** the same five as ticked boxes (`renderTopicBoxes`).
- **No line under each step's title** (the same day, the user's call: "remove the one or two sentence
  description from each of the set up tabs"): `#setup-help` is hidden on every step. A choice's own
  help, such as the Voice step's note on what Recorded downloads, stays.
- **"You can change these any time in Settings" went** from under the choices and from the toast at
  the end (now "All set"), the user's call.
- **The Voice step's play buttons:** two even buttons in a row, at most 440 px wide in all, named as the
  choices are, **Recorded** and **Browser**, with "Play a recording" and "Play the browser's Thai"
  as their screen-reader names. They were stacked, at two widths: the user's "make the play …
  buttons neater".
- **The setup is the whole screen till Start** (the user's call: "the user should not be able to use
  the bottom nav menu when the setup wizard is in progress - they need to complete the wizard - it can
  take up full screen").
  - **No bars:** `html.setup-open` hides the top bar (tabs, Home, Settings) and sets `--tabbar-h` to
    0, so the bottom bar goes and Back / Next sit at the foot.
  - **Every page is Home** (`setView`), so nothing reaches another page.
  - **No flash:** index.html's first-paint script marks it for a new install (nothing saved) or a
    setup part-way through. `renderSetup` keeps it in step.
  - **Checked headless** (`learnthai-shots-out/setup_full_probe.py`): all 13 checks pass with no
    script errors.
    - At 390×664, 390×844 and 1280×800: no bars, Back / Next at the foot, marked before the first
      paint, a scripted tab click lands back on the setup, and the bars return after Start.
    - A store from before the setup shows no setup and no flash.

    The topics checks (14) still pass.
- **Centred** (the user's call): "Set up Learn Thai", its line (now "Four quick choices before you
  start", with no full stop) and each step's title.
- **Checked headless** at 390×664 and 390×844 (`learnthai-shots-out/topics_probe.py`): all 14 checks
  pass with no script errors.
  - The four tabs fit, none cut off.
  - Unticking Swearing and Southern, then Start, reloads once.
  - The picker loses Southern Thai and Swearing & Insults, but keeps Slang and Isan.
  - The Dictionary has no พวกมึง or ลูกพร้าว, but still has กู and เกรียน.
  - Settings shows the same boxes, and ticking Southern back then closing brings it back.
  - Opening with a hidden topic last open shows Greetings & Politeness.

### Sync over Nostr (2026-12-03), `nostr.js`, Settings → Sync

The user: "bring a safe, non-hacked version of the signing lib then continue and add the feature".
docs/backup.md "Sync": snapshots first.

- **The signing library:** `vendor/secp256k1.mjs` is @noble/secp256k1 3.2.0 (Paul Miller, MIT,
  audited, no dependencies).
  - The npm sha512 matched.
  - Its npm provenance (SLSA) names github.com/paulmillr/noble-secp256k1 at tag 3.2.0, built by
    GitHub Actions, and that record's digest matches the file. The record's own signature wasn't
    checked; that needs npm's tooling, not installed.
  - It was read through: no imports, network calls, `eval` or storage access.
  - Credited in About, and listed in `vendor/README.md`.
- **`nostr.js`** has no DOM:
  - **Keys:** `keysFrom(words)` derives, from sync.js's stretched root, a Nostr key (a valid
    secp256k1 scalar), an AES-256-GCM key, and an HMAC for each device's `d` tag.
  - **Snapshots:** `snapshotEvents` turns a backup file into kind 30078 events: gzipped, encrypted,
    and cut into 30,000-character chunks (`d` = `<device's HMAC>:<i>`, plus `s` the snapshot and `n`
    the chunk count), each signed (BIP-340 Schnorr). `snapshotsFrom` puts each other device's newest
    whole snapshot back together and decrypts it. What doesn't decrypt is ignored, so signatures
    aren't checked on the way in.
  - **Relays:** `query` and `publish` talk NIP-01 to one relay. `fetchAll` and `publishAll` use all
    six:
    - relay.damus.io;
    - nos.lol;
    - relay.primal.net;
    - nostr.mom;
    - relay.nostr.net;
    - nostr.oxtr.dev.

    Each of these took and gave back 30 KB events from a new key on 2026-12-03 (damus once refused
    a burst, then took them). relay.nostr.band and snort.social didn't answer, and offchain.pub
    refuses big events from a key it doesn't know.
- **When (app.js, "sync"):** nothing of a device's progress goes out until both sides have shown they
  share the code. The user caught the first version's "nothing leaves a device until linked" as
  untrue, and asked for both of these fixes:
  - **"Here":** while **Show our code** is open, the device posts one small sealed event
    (`d` = `<base>:here`: its name and the time, `Nostr.hereEvent`).
  - **Link checks first.** After scanning or typing, it fetches under the code and links only if
    another device is there: a "here", or a linked device's snapshot (`Nostr.othersFrom`).
    - Otherwise: "No device found. Is the other one showing its code?" (until 2026-12-03 "No device
      found with that code. Check the words, and that the other device is showing its code.", cut to
      fit two lines of the words field's row). Nothing is saved, linked or sent.
    - A slip that still makes six good words lands here.
    - Linked: "Linked with …", a sync at once, then again at 12, 30 and 60 s, for the other's reply.
  - **The showing device** syncs every 4 s while the dialog is open (fetching only: it sends nothing
    till linked), and closes with "Linked with …" when the other appears.
    - `prefs.syncShown` is when it was last shown. Launches within a day of that look once; after a
      day they stop.
  - **Once linked:** on launch, every 3 minutes while visible, on leaving the app, on coming back
    after a minute or more, and on **Sync now**. The 3-minute timer now runs from launch; it used to
    start only for a device already linked then.
  - **Before Show or Scan,** the app opens no connection to any relay.
- **A third device, and a group that moves together** (the user's call, after asking "what if a third
  device shares the code").
  - **Joining:** a new device scans any linked device's code. It finds their snapshots under it, so
    it links without anyone needing to be showing.
  - **Moving:** if a linked device scans another code, the old group used to split. Now the moving
    device first leaves a note under the old code (`Nostr.movedEvent`, `d` = `<base>:moved`, sealed:
    the new words, its name and the time). The others follow it on their next sync
    (`Nostr.movesFrom` in `runSync`): "Sync moved to a new code with …", then a sync there.
  - **No back and forth:** a device follows only a move made after it joined its present code
    (`syncKey.made`), and once a sync. So two devices moving at once can't swap a third between them.
  - **On any move:** `syncSeen` and `syncPushed` are cleared, so the row shows only devices on the
    new code and everything is sent there.
  - **Names:** two devices of one name show as "iPhone ×2".
  - **Checked on the real relays** with three browsers (`learnthai-shots-out/sync_three_probe.py`):
    - A and B linked on code 1, then C showed code 2 and A scanned it;
    - B followed A by itself;
    - all three ended with all three lists, and each row read "Synced just now with Chrome on Linux
      ×2.";
    - no script errors.

    The two-browser (15) and sync-key (21) checks still pass.
- **A sync (`runSync`):**
  1. Fetch, and merge each other device's snapshot with `Backup.mergeInto`. Settings and prefs stay
     this device's own.
  2. If changed, save and refresh what's on screen (`afterSyncMerge`: list caches, Home, the List
     page).
  3. If linked, send this device's snapshot, unless its sections' hash equals the last one sent.
  4. Record `syncAt`, `syncSeen` (each other device's name and time) and `syncFailed`.

  It runs one at a time. Reading the store, merging and saving happen with no wait between, so
  nothing studied meanwhile is lost.
- **The row** (once linked): "Synced 2 min ago with Firefox on Linux." (or "Couldn't reach the sync
  servers."), and **Sync now**.
  - **Fixed the same day,** the user's report: "syncing jumps around the screen a bit". The line used
    to turn to "Syncing…" during a sync and back, rewrapping and moving the button.
  - Now the line keeps its last result while a sync runs, and only the button says "Syncing…".
  - The line and button sit in two fixed columns (`grid`), the button at one width (7.2em) for either
    label.
  - **Checked** (`learnthai-shots-out/sync_still_probe.py`): sampled every 150 ms through a sync at
    390 (normal and largest text) and at 1280, nothing moved or changed size.
  - **Lined up with the tiles** (2026-12-03, the user, from the iPhone: "the sync now button doesn't fit
    right"). The row was its own grid (the line, then the button at min 9.2em, a 12px gap, 44 tall and
    15px), so Sync now came out 12px wider than Scan another code above it, its left edge off the tile's.
    Now `.sync-status` has the tiles' two halves and 10px gap, and the button Settings' half-width size
    (48 tall, the same type). A half is one width for either label, so it still doesn't move. Checked
    (`sync_row_probe.py`): at 390 (text sizes 1 and 2), 430 and 1280, Sync now's left and right edges are
    the tile's, the same with "Syncing…"; no sideways scroll; no script errors.
  - A device's name now includes the browser off the iPhone and iPad (`deviceLabel`), so two browsers
    on one computer can be told apart. The backup preview reads "From Firefox on Linux, …".
- **Not carried across:** resets and settings. A merge never removes progress, so *Reset all
  progress* on one device comes back from the others on the next sync. Lists do carry removals.
- **Offline:** `nostr.js` and `vendor/secp256k1.mjs` are in the worker's SHELL
  (`learnthai-shell-v29`).
- **Checked on the real relays,** with throwaway codes and made-up progress
  (`learnthai-shots-out/nostr_probe.py`, `relay_probe.py`, `sync_e2e_probe.py`):
  - a 99 KB snapshot (4 chunks) published, read back from 5 of the 6 relays, and decrypted exactly;
  - two browsers with different lists, cards and days sent nothing before linking;
  - neither browser opened a connection to a relay before Show or Scan;
  - a slip in the words gave "No device found", with nothing linked or sent;
  - after typing the right words, the scanning browser found only the showing one's "here" and
    linked, and the showing browser closed its dialog in 7 s ("Linked with Chrome on Linux");
  - a launch with a code shown 2 days ago opened no connection, and one shown an hour ago did;
  - each ended with both lists, both cards and both browsers' days, and its own theme;
  - a later change on one reached the other with Sync now;
  - no script errors.

  The sync-key (21), backup (in-app) and golden-file checks still pass.

### Add all and Remove all always ask (2026-12-03)

The user: "'confirm remove all' and 'confirm add all' settings can be removed. remove the checkbox from
the dialog too. it should always be confirmed".

- Settings → List's Confirm Add all and Confirm Remove all rows went, and so did the confirm dialog's
  "Don't ask again" (and its "You can turn this back on in Settings → List"). `confirmDialog` has no
  `setting` any more; its nine callers (Add all and Remove all on List, Stories, phrases, Vocabulary's
  lists, a run's "Add the 4 you didn't know") always ask.
- `confirmAddAll` / `confirmRemoveAll` left `DEFAULT_SETTINGS`. A store's `false` from before is left
  where it is, unread: backups copy settings whole, so an older version given this one's file still
  finds it (docs/backup.md), and nothing needs migrating.
- `tools/check_layout.py` no longer sets `confirmAddAll: false` (it taps no Add all since 2026-10-20).
- Checked (`learnthai-shots-out/confirm_always_probe.py`, 390×844, a store with both `false`): Words'
  Add all asked ("Add all to 'My words'?", Change, Cancel, Add 25, no checkbox), then Remove all asked;
  Settings → List lists Show first, Your lists' words, Word gaps in phrases, Repeats, Pause between
  words, Speak English too; no script errors.

### Settings like an iPhone's: a section opens as a page of its own (2026-12-03)

The user: "I'd like it to work more like iphone settings. When you open a settings section like 'List' or
'Audio', rather than scrolling to it, it should popup in a fullscreen dialog with a back button at top
left (we have these on some other pages I think). search should be hidden to make space, but the bottom
global menu should stay".

- **The top** is the search and the nine sections as one panel of rows, like the Settings lists' panels:
  the icon, the name in ink and a muted › at the right, 52 tall.
- **A section** (`openSettingsCat`) fills Settings: on a phone down to the tab bar, which stays; on a
  wide screen the dialog. At the top, the word dialog's round ‹ (`.modal-back`) and the section's name.
  The search is hidden and so is the section's own row. On a phone there's no ✕ (another tab leaves, as
  from the list), and no line under the head till the page scrolls under it, as the search has. On a
  wide screen the dialog's head is ‹, the name and ✕.
- **Ways out:** ‹ and Escape go back to the list, where it was scrolled to, the focus on the section's
  row. Another tab (phone), ✕ and the backdrop (wide) close Settings, and it opens on the list again.
  The sections are still `<details>`: a row's tap is turned into `openSettingsCat`, which opens that one
  only (Audio's toggle still counts the saved clips).
- **Searching** works as before: the sections with a match open in the list, their names as headings
  (no ›, nothing to tap), the rest hidden. A section can't be opened while there's a search.
- **Reset in App** (the same day, the user: "move Reset back inside App"): Reset's four red buttons are
  App's last list, under a "Reset" heading (`.setting-list-head`), after Dev features; Reset's own
  section (there since the first version) went. Eight sections: Display, Audio, List, Flashcards,
  Stories, Vocabulary & Writing, App, Sync, About. Checked (`settings_reset_probe.py`, 390×844): App's
  page runs Install, Updates, Backup, Dev features, then RESET and its four; Clear vocabulary still
  asks first; "reset" finds them under App; no script errors.
- **Display & Audio** (the same day, the user: "Display & Audio can be one section"): one section with
  a heading each (Display, then Audio), as Stories, Vocabulary & Writing; Display's T its icon,
  `data-cat="display"`. Opening it still reads the saved clips for Offline audio's count (its toggle).
  Mute's toast reads "Muted: Settings → Display & Audio". Seven sections: Display & Audio, List,
  Flashcards, Stories, Vocabulary & Writing, App, Sync, About. Checked
  (`settings_display_audio_probe.py`, 390×844): the page runs DISPLAY (Theme, Thai font, Text size,
  Topics), AUDIO (Mute, Voice, Thai speed, Spelling, Offline audio), the count read ("0 of 36,158 clips
  saved…"); "mute" finds Audio's Mute; the swipe probe again (Mute now further down) as before; no
  script errors.
- **Lists & Flashcards** (the same day, the user: "Lists & Flashcards can be one section. note the plural
  Lists"): List's settings under a LISTS heading (then its READ ALL), then a FLASHCARDS heading with its
  note ("These apply to the Alphabet's cards too.") and its RECOGNITION AND TYPE and SCHEDULING. List's
  icon, `data-cat="wordlists"`. LISTS and FLASHCARDS are parts (`.setting-part-head`): in a search a
  part's heading, and the note under it, show only while one of its lists has a match (`filterSettings`),
  as a list's own heading does. Six sections: Display & Audio, Lists & Flashcards, Stories, Vocabulary &
  Writing, App, Sync, About. Checked (`settings_lists_cards_probe.py`, 390×844): the page in that order;
  "repeats" shows Lists, Read all, Repeats; "retention" shows Flashcards, its note, Scheduling, Desired
  retention; "order" shows both parts, each with its own; no script errors.
- **Mute at the top** (the same day, the user: "The mute setting in Audio is important enough to be
  lifted into the main Settings page, above everything else"): a panel of its own (`.settings-top`, a
  `.setting-list`) above the sections' rows, under the search; out of Audio, which now starts at Voice.
  Not on a section's page. A search shows it only for a match ("mute", "sound", "quiet"…), as any list.
  The muted notice reads "Muted: Settings → Mute". Checked (`settings_mute_top_probe.py`, 390×664 and
  1280×800): the panel above the rows (80–176, rows from 192 on the phone), flipping it mutes, gone on
  Display & Audio's page, "mute" shows only it, "theme" hides it; no script errors.
- **Theme and Text size under Mute** (the same day, the user: "theme and textsize deserve to be lifted
  to the main settings page, underneath Mute. You can remove the sentence descriptions of mute and text
  size."): both rows moved, unchanged but for Text size's help, into the top panel; Display now starts
  at Thai font. Mute's "No sound at all: for somewhere quiet, or with music playing." and Text size's
  "Text across the app." are gone, so the three rows are one line each. Theme had no help line.
  Checked (`settings_top_three_probe.py`, 390×844 Dark, 390×664 Light, 1280×800): Mute, Theme, Text
  size at 52px each above the sections; changing Theme and Text size applies and saves as before;
  Display & Audio's page is Thai font, Topics, then Audio, with the panel hidden; "theme", "size" and
  "mute" each find their row; no script errors.
  Then Text size before Theme (the user's call, the same day): Mute, Text size, Theme.
- **Dev features gone** (the same day, the user: "remove the whole thing - we don't have any dev
  features"): App's switch, `applyDevFeatures` and `html.dev` (nothing was styled by it; Time, the last
  page behind it, came out 2026-10-22). `devFeatures` left `DEFAULT_SETTINGS`; a store's value is left
  there, unread, for an older version. App now runs Install, Updates, Backup, then Reset. Checked
  (`settings_nodev_probe.py`, 390×844, a store with `devFeatures: true`): App's page as above, no
  script errors.
- **A lone button takes the row on a phone** (the same day, the user: "check for updates button takes up
  half the screen even though it has no twin button - can you make it use full width (on mobile)").
  mobile.css: in a `.setting-actions` without two buttons shown, the one there spans both columns
  (`:has`, so a `hidden` twin doesn't count). So Check for updates, Install app, and Download all audio
  or Delete audio when only one shows, are full width; with Reset app files, or both audio buttons,
  they go back to halves. Wide screens keep halves. Checked (`settings_lone_button_probe.py`): at 390,
  Check for updates and Install app 344 of 344, with Reset app files 167 + 167; Download all audio
  alone 344, with Delete 167 + 167; Export and Load and the Sync tiles 167 + 167; at 1280 all halves;
  no script errors.
- **Reset's four are buttons** (the same day, the user: "'Reset all progress' - these are clickable but
  don't look clickable. should we make them buttons?"). Each was a red row of text (`.setting-button`,
  its styles gone now); now Settings' red button (`.setting-action.danger`, Delete audio's), an icon
  and the name (Reset all progress ↺, Clear vocabulary a bin, Reset settings ↺, Start over ⏻), with
  what it does under it (`.setting-reset`). The whole row on a phone, half on a wide screen, as
  Settings' other buttons; each still asks first. Checked (`settings_reset_buttons_probe.py`, 390×844
  Dark and Light, 1280×800): each 48 tall with its icon, 344 of 344 on the phone, 322 (a half) wide;
  Reset settings asks "Reset all settings?"; no script errors.
- **Backup in Sync & Backup** (the same day, the user: "maybe move the Backup section to Sync?"): Backup
  (Export to a file, Load from a file, Undo the last load) left App for the Sync section, renamed Sync &
  Backup: both carry progress between devices. One panel, Link devices then Backup, no headings (a
  BACKUP heading over a row named Backup said it twice). App is now Install, Updates, then Reset. A
  load's "you can undo it for 30 days" now points to Settings → Sync & Backup. Checked
  (`settings_sync_backup_probe.py`, 390×844): the rows; Sync & Backup's page in one panel, its four
  buttons in the same two columns (23 and 200, 167 wide); "export" finds Backup under Sync & Backup;
  no script errors.
- **The confirm dialog's red button like them** (the same day, the user: "I like the colour scheme / css
  of the 'reset all progress' set of buttons. The red confirmation dialog confirmation button is red with
  black text on it... Can we make all these red confirmation buttons (across the app) the same style").
  Every red confirmation is confirmDialog's `danger` OK (Reset all progress, Clear vocabulary, Reset
  settings, Start over, deleting a list, Replace on loading a backup, Undo the last load), so one rule:
  `--again` words on `--danger-soft` with a `--danger-line` edge (red on hover), dashed in E-ink, as
  `.setting-action.danger`; the dialog's size and weight kept. It was a solid `--again` fill with
  `--on-accent` words. Checked (`confirm_danger_probe.py`, 390×844, all six themes, Reset all progress's
  dialog): the same colours and edge as the Settings button in each, 44 tall as Cancel; no script errors.
- **Backup file's line** (the same day, the user: "'Loading one merges it ... or replaces it' - this is
  confusing text"): now "Your progress, lists and settings saved in a file, to keep safe or move to
  another device." ("Downloaded audio isn't included." after it went too, the user's call.) Merge and
  Replace are explained where they're
  chosen, in Load's dialog ("Merge keeps everything here and adds what the file has. Replace makes this
  device a copy of the file.").
- **Launch time gone** (the same day, the user: "I don't think the launch time section is useful any
  more"): About's row, `launchTimingText`, `performance.mark('app-ready')` and index.html's first-frame
  timer (nothing else read them). About is now Recordings, Handwriting, Credits. Checked
  (`settings_about_rows_probe.py`): About's head, then those three; no script errors.
- **Two cards** (the same day, the user: "Sync and Backup settings card should be separate cards, like
  Display and Audio cards"): a SYNC heading over Link devices' panel, a BACKUP heading over Backup's,
  whose row is now "Backup file" (not BACKUP over Backup). Checked (`settings_sync_backup_probe.py`):
  two panels, their buttons in the same columns as before; "export" finds Backup file; no script
  errors.
- **Not experimental** (the same day, the user: "remove the experimental flag from sync"): Link devices
  lost its "experimental" tag (and `.setting-tag`, used by nothing else), and "experimental" its search
  words. Checked (`settings_sync_backup_probe.py`): the page reads Link devices, Backup; no script errors.
- **About opens with the app** (the same day, the user: "About should say Learn Thai version … at the
  start as most abouts do in apps"): the app's icon (icons/icon-192.png, in the offline shell already),
  "Learn Thai" and "Version 1.0.N" (`APP_VERSION`, set in renderSettings), centred over About's list
  (`.about-head`). Updates still says "This is version …, from …" for checking an update. Checked
  (`settings_about_head_probe.py`, 390×844 Dark, 390×664 Light, 1280×800): About's page starts with
  the icon (loaded), Learn Thai, Version 1.0.543, its list under; nothing of it on the list of
  sections; no script errors.
- The accordion and its scroll of an opened section's title to the top (`scrollCatToTop`, earlier the
  same day) went with it.
- **Swipe back** (the same day, the user: "add the left swipe to go back"; `bindSettingsSwipe`): a drag to
  the right on a section's page moves the page and its head with the finger, goes back to the list past
  80px (`DIALOG_SWIPE`, the word dialog's) and eases back short of it (no easing with reduced motion).
  From anywhere on the page, as iOS's own full-width swipe; from the screen's left edge (24px) too when
  installed, but not in a Safari tab, whose own back swipe starts there (as the word dialog). Up and
  down scroll as ever; a tap isn't taken at the end of a swipe (`swallowClickUntil`). Checked
  (`settings_swipe_probe.py`, 390×664, touch events): 50px right sprang back, 150px went to the list,
  a drag up scrolled the page 98px and stayed, one from x=10 and one to the left did nothing, a 160px
  swipe starting on Mute went back without flipping it; no script errors.
- **Checked** (`learnthai-shots-out/settings_pages_probe.py`; 390×844, 390×664, 430×932, 1280×800):
  the list's nine rows; Audio opened with ‹ "Audio", no search, only Audio shown, the panel ending at the
  tab bar's top (788 at 844 tall, 608 at 664, 876 at 932), its page scrolling; ‹ and Escape back to the
  list; "theme" gives Display's heading and Theme, a tapped heading doing nothing; Stories from About
  closes Settings and More → Settings opens on the list; on the wide screen ✕ from About and the
  backdrop from Display close it. No script errors.

### Scan another code: the words field, offered words and a wavy line, nothing moving (2026-12-03)

The user, from two iPhone screenshots, one letter typed: "when the annoying check the spelling of a pops
up, even though I have just started typing - the page jumps. 1. the page should never jump. 2. no need
to tell the user a is spelled wrong - they haven't even typed a word yet. 3. this should ideally have
autocomplete rather than the annoying warning. we know the list of possible words... 4. possibly a red
squiggly line when an invalid word is typed, so long as nothing jumps".

- **Why it jumped:** the note under the box was empty (no height) until "Check the spelling of “a”"
  filled it, and the dialog is centred in what the keyboard leaves, so the whole box moved up by half a
  line as it grew.
- **Nothing moves now.** The field is a two-line `textarea` of fixed height (all six words show, so
  they can be checked; Enter never makes a new line: it takes the first word offered, or links). The
  row under it is one height whatever it holds: the words offered, or the note. It's two lines of the
  note's text high at the text size (50 at Larger, 57 at Largest), at least 44 for the words' buttons.
  The notes after Link fit two lines, so "No device found…" was shortened.
- **When a word is wrong** (`checkTypedKey`): the one at the caret, while it's being typed, only once
  no word in the list starts so ("a" never is; "xq" is at once); any other once it isn't a whole word,
  and the one at the caret too when the field is left. No note says so: a wavy `--again` line under it
  (4.6–7.2:1 on the field; E-ink's black). The field can't style its own text, so a layer over it
  (`#sync-mirror`) holds the same text, clear, in the same box and type, wrapping alike, with the wrong
  words in `.sync-bad`; it scrolls with the field. iOS sets a textarea's text 3px further in than its
  padding, so on iOS the layer's side padding is 15 rather than 12 (the known workaround; check on
  the phone).
- **Offered words** (`Sync.wordsStarting`): the words the one at the caret could become, in the list's
  order, as many of the first three as fit the row. Tapping one (or Tab, or Enter) puts it in place of
  what's typed, with a space after (none after the sixth), and keeps the keyboard up (the buttons take
  no focus on press). A whole word offers nothing: no word in EFF's list starts another, so it's done.
  Most words are the only one left after 4–6 letters.
- `Sync.wordSpans` gives each word's place in what's typed; `readWords` now reads its words from it, so
  the words underlined are the ones read. `autocorrect="off"` too, so iOS doesn't swap a list word for
  one of its own.
- **Checked** (`learnthai-shots-out/sync_words_probe.py`, 390×844 at Larger and 390×664 at Largest):
  typing "a", "ab", "abs", tapping "absence", "xq", a space, "zoologis", tapping "zoologist", three more
  words, Enter, "zestf", tapping "zestfully": the title, field, row and Link didn't move by a pixel at
  any step, nor for each note after Link. Offered: abacus, abdomen, abdominal for "a"; absence,
  absentee, absently for "abs". Underlined: only "xq", from the moment it was typed; the field kept the
  focus through every tap; Enter added no line. In Firefox (`ff_words_probe.py`, geckodriver) the lines
  sit under "xq" and "yesterdau" exactly. No script errors.

### Settings: About its own section, and an opened section's title to the top (2026-12-03)

The user's calls:
- "App -> About should be its own section About in Settings";
- "When selecting a Settings section, screen should scroll so its title at the top of screen (I
  think, would like to try)".

- **About:** Recordings, Handwriting, Credits and Launch time moved out of App into an **About**
  section, last, after Reset, with an i in a circle as its icon. The sections now run Display, Audio,
  Writing, List, Flashcards, Stories, Vocabulary, App, Sync, Reset, About.
- **Opening a section** (not while searching) closes the others, as before, then scrolls the list so
  its title is 6px from the top, under the search box. `scrollCatToTop` does it, smoothly unless
  reduced motion or E-ink is on.
  - A section near the end (Sync, with only Reset and About under it) can't get there on its own.
    So the list gets just enough bottom padding while it's open.
  - The padding goes when every section is closed, or on a search.
- **Checked headless** at 390×844 and 1280×800 (`learnthai-shots-out/settings_scroll_probe.py`):
  Display, Flashcards, App, Sync, About and Audio each open with the title 6px from the top, one
  section open at a time, and no script errors.
- **"Settings save automatically" gone** from the foot of the list (the same day, the user's call).
  The list stays a flex column, so the sections' spacing is as it was. Checked
  (`settings_foot_probe.py`, 390×664, 390×844, 1280×800): scrolled to the end, About's row ends 36px
  above the tab bar at 664; About opened still brings its title 6px from the top; no script errors.
- **Not searched** (the same day, the user: "settings search should exclude About"). `filterSettings`
  counts no group in About as a match, so About hides while there's a search and comes back, closed,
  when it's cleared. Its credits and notes named voices, recordings, fonts and sync, so it came up
  beside the settings themselves. Checked (`settings_search_about_probe.py`, 390×844): "voice" shows
  Audio only, "sync" Sync only, "credits", "launch" and "recordings" show "No settings match your
  search."; cleared, all nine sections are back; no script errors.

### The sync key (2026-12-03), `sync.js`, Settings → Sync

docs/backup.md, "The sync key": the user's calls were six EFF words made by the app, with no
passphrase, shared by QR code, and typed words as the fallback. Then: "Add camera support, but for a
while we'll use the word fallback to test between different browsers on my desktop." It's marked
experimental: devices get the same key, but nothing syncs yet.

- **What's on screen (the user's call the same day):** "the user has to be insulated from the whole key
  and check code thing", with the text "kept to the absolute minimum". So it reads as linking
  devices with a code: the words "key" and "check code" appear nowhere.
  - **The row:** "Link devices" (experimental), one line of help ("Sync devices to share progress",
    the user's wording, with no full stop), and **Show our code** and **Scan another code** (renamed from Show a code and Scan a
    code the same day, the user's call).
  - **The buttons are two tiles side by side** (the user: "add icons to the buttons and make the
    layout nicer"). Each has an icon over its name: a QR code for Show our code, a scanning frame for
    Scan another code. Their contents start from the top, so the icons line up when "Scan another
    code" wraps. Use the camera, in the dialog, has a camera icon. They're line icons
    (`page-icon`), so they follow the theme. Checked in Dark, E-ink and the largest text at 390, at
    1280, and in Firefox.
  - **Every device has a code from the start** (the user's call: "The app should generate one
    automatically … user should not need to generate one").
    - `ensureSyncKey` runs once the app has opened (`launched`), one run at a time.
    - Show our code waits on it if it hasn't finished.
    - A code scanned in meanwhile isn't overwritten.
    - So "This device is linked." went: every device would say it. Sync can say what it's linked with
      later.
  - **Show our code** shows "Link a device": the QR code and the six words. A line saying where to scan
    it on the other device went the same day (the user's call).
  - **Scan another code** has "Use the camera", "Or type the six words" and Link. The note under the box
    is empty unless something's missing (3 of six words, six words only). "Check the spelling of …"
    went the same day: see the next section.
  - Linking to a different code needs no confirm. Which device's code two devices share doesn't
    matter: each sends all it has and merges the other's.
  - The descriptions of the row and dialog below are from before this change: read them for the
    mechanics, not the wording.
- **`sync.js`** has no DOM:
  - `loadWordlist` (EFF's 7,776, less the four with a dash, so dashes and spaces both separate words:
    7,772, about 77 bits for six);
  - `makeWords` (even odds, by rejection);
  - `readWords` (a QR text or typed words, any case, with spaces or dashes);
  - `keyText` (`learnthai-sync:1:word-…`);
  - `rootSecret` (PBKDF2-SHA-256, 600,000 rounds, about 0.15 s in Node);
  - `derive` (HKDF, per purpose);
  - `checkCode` (six characters, "W86-BFJ", from the key not the words, to compare two devices).
- **The key** is kept in `prefs.syncKey` (`{ words, check, made }`). Prefs stay with the device, so
  it's never in a backup file. Start over forgets it.
- **The Sync key row**, in a section of its own, **Settings → Sync**, between App and Reset (the user's
  call the same day: "Sync deserves its own section"; it was in App). Its icon is two turning arrows.
  The row: the check code, and Make a key / Use another device's key,
  or Show the key / Use another device's key instead. (Forget the key went the same day, the user's
  call: "I don't think forget the key is a useful feature"; using another key replaces this one.)
- **One dialog (`#sync-modal`) over Settings:**
  - **Show** draws the QR code as an SVG from qrcode-generator's grid, with a 4-module quiet zone,
    in `--qr-ink` / `--qr-paper`, black on white in every theme. Below it are the words, where to
    find Use on the other device, the check code, and a warning to show it only to your own devices.
  - **Use** has *Scan its QR code* and *Or type its six words*. The note under the box says what's
    missing (3 of six, a word not in the list, too many). Use this key asks first if this device has
    a different key.
  - ✕, the backdrop and Escape close it back to Settings (its own Escape check, after the confirm's).
- **The camera:** `getUserMedia` (the back camera) only while scanning. The code is read by
  `BarcodeDetector` where the browser has it, or by `vendor/jsQR.js` (loaded on first scan) from a
  frame of at most 640 px, every 200 ms.
  - On a read: the camera stops, the words fill the box, and Use is focused.
  - The camera also stops when the dialog closes or the app goes to the background.
  - Refused or missing: "… Type the six words instead.", with the box focused.
- **Offline:** `sync.js` and the three `vendor/` files are in the worker's SHELL
  (`learnthai-shell-v28`).
- **Fixed the same day (the user's report from Firefox at phone width):** the status line was drawn
  over the help above it, as was Backup's "Last exported". `.setting-list .setting-help` puts every
  help in grid row 2, so a second one now gets row 3 (`.setting-help + .setting-help`). Checked in
  headless Firefox at 560 px (`learnthai-shots-out/ff_sync_row.py`).
- **Checked headless** (`learnthai-shots-out/sync_probe.py`, five browsers): all 21 checks pass with
  no script errors (19 before the code was made by itself).
  - Make; the shown QR code drawn to a canvas reads back as the key; each way out.
  - A second browser typing the words in capitals with dashes gets the same check code.
  - A fake camera playing that QR code (a y4m) reads it through jsQR and fills the box.
  - A camera with no code in view stops on ✕, the backdrop and Escape.
  - A refused camera falls back to typing.

### Third-party files in `vendor/`, and Credits (2026-12-03)

The user's OK to copy in the QR libraries for pairing devices (docs/backup.md, "The sync key"), and
"credit anything that is good to credit in the about section of Settings".

- **`vendor/`:**
  - `qrcode.mjs`, qrcode-generator 2.0.4 (MIT);
  - `jsQR.js`, jsQR 1.4.0 (Apache 2.0, with its `jsQR-LICENSE.txt`);
  - `eff_large_wordlist.txt`, EFF's large wordlist (CC BY 3.0).
- **Checked:** both packages are from npm, with their sha512 matched against the registry, and were
  published 2025-08 and 2021-04. They were read through for network calls, `eval` and storage access:
  there are none, only licence and reference links in comments.
- `vendor/README.md` says what each file is and where it's from, and not to edit them. The sync key's
  screens use them, and they're in the worker's SHELL.
- **Settings → About → Credits** (one line each):
  - the Noto Thai fonts (OFL);
  - the recordings (Microsoft's Niwat and Sonia voices, via edge-tts);
  - Most used's sources (OpenSubtitles 2018 via FrequencyWords, CC BY-SA 4.0; PyThaiNLP's lists,
    CC0);
  - FSRS (Open Spaced Repetition, MIT);
  - the two QR libraries, with DENSO WAVE's trademark;
  - EFF's wordlist.

  The handwriting model's credit (Burapha-TH) was already there.

### Backups that last (2026-12-03), `backup.js`

Steps 2–4 of docs/backup.md, the user's "go" after step 1. Settings → App → Backup's file and loading,
rebuilt so that any version's file loads into any other.

- **`backup.js`** is a module with no DOM, used by app.js and by Node:
  - `makeContext` (the decks, the card history, this device);
  - `resolveKey`;
  - `exportFrom`;
  - `readFile`, which reads schema 1, today's raw store, through `fromV1`, and holds unknown or
    newer sections;
  - `mergeInto` (merge, or replace = a merge into an emptied store);
  - `combinedDaily`.
- **The file (schema 2):**
  - **Sections:** progress, known, lists, days, stories, choices, settings and cards (each key's
    description).
  - **`extra`:** any store part no section names, so nothing is ever left out.
  - **`held`:** what this version couldn't read, written out again.
  - **`readable_by`:** the oldest version that can merge it.
  - **`prefs`:** stays with the device.
- **Merge rules:**
  - an item: the later review, ties to more reps;
  - Vocabulary's answers: the later;
  - a list entry: in if its last add is later than its last removal;
  - a list: by id, deleted if deleted after its last change;
  - days: per device, the larger count;
  - stories read and practised: the later;
  - choices and Try next's sets: this device's, plus the file's new ones;
  - settings: only if asked (Replace always).
  - Taking settings brings the file's settings-migration names, so the ones it hasn't had run on the
    next start.
- **Store changes:**
  - **Days:** `prefs.deviceId`, and `dailyOthers[device][day]` for days merged in. This device's own
    log stays `daily`, so nothing that writes it changed; Progress reads `combinedDaily`
    (`progressDays`), and Reset all progress clears both.
  - **Lists:** `stampList`, in `changeList`, `changeStoryList` and `changeClfList`, records `at` and
    `gone` (entry → time), `named` and `changed`. The create functions stamp `changed`; the delete
    functions record `store.listsGone`.
- **Load:**
  - **The preview:** a dry run of the merge (where the file's from, then progress newer, new or
    older, lists, Vocabulary, cards kept for later, and parts from a newer version).
  - **The choices:** Cancel / Replace / Merge, and "Also take its settings". These come from
    `confirmDialog`'s new `alt` and `check`, which resolve `{ choice, checked }`; other callers still
    get true or false.
  - Replace asks again, as a danger confirm.
  - Before saving, the store as it was goes into IndexedDB (`learnthai-safety`). *Undo the last load*
    shows in the Backup row for 30 days.
- **Export:** `learnthai-YYYY-MM-DD-<device>.json`, and the row says "Last exported today", or N days
  ago (`prefs.lastExport`). `backup.js` is in the worker's SHELL (`learnthai-shell-v27`).
- **Golden files** in `tools/fixtures/backups/`:
  - a schema 1 export as the app wrote it until today, with a renamed spelling-rule key, two old keys
    of one card, and a removed card;
  - a schema 1 file from before the lists;
  - an empty file;
  - this version's export (`--write-current`);
  - a made-up 2027 file: an unknown section, a newer stories section, an unknown item field, a key
    renamed in a version this one hasn't got, a card it lacks, and another device's days;
  - two that must be refused.
- **`node tools/backup_check.mjs`:** 56 checks pass. They cover nothing lost, a second load changing
  nothing, either order giving the same result, export and load back, held parts exported again,
  each file's own points, and list add / remove / delete across devices.
- **In the app** (`learnthai-shots-out/backup_probe.py`, headless at 390×844): 28 checks pass with no
  script errors. They cover export, the preview, Escape and the backdrop changing nothing, Merge,
  Undo, Replace and cancelling it, a future file, and a wrong file.

### Card keys that last (2026-12-03), `data/card-history.json`

Step 1 of docs/backup.md, after the user's call that saved progress and backups survive any change
(CLAUDE.md, "Saved progress and backups"). A card's key is its Thai and English, so editing the
English cut a card off from what was saved under it. The one-off `CARD_RENAMES` (2026-10-13) was the
only fix, and 61 keys had gone since without one.

- **`data/card-history.json`:** `{old key: {to, on, why?}}`, `to` null for a removed card.
  - 339 entries: `CARD_RENAMES`' 278, 49 placed by rule from every commit of decks.json since,
    and 12 by hand.
  - The hand ones: nine spelling-rule cards whose example word gave way to the vowel itself on
    2026-11-10 (กัน "short a before a final" → อั), two idioms reworded and dropped, and หาบ removed.
- **`tools/card_history.py`** compares the working decks with the last commit's (`backfill REV`
  walks commits). A key that's gone is placed if exactly one card in one of its topics now has its
  Thai, preferring a new one, or, with the Thai gone, has its English. Otherwise it's left to
  `set OLD NEW|- WHY`.
  - The topic condition came from the backfill's first run, which matched those spelling rules to
    the everyday words with the same Thai (กัน "together").
  - The check also finds entries that are cards again, chains that loop, and ends that aren't cards.
- **Enforced** by `audit_decks.py --errors` and the commit hook. The hook runs before the version
  bump, only when decks.json is staged, and was tried with a renamed card: it stopped the commit.
- **The app (`followCardHistory`, every start, after the decks load):**
  - What's saved under an old key moves to the card's key now. That covers items, the old Cards
    words, lists, Try next's sets, and Vocabulary's sorted words and phrases.
  - A chain is followed to its end, and only to a card this version has. A removed card's things
    stay under the old key, unused.
  - Two copies of one item keep the one reviewed later, or on a tie the one answered more (the merge
    rule docs/backup.md uses for devices). Lists keep their order, a merged card once.
  - It replaced `migrateCardRenames`. The file is fetched beside decks.json and is in the worker's
    SHELL (`learnthai-shell-v26`).
- **Checked headless** (`learnthai-shots-out/history_probe.py`): a store under old keys was caught up
  on start, with all 11 checks passing and no script errors, and a second start changed nothing.

### Most used: the first 5,000 reviewed (2026-12-03)

The user: "review the top 5000 words again please - check if anything looks weird. I wouldn't expect
musical note names to appear anywhere, would you?" Four reviewers read 1,250 each, with every card's
meaning beside each word; 139 flags, in three kinds.

- **Not words to ask** (tools/frequency.py), 25 left out:
  - note names: a Thai whose cards are all solfège (`SOLFEGE_GLOSS`): โด, เร, ฟา, ซอล, ranked by names.
    มี, ลา, ที stay, for their other cards;
  - spelling lessons: cards in `LESSON_TOPICS` (script-finals, script-spellings, script-loanwords…),
    whose English is the rule a word shows ("double r reads a"), don't count as cards: ธรรม, กก, กม, กง,
    เกย, วิทยา, มณฑล, เกี๊ยว, กน, พื้นเสียง went;
  - `NOT_THE_WORD`: a name said whole whose card is a rarer word (แดน Dan for "realm", ทอม, เจมส์,
    แฮงค์, แนน, โบลท์, นาตาชา, นิวตัน, ซอ Seo for the fiddle, หลา) and เอกซ์, the letter x.
- **Name syllables the rule missed** (research/freq/subs.py `NAME_SYLLABLES`, 59 words): นา|โอ|มิ,
  ทา|เค|รุ, คา|โอ|รุ split into card words the learned set didn't have. Each is a name syllable whatever
  its share, and isn't counted beside any other short piece (a real ไป|ทา loses a little). นา 440 →
  1,873, ทา 628 → 3,640, มิ 692 → 2,966, กา 793 → 4,178, ชิ 1,047 → 3,145. name_splits.py's suspects: 30 → 19.
- **The card's meaning isn't the common one:** ประธาน was only "subject (grammar)" (subtitles mean
  president), ปรับ "to fine", แขก the slur, สัมผัส "rhyme", สถานะ "state of matter", พิซซ่า the 112 code
  word, หวัด "scrawled", แฟลต "flat (♭)". The user chose to add cards with the everyday sense: 57, in
  tools/specs/common-senses-2026-12-03.json (Thai, English, note, topic), each in a topic with room and
  with the Thai's existing transliteration. The nouns are tagged (tools/specs/nouns.json) and have
  classifiers (noun-classifiers.json; โปร and ย่าน none, unsure). 76 new recordings, English and notes.
  - **Shown first:** Most used shows a word's card in the most topics first, which would still have
    been the rare one. tools/frequency.py writes those 57 as frequency.json's `lead` (Thai → English),
    and vocabWordCard puts that card first: ประธาน shows "president, chairman", then "subject (grammar)".
    Checked headless at 390 × 664 (ประธาน, แขก, ธรรม), no script errors.
  - **No card would help:** a count that's a mis-split or another word's spelling goes in `NOT_THE_WORD`
    instead: มานะ (มา|นะ), การพา, ใจ๋ (เข้าใจ๋), เมือ, ไคร, ไตร (ไตรภาค), ชาร์ป (Sharp) and ฮู้ (woo-hoo).
    Left as they are: อา (the aunt is real), ไอ (ไอ้ unmarked), ฮา, แล, ข้อง, ใกล้ฉัน, เพื่อชีวิต, วิทยา,
    มณฑล.
- **Also fixed:** two classifier cards had Thai in their English ("stacked discounts (ลดสองต่อ)", "times
  tables (แม่สอง…)"), which audit_decks flags; the Thai moved to the notes, in the classifier spec too.

## Stories: Read | Listen | Build (2026-12-01)

The user: "Listening to sentences and building sentences would be good to do next. It could be separate
areas in the Stories section, with icons in the same place as 'List | Flashcards' in Words/Phrases. It
could be 'Read | Listen | Build'… Can you have a think about how this might look, giving me your best
possible version of it?" A mock-up (an Artifact), then: "love it, please implement".

- **The switch** (`.story-switch`, `data-story-page`) sits where Words' List | Flashcards does: a book,
  headphones and three blocks. All three are the one view, `reading`; `prefs.storyPage` picks the page
  and `data-story-page` on the stage shows it. Read is the list as before (`#reading-library`, the
  topic's buttons in the bar); Listen and Build draw into `#story-practice` (renderStoryPractice).
  Both use the picker's topic or story list, the stories Read lists (`listedStories`).
- **A run** (`state.storyPractice`, practiceRun) is a story at a time, its lines in order. It's kept
  while the kind and scope stay, so a dialog, another page and back find it where it was. A new one
  starts at the first story with a missed line, else the first not done, else the first. The head has
  the story's name (it opens the story's dialog) with ‹ › to the others, "Line 3 of 6" and a bar of
  the lines.
- **Listen** (prefs `listenMode`): the line plays as it comes up (P plays it again), with **Slower** at
  ¾ of the Thai speed set, at least 0.5× (`speakAndWait`'s new `scale`, on a clip only; prefs
  `listenSlow`). The line before it shows above the card, the conversation so far (two, at first).
  - **Meaning:** its English and two others, from the run's other stories (else any), as near its
    length as can be found, a speaker's line ("Uncle: …") against speakers' lines.
  - **Gap:** the Thai with one word blank (a less common one, READING_COMMON, where there is one), and
    four to pick from: the word and three from the stories' cards, nearest its length, those starting
    with its letter first (นาน against นาย, นี้, กับ).
  - **Type:** dictation, checked as Flashcards' Type (`sameThai`), spaces ignored. Latin letters get
    "That's not Thai: switch keyboards with 🌐"; a computer's keys type Thai by place (Kedmanee). An
    empty Check shows the answer, as a miss.
  - Answered, the answers go green and red as the quizzes' (`.learn-pill`), the line plays again, and
    it shows in full: Thai (its words open their dialog), transliteration and English, then Next line.
- **Build** (prefs `buildMode`): the line's words as shuffled tiles (never in order), tapped into the
  line; a placed tile tapped goes back. **From English** shows the English, with Hear it; **From sound**
  plays it and shows the English only once built. Check marks each tile by its word, so two the same
  can go either way round; wrong ones go red, and the next tap sends them back to the pool. Done, the
  line plays and shows its transliteration. A speaker's label (ลุง:) is fixed, not a tile.
  - **Lines of 3–12 words** (BUILD_MIN, BUILD_MAX): 7,433 of the 9,404 lines are 3–9, 1,208 are 10–12,
    581 longer and 182 shorter. The mock-up said lines over nine would be cut at their spaces; a part
    wouldn't match the line's English, so 10–12 are kept whole and the longer 6% skipped instead.
- **The end of a story:** "5 of 6, lines understood (built) first time", each line ✓ or ↻, then **Next
  story: …** (filled) and **Read it**. A story opened from its dialog goes on into the page's stories.
- **Kept:** each story's first tries (`store.storyPractice[kind][id] = { at, r }`, 1 first time, 0
  missed); Reset all progress clears it. The day's log gets `sl`/`slok` (lines heard) and `sb`/`sbok`
  (built), which count as answers on Progress (dayAnswers, dayRight), and Stories read says "N lines
  heard, M built this week". Try next suggests **Listen to "…"** for a story read and not yet heard
  (58; 25 less once you've listened today).
- **The story dialog** has Listen and Build under Read (`.story-practise`), for just that story
  (practiseStory): the dialog closes and the page opens on it.
- **Keys:** 1–4 answer, P plays, Enter goes on (Next line, Check, Next story).
- **Tightened (the same day, the user's screenshot: an answered card ran under the tab bar, "is it
  possible to make it a bit more compact or rejig so that it doesn't go below the fold"):** answered,
  only your answer (if wrong) and the right one stay; nothing is said twice (Meaning's reveal has no
  English, its right answer has it; Gap's no Thai, the filled-in line has it); one line before it, not
  two; the head, the modes, the play button (60) and the card's padding smaller. Next line ends at 576
  (Meaning), 617 (Gap) and 596 (Type) at 390 × 763, the tab bar at 707; at 664, Gap's runs 17 under it
  and the page scrolls Next line into view by itself (scroll-padding keeps it above the tab bar).
- **Again (the user's screenshot on 1.0.454, an iPhone 12: "better but not quite. Also, the what did they
  say and slower button are poorly aligned"):** a line that wraps still ran under the tab bar, and the
  question sat at the left under the centred play and Slower. Now play (56), the question and Slower share
  one row (the question between, Build From sound's "Build what you hear" too), the answered line's Thai
  is 23 not 26, and the scroll to Next line is worked out against the tab bar (iOS's scrollIntoView
  ignored scroll-padding). A two-row line answered wrong (My Sister's Birthday, 2 of 8) ends at 728 at
  390 × 844 with the tab bar at 788; at 763 and 664 the page scrolls itself just enough.
  The question centred between them (the user: "can you center 'what did they say?' it looks askew").
  The play button is the app's speaker (`.row-speak`), large as Time's Quiz's, not a ▶ in an accent
  circle (the user: "usually we have a speaker icon rather than (>)"); it lights while the line plays.
- **Full height on a phone** (the user: "make the elements on the page fit full height nicely, like
  flashcards"), as Time's and Classifiers' Quiz (mobile.css): the stage a column down to the tab bar,
  the card taking the height, 18 over the bar. Its middle (`.sp-mid`, set in listenCard/buildCard) is
  centred in the room: Meaning's play row, Gap's line, Type's box, Build's line being built; the
  answers, Next line, Build's tiles and Check sit at the foot. While Type's box has focus it goes back
  under the play row, so the keyboard doesn't cover it. The end of a story centres its card. Checked
  headless (`sp_full.py`) at 390 × 763 and 664, each mode fresh and answered: the card ends 18 over the
  tab bar, nothing scrolls.
- **Played again only after a miss** (2026-12-02, the user: "when I select the right answer it should
  not play the sound again"): listenPick and Type's Check replay the line only when it was wrong. Build
  still plays it once built, as that's the first time From English hears it.
- **The middle stays put when you answer** (2026-12-02, the user, iPhone 12: the question, speaker and
  Slower "should not jump"). The answered foot is taller (the right answer, the line, Next line), so the
  centred `.sp-mid` moved up. renderStoryPractice notes its top before re-rendering the same line,
  answered, and sets its top margin to put it back (bottom margin auto), less whatever would push the
  card past where it ended. Checked headless (`sp_pin.py`): at 390 × 844 and 763 nothing moves in any
  mode; at 664 Meaning moves 13 px and Type's box 35 px, as that's all the room there is.
  Then for every re-render of the same line asked the same way, not only the answer (the user: "Build
  was the same"): Build's line moved 24 px as its pool of tiles lost a row. Keyed on story, line, page
  and mode, so a new line or a mode switch is centred afresh. Checked (`sp_pinb.py`): a whole build,
  tap by tap, then Check, holds still at 763 and 664, From English and From sound.
- **No stray word dialog from the answer's tap** (2026-12-02, the user: on an iPhone, picking the right
  answer with the finger not yet up opened a word of the Thai line that took the answer's place).
  practiceAnswered swallows clicks for 500 ms, and if a finger is still down, until it lifts and 400 ms
  more: the long press's guard (swallowClickUntil, longPressHeld), with a new `pointerIsDown`. Checked
  headless (`sp_ghost.py`): a click on the line's word straight after the answer does nothing; 700 ms
  later it opens the word. The iPhone's own touch timing is to check there.
- Checked headless (`sp_probe.py`, `sp_probe2.py`, `sp_probe3.py`, `sp_probe4.py`) at 390 × 844, 390 ×
  664 and 1280 × 800: all three Listen modes, a run to a story's end, Build wrong then fixed then
  right, Enter, the counts on Progress, typing by place, and from Listen a word and a story (and a word
  over it) closed by ✕, Escape and the backdrop, each landing on Listen where it was; no script errors.
  The sound itself, and the iPhone's keyboard, are to check on the phone.

## A version number, bumped by each commit (2026-12-01)

The user: "I'd like to start versioning the app. I still have the faded top of screen bug on my iphone
after upgrading. I don't know if the bug is still there or my app update isn't working. Can you please
add a version increment to each commit? use a commit hook if possible".

- **version.js** holds `APP_VERSION`, MAJOR.MINOR.N (the user: "Can you make the version 1.0.446 or
  something"); app.js imports it. Settings → Updates says "This is version 1.0.446, from <date>." The number is the running code's own, so it's what's on screen; the date
  is still the saved app.js's (the worker's cache). It's in sw.js's SHELL (cache v25), so each commit
  changes a code file and an open page gets the New version bar.
- **tools/hooks/pre-commit** sets N to HEAD's plus one and stages it (MAJOR.MINOR are changed by hand, and kept); **tools/hooks/commit-msg**
  adds a `Version: N` trailer, so `git log` maps a phone's number to its commit. Hooks live in the repo,
  turned on per clone with `git config core.hooksPath tools/hooks`. The first number was the commit
  count (446). An amend bumps again; gaps don't matter. A rebase or cherry-pick doesn't run pre-commit,
  so its commits keep the number they had.
- Checked headless: the line reads the number once the worker is in charge; no script errors.

## Try next, at the top of Home (2026-12-01)

The user, in place of the Due today offered: "I think 'Try next' is a better feature than 'Due today'... 1.
user might want to do more than is just due today. 2. user should not feel pressured to do something
today", then "yes build it, streak as a quiet line".

- **The panel** (`progressTryNext`, first on Home): "Try next", one suggestion large with its reason and a
  button, then "Or" and two more as rows. No counts of what's due, nothing about what wasn't done.
- **The suggestions** (`trySuggestions`, from what the app keeps), each with a starting score:
  - Practise *N* slipping words (80): Progress's slipping words (`slipList`), 3 or more.
  - Refresh *N* fading words (75): the 20 cards, in the direction you study, you're most likely to be
    forgetting (FSRS retrievability under 90%, lowest first), 5 or more. Not "due": there's always more.
    Words only since 2026-12-02, with Refresh *N* fading phrases (72) for phrases (below).
  - Read *story* (70): Vocabulary's Ready stories (every word known, or all but one), one not yet read.
  - Carry on with *topic or list* (65): Words' choice, part-way through; or, all of it started, Start
    *next topic* (45), the next in its group not begun.
  - Mark *N* more common words (60): the next 25 of Most used not marked, with the share of everyday Thai they
    make up together ("Together they make up about 5.9%…"; it said "Those you know add about…", which the
    user questioned the same day; the headline's line under its button reworded the same way); a Most used run.
  - Work on the *low* tone (55): a tone 5 points or more behind the next; the Tones flashcards.
  - Learn *N* more consonants (50): the common ones not solid; Consonants · Common flashcards.
- **Turn-taking:** one started today drops 40 (`store.tryDone`, a kind and when), and a part already done
  a lot today drops too (cards 10 minutes, a story read, 25 Vocabulary answers, Write 5 minutes); a little
  day-seeded jitter breaks ties. So starting the top one brings the next up, round the kinds.
- **The words a suggestion goes over** (fading, slipping) are a set of their own, `try:<name>` scopes
  (`resolveTryScope`, `store.trySets`), not lists of yours: Progress's Practise these made a list "Slipping
  words" for a few hours, which would have cluttered My lists. The topic button names the set.
- **The habit panel** is headed by the week ("This week: 5 days, 214 answers"); the streak is a quiet line
  under it ("18 days in a row · your best is 18"), no longer the heading and a big number. Its three
  figures: answers (against last week), right, minutes studied.
- Checked headless (`try_probe.py`) at 390 × 664 and 1280 × 800 with the made-up profile: each main
  suggestion started in turn (slipping → Flashcards on Slipping words; fading → Fading words; the story's
  dialog over Home; the low tone → Tones flashcards; Mark → a Most used run; consonants → Consonants ·
  Common), each dropping it down the list, and an "Or" row; no script errors.
- **Fading words and fading phrases apart** (2026-12-02, the user: Refresh fading words gave นึกคำไม่ออก
  "I can't think of the word" on Words' Flashcards; "if it is treating them both as words then we should
  probably have a separate 20 phrases link from the homepage"). It was: fading took any card, and
  openTrySet always opened Words. Now Refresh *N* fading words is words only, and Refresh *N* fading
  phrases (72, 5 or more, the 20 most faded) opens Phrases' Flashcards on a set of them. A phrase is
  isPhraseCard's (a card in a topic of phrases, as Words that keep slipping already went), not isPhrase's
  guess, which takes สีแดง for one. `store.trySets[name].kind` says which; resolveTryScope makes a
  phrases scope of it. Checked headless (`fading_split_probe.py`, 390 × 844, 8 fading words from an
  adjectives topic and 8 phrases from Talking About Language): Home offered both (words first, phrases
  under it); words opened on Words with the 8 words only, phrases on Phrases with the 8 phrases only;
  no script errors.

### Try next for the whole app, by what you know, with Show more (2026-12-13)

The user: "it was added before some features / pages in the app. Can you review it…", "an option to load
more suggestions too in case the user doesn't fancy any of the existing ones", and "targeted at what the
user knows... no use suggesting typing if they can't read letters at all".

- **What the review found:** nothing for Build, Typing, Classifiers, Time, Write, vowels, the digits or
  Phrases' topics; nothing looked at whether you can read. A story turned down in Vocabulary was still
  offered; a word missed long ago and right ever since still counted as slipping; starting a set (Fading
  words) took the topic's place, so "Carry on with" it went; and a topic not begun was never offered.
- **What you can read** (`tryLetters`): a letter is held when its card is young or better (Alphabet or Thai
  Script topic, either direction) or its key is. `reads` is 70% of the 35 common consonants and 40% of the
  vowels; or, for someone who read before the app, 20 lines built right or five rounds typed.
- **New kinds, and what each needs first:**
  - vowels: 12 consonants held, or vowels begun; the nine first. Tones, digits: reads.
  - Write: 5 consonants held to trace, 15 from memory.
  - Typing, its path's next stage: reads, or for the two stages of words, 80% of those words' own
    consonants and 5 vowels held. Every stage done: the weakest keys.
  - Build: reads, and a story read or heard. A story with lines missed, again.
  - The everyday classifiers: 50 words known, or one begun; their Quiz: half of them begun.
  - Time: 8 of the numbers 1–10 known; Explore first, then Quiz.
  - New words (ones you've said No to in Vocabulary, most used first), phrases made of your words, words for
    a story 2 or 3 short, Phrases' topic: each a set of 10 at most, or the topic.
- **The consonants** are higher up (67, not 50) till you read, and always open on Common.
- **The order:** each suggestion has an area, and every one already listed from an area puts its others
  down 12, so the first three aren't all Cards. The day's jitter goes by kind, not by place in the list.
- **`prefs.tryFrom`** keeps the topic or list a set took the place of, for Carry on.
- **Show more** under the rows adds three at a time, till there are no more; it folds on leaving Home.
- Checked headless (`try2_probe.py`, `try2_more.py`, 390 × 664): a new learner, one with 200 words and no
  letters (no typing, Build or Write offered), one with half the consonants, one who reads with no words,
  and the made-up profile (19 suggestions); each suggestion of three of them opened, to its page; no
  script errors. Text size Largest and 1280 × 800 by eye.

### Check words you know, and phrases (2026-12-14)

The user: "would a refresh known words be a good idea on the try next section", then "also phrases". Fading
words goes by answers on Cards; a word only marked known in Vocabulary counted for good and never came back.

- **Check *N* words you know** (59) and **phrases** (56), 5 to 20 of them (`knownToCheck`): marked known 4 weeks
  ago or more, with no card answered either way. Each Yes doubles the wait (as long again as it's been
  known). The longest ago first; of one day's, the least common first, as ไป needs no checking.
- **The run** (`checkKnown`) is Vocabulary's own, going through all of a fixed set: "Do you still know it?". No
  makes a word not known, for Learn new words to pick up. Not Flashcards: hundreds of words you know
  would start there as new and crowd out those that need work. It isn't kept as a list to come back to.
- **`store.knownSince`:** `knownAt` is when a word was last asked, so a Yes again (in any list gone through
  again) made it one of this week's and moved it on the Words known chart. A word still known now keeps when
  it was first known (`markKnown`), and Home dates it by that; Undo puts it back. Dates already
  overwritten before this can't be recovered.
- **Phrases could hardly be marked known** (only those in topics of words, or a list): a phrase's dialog has
  "I know this phrase", as a word's has. One so marked isn't offered in Learn phrases from your words, and
  `vocabIndex` takes one only in topics of phrases for a phrase, so it isn't counted as a word.
- **Backups:** a section of its own, `knownSince` (v1): a new version of `known` would be held, not merged, by an
  older app. Known on both, the earlier first known; a later No takes it away. Golden file
  `v2-2026-12-14-known-since.json`, and checks in tools/backup_check.mjs.
- Checked headless (`known_check_probe.py`, in the shots folder) at 390 × 664: one on Cards, one just marked and
  one not due yet left out; 20 answered with a No and an Undo; this week's count unchanged after; a phrases'
  run; the dialog's button both ways; no script errors.

## Two infrastructure topics (2026-12-14)

The user searched Dictionary for "reservoir" and found nothing, and asked what else of its kind was missing
("power station, dam, that kind of thing"). Dam, irrigation and tunnel had cards; the rest had none.
- **Getting Around → Places**, after Town: **Water & Power: Dams, Pylons & Pipes** (`places-water-power`, 24)
  and **Roads, Industry & Public Buildings** (`places-roads-industry`, 25). 36 cards are new; the other 13
  (เขื่อน, ชลประทาน, ไฟฟ้า, สะพาน, โรงงาน…) are the cards the app had, word for word, so progress is shared.
- The new nouns are tagged (tools/specs/nouns.json) with classifiers for the word dialog: เสาไฟฟ้า and
  กังหันลม ต้น, หม้อแปลงไฟฟ้า ลูก, โกดัง หลัง, นั่งร้าน ชุด. ปล่องควัน has none: it's counted by ปล่อง, which has no card.
- frequency.py also picked up words carded since it last ran, so Most used grew by 35, 10 of them these.
- **13 stories** (the user's request, the same day; tools/specs/stories-2026-12-14-infrastructure.json), so
  every word in both topics is in one: the app lists 9 under Water & Power and 7 under Roads. One new card,
  ระยอง, in Thai Provinces & Cities.
- **Search stays strict on English spelling.** "Resev" was the user's typo in the report, not a request: it
  should find nothing.

## Home reviewed: mistakes, gaps and folds (2026-12-13)

The user asked for gaps and improvements, then of the list: "love all of it. not sure about folding the
panels, but... I'd like to see how it looks".

- **Mistakes:**
  - Cards' total counted the Alphabet's letters and tone syllables (`abc:` items). Not now.
  - Stories you can read *next* (it was "now") leaves out those read or turned down in Vocabulary.
  - A word right in its last 4 answers leaves Words that keep slipping (`slipList`, Try next's too).
  - Consonants are counted of the 35 common ones, and a letter's strength is one rule for the Alphabet's
    tiles and Try next (`letterStrength`: its best card, Alphabet or Thai Script topic, either direction).
  - Typing's keys ran 14px past the panel on a phone, and its switch touched the figures above.
  - **`wok` was two counters:** right answers after a week away, and Write's passes (`bumpDay('w')`), so
    "remembered after a week away" and the week's share right were off on days with both. They're `aw`/`awok`
    and `wr`/`wrok` now; `dayAway` and `dayWrite` read old days too, leaving out a day with both (they can't
    be told apart). Nothing stored is changed.
- **Gaps:**
  - Cards: Words and Phrases a bar each, and **Both ways**: how many are solid Thai → English (Understand)
    and English → Thai (Say). Not "recall": Recall is a mode.
  - **Practice, last 30 days** (`progressPractice`): Listen, Build, Time's Quiz and Write, each with its share
    right (5 answers or more) and the change (20 or more in each month); a row opens its page. Stories read's
    Listen and Build rows went, being there now.
- **Improvements:**
  - Alphabet, Classifiers and Typing **fold on a phone** (`pgFold`): name, a line, a thin bar of strengths.
    Folded at first; `prefs.homeOpen` keeps those opened. A wide screen shows them whole (mobile.css folds).
  - A panel with nothing to show is left out, and with no words known the headline asks rather than says 0%.
    A half-width panel left without its pair takes the row.
  - A day tapped in the calendar shows its figures on a line under it (arrow keys too).
  - Tones: the last 30 days once every tone has 8 answers in them (`tn` in the day's log, from today), a line
    on each bar for all time; till then all time, as before. Try next goes by the same figures.
  - The headline's next step (`progressMilestone`): "The next 10 common words take you to 75%."; the next 1%
    where 5% is over 100 words away. No date on it.
- Checked headless (`home2_probe.py`): a made-up learner at Larger and Largest, in E-ink and at 1280, and a
  new one; nothing past a panel's edge, folded or open; each Practice row to its page; a Tones answer
  counted; no script errors. On a phone 4,707px tall folded, 6,150 open (5,210 before, with less on it).

### One way in, one way to unfold, and periods in weeks (2026-12-13)

The user: "sometimes there is a button, sometimes an arrow. the arrow looks like the expand arrow, so I never
know what is going to happen when I click it (on phone). Also, the times are inconsistent - sometimes 3
weeks, sometimes 30 days". A closed fold's ▾ was turned on its side, so it looked just like the › that went
to a page.

- **Goes to a page:** an outlined **Open** at the right, on a panel's or part's heading (`pgLink`; only the
  button is tappable) and on Try next's and Practice's rows (`pgOpen`; the whole row is). No › on Home. A
  button that starts something says what: Refresh them, Mark more in Vocabulary, Practise these 6.
- **Unfolds here:** amber words and a ▾ (`pgShow`): Show more, Show letters / Hide letters, Show classifiers,
  Show keys. It stays put, over what it shows. A folded panel has its Open in its heading, so there's no need
  to unfold it to go there (Typing's Open Typing button went).
- Fewer ways to one place: Cards' heading (its Words went there too) and Classifiers' Everyday and The rest
  (both the List) have no Open of their own.
- **Periods, all in weeks:** what you did, *this week*; how often you're right, *the last 4 weeks*
  (`RATE_DAYS`, 28: Cards, Tones, Practice, the Quiz, Typing and its Keys page; they were 30 days); the
  calendar and the chart, *12 weeks*. Solid's 3 weeks isn't a period but how long a word's held, so it's said
  once, under Cards' key; the key's "(1–3 weeks)" and the chart's "for 3 weeks or more" went. What counts as
  solid is unchanged, and so is everything stored.
- Checked headless (`home3_probe.py`, `home3_open.py`, in the shots folder): at 390 (Larger, Largest, E-ink)
  and 1280, folded and open, nothing past a panel's edge; every Open tapped just outside its edge (46 tall to
  tap) and where it went; folds kept; no script errors.

## Resetting what Home shows (2026-12-01)

The user: "Is there a way to clear progress in settings? I think their should be". There was: Settings →
Reset all progress (flashcard history and the daily log), Clear vocabulary (Vocabulary's answers), Start
over (everything but downloaded audio). But Reset all progress left Progress's stories read and the
minutes not yet written, and neither redrew Home.

- **Reset all progress** clears `store.storiesRead` and the unwritten minutes (`studyPending`) too, and
  redraws Home if it's showing. Its line and its confirm say what goes ("Home's days studied and stories
  read") and what stays (settings, lists, Vocabulary answers). **Clear vocabulary** redraws Home too.
- Checked headless with the made-up profile: after the reset, no items, no days, no stories read, the 430
  Vocabulary answers and the lists kept; Home redrawn ("Days studied", "Flashcards: 0 solid of 50", "Tones").

## Home is Progress (2026-12-01)

The user, the same day: "I think this is good enough to replace the homepage... homepage was always a bit
crappy".

- **Home** (the Home icon on a desktop, Home in More on a phone, where the app opens) shows Progress: the
  first-time setup while it's pending (`renderSetup`), Progress after (`renderProgress` from there).
  Progress's own `'progress'` view and its More item went: they'd have been the same page twice.
- **The old Home's cards** (Words, Phrases, Stories, Vocabulary, Alphabet, Classifiers, Dictionary, Time,
  each with a line of what it does) went, with `renderHomeVocab` and their styles: every one is on the tab
  bar or in More. The section keeps the title Progress.
- Study time isn't counted while on Home, as it wasn't on Progress. A word marked known from a dialog
  opened on Home redraws it.
- Checked headless (`progress_probe.py`) at 390 × 664 (Larger, Largest), 1280 × 800, empty and Light:
  Home is the eight panels; with setup pending, the setup and no Progress; a fresh start opens on the
  setup; no script errors.

## Progress (2026-12-01)

The user: "A progress page in More... before Settings sounds good - can you have a think about what a really
good one might look like?", then, of the mock-up (an artifact, "Progress page mock-up"): "That looks insanely
good. please implement as-is, as best you can". Due today was left out on purpose (the user's call: it's
wanted, but as its own feature, later).

- **Where:** More → Progress, above Settings (on a desktop, the last item), till it became Home the same
  day (above). `#progress-section`, `renderProgress` drawing its panels into `#progress-body`. One column on a phone,
  the headline across the top and two columns from 900 wide.
- **The headline** (`progressHeadline`): the share of everyday Thai your words make up, a curve of the most
  used words' share in order (x on a square-root scale to 3,000), you as the dot under it, the hollow dot
  on the line what the *top* N would make up. Then words you know, this week's new ones, the share at the
  next milestone (100, 250, 500, 1,000…), Mark more in Vocabulary, and what the next 25 of the most used
  you don't know would add. **frequency.json** now has each word's subtitle `counts` and the `total` of
  every word counted (tools/frequency.py; the words and ranks unchanged). The 91% the list's words make up
  is the ceiling: names, numbers and letters aren't in it.
- **Known** (`progressKnown`): marked known in Vocabulary (not a phrase), or a word card whose meaning is
  solid on Flashcards (stability of 21 days or more, `PROGRESS_SOLID`). So it can be more than Home's
  "You know N words", which counts Vocabulary's alone. Dated by knownAt, or when it became solid.
- **The habit** (`progressHabit`): the streak and the best in the 400 days kept; 12 weeks of days (a column
  a week, Monday at the top, today outlined), shaded in quarters of the days' scores (answers, a story read
  10, a minute of study 3); this week (the last 7 days) against the 7 before: answers, right, days studied;
  where the time went this week. A day counts as studied with an answer, a story read, or 2 minutes on
  anything but browsing.
- **Words known over time** (`progressGrowth`): the last 12 weeks (or since the first, at least 2), the
  biggest day's jump labelled if 15 or more. Its chart grows to fill its panel beside the habit's.
- **Flashcards** (`progressCards`): every card with a meaning item, by stability (learning under 7 days,
  young 7–21, solid 21+), plus your lists' cards not started as New; right in 30 days, remembered after a
  week away (gradings 7+ days after the last), minutes a day on days studied.
- **Words that keep slipping** (`progressSlips`): word cards missed twice or more (both directions'
  lapses), those missed most in their last 4 answers first, 6 at most, each with its last 8 answers as dots
  (or "missed N×" before there were any). A row opens the word. **Practise these** opens them on Flashcards as
  a set of their own (Try next, below; a list "Slipping words" for a few hours before).
- **The Alphabet** (`progressAlphabet`): the 44 consonants and 38 vowels, tinted by strength, each grid
  under a line with its count ("Consonants · 24 of 44 solid", "Vowels · 9 of 38 solid"; the same day, the
  user: the vowels had "no summary text". One card still, the heading Alphabet, so it keeps its place
  beside the slipping words on a wide screen, the two 550 tall); a tile opens
  its letter's or vowel's dialog. **Tones** (`progressTones`): each tone's right answers on the Alphabet's
  Tones flashcards (its cards' reps less lapses, both directions); the heading names the weakest when it has
  10 answers and is 5 points behind the next. **Stories and Classifiers** (`progressMore`): stories you could
  read now (Vocabulary's Ready, by the known words above), stories read (the last 3, each opens), and
  classifiers solid, the Everyday ones, and the quiz's last 30 days.
- **Kept from now** (store.daily keeps 400 days, 60 before): `wa`/`wok` (`aw`/`awok` from 2026-12-13;
  gradings a week or more after the last), `v` (Vocabulary answers), `qt`/`qtok`, `qc`/`qcok` (Time's and Classifiers' quizzes), `w`/`wok`
  (Write's checks), `sr` (stories read), `t` (seconds by part: `progressPart`, counted every 15 seconds
  the page is in view and was touched in the last 90, or a story is read aloud; written once a minute and on
  hiding; not on Progress or Settings). An item keeps `h` (its last 8 answers) and `solidAt`.
  `store.storiesRead` (id → when): a story read aloud to its last line, or open 30 seconds with its last
  line seen (`watchStoryEnd`). What's new starts from today: before, the week's mix says it's counted from
  1 December, and "after a week away" shows – until 5 are in.
- Checked headless (`progress_probe.py`, with `progress_seed.py`'s made-up profile) at 390 × 664 (Larger and
  Largest), 1280 × 800, empty, and in Light: eight panels, no sideways scroll, nothing over a panel's edge;
  a slipping word's dialog and Escape back to Progress; Practise these → Flashcards on Slipping words; a
  letter's dialog; Mark more → Vocabulary at its top; no script errors.
- **No "Progress" title** (2026-12-02, the user: "we don't need it"): the h1 and `.pg-h1` went. As Home,
  the page opens on Try next, 12 from the top on a phone, as the other pages' top rows.
- **No "Or" in Try next** (2026-12-02, the user: "we don't need it"): the other suggestions follow Go,
  16 under it, each with its rule over it.
- **The headline's chart is 100 squares** (2026-12-02). It was the most used words' curve (share of
  Thai against how many of them, in order) with you as a dot under it, which the user found confusing:
  "who cares what 499 of the best words to know would mean", then "it needs to show it differently.
  what is the best thing you can come up with". Now "Of every 100 words said": yours filled in the
  accent, what the next 25 most used you don't know would add in a light accent, the rest empty, with a
  key (progressHundred). 20 a row on a phone, 10 beside the words from 720 wide. The third fact went
  with the curve: "77% at 500 words" is now "+N% of Thai this week" (the share the week's words added);
  the note on the next 25 is the key's second row. Checked headless (`home_100.py`) at 390 × 763 and
  1280 × 800 with 500 words known.
- **Links to their places** (2026-12-02, the user: "some deep links on the home page would be cool -
  definitely for Alphabet (consonants and vowels)", then "do the definitely and worth having ones"). A
  heading with a › (pgLink: its words in a button; pgGo opens the place from its top):
  - Alphabet's Consonants and Vowels lines: the Alphabet on that set, on its page last used.
  - Tones: the Alphabet's Tones on Flashcards (openAlphaCards). Not a run of only the weakest tone,
    which would need tone parts in the set menu.
  - Flashcards: Words' Flashcards, on the topic or list last on.
  - Stories you can read now: Vocabulary's list of them (openVocabStories('ready')).
  - Stories read: Stories' Read. This week's lines heard and built are rows of their own under it now,
    Listen and Build, each to its page (linesRows; they were a note on the end of its line).
  - Classifiers: its page last on; its rows to List (Everyday) and Quiz (Quiz, 30 days), which both
    went to the page last on.
  Checked headless (`home_links.py`): each lands where it says, at the top; no script errors.

## A noun's classifier in the word dialog (2026-12-02)

The user: "Let's add classifiers to the word page for nouns". Under the word's buttons, above its Tones
(it was under them at first; on a computer the Tones open with a syllable's rule, which left it out of
sight below: "I just opened tree/plant and I don't see it"), **Classifier**
(or Classifiers, for the 30 or so nouns with two, ปากกา's ด้าม and แท่ง): the classifier, which opens
its own dialog (‹ back to the word), what it counts, the counted phrase (ช้อนสี่คัน, four spoons) with ▶,
and any alternative or note, as the classifier dialog's examples (clfSection). data/classifiers.json
is fetched the first time a word opens, and the section added when it comes.
- **A line each** (the same day, the user: "keep classifiers where it is and make it a one liner with a
  link and speaker"): "Classifier", the classifier in the accent (opens its dialog; what it counts on
  hover), the counted phrase, ▶. What it counts, the transliteration, the English and any note are in
  the classifier's dialog. Sized to fit 390 at Larger: ต้นไม้'s two lines (ต้น, กระถาง) whole, a longer
  phrase cut with … (its English on hover). It stays above the Tones (1.0.468's place).
  Then what it counts in English in place of the phrase (the user: "I don't care about the long thai
  text like ต้นไม้สามต้น - it can say 'trees, plants' and 'plant pots' in English"): the classifier's
  `counts`, its semicolons commas ("trees, posts", "plant pots"), wrapping when long (คัน's). ▶ still
  says the counted phrase.
  What it counts opens the classifier's dialog too (the user: "that part should be clickable too").

- **Which cards:** by each noun's `cards` (tools/classifiers.py), not its Thai alone, which gave the
  wrong sense: Materials' หนัง "leather" would have been counted in films (เรื่อง), แก้ว "glass (the
  material)" in ใบ. A card is the noun when its English shares a word with the noun's ("car /
  vehicle", "cars"; plurals made singular), or it's in SAME (checked by hand: "airplane" for "planes",
  "food" for "meals"); never a classifier's own card ("(classifier) …"), a Script topic's (its English
  a spelling rule), or one in DIFFERENT (checked: slang and other senses, นม "breast", ชา "numb").
  `check` prints any new card with a noun's Thai that's in neither list, to decide. 203 word cards
  across 237 of the 248 nouns; the other 11 have no word card of that sense (แก้ว the drinking glass).
- **Data fetched with `cache: 'no-cache'`** (decks, the audio manifest and timings, classifiers,
  frequency). The user on localhost, after a hard reload, had 1.0.468's code but 29 November's
  classifiers.json, so no section: a page not under the service worker asks the browser, and Firefox
  served its own copy without asking the server, which sends no cache headers. Under the worker the
  request mode doesn't matter (cacheFirst). Seen in their Firefox's Cache Storage too: the worker's
  copy was still 1.0.464 with the old classifiers.json, so it had not stored a newer version yet.
- **A noun list, then every countable noun a classifier** (the user: "horn doesn't have one, tree stump
  doesn't have one. Do we have a list of nouns?", then "step 1 then step 2"). The cards had no part of
  speech. Step 1: tools/specs/nouns.json, a tag for each of the 8,568 word cards (tools/nouns.py: n a
  countable noun, m a mass or abstract one, p a name, c a classifier's card, x not a noun). "to …" and
  "(classifier) …" by rule; the other 6,780 tagged in six batches by Sonnet subagents, by the card's
  English and topic (a card with a noun sense among others is a noun), then sampled by hand: 3,432 n,
  1,149 m, 240 p, 130 c, 3,617 x. Not perfect (a holy day tagged x, an antidepressant m); step 2 looks at
  each noun again. `check` fails on a card without a tag, so new cards get one.
  Step 2's plumbing: tools/specs/noun-classifiers.json (a card's key to its classifier and counted
  phrase) goes into each classifier's `more` (tools/classifiers.py), which only the word dialog reads;
  the Classifiers section's examples, Flashcards and Quiz keep the hand-picked `nouns`. gen_audio records
  `more`'s phrases too.
  **Batch 1** (the 300 countable nouns without one, most used first by frequency.json's rank of their
  Thai): proposed by an Opus subagent from the 135 classifiers, every line read here. 109 get a
  classifier (เขา horn: ข้าง; ม้า: ตัว; บริษัท: แห่ง); 92 are **counted by themselves** (ประเทศ: สามประเทศ;
  วัน, ห้อง, คน), a new case: `"clf": "self"`, phrase number + noun, in the data's top-level `self`;
  the line shows the word in the classifier's place (a link when it's a classifier too: คน, ห้อง) and
  "itself: three countries"; 99 none, each with why (a sense the tagging got wrong, a kin term you have
  one of, a solfège note, unsure). Changed in review: แขก "Indian" (a slur sense) and ที่อยู่ none;
  มือ, เท้า, เขา counted two; nouns that are their own classifier as self (ห้าคน, not คนห้าคน).
  194 phrases recorded. Checked headless (`dict_clf3.py`): ม้า ตัว, ประเทศ itself, คน itself (opens คน),
  เขา ข้าง; ตอ (tree stump) comes in a later batch.
  **Batches 2–11** (the user: "can you do a bunch more nouns please. do all that you reasonably can"):
  the other 2,975 countable nouns, ten Opus subagents in parallel, from one brief
  (the scratchpad's INSTRUCTIONS.md, written from batch 1's review: self for nouns that count
  themselves, never คนห้าคน, สอง for pairs, null over a guess). Reviewed here grouped by classifier
  (each classifier's nouns in a list, so one in the wrong place stands out: คน 320, ตัว 245, แห่ง 105,
  ใบ 96…), and by Thai where an English looked odd. Two new cases came out of it:
  - **plain** (`"plain": true`, the data's top-level `plain`): a classifier the section doesn't have, its
    Thai and what it counts, with no link: ร้าน (shops), ฝ่าย, แอป, รัง, เข็ม (jabs), ท่อน, คูหา…
    67 nouns the agents marked "wants", written here.
  - **งาน for events** is plain too: the section's งาน is the land measure (ngan), so ปาร์ตี้เก้างาน
    linked to a dialog about land. งาน "work, event" counted by itself doesn't link either (NO_LINK in
    tools/classifiers.py; a self noun links only when the classifier of its Thai is the same word).
  - ตอ (tree stump, the user's example) came back none, "idiom card"; made self (สามตอ) here.
  Totals: of 3,275 countable nouns, 1,629 a classifier, 277 counted by themselves, 74 plain, 1,295 none
  (each with why: senses the tagging got wrong, ranks used as titles, maths and grammar terms, slurs,
  things you have one of, "unsure"). The agents' least-sure calls are mostly between two acceptable
  classifiers (เปียโน หลัง or ตัว, กล้อง ตัว or เครื่อง); the more common, everyday one was kept.
  data/classifiers.json is 600 KB now (gzipped by Pages, cached by the worker, fetched when a word
  dialog first opens).
- **No recordings for counted phrases** (the user: "recordings waste bandwidth and space for users -
  this app is already heavy. Delete the ones you created. They should all use phrases constructed from
  multiple samples"). speakAndWait says a phrase with no clip of its own from its words' clips, one
  after another: noun, number, classifier (self: number, noun), from `phraseParts` (filled in loadClf
  from every classifier's `nouns` and `more`, `plain` and `self`). Every caller works unchanged: the
  word dialog's ▶, the classifier dialog's examples, Read all, and Quiz. The speakers stay lit
  throughout (speakingText is the phrase); stopAudio ends it (partsRun). preloadClf fetches the words'
  clips. gen_audio records no counted phrases now; `--prune` removed 367 of them (the section's own
  from 2026-11-29 and batch 1's; 76 more are kept, as another card says the same) and 14 orphans nothing
  referenced, and the ~1,800 batches 2–11 had started on were deleted. Six plain classifiers with no
  card (so no clip: กองทุน, ป้อม, เต้า, เทือก, แง่ง, โลง) took their nouns back to none;
  tools/classifiers.py now refuses a plain classifier without a card. Checked headless (`clf_parts.py`,
  play() logged): ม้า's ▶ plays three clips, ร้านดอกไม้'s three, ตอ's (self) two.
- **The 35 missing classifiers added** (the user, of the 67 nouns shown with a classifier the section
  didn't have: "why don't we have them? can we add them?"). They weren't in the section's hand-picked
  set of 135 (2026-11-29). Each now has a card in two new Grammar → Classifiers topics, "Shops, Groups
  & Plans" (ร้าน, ฝ่าย, พรรค, แก๊ง, กลุ่ม, บัญชี, แอป, เกม, รายการ, โครงการ, แผน, ภาค, ชื่อ, เบอร์, เสียง,
  โรค, ทาง, ป้าย) and "Nests, Logs, Holes & Jabs" (รัง, กิ่ง, ท่อน, ไม้, ยอด, หลุม, บ่อ, คูหา, หอ, ช่อง,
  เตียง, เข็ม, แผล, ด้าน, ท่า, โครง, หลัก), a note with a counted phrase as the others' have, and an
  entry in the section's spec (tier 2, a category, those nouns as its examples). งาน's entry took events
  and jobs ("events, jobs; ngan (land: 400 m²)", its card too, under Time & events), so a party's or a
  funeral's link opens it rightly and NO_LINK is empty. The 67 nouns are ordinary entries now; the
  `plain` case stays in the tools and app, unused. 170 classifiers. The word dialog shows a classifier
  once where a noun is among its examples and its `more` both.
  Notes' counted phrases aren't recorded either: gen_audio skips a note's Thai that is a counted phrase,
  and speakAndWait loads the classifiers first if one is tapped before a word dialog has (75 more
  deleted, the old notes'; the old งาน card's English clip went with its English). The new cards'
  English is recorded, as every card's is (36 clips). Checked headless (`clf_parts.py`): ร้านดอกไม้,
  งานศพ, งาน and สะเต๊ะ each link to their classifier, whose dialog lists the new examples, and play
  their phrase from three (or two) clips.
- **The nones looked at again** (the user, of "only one each" reasons: "a shop has multiple windscreens.
  A scientist may have many bladders"; then "take a second look" at the unsure, "these are an important
  part of speaking Thai well - please add them" of the slurs, and "we can add these" of the 9 wanting a
  classifier). A classifier belongs to the noun, however many of it one person has. Five subagents
  redid 1,177 nones from a corrected brief (REDO.md: body parts, kin, vehicle parts, institutions,
  abstract and technical nouns all counted; null only for mass nouns, fields, not-a-noun cards, or real
  doubt), the slurs as nouns like any other (คน, or ตัว when the insult calls someone an animal: ควาย).
  Reviewed by classifier here; นม (breast, and the slang) took เต้า, widened to "breasts; khaens".
  Their "wants" (76, and the first 9) became **49 more classifiers** with cards, the section's entries
  and examples: กองทุน, ค่า, ตาราง, ป้อม, แง่ง, เทือก, เต้า, โลง in the two topics of the hour before;
  and two new topics, "Systems, Values & Lines" (ระบบ, ฟังก์ชัน, เมทริกซ์, วรรค, บรรทัด, ข้อหา, วาระ,
  สกุล…) and "Punches, Wheels & Shelves" (หมัด, ล้อ, หิ้ง, โตก, รู, รอย, ไฟ, แม่ for times tables…),
  the phrases written by a subagent and read here. 218 classifiers in the section. โตก's tone fixed
  (tòok, a dead syllable: audit_decks caught it). Recorded: the new cards' English and the Thai of the
  11 that had no card (61 clips with two spelling parts); still no counted phrase.
  Totals: of 3,275 countable nouns, 2,484 a classifier, 388 counted by themselves, 403 none (102
  unsure; the rest not really nouns, measured not counted, named one-offs). tools/nouns.py `rules` now
  drops a stale key (a card whose English changed). Checked headless (`clf_parts.py`): กระจกหน้ารถ บาน,
  ระบบนิเวศ ระบบ (once, though in both its examples and `more`), ขิง แง่ง, ควาย ตัว, พ่อ คน.
- **Listen: no previous line** (2026-12-02, the user: "on stories listen page - we do not need to have the
  previous line displayed - please remove it"). listenCard returns the card alone; `.sp-said` went. The
  card takes the room it left (the page fills the screen on a phone).
- **Stories found by title in the picker** (2026-12-02, the user: "When I search for a story by title in
  Stories / Topics picker it does not show up. I think it should"; it matched topics only, and Stories
  has no word search). storyTitleHits: every story whose title starts with the query, then has a word
  starting with it, then contains it; storyHitsSection lists them ("7 stories", the first 40) above the
  topics, each its title, group and description; a tap closes the picker and opens the story's dialog
  (Read, Listen, Build), which closes back to Stories. The box says "Search topics and stories".
  Checked headless (`story_search.py`): "cat" lists 7, Cat Servant first; tapping it opens it; Escape
  lands on Stories.
- **A story saved to the list on show appears in it** (the same day, the user: found "Please Hold" by
  the picker's search, bookmarked it into My Stories, "however when I closed the story dialog it was not
  in my stories"). It was saved; Stories' page, showing My stories, only faded rows taken out
  (storyListsChanged doesn't redraw, so a removed one can be saved back with a tap) and never drew new
  ones. Now it redraws the list when the list has a story not on the page. Checked headless
  (`story_save2.py`): My stories showing, the picker's Topics tab, "please hold", its bookmark, Escape:
  the list shows Please Hold above Old Friends.
- **Listen's and Build's middle at one height across lines and stories** (the user: in Meaning, "when
  the sentence in a button wraps to two lines, and you navigate to a story where the sentences … do not
  wrap, the speaker/what did they say/slower buttons jump around vertically"). It was kept still within
  a line only. Now its offset into the card is kept (state.storyPracticeMid, by page and mode) and put
  back on every draw, as far as the card has room; if it has to move up for a tall answered card, it
  stays there, so it moves rarely and only up. Checked headless (`sp_steady.py`, 8 lines across stories,
  answered and not, two-line answers among them): at 390 × 763 it moved once (324 → 300) and held; at
  664 three times, up, never back.
  Then Meaning's play row **pinned to the card's top** (the user's pick, offered as the way to never move:
  "pin to top of card sounds good"): it's no longer the middle (.sp-mid), and its answers are the foot
  (.sp-foot, margin-top auto, mobile.css), the reveal and Next line under them. Gap's line, Type's box
  and Build's line stay the kept middle. Checked (`sp_steady.py`): the row at 211 on every line and
  story at 763 and 664, two-line answers or not; once at 664 the page scrolled 17px to show Next line
  under a long answered card.
- **The end of a story: its buttons under the score** (the user: "on the 'how it went' review page of
  Listen - can you put the next story and read it buttons underneath the number of lines read and
  understood so scrolling is never required to press them"). practiceEnd: the score, Next story and
  Read it (.sp-end-btns), then the lines and the note, all in the card, the card from its top on a phone
  (it was centred). Build's end is the same. Checked headless (`sp_end.py`, 390 × 664, a 6-line story):
  the buttons end at 289 and 341, the tab bar at 608; Enter still takes Next story.
- **Build: one way, a speaker for the sound** (the user: "Build does not need separate From sound and
  English - just put a speaker button instead of 'hear it'"). No From English | From sound switch
  (buildMode is ignored): the card asks the English, and the app's speaker (practicePlayButton, P too)
  sits beside Check, and beside Next line once built, where the ghost "Hear it" was (.sp-btns-play: ▶
  then the button across). Nothing plays by itself till the line is built right, as From English was.
  Checked headless (`build_one.py`): no modes, the English, ▶ and Check; built, the line, ▶ and Next.
- **Lines and stories each with their own control** (the user: the story's ‹ › at the top and the lines'
  bar under it were "a bit confusing - I feel like I want to navigate the sentences with it. Can you
  think of a way…"; then "yes build it" to the plan).
  - Lines: the bar's segments are buttons (.sp-dot, a 5 px bar in a 32 px button; the line on show
    taller), "Line 3 of 6" under it (.sp-line-where); a swipe across the card and ← → too. practiceLine
    keeps each line's state when you leave it (LINE_STATE into run.saved), so a line goes back to as
    you left it, answered (your pick, the line, Next) or not (the same question); a line not yet seen is
    asked afresh. Only a first answer counts (results, bumpDay), so going back can't change the score.
    Next line goes to the line after, kept or new. The end page marks a line jumped past "–", not ↻.
  - Stories: ‹ › as before, "Story 3 of 19" under the title (it was "Line 3 of 6"), and the title opens
    the run's stories (showPracticeStories, a dialog of its own): a row each, ✓ once done to the end, the
    one on show in the accent; a row goes to it, its Read opens it, and closes back to the list.
  Checked headless (`sp_nav.py`, 390 × 664): segment 3, answered, segment 1, segment 3 again (answered,
  the same options), →, the last line, the end ("––↻––✓"); the list by its title: ✕, Escape and the
  backdrop close it, Read and Escape come back to it, a row moves to story 2. An answered Meaning card
  still fits (Next line 577, the tab bar 608).
- **The next clips fetched ahead** (the user: "when I navigate right on stories, there is a pause - is
  this audio loading holding up the page? what can we do?"). Drawing a story took 2–3 ms (headless,
  profiled); the pause was its first line's clip, fetched only once it was asked to play. practicePreload,
  on every draw: the line on show and the rest of the story's, the next story's first two and the one
  before's first, onto the audio queue's front, held in memory (queuePageAudio, keep). Checked
  (`sp_speed2.py`, play() logged): stepping on four stories, each first line played 2–3 ms after the tap,
  from memory (a blob: URL). Two cards' glosses the agents flagged as wrong: ชมพู่ "guava" in one topic
  (rose apple) and ดีปลี "chilli" (long pepper), left for the user.
- Checked headless (`word_clf.py`, 390 × 763): ช้อน shows คัน with ช้อนสี่คัน and "Also อัน"; its
  classifier's dialog opens and ‹ comes back to ช้อน; ✕, Escape and the backdrop from there close it
  all (the word was opened from Words' list); no script errors.

## The top of the page faded on an iPhone (2026-12-01)

The user, with a screenshot of Home on their iPhone: "the very top of this page is faded black. It
happens after I scroll on vocabulary page. It can reset and look normal if I scroll on a word list. it
shouldn't be faded black like this at any time".

- **Nothing in the app draws it.** There's no gradient at the top; it's iOS 26's scroll edge effect, which
  fades content scrolled under the status bar. A fixed or sticky bar of one colour at the top stops it:
  Safari carries that colour up instead (WebKit bugs 295843 and 305546 are about this behaviour). Our
  pinned rows are such a bar once scrolled (`html.scrolled`), which is why a word list put it right.
- **Why Home was faded:** a page opened from the tab bar, More or Home kept the scroll of the page before.
  Home opened as far down as Vocabulary had been, its cards under the status bar. `goTo` now scrolls to
  the top when the page changes (not between a section's own pages, such as List and Flashcards).
- **Pages with no pinned row** (Home, Vocabulary's lists) faded whenever scrolled. On a phone, once
  scrolled, a strip of `--bg` 12 tall (plus the safe area) is fixed across the top under the pinned rows
  (`html.scrolled body::before`, mobile.css). At rest there's none, so the background's glow stays.
- **Still there at rest (the user, on 1.0.449: "installed app, it's there at rest too"):** the strip
  is now always there on a phone, the status bar's height (at least 1px) at rest and 12 more once
  scrolled. Reports of an iOS 26.1+ fade in installed web apps ([qui #2520](https://github.com/autobrr/qui/issues/2520),
  [github-dashboard #108](https://github.com/nvorkinn/github-dashboard/pull/108)) are all with the
  status bar style `black-translucent`; ours has been `black` since 2026-10-04. None of their fixes was
  confirmed on an iPhone. If this doesn't do it either, the next step is theirs: drop
  `apple-mobile-web-app-status-bar-style` (the status bar then takes theme-color), which iOS reads only
  when the app is added, so it needs a delete and re-add from Safari.
- **Still there on 1.0.450, with a screenshot (Stories, at rest, Black):** the fade wasn't in the status
  bar but just under it, over the top of the page: the top edges of the topic button and the switch
  fainter than their bottom edges. A strip only the status bar's height wasn't taken for a bar. Now, on a
  phone: the pinned rows (`.section-bar`, `.dict-top`, `.time-top`, `.vocab-top`) are the page's colour
  at rest too (the hairline still only once scrolled), the strip is always the status bar plus 12 (the
  stage's top padding, so it covers nothing at rest), and the page's glow (the radial gradient) is off,
  as the solid rows cut across it with a visible edge in the themes that have one (not Black).
- **Still there on 1.0.451.** The user found the pattern: "if I scroll down the list pages (e.g. Phrases)
  and back up the fading is gone. It stays gone until I browse to home page or Vocabulary", and "The
  scroll has to be on a list page - not on home or vocabulary itself". So the list pages' pinned rows
  count as a bar and the strip on Home and Vocabulary didn't, and iOS only looks again on a scroll. The
  strip was `body::before` with `pointer-events: none`; iOS seems to find the bar by what a tap at the
  top would hit, which skips both. Now it's a real element, `.top-strip` (index.html, first in the
  body), that takes taps (a tap at the top of Home hits it, headless), and `goTo` scrolls a new page 1px
  and back (`nudgeTopEdge`, phones only, where the page can scroll; html.scrolled left alone meanwhile).
- **1.0.452 fixed it everywhere but Vocabulary's main page** (the user: "Vocabulary page still has the
  fade. main page. it does not persist across other pages though"). It's shorter than the screen, so it
  couldn't scroll and the nudge didn't run (Home is long enough). It's now 1px taller than the screen
  (`body:has(… .vocab-home:not([hidden]))`, mobile.css), so the nudge runs there too; Flashcards keeps
  its exact fit. Checked headless with touch emulated (`vnudge.py`; the nudge is touch screens only):
  Vocabulary and Home each scroll to 1 and back, html.scrolled stays off, Flashcards 844 of 844.
- Checked headless (`topfade_probe.py`) at 390 × 664 and 1280 × 800: Words scrolled to 400, then Home at
  0; Home scrolled shows the strip, its colour the page's; List → Flashcards → List within Words is as it
  was (goTo isn't used there); no strip on a desktop; no script errors. The fade itself is iOS's and can't be
  seen in Chromium: **to check on the iPhone.**

## The word dialog: I know this word on a row of its own (2026-12-01)

The user, with a screenshot of กล้วย: "[I know this word] - on my phone this is on the same row as the icons
but jumps underneath when you click it and it has the tick. 1. make it always underneath 2. give it some
bottom padding, like the tone box underneath. make the top padding consistent".

- **Why it jumped:** the pill sat in `.pop-actions`' wrapping row beside the bookmark, spell and ▶. At 390
  "I know this word" just fitted; "✓ I know this word" didn't, so it wrapped (at 430 both fitted).
- **Now** it's in a `.know-row` (flex-basis 100%) inside the row (`showWordPop`), so it always starts a
  line of its own, centred.
- **Spacing:** 14 clear above it (from the bottom of ▶'s icon) and 14 below it to the Tones' line. The tone
  box has 14 above the line under it too. It was about 22 above and 4 below.
- Checked headless (`know_probe.py`) at 390 × 664 (Larger and Largest), 430 × 844 and 1280 × 800, before
  and after a tap: always under the icons, the same place known or not, 14 and 14, no script errors.

## Vocabulary's run: a filled Done at the end (2026-12-01)

The user, with a screenshot of a topic's end (All 19 answered; Go through again; Select into list | Add all
to list): "this needs some kind of prominent close button - user may not want to perform any of the
actions and the done button is out of the way / out of user focus". "‹ Done" stays in the top-left corner.

- **Done** (`.vocab-finish`) is the last thing on the end card (`renderVocabRun`), under New words, Go
  through again and the list buttons. It's as wide as they are, 48 tall, and filled in the accent as Next
  is. It's `leaveVocabRun`, as ‹ Done is: back to the Vocabulary home at the top, or in Check new words'
  dialog, the dialog closed and focus back on its button.
- Checked headless (`vfinish_probe.py`) at 390 × 664 (Larger and Largest text) and 1280 × 800: Colors run
  to its end (19 answered), Done at 375–423 of 664, the run gone and the tree shown after, no script errors.

## Listen's answered options quieter, Next line › (2026-12-02)

The user, from an iPhone screenshot of an answered Meaning card: "the red and green wrong/right answers
look too much like clickable buttons and 'how it went' or 'next line' aren't the obvious next step. can you
1. make wrong/right answers a bit less prominent... and 2. add a > icon of some sort to the inside if the
'next line' / 'how it went' button".

- **The answers** (`.sp-options .learn-pill.correct / .wrong`, Listen's Meaning and Gap only): a 12% wash
  and a 1px edge in the colour, the text in `--ink`, and ✓ or ✗ at the left (`::before`), so right and
  wrong aren't told by colour alone (style guide §5). They were solid `--good` / `--again` fills, the
  `.learn-pill` look Flashcards and the quizzes keep (Flashcards moves on by itself; nothing to press).
  The side padding is 26px before an answer too (was 14), so the mark takes no room: nothing moves or
  rewraps when one is picked.
- **Contrast** (the tokens): the text 9.5–17.1:1; the marks 4.55–9.4 (at 16% Light's were 4.3 and 4.4,
  so 12%); the edges 5.4–11.4 against the panel.
- **Next line ›, How it went ›** (practiceReveal, so Build's Next line too): a › after the label
  (`.sp-next-chev`, aria-hidden, line-height 0 so the button stays 48 tall), the app's › as on Try next
  and the lists' rows.
- Checked headless (`listen_answered_probe.py`, Black and Light, 390 × 664 and 844, Meaning and Gap,
  a wrong pick): each option the same height before and after answering (52, 58); Next line › ends at 577
  with the tab bar at 608 (664 tall), as before; no sideways scroll; no script errors.
- **Then, the same day** (the user: "add the chevron to the 'check' button on Build", "remove the
  horizontal line separator between the right/wrong answers and the text and next line button section
  in listen"): Check › (nextChev, shared with Next line); Listen's card is `.sp-card.sp-listen`, and its
  `.sp-reveal` has no border-top (Build's keeps its rule, under the tiles). Checked headless
  (`check_chev_probe.py`, 390 × 664): Listen's rule 0px, Next line › still ends at 577; Check › 48 tall,
  disabled till the tiles are placed; no script errors.

## The Alphabet's Symbols and Digits sets (2026-12-06)

The user asked what ๆ was ("it isn't in the alphabet section"), then: "add a Symbols set and a Digits set".

- `ALPHA_SETS.symbols`: Tone Marks & Symbols' cards but the four tone marks (in Tones): ◌็ ◌ั ◌์ ๆ ฯ ฯลฯ.
  `ALPHA_SETS.digits`: Thai Numerals' cards written in digits, not its ๐–๙ overview card: the ten, then
  numbers (๑๐ … ๒๕๐ บาท, ๑๙.๓๐ น.). A set's `has` filters its topics' cards. Their progress is their own
  (`abc:symbols:ๆ`, `abc:digits:๑`), as the other sets' is apart from the topics'.
- Letters: `renderGlyphGrid` (#alpha-glyphs), square tiles; Digits' Numbers section wider tiles
  (`.glyph-grid.wide`). A tap says it and fills the line (symbols as a tone mark's: Thai name,
  transliteration, meaning; digits: transliteration, meaning); Details or a long press, the word dialog.
- Write: Symbols' marks are written on the faint อ, as the tone marks. From memory: Symbols (the user
  asked "are you sure the model doesn't understand the symbols?": it knew ◌็ ◌ั ◌์ ฯ of its 68, so
  they're checked as the vowels' parts are; ฯ, ฯลฯ and ๆ, with no carrier, part by part among the
  consonants and ฤ ฦ ฯ ๆ). At first ๆ was left out and Digits were Trace only, until the third model
  (below, the user: "writing digits is very valuable and worth the effort"); now both are From memory
  too, and `TRACE_ONLY_SETS` is empty. A digit is read among the ten digits only. With the old model
  cached (no ๆ or digits in its header), Check says "Needs the newer handwriting model: reload the app"
  rather than failing every drawing. Symbols' items are made once: checkWrite knows the item by
  identity, and a fresh list each call made Check do nothing (found by the probe).
- Checked (write_memory_probe.py, each guide drawn back From memory): Digits 10/10 pass, each failing
  as the next digit's shape; Symbols 6/6 (with ๆ), each failing as the next.
- Probe: learnthai-shots-out/write_memory_probe.py [SET]: each item's guide read off the pad in Trace,
  drawn back From memory and checked, then drawn as another item's shape (must fail).
- Recognition: a symbol's wrong answers are symbols (glyphKind `mark`), a digit's digits.
- Not yet: Progress's Alphabet card shows only Consonants and Vowels.
- Probe: learnthai-shots-out/glyph_sets_probe.py.

## Recognition: wrong answers of the card's sort (2026-12-06)

The user's screenshot: อื in Fading words with "fingernail / toenail" and "uppercut" as the other answers.
"When displaying a vowel in multiple choice, only other vowels should be options. likewise when a Thai
numeral is displayed, only numbers… otherwise they are too easy."

- `glyphKind(card)`: `digit` (Thai digits, by the Thai: ๓, ๒๕), `vowel` (the Alphabet's Vowels, and the
  topics in `GLYPH_TOPICS.vowel`), `letter` (consonants), `mark` (tone marks), or null for a word.
- `buildLearnTrial` takes the wrong answers of the card's sort from the cards in play. Too few there (one
  vowel in a list of words): a script card gets others of its sort from every topic (`glyphPool`); a word
  gets any card, as before. A word's wrong answers are never script cards while there are enough words.
  Also no wrong answer with the same text as the right one.
- Probe: learnthai-shots-out/glyph_choice_probe.py (a list of a vowel, Thai digits and words, both
  directions; `WORDS` to pick the list).

## Listen's Meaning: always three choices (2026-12-06)

The user's screenshot: in My stories, The Nosy Auntie's "Auntie: What's your name?" was the only answer.
`meaningOptions` took the wrong answers only from the run's other stories when it had two or more, and only
lines of the same shape (a speaker's against speakers'). My stories' other seven were narration, so there
were none. Now: the run's stories, then every story, then (still short) other lines with this line's
speaker put in front ("Auntie: …"). Probe: learnthai-shots-out/listen_meaning_probe.py (that list, before
and after).

## Progress's letter tiles: a lighter wash and a coloured edge (2026-12-02)

The user: Young's tiles were "a shitty brown/yellow"; "make the Young tile colour less muddy".

- **Why it was brown:** the tiles were `--hard` at 40% into the panel; on a dark theme that's a dark
  yellow, which is brown (#6a5217 on Black). Mixing in oklch, or 60%, still came out olive or mustard
  (compared side by side in all five themes, scratch `tint/tints.html`).
- **Now** (`.pg-tiles .pg-s1/2/3`): a 26% wash and a 1px edge in the colour itself, so the hue shows at
  full strength. All three tints alike (learning, young, solid), so they still read as one scale. A 2px
  edge was louder than needed at a phone's 28px tiles.
- **Contrast** (WCAG, the tokens): the letter on a tile 6.3–13.1:1 in every theme (was 4.3–9.4: Charcoal's
  Young failed 4.5); the edges against the panel 5.4–11.9:1 (3:1 needed).
- Checked headless (`tint_probe.py`, 390 × 844, seeded letters): Home's Alphabet panel in Black and
  Light; no script errors.

## A colour's wrong answers are colours (2026-12-02)

The user: "when viewing word cards, when seeing a colour, you should make all the recognition options
colours, otherwise it is too easy."

- **Data only, the Tone Pairs way:** `partners` on the colour cards (decks.json). Recognition offers a
  card's partners as its wrong answers first (partnersOf, buildLearnTrial), two of them, so all three
  options are colours, both directions.
  - Colors: its 14 colours (สีแดง … สีเงิน) list each other. Not สี, สีอ่อน, สีเข้ม or แกม, nor ฟ้า
    "sky / light blue" (a sky first, and beside สีฟ้า it would be a second right answer).
  - Adjectives (`adjectives-senses-qualities`): its 9 bare colours (แดง เขียว เหลือง ขาว ดำ ชมพู ม่วง
    เทา น้ำเงิน) list each other.
  - Studied anywhere: a topic, a category, Everything or a list (partnersOf falls back to every topic's
    partners for the card).
- ขาว and ดำ are the same cards (same key) in Tone Pairs and Sound Pairs topics, with partners there
  (ข้าว/ข่าว, ตำ). Their own topic's partners come first, so studied in a pairs topic they keep its
  near-homophones; elsewhere the two sets merge (partnerIndex), and either kind can come up.
- **No stray colours** (buildLearnTrial): the first check showed other adjectives with colours as their
  random wrong answers (ลื่น "slippery" with "white" and "yellow"). As a colour's options are always
  three colours, a colour among other words can't be the answer, which gives it away. So a card in a
  set that always shows two of each other (2 or more partners, `allPartners`) isn't a random wrong
  answer for another card, unless that leaves too few. Tone Pairs' sets of three go the same way. Not
  the Alphabet's letters: their look-alike groups take in most of them.
- audit_decks: no partner errors (the 2 errors it reports, Thai in two Classifiers cards' English,
  were there before). No new audio: nothing said changed.

## Recognition counts as a right answer (2026-12-02)

The user, on Progress's Alphabet: 0 of the consonants solid after going through them all right, some
several times, and some tiles gone from red to "a shitty brown/yellow". Asked what counts as solid: an
item's stability of 21 days or more (PROGRESS_SOLID), Thai → English; the brown is Young (7–21 days),
`--hard` at 40% on the panel. Simulated on the defaults, a card right in Recognition every time it came
due took 17 answers and about 4½ months to be solid. The user: "4.5 months is way too long", then "why
does it count as hard at all? it is ridiculous is it not?", then "ok count as good, keep the same-day rule".

- **Why it was slow:** a right pick counted as Hard (2026-10-06, "Changes to plain FSRS"), and Hard caps
  each gap at 1.2× the last, or a day more. That cap was meant for "only just"; on every right pick, a
  card hardly grew. For the Alphabet, recognising the letter is the skill itself, and its picks now have
  look-alikes in them (the next section).
- **Now** (scheduleItem): a right pick (`mc`: Recognition, and Type's Listen, which goes as Recognition
  does) is FSRS Good. Kept: a new card's first wait is Settings' "Recognised: first wait" (1 day), so
  the first check is still the next day; a right repeat on the same study day changes nothing, and a
  miss that day still lowers it. Existing cards keep their stability and grow as Good from the next
  right answer on a later day.
- **Checked** with the real scheduleItem (cut out of app.js in Node, settings at their defaults):
  Recognition right each time due: waits 1 → 4 → 14 → 43 days, Young after 3 answers (day 5), solid
  after 4 (day 19); Recall graded Easy: 3 → 11 → 34, solid after 3 (day 14). A same-day right repeat:
  stability 3.878 stays 3.878; a same-day miss: 1.943. A card at 3, right 30 days later: 35.7, solid in
  one answer (a success after a long gap counts for much more, as in plain FSRS).
- **Not changed:** the Young colour; the user only asked what it was.

## The Alphabet's Recognition: look-alikes as the wrong answers (2026-12-02)

The user: "some letters have lookalikes that are easy to confuse - do dek, do dau, koh khun etc. paw
pung, paw pan etc. We should include these for the user to select from in recognition. It is too easy
as-is", and "we also have topics in the app on lookalike / confused characters".

- **Why it was easy:** the Look-alike Letters topic's cards have `partners`, and Recognition offers
  them (partnersOf), but only for those cards. The Alphabet's are keyed `abc:ด`, which no partners
  list holds, so its two wrong answers were any two consonants.
- **Now** (buildLearnTrial): a consonant's wrong answers are its look-alikes first (lookalikesOf), from
  the cards in play, so Common never brings back a rare one; a letter with one look-alike gets one
  other at random, and a letter with none (ง, จ, ย…) two, as before. Both directions: Thai → English
  (ด with "t — turtle" and "kh — buffalo") and English → Thai (ด, ต, ค as the pills).
- **The look-alikes** (lookalikesOf): the Look-alike Letters topic's board groups, read from decks.json
  so the topic stays the source (บป ผฝ พฟ คศ รธ ดต ขชซ ลส อฮ), and MORE_LOOKALIKES, which it doesn't have:
  บ/ป/ษ, ค/ศ/ฅ, ด/ต/ค, ข/ช/ซ/ฃ, ผ/พ, ฝ/ฟ, ถ/ภ, ฎ/ฏ, ท/ฑ, ม/ฆ, น/ม, ห/ฬ, ฌ/ณ. Those were Write's
  WRITE_LOOKALIKES, written for messages that never came (its check scores all 44), so nothing used them
  and Write is unchanged. ฌ/ณ is new: every consonant in Noto Looped Thai compared pixel by pixel
  (scratch `glyphsim.py`, the share of each glyph's ink near the other's), ฌ/ณ scored 0.94, as close as ม/ฆ;
  most of the list's pairs scored 0.89–0.99 (ร/ธ, ห/ฬ, บ/ษ and ถ/ภ 0.7–0.8, kept as the topic and Write
  had them). ก/ถ (0.90), ข/ย (0.93), ผ/ม (0.91) and ย/อ (0.93) scored as high but differ more drawn large
  than the measure, which only aligns corners, says (scratch `lookalikes.png`), so they're left out.
- **Not changed:** the letter dialog's "Looks like" still shows the topic's group only.
- Checked headless (`lookalike_recog_probe.py`, 390 × 844): all 44 consonants Thai → English, 44 English →
  Thai, and Common's 35; every letter with look-alikes got two of them, or one and another; Common
  offered no rare letter; no script errors.

## The Alphabet's sets in parts: Common consonants, vowel groups (2026-11-30)

The user: "The vowel section is unique amongst those with flashcards and lists because we can't create
custom lists." Of the ideas offered (ready-made groups, ticking tiles, a Needs work group, My Vowels as
My Classifiers, words with a vowel), the user chose ready-made groups for now; for consonants, "All/Common".

- **The parts** (`ALPHA_PARTS`, `prefs.alphaParts` `{ set: part id }`; none or 'all' is the whole set):
  - Consonants: All | Common. Common leaves out the 9 rarest: ฃ ฅ (obsolete) and ฌ ฒ ฑ ฏ ฆ ฬ ฎ, each
    under 0.05% of the consonants in the app's Thai outside the script topics (`RARE_CONSONANTS`). The
    next, ฐ and ฮ at 0.08% (รัฐบาล, ฮา), stay: 35 letters.
  - Vowels: All | The nine (18) | Diphthongs (6) | Extras (6) | Before a final (8), the grid's sections
    (`VOWEL_SECTIONS`). Short and Long were there too till the user said "remove the long and short
    groups - won't need that" (the same day). Tones has none.
- `sizeVowelTiles` measures the first section shown: with the nine hidden it measured an empty one and
  drew Before a final's tiles 24 wide.
- **The menu, a tree as the topic picker's** (chips at first; the user, the same day: "the list with the
  buttons looks weird... more like topics"). Consonants and Vowels are headings with a caret that open and
  close (`alphaSetRowTapped`). The set in use is open when the menu opens. Under each, its parts as rows
  (`buildAlphaParts`, `.alpha-part`, as `.deck-row` in `.sub-decks`): a name, a line on what it holds, its
  count, the one in use outlined with ▶. A part picks its set too. Tones, with no parts, is picked by its
  row, its text indented past the others' caret. The menu stops above a phone's tab bar and scrolls
  (`fitAlphaSetMenu`): at 390 × 664 with Vowels open it's 526 tall, with 733 to scroll.
- **What follows the part:** Flashcards (`alphaScope`, a scope per part, its own engine) and Write
  (`writeItems`). Letters shows only the part (`markAlphaPart`, `.out-of-part`): the other tiles, and a vowel
  group or section left empty, are taken out. They were faded at first; the user, the same day: "there is
  no point in blanking out the other vowels... just don't show them". It's marked before `sizeVowelTiles`,
  which measures the tiles shown.
- **The topic button:** the set, then the part under it in the accent colour (`.has-part`). "Vowels ·
  Short" on one line was cut to "Vowels · S…" at 390. The two lines have negative margins, so the button
  stays 52 tall on a phone (42 on a desktop) and nothing under it moves.
- Checked headless (`alpha_parts_probe.py`, `ap_cards_probe.py`, `ap_h_probe.py`, `ap_tree_probe.py`) at 390 × 664, 430 × 844
  and 1280 × 800, with Largest text too. Flashcards went over 6, 8, 35 and 38 cards (Diphthongs, Before a
  final, Common, All), never a rare letter in Common. Diphthongs showed 6 tiles, Common 35. Write followed. The button
  stayed the same height. No script errors.

## Phrases and Stories from your words: one in your list is dealt with (2026-11-30)

The user (with a screenshot of All words known · 1, Add all to list shown but no Select into list): "it
shouldn't be in the count if I can't add it or sort it". A phrase already in your phrase list (the
target, `targetWords('phrases')`) wasn't sorted, so it was counted and shown, and Add all offered to
"count it as sorted", but Select into skipped it, as there was nothing to add. Now `phraseDone` (and
`storyDone` for Stories from your words, by your story list) treats sorted *or* in your list as dealt
with: out of the tabs' counts, the page's row, the list, Add all and Select into; in "Show N already
sorted", tagged **In list** when it was bookmarked rather than sorted. Taken out of the list again, it
comes back. A bookmark tapped on the page redraws it (`vocabListsChanged`, from `listsChanged` and
`storyListsChanged`), so the row leaves and the counts drop at once. A different target list (Change)
changes what counts as in it.

## Vocabulary's topics in a tree (2026-11-30)

The user: "the vocabulary page gets unwieldy when you have lots of topics added. I like how the page is
laid out just now, but it doesn't work for large numbers of topics. Can we keep the 'Top xxx words'
row but make the rest some kind of expanding tree". Most used's row stays as it was; under it
(`vocabTree`) a card a category: ▸ or ▾, its name and a bar of their words together (how many
topics beside the name for an hour; the user's call: "not needed"); open, its topics' rows (`vocabSourceRow`, unchanged: the bar, ›, Start / Continue / See)
inside it as plain rows with a hairline between, in line with the name. Word lists under "Your
lists", last; a whole category or group gone through, a row first in its category. Categories and
topics in the app's order, so each stays put; which are open is kept (`prefs.vocabOpen`), and going
through a topic opens its category.

Every topic and list gone through is kept now: the page had only the last 6 (`VOCAB_RECENT`), older
ones falling off. Remove from vocabulary still takes one off. Probed at 390×844, 390×664 at Largest
and 1280×800 with 13 topics in four categories: opening and closing, a row's dialog, a run from a row
and back (the categories open as left), nothing sideways.

## A story's dialog: Read, the bookmark and the toggles tidied on a phone (2026-11-30)

The user (a screenshot at a large text size: Read short with the bookmark in a grey circle beside it,
Transliteration and English at their own widths, Word gaps alone at the right on a row of its own):
"the buttons and bookmark are a bit of a jumble… what can be done to clean it up?" On a phone
(mobile.css) Read takes its row, the bookmark at the end; the three toggles grow from their own widths
to fill their rows (`.reader-toggles` is `display: contents`, Word gaps no longer pushed right): one
row at Larger at 390, and at Largest at 430; at Largest at 390, Transliteration and English, then Word
gaps across. The bookmark's grey circle was its :hover, which sticks after a tap on a touch screen: now
only where there's a pointer that hovers. Desktop unchanged.

## A run's card: the word dialog's bookmark, spell and play (2026-11-30)

The user: "can you add the bookmark, play-spelling and play buttons that the word dialog has to the
picker wizard word card?" Vocabulary's Yes/No card (any run, Check new words' included) has the word
dialog's row under the meaning, `#vocab-acts`: the bookmark (`reviewButton`, into your word list, a
phrase's into your phrase list, with its toast and Change), ก)) where the word has a spelling
(`speakSpelling`), and ▶ (`#vocab-play`, beside the word till then; P still plays). So a word can go
into a list as you go, not only from the run's end. Probed: the bookmark adds and fills, the next word's
is its own.

The toast it brings sat over No and Yes on a phone, taking the next tap: while a run or One by one
shows, toasts sit above the answers (mobile.css, 92 over the tab bar).

## Check new words in a dialog (2026-11-30)

The user (a screenshot: the stories' list, and under it a second pinned row, "New words in these
stories", and the card): "when I click on it on mobile it opens up at the very bottom and I have to
scroll down to see it… I also have trouble scrolling on this page… I think the word checker should be
a dialog." `startVocabRun` hid Vocabulary's home but not the phrases' or stories' list, so the run
came under the list, two pinned rows on one page. Now any page run hides all three, and Stories from
your words' **Check new words** (`VOCAB_STORY_WORDS`) runs in a dialog of its own, `#vocab-check`,
framed as Select into's (One by one's): the head "New words in these stories" / "1 of 5" with ✕, from
under the pinned row to the tab bar on a phone. `#vocab-run` itself is moved into its body
(`openVocabCheck`) and back after (`closeVocabCheck`), so the run's code is the same; `run.dialog`
tells `renderVocab` to draw the list under it. Its end's Again buttons stay in it.

Ways out, probed at 390×664 and 1280×800: ✕, the backdrop and Escape close it back to the list (the
focus on Check new words, or ‹ Done once none are left); a tap on the tab bar or on the list's pinned
row closes it, then does what it does; a word opened from its card (Escape, ✕) closes back to it;
Select into from its end opens over it and closes back to it.

Words into a list: its end already has the pair a run's end has, "N words you didn't know: Select into
list / Add all to list" (vocabActions), for the words you said No to.

## Select into's card fits its words (2026-11-30)

The user (a screenshot: ภาษาไทยพูดว่าอะไร over two lines at 40 px, the ▶ cut off at the card's foot): "the
text is too large and it spills off the card. it makes reading and swiping hard. I think other cards
shrink text, e.g. flashcards." `fitSortCard` (after each `renderPhraseSort`, on resize and once the Thai
font is in) shrinks the card's big Thai first, in 4% steps down to 60%, then every line together down to
70% (fitBack's floor); past that the card scrolls, as it did. The end card and ▶ aren't touched.
Probed going through 60 of One word short: at 390×844 none needed it; at 430×844 at Largest one did
(อยู่เมืองไทยนานแค่ไหนแล้ว, 52 → 48 px); at 390×664 (Safari's bars) nearly all do, the card being 293 px
tall, the Thai about 37 px at Larger. At 390×664 and Largest three of the 60 still scroll.

## Phrases and Stories from your words: the list buttons fill the row (2026-11-30)

The user (a screenshot, the two buttons at their own widths on the left): "select into list and add all
to list buttons should fill up the width". `.vocab-phrase-actions > button` is `flex: 1 1 0`, so Select
into and Add all are halves across the row (one alone fills it), at every width; Stories' Check new words
takes a row of its own under them (above them till later that day; the user's call: "[select into list] [add all to list] \n [check new words]"). Probed at 390, 430 and 1280: the pair spans the list's width.

## Phrases from your words: Two words short (2026-11-29)

The user's call, at about 250 words known: yesterday's 69 idioms added only 2 to the lists (ready 1, one
short 1), but 21 are two words short. Asked how many a third tab would show, then: "yes add the two
words short tab. keep the full descriptions, if the text wraps on the buttons, fine".

- **The set** (`vocabPhraseSets`): `short2`, the phrases with exactly two words not known. `missing` is
  now a list (one or two words) on both short sets, and every use takes a list: the row lights each, One
  by one lights each in the phrase and says "New words: สุขสันต์ happy (in greetings) · วันเกิด birthday".
- **The tabs:** All words known | One word short | Two words short (`PHRASE_KIND_NAMES`), the full wording
  kept: at 390 each is 118 wide and wraps to two lines within 44 tall. Its help: "Phrases you're two
  words from: the words you don't know yet are highlighted…"; empty, "None two words short."
- **Vocabulary's row:** "129 ready · 379 almost" (one or two words short), as the Stories row says (the
  user's pick, the same day: "129 ready · 220 one word short · 159 two words short" wrapped on a phone).
- **Two lit words side by side** (สุขสันต์วันเกิด) ran into one underline: `.vp-missing` after another (or
  after the hidden `.tw-gap` between them) has a quarter-em gap, none with Word gaps on (its space is
  there).
- Counts with the most-used N known (all suggested phrases, before sorting): two short 159 at 250, 111 at
  500, 74 at 1,000.
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/phrases2_probe.py`), the most-used 250
  known, at 390 × 664 and 1280 × 800: the row; the three tabs (44 tall); the help; สุขสันต์ วันเกิด and
  สวัสดี ปีใหม่ with both words lit and apart; Select into list's "New words: …"; I know this word on
  สุขสันต์ moving one from two short to one short (220 / 159 → 221 / 158); no sideways scroll, no script
  errors.

## Stories from your words (2026-11-29)

The user's request, after "stories ranked by what you know" was offered: "'Stories from your words' in
vocabulary - a bit like the 'Phrases from your words' feature". Their calls on the details: known is a
Yes in Vocabulary only ("we can integrate with recall later"); Ready is 0–1 new words and Almost 2–3;
each different word counts once ("KISS").

- **Why not all known / one short, as phrases:** a story has a median of 29 different words (10 to 79),
  a phrase two to five. Knowing the most-used 1,500, only 5 stories had every word known.
- **A story's words** (`storyWordsOf`): the words its reader lets you tap, i.e. each token of its passage
  (split on spaces and `|`, a label's colon off, `_` a space) that has a card of the story's own. A
  compound card whose parts the passage splits (ต่อมา as ต่อ|มา, 2,580 such in all) isn't one. Built for
  every story at once, with a Thai → story card map for words with no topic card shown.
- **The lists** (`vocabStorySets`): new words are those not answered Yes; **Ready** ≤ 1
  (`VOCAB_STORY_READY`), **Almost** 2–3 (`VOCAB_STORY_ALMOST`); fewest new first, then fewest words, then
  title. No tree, as the phrases have: the lists are short and the story groups (Easy, Medium…) track
  length anyway. Knowing the most-used 500 / 1,000 / 1,500 / 2,000: ready 2 / 18 / 41 / 67, almost 13 /
  64 / 111 / 156.
- **Vocabulary's row** (`renderStoryPanel`, `#vocab-story-panel`), under the phrases': "Stories from your
  words", "41 ready · 111 almost"; not tappable with all sorted. **Always shown** (the same day: the user
  couldn't find it, since hidden till a story is within 3 new words, which takes about 500 words known):
  with none yet, "None yet: mark more words you know", not tappable.
- **The page** (`renderVocabStories`, `#vocab-stories`, in place of Vocabulary's, as the phrases' is;
  ‹ Done or Escape back): Ready · 41 | Almost · 111, a line on it, the buttons, then the stories as
  Read's rows, 20 at a time (`VOCAB_STORY_PAGE`). Under each row's title, in the same card
  (`.vs-entry`), its new words lit as a phrase's (`.vp-missing`) with their meanings ("No new words · 18
  words" when none); a tap opens the word, whose I know this word moves the story up. A story opened from
  here lights its new words (`showStoryPop`'s `markNew`, worked out each time it's drawn, so ‹ back from
  a word you've just said you know no longer lights it).
- **Check new words · 27:** most of a story's new words are ones never answered (outside what you've
  gone through), and they count as new. This is a Vocabulary run (`checkStoryWords`) over the unanswered
  new words of the stories the tab shows, in their order, fixed as it begins (`VOCAB_STORY_WORDS`, its
  source kept in `storyCheckSrc`), not added to the page's recent lists; Done goes back to the stories.
  Each word is shown as Most used shows it (`storyWordShown` → `vocabWordCard`), else the story's card.
  Its end has the usual Again and add-the-ones-you-didn't-know buttons.
- **Select into list and Add all to list**, as the phrases': into your story list (`storyTarget`, My
  stories made if there's none), remembered in `store.storyChoices` (id → 1 added, 0 not;
  `SORT_CHOICES.stories`), hidden after, with Show 3 already sorted (tagged Added / Not added). One by one
  is the stories' dialog with the new words added under the first line (`newWords`), each opening its
  word. Add all asks first (`confirmAddAll`) and counts all as sorted.
- **Fixed on the way:** One by one's card (`.ps-card`) centred its content even when it was taller than
  the card, so at 390 × 664 a story with its new words pushed its group over the card's top edge. It's
  `justify-content: safe center` with its own scroll now. (Letting it not shrink pushed No and Add off the
  screen instead.)
- **Not done:** Recall's progress as known (later, the user's call); a story with 4+ new words never
  shows here, so Check new words only reaches the words of stories already within 3.
- Checked headless (`~/snap/chromium/common/learnthai-shots-out/vstories_probe.py`) with the most-used
  1,500 known, at 390 × 664 and 1280 × 800, and at 390 × 763 and 844 in Light: the row (41 / 111); the
  tabs; the buttons 44 tall; a new word's dialog and I know this word; a story opened from Almost with its
  new words lit (เสื่อ, ฝันดี); Check new words (249 words, Yes × 3, back with Ready 43 and 245 left, not in
  the recent lists); Select into list (the new words shown; Add, No, Undo leaving one added and sorted);
  Show 1 already sorted (Added); Add all (111 sorted, in My stories, Almost · 0); no sideways scroll, no
  script errors.

## 70 more idioms and proverbs (2026-11-28)

The user's call: "I think we should have more idioms - they are really interesting and a great
motivation to learn. stuff like 'measure twice, cut once' - 'dog eat dog' - 'every man for himself'
etc. how many do we have currently and can we add a load more?" There were 70 (four Idioms &
Proverbs topics) and 9 Southern. Now 139 and 9: three new topics of phrases in Culture & Values →
Language & Literature, after Talk & Relationships:
- **Animals** (25): ปลาใหญ่กินปลาเล็ก (the strong prey on the weak), เสือนอนกิน, ฆ่าช้างเอางา, ช้างตายทั้งตัวเอาใบบัวปิด,
  แมวไม่อยู่ หนูร่าเริง, กระต่ายตื่นตูม, วัวลืมตีน, หมาหวงก้าง, คางคกขึ้นวอ, ยิงปืนนัดเดียวได้นกสองตัว…
- **Caution, Effort & Money** (23): กันไว้ดีกว่าแก้ (the nearest to measure twice, cut once; the note
  says so), ได้คืบจะเอาศอก, เข็นครกขึ้นภูเขา, ฝนทั่งให้เป็นเข็ม, ไฟไหม้ฟาง, ตำข้าวสารกรอกหม้อ, ตัดไฟแต่ต้นลม,
  ได้อย่างเสียอย่าง…
- **Talk & Character** (21): ฆ้องปากแตก, พูดไปสองไพเบี้ย นิ่งเสียตำลึงทอง, ไปไหนมาสามวาสองศอก, น้ำกลิ้งบนใบบอน,
  หน้าเนื้อใจเสือ, ขิงก็รา ข่าก็แรง, คบคนให้ดูหน้า ซื้อผ้าให้ดูเนื้อ, รักพี่เสียดายน้อง…
"Every man for himself" was in already (มือใครยาวสาวได้สาวเอา, People & Behaviour). Only sayings
in their usual, school-list wording (docs/thai-writing.md, "Sayings in their usual words"), none a
duplicate of one in the app; English gives the meaning (an English idiom where there's a match), the
note the literal image, as the other four topics. Each has its words; 34 words were new, in **Words in
Animals & Caution** (25) and **Words in Talk & Character** (8), and เนื้อ "deer (old word)" in Words in
Wisdom & People, since Talk & Character's has เนื้อ "texture (of cloth, wood)" and a topic can't hold
the same Thai twice. A few senses were added for a saying's meaning: กัน "to guard against",
ปิด "to cover (up)", ความ "a matter, an affair".
Built by **tools/add_idioms.py** from **tools/specs/idioms-2026-11-28.json** (the sayings, the new
words with translit, and the sense a bare Thai takes): it resolves each word to a card that exists
(the sayings' word topics first, never Thai Script's spelling cards, which it had picked at first),
makes the rest, joins the words' translits for the saying's, and reports each sense it chose. The
new topic ids are in tools/topic_kinds.py's IDIOM_TOPICS. audit_decks (0 errors), stories.py check,
spelling.mjs run.
**Checked on the web** (the user's call: "search the web for these idioms please"): three agents, a
topic each, searched every saying's exact Thai and meaning, mostly against Thai Wiktionary (which
follows the Royal Institute's dictionary), trueplookpanya's and Wongnai's idiom lists and gotoknow;
dictionary.orst.go.th and Longdo couldn't be fetched. Fixed from it: สอนจระเข้ให้ว่ายน้ำ means teaching an
expert what they already know (it had "teach a rogue new tricks"); **อย่า**เอาไม้สั้นไปรันขี้ (the usual
form; รัน "to strike"); รู้ไว้ใช่ว่า ใส่บ่าแบก**หาม** (หาบ before); ตาดีได้ ตาร้ายเสีย dropped (no source);
narrower or truer meanings for ปลาใหญ่กินปลาเล็ก (not "dog eat dog", which is everyone against everyone),
ลิงหลอกเจ้า (mocking behind their back), ตีปลาหน้าไซ, ม้าดีดกะโหลก, ไก่แก่แม่ปลาช่อน, น้ำลดตอผุด (when power
goes, misdeeds surface), น้ำเชี่ยวอย่าขวางเรือ, ขิงก็รา ข่าก็แรง (neither gives an inch; what รา meant is
lost, and its card says so), ต่อความยาว สาวความยืด, คนล้มอย่าข้าม; notes for กระต่ายตื่นตูม (a bael fruit on
a palm leaf), ผีซ้ำด้ำพลอย, พูดไปสองไพเบี้ย… (two pai in cowries). Found in no source but standard and
kept: หน้าเนื้อใจเสือ, ฝากเนื้อไว้กับเสือ, ช้างเท้าหน้า, รักพี่เสียดายน้อง, คบคนให้ดูหน้า…, ไปไหนมาสามวาสองศอก,
ม้าตีนต้น. The topics were rebuilt from the corrected spec. Recorded with gen_audio.py (edge-tts,
installed that day for Python 3.14 into ~/.local with the old 3.12 pip, the user's OK): 226 clips.

## Phrases from your words: no drill fill-ins (2026-11-28)

The user's call: "some of the phrases in the phrase suggester in vocabulary are pretty poor - e.g. 1
o' clock, 2 o' clock. We should probably exclude ones like these as they are not really useful in the
same way as 'happy new year' or an idiom is" (asked the best way: hand-marking, since a "has a
number" rule misses quarter to six and two hours and catches welcome to 7-Eleven; then "draw up the
list, I'm happy with a summary"). decks.json's `suggest: false`, on a phrase topic (its cards all out,
`suggest: true` on one bringing it back) or on a card; `phraseSuggested` in vocabPhraseSets skips
them, so they're in neither Ready nor One word short, nor One by one; everywhere else (Flashcards,
the Dictionary, the topics) they're as before. A card in another topic too is suggested from there
(what time shall we meet? is in Plans & Invitations). audit_decks.py checks the field (false on a
topic of phrases, true / false on its cards); stories.py leaves it out of a story's copy of a card.
77 of the 668 left out:
- Whole topics, but for: Telling the Time: Day (at what time?), Night (all), Minutes (what time is it
  now?, what time shall we meet?), How Long & How Long Ago (how long?, how many days?, many years,
  have you been waiting long?, not long at all), Classifiers: This One, How Many & Each (a coffee,
  please; another glass, please; how many people?; both of them; I'll take the red one).
- Cards: Saying the Date's dates (the 21st, 21 October, Tuesday 21 October, the year 2569, on the 1st
  of every month, from the 5th to the 10th, by the 30th); Small Talk: About You's specifics (three
  years in Thailand, two children, I'm thirty, near Sukhumvit); Everyday Responses' "is not / not";
  Sentence Patterns' examples (tomorrow I'll go to the sea, learning Thai for two years, mum had me go
  shopping, I bought it for Mum, she was chosen as leader, I got to go to Japan, after eating …);
  Business's "by Friday".
The rule for new phrase topics: a pattern drilled by filling its slot (hours, dates, amounts, this /
that + classifier) is `suggest: false`; set expressions, questions, replies, greetings and idioms
aren't. Checked headless (scratch `sugg.py`) with the Day and Classifiers words known: 6 am, this book
and two rooms not listed; at what time?, a coffee, please and I'll take the red one listed; no script
errors.

## One by one: its words open the word dialog (2026-11-28)

The user's call: "in the select into wizards (and similar wizards) - it should be possible to
click/tap words and have the word dialog open. closing the dialog would take you back to the wizard.
for the 'one word short' phrase select into wizard - the New word: xxx should have the xxx clickable
as well". Every Select into / Add words / Move / Remove run is One by one (`#phrase-sort`,
renderPhraseSort). On its card a phrase's Thai is its words (phraseSpans; Vocabulary's phrases bring
theirs, a topic's from phraseWords), each a `.ps-word` that opens that word's dialog; a word's Thai is
one; the missing word keeps its accent underline and opens too, as does the Thai in **New word: …**.
They're dotted underlined (as `.say`), the accent on hover and focus, Enter / Space from the keyboard;
the rest of the card still plays it. The word dialog is now after One by one in index.html, so it's
over it (both `.modal`, the same z-index), and One by one's keys (←, →, Escape) stand aside while a
word is open, so Escape closes the word, not the run. A close (✕, the backdrop, Escape, a swipe down)
leaves One by one as it was, on the same card. Stories' cards (a title and a first line) have no
words to tap yet. Checked headless (scratch `pswords.py`) at 390 × 844, One word short: ผมไม่เข้าใจ
as three words, ผม opens over the run (elementFromPoint: the word dialog), ✕, Escape and the backdrop
each back on "1 of 61"; a tap elsewhere on the card doesn't open anything; no script errors.

## Closing a word opened from a story goes back to the story (2026-11-28)

The user's report: "when you have a story open and you click on a word… When you close the word
dialog, the app should drop you back in the story, but it actually takes you to the story list page".
The story is the word dialog in its story look (showStoryPop), and a word or phrase tapped in it is
the next page of the same dialog (popEnter, ‹ back), so ✕ shut the whole dialog. Now each page
stacked by popEnter notes whether it was a story (`story` on its `back` entry), and the user's own
closes (✕, the backdrop, Escape, a swipe down: `closeWordPop`) go back to the latest story in the
stack, however deep (story → word → another word: ✕ is the story), and close only from the story
itself or with none under. Closes the app does itself (a tab, Open in topic) still shut it
(`hideWordPop`). Checked headless (scratch `storyclose.py`) at 390 × 844: story → word → ✕, Escape and
the backdrop each show the story again, ‹ hidden; ✕ on the story closes; no script errors.

The same day (the user's call, after asking "are there any more cases like this?"): a phrase's dialog,
a letter's, a vowel's, a tone mark's and the tone table are such pages too (popEnter's `{ home: true }`,
the back entry's `home`, which replaced `story`): a word opened from one, ✕ is back on it. A word
isn't: word → word → ✕ still closes, ‹ being the way back along a chain of words. Checked headless
(scratch `homeclose.py`): phrase → word → ✕ the phrase, ✕ closed; letter ก → a word → Escape the
letter, ✕ closed; the story case as before; no script errors.

## Recall: Hard and Easy (2026-11-28)

The user's call: "change the options to only have 2 - Hard and Easy... swiping left is hard, right is
easy". Recall's grades were Very Hard / Hard / Easy (FSRS Again / Hard / Good); now two buttons, half
the row each: **Hard** (red edge, FSRS Again, 1) and **Easy** (green, FSRS Good, 3), as the swipe
left and right. Hard is the miss rather than FSRS Hard, so a word you couldn't bring back comes round
a few cards later and is counted as forgotten; with only two grades, one has to be the miss, or a
forgotten word's wait would keep growing. Keys: ← or 1 Hard, → or 2 Easy, Enter Easy.
Settings → Scheduling: "Very Hard: wait (minutes)" is **Hard: wait**; FSRS Hard's first wait, now
only for a right answer in Recognition or one typed in Listen, is **Recognised: first wait (days)**,
so two settings aren't both called Hard. Checked headless (scratch `rec2.py`) at 390 × 844: the two
buttons 179 wide each, ←, the Easy button and a left swipe each move on, no script errors.

## Flashcards: a swipe for ‹ and › (2026-11-28)

The user's request: "in the flashcards section of Words, Phrases, Stories, please add swipe
functionality to navigate to next and previous (where appropriate). swiping on a card should work the
same as left nav or right nav buttons". Stories has no Flashcards page (Read only since 2026-11-22),
so it's Words' and Phrases', and the Alphabet's, which is the same card.
- **The swipe** (`bindCardSwipe`, `CARD_SWIPE` 60 px): left on the card is › (`goNext`), right is ‹
  (`goPrev`), only while they show and work: Browse and Recall, not Recognition or Type (they hide ‹
  ›, and goNext/goPrev refuse there too), nor a single card. The card follows the finger (or the
  mouse) across; let go past 60 px and the next card eases in from that side (48 px, .16 s), short of
  it, it eases back. A drag more up than across scrolls; the click after a swipe is swallowed
  (`swallowClickUntil`), so it doesn't turn the card. Reduced motion: no slide.
- **touch-action** on the card is `pan-y pinch-zoom` (mobile.css had `manipulation` for buttons and
  the card): the browser keeps vertical scrolling and pinch, and leaves across to the page; still no
  double-tap zoom or tap delay. `.card.swiping` turns off the transition and text selection.
- Checked headless (scratch `swipe_probe.py`, `swipe_probe2.py`) with touch at 390 × 664 and the
  mouse at 1280 × 800, Greetings & Politeness in Browse: left 1 → 2 → 3, right → 2; a 30 px drag and a
  vertical drag left it; a tap on the card's corner turns it and again back (a tap on the Thai says
  the syllable, as before); a swipe on the turned card goes on, the next card front up; Recognition:
  a swipe does nothing; no script errors.
- **Back in Recognition and Type** (2026-11-28, the user's call: "we should be able to swipe left to
  navigate back in the same way we can navigate right to navigate forward"; a swipe left already
  skipped on): a swipe right shows the card before as it was left (`state.trail`, the last 50, each
  with the queue it was in and its answer): an answered card comes back answered, flipped, its pick
  or typing marked, so it can't be graded twice; a skipped one comes back to answer. Going on from
  there (a swipe left, an answer's pause, Next) retraces the cards come back past (`state.ahead`)
  before the stream moves on. A fresh stream, a mode left and come back to, or the first card: a swipe
  right springs back. Checked headless (scratch `backswipe.py`) at 390 × 844 with the pause made long:
  Recognition and Type, answer, left, left, right, right shows the answered card still answered, one
  grade saved; left three times reaches a new card; no script errors.

## Settings → App → Updates: Check for updates (2026-11-27)

The user's request: "sometimes when I push, it takes long time for my phone to detect there is an
upgrade available, even when I restart the app. Is it possible to add a button to the settings page
to check for new version / install new version?"
- **Why it's slow:** sw.js looks for a new version only on a navigation (`refreshShell`), and a
  home-screen app on an iPhone often resumes rather than relaunches, so there's none. When it does
  look, a new set is stored only once it has looked the same for SETTLE_MS (a minute, for GitHub
  Pages' publish), across launches if the phone stops the worker; then the bar, then a reload.
- **The row** (`#update-help`, `#update-check`; `renderUpdateRow`, `checkForUpdate`): "This version
  is from 27 Nov, 23:24." (the saved app.js's Last-Modified: on GitHub Pages, the deploy's time) and
  **Check for updates**. It says Checking…, then "You have the latest version.", "A new version is
  downloaded: restart to use it." (the button then **Restart now**, a reload; the new-version bar is
  hidden, the button says it) or "Couldn't reach the server. Check the connection and try again."
- **How:** `registration.update()` first: a new sw.js installs (its install stores the files) and
  takes over (`controllerchange`). Otherwise a 'check-update' message to the worker, which fetches
  the shell as refreshShell does and, if any file's version differs, stores the set at once, without
  the settle wait (the user has just pushed and is waiting for it), replying on a MessageChannel. A
  check in the middle of a publish could store a mix; the next launch's refreshShell then sees the
  difference and stores the settled set. Without a service worker the row says updates come with
  the page.
- Checked headless (scratch `update_probe.py`, `offline2.py`) against the local server at 390 × 664:
  the version line; Check → "You have the latest version."; app.js touched (a new Last-Modified) →
  "A new version is downloaded…", Restart now → reloaded, then the latest again; on a second server
  stopped mid-test (the page from the saved copy) → "Couldn't reach the server…"; no script errors.
  (Chromium's offline emulation doesn't reach the worker's fetches, so the server was stopped.)

## The new-version bar: looked for in the foreground, and which versions (2026-12-03)

The user asked whether the app still says when a new version is out, or only in Settings. It did, but
only at a launch: "yes, check when it comes back to the foreground. Can you mention current version /
date and new version / date in the notification?"
- **Back in the foreground** (app.js, registerServiceWorker): on `visibilitychange` to visible the page
  asks the worker to look (`{ type: 'refresh' }` → `refreshShell()`, as a launch's navigation does,
  with its settle wait) and calls `registration.update()` for a new sw.js. At most every 2 minutes
  (`UPDATE_LOOK_MS`; the launch counts as a look), as each look revalidates the ~80 app files (mostly
  304s), and not while the bar is up or Settings has a new version waiting.
- **The bar says which:** "New 1.0.554 · 3 Dec, 15:20" over "Current 1.0.552 · 3 Dec, 14:05", Reload
  beside. sw.js sends the new version with `update-ready` (`versionInfo`: version.js's `APP_VERSION`
  and app.js's Last-Modified, read before the set is stored; from its own cache for a new sw.js); the
  page gives its own `APP_VERSION` and the date it was launched from. Two lines at 14 in a grid (labels
  muted), so the bar stays 64 tall and the toast's place over it holds. A message without the version
  (from an older sw.js) shows "A new version is ready." as before.
- **The launch's date kept** (`runningStamp`): the worker's cache gets every stored version while the
  old code runs (and a deploy restamps every file, cards-only ones too), so asked later it gave the new
  copy's date. Settings → Updates' "This is version …, from …" now uses it too; it could show this
  code's number with the new copy's date.
- **Found on the way:** version.js changes with every commit, cards-only ones too, and it isn't under
  data/, so since it came (2026-12-01) every push had shown the bar, against the 2026-10-26 call (no bar
  for cards and stories). `store()` leaves version.js out of its "code changed" test.
- Checked headless (`update_bar_probe.py`, `update_bar_probe_throttle.py`, 390×844 Dark and Light),
  against a copy of the site on :8791 with the look every 5 s and the settle 3 s: launched with no bar;
  back within the 5 s, nothing fetched; after it, one look; a cards-only push (version.js, decks.json,
  every file restamped) stored with no bar; a styles.css change brought the bar, "New 1.0.554 · Dec 3,
  11:34 PM / Current 1.0.552 · Dec 3, 11:34 PM", 64 tall, nothing cut off; Reload → 1.0.554, the bar
  gone; no script errors.
- **Check for updates doesn't move anything** (the same day, the user: "when I click on check for
  updates the text disappears and the page jumps"): the line under the button became "Checking…", then
  the outcome before the version line, a line shorter, then longer. Now Checking… is on the button
  (full width on a phone, so its box holds), the version line stays, and the outcome is a toast (✓ and
  green for the latest / downloaded). Only a failed install still adds to the row: its explanation and
  Reset app files. Checked (`update_check_jump_probe.py`, 390×664, against the copy on :8791, sampled
  every 50 ms): nothing new, then app.js restamped; the line's text and height, the button's box and
  the next row's top never changed, no scroll; the toasts "You have the latest version." and "A new
  version is downloaded: restart to use it.", the button then Restart now; no script errors.

## version.json: one file to check, and only what changed (2026-12-03)

The user asked whether GitHub Pages writes some file last that could be checked alone, or whether a
"build hook" or "repeatable build/deployment" could do it; then: "yes, build the hook version".
- **What we found:** no file goes last. Pages switches the site in one go, but its CDN (Fastly; Bangkok
  for the user) drops each file's copy separately, so for a while an edge can serve a mix. A query
  string doesn't get past the CDN (`version.js?probe=…` was a HIT at once), and the ETags are
  modification time and size (`"6b119842-171"`), all new on every deploy. So each look revalidated every
  file, waited for the site to look the same for a minute (SETTLE_MS), and then downloaded the whole
  set, ~17 MB with decks.json's 10.5, even for one card. Pages serves the files as committed
  (`.nojekyll`; checked: three files' SHA-256 the same live and in git).
- **version.json** (repo root, written by `tools/version_manifest.mjs --write` in the pre-commit hook,
  after version.js's bump): `{ version, date, files: { path: hash } }`, a hash the first 16 hex digits
  of the file's SHA-256, from the index (what's being committed). The files are sw.js's SHELL, read by
  running sw.js's top level in `vm` with the worker's globals stubbed, so the list stays in one place;
  `''` is index.html. The date is the commit's (the hook's) time.
- **The look** (sw.js `lookOnce`): fetch version.json alone. Its version is the cache's → nothing to do
  (one small request, a 304). Otherwise fetch the files whose hash differs from the one stored with each
  (`x-learnthai-sha`, set when stored), hash each, and if all match version.json store them and it
  together; if any doesn't (the CDN mid-switch) store nothing and look again. A launch's or the
  foreground's round is 6 looks 20 s apart; Check for updates' 3 looks 4 s apart, then "A new version is
  on its way. Try again in a minute." The bar comes when a changed file is outside data/ and isn't
  version.js; its New line is version.json's version and date. SETTLE_MS, the pending note and the
  ETag comparison are gone.
- **Install** (a new sw.js) stores every file with its hash (`fill`), and version.json only if every
  file matches it, so the next look fixes any that didn't. SHELL_CACHE went to v30 for the hashes, so
  this deploy's first launch downloads the whole set once more.
- **A local server** (python3 -m http.server, `LOCAL` by hostname) serves the working copy, which can
  differ from the last commit's version.json for good: there, a file that's new and the same all round
  is taken as it is, and the stored version.json says what was taken. Uncommitted edits arrive at the
  next commit (its new version.json); a hard reload shows them sooner. On Pages a mismatch is never
  taken: the next launch or return looks again.
- **A stale version.json can't be pushed:** tools/hooks/pre-push runs `--check` on each pushed tip (the
  version and every hash against that commit's files) and refuses on a mismatch, which only a commit
  made without the hook (`--no-verify`) could leave. `--dir DIR` writes one for a test copy of the site.
- Checked headless (`version_json_probe.py`, `version_json_local_probe.py`, 390×844) against a copy of
  the site on :8791 with the looks 2 s and 1 s apart, reached as `pages.test` (Chromium's host
  mapping, so not local) and as 127.0.0.1, the server's log showing what was fetched:
  - launch: every file stored with its hash, version.json too, no `content-encoding` kept;
  - back, nothing new: only version.json (304), and the browser's sw.js check;
  - a cards-only push: decks.json, version.js and version.json fetched, stored, no bar;
  - version.json new, styles.css not yet: nothing stored (still 1.0.601), styles.css asked again; once it
    came, stored and the bar "New 1.0.602 · Dec 3, 11:47 PM / Current 1.0.600 · …";
  - Check for updates with a file behind: "A new version is on its way…" after 2 s; once there, "A new
    version is downloaded…", Restart now → 1.0.603 with the new CSS;
  - a working copy's styles.css all round: taken on 127.0.0.1 (bar shown), never as pages.test;
  - no script errors.

## Home in the menu's order (2026-11-27)

The user's call: "Make order of items in the home page the same as the app menu". The cards were
Alphabet, Words, Phrases | Stories, Dictionary | Time, Vocabulary; now the tab bar's Words, Phrases,
Stories, Vocabulary, then More's Alphabet, Dictionary and Time: **Words** (across), **Phrases |
Stories**, **Vocabulary** (across), **Alphabet** (across), **Dictionary | Time**; one column on a
phone. Nothing depended on the order (no :nth-child or the like). Measured headless (scratch
`home_order.py`) at 390 × 664 and 1280 × 800; the Vocabulary card still opens Vocabulary; no script
errors.

## Home's Words card in one sentence (2026-11-27)

The user's call: "on home page, change Words description to one sentence". Its two rows (List · Every
word in a topic…, Flashcards · Browse, Recognition…) are "Words by topic, to study with flashcards and
save to lists of your own.", a `.home-card-text` as the other cards'. The rows' styles
(`.home-card-list`, `.home-card-row`) went with them: no card has rows now. Checked headless at 390 ×
664 and 1280 × 800; no script errors.

## Flashcards, not Cards (2026-11-27)

The user's call: "In Alphabet, Words, Phrases - change the [Cards] button to say [Flashcards] - change
in home page too". The page switch's middle (Alphabet: Letters | Flashcards | Write) or second (Words,
Phrases: List | Flashcards) button, its label, aria-label and title; Home's Words card row
(**Flashcards** · Browse, Recognition, Recall and Type) and the Alphabet card ("with flashcards and
writing practice"). Settings' Cards section keeps its name. At 390 the button is 73 wide (50 before),
the topic button 225 (was 253), one line each; measured headless (scratch `flash_probe.py`) at 390 ×
664 and 1280 × 800, nothing cut; no script errors.

## A Stories topic's Add all, Select into and Read all (2026-11-27)

The user's call: "Stories section should have the Add all to list, Select into list and Read all
buttons when browsing a topic".
- **The buttons** (`storyTopicActions`, `.list-actions.topic-actions`), over a topic's (or group's or
  category's) stories on Stories: **Add all to list**, **Select into list** (both the bookmark) and
  **Read all**; on a phone the two adds in halves and Read all across under them, as Words' (179, 179,
  366 at 390); on a wide screen the three in a row (154 each). The list is your story list
  (`storyTarget`: where a story's bookmark saves; My stories made if there's none).
- **Add all to list** asks first (Settings' confirmAddAll), with Change ("Add all to 'Isan'?", "Add
  18"), and adds those not in it. With all of them in, it's **All in list** (the bookmark filled),
  which asks and takes them out (confirmRemoveAll), and Select into goes (nothing to select), Read all
  beside it.
- **Select into list:** One by one over the stories not in it (the story card, as Add stories'),
  Change as Vocabulary's (a pick makes it your story list); the last answer back to the topic with a
  toast.
- **Read all:** every story here in turn, in the dialog, as a story list's; ■ Stop while it runs.
- **Read all's icon** (the user spotted it, the same evening): a list's and a Stories topic's Read all
  had a speaker with one wave, drawn apart (`ICON_READ`, gone); now the speaker the bar's Read all has
  (`speakerIcon`, two waves, its mute ✕ when muted) via `readAllIcon`. Measured: the same four paths,
  18 px, stroke 1.8, in Stories' and Words' buttons.
- **Shared with words:** confirmDialog's Change and One by one's Change now take story lists too
  (`listKindsOf`, `ofTarget`, `ofTargetName`, `ofSetTarget`, `ofCount`: "18 stories", not
  "18 storys").
- Checked headless (scratch `storytopic_probe.py`) at 390 × 664 and 1280 × 800, Greetings & Politeness
  (19 stories): Select into "Add to 'My stories'? 1 of 19", Add, No, Change → Isan, Add, Add, Undo (My
  stories 1, Isan 1); Add all "Add all to 'Isan'?", Change → My stories, Add 18 → 19, the toast, then
  All in list and Read all; Read all → Old Friends, ■ Stop; All in list → removed, the three back; and
  `select_probe.py` and `addstories_probe.py` again; no sideways scroll, no script errors.

## Select into list and Add all to list everywhere, with bookmarks (2026-11-27)

The user's call: "On the vocabulary page - change 'Sort one by one' to say 'Select into list' and 'Add
all (5)' to say 'Add all to list'. keep the bookmark icons. On other sections, change 'Add
Phrases/Words/Stories' and 'add all to list' and 'select into list' buttons to also use bookmark
icons".
- **Vocabulary:** a list's "Words you didn't know → Food words" pair is **Select into list** and
  **Add all to list** (the count's in the tooltip and the confirm). The phrases' panel the same: its
  "Sort into My phrases" and "Add all to My phrases" are **Select into list** and **Add all to list**,
  the list's name in their tooltips (the user named the words' pair; the phrases' two are the same
  buttons, so they match).
- **Icons:** a list's **Add words / phrases / stories** and a topic's **Select into list** have the
  bookmark (`PAGE_ICONS.mylist`), as Add all to list has; the plus and the ticked card are gone.
- Checked headless (scratch `vocab_labels.py`) at 390 × 664 and 1280 × 800: Top 100 words' grid
  (Didn't know · 7, All · 20, Select into list, Add all to list, 164 wide at 390, one line); the
  phrases' two; a word list's and a story list's Add with the bookmark; no script errors.

## A topic's Select into (2026-11-27)

The user's request: "When browsing a topic in Words or Phrases - we have 'Add all to xxx' button. We
should also have the 'Select into xxx' button which opens a dialog like in vocabulary section".
- **The button** (`#wordlist-select`, a ticked card's icon): "Select into Food words" (the name cut
  with … past 9em, as Add all's), on a topic, group or category in Words or Phrases while some of its
  words aren't in your list of the kind; gone when they all are ("All in …"), and on your own lists.
  On a phone Add all and Read all keep their row as before and Select into has the row under them,
  across (a grid; in halves beside Add all, "Add all to Food words" overran its button); on a wide
  screen it sits between them in the bar.
- **"…to list", not the name** (the same evening, the user's call: "'Add all to list' instead of 'Add
  all to some list name' - same for 'Select into list'. Then the buttons should fit next to each
  other - so switch the position of 'Read all' and 'Select into list'"): **Add all to list**, **Select
  into list** and, with all in, **All in list**; the list's name is in each tooltip. On a phone the two
  share the row in halves (179 each at 390) and Read all goes across under them; with Select into
  hidden, Add all and Read all share one row as before. A wide screen's bar: the three in a row.
- **The dialog** (`openSelectInto` → `openSort(of, queue, { intoTarget: true })`): Vocabulary's One by
  one: "Add to 'Food words'? 1 of 24", **Change** (your lists of the kind; a pick makes it your list,
  so Add all and the bookmarks follow, as there), No and Add, the swipe, Undo, keys. Its queue: the
  page's words (or phrases) not in that list, in the page's order. Each Add goes in then
  (`setInTarget`); Undo takes it out of the list it went into. No choices are kept (unlike
  Vocabulary's), so it hides nothing. The last answer goes back to the topic with a toast ("✓ 23 words
  added to 'Travel'", counting every Add, though some went in before a Change).
- Checked headless (scratch `select_probe.py`) at 390 × 664 and 1280 × 800: Greetings & Politeness with
  Food words (1 of its words in it): the buttons, none cut; "Add to 'Food words'? 1 of 24", Change;
  Add, No, Add, Undo (Food words 2); Change → Travel; the rest added → the toast, Travel 22, the bar
  then "Select into Travel"; Catching Up & Good Wishes into Chat phrases (1 of 11, then 10 added); no
  wordChoices or phraseChoices saved; no sideways scroll, no script errors.

## A list's name first, its buttons in one grid (2026-11-27)

The user's screenshot: "the buttons are messy and the title should come first" (a word list's Add
words and Read all in the bar, the name, then Move items and Remove items, each its own width).
- **Now:** on one of your lists (words, phrases or stories) the name comes first, then four buttons
  the same width, each with its icon: **Add words** (a plus), **Read all** (a speaker), **Move items**,
  **Remove items**; two to a row on a phone (179 wide at 390), one row on a wide screen (154 each,
  the grid at most 640). An empty list has Add alone (across on a phone, 160 on a wide screen).
- **Word and phrase lists:** `#list-add` and `#list-read-all` join `#list-actions`; the bar's
  `#wordlist-add-all` and `#read-aloud` are hidden on a list, and their empty row with them
  (`.wordlist-bar-right:not(:has(> button:not([hidden])))`), so the name sits where the bar's row
  was. They stay a topic's ("Add all to …", Read all). Read all paints both (`paintReadAloud`). A list
  that isn't your list of the kind used to show "Add all to <that list>" in the bar; it now has Add
  words into itself, as your list of the kind did (Move items covers putting its words elsewhere).
- **Story lists:** the same (`storyListHead`: the name, then `storyListActions`'s grid); the row of
  Add stories and Read all (`storyListBar`, `storyAddButton`, `.story-list-bar`) is gone.
- `.list-actions .ghost` sets a display, so `[hidden]` is restated after it.
- Measured headless (scratch `grid_head_probe.py`) at 390 × 664: a word list and a story list alike,
  the name at 76, the buttons at 115 and 167, the table or first story at 224 and 223; a topic's bar
  buttons unchanged; Read all → ■ Stop and back, for words and stories; Add words → its picker; the
  empty lists Add alone. At 1280 × 800 the same order (a word list's name is lower, under the List |
  Cards switch); no sideways scroll, no script errors.

## Grey bookmarks (2026-11-27)

The user's call: "The luminous green bookmarks are rather gharish. Can you change them to just be
plain filled in grey when they are selected?" A word's or phrase's bookmark in its list
(`.row-review.added`: the List page, word search hits, the word and phrase dialogs) and a story's
when saved (`.story-save.saved`) are filled in `--muted`, the colour of the outline, not `--good`.
The dot for "in another of your lists" (`.elsewhere::after`) stays green. Checked headless at 390 ×
664 on a phrase list's page and a story list's: the bookmarks filled grey; no script errors.

## Remove items (2026-11-27)

The user's request: "on the actual List page - can we add a [Remove items] button and wizard? buttons
should say [Remove] [Keep]".
- **The button:** **Remove items** beside Move items, on a word or phrase list's List page
  (`#list-remove`) and a story list's (`storyListActions`); not on an empty list (the row's hidden).
  132 × 44 at 390.
- **The dialog** (`openRemoveItems` → `openSort(of, queue, { remove: { kind, from } })`): the list's
  items in the order its page shows; "Remove from 'Food words'? 1 of 3", no Change; **Remove** (the
  red, left button: ←, N, a swipe left) and **Keep** (the green, right one: →, Y, a swipe right), the
  order the user wrote them. The last answer "สวัสดีครับ ✓ Kept" or "✗ Removed".
- **As you go:** a Remove takes it out of the list at once; Undo puts it back where it was. The last
  answer goes back to the list with a toast ("Removed 2 words from 'Food words'", or "Nothing
  removed"). A word's progress is kept, as any taking out keeps it.
- **Icons** (the same evening, the user's call: "Move items and Remove items buttons should have
  icons"): an arrow to a line (Move items) and a minus in a circle (Remove items), 18 px, left of the
  words as Read all's speaker (`.list-action-icon`; in index.html, and `ICON_MOVE`, `ICON_REMOVE` for
  a story list's). 136 and 157 wide at 390, one line. Checked headless at 390 × 664 and 1280 × 800 on
  a word, phrase and story list; no script errors.
- `openSort` sets both buttons' labels and tooltips for each use: [No] [Add], [Keep] [Move],
  [Remove] [Keep].
- Checked headless (scratch `remove_probe.py`) at 390 × 664 and 1280 × 800: Food words (3) →
  "Remove from 'Food words'? 1 of 3", Remove · Keep, no Change; Remove, Keep (2 left), two Undos (all
  3, in order); Remove, Keep, Remove → 1 left, the toast, the page 1 row; My stories → Move items |
  Remove items; ← removed its one story, the toast, and the row gone with it; no script errors.

## Rename and Delete on the picker's rows (2026-11-27)

The user's call: "Rename and Delete should be removed from inside the list. The buttons can be made
into icons and displayed inline in the list under 'My Words/Stories/Phrases' tab in the topic picker".
- **The picker:** each of your lists on My Words, My Phrases and My Stories has a pencil (Rename) and
  a bin (Delete, in the red of Delete) right of its row (`listRowTools`, `.list-row-wrap`,
  `.list-tool`: 44 square, bordered as the other ghost buttons; aria-label "Rename 'Food words'").
  The bin's right edge is ＋ New list's (8 in from the tree's). They open the same dialogs as before
  (`renameList`, `deleteList`, `renameStoryList`, `deleteStoryList`) over the picker, which stays open
  and is drawn again. Not in Add words' or Vocabulary's pickers, which are for picking.
- **No count under the name** (the same evening, from the user's screenshot: the icons "look a bit
  cramped and misshapen when a selected row is next to it… remove the '11 words' row. let's see what
  that looks like first"): a list's row on those tabs is its name alone (description '', and
  `.deck-row-desc:empty` hidden), 44 tall as its icons (`padding-block: 0`), 8 to the pencil, 4
  between the icons, 8 between rows. The selected row's accent box is now the icons' height.
  Measured at 390 × 664 and 1280 × 800: the row, pencil and bin all 44 tall at the same top.
- **Inset to the search box** (the user's screenshot, the same evening: "the highlighted border should
  not spill out to the left"): `.list-row-wrap` is 8 in on both sides, so a list's row (and the chosen
  one's border) runs from ＋ New list's left edge to its right; the name 16 in, under the search's
  placeholder. Measured at 390 × 664: the row 14 to 276, the icons to 376 (New list 14 to 376), the
  name's text at 31 as the placeholder's; at 1280 × 800, 347 against 349.
- **No ▶ before the chosen list's name** (the user's call, the same evening: "just the highlight
  border is enough"): `.deck-row.list-row.current .deck-row-name::before` has no content. A topic's
  row keeps its ▶.
- **The list's page:** Rename and Delete are gone (`#list-rename`, `#list-delete` and their wiring;
  a story list's from `storyListActions`); Move items stays under the name, and the row's hidden on
  an empty list. The "Delete" relabel above lasted an hour.
- Checked headless (scratch `tools_probe.py`) at 390 × 664 and 1280 × 800: Food words' page with Move
  items alone; My Words' rows with both icons (the row 274 wide at 390, the icons 284 and 332); Rename
  Travel → Trips with the picker still open; Delete Food words (the one showing) → its dialog, then
  Trips chosen and the picker open; closing it unlocks the page; My Stories' rows with both; a story
  list's page with Move items alone; Add stories' picker without them; no sideways scroll, no script
  errors.

## Delete, not Delete list (2026-11-27)

The user's call: "change 'Delete list' button to just say 'Delete'", on a word, phrase or story
list's row (Rename · Delete · Move items); its tooltip says "Delete this list". The confirm it opens
is unchanged. Checked headless (scratch `move_probe.py`) at 390 × 664: Delete 76 wide (was 100), the
row's labels on both pages; no script errors.

## Move items: One by one out of a list into another (2026-11-27)

The user's request: "a [Move items] button next to [Delete list] - it opens a wizard very similar to
the selector wizard - with a slight behaviour difference in that it is for moving items in the list
to another list… instead of 'add to...' at the top of the wizard it says 'Move to ...'. as well as
adding to the other list, it removes from the current one. Done as you go".
- **The button:** **Move items** after Delete list, on a word or phrase list's List page
  (`#list-move`) and a story list's (`storyListActions`); not on an empty list. 112 × 44 at 390,
  the row Rename · Delete list · Move items fitting one line.
- **The dialog** (`openMoveItems` → `openSort(of, queue, { move: { kind, from, to } })`): One by one's
  over the list's items in the order its page shows (a word list's newest first, or Settings → List's
  order; a story list's newest saved first). "Move to 'Travel'? 1 of 3", **Change**, the card, **No**
  and **Move** (the green button's label), the swipe, keys; the last answer "สวัสดีครับ ✗ Kept" or
  "✓ Moved".
- **Keep and Move** (the same day, the user's call: "[Keep] [Move] rather than no and move"): the
  red button says Keep here (No in Add words and Vocabulary), its tooltip "Keep (←)".
- **Where to:** your list of the kind (the target) if it isn't this one, else your first other.
  Change lists the others (`openListChooser`'s new `exclude`) and ＋ New list; a pick is for this
  dialog only (the target's left alone). With no other list, "Move stories to a new list" asks a name
  first (`askListName`), and Cancel opens nothing.
- **As you go:** Move takes the item out of this list and puts it at the end of the other (unless
  it's there already) at once (`kind.change`, through WORD_LISTS, PHRASE_LISTS or STORY_LISTS); Undo
  puts it back where it was in this list and out of the other, unless it was in that one before.
  Closing midway keeps what's been moved. The last answer goes back to the list with a toast ("✓ 2
  words moved to 'Other'", or "Nothing moved"), the page redrawn without them.
- Checked headless (scratch `move_probe.py`) at 390 × 664 and 1280 × 800: Food words (3) with Travel
  and Other: "Move to 'Travel'? 1 of 3"; Move, No (Food words 2, Travel 1), two Undos (3 back in their
  order, Travel 0); Change: Travel ✓, Other, ＋ New list, not Food words; Other picked, then Move, No,
  Move → Food words 1, Other 2, the toast, the page 1 row, the target unchanged; My stories with no
  other story list: the name asked ("Favourites"), Move → moved, the toast, the list empty and its Move
  items gone; no script errors.

## Vocabulary tidied: a row a list (2026-11-22)

The user's call: "Vocabulary section needs to be cleaned up it is unweildy. Any suggestions"; seven
offered (with about 450 words answered and five lists the page was 2½ phone screens and 15 buttons),
and "all please".
- **A row a list**, in one panel (`vocabSourceRow`): its name, known/total, a bar under them (known,
  not known, to go) and Start, Continue or See. A list being gone through again says "Again: 4 of 30
  to go" under its bar. Each list was a card with its name, "182 of 899 answered", its bars and an
  Again row.
- **Most used is its band:** the row is named for the band you're in, the first not all answered
  ("Top 500 words", 375/500; "Most used words" once all are), not five bars that repeat one count
  ("Most used words · Top 500" wrapped on a phone).
- **A row's name opens the rest under it** (▸, ▾ open; one at a time, `state.vocabOpen`,
  `toggleVocabRow`): Most used's bands, Again (Didn't know · 75, All · 450) or Stop going through
  again, and, for a topic or list gone through lately, **Remove from this page**
  (`removeVocabSource`: out of prefs.vocabRecent, its pass ended, its answers kept, being the words').
  The end of a run still offers Again.
- **One number a row:** known/total (the bar's red is the ones you didn't know); "answered" only in
  the total at the top.
- **Phrases from your words** is a row under the count ("101 all known · 205 one word short", opening
  the list with phrases in it), not a panel with two See at the foot.
- **＋ Another topic or list** is the panel's last row (it was "Go through a topic or list", between
  the lists and the phrases), and the help paragraph at the foot went: the run asks "Do you know this
  word?".
- Checked headless (scratch `vocab_tidy_probe.py`, after `vocab_look.py` of the old page) at 390 × 664
  (text Larger and 1.3) and 1280 × 800, with 450 answered, Grammar gone through again and three
  lately: the page 675 tall on a phone (1,475 before); Most used opened (its bands and Again), Food
  opening and Most used closing; Remove (the toast, vocabRecent); ＋ Another opening the picker; the
  phrases row opening All known; Continue opening a run and Done back; no script errors.

## Stories without its search and Read all (2026-11-22)

The user's call: "remove the search and read all from the Stories section". Stories is the topic
button, then the stories (10 a page, Show more), each opening in its dialog, where Read is.
- **Gone:** the bar's search box (`#reading-search`; from earlier the same day it covered every
  story, the choice's matches first under "In …", then "Other stories") and Read all
  (`#reading-read-all`: each story in the list in turn, in the dialog). `listedStories` is the
  choice's stories; `readStories` reads the one story (its `ids` kept, one long); `markStoryButtons`
  paints Read alone. The List page's Read all (a list's words) and its settings stay.
- Settings → Reading: Loop's line is "Read plays the story again when it ends."; Say the title is
  Read's. Read's empty line for a story list no longer says to search.
- Checked headless (scratch `stories_bare_probe.py`) at 390 × 664 and 1280 × 800: Stories with My
  stories and with Food & Eating (Show more: 20, 80 left), the first story 12 under the topic button
  on a phone; a story's Read, Pause, carry on, and closing the dialog; no script errors.

## Words and Phrases without Read (2026-11-22)

The user's call: "Phrases and Words don't need the Read section now - please remove". Their switch is
**List | Cards**; the stories are Stories' alone.
- The Read button is gone from the switch (index.html), and Home's Words card's Read row. A saved
  Read page (prefs.pages) opens List (`kindPage`), and `setView` turns Read into List in Words or
  Phrases.
- **Gone with it:** stories for one of your word lists (a quarter of a story's words in the list,
  `READING_LIST_SHARE`) and for a phrase list (any of its phrases), since Stories' picker offers
  topics and story lists only; `storiesFor` is the topics' rule now, and Read's "No stories use two
  or more of the words in…" went.
- check_layout.py's Words switch check is List | Cards.
- Checked headless (scratch `no_read_probe.py`) at 390 × 664 (text Larger and 1.3) and 1280 × 800:
  Words and Phrases from a saved Read page open on List; the switch List | Cards, the topic button
  wider beside it (248 of the phone's row), the row 76 tall as before; Cards on each; Stories' Read;
  Home's Words card List and Cards; no script errors.

## Stories without List | Cards (2026-11-22)

The user's call: "Stories section doesn't need the Read|List|Cards buttons - please remove that
group". Stories is Read only: its topic or story list's stories.
- **No switch on Stories** (CSS on `data-kind="stories"`); `kindPage('stories')` is always Read, and
  `setView` turns List or Cards in Stories into Read, so a saved page (prefs.pages) can't open one.
  On a phone the topic button takes the row, as tall as the switch was (`--pinned-h`), so the pinned
  row and the dialogs under it don't move; on a wider screen the switch's empty row goes, the topic
  button 16 px under the top bar.
- **Gone with it:** a story list's List and Cards (its stories' words, without phrases or very common
  words) and their bits: the List page's Rename and Delete for one (Read has them), Cards' "has no
  stories yet / Find stories", the words count on its picker row ("1 story"). `resolveStoriesScope`
  still collects the words, unused.
- Checked headless (scratch `stories_read_only_probe.py`) at 390 × 664 and 1280 × 800: Stories on
  Read from a saved List page; no switch; the phone's row 0–76 as on Words, a story's dialog under
  it; Words' Cards kept; Alphabet's Cards from Stories with its own switch; no script errors.

## The picker's Topics | My Words again (2026-11-22)

The user's call, after the sections above: "change the topic picker back to the way it used to be,
so instead of 'Your words lists' being a separate section at the top of the topics, it is 'Topic |
My Words' like it used to be. Same for Phrases and Stories".
- **Two tabs** (`state.pickerPane`, `pickPickerTab`, data-picker-tab `topics` | `mine`): **Topics |
  My Words** in Words, **Topics | My Phrases** in Phrases, **Topics | My Stories** in Stories (the
  second tab's name from the section's kind, `state.pickerOf`, which was `state.pickerTab`). Topics is
  the topic tree of the kind, with the word search (Stories' without it, and without the words-known
  bars); the other is your lists of the kind (`renderListsPane`, `renderStoryListsPane`), then ＋ New
  list. The "Your word lists" and "Topics" headings are gone (`pickerListsSection`,
  `storyListsSection`).
- **It opens on the tab of the current choice:** one of your lists, the lists' tab; a topic, Topics.
  Add words (or phrases) and Vocabulary open on Topics, with My Words (or My Phrases) beside it; Add
  words' line says "Pick a topic" or "Pick a list". A new tab clears the search. Placeholders:
  "Search topics and words" (phrases; Stories "Search topics"), "Search your words" (phrases,
  stories).
- Checked headless (scratch `picker_tabs_probe.py`) at 390 × 664 (text 1.3) and 1280 × 800: each
  section's picker and both its tabs; a list found by a word in it ("rice"), none ("zzz"); "busy" on
  Topics finding ยุ่ง; opening on My Phrases with a phrase list chosen and on Topics with a topic in
  Stories; Add words (both tabs, the list itself left out); Vocabulary's; no script errors.

## Cards for the last splittable phrases, and their word lists (2026-11-22)

The user's call: "go ahead and add the missing sense cards. tone chants not required for this". 22
cards, each in a word topic with room (25 at most), and word lists for 18 more phrases; 633 phrases
have one now (knowing the most-used 500: 210 all known, 259 one word short).

- **Doubled words** (Conversation: Everyday Words; Word Building: Doubled is full): ไว ๆ "quickly /
  soon", ว่าง ๆ "when (you're) free", งั้น ๆ "so-so / nothing special", ชัด ๆ "clearly / plainly"; and
  in Idioms & Proverbs: Words in Work & Talk, บ่าย ๆ "in the afternoon (some time)".
- **Words with no card:** คราวหน้า "next time" (Time Words); พร้า "machete" (Words in Wisdom &
  People); ชาติหน้า "next life", ปราศรัย "to give a speech / speak warmly", เชือด "to slit /
  slaughter" (Words in Work & Talk).
- **New senses** (Words in Wisdom & People): เป็น "alive / living" (ปลาเป็น), แต่ง "to dress up /
  adorn" (it had only "to compose (a song)"), ตีน "foot (of an animal)" (its cards were the vulgar
  one and the Southern one; the note says เท้า for a person), นม "breast / teat" (milk and the vulgar
  card; the note gives หน้าอก), ขน "feathers (of a bird)" (beside "fur, animal hair").
- **Southern** (Verbs & Describing; Greetings, Questions & Particles; Words in the Idioms), each with
  its Central word in the note: แรง "very" (หรอยแรง), หนัด "very / really" (สวยหนัด), แข๊บ "to hurry",
  ต่ะ "come on" (มาต่ะ), หล้าว "then / already" (พันพรือหล้าว, with the existing พันพรือ "how?"), แยง
  "to poke into / shine in on" (นอนหวันแยงโมง). **Isan** (People & Feelings; Everyday Words is full):
  หลาย ๆ "very much" (ขอบใจหลาย ๆ).
- **The 18 phrases:** หายไว ๆ นะ, ว่าง ๆ ชอบทำอะไร, ไว้คราวหน้า, ก็งั้น ๆ, เขียนให้ชัด ๆ; the six
  Southern ones above; ขอบใจหลาย ๆ; and the idioms ช้าๆ ได้พร้าเล่มงาม, น้ำร้อนปลาเป็น น้ำเย็นปลาตาย,
  ไก่งามเพราะขน คนงามเพราะแต่ง, ไก่เห็นตีนงู งูเห็นนมไก่, ชาติหน้าตอนบ่าย ๆ, ปากปราศรัย น้ำใจเชือดคอ.
- **Still without a list** (12, not the Tone Chants): the templates with a gap (ขอ … หน่อย, ขอ…บาท,
  ที่อื่นขาย…บาท, ฉันกินยา…ประจำ); the one-chunk phrases (แล้วแต่, ตามใจ, พอที, พอกันที, ขโมย); เป็นๆ
  หายๆ (a fixed doubled pair, neither half used alone); and two Southern ones whose make-up isn't
  certain: ม่ารู่ม้าย, and ม่ายพรือ, which would need ม่าย as "not" where the app's card has it as the
  question particle (Central ไหม).
- Pipeline: audit 0 errors (none of its notes on the new cards); stories.py sync (24 story copies)
  and check (0 problems); spelling.mjs; frequency.py (Most used 5,126 → 5,131: เชือด, แยง, ปราศรัย,
  พร้า, หนัด); gen_audio.py (43 clips, all in the manifest); no story lines changed. All 4,006 word
  lists match their Thai (phraseSpans). Checked headless at 390 × 664 (scratch
  `sense_cards_probe.py`): ไก่เห็นตีนงู งูเห็นนมไก่, ชาติหน้าตอนบ่าย ๆ, หรอยแรง, นอนหวันแยงโมง and
  น้ำร้อนปลาเป็น น้ำเย็นปลาตาย, their rows and Word by word; no script errors.

## Word lists for 13 more phrases (2026-11-22)

The user's call, after asking why some idioms had none: "fill in the ones that can be split". Of the
59 phrases with no word list, 13 split into words that have cards in the right sense:
- the five Sentence Patterns: Linking Ideas (ฝนตก ก็เลยไม่ไป, ถ้าว่าง ก็มานะ, ถึงจะแพง ก็อยากซื้อ,
  ไม่ใช่ของฉัน แต่เป็นของเขา, พอถึงบ้าน ก็นอนเลย);
- five idioms (รักวัวให้ผูก รักลูกให้ตี, สงครามยังไม่จบ อย่าเพิ่งนับศพทหาร, ทำดีได้ดี ทำชั่วได้ชั่ว,
  มือถือสาก ปากถือศีล, กินบนเรือน ขี้บนหลังคา);
- พูดช้า ๆ ได้ไหม, อ้าปาก and Southern แลดี.

Each word's card is the sense the other lists use most (ได้ "can / get / did"), save เลย in ก็เลย
("so / therefore") and มือ ถือ apart in มือถือสาก (not มือถือ "phone"). Like the other lists, chunks go
into plain words (ยัง ไม่, ได้ ไหม, ไม่ ใช่: no list uses ยังไม่'s or ได้ไหม's own card), so Vocabulary
can tell them from the words you know; the notes give the patterns (ถึง(จะ) … ก็ … = even though).
`stories.py sync` gave the 15 story copies theirs. 615 phrases have a list now: knowing the most-used
500, 210 all known and 250 one word short (from 208 and 244).

- **Spaces don't count** in a list now: most of these have one between their halves, which a word
  list can't hold, and ช้า ๆ's card is written as the phrase writes it. The audit compares them without
  spaces (`tools/audit_decks.py`), and the app finds each word in the Thai the same way
  (`phraseSpans`: the phrase dialog's words, Vocabulary's lists, a List row). A row shows the phrase's
  own spaces between its halves, the Word gaps only where it has none (`appendPhraseParts`). All 3,964
  cards with a list (stories' and word topics' too) match.
- **Not split, and why:** the 15 Tone Chants (syllables, not words); the templates with a gap (ขอ…บาท,
  ขอ … หน่อย, ที่อื่นขาย…บาท, ฉันกินยา…ประจำ); the one-chunk phrases (แล้วแต่, ตามใจ, พอที, พอกันที,
  ไว้คราวหน้า, ขโมย; the Southern ม่ารู่ม้าย, ม่ายพรือ, แข๊บหม้าย, มาต่ะ, พันพรือหล้าว, นอนหวันแยงโมง,
  หรอยแรง, สวยหนัด, whose dialect words have no cards); a doubled word with no card (ไว ๆ, ว่าง ๆ, งั้น ๆ,
  ชัด ๆ, หลาย ๆ, บ่าย ๆ, เป็นๆ หายๆ); and idioms whose word's card has the wrong sense: แต่ง only "to
  compose (a song)" (ไก่งามเพราะขน คนงามเพราะแต่ง: to dress up), เป็น no "alive" (น้ำร้อนปลาเป็น
  น้ำเย็นปลาตาย), ตีน and นม only their vulgar cards (ไก่เห็นตีนงู งูเห็นนมไก่), and พร้า, ปราศรัย,
  เชือด with none (ช้าๆ ได้พร้าเล่มงาม, ปากปราศรัย น้ำใจเชือดคอ). New sense cards would let them in.
- Pipeline: audit 0 errors; stories.py sync (15) and check (0 problems); spelling.mjs (unchanged);
  gen_audio.py (every clip there); no story lines changed. Checked headless at 390 × 664 (scratch
  `fill_words_probe.py`): รักวัวให้ผูก รักลูกให้ตี's row with its space, its dialog's Word by word and ลูก
  tapped; พูดช้า ๆ ได้ไหม's, ช้า ๆ tapped; สีแดง's row as it was; no script errors.

## Phrases from your words, and "I know this word" (2026-11-22)

The user's request: on Vocabulary, "a way to find phrases composed solely of words we know… see them
in a list and add them to My Words". Offered with the counts it would find (knowing the most-used
500: 208 phrases, and 244 one word short), the user took **one word short** too ("a great idea"), the
order as a setting defaulting to by topic, and "I know this word" in the word dialog ("ideally not
too cumbersome").

- **Which phrases** (`vocabPhraseSets`): a card in a topic of phrases with a word list (`words`, 602
  of them); **all known** when each of its words (each once) is one you've said you know, **one word
  short** when exactly one isn't. A word you haven't answered isn't known. Not listed: the 59 with no
  word list (the Tone Chants, a template with a gap such as ขอ…บาท, a one-chunk phrase such as
  แล้วแต่, and idioms never given one: see below).
- **The page's panel** (`renderPhrasePanel`, under "Go through a topic or list"): "Phrases from your
  words", 208 "use only words you know" and 244 "are one word short", each with See. Hidden while
  there's none of either.
- **A list** (`renderVocabPhrases`, in place of the page, ‹ Done or Escape back): **All known · 208 |
  One word short · 244** ("Every word known" wrapped on a phone), a line on it, **Add all to My words**
  (the target list; "All in My words" once they are), and List's rows (`wordRow`: bookmark, spell,
  play; a row opens the phrase dialog), under their topics or shortest first, 50 at a time. In a
  phrase one word short, the word to learn is in the accent, underlined, on one line (`.vp-missing`);
  a tap opens that word. The rows are stacked at every width, as a phone's List rows are: in
  Vocabulary's 560 column the table's columns left the Thai 140 wide and broke ปีใหม่ over two lines.
- **The order:** Settings → **Vocabulary** (a new section) → Phrases from your words: **By topic**
  (the default) or **Shortest first** (fewest words, then shortest Thai; no headings).
- **"I know this word"** (`knowButton`): in the word dialog after its round buttons, a pill; tapped,
  "✓ I know this word" in green, and tapped again it's taken back (answered No). It's the same answer
  a run gives (`store.known`, with its time, `setKnown`), so the counts, a run and the phrase lists
  follow: knowing ปีใหม่ moved สวัสดีปีใหม่ from one word short to all known (209 / 243). Not on a
  phrase's dialog, a letter's or a time's.
- **Why some idioms have no word list** (the user asked): the lists were written when the phrases
  first went into stories; phrases added later (most idioms, a few sentence patterns and Southern
  phrases) never got one, though their words have cards. Three lack a word's card (พร้า; ปราศรัย,
  เชือด). Offered as a data change of its own.
- Checked headless (scratch `vocab_phrases_probe2.py`) at 390 × 664 and 1280 × 800, the most-used 500
  known: the panel (208, 244); All known (topic headings, 50 and Show 50 more · 158 left); One word
  short (สวัสดีปีใหม่ with ปีใหม่ lit); ปีใหม่ tapped → its dialog, I know this word → ✓, back: 209 /
  243; Add all (209 added, All in My words); Shortest first (ลงมา, ดีเลย, ไปไหน; no headings); Escape;
  the button on ไป on List both ways; none on a phrase's dialog; no sideways scroll, no script errors.
- **By topic, a tree** (2026-11-26, the user's call: the list "can get very long - 'All known' and
  'One word short' - probably needs to be tree menu by topics"): knowing the most-used 1,500, All
  known is 407 and One word short 167, which under headings, 50 at a time, was a long scroll.
  - Now the categories, closed, a row each ("▸ Basics · 85"; 15 rows), each opening to its topics
    ("▸ Small Talk: Questions · 12", indented), each opening to its phrases (`vocabPhraseTree`). As
    the topic picker's tree, but without its groups: a category here has five topics at most. Every
    row is a full-width button (48 tall, a topic's 44) with `aria-expanded`, its caret ▸ or ▾ (a
    rotated ▸ sat off-centre), its count on the right in the muted colour.
  - What's open stays open while Vocabulary is (`state.vocabPhraseOpen`, keys `c:` + category, `t:` +
    topic id), across All known | One word short, and when I know this word moves a phrase over.
  - An open topic shows whole, so by topic there's no Show more; Shortest first keeps its flat list,
    50 at a time. Add all still adds the whole set, open or not.
  - Fixed on the way: on a wide screen `.wordtable td` (later in styles.css, the same specificity)
    put its padding and line back on this table's cells, a line under each of a phrase's Thai,
    transliteration and English; the rule is now `.vocab-phrase-table tbody td`.
  - Show more was still under the tree (the user's report, the same day: "in the wrong place now"):
    `.reading-more`'s `display: block` beat `[hidden]`, so it showed though hidden (the probe had
    read the attribute, not the box). `.reading-more[hidden]` now hides it, there and anywhere else
    the class is used (the List page's had a rule of its own, `.wordlist-more[hidden]`, now gone).
  - Checked headless (scratch `vptree_probe.py`) at 390 × 664 and 1280 × 800, the most-used 1,500
    known: 15 category rows; Conversation, then Small Talk: Questions opened (12 phrases); One word
    short with both still open (29, 10); a lit word's I know this word moving one over (28, 9), still
    open; no Show more; no script errors.
- **One by one** (2026-11-26, the user's request: "in addition to the 'Add all to My phrases' - I'd
  like the option to go through a wizard to add phrases to a phrase list. It should pop up like the
  phrase dialog, but simplified and with a yes / no button + swipe left/right… The app should remember
  the user has chosen and not show them again on the phrases 'all known' and one word short lists.
  The user should have some way of viewing these though, but by default they are hidden"):
  - **The button**, "One by one · 404", beside Add all (they wrap to two lines on a phone). It goes
    through the list the page shows (All known or One word short), in its order (by topic: the
    tree's, `vocabPhraseList`), leaving out what's in your phrase list already. Hidden when none.
  - **The dialog** (`openPhraseSort`, `#phrase-sort`): the word dialog's frame (a card on a wide
    screen; on a phone the room between the pinned row and the tab bar). "Add to 'My phrases'? 4 of
    407", ✕; a card with the phrase's topic, Thai (in One word short its new word lit, and "New word:
    ปีใหม่ new year" under the meaning), transliteration, meaning and ▶; the last answer ("แล้วเจอกัน ✗
    Not added") with Undo; **No** and **Add** as a Vocabulary run's. Each phrase is said as it shows
    (`speak`, so Mute holds), the next eight fetched ahead; a tap on the card says it again. The end:
    "All 167 gone through · 12 added to 'My phrases'", Done. Keys: → Y Add, ← N No, Backspace U Undo,
    P play, Esc close. Simplified, as asked: no tones, word list, stories or topics.
  - **The swipe** (`bindPhraseSortSwipe`; the app had no swipe till now): the card follows a finger or
    the mouse across, tilting, tinted green past 80 px right and red past 80 px left; let go there and
    it flies off that way and answers, short of it springs back. A drag more up than across is left
    to scroll (`touch-action: pan-y`), and the click after a swipe is swallowed. With reduced motion it
    answers without flying. It's a shortcut: the buttons are the way (style guide §2).
  - **Remembered** in `store.phraseChoices` (card key → 1 added, 0 not); Add also puts it in your
    phrase list (`setInTarget`, the list Add all fills), and Undo takes it out again, the answer back
    to what it was. Taking a phrase out of the list later doesn't bring it back to the lists.
  - **Hidden by default:** the lists, their counts (the tabs, Vocabulary's row) and Add all leave out
    what's been gone through. Under the list, "Show the 3 gone through" puts them back in their places,
    each marked Added or Not added (`.vp-chosen-tag`); "Hide the 3 gone through" again. A list whose
    every phrase has been gone through says "None left: you've gone through all 167." Vocabulary's
    Clear doesn't forget them (they're choices about phrases, not answers about words).
  - Checked headless (scratch `psort_probe.py`, `psort_fit.py`), the most-used 1,500 known, at 390 ×
    844 and 1280 × 800: Add (My phrases: 1), a swipe left (Not added), right (Added, 2), a 30 px drag
    springing back, Undo (out of the list again), ← (Not added), a drag out and back; Esc; All known
    404 and "Show the 3 gone through", then their tags; One word short's 167 all No'd to the end, then
    One by one gone and the list empty but for those shown; no sideways scroll, no script errors.
    Fit at 390 × 664, 763 and 430 × 932: nothing scrolls, the answers 16 above the tab bar (the card
    220 tall at the least, growing to fill).
- **The user's four points on it** (the same day):
  1. **Wording:** "Phrases from your known vocabulary" (the Vocabulary page's row, the list's pinned
     row, Settings → Vocabulary) for "Phrases from your words", and **All words known** for All known
     (the row's "16 all words known · 99 one word short"). The switch's halves stay one line at 390
     (44 tall). The pinned row's title is cut with "…" at 390 ("Phrases from your known vocab…"),
     beside ‹ Done.
  2. **Which list** ("User should be able to change which list the phrases are being added to"): an
     **Add to [list]** row over the card (`renderPhraseSortList`): your phrase lists, the one
     bookmarks fill chosen, then **＋ New list…** (named in the usual dialog, which sits over this one).
     Choosing one makes it your phrase list (`setTarget`), so Add all and a phrase's bookmark go there
     too, rather than this dialog having a list of its own that the page's buttons didn't. With no
     phrase list yet it shows My phrases, made by the first Add. Undo takes a phrase out of the list
     it went into, though another's chosen since (`history[].listId`). The dropdown keeps its own
     keys: ← → don't answer while it has the focus. The end says how many were added, not where.
  3. **Opening on All words known**, always, even empty (it opened on One word short when All known
     had none).
  4. **Added as you go** (the user asked to be sure): each Add puts the phrase in the list then
     (`answerPhraseSort` → `setInTarget`), not at the end; closing midway keeps what's been added.
  - Checked headless (scratch `psort2_probe.py`) at 390 × 664 and 1280 × 800: with the most-used 40
    known, the row's wording, the list opening on All words known (16) and the switch one line; with
    1,500 and a list "Travel phrases": Add into it; New list "Idioms to learn" chosen, two Adds into
    it; Travel phrases chosen again, then Undo, out of Idioms to learn (2 → 1); Add all then "Add all to
    Travel phrases"; no script errors.
- **Fixed from the user's screenshot** (the same day, Firefox at a wide size: "this looks really
  awful"): with every phrase gone through, "All in My phrases" still showed, its bookmark stacked over
  its words, and "None left…" sat off to the right of its box. All three were the cascade:
  - List's `.wordlist-add-all.all-in` (later in styles.css) is an inline-grid that stacks its two
    labels in one cell: here it put the icon and the words in two rows, and beat `[hidden]`. Now
    `.vocab-phrase-actions > .vocab-phrase-add.all-in:not([hidden])` is an inline-flex row, and
    `.vocab-phrase-actions > button[hidden]` hides. (All in had stacked since 2026-11-22.)
  - The empty message's cell is its row's last, and `tbody td:last-child` (column 2, for the
    buttons) outranked `td.empty`'s whole row: now `tbody td.empty`, centred. The "None yet" message
    had it too.
  - Checked headless (scratch `psort3_probe.py`) at 390 × 664 and 1280 × 800: Add all and One by one
    side by side; after Add all, "All in My phrases" one row, 44 tall; all 16 gone through: neither
    button, the message centred in the table, "Show the 16 gone through" under it.
- **The user's next four** (the same day):
  1. One word short's line: "the word you don't know yet is **highlighted**" (was "lit").
  2. "Show the 3 gone through" ("not nice to read"): offered four, the user picked **Show 3 already
     sorted** (Hide 3 already sorted); the empty list's "None left: you've sorted all 16."
  3. **One by one** has the bookmark, as Add all has, and offered four wordings the user picked
     **Sort into My phrases** (your phrase list's name, as Add all's; its count, "· 64", dropped the
     same day, the user's call). Vocabulary's row then said "16 with all words known · 99 with one
     word short" (the user's wording). Sort into then went before Add all (the user's call: on a
     phone it's the top one). In the dialog's head, Change moved from beside ✕ to right after the
     list's name ("Add to 'Travel phrases'? [Change]", `.ps-title-row`), compact (78 × 44, 15 px):
     after "My phrases" at 390 and 430, after "Travel phrases" at 430; at 390 that one wraps under.
  4. **Change, not a dropdown** ("keep the list name in title… add a change button… reuse that
     dialog… you can hide the 'Add new phrases there too'"): the head is "Add to 'Travel phrases'?"
     over "1 of 407", then **Change** and ✕ (`renderPhraseSortTitle`). Change opens the lists dialog
     a word's Change uses (`#move-modal`), as `openListChooser`: "Add phrases to", your phrase lists
     (the current one ticked, each with its count), ＋ New list; a tap chooses and closes it, without
     moving anything; its "Add new phrases there too" is hidden (`.move-default[hidden]`, over
     `.checkbox-inline`'s inline-flex), and `openMoveWords` shows it again. The choice still makes
     that list your phrase list (`setTarget`). Esc closes the lists dialog first, then One by one
     (the key handler now checks `state.moving` before it). On a phone a long name wraps the title.
  - Checked headless (scratch `psort4_probe.py`) at 390 × 664 and 1280 × 800: the new line; the head;
    Change → "Add phrases to", Travel phrases ✓, no checkbox; Esc closing only it; New list "Idioms
    to learn" → the title, Add into it; Change → Travel phrases, the focus back on Change, Add into
    it; Add all then "Add all to Travel phrases"; One by one with its bookmark, 44 tall; no script
    errors.
- **Add all asks, and its phrases count as sorted** (the user's calls, the same day: "'Add all to my
  phrases' - this needs a confirmation dialog"; "after they have all been added they should no longer
  appear in the All words known or one words short sections. They should count as sorted… no need
  for a green button that says 'All in My phrases'. Just show a short message"):
  - It asks first (`addAllVocabPhrases`, `confirmDialog` with `confirmAddAll`, the List page's Add
    all's, so Settings → List's "ask first" and its Don't ask again cover both): "Add these 16
    phrases to 'My phrases'? They then count as sorted, so they leave this list." (Add 16), or, with
    some in the list already, "Add the 98 phrases not in 'My phrases' yet? All 99 then count as
    sorted…", or with all of them in, "Count the 5 phrases as sorted…?" (Count as sorted).
  - Confirmed, every phrase the list shows that isn't sorted is counted as sorted, Added
    (`phraseChoices` 1), and those not in your phrase list go in; a toast says so (its Change moves
    them, as everywhere). The list is then empty, with Show 16 already sorted; Sort into and Add all
    go. The counts (the tabs, Vocabulary's row) follow. It said "None left: you've sorted all 16." in
    the table's box till the user's call the same evening ("we don't need this box… just don't
    display it"): with everything left sorted, the table is hidden (`.vocab-phrase-table[hidden]`,
    over its display: block) and nothing is said. "None yet…" for a list with nothing in it stays.
  - The green "All in My phrases" state is gone (`.all-in` no longer set here; its CSS for this page
    with it): a list whose phrases are all in your list already still offers Add all, which then
    just counts them as sorted.
  - Checked headless (scratch `addall_probe.py`) at 390 × 664 and 1280 × 800, the most-used 40
    known: the dialog's text; Cancel (nothing added); Add 16 (My phrases 16, 16 sorted, the list's
    None left, All words known · 0); in One word short, one bookmarked first, then "Add the 98… All
    99…" (My phrases 115, One word short · 0); no script errors.

## My Stories in the topic picker (2026-11-22)

The user's call, the same day as My Stories: no "Topic | My Stories" switch on Read; the topic picker
instead, **Topics | My Words | My Stories**, asking whether that would cause problems elsewhere. It
can't be Read's alone, since the picker's one choice is List's, Cards' and Read's, so a story list
became a scope as a word list is: "these stories and their words". Offered with its costs (picking
one to read changes what List and Cards show; a tap more to reach your stories; one list at a time;
the very common words), the user said go ahead and leave the very common words out.

- **The scope** (`stories:<id>`, `resolveStoriesScope`): its decks are the stories, newest saved
  first; its cards their words, each once, the topic's card (with its note), leaving out Read's
  very common words (`READING_COMMON`: ไป, มา, ครับ, ฉัน…, 43). `deckOf` is each word's first topic, as
  a word list's is (grades and Tone Pairs' partners go by it); `groupOf` its first story, for List's
  headings. Every story word has a topic card with the same key (none of the 54,349 lacks one), so
  progress is shared. Two stories: 62 words.
- **The picker:** a third tab, **My Stories** (`renderStoryListsPane`): a row for each story list ("2
  stories · 62 words"), then ＋ New list (made, picked, and Read shown); "Search your stories" by a
  list's name or a story's title. It opens on My Stories when a story list is the choice. Picking one
  makes it where a story's bookmark saves (`setStoryTarget`). Vocabulary's picker hasn't the tab; Add
  words' has ("Pick a story list, then add its words to …"). The topic button shows Read's book icon
  for one.
- **Read:** the list's stories, newest saved first, then **Rename** and **Delete list**
  (`storyListActions`); empty, "Nothing in 'Isan' yet. Pick a topic and save its stories with their
  bookmark, or search every story above." A story taken out fades, as before; the search's first part
  is "In My stories". The Topic | My Stories switch, the lists one under another (`renderMyStories`),
  `prefs.readingMine` and `storyListOpen` are gone.
- **List:** the words under each story's title, paged as a list's are, Add all (hidden when there are
  none), and Rename / Delete list under them (the word lists' buttons, for either).
- **Cards:** those words; empty, "'Isan' has no stories yet" with **Find stories** (to Read) in place of
  Add words.
- **A change to a story list** (`storyListsChanged`) rebuilds its scope, the topic button, and List or
  Cards when they show it; Read isn't redrawn (a story being read carries on). Deleting the list shown
  picks the next story list, or the first topic.
- Checked headless (scratch `story_scope_probe.py`, `picker_tabs_shot.py`) at 390 × 664 (text Larger
  and 1.3 for the tabs) and 1280 × 800: no switch on Read; two saved from Saying No; the picker's My
  Stories (2 stories · 62 words); Read on it (both, Rename and Delete; one taken out and put back);
  List (its words, none of the 43, Rename and Delete); Cards 1 / 62; ＋ New list Isan (Read, empty);
  Cards on Isan (Find stories → Read); Isan deleted → My stories; "boss" (In My stories · 1, Other
  stories · 46); kept over a reload; Vocabulary's picker without the tab; no script errors.

## Stories in their own dialog (2026-11-22)

The user's call: "stories should have a popup modal / page, like words, phrases - rather than
expanding in-place. it should have a back icon. clicking on words within a story should also have a
back icon" (and "let me know anything you decided in case I'd like to change it": the bullets below).
A story opened in place under its title (an accordion, from 2026-10-12; `placeReader`, `closeReading`,
`scrollToReading` gone).

- **The dialog** (`showStoryPop`): the word dialog's frame, so ‹ works as for words and phrases: on a
  phone the page between the pinned row and the tab bar, elsewhere the card near the top, 520 wide
  (narrower than Read's old 760 column; one width for every view, so going story → word → ‹ doesn't
  change it). Its title in the head (no transliteration: `.pop-tr:empty` hides it); then its
  description, **Read** and its **bookmark**, the Show toggles (Transliteration, English, Word gaps)
  over a hairline, and the lines (`renderReader`, as before; the reader no longer a card of its own).
  The story's row on Read stays lit (accent border) while it's open.
- **A word in it** opens the word (or phrase) dialog over it, ‹ back to the story scrolled where it
  was. A word tapped during Read pauses it, as before; back on the story, Read says ▶ Paused and the
  line (or the title) it stopped on is lit; Read carries on from there.
- **Read all** (the bar's) opens each story in the dialog in turn, in place of the one before (no ‹
  between stories); while it's on a story, that story's **Read** pauses and carries it on (the bar's
  button is under the dialog). The title being said is lit in the head. The Show toggles no longer
  close anything (they closed the old word pop-up, as the lines move).
- **Closing it** (✕, Escape, the backdrop, a tap on the bars) ends a Read or Read all, as closing a
  story in the list did; opening another story by hand ends one too.
- **From elsewhere** (a word's In stories, its story name; a word search's hit only in a story,
  `openReading`): the story opens over the page you're on, no longer switching to Read, with ‹ back
  to the word, the word lit in it (`.rw.found`) and scrolled to.
- **Gone with the accordion:** the open story first in Read's list and the pages running on to it;
  the Read tab closing an open story; Read in the title row, and the phone's Read and bookmark under
  the text there.
- Checked headless (scratch `story_dialog_probe.py`) at 390 × 664 and 1280 × 800: Grandma's Maybe
  from its row (title, description, Read, bookmark, 7 lines, the row lit); the toggles (it stays
  open); a word at scroll 220 (66 on the wide one) → its dialog with ‹ → back at 220; Read playing
  (line 0 lit), a word paused it, ‹ → ▶ Paused with line 0 lit, Read → ❚❚ Pause; Escape → closed,
  Read all back to itself; Read all from the bar → the dialog on Grandma's Maybe (its title lit), then
  The Second Helping in its place, no ‹; In stories from เป็น on List → Old Friends over List, เป็น lit,
  ‹ back to เป็น; no sideways scroll, no script errors.

## The bookmark for adding words, everywhere (2026-11-22)

The user's call, liking the stories' bookmark: "use it for letter/words/phrases too, everything
instead of the (=) icon which looks more like reload or something". `reviewIcon` (Home's 🔁 as two
arrows) is now the bookmark (`PAGE_ICONS.mylist`, already the icon for one of your lists), so every
add-to-a-list button has it: a Topics row's, word search's, the word and phrase dialogs', Word by
word's, Add all ("Add all to My words"), and Home's "Tap [bookmark] to add one to a list of your own".
In the list it adds to, a word's is **filled** in ✓'s green (`reviewIcon(true)`, `.review-icon.filled`;
it was a ✓), as a saved story's is, and Add all's "✓ All in My words" is a filled bookmark and "All in
My words" (its label now centred in the button: `align-content: center`). The dot for "in another of
your lists" is as it was. Letters have no add button (the Alphabet's Cards hold every letter), so
nothing changed there. Toasts still say "✓ Added". Checked headless at 390 × 664 (scratch
`bookmark_icon_probe.py`): Colors' rows with สีแดง added, Add all and All in, the word dialog, Home;
no script errors.

## 34 everyday phrases, and Catching Up & Good Wishes (2026-11-01)

After เป็นไงบ้าง (below) the user asked what else was missing. I checked about 280 everyday phrases
(from my own list) against the topic cards: about 150 were there, some in other words (ช่างมันเถอะ,
พูดช้า ๆ ได้ไหม, แปลว่าอะไร, คิดเงิน, เดี๋ยวก่อน), and many of the rest are two known words together
(อร่อยมาก, ไม่ชอบ) that need no card. The user approved these 34 set phrases and where they went:
- **Catching Up & Good Wishes** (new, `greetings-catching-up`, Basics → First Words, after Greetings,
  which is full): ไม่ได้เจอกันนาน, ทำอะไรอยู่, เรื่อย ๆ, แล้วเจอกัน, เจอกันใหม่, ดูแลตัวเองนะ,
  สุขสันต์วันเกิด, สวัสดีปีใหม่, หายไว ๆ นะ, เสียใจด้วย, ดีใจด้วย, สู้ ๆ, ทานให้อร่อยนะ.
- **Everyday Responses** (now 25): ไม่มีปัญหา, อะไรก็ได้, ไม่ต้องรีบ, ตามสบาย.
- **Opinions & Reactions:** จริงด้วย, ว่าแล้ว, งั้นเหรอ. **Plans & Invitations:** ไปกันเถอะ,
  เอาไงดี, ขอโทษที่มาสาย. **Customer Service:** รอสักครู่. **Moods & Body Feelings:** ไม่มีอะไร,
  เป็นอะไรไหม, ไหวไหม. **Past, Present & Future:** เสร็จแล้ว.
- **Survival Phrases** (now 20): นี่อะไร, ไกลไหม, จอดตรงนี้, เปิดมิเตอร์ได้ไหม (after ห้องน้ำอยู่ที่ไหน);
  ดูเฉย ๆ, สแกนได้ไหม (after ลดได้ไหม).
- Each phrase lists its words (`words`), but หายไว ๆ นะ: the audit wants the words to spell the
  phrase exactly, and ไว ๆ has no card, so it has none, as พูดช้า ๆ ได้ไหม. เรื่อย ๆ and สู้ ๆ are
  doubled words, so words, and in the Dictionary. Notes say who says it and when, with a related
  form where there's a common one (ไม่ได้เจอกันนานเลย, ทำไงดี, กินให้อร่อยนะ, จอดข้างหน้า).
- **Six stories for the new topic** (the user's request, 2026-11-02; Easy, each with at least two
  of its phrases, all 14 cards between them): Long Time No See (a university friend at a coffee
  shop), My Sister's Birthday (a message, and her new job), Get Well Soon (a friend in hospital
  after a motorbike fall), New Year's Eve Dinner (a full riverside restaurant, the countdown), Sad
  News Next Door (the neighbour's dog has died), The Last Lesson (leaving Thai lessons for
  England). They use some of the other new phrases too (รอสักครู่, เอาไงดี, ขอโทษที่มาสาย,
  เป็นอะไรไหม, ไม่มีอะไร). Speech fits the speakers: male friends without particles, ป้า and the
  teacher with จ้ะ / จ๊ะ, the narrator to ป้า with คะ and หนู. Senses pinned where the default was
  wrong: ที่ ordinal in วันที่ 31, ป้า "auntie", อาทิตย์ "week", เลย "at all" after a negative, อยู่
  "ongoing". Words without a card were written round (ว่าง ๆ, ถอยหลัง, สักพัก, พลุ), except **ขอให้**
  ("may … / wishing you …"), which wishes start with: a new card in the topic (now 14).
  (`stories.py add`, source in the session scratchpad; the topic lists all six by the app's rule.)
  Data steps: audit_decks.py --errors (0), stories.py check (1,408 stories, 0 problems) and sync,
  coverage (the topic off the under-5 list), spelling.mjs --write, gen_audio.py (57 new),
  word_timings.py (47 lines, 0 failed). Checked in headless Chromium at 390 × 664 (scratch
  `catchup_stories_probe.py`): Reading on the topic lists all six, My Sister's Birthday opens.
- **Not checked:** the candidates came from my own list, so they may share its blind spots; the most
  common phrases in Thai film and TV subtitles would be a wider net (needs a download, not done).
- Data steps: audit_decks.py --errors (0; the full audit flags none of the new cards), stories.py
  check and sync (nothing to change), spelling.mjs --write, gen_audio.py (79 new, 0 failed).
  Checked in headless Chromium at 390 × 664 (scratch `catchup_probe.py`): the new topic's 13 rows,
  Survival Phrases' 20, Everyday Responses' 25; "long time no see", "happy birthday", "stop here",
  "su su" and "mai mee panha" finding theirs; no script errors.

## Search: popular romanisation and near misses (2026-11-01)

After เป็นไงบ้าง went in (below), the user asked for "peng yai bang" to find it, "something like
soundex". Soundex wasn't it: it drops vowels, where short Thai words mostly differ (kai, kao, koi,
kui as one), and keeps y and ng apart anyway. Two layers on top of search by sound instead, in
`wordSearch` (the topic picker and the Dictionary) and the List page's `wordMatches`:
- **Popular romanisation** (`popularTranslit`): the spellings of signs, menus and phrasebooks, read
  the app's way: ee as i, oo as u, eu as ʉ; a silent r after a vowel (aharn); at a syllable's end
  y as i (aroy), w as o, or u after i (laew, hiw), b d s as p t t (kob, pood, sawasdee). It's a
  second reading of the query (`translitKeys`), each of its matches 0.05 behind the same kind as
  typed, so the app's own ee and oo still match (phleeng เพลง, moong โมง).
- **Near misses** (`startDistance`): a card whose sound key starts within 1 letter of the query's
  (from 5 letters; 2 from 9), by Levenshtein with the key's end left free, scored 3.8 or 3.9.
  **Only when nothing else matches**: allowed beside other matches they trailed long tails ("neung"
  added 132 to its 31) and odd ones ("kob kun" ended with ข่มขืน). The List page's search, a
  filter not a ranking, does the same (`listedWords`).
- **Measured on every card** with the new `tools/search_check.mjs`, which runs app.js's own
  `wordSearch` and `wordMatches` in node (`--app` runs an older app.js, for before and after):
  "peng yai bang" finds เป็นไงบ้าง alone; "peng yai" it and แพงไป; "sawadee krap" สวัสดีครับ;
  "mai pen lai" ไม่เป็นไร; "sawadee" สวัสดี first; "sabai dee mai", "kob kun", "aharn", "aroy",
  "pood", "laew", "hiw", "chok dee" find theirs first. Across 54 common searches, English and
  transliterated (water, house, rice, dog, hello, teacher, nam, chai, prom, kin, dee…), the top six
  are as before but for three: "dee" now has ดี first, "north" has โน้ต (nóot) and "airport"
  หลายโพด among them. In node a search takes 1–4 ms, one with a near-miss pass 6–15.
- **Checked** in headless Chromium at 390 × 664 (scratch `loose_search_probe.py`): the picker's
  "peng yai bang", "sawadee krap", "mai pen lai", "aharn", "kob kun", "water"; the Dictionary's
  "sawadee", "aroy", "pood", "kob kun"; no script errors. The Dictionary still has no เป็นไงบ้าง:
  it lists no phrases (the user's call, 2026-10-12).

## เป็นไงบ้าง in Greetings, จ้า out (2026-11-01)

The user asked whether the app had "peng yai bang", "how are you?". It didn't: เป็นไงบ้าง was only
in a note on the Southern พันพรือมั่ง ("Central: เป็นไงบ้าง."). It's standard Thai, not Southern.
- **The card**, after สบายดีไหม: เป็นไงบ้าง, pen ngai bâang, "how's it going? / how are you?
  (casual)", with its words (เป็น, ไง, บ้าง) and a note: to someone you know, often catching up;
  after a subject, งานเป็นไงบ้าง = how's work going?; full form เป็นยังไงบ้าง. "how are you?" is in
  the English because the search doesn't read notes.
- **Greetings was full (25)**, and the user asked for something to move out, to another topic: จ้า
  "yes / OK (friendly)", the one card there that isn't a greeting, thanks, sorry, goodbye or a
  core polite particle. The same card is already in Casual Particles: Answers, Cute & Rude, so
  nothing else changed; ดีจ้า stays.
- **Not in the Dictionary:** it's a phrase (`words`), and the Dictionary lists words only (the
  user's call, 2026-10-12; สบายดีไหม isn't there either). The topic picker's search finds it:
  "how are you" (4 rows, with สบายดีไหม and the Isan and Southern ones), "how's it going",
  "pen ngai bang", เป็นไง. "peng yai bang" didn't (y for the ง of ไง was too far by sound) until
  the near misses above.
- Data steps: audit_decks.py --errors (0), stories.py check and sync (nothing to change; Greetings
  isn't among the topics with fewer than 5 stories), spelling.mjs --write (no change), gen_audio.py
  (3 new: the English, งานเป็นไงบ้าง, เป็นยังไงบ้าง; เป็นไงบ้าง already had one). Checked in headless
  Chromium at 390 × 664 (scratch `penngai_probe.py`).

## ฬ at the end of a word: วาฬ (2026-11-07)

The user heard วาฬ end in n and expected l, since ฬ is an l. The rule was in the app (Final
Consonant Sounds, Final Sound Families, the letter's note), but ฬ never appeared at the end of a
word: ร and ล had examples (อาหาร, ฟุตบอล), and ฬ's only example, กีฬา, has it starting a syllable.
The user asked for both fixes:
- **The ฬ letter note** (in Alphabet in Order, Low Class — Sonorants and The Ten Sonorants) now
  says "Final: -n (วาฬ waan)", like ร's and ล's.
- **Final Consonant Sounds** (now 17): วาฬ, "the 'star kite' l at the end sounds n", note "whale",
  after ฟุตบอล. The English follows ญ's card ("the 'woman' y…"). It's a new card key, separate from
  Sea & River Life's วาฬ "whale", as นก and กิน are here.
- Data steps: audit_decks.py --errors (0), stories.py check and sync (nothing to change),
  spelling.mjs --write (no change), gen_audio.py (1 new: the English; วาฬ already had one).

## ชนแก้ว in Drinks (2026-11-07)

The user heard "chon gaeo" for "cheers" and asked whether it was right and in the app. Drinks had
only the short ชน "cheers! (lit. clink)"; A Night Out has ยกแก้วขึ้นชนกัน.
- **The card** (Drinks, now 22), between ชน and หมดแก้ว: ชนแก้ว, chon-gɛ̂ɛo, "cheers! / a toast (lit.
  clink glasses)"; the note gives ชนแก้วกันหน่อย "let's have a toast" and that it's often cut to ชน!
  Drinks' description now says (ชน!, ชนแก้ว!).
- **No `words`,** like หมดแก้ว beside it: แก้ว here is a drinking glass, and its only cards are the
  material and the classifier (ขออีกแก้ว uses the classifier, where it is one). แก้วน้ำ is the noun.
- **Search** (tools/search_check.mjs): "chon gaeo", "chon kaew" and "cheers" all find it.
- Data steps: audit_decks.py --errors (0), stories.py check and sync (nothing to change),
  spelling.mjs --write (no change), gen_audio.py (3 new: ชนแก้ว, ชนแก้วกันหน่อย, the English).

## ไม่แน่เหมือนกัน in Opinions & Reactions (2026-11-09)

The user asked if "mai ne man gan" was a variant of "not sure". The topic had ไม่แน่ใจ; ยังไม่แน่ is
in Saying No Without Saying No.
- **The card** (Opinions & Reactions, now 22), after ไม่แน่ใจ: mâi nɛ̂ɛ mʉ̌an gan, "hard to say / not
  sure, actually". The note separates it from ไม่แน่ใจ (how things stand, not what you know), says
  เหมือนกัน softens it rather than meaning "me too", and gives ก็ไม่แน่เหมือนกันนะ "then again, you
  never know".
- **The reading is an inference.** "man" for เหมือน is taken to be fast speech; no source was found
  for that reduction, and it hasn't been checked against the Thai of whatever the user saw or heard.
- **Sources are thin.** No dictionary entry was found (Longdo refused the request). The one real use
  found is a Facebook video title, จะก้มถึงได้ไง แต่ก็ไม่แน่เหมือนกันนะ, which fits the meaning. The
  gloss and the softener reading rest mainly on knowledge of the language, not on a citation.
- **Search** (tools/search_check.mjs): "mai nae muean gan", "hard to say" and "not sure" put it first;
  "mai ne man gan" finds it as a near miss, its only hit.
- Data steps: audit_decks.py --errors (0), stories.py check and sync (nothing to change),
  spelling.mjs --write, gen_audio.py (3 new, 0 failed). Not opened in a browser, and the clips not
  listened to.

## The Alphabet's vowels: Before a final (2026-11-10)

The user asked what the mark on วัน does (ไม้หันอากาศ), then saw that the Vowels page had ั only
inside อัว ("I thought I had learnt all the vowels"). Offered a section on the page or a line in
อะ's dialog, they chose the section.
- **Vowels Before a Final holds the shapes now,** like Short & Long Vowels and Diphthongs beside it:
  อั อื เอ็ แอ็ อ็อ เอิ เอย อว, 8 cards in the order of the vowels they come from. Its example-word
  cards (กัน เล็ก แข็ง คน ล็อก เดิน เลย นวล มืด) went; each word is in its shape's note, with a second
  where one helps (วัน, ปืน, เป็น, เกิด, สวย). คน (โอะ not written at all) has no shape to show, so it
  moved to the topic's description, with นก, รถ and สระโอะลดรูป. The topic is now the Vowels set's
  third (ALPHA_SETS), so the shapes are on the Alphabet's Cards and Write pages too.
- **Each says its vowel** (`say`: อั says อะ, อว says อัว; เอย, a syllable the voice reads, says
  itself): a vowel tile plays the vowel's sound, and a shape's sound is its vowel's. So no new Thai
  audio, only the 8 English glosses. The old cards' 11 clips are left in data/audio (pruning is the
  user's call).
- **The page** (VOWEL_SECTIONS): a fourth section, "Before a final · how some vowels change", two
  rows of four styled like the extra vowels (`vowel-extras`); one row on a desktop. The first note,
  "the shapes some vowels change to", left "to" alone on a line at 390.
- **The dialog** (showVowelPop, VOWEL_FORM_OF): a shape gives "Without a final" (its vowel's chip),
  and the vowel gives "Before a final" (its shapes; เออ has เอิ and เอย); โอะ's says "Not written: คน
  khon". A shape's length is its vowel's (vowelShort), and its syllable is "Live or dead by its
  final" (เอย: "Live: ย is its final").
- **The set menu** reads "The 30 vowels, and their shapes before a final" (two lines, as Tones' does).
- **From memory** needed nothing new: the shapes are made of marks the model already reads in their
  places (ั ็ ิ ื above, เ แ before, อ ย ว after). Only checked that the page loads with them; nothing
  was drawn.
- **The spell button:** school and whole-vowel spelling give nothing for a lone shape, so it names
  the letters as written (อั: อ อ่าง · ไม้หันอากาศ).
- **Checked** in headless Chromium (`vowel_forms_probe.py`, `vowel_forms_write_probe.py`) at 390×664,
  390×763, 430×844 and 1280×800, and at text sizes 0.8, 1.15 and 1.3. All 38 tiles are one width,
  none clipped, no sideways scroll, and the section clears the tab bar. Also checked: the line, the
  dialogs both ways, and Write's Trace and From memory with อั; no script errors. Layout checks not
  run (only when the user asks); nothing above the new section moved.
- Data steps: audit_decks.py --errors (0), stories.py check and sync (nothing to change),
  spelling.mjs --write (นวล's part dropped), gen_audio.py (8 new, 0 failed).

## ทำดีได้ดี and ทำดีแล้วไม่ได้ดี in Religion: Merit, Karma & Faiths (2026-11-10)

The user saw "tam dee lao mai dai dee" in a Sopranos subtitle for "no good deed goes unpunished".
The deck had the proverb, ทำคุณบูชาโทษ (Idioms & Proverbs: Work, Effort & Luck, full at 25), but
not the plain sentence or the karma saying it twists.
- **Two cards** in Religion: Merit, Karma & Faiths (now 18), after กรรม: ทำดีได้ดี ทำชั่วได้ชั่ว "you
  reap what you sow", whose note gives the literal sense and the bitter twist ทำดีได้ดีมีที่ไหน
  ทำชั่วได้ดีมีถมไป; and ทำดีแล้วไม่ได้ดี "do good and get nothing for it", noted as everyday speech
  and pointing to ทำคุณบูชาโทษ. The saying has no `words`, like the spaced proverbs in Idioms &
  Proverbs: Wisdom (a phrase's words must spell it, space and all).
- **ทำคุณบูชาโทษ's note** gains "Everyday: ทำดีแล้วไม่ได้ดี"; stories.py sync copied it to Piled Up.
- **Sources:** the twist is well attested, e.g. a 2024 Dhammastudy Research Journal article on the
  saying (so07.tci-thaijo.org/index.php/dsr/article/view/2700). ทำดีแล้วไม่ได้ดี is ordinary Thai;
  a Line Today piece has คิดดี ทำดี แล้วไม่เห็นจะได้ดีเลย.
- **Search** (tools/search_check.mjs): "tam dee lao mai dai dee" finds ทำดีแล้วไม่ได้ดี as a near
  miss, its only hit; "tham dee dai dee" and "reap what you sow" find the saying, "do good" both
  ทำดีแล้วไม่ได้ดี and ปิดทองหลังพระ.
- Data steps: audit_decks.py --errors (0), stories.py check and sync (1 card updated),
  spelling.mjs --write, gen_audio.py (6 new, 0 failed). Not opened in a browser, and the clips not
  listened to.

## Search: aw as ɔ (2026-11-07)

The user heard โทษที as "taw tee", and asked for the search to find it. Popular romanisation
(`popularTranslit`) read aw with no vowel after only as ao (w as o, for laew), while phrasebooks
write ɔ as aw: gaw gai, paw, maw, khawp khun.
- **A third reading** of the query (`translitKeys`): `popularTranslit(q, true)` makes that aw ɔ
  first, 0.05 behind the ao reading (so 0.1 behind the query as typed). The keys are deduplicated,
  so most queries still have one or two.
- **Measured** with tools/search_check.mjs, the old app.js against the new, on 70 searches. Now
  first: "taw tee" โทษที (nothing before), "gaw gai" ก, "khawp khun" ขอบคุณ, "kaw thot" ขอโทษ,
  "sawng" สอง, "hawm" หอม, "rawng" รอง/ร้อง, "maw" มอ/หมอ (were near misses or nothing). Unchanged
  top six for the rest: the 2026-11-01 list ("peng yai bang", "sawadee krap", "kob kun", "aharn",
  "aroy"…), English (water, house, dog, draw, saw, awake, lawyer…) and short ones (paw, law, taw,
  kaw, chaw). Short aw queries now list more (kaw 171 → 451, taw 88 → 270), all below the matches
  that were there. "outlaw" now has one near miss (จุดหลอมเหลว) where it had nothing.
- **Not changed: "tot tee"** finds โทษที third, after เตาะแตะ and ท้อแท้: the query as typed (ee
  as the app's ee) matches them, ahead of the popular reading (ee as i), by design.
- **Checked** in headless Chromium at 390 × 664 (scratch `aw_search_probe.py`): the picker's
  "taw tee" (โทษที first), "gaw gai", "khawp khun", "peng yai bang", "water"; the Dictionary's
  "taw tee" (โทษที first), "sawng", "kob kun"; no script errors.

## Search: ay as long e (2026-11-09)

"talay", the usual menu spelling of ทะเล, found only ฟ้าทะลายโจร, and "men talay" and "tao talay"
nothing: popular romanisation (`popularTranslit`) read ay only as ai (sabay), and ทะเล's key is tale.
The user asked for "talay" to find it.
- **A further reading** of the query (`translitKeys`): `popularTranslit(q, awAsO, true)` makes ay long
  e, with either reading of aw, so one query can have five keys. Deduplicated as before: only queries
  it changes gain any. "talay" has three, so ทะเล scores 1.9.
- **Only ending a word, after another syllable** (`/([aeiou][^aeiou\s]+)ay\b/`). Tried on every ay
  first: "play" went 29 → 110 hits, "pay" 199 → 308, "gay" 121 → 245 and "payment" gained a false near
  miss. Hits past the 40 shown are cut, and English matches inside a word score 3, behind these. Thai
  words said this way in one syllable (เซ as "say") are left out for that reason.
- **Measured** with tools/search_check.mjs, the old app.js against the new, on 79 searches. Now first:
  "talay", "thalay" and "ta-lay" ทะเล; "men talay" เม่นทะเล; "tao talay" เต่าทะเล; "talay sap" ทะเลสาบ.
  "okay" gains โอเค third. 67 are unchanged, among them day, pay, play, say, may, today, the weekdays,
  sabay, ruay, kway, "mai pen ray", water, and the aw and 2026-11-01 lists.
- **Cost, accepted:** "away" and "essay" list a few more below what they had ("essay" gains
  เนิร์สเซอรี่ at 3.6); "relay" (0 → 3), "replay" (1 → 5) and "doorway" (6 → 12) gain odd near misses,
  shown only because nothing else matches, as "outlaw" did. "talay" also lists ถ้า…แล้ว (2.1), as
  "thale" always has.
- **Checked** in headless Chromium at 390 × 664 (`talay_search_probe.py`): the picker's "talay", "men
  talay", "tao talay", "sabay", "taw tee", "play", "water"; the Dictionary's "talay", "men talay",
  "sabay", "water"; theirs first, no script errors. Layout checks not run: no layout changed.

## ไปไหน's note: วะ ๆ out (2026-11-07)

ไปไหน "where are you going?" (Travel & Transport: Tickets & Taxi Talk, and a story) said to answer
วะ ๆ ("around") if you don't want to say. I didn't know it as a reply and found no source for it;
the user asked for it checked and fixed. Learner guides (learnthaifromawhiteguy.com, thaizer.com)
give ไปเที่ยว and ไปธุระ as the usual answers, and say a vague one is fine since the question is a
greeting. The note now says so, as ไปไหนมา's already gives ไปธุระมา. Data steps: audit (0), stories
check and sync (nothing to change), spelling (no change), gen_audio.py (2 new: ไปเที่ยว, ไปธุระ;
วะ ๆ's clip deleted, as nothing else used it).

## Staying Vague: Nosy Questions (2026-11-07)

The user asked whether the app had vague answers, such as to what you earn. It had none for personal
questions: Saying No Without Saying No has vague answers to invitations, and Small Talk: Questions
said Thais ask about salary freely but had no salary question. I proposed a topic, a question then
its dodges, and the user approved it as listed.
- **Staying Vague: Nosy Questions** (new, `conv-staying-vague`, Conversation, after Saying No
  Without Saying No; 25, full), with an `about` on why vague answers are normal and which are for
  friends only:
  - Money: เงินเดือนเท่าไหร่; พอกินพอใช้, พอมีพอกิน, ไม่มากหรอก, ไม่บอกหรอก.
  - Prices: ซื้อมาเท่าไหร่; ไม่แพงหรอก, จำไม่ได้แล้ว.
  - Age: อายุเท่าไหร่ (shared); ทายดูสิ, ความลับ (shared).
  - Love life: มีแฟนหรือยัง, แต่งงานหรือยัง (shared); ยังไม่เจอคนที่ใช่, ยังไม่รีบ.
  - Where to: ไปไหน (shared); ไปธุระ, ไปเที่ยว, แถวนี้แหละ.
  - How's life: เรื่อย ๆ, เฉย ๆ (shared); ก็งั้น ๆ.
  - Any question: ประมาณนั้น, เรื่องมันยาว, ไว้ค่อยเล่าให้ฟัง.
- **Small Talk: Questions** (now 20): เงินเดือนเท่าไหร่, the same card, after ทำงานอะไร.
- **Words:** every new phrase lists its words but ก็งั้น ๆ (no งั้น ๆ card). Picks: ให้ "for
  (someone)" in เล่าให้ฟัง, ที่ "that / which" in คนที่ใช่, มา "to come" in ซื้อมา (as elsewhere).
- **Search** (tools/search_check.mjs): "how much do you earn", "por gin por chai", "phor mee phor
  gin", "long story", "pai thiao" find theirs first.
- Data steps: audit_decks.py --errors (0; no new "worth a look"), stories.py check and sync
  (nothing to change), spelling.mjs --write (no change), gen_audio.py (39 new: the cards, their
  English and the Thai in notes). Script: scratchpad `add_vague.py`.
- **Checked** in headless Chromium at 390 × 664 (scratch `vague_probe.py`): the List page with its
  about, no sideways scroll, the picker's search; no script errors.
- **Six stories** (the user's request, the same day; Easy, 8–9 lines, each with 4 or 5 of the
  topic's cards, all 25 in a story between them, เฉย ๆ in older ones): The Chatty Taxi Driver (pay
  and love life, on the way to the airport; he hands over his son's number), How Much Was It? (a
  colleague and a new phone), Songkran Questions (an aunt: married, work, pay), Guess My Age (a man
  at a birthday party), The Auntie Next Door (ไปไหน every morning, and a new girlfriend), A Long
  Story (an old friend asks why I quit). Speech fits the speakers: the taxi driver ครับ and the
  nurse ค่ะ/คะ; ป้า จ๊ะ and the nephew ครับ; male friends and colleagues without particles. Senses
  pinned: นั่ง "to ride (as a passenger)" in a taxi, ป้า "auntie (any older woman)" for the
  neighbour (a real aunt at Songkran), หน้า "in front of", คน the classifier in ผู้ชายคนหนึ่ง, ที่
  "at" or "that" (ก่อนที่), ด้วย "too". No new cards were needed. (`stories.py add`, source
  scratchpad `vague_stories.json`.) Data steps: audit (0), stories.py check (1,414 stories, 0
  problems) and sync, coverage (the topic off the under-5 list), spelling.mjs --write,
  gen_audio.py (50 new, 0 failed), word_timings.py (48 lines, 0 failed). Checked in headless
  Chromium at 390 × 664 (scratch `vague_stories_probe.py`): Reading on the topic lists all six and
  The Nosy Auntie, The Chatty Taxi Driver opens; no script errors.

## Farming: Rice & Crops (2026-11-08)

The user found "harvest" missing and asked what else was. Search found nothing for harvest,
fertiliser, sickle or scarecrow, and there was no farming topic: เกี่ยว "to reap (rice)" was in Core
Words, ชาวนา in Jobs, รถไถ in Vehicles. I proposed a topic and the user approved it as listed.
- **Farming: Rice & Crops** (new, `nature-farming`, Nature & Animals; 25, full). In Plants &
  Landscapes, after Plants: Kinds of Tree & Plant, not after Farm Animals as proposed: that would
  have split the Kinds of Animal group.
  - Who and where: เกษตรกร, ชาวนา, ทุ่งนา (shared); ทำนา.
  - Planting: รถไถ (shared); ไถนา, ต้นกล้า, ดำนา, หว่าน, ปุ๋ย, ยาฆ่าแมลง, ชลประทาน.
  - Harvest: เก็บเกี่ยว, ฤดูเก็บเกี่ยว, เกี่ยวข้าว, เคียว, รถเกี่ยวข้าว, ข้าวเปลือก, โรงสี, ผลผลิต.
  - Other crops: ชาวไร่, ชาวสวน, อ้อย, มันสำปะหลัง, กรีดยาง.
  - Left out for room: หุ่นไล่กา, ยุ้งข้าว, จอบ, ข้าวหอมมะลิ, วัชพืช.
- **Words:** listed where the word's card is close to the sense meant (เปลือก "shell" for a husk,
  สวน "garden" for an orchard, ไร่ the land unit for a farm; the notes give the sense). None on ไถนา
  (ไถ's card is "to clipper"), ต้นกล้า (กล้า "to dare"), ดำนา (ดำ "black"), โรงสี (สี "colour").
- **Translit:** เก็บเกี่ยว gèp-gìao and กรีดยาง grìit-yaang, with the g of those words' own cards (the
  proposal had k and kr). ผลผลิต phǒn-phà-lìt, three syllables: Volubilis gives phonphalit, and it
  has no linking la, unlike ผลไม้.
- **Search** (tools/search_check.mjs): "harvest" finds four, เก็บเกี่ยว first; "fertiliser", "sickle",
  "sugarcane", "cassava", "irrigation", "kep kiao", "tham na", "chao rai" find theirs first.
  "fertilizer" with a z still finds nothing: the app's English is British.
- Data steps: audit_decks.py --errors (0; nothing new in "worth a look"), stories.py check and sync
  (1,414 stories, 0 problems, nothing to change), spelling.mjs --write, gen_audio.py (50 new, 0
  failed). No stories written for it yet. Script: scratchpad `add_farming.py`.
- **Checked** in headless Chromium at 390 × 664 (scratch `farming_probe.py`): the List page, no
  sideways scroll, the picker's search; no script errors.

## ความโกรธ "anger" (2026-11-08)

The user found "anger" missing from the Dictionary. โกรธ "angry" had a card but the noun didn't, and
the search's only whole-word hit was the idiom ตีวัวกระทบคราด. ความโกรธ khwaam-gròot is in Emotions:
Happy, Sad & Scared after โมโห (now 16), its words ความ and โกรธ; "anger" finds it first. Data steps:
audit (0), stories.py check and sync (nothing to change), spelling.mjs --write, gen_audio.py (2 new,
0 failed). Checked with tools/search_check.mjs only.

Six more the same day, which I found while checking and the user approved, in the same topic (now
22): หงุดหงิด, อารมณ์เสีย and หัวเสีย after โมโห, common in speech and with no card; ความเศร้า and
ความเหงา after เสียใจ, ความอิจฉา after ความโกรธ, because "sadness", "jealousy" and "loneliness" found
nothing. The ความ nouns' notes say they're mostly written. Audit (0), stories.py (nothing to change),
gen_audio.py (16 new, 0 failed). "grumpy", "bad mood", "pissed off", "envy" and "ngut ngit" find
theirs first (tools/search_check.mjs); data only, so no browser check.

## Nine more Word Building topics (2026-11-08)

The user asked what เสีย and the parts of the new feeling words meant, then whether more such parts
were missing. Counting words whose two parts both have cards found 148 components in 9 or more cards
with no Word Building topic, many of them grammar words or accidental matches. I proposed the most
useful 22, and the user asked for them to be added.
- **Topics** (Grammar → Word Building, after Things; literal parts in each note, 216 cards):
  - เสีย, ผิด & ติด (25): the position rule for เสีย is in the description.
  - หน้า & หัว (23), ตัว & มือ (24), ค่า & เงิน (25), เข้า, ออก, ลง & รับ (25), เสียง & คำ (23),
    แม่ & เจ้า (22), สาย, ใบ & ข้อ (25), งาน & ไฟ (24).
- **New cards (8):** รถเสีย, นมเสีย, เสียเงิน, เสียเวลา, หน้าแดง, หน้าฝน, หน้าร้อน, แม่ครัว. I had given
  several as examples before checking they had cards. The other 208 are copies.
- **Notes differ per topic:** a copy here has its literal parts where its other topics have something
  else or nothing, as the older Word Building topics do. "Same card, different notes" in the audit's
  "worth a look" went from 533 to 695.
- Data steps: audit (0 errors), stories.py check and sync (1,414 stories, 0 problems, nothing to
  change), spelling.mjs --write, gen_audio.py (21 new, 0 failed). No stories written for them yet. Script: scratchpad
  `add_wb.py`.
- **Checked** in headless Chromium at 390 × 664 (scratch `wb_probe.py`): all nine List pages, no
  sideways scroll, the picker's search ("waste time", "sia ngern"); no script errors.

## Nine stories for the new cards (2026-11-08)

The user asked whether more stories were needed, then asked for the nine I proposed: today's topics
had left 36 new cards in no story and four topics under 5 stories.
- **Farming: Rice & Crops (4):** A Year in the Rice Fields, The Harvester Comes, Cane or Rice?,
  Rubber Before Dawn. Facts checked: harvesters are hired by the ไร่ (700 baht is within reported
  prices), หว่าน saves on ดำนา, tapping is done at night.
- **เสีย, ผิด & ติด (3):** A Bad Morning (all six เสีย cards it lacked; หัวเสีย, อารมณ์เสีย), One Year
  Off (พิมพ์ผิด, หน้าแดง), The Old Diary (the ความ nouns, in a diary because they're mostly written;
  หงุดหงิด in the daughter who walks in).
- **เข้า, ออก, ลง & รับ (1):** Mum Quits the Bank, with แม่ครัว. **สาย, ใบ & ข้อ (1):** The Forgotten
  Licence. หน้าฝน and หน้าร้อน are in Cane or Rice?.
- **New cards the stories needed (3):** ลา "to take leave" in Work & Office: Schedules & Leave (21;
  the only ลา cards were the donkey and the note A), หน้า "page (of a book)" in Word Building: หน้า &
  หัว (24), สมุดบันทึก "diary, notebook" in School: Levels, Classroom & Supplies (20).
- **Senses pinned:** หลัง "back" with ปวด, ขน "to carry", เลย as "so" or "at all" by story, ที่ "that"
  and แต่ "nothing but" in The Old Diary, ลา and หน้า as above. นา takes its Thai Script card, as
  older stories do; no other topic has one.
- Data steps: audit (0 errors), stories.py check (1,423 stories, 0 problems) and sync (nothing to
  change), coverage (8,521 of 8,704 cards in a story, 97.90%; the 7 older topics under 5 and no
  others; all 36 cards covered), spelling.mjs --write, gen_audio.py (94 new, 0 failed),
  word_timings.py (80 lines, 0 failed). Source: scratchpad `wb_stories.json`.
- **Checked** in headless Chromium at 390 × 664 (scratch `wb_stories_probe.py`): each story listed
  under its topic's Reading and opens; no sideways scroll, no script errors.

## 379 cards from comparing the app with word lists (2026-11-08)

The user asked for an open dictionary to measure word coverage, noting a dictionary lacks our slang.
So it counts one way only, how many of a list's words we have, and what we hold beyond a list can't
lower the score (`tools/wordlist_gaps.py`, with the lists kept outside the repo). Before this card
set, own-card coverage was 97.7% of the National Corpus's top 1,000, 90.4% of its top 2,000 and 63.7%
of its top 5,000, the Textbook Corpus much the same, the subtitle list 64.1% of its top 1,000. After:
97.8%, 90.8%, 67.3%; subtitles 69.8%. These are low bounds: the lists have names and fragments.
- **What "a word" means.** The user's distinction: รถไฟ, แม่น้ำ, น้ำแข็ง are words in their own right;
  ทุกวัน, ปีก่อน are phrases, however they're written. The Royal Institute dictionary draws the same
  line (it has the first three and none of the others; `dictionary.orst.go.th/func_lookup.php`), so
  every ranked missing word was looked up (3,914, 3,002 listed) and I chose everyday ones by hand. It
  isn't a full test: เมื่อวาน isn't listed, and 17 kept words aren't (place names, ฝ่ามือ, ไม่ช้าก็เร็ว…).
- **Plain combinations.** Kept only if frequent and heard as one unit (นั่งลง, เข้ามา, ทุกอย่าง, with
  `words`, so they link to their parts); ดีมาก, ข่าวดี, คนอื่น, แย่จัง, โชคไม่ดี and น่าเศร้า dropped.
- **New topics (19, 363 cards):** Conversation: Spoken Chunks: Orders & Enough Already (18), Linking
  What You Say (15), Reactions (14), Time & Amounts (18). Grammar → Verbs: Everyday Actions: Body
  Moves (25), Soak, Twist & Smash (22), People Verbs (25). Basics → Everyday Words: Body: More Parts
  (20), Adjectives: Shape, Surface & Size (25), Adjectives: Style, Manners & State (25), Jewels,
  Machines & Fuel (14). Home: Everyday Things (25). Getting Around: Town (17). Nature: Land, Water &
  Fields (13), Animals: A Few More (10). Money: Good Times & Hard Times (14). School & University:
  Study, Papers & Media (22). People: Character, Roles & Trades (24). Beliefs: Temples, Beliefs &
  Spirits (17).
- **Into existing topics (16):** six places in Countries: Nationality (full now), ฮ่องกง and อิสราเอล
  in Asia, แอฟริกา in Core Society: Places, พึมพำ and โวยวาย in Core Verbs: Talking, ระบาด in Illnesses,
  ขมิ้น in Seasonings, มะเฟือง and พุทรา in Fruit, สาหร่าย in Noodles, Sauces & Extras.
- **Left out:** 46 news and government words (มาตรการ, สิทธิมนุษยชน, อธิปไตย…), waiting on the user's
  call. Words below the lists' top 6,000 (corpora) and 1,500 (subtitles) weren't checked.
- **Tones:** the audit's check found 5; three were my mistakes (แอฟริกา, อุโบสถ, นิวยอร์ก, now as the rules
  give), and เต็นท์ tén, said high, is in tools/tone_exceptions.txt.
- Data steps: audit (0 errors), stories.py check (1,423, 0 problems) and sync (nothing to change),
  spelling.mjs --write, gen_audio.py (953 new, 0 failed). Script: scratchpad `big/build_cards.py`.
- **Checked** in headless Chromium at 390 × 664 (scratch `gaps_probe.py`): all 19 List pages, no
  sideways scroll, the picker's search ("forehead", "scissors", "capital city", "duu muean waa"); no
  script errors. Thai by me, against docs/thai-writing.md; no native speaker has read it, and nobody
  has listened to the recordings.

## 85 stories for the 379 cards (2026-11-08)

The user asked for stories for the new cards. 85 stories (672 lines; Easy and Medium, 4 to 9 lines),
which put every one of the 379 in a story and give each of the 19 new topics at least 5, by the app's
rule of sharing 2 of the topic's words. Cards in a story are at 98.02% (8,903 of 9,083); the topics
under 5 are the same 7 older ones. No new cards: words a draft needed that had none were reworded.
- **Spoken Chunks:** Get Up!, The Old House Dare, Enough Already, Grandpa's Driving Lesson, Surprise
  in the Dark, Can I Borrow Some?, Who Ate the Cake?, Learning Som Tam, The Lottery Ticket, The First
  Dinner, One Day in Space, A Long Time Ago, Raining Again, Market Before Dawn, The Wallet on the Train.
- **Verbs and body:** The Temple Steps, Squeezing On, Lost in the Mall, The Playground Swing, Power
  Cut, The Longest Meeting, The Doctor's Questions, The Old Boxer, Spots Before the Date, Grandfather's
  Hand, Songkran on the Road, Clearing Grandma's House, Grandma's Sewing, The Short Cut, The New Boy,
  The Bad Landlord, The Old Dog, A Singer's Dream, What's His Name?.
- **Adjectives and things:** The New Trousers, The Big Old House, The Thick Curry, The Open-Air
  Concert, Grandpa's Old Car, The Stray Kitten, The Unfair Teacher, The Fancy Hotel, My Uncle the Rock
  Star, Grandma's Will, Grandpa and the Mine, Miss Village, Bubble Tea and Protein, The Prince on TV,
  Camping in the Rain, The Crooked Wall, The New Washing Machine.
- **Places and nature:** Moving to the Capital, The Rooftop Bar, The Missed Flight, A Night at the
  Cemetery, Breakdown on the Way, From Source to Sea, Helping with the Harvest, The Border Stamp,
  Holiday by the Sea, The Village Under the Water, The Mongoose and the Python, A Trip to the Zoo, The
  Mouse Deer and the Jackal, A Whale off the Coast, The Cicada and the Ant.
- **Money, study, people, beliefs:** The Factory Closes, Saving for Old Age, Uncle's Will, The Spending
  Spree, Graduation Day, The School Trip, Learning by Heart, The First Novel, The Tour Guide, Meeting
  the Family, The Beggar at the Station, The School Caretaker, The Noodle Shop Boss, The Young Novice, A
  Wish at the Temple, The Mermaid of the Bay, The Rocket Festival, Opera at the Temple, Aunt Around
  the World (the countries, and ระบาด).
- **Senses pinned** after reading how each story uses them: ด้วย "too" (not "with") in 11, ที่ "that" in
  9 and the ordinal in 2, เลย "so" or "at all" throughout, ขน "to carry", ข้าม "to cross", ต่อย "to sting" (bees), ชา
  "numb", หลัง the classifier, คน the classifier wherever every use is one.
- **A slip, put right:** `stories.py add` replaces a story with the same id, and two drafts had ids in
  use (rs-down-the-river, rs-at-the-border), so the older stories were overwritten. The add's log says
  "replaced", and the audit caught a duplicate name (Rush Hour), which led to it. They're restored from
  git and the new ones renamed; compared with the commit before, 85 topics are added, none removed and
  no existing topic changed. Before adding, look for "replaced" in the `--dry-run` output.
- Data steps: audit (0 errors), stories.py check (1,508 stories, 0 problems) and sync (nothing to
  change), coverage, spelling.mjs --write, gen_audio.py (749 new, 0 failed), word_timings.py (670
  lines, 0 failed). Source: scratchpad `big/s*.txt`.
- **Checked** in headless Chromium at 390 × 664 (scratch `gaps_stories_probe.py`): for each of the 19
  topics, Reading lists 5 or more stories and one new story opens; no sideways scroll, no script
  errors. All 672 lines are mine, read against docs/thai-writing.md; no native speaker has read them,
  and nobody has listened to the recordings.

## Search by sound (2026-10-27)

The user searched the Dictionary for a "phr" word by typing "pr" and it wasn't found, and asked for
a looser match on transliteration and Thai. Two reasons it failed: p and ph never met (looseTranslit
folded vowels, tones and length, not aspiration), and a transliteration start counted only from 3
letters, at 2.5, behind every English word start (2). "prom" didn't find พร้อม either.
- **Transliteration by sound** (`soundTranslit`, on top of `looseTranslit`): p ph bp, t th dt,
  k kh g (not the g of ng), ch j meet, so "prom" finds พร้อม, "kai" ไก่ and ไข่, "bpai" ไป, "chao"
  เจ้า; oe is ə now too. Vowels aren't folded beyond what they were: "dee" for ดี (dii) would need
  e and i to meet, and then เป็น would be ปิ่น. (Since 2026-11-01 "dee" does find ดี, by a second
  reading of the query only: see "Search: popular romanisation and near misses".)
- **Ranking:** the whole word as spelt 1.75 (as before), by sound 1.8, so "chai" lists ชาย, ใช่, ใช้
  before ใจ; a start by sound from 2 letters 2, level with an English word start (it was 2.5, from
  3); contains 3.5, from 3. "pr" now has พระ at 11 and พร้อม at 71 of 381 (the Dictionary shows
  200); "pra" has พระ first. English searches are unchanged at the top (dog, time, eat, water,
  rice, house, same, nam: the same first six).
- **Thai by sound** (`looseThai`, `THAI_SOUND_ALIKE`): no tone marks, ็ or ์, and letters that sound
  the same at a syllable's start as one (ข ฃ ค ฅ ฆ; ส ศ ษ ซ; ท ธ ฑ ฒ ถ ฐ; พ ผ ภ; ฟ ฝ; ช ฉ ฌ; น ณ;
  ล ฬ; ย ญ; ต ฏ; ด ฎ; ห ฮ), ใ as ไ. Each tier just behind its spelt kind: "คาว" finds ขาว, ข้าว,
  ข่าว; "พาสา" ภาษา; "พรอม" พร้อม; "ไจ" ใจ.
- **Where:** `wordSearch` (the Dictionary and the topic picker's word search) and the List page's
  search (`wordMatches`).
- **Noticed:** 8 cards are transliterated with bp/dt for ป/ต (ปฏัก bpà-dtàk, ตอนแรก, ต้อนรับ,
  ตรวจสอบ, วิตามิน, แปรง, ตัดสิน, ประจำปี), unlike the rest; search now finds them either way.
- **Checked** (scratch `dict_search.py`, 390 × 844, the Dictionary): pr 200 of 381, พร้อม at row
  71; prom, พร้อม at 1 (พรม first); pra, พระ first; kai, ไก่ at 2; chai, ใช่ at 1 (ชาย first);
  คาว, ข้าว at 1; พาสา and พรอม first; dog, หมา first; no script errors. `wordMatches` in node:
  ขอบคุณ found by kop, khop, gop, kopkun, คอบ, ขอบคุน.

## The Dictionary leaves out classifiers that count themselves (2026-10-27)

After the duplicate audit below, the user asked which near-duplicate rows the Dictionary could
leave out. Their call: the 19 classifier cards that count the word itself, whose "(classifier)
bowls" row sat under ชาม "bowl" and added little: กระป๋อง, กล่อง, ขบวน, คน, จาน, ชั่วโมง, ชาม, ชุด,
ตอน, ถุง, บท, ปี, ผล, วง, วัน, ห้อง, เครื่อง, เพลง, แห่ง (`DICT_SELF_CLASSIFIERS`, `isSelfClassifier`
in app.js; only their "(classifier) …" card, so the noun stays).
- **Kept:** the classifiers that count other things (คัน cars, ตัว animals, ลูก fruit and balls,
  หลัง houses). A rule matching the glosses would have caught ใบ, ต้น and รูป too, so it's a list.
- **Offered, not chosen:** the Spoken cards as a set (most hold a sense no other card has:
  เครื่อง "machine", เมือง "city", บาง "some", หลาย "many"), and the kinship and address pairs (ตา,
  ยาย, ป้า, ลุง).
- **What's lost:** the Dictionary no longer says ชาม is its own classifier, and a plural search
  ("rooms", "hours") no longer finds those words (the search doesn't match "room" from "rooms").
  The cards are unchanged in their Classifiers topics.
- **Checked** (scratch `dict_classifiers.py`, 390 × 844): "classifier" lists 57 rows, none of the
  19 cards (แห่ง only as its Spoken card); ชาม finds "bowl" alone, ห้อง "room" and "bar, measure",
  "people" คน "person / people"; ใบ, ตัว, ลูก, คัน and หลัง's classifier rows still there; no
  script errors.

## สาว's two "young woman" cards merged (2026-10-27)

The user saw สาว twice in the Dictionary, which lists one row per card key (Thai + English):
"young woman / girl" (People, Spoken 241–260) and "young (woman)" (Adjectives: Size, Looks &
Age) were the same sense worded two ways. Merged, at the user's call, as **"young woman / girl;
young (of a woman)"**, the noun and the adjective, so the card reads right in all three topics. The
Dictionary now has two สาว rows: this one and "to pull in, hand over hand", a different word
spelled the same, which stays.
- **Every copy:** the three topic cards, and the ten stories that held either wording (exported,
  the pick changed, added back; 8 had "young woman / girl", The Winter Coat and The Old Man on the
  Bus "young (woman)"). Progress on the two old keys resets.
- **Checked:** the audit (0 errors), stories.py check and sync (0 problems), spelling.mjs --write,
  gen_audio (1 new recording; the two old English clips removed).
- **An audit for more, the same day:** of the 224 Thai words with more than one Dictionary row,
  almost all are different senses (ผม hair / I), slang or insult senses (ควาย), the Classifiers
  topics' own cards (48 words), kinship and address (ตา, ยาย, ป้า, ลุง), or the Spoken cards'
  every-sense glosses (33 words). Five were the same sense worded twice, and were merged (the
  user's call), each with one gloss and note for every topic and story:
  - อกหัก "heartbroken (lit. broken chest)"; เด็กแว้น "teenage street racer (lit. vroom kid)";
    ไหว้ครู "teacher-honouring ceremony", its note covering the fight and the musicians';
    and two phrases, ต่างกัน "different (from each other)" and เหมือนกัน "the same / alike / me
    too".
  - stories.py sync moved the 20 story copies, each word now having one sense; gen_audio made 2
    recordings, and the 7 old English clips were removed.
  - **Offered, not chosen:** a narrower sense in one topic (ครั้ง "rep", ลูกน้อง "henchman",
    เข่า "knee (strike)", รูปร่าง, เอา), and one word split by part of speech, as สาว was: ปิด and
    เปิด in Adjectives, the Prepositions cards for ถึง, ตาม, ผ่าน, ข้าม, ให้, หน้า, หลัง, ใต้, and
    แพ้.

## สงครามยังไม่จบ อย่าเพิ่งนับศพทหาร (2026-10-26)

The user asked about a saying they half remembered ("the army hasn't been defeated yet", meaning
there's still time) and confirmed this one.

**First written ศึกยังไม่จบ …, corrected the same day.** The user was told it's more like
สงครามยังไม่จบ อย่าพึ่งนับศพทหาร. สงคราม is right: that's the form in headlines (Thai Post,
Komchadluek, MGR, TopNews), on Pantip and on thai-language.com, and the ศึก form had no exact hits.
พึ่ง isn't: อย่าเพิ่ง is the standard spelling and every one of those sources uses it. Changed: both
cards (romanised sǒng-khraam yang mâi jòp …, the note "Lit. the war isn't over …"), Grandpa's line
in the story and its English ("before the war's over"). Added to docs/thai-writing.md. สงคราม has a
card already (War & Battle). Checked: the audit (0 errors), stories.py check, sync (0 changes) and
coverage (unchanged), spelling.mjs --write (no change), gen_audio (2 new, 0 failed), word_timings
(1 line, 0 failed, 0 clips replaced).

It's a card in **Idioms & Proverbs: Wisdom** (24), the
advice proverbs, after ลูกไม้หล่นไม่ไกลต้น: "it's not over till it's over", with the literal image
in the note. It has no word list: its two halves are split by a space, which no word key can span,
and the other two-half proverbs there go without one too. Its words all have cards already (สงคราม,
once ศึก, in War & Battle). Checked: the audit (0 errors), stories.py check and sync (no changes),
spelling.mjs --write, gen_audio (3 new recordings, 0 failed).

**A story for it** (the user's ask): Bed at Half-Time (Medium, `rs-bed-at-half-time`). Man United
are two down to Liverpool at half-time, Dad goes to bed, Grandpa says the saying, and United win
three-two. Two school-football comebacks already exist (The Final Minute, The Last-Minute Goal), so
this one is about the one who gave up too early. The proverb is one token with `_` for its space, as
in Grandma's Proverbs. ประตู, แพ้ and อยู่ are pinned to goal, lose and the ongoing อยู่. The draft
used แน่ ๆ and วันรุ่งขึ้น, which have no cards, so they became แน่ and เช้าวันอาทิตย์. Checked:
the audit (0 errors), stories.py check, sync and coverage (no topic dropped; the same 7 under 5
stories), spelling.mjs --write (no change), gen_audio (10 new, 0 failed), word_timings (9 lines, 0
failed, 0 clips replaced).

## A new topic starts at its top (2026-10-25)

The user's report: scrolled halfway down a topic's List, choosing another topic from the picker
opened it halfway down; it should start at the top, and choosing the same topic again should stay
where it was.
- `pickScope`: a new choice scrolls the page to the top, after `closeDeckPicker` (the page is locked
  by html.modal-open while the picker is open). The same choice again returns early, as before.
- `closeDeckPicker`: focus goes back to the topic button with `preventScroll`. Without it, focusing
  the button scrolled the page to it, so the same topic again jumped too (the old code in the probe:
  List 2462 to 2156, Read 230 to 0).
- Every page the picker serves (List, Cards, Read) and both its tabs (Topics, My Words) take the
  same path.
- **The other ways a topic changes, the next day** (the user's "please do those cases too",
  2026-10-26): deleting the list you're on (`deleteList`, after its confirm dialog has given focus
  back), Done after Add words (`doneAdding`, back to the list), and Read's "Try all of" (the empty
  Read page's button) each scroll to the top after `selectDeck`. Checked (scratch
  `other_switches.py`, the same three sizes): Done from halfway down a topic (1437 to 1527) comes
  back to the list at 0; deleting the list you're on lands on the next list at 0, and Try all of on
  the category's stories at 0, though neither can be reached far from the top (Delete is under the
  pinned row once the page moves; an empty Read page doesn't scroll); no script errors.
- **Checked** (scratch `picker_top.py`: the topic button, real typing in the search, a tap on the
  row; 390 × 664, 390 × 844, and 430 × 932 at text size 2): on List and Read, scrolled halfway,
  the same topic again stays exactly where it was (2462, 230…), another topic opens at 0; no script
  errors. Before the change the probe gave 2407 for another topic. On a wide screen the topic
  button scrolls away with the page, so the picker is only opened from near the top there.

## The gloss sweep (2026-10-25)

The last of the list: a sweep for glosses that mislead, as สินสอด (dowry), ใช่ (yes) and เกรงใจ
(lose face) had. The 500 Spoken Thai cards read through, and every Thai word with two glosses close
enough to be the same sense listed (word overlap of half or more).
- **Merged** (the same sense, worded differently by topic; every copy, stories too, now one card):
  ไม่เป็นไร ("no problem / it's fine", "never mind / it's OK", "never mind, it's fine" → "never mind
  / it's fine"; the separate "no thanks" sense stays), ไม่สบาย, ถอดรองเท้า, ไม่เอา,
  ค่าน้ำร้อนน้ำชา, หนังสือเดินทาง, ดอกบัว. 8 fewer distinct cards; progress on the merged wordings
  resets.
- **Notes** where the gloss hides the use: เป็น (never before an adjective), เดี๋ยว (elastic),
  ชอบ (also "tends to"), แฟน (also a husband or wife), ไม่ค่อย (often a polite "bad"), กิน (also
  medicine), คิดถึง (also "think of"), ข้าว (also a meal).
- **Notes made the same on every copy** outside Thai Script, for cards copied into today's topics:
  ใจเย็น, รถเข็น, ไปไหนมา, กินข้าวหรือยัง, เกรงใจ, ไว้หน้า, ผู้ใหญ่, and กิน (Register Ladders had
  taken the Thai Script rhyme copy's note). 14 "different notes per topic" review items went.
- **Checked:** the audit (0 errors, nothing new), stories.py check and sync (799 story copies
  updated), spelling.mjs --write, gen_audio (8 new recordings, 0 failed), word_timings (nothing new); in the app (scratch
  `gloss_probe.py`, 390 × 844): the merged ไม่เป็นไร in Greetings and Thai Values, and the new notes on ชอบ, เป็น, เดี๋ยว, ถอดรองเท้า; no
  page scroll, no script errors.

## Hierarchy words, savings circles, two euphemisms (2026-10-25)

The sixth of the six gaps, smaller ones, each into a topic with room:
- **Thai Values: Gratitude, Hierarchy & Nation** (16): ผู้น้อย (the other half of ผู้ใหญ่),
  ลูกพี่ (the boss, the big man) with ลูกน้อง (a copy), and เด็กฝาก (a job given as a favour, close
  to เด็กเส้น), after เส้น.
- **Banking: Exchange, Loans & Tax** (23): เล่นแชร์ (rotating savings circles), and แชร์ลูกโซ่, a
  copy of the card in Too Good to Be True; a new card was first written for it, and the audit's
  "one gloss broader than the other" showed the existing one.
- **Bathroom: Toilets & Fittings** (20): ไปทำธุระ, the errand that covers the loo, with its words.
- **Periods, Contraception & Sexual Health** (17): วันนั้นของเดือน.
- **Stories** (3, Medium): The Owner's Nephew (เด็กฝาก, ลูกพี่, ผู้น้อย), Auntie's Savings Circle
  (เล่นแชร์ and a pyramid scheme), The Swimming Lesson (วันนั้นของเดือน, ไปทำธุระ). Every new card is
  in one; each topic still matches 5 or more.
- **Checked:** the audit (0 errors, nothing new), stories.py check, spelling.mjs --write, gen_audio
  (35 new recordings, 0 failed), word_timings (18 lines, 0 failed, 0 clips replaced).

## Smiles (2026-10-25)

The fifth of the six gaps: none of the kinds of smile had a card. A topic in People & Relationships
→ Character & Feelings, after Emotions: Moods & Body Feelings (`people-smiles`, 16), with an
`about` of three paragraphs: why Thais smile, the smiles by kind (happy, awkward, unkind, brave),
and reading them.
- ยิ้ม and ยิ้มแย้ม (copies), สยามเมืองยิ้ม, ยิ้มหวาน, ยิ้มแป้น, ยิ้มกริ่ม, ยิ้มมุมปาก, ยิ้มเยาะ,
  ยิ้มแห้ง, ยิ้มเจื่อน, ยิ้มแหย, ยิ้มสู้, ยิ้มรับ, ยิ้มทั้งน้ำตา, ยิ้มไม่ออก, หน้าบึ้ง.
- **Stories** (5, Medium): The Wrong Name, Smiling Through (a vendor after a flood), The Promotion,
  The Land of Smiles, School Photo Day. The topic matches 5 stories; every card is in one.
- **Checked:** the audit (0 errors, nothing new), stories.py check, spelling.mjs --write, gen_audio
  (73 new recordings, 0 failed), word_timings (29 lines, 0 failed, 0 clips replaced); in the app (scratch `topic_probe.py`, 390 × 844, and 390 × 664 at
  text size 2): the topic's rows, about and stories, The Wrong Name with every word a card, no page
  scroll, no script errors.

## Register Ladders: Eat, Sleep, Ill, Die (2026-10-25)

The fourth of the six gaps: the words were mostly there, scattered across Verbs, Health, Royal
Language, the death topic and Monks, with nothing lining them up. A topic in Culture & Values →
Language & Literature, after Royal Language: Ceremony & Address (`cul-register-ladders`, 21), with
an `about` of four paragraphs: the verb changes with the person and the place; eat, sleep and ill
from rude to royal; die, with the most rungs; the word follows the person, not the listener.
- Copies of the existing cards (แดก, กิน, ทาน, รับประทาน, ฉัน, เสวย; นอน, จำวัด, บรรทม;
  ไม่สบาย, ป่วย, อาพาธ; ซี้แหงแก๋, ตาย, เสีย, เสียชีวิต, ถึงแก่กรรม, มรณภาพ, สวรรคต), and two new:
  ประชวร (ill, royal) and ไปสบายแล้ว (has gone to rest).
- นอน was first copied from a Tone Pairs topic, partners and all; the audit caught it ("bad
  partners"), and the plain card from Everyday Verbs replaced it.
- **Stories** (2, Medium): Mum's Word Lesson (a farang dad learns six ways to eat, and which never
  to say to Grandma) and Three Ways to Say It (one death, told by a friend, a newspaper and a
  ten-year-old). The common rungs already match many stories: 37 in all.
- **Checked:** the audit (0 errors, nothing new), stories.py check, spelling.mjs --write, gen_audio
  (20 new recordings, 0 failed), word_timings (13 lines, 0 failed, 0 clips replaced); in the app (scratch `topic_probe.py`, 390 × 844, and 390 × 664 at
  text size 2): the topic's rows, about and stories, Mum's Word Lesson with every word a card, no
  page scroll, no script errors.

## Monks: Talking To and About (2026-10-25)

The third of the six gaps: royal language had two topics, but the monk register, met far more
often, had almost nothing. A topic in Culture & Values → Beliefs & Traditions, after Religion: Merit,
Karma & Faiths (`religion-monks`, 24), with an `about` of three paragraphs (address by rank, a
monk's own words and what you do for a monk, the changed verbs):
- Address: หลวงพ่อ, หลวงพี่, หลวงตา, พระอาจารย์, เจ้าอาวาส, เณร (a copy). A monk's words: อาตมา,
  โยม, เจริญพร. Dealing with monks: นิมนต์, ถวาย and กราบ (copies), ประเคน, บิณฑบาต (a copy),
  ตักบาตร, สังฆทาน, จีวร, ให้พร, กรวดน้ำ. The verbs: ฉัน (a new sense of ฉัน), เพล, จำวัด, อาพาธ,
  มรณภาพ.
- **เสีย "to pass away"** in Life Events: Death, Funerals & Ordination (16): the everyday gentle
  word had no card (เสีย had only "broken / spoiled / to lose"). Its English first had เสียชีวิต in
  it; the audit wants Thai in the note, so it moved there.
- **Stories** (5, Medium): Alms Before School, Inviting the Monks (a housewarming), Luang Ta in
  Hospital, The Bottle of Water (a farang friend, and the cloth), The Old Abbot. ฉัน "I" and ฉัน
  "eat (of a monk)" can't share a story (one card per word), so the two stories with monks eating
  have no ฉัน narrator. Morning Alms, the first title, was taken (rs-morning-alms), so the story
  was renamed before adding. The topic matches 6 stories; every card is in one.
- **Checked:** the audit (0 errors, nothing new), stories.py check and sync, spelling.mjs --write,
  gen_audio (87 new recordings, 0 failed), word_timings (33 lines, 0 failed, 0 clips replaced); in the app (scratch `topic_probe.py`, 390 × 844, and 390 ×
  664 at text size 2): the topic's rows, about and stories, Inviting the Monks with every word a
  card, no page scroll, no script errors.

## The polite names: peoples, gender, disability (2026-10-25)

The second of the six gaps: the slur cards' notes pointed to neutral words that had no card
(คนจีน, คนเวียดนาม, คนกัมพูชา, คนพม่า, คนตาบอด…), and the respectful words for gender and
disability were missing beside the slang. Two topics in Culture & Values → Values & Etiquette,
after Etiquette & Taboos, each with a short `about`:
- **Peoples: The Polite Names** (`values-peoples`, 18): the six peoples cards added to Countries
  earlier the same day (คนผิวสี, ยิว, ม้ง, อาข่า, ไทใหญ่, กลุ่มชาติพันธุ์) moved here, and Countries
  back to its own 19 and its old description; new: คนผิวดำ, มอญ, มันนิ, ลูกจีน,
  คนไทยเชื้อสายจีน, เสื่อผืนหมอนใบ (the mat and pillow the first Chinese came with), ไทยมุสลิม,
  คนอีสาน, คนเหนือ, คนใต้, คนกรุงเทพ, คนต่างจังหวัด.
- **Gender & Disability: The Polite Words** (`values-polite-gender-disability`, 19): เกย์ and
  สมรสเท่าเทียม (copies), คนข้ามเพศ, ผู้หญิงข้ามเพศ, ผู้ชายข้ามเพศ, สาวประเภทสอง (dated),
  หญิงรักหญิง, ชายรักชาย, ความหลากหลายทางเพศ (หลาก is low: làak); คนพิการ, ตาบอด, รถเข็น
  (copies), ผู้พิการ, คนตาบอด, หูหนวก, คนหูหนวก, ภาษามือ, ไม้เท้า, ทางลาด.
- **Countries: Asia & ASEAN** (21): คนจีน, จีนแผ่นดินใหญ่, คนลาว, คนพม่า, เมียนมา (the official
  name), คนเมียนมา, คนกัมพูชา, คนเวียดนาม; the คน + country ones list their words.
- **Stories** (9, Medium): Where Everyone's From (the regions), The Family Project (ลูกจีน,
  เสื่อผืนหมอนใบ), Lunch with a New Friend (ไทยมุสลิม), The Factory Floor (not everyone from
  เมียนมา is พม่า), The People of the Forest (มันนิ, not ซาไก), Talking with My Hands (ภาษามือ), The
  First Day (marriage equality), Grandma's New Words (คนข้ามเพศ), The Ramp. Peoples matches 6
  stories, Gender & Disability 6, Asia & ASEAN 8; every new card is in one.
- **Checked:** the audit (0 errors, nothing new), stories.py check and sync, spelling.mjs --write,
  gen_audio (141 new recordings, 0 failed), word_timings (59 lines, 0 failed, 0 clips replaced); in the app (scratch `topic_probe.py`, 390 × 844, and 390 ×
  664 at text size 2): both topics' rows, abouts and stories, Countries' 19, a story with every word
  a card, no page scroll, no script errors.

## Saying No Without Saying No (2026-10-25)

The user asked what else the app was missing after the slur, values and pronoun work; of the six
gaps found they said "go ahead with them all. Particularly interested in" this one, then "add
stories with them too. commit and push as you go". A Conversation topic after Plans & Invitations
(`conv-saying-no`, 19), with an `about` of five paragraphs: why a flat ไม่ is rare, putting it off,
reasons nobody checks, offers that go round twice, and hearing a yes.
- Putting it off: ไว้คราวหน้า, ไว้ก่อน, เดี๋ยวดูก่อน, ขอคิดดูก่อน (a copy), เดี๋ยวค่อยว่ากัน.
  Reasons: ไม่สะดวก (a copy), ไม่ค่อยว่าง, ติดธุระ. Vague: คงไม่ได้, ยังไม่แน่. Offers: เกรงใจจัง,
  ไม่เป็นไร as a new sense "no thanks (declining an offer)", ไม่ต้องหรอก, อิ่มแล้ว. Yeses with a
  shrug: ก็ได้, แล้วแต่ (copies), ได้มั้ง. The hard ones: ไม่เอา (a copy), ไม่ได้จริง ๆ. Every new
  phrase whose parts have cards lists its words (ไว้คราวหน้า doesn't: คราวหน้า has no card).
- Notes, on every copy: ไม่เอา (blunt but for family and friends); ก็ได้ (the shrug) now the same in
  both topics.
- **Stories** (5, Medium): Next Time (a farang friend's invitations), The Second Helping (the offer
  that goes round twice), The Insurance Calls (three soft noes and a hard one), The Sunday Shift (no
  to a boss), Grandma's Maybe (ได้มั้ง that means no). The topic matches 6 stories; every card is in
  one.
- **Checked:** the audit (0 errors, nothing new), stories.py check, spelling.mjs --write, gen_audio
  (69 new recordings, 0 failed), word_timings (0 clips replaced); in the app (scratch `topic_probe.py`, 390 × 844, and 390 × 664 at text
  size 2): the topic's rows, about and stories, The Second Helping with every word a card, no page
  scroll, no script errors.

## Pronouns in Practice and Nicknames (2026-10-25)

The user asked how true Stuart Jay Raj's "ใช่ doesn't mean yes" and "คุณ doesn't mean you" are,
then whether pronoun nuance deserved its own section, then "a bunch of nicknames is good, please
proceed". The pronoun words were all there, across five topics; what was missing was how Thais
choose, or skip, them. Two topics in Basics → First Words, after Pronouns: You, He, She & They:
- **Pronouns in Practice** (`pronouns-in-practice`, 16): phrase cards, each one habit, with their
  words: dropping the pronoun (ไปไหนมา, กินข้าวหรือยัง, copies of the existing cards), family and
  role words as I and you (พี่ไปก่อนนะ, น้องชื่ออะไร, ป้าขายยังไงครับ, แม่บอกแล้วไง,
  ครูขอถามหน่อยนะ), your own nickname as I (แพรไม่รู้ค่ะ, โอ๊ตขอโทษครับ), เรา and หนู both ways
  (เราชื่ออะไรจ๊ะ, หนูทำเองค่ะ), คุณ polite and cold (คุณชื่ออะไร, a copy; คุณจะเอายังไง), and the
  pairs (เค้าคิดถึงตัวเอง, ฉันรักเธอ, กูบอกมึงแล้ว). An `about` of five paragraphs: dropping,
  family words, nicknames and ฉัน / หนู / เรา, คุณ's root and coldness, the pairs.
- **Nicknames** (`pronouns-nicknames`, 18): ชื่อเล่น and ชื่อจริง (copies), 15 nicknames, and
  เรียกชื่อเล่นก็ได้. An `about` of three paragraphs: what a ชื่อเล่น is, where they come from, and
  that they work as pronouns.
  - Chosen so the topic doesn't pick up stories it isn't about: the app counts a story for a topic
    when they share two words by their Thai, so nicknames that are everyday words (หมู, ไก่, ส้ม,
    เล็ก, ฝน) would bring in every cooking or weather story. Only นก, the classic, is one; the about
    names the rest. Mostly names with no other card (แพร, ปุ๋ย, แนน, มิ้นท์, ตั้ม, โอ๊ต, เจมส์…),
    and new senses for นก, พลอย and แป้ง.
- **Notes** on cards that had none or differed by topic, the same on every copy (14): คุณ (its
  root, distance), ผม, ดิฉัน, เรา (also you to a child), ครับ and ค่ะ (also the everyday yes), and
  ชื่อเล่น. Four "different notes per topic" review items went with them.
- **Stories** (6, Medium), each using two nicknames and two of the phrases: Call Me Prae, When She
  Said คุณ, The Elephant Drawing, James at the Market, Old Mates, Love Songs at Karaoke. Pronouns in
  Practice matches 7 stories, Nicknames 9 (with three older ones on names and forms); every new card
  is in a story. แป้ง's transliteration follows the existing card's long vowel (pɛ̂ɛng).
- **Checked:** the audit (0 errors, nothing new), stories.py check and sync (399 story copies took
  the new notes), spelling.mjs --write, gen_audio (118 new recordings, 0 failed), word_timings
  (41 lines, 0 failed, 0 clips replaced); in the app (scratch `pronouns_practice.py`, 390 × 844, and 390 × 664 at
  text size 2): both topics with their rows, abouts and stories, a phrase split into its words in
  Call Me Prae, แพร's word dialog, no page scroll, no script errors.

## Thai Values split; กาลเทศะ, face, เกรงใจ, กระบอกเสียง, ใช่, สินสอด (2026-10-25)

The user asked whether five things were covered in depth: กาลเทศะ, กระบอกเสียง, เกรงใจ (which they
had as "lose face": that's เสียหน้า), สินสอด (as "dowry?") and ใช่. Four were there; กระบอกเสียง
wasn't, and Thai Values (25) had no room for more, so it's split, the first half keeping its id:
- **Thai Values: Face & Consideration** (`values-concepts`, 18): face, เกรงใจ, กาลเทศะ and the
  easy-going words, with five new cards: ขี้เกรงใจ, หน้าแตก, ขายหน้า, ไม่รู้จักกาลเทศะ and
  ผิดกาลเทศะ (the last two list their words). กาลเทศะ's note now gives its parts, กาล + เทศะ.
- **Thai Values: Gratitude, Hierarchy & Nation** (`values-concepts-gratitude`, after it, 12):
  บุญคุณ, กตัญญู, elders and respect, เส้น and patronage, the nation words.
- **กระบอกเสียง** "mouthpiece (lit. sound tube)" in Government: Parliament & Parties (19), after
  รัฐบาล; its note points to โฆษก for the official spokesperson.
- **ใช่** in Everyday Responses (21), before ไม่ใช่; it had a card only as a Thai Script spelling
  example. Its note, on both copies, says how yes works: ใช่ answers "is it…?"; to "do you want…?"
  or "can you…?" Thai repeats the verb (เอา, ได้) or says ครับ / ค่ะ.
- **สินสอด** is now "bride price", not "bride price (dowry)": the note says the groom's side pays the
  bride's parents, the other way round from a dowry. Word lists naming the old English (3, in
  สินสอดทองหมั้น) follow it.
- **Stories** (6, Medium): The Funeral Selfie (ไม่รู้จักกาลเทศะ, ผิดกาลเทศะ, ขายหน้า), The Karaoke
  Confession (หน้าแตก, ไว้หน้า), The Shy Girlfriend (ใช่, ขี้เกรงใจ, ไม่ต้องเกรงใจ), The Mouthpiece
  (กระบอกเสียง, โฆษก), and for the second half, at 3 stories after the split, The Sponsor (บุญคุณ,
  อุปถัมภ์, กตัญญู) and Who You Know (เส้น, ระบบอุปถัมภ์). เส้น pinned to "connections", not noodle.
  An id rs-connections already existed (Connections); the second story was renamed before it could
  replace it.
- Face & Consideration matches 11 stories, Gratitude 5; every new card is in a story.
- **Checked:** the audit (0 errors, nothing new), stories.py check and sync (0 problems; 37 story
  copies of ใช่ took the new note), spelling.mjs --write, gen_audio (60 new recordings, 0 failed; the
  old English recording of สินสอด removed), word_timings (39 lines, 0 failed); in the app (scratch
  `values_split.py`, 390 × 844, and 390 × 664 at text size 2): both halves picked with their cards
  and stories, the new rows' notes, ใช่ in Everyday Responses, สินสอด's English, no page scroll, no
  script errors.

## นม as milk (2026-10-25)

The gap noted below, fixed at the user's word: นม's only card was the slang "tits (lit. milk)", so
seven stories showed that where they meant milk (The Shopping List, The Birth, Animal Families,
Grams & Centimetres, Seed to Tree, Shopping Maths, The Sheep Farm), and the word lists of ให้นมลูก
and สัตว์เลี้ยงลูกด้วยนม pointed at it.
- A card นม "milk" in **Drinks** (21), before นมสด, its note "Also breast; in slang, tits."
- The seven stories now pin "milk"; The Locker Room keeps the slang, which it means.
- The phrase cards' word lists, in topics and story copies (7), now name นม::milk.
- **Checked:** stories.py check and sync (0 problems), the audit (0 errors, nothing new; no word
  list names the slang card), spelling.mjs --write, gen_audio (1 new recording, 0 failed);
  `stories.py show` gives นม = milk in the seven stories and the slang in The Locker Room (not
  checked in a browser: data only, the reader reads each story's own card).

## Stories for the slur topics (2026-10-25)

The user asked for stories for the new slur topics. 23 Medium stories, each a small scene in which
a slur is used the way Thais use it and someone answers it (as The Drunk at the Bar and The New
Kid). Every card in the four slur topics is now in a story, and each topic has at least 5 (Sex &
Gender 5, Peoples & Foreigners 9, Jibes 5, Disability, Age, Class & Politics 5).
- **The stories:**
  - Uncle and the Border News; The Farang Who Understood; The Whitening Cream; The Crowd at the
    Crossroads; Grandpa's School Days; The Doctor Boyfriend; The Blind Masseur; The Goalkeeper;
    The Old Man on the Bus; The Cousin from Bangkok; The Family Group Chat; The Bánh Mì Stall;
    The Makeup Live.
  - Coffee from the Hills; The Old War Film; My Sister in England; The Gossip Next Door; The
    Building Site; The New Intern; No Signal; At the Stadium; The Comedy Show.
  - Names on Our Soi: the friendly ones (อาแปะ อาซิ้ม ตี๋ หมวย บัง ก๊ะ), so Family Terms' new cards
    have a story too.
- **New cards the stories needed:**
  - Countries: Nationality, Languages & the West (now 25): the polite names the slur notes point
    to, คนผิวสี, ยิว, ม้ง, อาข่า, ไทใหญ่, กลุ่มชาติพันธุ์.
  - ตาบอด in Disability, Age, Class & Politics (16).
  - ล้อ "to tease, make fun of" in Personality: Quirks (24); ล้อ had only "wheel", which The New Kid
    and rs-boxing-camp-slur were showing for "tease". Both now pin the new card.
  - ขี้งกแบบยิว now lists its words (ขี้งก, แบบ, ยิว).
- **A duplicate fixed:** the Jibes topic's ผิวคล้ำ and ผิวสองสี (added the same day) repeated Looks'
  cards with new English; they're now the same cards ("dark skin", "light-brown skin"), with
  notes, in both topics.
- Senses were pinned where the common one was wrong: ที่ as "that / which" where it's relative;
  ตา, ยาย, ป้า, ลุง as family or as any older person; บัง, not "to block". Words with no card were
  written round (provinces, stickers, เบียด, ตะคอก).
- A gap seen on the way, not fixed: นม's only card is the slang "tits (lit. milk)"; milk itself is
  only in compounds (นมสด).
- **Checked:** stories.py check (0 problems) and coverage (97.92% of cards in a story), the audit
  (0 errors, nothing new), spelling.mjs --write, gen_audio (180 new recordings, 0 failed; the two
  English recordings of the merged duplicates removed), word_timings (144 lines, 0 failed, 0 clips
  replaced); in the app (scratch `slurstories.py`, 390 × 844, and 390 × 664 at text size 2): each
  slur topic's Read lists its stories, The Doctor Boyfriend opens with every word a card, the
  saying's word dialog shows its tones, no page scroll, no script errors.

## Slurs: Jibes, Sayings & Skin Colour (2026-10-25)

The user asked for the racial slurs still missing, then "need more like it, can split into more
cards if need be". Each was checked against Thai sources first (Silpa magazine on แขก แม้ว แกว เจ๊ก
and on the snake saying and ฝรั่งมังค่า; a Pantip list of the ไอ้ + nationality insults; Thai PBS on
ชาวเขา). Three I'd suggested, เจ๊กตื่นไฟ, ดำตับเป็ด and ดำเหมือนตอตะโก, turned up nowhere and were
dropped, as were ฝรั่งหัวดำ, ยุ่นปี่ and คลั่งฝรั่ง.
- **Slurs: Peoples & Foreigners**, now full at 25: แกว (Vietnamese, Isan; insulting from the start),
  จีนแดง (Cold War), ชาวเขา (dated; กลุ่มชาติพันธุ์ preferred).
- A new topic after it, **Slurs: Jibes, Sayings & Skin Colour** (`swear-slurs-jibes`, 15): ไอ้เขมร,
  ไอ้พม่า, ไอ้ฝรั่ง (its description says ไอ้ before a neutral name is how most nationalities are
  insulted), หน้าลาว, ลูกเจ๊ก, ไอ้ตาตี่, ขี้งกแบบยิว, the saying เจองูเจอแขก ตีแขกก่อน, ฝรั่งมังค่า,
  ตาน้ำข้าว, ไทยมุง, and skin colour: ดำปี๋, with ผิวคล้ำ, ผิวสองสี and ขาวอมชมพู as the neutral and
  ideal words.
- ตาตี่ in Looks keeps its card and now notes the mocking use (its story copies synced).
- The saying's transliteration has no comma (the audit allows none); a space marks the break.
- The new topic matches no stories; left so, as for the two below.
- **Checked:** the audit (0 errors; the only new review item was ตาตี่'s story copies, gone after
  sync), stories.py check and sync, spelling.mjs --write, gen_audio (45 new recordings, 0 failed,
  none dropped); in the app (scratch `slurs4.py`, 390 × 844, and 390 × 664 at text size 2): the new
  topic with its 15 cards, the saying's row wrapping at its space, Peoples with 25, no page scroll,
  no script errors.

## Slurs: Disability, Age, Class & Politics, and more names for peoples (2026-10-25)

The user asked what similar slurs the app was missing, then "add and push". None of these was a card:
- **Slurs: Peoples & Foreigners** (22): แม้ว (Hmong; ม้ง), อีก้อ (Akha; อาข่า), ซาไก (Maniq, and
  "primitive"; มันนิ), ไอ้มืด (darkie; คนผิวสี), เมียฝรั่ง (often a sneer).
- **Forms of Address: Family Terms** (19): บัง and ก๊ะ, the Muslim older brother and sister (from
  Malay), after the Chinese-Thai names.
- A new topic after it, **Slurs: Disability, Age, Class & Politics** (`swear-slurs-disability-class`,
  15): disability (ไอ้ง่อย, ไอ้บอด, ไอ้ใบ้, ไอ้เป๋, ไอ้แคระ, and the word to use, คนพิการ), age
  (เฒ่าหัวงู, ไอ้แก่, อีแก่), class and the countryside (บ้านนอก, ตาสีตาสา, ขี้ข้า), politics (ควายแดง,
  สามกีบ, ชังชาติ; สลิ่ม stays in Insults). The name is long, but 44-character names already fit.
  สามกีบ's card gives the meaning, not an origin story (accounts differ).
- เสี่ยว's note (Isan: People & Feelings) now says many Isan people find the Bangkok "tacky" insulting.
- The new topic matches no stories (Peoples still 4); left so, as for the split below.
- **Checked:** the audit (0 errors, nothing new, the tones as spelt), stories.py check and sync,
  spelling.mjs --write, gen_audio (58 new recordings, 0 failed, none dropped); in the app (scratch
  `slurs3.py`, `slurs3b.py`, 390 × 844 and 390 × 664 at text size 2): the new topic picked with its 15
  cards, its name cut short with "…" on the topic button as other long names are and whole in the
  heading, no page scroll; Peoples with 22, Family Terms with 19; no script errors.

## Slurs split, and names for peoples and foreigners (2026-10-25)

The user asked what แขก, แขกดำ and แขกขาว mean, then what other such names the app was missing.
Slurs (24 of 25 cards) had no room, so it's split along its two halves, the first keeping its id:
**Slurs: Sex & Gender** (`swear-slurs`, 14 cards: women, LGBTQ+ people) and **Slurs: Peoples &
Foreigners** (`swear-slurs-peoples`, after it, 17): its 10 ethnic cards and 7 new, each with the
neutral word in its note where there is one: แขกขาว, ญวน (dated), ไอ้กัน (Yank), เงี้ยว (Shan;
ไทใหญ่), กะเหรี่ยง used as "hillbilly", นิโกร (คนผิวสี), จีนเทา (the 2020s "grey Chinese"). The
friendly names went where they're used: ตี๋, หมวย, อาแปะ and อาซิ้ม (all from Teochew) after เฮีย
and เจ๊ in **Forms of Address: Family Terms** (17); ลูกครึ่ง (half-Thai) in **People** (21).
- Card keys unchanged for the moved cards, so their progress stays; a saved current topic of the old
  id opens Sex & Gender.
- Each half now matches 4 stories (`stories.py coverage`), one under the usual 5; left so, as
  several topics are, rather than new stories built on slurs unasked.
- **Checked:** the audit (0 errors, the tones as spelt; nothing new worth a look), stories.py check
  and sync, spelling.mjs --write, gen_audio (38 new recordings, 0 failed, none dropped); in the app
  (scratch `slursplit.py`, `slursplit2.py`, 390 × 844): both Slurs topics and Family Terms picked
  with their cards, the old id opening the first half; People checked in the data (the probe's
  picker search couldn't single it out); no script errors.

## Where Words Begin and End, a topic (2026-10-25)

The user asked how to read Thai without spaces (which consonants pair up, when ห is silent, a
hidden o or a hidden a, where a word ends), then whether the app had all of it: it had the letter
rules (Leading ห & อ; Clusters & Odd Spellings) but not the reading ones. Now **Thai Script → Tones
& Reading → Where Words Begin and End** (`script-word-breaks`), after Clusters & Odd Spellings, 20
cards, each a spelling example with the point as its English (as the other Thai Script topics), and
an `about` of four paragraphs: syllable starts, word ends, then speech.
- **Syllables:** a hidden o or a (คน, สมุด; ถนน worked from the end), a cluster as one letter (กลม),
  ตล not a cluster (ตลาด), the front-vowel trap (เสมอ) against a cluster's (เพลง), a front vowel
  starting a syllable (รถไฟ), tone marks (พี่น้อง).
- **Words:** ◌์ (สัปดาห์), ๆ (เด็ก ๆ), a space between sentences (ไปไหนมา กินข้าวหรือยัง), one-syllable
  words (แม่ไปตลาด), an unwritten-a syllable leaning on the next (ขนมปัง), Pali and Sanskrit
  spellings (ประวัติศาสตร์), grammar words as signposts (พรุ่งนี้จะไปทะเล, ไปไหนครับ). The three
  sentences list their `words`. ตากลม is in the `about`; its card stays in Homophones & Homographs.
- **Speech:** a cluster's r dropped (ครับ), r said l (รถ), English loans' clusters (ฟรี).
- Every word's transliteration is the one the app's other cards use. Notes give letter pairs in
  Latin (t + l, f + r), not Thai, so the voice isn't asked to read a fragment.
- **Cleanup:** ปลา's note listed 14 true clusters, missing ผล (ผลัก phlàk); it lists the 15 now, and
  ผลไม้'s says its ผล isn't that cluster.
- **Checked:** the audit (0 errors, nothing new worth a look), stories.py check and sync (nothing to
  change; Thai Script topics need no stories), spelling.mjs --write, gen_audio (23 new recordings, 0
  failed, none dropped); the topic found in the picker, its List with the four paragraphs and 20
  rows, Recognition, and ปลา's and ผลไม้'s new notes (scratch `wordbreaks.py`) at 390 × 844 and
  1280 × 800; no script errors.

## Five vowels described better (2026-10-24)

The user's report: some vowels' English was hard to pick in Cards ("short, as in 'about'", "short,
as in 'cat'", "long, 'cat' drawn out"). Worked out with them, each short vowel now pairs with its
long one, in words a British ear hears right:
- **แอะ:** "ɛ — short, 'eh', as in 'bed'" (was 'cat': the user's call, "it is more like 'eh'", and
  'cat' sat a letter from อะ's 'cut' in the choices). **แอ:** "ɛɛ — long, as in 'air'" (no r; Thai's
  แอร์, air-con, has the vowel).
- **เอะ:** "e — short, a clipped 'ay'" (was 'pet', which is แอะ's "eh" now), beside เอ's "like 'play'
  without the glide".
- **เออะ, เออ:** "short; / long; 'eau' with spread lips" (were 'about', two vowels, and "like 'fur'
  without the r"), worded as อึ and อือ are, short or long the only difference (the user's call:
  French 'eau' alone is โอ's pure o; เออ is it unrounded).
14 cards in 7 topics (Short & Long Vowels, and Read's vowel topics). Card keys are `thai::english`,
so their progress starts again. The English recorded again (the voice reads the IPA and 'eau' as
written).
**Two more, 2026-10-25** (the user's report: neither sounded like its word): อะ "a — short, as in
'bat'" (was 'cut', the American textbooks' cue; a British 'bat' is Thai's short a, the user's
pick) and อิ "i — short, a clipped 'ee'" (was 'bit', a looser vowel; the user's 'we' is อี's long
ee, so "clipped", as เอะ's and โอะ's are). 8 cards in 4 topics. อุ's 'put' has bit's problem (a
looser vowel than Thai's short oo) but stays, the user's call.

## The new-version bar, one line and prominent (2026-10-19)

The user's screenshot: "A new version is ready." wrapped to three lines beside a 32 px Reload, in a
pill in the middle of the screen: cramped, not prominent. It was centred with `left: 50%` and a
transform, which leaves a fixed box half the screen to wrap in.
- **Centred by its two edges** (`left` / `right` 16, `width: fit-content`, `margin: 0 auto`); on a
  phone the page's width, in the 12 px gutters, 12 over the tab bar, the words left and Reload right.
- **More prominent:** the words 16 px bold, a 2 px accent border, the card radius (14) rather than a
  pill, and Reload 44 tall (the app's least for a tap) in 16 px bold.
- **A toast shows above it**, 12 clear: on a phone the old 104 px put it over the bar, so it's the
  tab bar + 88 there (the bar's 12 + 64 + 12).
- **Checked:** `check_layout.py` shows the bar on a phone and measures it (one line, the button 44,
  12 in each side, 12 over the tab bar).

## A field's keyboard hides the tab bar (2026-10-19)

The user's screenshot: in the Dictionary, scrolling the results with the search's keyboard still
up, the tab bar showed halfway up the screen, over the words. iOS doesn't shrink the page for the
keyboard, only the part of it that shows, so a `position: fixed` bar stays at the foot of the full
height and comes into view part way up as the page scrolls.
- **While a field has the keyboard** (a text, search or number box, or a textarea, on a touch
  screen: `syncKeyboardUp`, on `focusin` / `focusout`), `html.kb` hides the bar, as an app's goes
  under its keyboard, and sets `--tabbar-h` to 0, so the page's room for it, the toasts and the
  sheets that end above it (Settings, the word dialog) reach the foot. Focus stands for the keyboard
  because on a touch screen no field is focused but by a tap (`TOUCH_SCREEN`).
- **What's sized to the bar keeps its size** while it's hidden (`sizeCards`, `sizeWritePad`), and the
  cards fit again when it's back. Type's own keyboard layout (`html.type-kb`, below) is set too and
  sizes the card to the keyboard as before.
- **Checked:** `check_layout.py` taps the Dictionary's search with a touch screen emulated (the bar
  hidden), then lets it go (the bar back). Not yet on the iPhone.

## A field's keyboard: a drag closes it (2026-10-21)

The user's report, after New list's dialog was held still: Settings' search and the Dictionary's
still let the page be dragged about with the keyboard up. Every text field was looked at:
- **Held still** (as before): Type's box (10-19) and a dialog's, New list and Rename (10-21). The
  dialog's hold had put the page behind it back at its top (`scrollTo(0, 0)`), so a list's page
  scrolled down came back at its top when the dialog closed (the probe); it's now held where it was
  (`heldY`, Type's still 0).
- **A drag closes the keyboard** (the rest): the Dictionary's search, Settings' search and its
  number boxes, the picker's search, Read's and a list's. While one has the keyboard
  (`syncKeyboardUp` adds the listeners, and takes them away with the focus), a drag moves nothing,
  and once it's past 8 px (more than a tap's wobble) it takes the focus away, so the keyboard goes,
  as an app's search does (`dragClosesKeyboard`). The rest of that drag moves nothing either
  (`holdTillLifted` till the finger's lifted: without it the page scrolled the rest of the way);
  the next one scrolls. A drag on the field itself is left alone (it moves the caret), and a tap on
  a result still works.
- **Checked** headless with touch emulation and real touches (scratch `kbdrag_probe.py`,
  `dictscroll.py`, 390 × 664): on each of those fields a drag closed the keyboard with the page or
  sheet where it was, and the next drag scrolled (the Dictionary's results 250 px, Settings' 344);
  a tap on a Dictionary result opened it; New list over a list's page scrolled to 300 left it at
  300; Type's box kept the focus with the page at its top. Not yet on the iPhone, where iOS still
  moves a sheet itself to show a field low in it (a Settings number box), as before.

## Cards: Type, the answer typed in Thai (2026-10-19), `typing.js`

The user's idea: a fourth mode beside Browse, Recognition and Recall, on Topics' and the Alphabet's
Cards, "like Recognition, but it has a text input bar instead of button select", working in all
three directions with the answer in Thai in each (the user's call). (A section of its own for
learning the keys came first, the same day; the user didn't like it, and it's kept on the branch
`2026-10-19-typing`, with the keyboard probe page that found what's below.)
- **What each direction asks:** English → Thai, the Thai from memory; Listen, what you hear;
  Thai → English, the Thai shown copied, which is practice at finding the keys.
- **Progress** (the user's call, after the difference was explained: what Recall schedules, what
  Recognition puts first, Known): English → Thai is graded as a recall, right Easy, wrong Very
  Hard; Listen as Recognition grades it (`mode: 'mc'`, a right answer Hard), as spelling what you hear
  isn't knowing what it means; Thai → English saves nothing, as copying a word says nothing of its
  meaning.
- **A card** goes as Recognition's do (the same stream, `requeueRecognition`, the pauses in
  Settings), with the box (`#type-box`) and one button in the answers' place:
  - right **as soon as the box matches**, with no return needed (`onTypeInput`). Also right: a word
    in scope with the same sound (Listen: ค่า, ข้า and ฆ่า; 57 cards have one in their own topic)
    or the same English (English → Thai, which only Everything can have), and an Alphabet vowel
    without the อ that holds its place (ะ for อะ). Each says so in a note.
  - the button is **Show** with the box empty (a miss, the answer shown), **Check** once something's
    typed, **Next** once answered (on without the pause). The return key is the button.
  - **once answered**, what was typed is drawn over the box (`showTyped`): ✓ and it, or ✗ and it
    with the rest in red from the letter where it went wrong (with its marks: `clusters`), and a
    note under it. The card turns over to the answer, as Recognition's does. A right answer with a
    note waits the wrong answer's pause, so the note can be read.
  - **Latin letters** (the phone's keyboard not on Thai) are said at once, on the card's front
    between its bottom corners: "That's not Thai: switch keyboards with 🌐".
- **The checker** (`typing.js`, no page code) compares after tidying both sides (`tidy`):
  - only Thai and digits count, Thai digits as 0–9: not spaces (ช้า ๆ or ช้าๆ), zero-width spaces,
    a pattern's … (ขอ … หน่อย), full stops (พ.ศ.), or the Latin in ฝุ่น PM2.5 (13 cards have Latin
    or digits, 304 spaces, 310 ๆ);
  - ํ + า as ำ: they look the same but aren't. The user's first น้ำ on the iPhone was ํ (shift)
    then า, as ำ's own key (row 2, third) is easy to take for า;
  - a tone mark typed before a vowel above or below (◌้ั for ◌ั้), or after ำ (นำ้ for น้ำ).

  `tidiedNote` says which ("ำ is one key: row 2, between ไ and พ"). `firstWrong` finds the first
  letter that differs, and its note says where the key wanted is, by its neighbours (`keyHint`:
  "ศ: ⇧, then row 3, between ษ and ซ"), or that ำ is one key.
- **The layout is Kedmanee** (`KEDMANEE`, TIS 820-2538) on computers and, key for key, on the
  iPhone (the user's screenshots of its two layers). The iPhone has ฃ and ฅ at the end of its third
  row, and _ where a computer has -.
- **On a computer** a key is read by where it is (`onTypeKey`, `KeyboardEvent.code`), so an
  English layout types Thai with no Thai set up; a Thai layout, already typing Thai, is left alone,
  as are Ctrl, Alt and ⌘. Arriving on Cards in Type, or choosing it, focuses the box.
- **On the iPhone** its own Thai keyboard, read as text after each change: the probe showed the
  letters arrive as text, not keys. The box's attributes (`autocorrect`, `autocomplete`,
  `autocapitalize` off, `spellcheck` and `writingsuggestions` false, `lang="th"`) kept the
  suggestion bar away in the probe.
  - **The keyboard opens** when Type or a direction is tapped, as the box is focused in the tap's
    own handler (iOS opens it for no other focus); arriving from elsewhere it waits for a tap on the
    box.
  - **It stays up from card to card**: the box is never re-made or hidden, and a press on the card
    or the button doesn't take the focus (`mousedown` → `preventDefault`).
  - **With it up**, 390 × 357 was left of Safari's 664 (the probe). So while the box has it
    (`html.type-kb`), the page is the card and the box: the top row, the switches and the tab bar
    hidden, the page scrolled back to its top, the card down to 12 px over the box, the box 12 px
    over the keyboard (`sizeCards`, on `visualViewport` resizes). The card's corners are 52, not
    72, so a back with a note fits (137 of a 265 card). The sizing waits for the keyboard (the
    visible height under 80% of what it was at the focus), so the card doesn't first grow. The rest
    comes back when the keyboard goes (Done, over it).
  - **The page held at its top** (the user's screenshot, 2026-10-19): with the keyboard up iOS lets
    the page be dragged by as much as the keyboard covers, though it all fits over it, and scrolled
    it 80 px itself after an answer, the card's top under the clock and a gap over the keyboard.
    While it's up a drag is stopped (`touchmove` → `preventDefault`, not in the box or on a back
    long enough to scroll; the listener only then, so it doesn't slow scrolling elsewhere) and a
    scroll put back (`holdTop`, on the window's and `visualViewport`'s scrolls). `sizeCards` measures
    from the page's own top rather than adding `scrollY`, so it holds however iOS has scrolled.
- **Words elsewhere:** Home's Cards line names Type; Settings' "Recognition" list is "Recognition
  and Type" (Type uses its card order and pauses), and the schedule's help says how typed answers
  count.
- **The phone's band:** the box and the button in the answers' 56 px, 18 under the card, so the card
  is Browse's shape (check_layout.py has it). On a wider screen the box is 60 tall under the 16:9
  card, so the page still fits 1280 × 800.
- **Checked** in headless Chromium at 390 × 664 and 763 (a touch screen, the keyboard's room
  simulated) and 1280 × 800, at text sizes 1 and 2: each direction, right, a tidied match, wrong,
  Show, Next, Latin, a sound-alike, an Alphabet consonant and a vowel without its อ, Type →
  Recognition → Type mid-pause, leaving the page (the box lets go), d k on an English layout
  typing กา, the progress saved per direction. Not yet on the iPhone: whether iOS keeps the
  keyboard up through a press on the card or the button, scrolls as expected, and sends
  `visualViewport` resizes as Chromium does.

## The page switches on a wider screen (2026-10-18)

The user: on the web, Topics' List | Cards | Reading, the Alphabet's Letters | Cards | Write and the
Dictionary's Thai | English "look terrible and cause the app to jump around when navigating". They
asked for the switch in a row of its own, each page an icon with larger text beside it, and the
phone left as it was.
- **Why it jumped:** the switch was one item in a wrapping row with the page's other controls (Add
  all and Read all on List, the direction and order switches on Cards), so it landed somewhere else
  on each page: at 1280 wide, x 577, 522 and 479 on List, Cards and Reading, and 994, 455 and 986 on
  the Alphabet's three. And a page tall enough to scroll gained a scrollbar, moving everything
  centred 7 px (the topic button between x 107 and 114).
- **Now, above 600px (styles.css, after the Alphabet switch rules):** the bar (and the Dictionary's
  search row) has a 60px top padding, and the section's switch is placed in it, centred: x 483 on
  every Topics and Alphabet page at 1280, the Dictionary's centred on the same line. Each button is
  its 18px icon with a 16px name beside it, 36px tall, as the tabs above are (a 17px name there); the
  selected page isn't bolder, so the switch keeps its width. `scrollbar-gutter: stable` on `<html>`
  keeps the page from shifting when it scrolls.
- **Less space above it** (the same day: "too much dead space between the top menu divider and the
  new sub menu"): the page's top padding is 16px on every page but Home (it was 32), so the switch
  sits 16px under the top bar, as the bar's own padding.
- **Side effects:** the topic button is 42px tall on the web (it stretched to the old switch's 52);
  the Dictionary's search is its own 49px. The Alphabet's set menu still opens under the topic
  button (it's placed from the button's offsets).
- **The phone is unchanged:** every rule is inside `@media (min-width: 601px)`, and mobile.css (up to
  600px) keeps the switch beside the topic button; `check_layout.py` passes at the phone sizes.
- **Checked:** `check_layout.py` now runs `web_checks` at 1280 × 800 (see What lines up); measured at
  640 and 800 wide too.

## Defaults: Thai at 0.7×, text Larger (2026-10-18)

The user asked for 0.7× to be the default audio speed, and Larger the default text size.
- **Defaults:** `thaiSpeed: 0.7` (it was 1) and `textSize: 1` (it was 0). English still plays at 1×.
- **Saved settings move too:** settings are saved in full, so a browser that saved before holds
  the old defaults. `SETTINGS_MIGRATIONS` gains `thai-speed-0.7` (1 → 0.7) and `text-size-larger`
  (0 → 1), each once per browser, so a size or speed picked afterwards sticks.
- **`migrateSettings()` now runs first in `init()`,** before `applyTextSize()`. It ran after the data
  loaded, so the first load after the update would have kept the old size until the next one.
- **Labels:** Text size's step 0 was "Default"; it's now "Medium", and step 1 is "Larger (default)".
  Thai speed's 0.7× says "(default)".
- **`tools/check_layout.py`** now checks at text size 1 unless told otherwise. Its saved store marks
  `text-size-larger` as run, so `--text-size 0` still checks 0.

## Classifiers: patterns, packs, monks and films (2026-10-18)

The user asked whether the app had enough on classifiers. There were two topics (37 cards) with
rules of thumb, but nothing on how a classifier is used, and many everyday ones had only their noun
card. Of the three gaps offered, the user chose the first two (the third, each noun's classifier on
its card, is still open).
- **Group:** the five classifier topics are now the Grammar group **Classifiers**: People, Animals &
  Objects; Food, Vehicles, Places & Time; then the three new ones.
- **Classifiers: This One, How Many & Each** (`classifiers-patterns`, 21 cards): phrase cards with
  `words`, each note giving the pattern, as in Sentence Patterns. This, that and which
  (หนังสือเล่มนี้, รถคันนั้น, เสื้อตัวไหน); "a cat" against "one cat" (แมวตัวหนึ่ง, แมวหนึ่งตัว); นึง, เดียว,
  อีก; กี่, ทุก (the existing ทุกคน card), แต่ละ, หลาย, บาง, สองสาม, ทั้งสอง; the ordinal ที่; prices
  with ละ and คนละ; the classifier standing for the noun (เอาตัวสีแดง); nouns that count themselves
  (ห้องสองห้อง).
- **Classifiers: Shops, Packs & Bunches** (`classifiers-shops-packs`, 21): ชาม, ถุง, กล่อง, กระป๋อง,
  ห่อ, ซอง, แพ็ก (spelt like แพ็กเกจ; the note gives แพ็ค), ลัง, แผง, โหล, หลอด, หวี, หัว, กำ, เส้น,
  ด้าม, and the existing พวง, ช่อ, แผ่น, ก้อน and แท่ง cards.
- **Classifiers: Monks, Films & More** (`classifiers-monks-films-more`, 16): ท่าน, รูป, the existing
  องค์, นาย, เชือก, เรื่อง, ตอน, เพลง, ข้อ, บท, บาน, ชั้น, วง, เรือน, ข้าง, ขบวน.
- **A classifier card sits beside the noun's** (ถุง "bag" and "(classifier) bags (of)"), as ห้อง and
  แก้ว already did. The audit lists the pairs under "one gloss broader than the other".
- **Eight new Easy stories:** Saturday Market, How Many of You?, The Wedding Shirt, The Talking Cat,
  Morning Alms, The New Condo, Two Films or a Series? and A Quick Shop. A phrase card only matches
  a story that uses it whole, so the first five carry at least two of the patterns each. The other
  two topics have 9 and 37 stories, counted by Thai as `storiesFor` counts.
- **34 older stories now take the classifier card where they used one.** Some showed the wrong
  meaning: ประตูทุกบาน and เช็ดกระจกทุกบาน had บาน "to bloom", ข้อแรก had "joint", ขาข้างหนึ่ง had "side",
  and ทุกท่าน had the pronoun. Others: หนังเรื่องนี้, ถนนเส้นนี้, ชามละสี่สิบ, อีกกล่อง, สองถุง and
  รถไฟ…ขบวนหนึ่ง. Only stories where the word had no other use changed, since a story holds one card
  per word. Left alone: เรื่องนี้ "this matter", ตอนนี้ "now", ชั้น as "floor / storey", and เพลง, which
  counts itself with its noun card.
- **Checked:** audit 0 errors; `stories.py check` 0 problems; coverage has no new topic under 5
  stories (the four Poetry topics were already short).

## Mute (2026-10-17)

The user asked for a mute in Settings, the first Audio setting: for somewhere quiet, or with music
playing on the phone; no sound at all while it's on. **Settings → Audio → Mute** (`settings.muted`,
off by default), a switch, the help line "No sound at all: for somewhere quiet, or with music playing."
- **Where it's kept quiet:** every sound goes through `playSample()` (the recordings) or `ttsAndWait()`
  (the browser's voice). Muted, both resolve at once without touching the player or
  `speechSynthesis`, so nothing in the app can make a sound: speakers, auto-play, the spell buttons,
  Read all, Reading's Read, the Thai speed preview. The player is never started, so it shouldn't stop
  another app's music either.
- **What shows it:** `data-muted` on `<html>` (applyMute; index.html sets it before first paint, as
  it does the theme) swaps every speaker's two waves for a cross (`.mute-x`, the usual muted-speaker
  icon), so a speaker that's pressed and says nothing explains itself. Cards' Listen button shows it too.
- **Read all, Reading's Read and Read all, and the spell buttons** would only light their lines in
  silence, so muted they don't start and the toast says "Muted: Settings → Audio" (mutedNotice).
  Tap-to-hear surfaces with no speaker (letter tiles, a word's syllables) just keep quiet.
- **Turning it on** stops what's playing and any Read or Read all that's running.
- Tested headless (a spy on `play()` and `speechSynthesis.speak()`): muted, a list's speakers, Read
  all, the Alphabet card's appearing, speaker, spell and turn made no call; unmuted, the same made
  sound; a Read all running stopped when it was turned on; it held over a reload.

## Cards: one shape in Browse, Recognition and Recall (2026-10-16)

The user: on Topics → Cards the card should be the same shape in all three modes; Recognition's
buttons (and Recall's) seemed large, better made smaller than Browse's room made bigger. Measured
at 390 × 664: the card 366 wide in all three, but 311 tall in Browse (‹ › 56 tall, 18 above and
below), 287 in Recognition (the answers 92 tall, room for three lines) and 301 in Recall (the grades
72). Now the answers and the grades are in ‹ ›'s band: 56 px tall, 18 under the card (the card's
12 px gap and 6 of margin) and 18 over the tab bar (the stage's padding, now in every mode), so
sizeCards leaves the card Browse's size: 311 at 664, 491 at 844, in all three, Alphabet too.
- **Answers:** two lines of English at 17 px, or three at 12 (the line 1.2, not 1.3, for English;
  Thai keeps 1.3 for its marks). fitPills shrinks a longer one down to 12 px, the style guide's
  least for reading. Measured over every card's English and Thai: 7,094 of 8,508 English answers fit
  at full size, 8,487 at 12 px or more; Thai 8,285 of 8,291. The 27 longer still make the row taller
  and the card shorter for that question, 12 of them in Tone Chants (its card 284–311 there); the
  rest are one each: rule topics' notes and long glosses ("(classifier) machines, devices,
  instruments", "condo management office (juristic person)").
- **fitPills measured the row, not the button:** the row stretches its buttons to the tallest, so
  an answer beside a long one shrank to the floor (10 px) though it fitted at 14. Now the rows are
  `align-items: flex-start` while it measures. (Already so before; three lines' room hid it.)
- **Grades** the same: 56 px, `margin-top: 6px`, fitted by fitPills too (for the larger text sizes).
- **Recall arriving unsized** (the user's report: coming to Cards in Recall from elsewhere, the card's
  foot too low until a switch to another mode and back). setView fits the cards, then starts Recall's
  stream (enterReview), whose presentEntry fits again, but both before renderToday un-hides #review:
  with no stream running (after a reload, or once one had ended) the card kept the stylesheet's
  height (46vh, which iOS Safari takes of the screen without its bars, so too tall). renderToday now
  fits the cards when it shows Recall. Measured at 390 × 664 and 844: 311 / 491 from List, Home,
  Alphabet, a reload and the switch alike. check_layout.py has it (a reload, then the tab).
- **Found by the checks on the way:** ก's back overflowed at 390 × 763 in the full run (310 px of
  content in 235), though it fitted when tried alone. fitBack had laid it out before the picture
  loaded, when the `<img>` had no height, so it fitted stacked; nothing re-fitted when the picture
  came. `.card-pic` is now `aspect-ratio: 1` (every letter's picture is 400 × 400), so it has its
  height from the start.

## Write: a clean pad for another item (2026-10-16)

The user: a vowel traced on Vowels → Trace stayed on the pad after switching to Consonants. Write
keeps one set of strokes (`write.strokes`), and only ‹ ›, Clear and the Trace | From memory switch
emptied it; a set switch re-renders through renderAlphabet → renderWrite without. renderWrite now
remembers the set and item it drew on (`write.shown`, "vowels:อะ") and, when that changes, clears the
strokes and any Check result (the hint line comes back); a set change also empties From memory's ‹
history (`write.back`, places in the old set's list). The same item again (the set re-picked, or
Letters and back) keeps the drawing. Tested: vowels → consonants → tones → vowels, each clean.

## Letters: a speaker on the letter's row, where Write's is (2026-10-16)

The user asked for Write's speaker on the Letters page's row too. pickAlpha (the consonants' and the
vowels' Letters pages; the tones' page has no such row) now ends the row with the same button
(`.row-speak.write-speak`, data-say, speakerPress: lit while it plays) after Details. Measured at
390 × 664 and 844: Letters' and Write's rows identical, the speaker at 334, 80 (44 × 44), Details
and the text where they were; a press plays the item once and opens nothing.

## Alphabet cards: a tap on the back opens the Alphabet's dialog (2026-10-16)

The user asked whether the word dialog's Add to Cards and Spell did anything for a letter card
(tapping the back's letter or its name opened the word dialog, made for Topics' words). They
didn't: the Alphabet's Cards hold every letter whatever is in Cards (reviewOnlyCards), so Add to
Cards only wrote a `abc:ก` key nothing read (and the backup summary counted it as a word in Cards);
and Spell on one consonant said its name again. `showCardDialog(card)` (from tapCardText and
tapCardThai's back) now opens a consonant's **letter dialog** (showLetterPop: its picture, class,
sound, words) and a vowel's **vowel dialog** (showVowelPop); a Tones card's syllable (a real word,
ข้าว) keeps the word dialog with Spell, and showWordPop leaves out Add to Cards for any `card.alpha`.
The word dialog's other callers (the letter dialog's words, word lists, stories) are Topics' words
and keep it.

## Alphabet cards: the back's letter, picture and words in proportion (2026-10-16)

The user sent a screenshot: on an Alphabet card's back, a large picture and a tiny letter, the words
cut off. Measured at 390 × 664: the back has 135 px between the corner buttons' bands and needed
213 (the letter, the 112 px picture, the name, the meaning, the note), so fitBack shrank every line
to 70% (the letter 14 px) and it still overflowed; at 844, 315 px fitted, but the letter was 20.
fitBack, for a back with a picture (the consonants'): the letter **2.5 times** the English's size
(50 px); if the column doesn't fit, the picture goes **beside** the words (`.pic-beside`, a grid);
if it still doesn't, the note goes (`.no-note`: the class and sound are in the letter's dialog);
then the usual shrinking. Measured: 664, beside, no note, everything ~94% (the letter 47); 763,
beside with the note, full size; 844, stacked with the note, full size. Vowels, tones and Topics'
cards have no picture and are as they were.

## Cards: a letter or a short word fills the card (2026-10-16)

The user: on Cards (the Alphabet's most, Topics' too) a single letter or short word looked lost on
the card. The front's text (`.thai`, `clamp(46px, 8vw, 92px)`) was 46 px on a phone, in a card about
366 × 311. fitText now **grows** a front that fits on one line: as large as fits the face's room
(inside its padding, the corner buttons' bands on a phone: 334 × 143 at 390 × 664, 334 × 323 at 844),
still one line, up to CARD_TEXT_MAX 150 px (a binary search); text that doesn't fit shrinks as
before. The fit is measured against the face's room, not the text's own box: a word with nowhere to
break (ขอบคุณ) widened its box past the card. Measured: every consonant and vowel form 122 px at 664
and 149 at 844 (เอียะ the widest, 252 / 307 wide); ไป 122 / 149; สวัสดี 122 / 138; สวัสดีครับ 77,
ขอบคุณ 95, ขอบคุณมาก 62 (as wide as the card); all inside the room.

## Style guide (2026-10-16)

The user asked for a style guide with size and positioning best practice, the standards linked:
**docs/style-guide.md**. Screens and heights to test (390–430 wide; 664, 763, 844, 926 tall), tap
targets (44, Apple HIG and WCAG 2.5.5; WCAG 2.5.8's 24; Material's 48), the phone page's rows and
their y, the rules learnt this session (pages line up, nothing jumps, fill don't float, pinned rows),
type, the colour tokens and **a contrast table measured from the five themes' tokens**: text,
muted, accent, feedback, tones and control borders pass WCAG AA everywhere; **the class colours as
text don't** (high in Dark and Charcoal, low in Charcoal, all three in Light), noted there to fix.
Every link was checked to resolve (2026-10-16).
A project **CLAUDE.md** (the user's call, the same day) points sessions at the notes and the guide,
with the working rules, the data pipeline and where the model and screenshot tools live.

**From memory into the repo (2026-10-18):** the user asked which rules lived only in Claude's
memory, so a fresh session or a clone would miss them. Moved: the checklist for natural Thai (now
**docs/thai-writing.md**, linked from CLAUDE.md), no installs without asking and dev tools in
`tools/` (CLAUDE.md), and the growth of story audio (Backlog). The memories CLAUDE.md and these
notes already covered were deleted.

## Write fits the screen (2026-10-15)

The user, on an iPhone 12 Pro: on Vowels → Write the ‹ Check › row went under the tab bar. Measured
at 390 × 664 (Safari with its bars): the pad was 364 px (the full width), the feedback two lines,
the buttons at 644–700 with the tab bar from 608. Their pick of the two fixes offered:
- **The pad as big as the room left** (sizeWritePad, on render and resize): its width, or less, so
  the feedback and buttons end 12 px above the tab bar (on a phone) or the window's foot, the page at
  its top; at least 200 px. At 664 it's 292 px; at 763 (the installed app) and up, the full 362.
  Strokes are kept 0..1 of the pad, so its size doesn't change a check.
- **The feedback one short line**, always the line's height (no jump), "…" if it must: the start-at-
  the-head and loop-first tips went (loopFirst with them; the green dot still shows where to start),
  and the words: "✓ ธ · 97%", "Not quite · 14%", "Looks more like ฃ than ข", "✓ Well done", "Trace the
  red parts too", "Above: ◌ี, not ◌ิ", "Missing เ in front", "Nothing goes after the อ", "A tone mark
  goes above", "✓ ไม้โท · 100%"; a vowel's or mark's first problem only. The prompts: "Trace it,
  starting at the green dot", "Write this vowel round the faint อ"…
- Checked at 390 × 664, 763, 844 and desktop; consonants 88/88 pass, 10/10 wrong fail; tone marks
  4/4, look-alikes and marks below caught; the user's loose ธ "Not quite · 14%".
- **The feedback on the pad** (the user, after seeing the two side by side): a label on the pad's
  foot (#write-feedback inside .write-pad, absolute, its own ground over the strokes, no pointer
  events, gone while empty), so the pad gets its line: 318 px at 664 (was 292).
- **The pad grows as Cards' card does** (the user, after trying the buttons centred in the room under
  the pad for a day: Cards' way works better): on a phone the pad is the full width and as tall as
  the room down to the buttons, which sit 24 px under it and 12 px above the tab bar, as Cards' card
  and its ‹ ›; on a wider screen it's square. The letter, the strokes and the checks are in its
  drawing square, the largest that fits, in its middle (writeSquare: drawWritePad translates to it,
  the pointer is mapped into it; a stroke beyond it is beyond 0..1, off the letter in Trace, no
  matter From memory, which fits the drawing's own box). Matched Cards at 390 × 664, 763, 844 and 926
  to the pixel (the pad 204–516/615/696/778 against the card's 204–515/615/695/778).
- **The ‹ › row in the middle of the room under the card or pad** (the user: a few pixels higher),
  on Cards and Write: 18 px above and 18 below (it was 24 and 12). Cards: the row 6 px up into its
  gap (margin-top −6) and the stage 6 px more padding under it, so sizeCards leaves the card as tall
  as before; not in Recognition, whose answers have the foot. Write: sizeWritePad and .write-foot
  with 18 and 18. Measured at 390 × 664 and 844: card and pad unchanged, the row 18 / 18 (Cards 18 /
  19).
- **Its sound on arriving, and a speaker** (the user's calls): renderAlphabet, on Write, says the
  item's name or sound, as moving to it does: from a tab, the Letters | Cards | Write switch, or
  another set. Only while the page has the user's tap (`navigator.userActivation.isActive`), so not
  when the app opens on Write (and browsers block sound without one anyway); not when switching
  Trace | From memory. The row has a speaker (`.write-speak`, 44 round, as the word tables'
  `.row-speak`, lit while it plays) at the row's right end, Details before it (the user's call: between
  the text and Details it looked odd From memory, where Details waits hidden). Checked with real taps (CDP mouse
  events) and a count of plays: 0 opening, 1 for each arrival and the speaker, 0 for the switch.
- **A thinner line** (the user: too thick, "something like half"): the pad shows the strokes at
  WRITE_LINE, 7 at WRITE_N (was 14); the checks still take them at WRITE_INK, 14, as they were tuned.
- **Write lines up with Cards** (the user: going between them was jarring): the letter row is 52 px,
  as Cards' direction row (it was 60 × text size), with 12 px gaps as Cards' (they were 10), so
  Trace | From memory sits where Browse | Recognition | Recall does (140–192 at 390 × 664) and the
  pad starts where the card does (204), at any text size: Cards' rows don't grow with it, so neither
  do these. The three lines are 14 px at 1.2 (50 px), the letter 40 px, a picture 48; the Letters
  page's row the same, so it still matches Write. Checked: all 44 consonants' and 30 vowels' lines
  whole at text sizes 0 and 2.

## ยักษ์ said with a syllable too many (2026-10-15)

The user: ย sounded "yaw yak yai". The voice (th-TH-NiwatNeural) sounds out ยักษ์'s silent ษ์ as a
second syllable: 570 ms of speech for ยักษ์ against 190 ms for ยัก (and ปลาหมึกยักษ์ 860 ms
against 500). It reads other ษ์ words right (อนุรักษ์ the same length either way; ฤกษ์ one syllable).
- gen_audio's spoken_text says ยักษ์ as ยัก (only what the voice is given; the Thai shown is the
  same). Sample names hash what's said, so the 17 clips with it were made again: ยอ ยักษ์ (ย's name,
  now 380 ms), ยักษ์, ปลาหมึกยักษ์, notes, and 12 story lines.
- word_timings' placed() finds each word in what was said and now takes its position back to the
  sentence (difflib's matching blocks) when the two differ, or every word after ยักษ์ would light two
  characters early; the 12 lines' timings were made again.
- **ผอ in two pulses** (the user, next: "paw pung" sounded "paw aw pung"): alone, the voice's ผอ
  falls to a fifth of its loudness and rises again (phɔ̌… ɔɔ, its pitch broken between), where ขอ,
  สอ, ถอ, ฝอ, พอ swell once. Respelt for the voice: ผอ as ผ๋อ (one rising syllable, its pitch
  dipping and rising as ขอ's), and the name ผอ ผึ้ง as ผ๋อ, ผึ้ง (run into ผึ้ง, ผ๋อ came out short
  and level; after a comma it keeps the rise, at the cost of a short pause). Exact matches only
  (ผอม is untouched). Three clips again: the name, and the spelling parts ผอ and ผอ ผึ้ง.
- **เณร without its n** (the user, next: "naw nain" sounded "naw ain"): the voice's เณร is its
  เอน, the same loudness and spectrum frame for frame, with no nasal start (in สามเณร too). Said as
  เนน, which sounds as เณร should (neen, mid): the four clips with it (the name, the word, a note, a
  story line, whose timings were made again).
- **The vowels measured** (the user can't check them by ear): each of the 30 recordings' length,
  ending and pitch, and its first two formants (LPC, the vowel's middle; a diphthong's start and
  end). All nine pairs sit where they should on the vowel chart and each pair together (อิ/อี F1
  ~280 Hz, F2 ~2,300–2,450: high front; อุ/อู ~290/700: high back; อะ/อา ~840/1,500: open; เออะ/เออ
  ~420/1,475: mid central…); every short form shorter (110–140 ms against 190–250) and cut off where
  its long one fades; เอีย, เอือ, อัว glide from i, ʉ, u towards a; ไอ/ใอ a → i, เอา a → u, อำ a → m;
  ฤ, ฤๅ (รึ, รือ) ʉ. The one wrong: **อัวะ was อัว**, frame for frame. The voice drops ะ after ัว
  (its ผัวะ is its ผัว too); said as อั่ว (อัวะ's low tone) it's 150 ms, cut off and lower. The card's
  clip and its spelling part again. Real ัวะ words (ผัวะ, ยัวะ) are left: each needs its own tone mark.
- **Checked for others:** each letter's syllable said alone (the spelling parts: all 44, and 136
  other short parts ending in อ), by its loudness: none else in two pulses. (In the names, said
  whole, the two syllables run together too closely for that count.)

## สระ said sà in every vowel's name (2026-10-18)

The user: the vowels' names said "sa ee", not "sara ee", all of them. สระ is two words, sà ("pond",
"to wash (hair)") and sà-rà ("vowel"), and the voice reads sà every time: its สระ was its สะ frame
for frame (347 ms), its สระอี its สะอี (590 ms against 554), where สะหระอี is three syllables (738).
The same in every line about vowels: all 20 tried (names, notes, rule cards, story lines).
- gen_audio's spoken_text says สระ as สะหระ (the สระ homograph card's say already did), except in
  อิสระ, which the voice reads right (ìt-sà-rà, three syllables), and where it's the pool or the
  hair: before ผม, ว่ายน้ำ, น้ำ, บัว or ไดร์ and after ลง (`SARA`). A new line with the pool any
  other way (ในสระ) needs adding there.
- **The bare spelling part สระ** was both: the word sà-rà (ครูสอนสระ, the two rule cards) and the
  syllable sà (สระผม, ยาสระผม, สระว่ายน้ำ). It's now the word; spell.js's syllable sà still shows
  สระ but says สะ (its `said` too, for the tones popup), as a hidden vowel's syllable is written out.
- **The swim story's สระ** (ลงสระ, into the pool) held the "vowel" card, sà-rà, the only สระ card
  but the homograph's, which says both. A pool card (สระ, sà, "pool / pond", say สะ) went into Gym:
  Exercises & Equipment, after ว่ายน้ำ, and the story picks it.
- **สระอัวะ was สระอัว** frame for frame, as อัวะ alone was (2026-10-15), and so was สะหระอัวะ: the
  name is said สระอั่ว, as the card is.
- **สระเออะ was สระเอะ**, the same clip before and after: run on in the name, เออะ is said เอะ (the
  vowel's F2 2,040 Hz, front, against 1,510 alone). Said สะหระ เออะ, with a space, it's ə (1,525)
  after a short pause. Every name was measured so (F1 and F2 of its last vowel, run on, after a
  space and alone): the others are the same run on as after a space, and where they should be.
- Recordings again (58): 28 spelling parts (สระ and the 27 vowel names), 29 Thai (the สระ cards,
  notes, rule cards, 11 story lines) and the pool card's English. The 11 lines' word timings were
  made again. Then pruned (the user's call): 387 clips nothing used, 4.7 MB, these and earlier
  fixes' (`gen_audio.py --prune`).

## From memory checked by a handwriting model (2026-10-15)

The user: From memory was still too strict (Trace was fine), so the neural-network route offered
earlier: a small network trained on real Thai handwriting, run in the app in plain JavaScript.
- **The data:** Burapha-TH (Onuean et al., "Burapha-TH: A Multi-Purpose Character, Digit, and
  Syllable Handwriting Dataset", Applied Sciences 12(8):4083, 2022), its character set: 68 classes
  by 1,072 writers, scanned; the 44 consonants are 41,565 training and 8,800 test images (about
  900 and 200 a letter), the test writers apart. No license file anywhere; the only stated terms (a
  model card quoting the team) grant research and education use, not commercial, citing the paper.
  The app is personal and non-commercial, ships only the weights, and credits it (Settings → About
  → Handwriting). The data is outside the repo (~/Development/datasets/burapha-th, 217 MB of zips
  from services.informatics.buu.ac.th/datasets/Burapha-TH/character/).
- **tools/train_writing.py** (PyTorch, already installed): `prep` (each scan: ink from the paper's
  brightness, specks under 3% of the ink dropped, cropped, fitted into 48 × 48 with 40 on the long
  side, the strokes' cores to full ink), `train` (24 epochs, ~100 s each on the CPU; augmented:
  ±12° turn, size, slant, shift, strokes thicker or thinner, half made crisp like a finger's line),
  `synth`, `tune`, `eval`, `export`. The network: two 3×3 convolutions of 24, pool, two of 48,
  pool, one of 96, pool, 1×1 to 32, 128, 44 (BatchNorm folded in at export); 235k weights, float16,
  **data/write-model.bin, 459 KB** (a JSON header, then the weights).
- **The app's font:** the first model read 97.5% of the test writers right but 8 of Noto Looped's 44
  letters wrong (ป→บ, ฟ→พ, ข→บ, ฑ→ท…): its telling parts are short where handwriting draws them
  tall, and learners copy the app's letters. `synth` makes 6,160 letters from seven installed fonts
  (Noto Looped and Noto Serif Thai, regular and bold; FreeSerif, bold, italic), each warped twenty
  ways and redrawn as its centre line at 2–4.2 px; `tune` trained on 8 epochs more with them (three
  times over) beside Burapha-TH. After: **97.3% of the test writers' letters first pick, 99.4% in
  the top three**; all 44 letters right in Noto Looped, Noto Serif Thai and FreeSerif (drawn as
  centre lines, as the app draws a learner's). Hardest: บ/ข, ย/ผ, ข/ช, ด/ถ. The first model is kept
  as write-model-v1.pt beside the data.
- **In the app** (app.js "From memory's handwriting model"): writeModel fetches and decodes the file
  (cached offline: sw.js SHELL, v20; fetched as soon as From memory opens); writeImage redraws the
  learner's strokes from their points, not the pad's pixels, fitted as `prep` fits a scan, at
  WRITE_MODEL_LINE 2.8 px (the handwriting's median stroke in the 48 box; the pad still shows the
  thick line); runWriteModel is the forward pass, ~80 lines (JS and PyTorch agree on 300 test
  images: the same first pick for all, probabilities within 0.0006; ~120 ms a drawing in Node).
- **The check** (MODEL_PASS): it passes if the letter asked for is the first pick or at least 10%
  likely; another letter is named ("looks more like ป than บ") only at 60% or more; the scribble
  guard (ink over twice the letter's) and the head and loop tips stay. Calibrated on the test split:
  the right letter passes 98.9% (99.2% at 5%, 98.6% at 15%); another letter wrongly passes 0.2%, a
  look-alike 3.6% (worst pair 21%). In the app (headless Chromium, the 44 letters' centre lines in
  Noto Looped and FreeSerif at random sizes and places, and ten wrong letters): 88/88 passed, 10/10
  named the letter drawn; a scribble "Not quite". Without the model (offline before it's cached,
  or the file fails), the shape matching above checks as before.
- Next (the user's call): Trace for vowels and tone marks (below), then retraining with
  Burapha-TH's 22 vowel and mark classes for From memory.

## Write: vowels and tone marks to trace (2026-10-15)

The user asked how to practise writing vowels and tone marks; of the steps offered (Trace for both,
retrain with the symbols, From memory for marks, then vowels), Trace first, after the model.
- **Write follows the set** (writeItems): Consonants as before; **Vowels**, the 30 forms (อะ…ฤๅ);
  **Tones**, the four tone marks from Tone Marks' cards (◌่ ◌้ ◌๊ ◌๋, named ไม้เอก…, said by their
  `say`), each as อ่ อ้ อ๊ อ๋. Each set keeps its place (prefs writeIndex, writeVowelIndex,
  writeToneIndex). The "Writing practice is for the consonants" note went.
- **The carrier:** a vowel or mark is written round a placeholder อ (WRITE_CARRIER), shown at a
  tenth of the ink, and the part to trace at the usual 0.3. eraseCarrier rubs the อ out of a drawing
  of the whole form (destination-out, its fill and a 3 px hair), at the form's origin plus the
  advance of what comes before it (เอือ: after เ), so the shape (target) is the vowel's own strokes;
  the band (where a line may be) keeps the อ, so tracing it as well is no fault, but it doesn't
  count towards coverage. ฤ ฤๅ have no carrier. The start dot is the consonants' only.
- **The prompt:** a vowel's form and sound (เอือ ʉa); a mark on its อ, its Thai name and
  transliteration (อ้ ไม้โท mái thoo). "Trace the vowel. The faint อ holds the consonant's place."
- **From memory** stays the consonants' (its model knows them): the Trace | From memory switch is
  hidden for the other sets, and writeMemory() is false there.
- Checked in the app (each form's own part drawn as dots, as the app places it): 30/30 vowels and
  4/4 marks pass; with the อ traced too, 28/28 and 4/4; the อ alone, 0/28 and 0/4.

## Words with a letter, vowel, tone or symbol (2026-12-07)

The user (a screenshot of อิ's dialog): "at the bottom of vowels, consonants, tones symbols dialog screens
please add a Words section which has 5 words the letter/symbol is used in, along with a load more button.
Ideally… ordered in Thai-language use frequency order so the user is more likely to see words they can
use or learn usefully."
- **glyphWordsSection** (app.js): "Words with อิ", five words, **Show more** for ten more (how many a
  dialog shows is kept, so ‹ back to it shows as many). Each row: the word with the matching part in
  the accent, its transliteration, its meaning under them; a tap opens the word (‹ returns).
- **Which words:** the Dictionary's words, not its phrases, one card a word (frequency.json's `lead`,
  the everyday sense, or the most widely used). **Order:** frequency.json's (OpenSubtitles), then the
  words it hasn't, by how many topics have them. Filled when frequency.json is in (cached offline).
- **What matches** (glyphMatchers), by reading the word (spell.js `syllableReading`, now imported):
  - a **vowel** by its syllables' vowels in whichever shape it's written: อะ finds จะ and ฉัน (อั),
    and อั finds only those written so (syllableVowels). A hidden อะ or ออ (สบาย, บริษัท) isn't
    written, so isn't counted; คน's hidden โอะ is, as โอะ's dialog says. ฤ and ฤๅ by their letters.
    Lit: the vowel's letters and the consonant they sit on (vowelAt), not the onset or final.
  - a **consonant** as a syllable's first or last consonant, not a vowel's part (อ in เอือ, ย in
    เอีย): "Words with ก" replaces "Words that start with ก"; the Dictionary link stays, as "All 630
    starting with ก in the Dictionary ›".
  - a **tone** by each syllable's transliteration; it replaces the tone dialog's eight Read the Tone
    chips. Lit: the syllable.
  - a **tone mark** (its dialog) and a **symbol** (◌็ ◌ั ◌์ ๆ ฯ ฯลฯ: the word dialog of a Symbols
    card, which now passes `home`, so a word from it closes back to it) by the character; ฯ not in ฯลฯ.
  - Lit whole clusters (a consonant and its marks): a mark coloured apart from its consonant can be
    drawn loose, with a dotted circle, in some browsers.
- A word is read only when the list reaches it, and kept: the 9,222 cards take ~0.6 s in Node, so a
  rare vowel (เอียะ: one word, ปอเปี๊ยะ) scans them all once. ฯลฯ has none: "None of the app's words
  have it yet."
- Probe: learnthai-shots-out/glyph_words_probe.py [NAME…] (14 dialogs: each list with the lit part in
  [ ], Show more, a word opened and ‹ back; TS=2 for Largest).

## The Alphabet's set menu with Text size (2026-12-07)

The user: the Alphabet's "topic picker" has "very small text relative to the rest of the app". Its rows
were fixed at 17/14px (sets) and 16/14px (parts) while the topic picker's follow Text size.
- Now `calc(… * var(--fs, 1))` at the same sizes (styles.css .alpha-set-text, .alpha-part-*): 22.1/18.2px
  at Largest, as the topic picker's .deck-row-name/-desc.
- The menu was 300px wide, so at Larger its notes wrapped: now the bar's width on a phone (12 to 378 at
  390), to 420px on a wide screen (toggleAlphaSets). It scrolls within the screen as before.
- Probe: learnthai-shots-out/alpha_menu_size_probe.py (each text size at 390 x 664, 430 x 932 and
  1280 x 800: the menu's sizes beside the topic picker's, nothing clipped or off screen).
- **Then the rest** (the user: "Are there any other such pieces of text that do not respect size
  choice"). `learnthai-shots-out/fixed_text_wide.py` goes wider than fixed_text_probe.py: each page's
  switches (Words' Cards, Test, Type, Listen; the Alphabet's sets, Cards, Write, From memory and its
  menu; Classifiers' and Time's pages), a story, the More menu and Settings with every section open.
  Now with Text size (mobile.css): the Tones page's tone and mark tiles' names (to 16px: five across at
  390) and the tone chart's headings (to 15px; its rows' labels uncapped), Write's Trace | From memory
  and Check, Type's Show (to 20px, in its 76), and Progress's weekday letters (to 14px, beside the
  calendar's squares). Checked with `fixed_text_wide_fit.py`: nothing spills at Largest, 390 wide.
- **Left fixed on purpose:** arrows, chevrons, ✕, ⟳ and the auto badge (icons); the big letters,
  card text and Home's percentage (already large, sized by the screen); Write's letter line (gɔɔ gài,
  g — chicken, mid class) at 14px, as its 52px row lines up with Cards' direction row.

## The handwriting model's third version: Thai digits and ๆ (2026-12-06)

The user, on Symbols and Digits being Trace only: "yes please proceeed with all of this. writing digits
is very valuable and worth the effort" (installs approved with it).
- **Classes, 79:** the 68 as before, then ๐–๙ from Burapha-TH's digit set (its `digit-train`/`digit-test`
  zips, beside the character ones; `folders()` reads both), then ๆ, which Burapha-TH doesn't have:
  synthetic only (`SYNTH_ONLY`, 150 warped copies a font where the others get 20).
- **`fresh`** trains from scratch (30 epochs, ~233 s each on the CPU) on the scans plus the fonts'
  synthetic letters three times over, keeping the best epoch; `evalbin` scores an exported .bin
  (`load_bin` rebuilds it in torch), so what ships is what's measured. `extend` (grow the old model)
  wasn't used: the digits are a new kind of shape, and fresh did better than the old model everywhere.
- **Scores** (test writers; asked as the app asks): consonants 97.5% first pick (old 97.3%), symbols
  98.1% (old 97.8%), digits 99.1% (hardest ๔/๘ at 98%); all 44 consonants right in the three fonts;
  ๐–๙ and ๆ right in all three against all 79 classes. data/write-model.bin is 468 KB.
- **Training environment:** a conda env, `learnthai-train` (Python 3.12, torch CPU, scikit-image,
  scipy); the system Python's venv has no ensurepip. Run as
  `PYTHONNOUSERSITE=1 ~/miniconda3/envs/learnthai-train/bin/python -u tools/train_writing.py fresh`.
  The second model is kept as write-model-v2.bin beside the data.

## Write: vowels and tone marks from memory; the model's 68 shapes (2026-10-15)

The user: "commit then do the next steps" (retrain with the symbols, From memory for marks, then
vowels).
- **The model, second version:** Burapha-TH's other 24 characters added (SYMBOLS: ฤ ฦ ฯ, ะ ั า ำ
  ิ ี ึ ื ุ ู เ แ โ ใ ไ ็, ่ ้ ๊ ๋, ์): `extend` gave the consonants' model 68 outputs (its weights
  kept; the consonants-only model kept as write-model-v2.pt), `synth` drew all 68 from the fonts
  (symbols at 400 px, alone: Pillow here has no shaping, so no placeholder circle), `tune` 10 epochs
  at 2e-3 (~205 s each) on 63,327 + 3 × 9,520. Asked as the app asks (among the consonants for a
  consonant, the symbols for a symbol): consonants 97.3% first pick (as before), symbols 97.8%; all
  44 consonants right in the three fonts. data/write-model.bin is 466 KB. The consonant check now
  weighs only the consonants (renormalised): the right letter passes 98.8%, another 0.2%, as before.
- **From memory for a vowel or mark** (checkParts): the pad shows only the faint อ; the prompt is
  the line's rows (a vowel's sound and what it is; a mark's name, transliteration, "tone mark 2").
  The strokes that touch are joined into parts (joinTouching: a point within 1.5% of the pad), each
  part placed against the อ's box (partSlot: middle left of it, before; all of it over its top,
  above, wherever across, as a tone mark sits over its right edge; all of it under its foot, below;
  middle right of it, after; else the อ itself, set aside); ำ's circle, with nothing wanted above,
  goes with the ำ after. A place's strokes are split into its parts at the widest gaps (splitParts:
  เอือะ's อ and ะ), each read by the model: it passes at 10% of the model's whole belief (PART_PASS;
  among a place's few shapes a scribble would score ~25%), or first among the place's shapes at a
  quarter of that; another shape is named at 60% among the place's shapes. Feedback per part: "The
  part above should be ◌ี; that looks like ◌ิ", "Missing: the เ in front", "A tone mark goes above
  the consonant". ฤ ฤๅ (no carrier): ฤ read among the consonants and ฤ ฦ; ๅ, unknown to the
  model, only has to be there. Calibrated on the test split, per place at 10%: the right part
  passes 98.2% (below) to 99.8% (after, tone marks), a look-alike there 0–0.7%.
- **Checked in the app** (each form's parts drawn as lines, nearest point next, at 4× the pad's
  resolution, as the app places them): tone marks 4/4 right, 4/4 look-alikes named, 4/4 drawn
  under the อ told "A tone mark goes above the consonant"; vowels 30/30 right, 18/19 look-alikes
  caught (the one, แอะ for เอะ, a test artefact: แอะ's own layout put แ's second stroke on เอะ's อ).
  The first runs, with each pixel a stroke and placed by its middle, failed on placement, not on
  reading: why parts are joined first and placed as wholes.
- **Write's top is the Letters page's line** (the user's call): alphaLineText and fillAlphaText
  (shared with pickAlpha) give the rows; the letter, vowel or mark on the left at 42 px; From memory,
  a consonant's picture (52 px) in its place, a vowel's or mark's an empty dashed box. 60 px × text
  size, the same in every set and mode, so the pad doesn't move. The letter sits in `.write-slot`,
  at least the picture's width, and stays there hidden From memory with the picture or box laid over
  its middle, so the rows don't jump right when switching (the user's report). The Letters page's line puts its
  letter in the same slot (pickAlpha), so going from Letters to Write keeps the row, the letter and
  the text where they were (measured: the same to the pixel for ท and เอือ, the text's width too
  now that Write has Details).
- **Details on Write** (the user's call): the row (#write-name, a div now, not a button) ends in
  Details ›, which opens the item's dialog: showLetterPop, showVowelPop, or for a tone mark
  showMarkPop with the mark's own card (the Write item keeps it as `card`). The letter's slot is the
  button that says it. From memory, Details would give the answer away: it keeps its room but is
  hidden until the drawing is checked (drawWritePad), and again when the pad is cleared.
- **Home** (the user's wording): Topics' rows shortened ("Every word in a topic. Tap ⟲ to add one to
  Cards.", "Browse, Recognition and Recall", "Short stories that use the topic's words"), and the
  Dictionary's "Browse or search in Thai, English or transliteration".

## The Alphabet's vowels in three sections (2026-10-15)

The user: the Vowels page was a wall of tiles; split it by group. Their call, after the options: keep
the order Thai schools teach (อะ อา, อิ อี … เออะ เออ, the diphthongs, อำ ใอ ไอ เอา, ฤ ฤๅ), which reads
straight through the sections, rather than a 3×3 chart by the mouth (offered; it would move อะ อา to
the middle).
- **VOWEL_SECTIONS** (app.js): The nine vowels · short and long (nine pairs, three to a row, a CSS
  grid), Diphthongs · two vowels in one (three pairs), Extra vowels (สระเกิน) · four with a final
  built in, and two from Sanskrit (อำ ใอ ไอ เอา and ฤ ฤๅ, a row). VOWEL_GROUPS (the vowel dialog's
  partner) is their groups. Headings as the word dialog's "The tone table".
- A fourth section, Before a final, came on 2026-11-10 ("The Alphabet's vowels: Before a final").
- **One tile width** for all 30 (sizeVowelTiles, in place of sizeTiles here): the widest's, no wider
  than lets three pairs fit; then less side padding (.tight); then, if เอือะ still doesn't fit, every
  tile's text a little smaller (.shrunk, `--tile-fs`): at 390px tiles are 52px with 25px text, at
  430px 59px and 27px; desktop is unchanged (81px, 30px). mobile.css's 64px min-width is lifted for them.
- **A tap hears it** (the user, next: usually they just want the sound; their pick of the options,
  with long press): a tile says its vowel (speakerPress, lit while it plays) and is marked
  (aria-pressed), and the line above the grid (#alpha-hint, `.vowel-hint`, 52px for the hint or the
  line, so the grid doesn't move) becomes the vowel, its sound (the card's English) and **Details ›**,
  which opens the dialog. Considered and not used: tap again for details (no replaying), a Hear |
  Details switch (modes get forgotten).
- **Long press** (onLongPress, by speakerPress; LONG_PRESS_MS 450): held without moving 10px, it
  opens the dialog at once; the click its release makes is swallowed wherever it lands (the dialog is
  under the finger by then), through a document-level capture listener while `longPressHeld` and for
  400ms after. Right-click and Android's long-press menu (`contextmenu`) open it too. Tiles have no
  text selection or iOS callout. Tested: tap (sound, line, no dialog), Details, hold (dialog stays
  open after the release), a press that slides (nothing).
- **The consonants too** (the user, next: "do the same for consonants"): pickVowel became
  pickAlpha(grid, tile, card, text, open), shared; a consonant tile says its name (its card's `say`,
  กอ ไก่) and the line is the letter, "gɔɔ gài · g — chicken" and Details › (showLetterPop); a long
  press opens it. Its picture was in the line for a day, 36px, and went (the user's call: too small
  to see clearly there; the dialog has it). The tiles are `.letter-tile` now
  (lit while playing), and the line and its pinning are `.line-hint` / `.line-top`, set for both
  sets (not Tones). Hint: "Tap a letter to hear its name. Hold it for its details."
  Then (the user's requests) the line gives its class too, as the dialog does (● Mid class, in the
  class's colour), on a second line of its own, and the transliteration in the accent yellow and
  italic (`.alpha-line-tr`, as `.pop-tr`), and then (the user's calls) a line each: "gɔɔ gài",
  "g — chicken", "mid class" (no ●, lower case; the colour says it). The row is three lines tall now, 60px ×
  text size (it was 52px), for the hint and the vowels too. A line too long for the width goes
  without the English's bracket (pickAlpha takes the text as a function of `short`), then ends in
  "…" (CSS). The letter is 42px × text size (it was 26px). A vowel's line likewise (the user's
  call): its sound in yellow ("ʉa"), then what it is ("short (almost unused)"), the card's English
  split at its dash; that may take two lines.
- **The Tones page's hint too** (the user: the pages should look the same when switching): its row
  gets `.line-hint` and `.line-top` as the others', one height (60 px × text size) and pinned on a
  phone, so the content starts at the same place on all three (157 px at 390 px, 260 on desktop).
  Its hint lost " The cards: read a syllable's tone." (the user's call).
  The hint's text is in a `.alpha-hint-text` box with 16 px either side, so it sits in from the
  edges (the user's call); a letter's line, which replaces it, keeps its place (Write's matches it).
- **The line pinned** (the user, next: it should stay as the vowels scroll, like the top menu, and be
  one height for the hint and a vowel). On a phone `.alpha-top.vowel-top` (renderAlphabet sets it
  for the Vowels set) is sticky at `--pinned-h` (76px, the section row's height, now a variable),
  taking the gutters; once the page scrolls it has the page's colour and the hairline, and the
  section row above drops its own (`:has`), so the two read as one band. The line is a fixed height
  now (52px × text size; it was a minimum), the hint shortened to "Tap a vowel to hear it. Hold it
  for its details." so it fits two lines at any size. Checked at 390×664 (Safari with its bars):
  the hint and a vowel's line the same height at text sizes 1–3, the band in place when scrolled,
  a tap there updating the line (no dialog). At 390×844 the page fits without scrolling.

## English Loan Endings topic (2026-10-15)

The user asked how English loans' endings map onto Thai's (s → t, f → p…), then asked for it as a
topic: Thai Script → Tones & Reading, after Final Sound Families: `script-loan-endings`, 23 cards.
- **The map in the `about`:** a line per row (-p -b -f -v → -p; -t -d -s -z -sh -ch -j -th → -t;
  -k -g → -k; -l → -n, often -w; -r not said; -m -n -ng kept; extra consonants silenced with ์),
  the Royal Institute's transcription rules (หลักเกณฑ์การทับศัพท์ภาษาอังกฤษ) named, and the two
  habits the rules don't cover: newer loans keeping a real f or s, and the high tone on -p/-t/-k loans.
- **The cards** are all words the app had (แอป, กราฟ, เสิร์ฟ, กอล์ฟ, ลิฟต์, เน็ต, การ์ด, เทนนิส,
  แก๊ส, โค้ช, บลูทูธ, เค้ก, บล็อก, บิล, อีเมล, ไฟล์, ไลน์, เบอร์, คอมพิวเตอร์, เกม, แบรนด์, ฟิล์ม,
  เฟซบุ๊ก), with their English and transliteration, so no new Words entries; the notes give each
  ending's rule. The existing transliterations refined the answer given in chat: ลิฟต์ is líf (a
  real f kept) and อีเมล ii-meeo (-l as -w), so the notes say both.
- **A tile board** in eight groups of two or three, by the ending Thai gives. Groups of five or six
  made the tiles (all the widest one's width, no wider than the biggest group allows) too narrow for
  บลูทูธ or คอมพิวเตอร์; คอมพิวเตอร์ and เกม are left off it.
- 8 new recordings: Thai in the notes and `about` (คลับ, บุ๊ก, ร์, ล์, ด์, น์, ก ค, the rules' name).

## Borrowed from Further Afield topic (2026-10-15)

The user asked which other languages Thai borrows from, then for a companion to Native or Borrowed
(which covers Pali, Sanskrit, Khmer, Chinese, English): `script-loanwords-more`, Thai Script →
Words & Spelling, after it, 24 cards in language order: Malay 7 (ทุเรียน มังคุด มะละกอ กุญแจ ราคา
โจรสลัด ภูเก็ต), Persian 3 (องุ่น กุหลาบ ฝรั่ง), Arabic 2 (มัสยิด มุสลิม), Portuguese 4 (สบู่ ขนมปัง
บาทหลวง เหรียญ), French 3 (กาแฟ ฝรั่งเศส บุฟเฟต์), Tamil 2 (แกงกะหรี่ เนย), Japanese 2 (สุกี้
คาราโอเกะ), Lao 1 (กระติบ). Each note gives the source word.
- **Checked against Wiktionary** (its "Thai terms borrowed from X" categories and each entry's
  etymology), since Wikipedia's list of Thai loanwords is flagged unsourced. Two examples given in
  chat couldn't be confirmed there and aren't used: เลหลัง from Portuguese, and แซ่บ from Lao/Isan
  (not in either list). The `about` names Wiktionary.
- 16 words had cards (same English and transliteration); 8 are new: โจรสลัด, องุ่น, มัสยิด, บาทหลวง,
  บุฟเฟต์, แกงกะหรี่, เนย, กระติบ (pronunciations from Wiktionary). The curry is แกงกะหรี่, not
  กะหรี่: the app's กะหรี่ card is the offensive slang (another source, Hindi chokrī), which the note
  says. บุฟเฟต์ búp-fêe is in tools/tone_exceptions.txt (rules give low and mid).

## One card per meaning across topics (2026-10-13)

The user asked why ยังไง was listed twice on the Words page: Question Words had it as "how
(casual)" and Contractions: Questions as "how", and a card is its Thai and English, so they were
two cards. 380 words were listed more than once (same Thai, same pronunciation). Of the two fixes
offered (one Words row per word, or tidy the data), the user chose the data.
- **210 merges** (431 glosses): each word's cards with the same meaning now share one gloss, so
  they're one card everywhere (topics, stories, Cards, progress), keeping each topic's own note.
  Usually the fuller or clearer gloss, sometimes a combination (เรา "we / us / I (casual)", พี่
  "older sibling; you, I (to or from someone older)"). เค้า is "he / she / they (casual spelling)",
  as เขา's "he / she / they" is in the same topic.
- **Kept apart (196 words):** different meanings (ผม I / hair, หมา dog / the insult), a
  classifier beside the noun (ห้อง room / rooms), adjective beside verb (เปิด open / to open), and
  the Spoken Top-500 cards that gloss several meanings at once (ชั้น "I / floor, level"), which
  a merge would lose.
- 3,998 cards changed (most in stories), and 1,248 `words`/`partners` references. The Words page
  went from 7,085 entries to 6,864. 42 new glosses got English recordings.
- **Saved data:** `migrateCardRenames` (app.js, once per browser) moves Cards words and progress
  from the 264 old keys (`CARD_RENAMES`) to the new ones; where both have something, the earlier
  added date and the progress with more reviews stay.
- audit_decks now lists ณ beside เขา as Thai said two ways on purpose (the letter, and "at").
- **The colours (the user's next find, สีเหลือง and เหลือง):** the Colors topic's 14 สี- compounds
  (สีแดง, สีขาว…) are now phrases, สี + the colour word (`words`), as a Thai dictionary has them,
  so the Words page lists just เหลือง. They're glossed "red (the colour)" and so on, beside the bare
  words' "red": a story holds both the phrase and its words, and a topic can't hold one English
  twice. New bare cards in Adjectives: Senses & Qualities (now 25): ขาว, ดำ, ชมพู, ม่วง, เทา,
  น้ำเงิน. สีส้ม, สีทอง, สีเงิน and สีน้ำตาล use ส้ม "orange", ทอง "gold", เงิน "money / silver" and
  น้ำตาล "sugar" (brown is "sugar colour"). เรือใบสีฟ้า (Man City) is เรือใบ + สี + ฟ้า. Eight stories
  were added again so their lines split the colours and keep the phrase cards (15 lines).
  `CARD_RENAMES` moves saved progress on the old colour keys too.

## Tiles to tap and hear on Thai Script topics (2026-10-12)

The user asked for something to tap on Alphabet in Order, between its text and the word list, then
the same on the two vowel topics, then on every topic where hearing things side by side helps. 19
topics have them, under a line of help:
- **Alphabet in Order:** the 44 letters, square, as on the Words page, each saying its name.
- **Mid, High, Low — Paired, Low — Sonorants:** the class's letters, those with the same sound
  together (ข ฃ, ศ ษ ส, ค ฅ ฆ…). **Look-alike Letters:** the look-alikes together (บ ป, ด ต, ข ช ซ…).
- **Short & Long Vowels, Diphthongs & Special Vowels:** short/long pairs; อำ ใอ ไอ เอา, which have
  no pairs, as a group of four. The vowel's sound, not a name.
- **Tone Chants:** each chant a row, tapped through a syllable at a time (กา ก่า ก้า ก๊า ก๋า…).
- **Final Sound Families:** กา (no final), then กก กด กบ, then กง กน กม เกย เกอว.
- **Sound Pairs (3) and Tone Pairs (6):** each pair or set together, in the topic's card order
  (ไก่ | ไข่; คา ข่า ค่า ค้า ขา…).

How it works:
- **A topic's `board` in decks.json:** `hint`, then `tiles` (square tiles in a grid) or `groups`
  (a list of lists, a group kept on one line, the groups flowing on); `letters: true` makes grouped
  tiles square with a large letter. `renderLetterBoard` (app.js) draws it once per topic.
- **A tile plays its Thai's sound:** a card's own (a letter's `say`, so ก says กอ ไก่), else a
  recording gen_audio makes for the tile (the board's strings are keyed like a card's Thai; the
  chant syllables were mostly there already, 4 were new). It's lit while it plays
  (`.letter-tile.playing`, `markSpeakers`), so Read all lights the tiles in turn.
- **Layout:** `.letter-groups` is a flex wrap of `.letter-group`s, 4px between tiles and 20px
  between groups on a phone, the rows centred, and every tile the widest one's width
  (`sizeLetterTiles`, `--tile-w`; 2026-10-13, the user's call: they sat to the left, and เออะ's
  wider tiles put the columns out of line). Tiles are 64px (54px at 320px, so a set of five fits) and grow for a
  long word. Checked on all 19 at 320, 390 and 1280px: no group split across lines, nothing cut.
- Alphabet in Order is now the first Consonants topic (it was fifth).

**A card's sound is filed under its `say` too (`cardSay`).** The ณ "at" card added the same day
has the same Thai as the letter ณ, and the recordings were keyed by Thai only, so the letter had
been saying ná instead of นอ เณร (the user heard it on the tiles).
- gen_audio keys a card with a `say` under that text as well, and the app plays any card as
  `cardSay(card)` (its `say`, else its Thai): the row and card speakers, Listen mode, Recall, Read
  all, the word dialog, preloading, and the tiles.
- When cards share a Thai, its key goes to a plain reading, else to a letter's name, else to the
  first; a plain card taking a letter's key gets a warning. A lone letter in a note or topic text
  means the letter, and the word ณ never stands alone in text (ณ วันที่, งูใหญ่นอนอยู่ ณ ริมวัด
  are read whole), so: ณ "at" has `say: นะ` (its dictionary reading) and 'ณ' is the letter again.
- A letter and its name word in text ("ณ เณร", "ฎ ชฎา", all 44) is read as the letter's name
  (`LETTER_NAMES` in gen_audio, from the letter cards' `say`): read verbatim, the voice can take
  the letter for a word. They reuse the letter cards' recordings.
- **เขา:** "he / she / they" (kháo, on 152 cards counting story copies) has `say: เค้า`, the
  informal spelling of how it's said; "hill" and "horn" keep the plain เขา, khǎo. They shared one
  recording before. A check over every card found no other Thai with two readings.
- 62 recordings are no longer used; `gen_audio.py --prune` would delete them.

## Flashcards fit a phone screen (2026-10-12, branch `2026-10-12-card-fit`)

The user asked whether Flashcards still fit one iPhone screen at larger text sizes. They didn't,
before the tab bar either. Measured in Chromium at iPhone sizes: in Safari with its toolbars showing
(390×664), the buttons under the card went 31–65px under the tab bar at Larger and 87–131px at
Largest. An iPhone SE in Safari (375×548) was over even at Default. The cause: the card's height was
a share of the screen (46vh, plus 50vh per step of `--fs`), mostly empty space between its corner
buttons.
- **`sizeCards()`** (app.js), on a phone: the card takes the height the page leaves it, from under
  the controls down to the tab bar, less what's under it (Recognition's answers, the ‹ › buttons,
  Recall's grades). The last buttons end 12px above the bar. It runs first in `fitCardText()`, so
  at every moment that already fits the text (a new card, a mode, coming to Flashcards, a resize
  such as Safari's toolbars hiding, a Text size change, fonts arriving), and the text then fits
  the new size. Below `CARD_MIN_H` (240px: the corner buttons and a line between) the page scrolls.
  Desktop is untouched (it clears the inline height).
- **The card keeps one height within a mode:**
  - Recall's grades keep their room before the card's turned (`visibility: hidden`).
  - Recognition's answers have room for three lines of English at any text size, and a longer one
    shrinks to fit (`fitPills`, down to 70%). Answers of one to four lines moved the card by up to
    60px.
  - Recognition has no ‹ › row, so no empty grid row and gap under the answers.
- **`fitBack`** shrinks all the back's lines together (it shrank only the answer): on a shorter
  card at Largest, the Thai, transliteration and answer were over by a line.
- **The page is `100dvh` on phones** (html, body min-height), not Safari's `100vh` (the height with
  its toolbars hidden), so a page that fits doesn't scroll.
- **Result:** everything fits at all text sizes on a 390px iPhone, in Safari and as a Home Screen
  app, and on an SE as a Home Screen app. The SE in Safari with its toolbars showing still scrolls
  10–30px in Recognition (the card at its minimum): one row of controls above the card instead of
  two would fix that.

## Write: tracing the consonants (2026-10-14)

The user asked how writing could be checked, then said "try it" to the first step proposed: tracing.
A third Alphabet page, **Letters | Cards | Write** (a pen icon; prefs.alphaPage `write`, the view
still `alphabet`: renderAlphabet shows `#alpha-write` in place of the grid). Consonants only: on the
Vowels or Tones set it says so, with a button to switch.
- **The pad** (`#write-canvas`, square, `touch-action: none` so a finger draws rather than scrolls):
  the letter faint in the looped font ("Learn Thai Looped"), as large as fits in 80% of the pad
  (placeGlyph, its ink centred); your line in the accent colour. ‹ › step through the 44
  (prefs.writeIndex), saying each name; the name above says it again when tapped.
- **Check** (checkWrite) works at WRITE_N = 240 on masks drawn from the font, no samples or model:
  - on the letter: the share of your line inside a band WRITE_BAND (10) either side of the
    letter (the glyph drawn with strokeText's line as the band);
  - covered: the share of the letter within WRITE_REACH (6) of your line;
  - passes at 75% on and 85% covered (WRITE_PASS). Short of it, what wasn't covered shows red,
    with "Trace the red parts too" and/or "Keep your line on the letter".
  Simulated in headless Chromium: the whole letter painted passes, half of it or a scribble fails.
- **The head:** a letter's head is found as its one loop-sized enclosed hole (100–150 px² at 62% of
  the pad, scaled with the letter's size); a green dot marks it, and a pass that started more than
  12% of the pad away gets "Next time, start at the head". Two head-sized loops (ฆ ฉ ฌ ญ ฐ ฒ ณ น ม
  ษ ห): no dot, as which is the head couldn't be told from the shape; ก ธ have none. Checked on a
  sheet of all 44 pads. A writing chart from the user could add the two-loop letters' heads.
- **From memory** (the next step, the same day, "add next steps"): a Trace | From memory toggle
  (prefs.writeMode). The pad is blank; the prompt is the letter's picture, transliteration and
  meaning, and its name is said, not the letter shown. (‹ › moved to the foot, either side of Clear and Check, as
  Cards has its arrows: the user's call.) The top row is one height in both modes (64px × text size;
  the prompt at most two lines, the picture sized before it loads), so switching doesn't shift the
  pad (the user's request). › goes to a random letter (‹ back through
  them). Check fits the drawing, keeping its shape, onto each consonant's ink box (fitTo) and
  scores it against all 44 (writeScore: on, covered, their f1; ink, its area against the letter's):
  - pass: the letter asked for scores 0.80 or more and is within 0.05 of the best;
  - "That looks more like X than Y": another letter wins by more, at 0.85 or more;
  - "Not quite: here's Y" otherwise, or when the drawing is mostly fill (ink over 2× the letter's).
  Calibrated on every consonant drawn in FreeSerif and Noto Serif Thai as stand-ins for other hands:
  all 88 pass; ป or ก drawn for บ lose by about 0.14; 2 of 22 dense random scribbles still pass
  (scribbling isn't what a learner does; real fingers on the phone may want the numbers moved).
  After Check the right letter shows faintly behind the drawing. Look-alike groups are in
  WRITE_LOOKALIKES (the board's and ข/ฃ, ถ/ภ, ฎ/ฏ, ท/ฑ, ม/ฆ, น/ม, ห/ฬ…), kept for messages to come;
  the check itself uses all 44. (Since 2026-12-02 MORE_LOOKALIKES, the Alphabet's Recognition's
  wrong answers: "The Alphabet's Recognition: look-alikes as the wrong answers".) The scores are in the feedback's data-score, for tuning.
- **Loosened** (the user, trying it: "checking is too strict"). A finger wobbles more than the
  simulated tracing: a letter's line is about 19px wide at WRITE_N, and the old reach covered it
  only from a line within about 4px of its middle. Now WRITE_BAND 16 (was 10), WRITE_REACH 12
  (was 6); Trace passes at 60% on and 70% covered (was 75%, 85%); From memory passes at f1 0.65
  (MEMORY_PASS; was 0.80). But at the loose tolerances look-alikes merge (ป drawn for บ passed), so
  From memory tells letters apart at the old, tight ones (TELL_APART: band 10, reach 6; a separate
  `bandTight` per letter): the letter asked for must be within 0.05 of the best match there, and a
  rival scoring 0.8 that beats it by more is named. Recalibrated: all 88 other-font drawings pass,
  ป and ก for บ are still named, 3 of 22 random scribbles pass. Numbers to move again from real use.
- **The head first** (stroke direction, the same day): in both modes, when the first stroke starts
  at the head (single-loop letters) but leaves it within a fifth of the pad's length of line
  (loopFirst: the line goes more than 13% of the pad from the head), a pass adds "Next time, draw
  the little loop first, then the rest". Thai letters start with the head's loop. Tested with a
  stroke straight down from ข's head (the tip) and one circling it first (none).

## The Dictionary in English too (2026-10-14)

The user's design: Thai as before, or English, chosen by an icon switch where the Alphabet's
Letters | Cards is.
- **The switch:** `.dict-switch` (Thai | English: ก and A over their names, as the other switches)
  beside the search box, in `.dict-top`; both 52px tall. The search's placeholder is now "Search
  Thai or English" (it still finds transliterations). prefs.dictLang keeps the choice.
- **English:** an A–Z grid (`LATIN_LETTERS`), and a letter's words listed English first, then Thai and
  the transliteration (the word rows take any column order). `buildEnglishIndex` files each word
  under each of its meanings' headwords: the English split at " / " and "; ", a leading "(…)",
  quote or "…" dropped, "to", "a", "an", "the" skipped, and "1,000 — thousand" under its word.
  So "to have / there is" is under H and T, "to eat" under E; once a letter per word. Sorted by
  headword. About 9,000 filings for the 6,864 words; every letter has some (X 3, Z 6).
- Searching lists English first too in English. The letter dialog's "All N in the Dictionary"
  switches to Thai.

## The Topics section: List, Cards and Reading as one (2026-10-14)

**Settings, to match** (the user's go-ahead, the same day): the Topics category is **List** (the
switch's name and table icon; data-cat stays `wordlists`), and the three are ordered List, Cards,
Reading, as the switch has them. Cards has a line, "These apply to the Alphabet's cards too"
(`.setting-cat-note`: the same engine), and Show first's help says it sets the Dictionary's Thai lists
too. The confirm dialog's "turn this back on" points to Settings → List. No Alphabet or Dictionary
category: their only choices (Classes, Thai | English) are on their pages.

**The home page links to the three sections** (the user's call, the same day: it was linking to the
pages inside them): Topics (across both columns; its rows List, Cards and Reading, List keeping the ⇄
hint), Alphabet and Dictionary, as the tab bar has them. Each opens its section where you last were
(goTo: Topics' last page, the Alphabet's Letters or Cards). The Cards and Reading cards went.

**Words is the Dictionary again** (the user's call, the same day, with Topics named): the tab and
the home card say Dictionary, and the letter dialog's link "All N in the Dictionary ›". (It was
"Words" from 2026-10-12; "Search words" and the like stay, being about words, not the page.)

**Named Topics** (the user's pick from Topics, Learn, Lessons, Practise and Vocab, the same day; it
was "Study" at first): the tab says Topics, with the list icon the topic picker has, and the switch
says **List | Cards | Reading**, List with a small table icon. In the code it's still `study`
(data-view, `.study-switch`, `STUDY_VIEWS`, prefs.studyPage); below, "Study" means this section.


The user's call, after the Alphabet's picker-and-switch: the three pages already share the topic
picker, so they're one section, **Study**, with the same shape. The switch went through three forms
the same day, all the user's calls: labelled buttons in a row of their own under the topic button
(they'd turned down bare icons: "it isn't explicit"); then, to compare, icons beside the topic button
as a Settings choice; then icons with their names under them at the tab bar's 12.5px, which became
the only form (the setting went). It saves a row: the Cards page's card is 499px tall, not 447px, on
a 390px phone.
- **Tabs:** the phone's bar is Home · Study · Alphabet · Words · More; wider screens' tabs are Study ·
  Alphabet · Words. More's list now holds only Settings (and pages to come); Alphabet and Words left
  it for the bar.
- **The switch:** `.study-switch` (Topics | Cards | Reading) beside the topic button, shown on the three
  pages but not on the Alphabet's Cards page; the Alphabet's `.alpha-switch` (Letters | Cards) is
  the same. Each `.seg-btn` holds a `.seg-icon` and a `.seg-label` (the old tab icons; Letters is a
  2 × 2 grid). On a phone the topic button takes what's left (`flex: 1 1 0`, about 187px with
  Study's three), and the switch rules are scoped to `.deck-picker-bar`, or its `.segmented` flex
  rule stretches them. Reading again with a story open closes it (it was the Reading tab's job).
- **Code:** the views are still `wordlist`, `flashcards` and `reading`. The tab is `data-view="study"`;
  `pageNow()` calls the three `study`, so its tab lights; `goTo('study')` opens the one you were last
  on (prefs.studyPage, saved by setView); the home cards go to their pages as before.
- **Wider screens:** the topic button keeps at least 220px and the controls' row wraps, or the switch
  squeezed the topic's name to "C…".

## Alphabet (2026-10-14)

A section of its own, the user's design: the consonants in a grid that opens a letter dialog (with
the pictures), and its own Browse, Recognition and Recall. The user's calls: no "known" marks on
the grid, letter progress apart from word progress, consonants only for now, the loopless font
later (it's already in `fonts/`, NotoSansThai).
- **Where:** More's first row on a phone, a top tab on wider screens (data-view `alphabet`, a line
  ก for its icon). It opens on whichever of its pages you were last on (prefs.alphaPage).
- **Letters | Cards:** a switch beside the topic button (`.alpha-switch`), on both pages: icons with
  their names, as Study's (see Study).
- **Letters** (`#alphabet-section`, renderAlphabet): the 44 letters in `.dict-grid` tiles, ฃ ฅ
  dimmed. Classes (prefs.alphaClasses, colouring them by class with a legend) was removed on
  2026-10-15 (the user's call); the letter dialog still gives each one's class. Since the same day
  a tap says the letter's name and a long press opens its dialog: see the vowels' section below.
- **The letter dialog** (showLetterPop) uses the word dialog's frame (#word-modal: close, Escape,
  backdrop): the letter large (tap: its name), its picture, play; Name, Class, Sound (start and
  final, from the card's note: "Final: -k", "Never a final", "No longer used"), Same sound (other
  letters with the sound, by class colour) and Looks like (the Look-alike Letters board's groups),
  each opening that letter; the note; five words starting with it (the most topics first), each
  opening the word dialog; All N in Words.
- **The cards** are Alphabet in Order's (`script-consonants-all`) with `alpha: true` and `pic`:
  - **Their own progress:** cardKey is `abc:ก`, so their items are apart from the Thai Script
    topics' letter cards; the backup summary counts them as letters.
  - **The Cards engine, swapped:** the Alphabet's Cards page is the Cards page (view
    `flashcards`) with `state.section = 'alphabet'` (stage `data-section`). `useSection` keeps
    each section's engine state (`ENGINE_STATE`: cards, queue, position, mode, direction,
    Recognition's and Recall's streams) while the other's is in, so each keeps its place.
    setView swaps the words' back for anything but the Alphabet's Cards page; answerSeq stays
    global. Mode and direction save as prefs.alphaOrderMode / alphaDirection.
    - **What's the stage's, not the engine's, is redrawn on the swap** (2026-10-20, the user's
      report): the "none of this topic's words are in Cards" message is drawn by renderCard, which
      Recall doesn't use, so it stayed the other section's. The Alphabet on Recall came back from
      Letters with the Topics message over it, and Topics on Recall with nothing in Cards came back
      from the Alphabet blank. `useSection` now calls `renderReviewOnly` whatever the mode. A round
      trip of every mode pair (Alphabet Cards → Letters → Cards, → Topics' Cards → back, and
      Topics' Cards → Letters → back; nothing in Cards and a topic added) found only these two.
  - Every letter is in (no adding to Cards): `reviewOnlyCards` and Recall's `reviewPool` take
    them all, in alphabet order. `ALPHA_SCOPE` is a full scope (decks, cards, deckOf) for
    flashScope; the letters are in `state.cardIndex` under the deck id `alphabet`.
  - **The picture** shows on the card's back (`#card-pic`, Recall's `#review-pic`; showPic).
- **Pictures** (`images/letters/*.svg`, LETTER_PICS): all 44 (ก ข ค ง จ ช ป first, the other 37 the
  same day, at the user's request), drawn by hand as SVG (the user liked the style): viewBox 0 0 400 400, a cream square (#fffaf2), outlines #2b2b2b at
  stroke-width 7 with round caps and joins, flat fills (white, greys, red #e0443a, yellow #f2b632,
  green #86c98a, blue #b9e0ee). Checked by rendering in headless Chromium. Transparent since
  2026-10-14 (the cream square went: the user's pick of four versions tried on the Black, Dark and
  Light panels); on the dark themes a CSS edge in the theme's ink (four zero-blur drop-shadows,
  2px; 1.5px on Write's small prompt) makes each a die-cut sticker so its dark lines show; none on
  Light. Lines in the theme's colour were tried and lost white-filled shapes' edges and the eyes. The buffalo is a head
  from the front: side on, it read as a goat. Others that needed a second go: ฉ's cymbals (a split
  ball, then headphones, before two bowls on a cord), ฐ's pedestal (with a lotus bud it was a
  birthday cake; then a stone plinth, which the user found un-Thai; now a gold Thai lotus base,
  ฐานบัว: slabs, downward and upward lotus-petal bands, a jewelled waist. No Buddha image on it), ฏ's ox goad (a
  spear with a tassel at first; now a long wooden stick with a thin iron spike, bound at the tip,
  and a cord loop: the user picked it over the goad shown prodding a buffalo), and ศ's pavilion (redone at the
  user's request as a Thai sala: an orange-and-green tiled gable with a lower eave tier, a gold
  gable face, gold barge boards with ใบระกา blades, a ช่อฟ้า at the peak and หางหงส์ at the ends, white
  pillars on a raised platform). The people (ฅ ญ ด ท ฒ ณ ษ ย ฑ) are head-and-shoulders
  portraits on one template (the neck runs from inside the head into the shirt, drawn behind both:
  at first it stopped short and the heads floated, the user's report), told apart by what they wear: the soldier's helmet, the novice's
  robe, the hermit's tiger-skin hat, the giant's green face and crown, Montho's crown. The files
  are the source: edit them directly. A new one goes in LETTER_PICS and sw.js's SHELL (now v19),
  so it's offline.
- **Home card** (the user's request, the same day; later the home page became the three sections' cards,
  see The Topics section): the fifth, across both columns on wider screens;
  it opens the Alphabet's last page, as More's row does. No pictures on it (the user's call: it had
  the first five letters' for a moment).
- **Vowels and tones** (the same day; the user's calls: one choice for both pages, at the top as the
  topic picker is elsewhere; tone cards drill reading a syllable's tone; Vowel Symbol Names stays in
  Topics):
  - **Sets** (`ALPHA_SETS`: Consonants, Vowels, Tones; prefs.alphaSet): on the Alphabet's pages the
    topic button shows the set and opens `#alpha-set-menu` under it (toggleAlphaSets; an outside
    tap or Escape closes it). A new set redraws Letters and starts its cards afresh, as a new topic
    does on Cards. Each set is a scope (`alphabet:<set>`) built from Thai Script topics; progress is
    its own: `abc:ก`, `abc:vowels:อา`, `abc:tones:ข้าว`.
  - **Vowels:** Short & Long Vowels and Diphthongs & Special Vowels' 30 cards, in groups
    (`VOWEL_GROUPS`: short/long pairs, then อำ ใอ ไอ เอา, then ฤ ฤๅ), as the boards' tiles
    (sizeTiles, now shared with the boards). The dialog (showVowelPop): sound and length, the
    short or long partner (ใอ/ไอ: same sound), the marks it's written with (`VOWEL_PART_NAMES`,
    each a chip with its glyph that says its name; แ is ไม้หน้า ×2; ◌ึ lists only พินทุ์อิ, as what
    its curl is called couldn't be confirmed), live or dead, and its note.
  - **Tones page** (renderTonesPage): the five tones (toneCurve, the Thai name), the four marks
    (Tone Marks & Symbols' cards), and the tone chart, the word dialog's tone table's way round (the
    user's call): a row per class; columns live, dead short, dead long, then the four marks; each
    cell a Tone Chants syllable and its tone's curve, the tone from tones.js `tableTone`, so it
    can't disagree with the rules. (At first the classes were columns.) A tone's dialog: its curve, The Five Tones'
    description and example, what makes it (the chart's cells), and Read the Tone's words with it.
    A mark's dialog: the tone it gives each class, with the chart's syllable.
  - **Read the Tone** (Thai Script → Tones & Reading, 25 cards, five per tone, across classes,
    marks, live and dead, and leading ห/อ): the Tones set's cards. `english` is "falling tone —
    rice"; the tone checker vouches for each. In Recognition their answers are tones (`answerText`,
    `TONE_ANSWERS`: the right one and two others), the tone read from the transliteration's mark.
  - **The Tones set's cards are many more** (the user's call, the same day: 25 was far too few):
    Read the Tone's 25 first, then every one-syllable word in the topics whose tone follows the
    rules (`addToneDrill`), the most used (topics and stories holding it) first, about 1,860 in
    all. A word only in Thai Script's topics is left out, and so is any whose toneBreakdown is an
    exception (the loanwords and the like in tone_exceptions.txt), which would teach a wrong rule.
    Each card: "falling tone — rice", and a note made from the breakdown (`toneReason`: "High
    class + ไม้โท: falling."). The words have their Thai audio already; the "… tone — …" English has
    none (only an English → Thai card would want it). Built the first time the set is used
    (alphaScope), about 0.1 s in Chromium, not at startup. A tone's dialog lists only its first
    eight.
  - minmax(0, 1fr) columns keep the five tone tiles inside 320px; the chart is at most 640px wide.

## Menus with the text size (2026-12-04)

The user, on Largest: Settings' text "is larger than elsewhere… do we have enough space to make the
menu text the same size?" Neither menu followed Text size (mobile.css); now both do.
- **More:** `max(17px, 16px × --fs)`, as Settings' rows: 20.8px at Largest. Six rows grow from 52 to
  about 58px; at 390 × 664 there were about 280px spare above the panel.
- **The tab bar's labels:** `clamp(12.5px, 12.5px × --fs, 16px)`: 12.5 at Normal and below, 14.4 at
  Larger, 16 at Largest. Settings' 20.8 doesn't fit five tabs of 76px (390 wide). **Vocabulary
  became Vocab** on the bar (the user's call): 79px at 16px, where Phrases and Stories are the
  widest now. Its page and Settings keep "Vocabulary".
- Checked headless (`learnthai-shots-out/menu_size_check.py`): every text size at 390 × 664 and
  430 × 932, each label inside its tab, icon and label inside the bar, More on screen above the bar
  on one line each and Settings' size from Larger up.
- **The rest of the fixed text** (the same day, the user: "the little icons saying List and Flashcards,
  the 'Select into list', 'Read all' buttons… are they blocked by text being too long?"). Not blocked:
  fixed in px on a phone. Found with `learnthai-shots-out/fixed_text_probe.py` (every page at
  Normal and Largest, each text whose size didn't change). Now with Text size (mobile.css): the
  everyday buttons (`.ghost`, and `.list-actions .ghost`, which held Stories' row and Vocabulary's
  lists at 16px), the topic picker, the picker bar's and Time's switches, the Alphabet's hint and
  Progress's legend. **The List / Flashcards switch's labels stop at 14px** (Larger's): at Largest
  the Alphabet's three-part switch cut its topic to "Con…" at 390 wide. Checked with
  `fixed_text_fit.py`: nothing clipped, the pinned row still 76px, and the topic picker keeps about
  the room it has at Normal (a long topic name was already cut there). Left: the big letters and
  numbers (already large), chevrons, and "of everyday Thai" (sized from Home's big percentage).
- **The dialogs** (the same day, the user: "do the same for the dialogs too"). Most already followed
  Text size. `learnthai-shots-out/dialog_text_probe.py` opens each (a word, a story and its Listen,
  a classifier, a letter, a Vocabulary list, the topic picker, sync, a confirm, and Flashcards) at
  Normal and Largest and lists what didn't change; `--fit` screenshots them at Largest and flags
  anything clipped (none). Now with it (mobile.css): the word dialog's I know this word, the topic
  picker's Topics / My Words, a card's 1 / 25 (to 16px, in its 28px badge), and a confirm's buttons
  and Change. **A confirm's buttons wrap** to a second row when two don't fit across (Reset all
  progress at Largest). Left: ✕, carets, ‹ ›, and the big letters and card Thai (sized already).
- **The buttons' icons with them** (the same day, the user's screenshot: "the bookmark is different sizes
  in select into and add all to list buttons"). Select into's bookmark was 18px fixed; Add all's and
  Read all's were em-sized on Words and Phrases, and all three 18px fixed on Stories and Classifiers.
  Now all 1.125em (18px at 16, 23px at Largest; `flex: none`, as Stories' Select into's was squeezed
  to 20). `learnthai-shots-out/icon_probe.py` measures them; at 390 wide and Largest, Select into
  list fits its half with about 9px to spare.
- **Flashcards is Cards again** (the same day, the user: "Flashcards is too long - let's change back to
  Cards across the app"): the List | Cards switches (Words, Phrases, Alphabet, Classifiers), Settings'
  Lists & Cards and its Cards part, and Progress's notes and panel. Code names (`flashcards`) stay.
  It gave the topic picker its room back: at Largest, 390 wide, Words' shows 172px of its topic
  (142 with Flashcards), the Alphabet's all of Consonants. The switch labels keep their 14px cap:
  without it (16.25px) Consonants was cut again.
- **Select into list and Add all to list wrap** (the same day, the user: "'Select into list' is too long…
  how about letting the text wrap like it does on the same buttons in the vocab section"). They were
  `nowrap`; on a phone they now wrap to two lines when they don't fit, the icon at the left and the
  words centred, as Vocabulary's and Stories' (Words' and Phrases' made inline-flex for it, and the
  pair stretched to one height; Add all's All in list keeps its grid). At Largest, 390 wide, Select
  into list wraps on Words, Phrases, Stories and Classifiers, and Stories' and Classifiers' Add all
  too. Checked with `learnthai-shots-out/wrap_btn_probe.py`, also forced to --fs 1.6: nothing spills.
  Vocabulary's Phrases from your words buttons and switch follow Text size now too (16 and 15px).
- **Vocabulary's pages' heads and switches** (the same day, the user: "Vocab section text seems small… make
  the '< Done' button and small title use the same back icon and title size as the Settings page does,
  but allow word wrap… make the 'All words known' text bigger"). Phrases from your words, Stories from
  your words and a run: ‹ Done is Settings' round back button (`.modal-back`, labelled Done), the
  title a dialog's h2 (18px × Text size, bold) and wrapping, a run's count with Text size. The
  switches (All words known / One word short / Two words short; Ready / Almost) are 16px × Text size,
  as the buttons under them, the count on its own line (`.seg-kind-name`, `.seg-kind-count`), 4px a
  side so Two words short takes two lines, not three, at Largest. The rest of the section already
  followed Text size (`learnthai-shots-out/vocab_text_probe.py`, with 400 words known).
- **A list's dialog's buttons** (the same day, the user's screenshot at Larger: "the buttons are smushed
  up"): Go through again (Didn't know · n, All · n) and Select into / Add all were `nowrap` with 6px a
  side, set when they were 16px; with Text size the words ran past the edges and Didn't know's icon
  out of its box. They wrap now (`.vocab-actions .vocab-again`, mobile.css), the icon 1.125em and
  0.35em from the words, and each count held to its word with no-break spaces, so a wrap gives
  "Didn't / know · 299", not a lone "· 299". Normal stays one line. The same buttons end a run.
  Checked with `learnthai-shots-out/vocab_pop_probe.py` (300 words known, 300 not): nothing spills.

## Phone tab bar (2026-10-12, experiment, branch `2026-10-12-bottom-tabs`)

With Dictionary, the four tabs, Home and ⚙ no longer fit across a phone. On a phone (mobile.css)
the tabs are now a bar along the bottom, as in an iPhone app: Home, Topics, Flashcards, Reading and
Dictionary, each a line icon over its name, the current one in the accent colour.
- **Markup:** one set of tabs. The icons (`.tab-svg`) and the Home tab (`.tab-home`) are hidden on
  wider screens, so desktop is unchanged.
- **No top bar on a phone** (the user's call, the same day). For a while it showed Learn Thai and
  ⚙ on Home only; then **Settings was the bar's sixth item** (until More, 2026-10-14) (`#tab-settings`, a gear), opening the
  settings as ⚙ does rather than a page. It's a `.tab` without `data-view`, so `els.tabs` leaves it
  out. Six items get 61–70px each on 375–430px phones.
- **More is hidden again, Settings back on the bar** (2026-10-14, later the same day, the user's
  call: "we don't need More right now", keeping the parts for when it's needed). The bar is Home ·
  Topics · Alphabet · Dictionary · Settings; `#tab-settings` opens the settings and is lit while
  they're open. `#tab-more` has `hidden` (mobile.css `.tab-more[hidden]`), and its list, styles and
  code are as below. To bring it back: take away `hidden`, and put Settings back in its list in
  place of `#tab-settings` (or leave both).
- **More** (2026-10-14, the user's call, so new pages fit; this replaced Words and Settings in
  the bar). The bar is Home, Topics, Cards, Reading and More, the first four always there. More
  (`#tab-more`, a circle with three dots) opens `#more-menu`, a list just above the bar of the pages
  without a tab: Words, then Settings.
  - **Adding a page:** another `.more-item` in index.html, with `data-view` (a page, as the tabs
    have) or `data-action` (Settings, which is the settings dialog). `MORE_VIEWS` comes from the
    markup, so More lights for a new page with no code change.
  - **Lit:** More is in the accent colour while its list is open (the page's tab dims then, as it
    does under Settings: `html.more-open`), or one of its pages is showing (`.current`, or
    `html.settings-open`). The list marks the page you're on (`aria-current`).
  - **Closing:** tapping the dim, More again, another tab or a row, or Escape. Arrow keys move
    between rows. It closes too if the window widens past the phone layout.
  - **Layering:** the list is outside the header, at z-index 105, so it opens over the Settings
    page (a modal, 100); it stops at the bar, as Settings does, so the bar stays in reach.
  - Words' tab is still in the markup, hidden in mobile.css: wider screens keep Words as a tab and
    ⚙ for Settings, and More is hidden there. Five tabs give 62px each at 320px and 76px at 390px,
    so the 320px font-size step went.
- **The tabs say Cards and Words** for the Flashcards and Dictionary pages (the user's call, the
  same day; the home cards too, and the Topics card's "practise it in Cards"; then everything the
  user sees, the same day: toasts, ⇄ tooltips, Add all to Cards, the confirm dialogs, the empty
  Cards page, the topic picker, Settings' Cards category and help, Clear Cards, the backup summary
  and the screen-reader labels, "Search words" among them). The code's names (`flashcards`,
  `dictionary`, `reviewWords`) and saved data are unchanged. Their text went up a little: 11px to
  12.5px on a phone (11.5px at 320px, where Settings, now the longest at 45px, has 52px), 16px to
  17px on wider screens. The top bar is emptied rather than hidden, since the tab bar is inside it,
  and the body pads its top by the status bar's safe area.
- **Settings is a page on a phone** (the user's request, the same day), a dialog on wider screens.
  It's still the settings modal, styled in mobile.css: it stops at the tab bar instead of covering
  it, Settings is lit there in place of the page's tab (`html.settings-open`), and there's no ✕
  and no Settings heading (the search is at the top). Its search box matches the Dictionary's
  in place, size and shape, so it doesn't shift going between the two (the user's report).
- **Each settings category has a line icon** in the label's colour (the user's request, the same
  day; phone and desktop): Display a T, Audio the speaker, Topics, Reading and Flashcards the
  pages' icons, App a phone, Reset an undo arrow.
- **Settings as a list** (Display and Reading first, then the rest the same day: the user found
  the opened categories messy, with a bordered box a setting, long help and mixed layouts).
  `.setting-list` wraps a category's groups in one rounded panel, a row a setting (each
  `.setting-group` holds one, so search hides a row at a time) with thin lines between, as in the
  iPhone's Settings:
  - A dropdown's row is the dropdown (`appearance: none`), the whole width, its value on the right
    with a ⌄, the setting's name laid over its left with `pointer-events: none`, so a tap anywhere
    on the row opens it.
  - An on/off is a switch (a checkbox, `appearance: none`, its knob a radial-gradient background
    that slides), the row its label. The checkbox's own repeat of the name went.
  - Help is one short line under the row, or none (Theme's options say it). Reading's "Read all"
    subhead went (Say the title and Loop are for Read too).
  - A number is a small box on the right of its row.
  - An action is a button under its row's help, side by side with the others (`.setting-action`,
    red if it deletes): Download all audio, Install app, Export and Load. They were rows at first,
    which didn't look like buttons (the user's call). The Resets (four since Start over) are red rows
    (`.setting-button`) with their help under them. The ids are unchanged.
  - Where a category has more than one list, a small heading sits over each
    (`.setting-list-head`: Topics' Read all; Flashcards' Recognition and Scheduling; App's About).
    Search hides a list with no matches, and its heading (`filterSettings`).
  - Spelling's explanation is behind a tap (`.setting-more`: "ⓘ How each spells เรียน"). Its
    choices are now Vowels whole, As written and School method, and Voice's Recorded and Browser,
    so the values fit on a 320px phone.
  - The recording counts (they were Voice's help) and Launch time are in App → About
    (`recordingsText`, `launchTimingText`).
  - Category headings are in normal capitals now, all of them.
  - The old box layout's CSS went (`.setting-subhead`, `.setting-group.danger`, `.danger-btn`,
    `.setting-actions`' flex row).
  Any tab leaves it (`closeSettings` in the tabs' click handler), for that tab's page, or the page
  under it if that's the one tapped.
- **Fixed inside the top bar:** the bar is `position: fixed` but still inside `.topbar`. On phones
  the top bar is opaque with no `backdrop-filter`, because a backdrop-filter would make the top bar
  the bar's containing block and pin it there.
- **Safe areas:** the viewport has `viewport-fit=cover`, so the bar can pad itself clear of the
  home indicator (`env(safe-area-inset-bottom)`). The body pads its sides by the side insets so an
  iPhone on its side keeps the page clear of the notch.
- **Room:** the body pads its bottom by the bar (`--tabbar-h`, 56px), and toasts and the update
  bar sit above it. Modals (the word dialog's sheet) cover it.
- **The icons are the pages' icons everywhere** (the user's request, the same day): the home
  cards' titles (were 📋 📖 📰 📕) and the topic button (was 📖, or 📚 for a category or
  Everything) use the same line icons, in the accent colour. The topic button shows Topics' list
  for a topic and a folder for a category or Everything. One stroke style, `.page-icon`; the paths
  are inline in index.html and in `PAGE_ICONS` (app.js) for the topic button.
- **Wider screens too** (the user's request, the same day): the top bar's Home is the Home icon
  (it was the word), in the accent colour, and each tab has its icon, small (18px), left of its
  name. Under 700px wide the tab icons go, or ⚙ was pushed off the screen at 601–670px.
- Checked at 390, 320 and 1280px wide in Chromium; not yet on an iPhone.

## The top row pinned on a phone (2026-10-14)

The user: on a phone the top menu should stay in place as the page scrolls, like the tab bar, on
Topics, the Alphabet and the Dictionary, as Settings' search already does. mobile.css only;
desktop measured identical before and after (1280px: every control's box the same).
- **Markup:** the topic button, the Alphabet's set menu and the page switches are in `.section-bar`,
  the page's other controls (Cards' direction and mode, List's Add all and Read all, Reading's Read
  all) in `.bar-rest`, both inside `.deck-picker-bar`. Elsewhere both are `display: contents`, so the
  bar is the one flex row it was. A sticky box stays only while its parent is on screen, so on a
  phone `.deck-picker-bar` is `display: contents` too and `.section-bar`'s parent is the stage.
- **Pinned:** `.section-bar` and the Dictionary's `.dict-top` are `position: sticky; top: 0`. They
  take the stage's 12px top padding and its gutters (negative margins), so the button and search
  sit at 12–64px as before (the search where Settings' is). `.bar-rest` scrolls away; its rows get
  12px below each (none when all are hidden). The second row is 12px under the first (was 8px).
- **Background:** clear at rest, so the page's top glow shows no edge; once the page scrolls,
  `html.scrolled` (a passive scroll listener in app.js) gives them `--bg` and a hairline, as the tab
  bar has at the foot. The glow is `background-attachment: fixed`, which iOS Safari ignores, so a
  gradient on the bar couldn't be matched.
- **Scrolling to things:** `html { scroll-padding }` keeps rows the browser scrolls to (Reading's
  read-along, `block: 'nearest'`) out from under the pinned row (88px) and the tab bar.
  scrollToReading counts `.section-bar`'s height with `.topbar`'s (each 0 where the other is used).
- **Settings' search as tall as the Dictionary's** (the user, the same day): the Dictionary's
  stretches to its Thai | English switch (52px); Settings' was 48px (50px at text size 2). Now
  `min-height: 52px` on a phone, so going between the two pages doesn't shift it.
  And no line under it (the user's call): `.modal-search`'s border is off for the Settings page on
  a phone, as the Dictionary's search has none; the dialog on wider screens keeps it. Then (the
  user's call) the line comes back once the list scrolls under it, as on the other pages: Settings
  scrolls in its own box (`.modal-body`), so markSettingsScrolled sets `#settings-modal.scrolled`
  from its scroll, and openSettings (which scrolls it to the top) clears it.
- **The word and letter dialog between the bars** (the user, the same day: it shouldn't cover the
  top and bottom menus). On a phone `#word-modal` runs from the pinned row's foot to the tab bar:
  showWordModal (its three openers) sets `--modal-top` from the visible `.section-bar` / `.dict-top`
  (76px; 0 with none), mobile.css its `top` and `bottom`; the backdrop dims only the page between.
  A tap on either bar closes it, then does what it does (a pointerdown listener, captured, so a
  tapped search box keeps the focus hideWordPop would give back). `html.modal-open body` is
  `overflow: clip` on a phone, not `hidden`: `hidden` made body a scroll box, the pinned row stuck
  to it, and on a scrolled page it was gone from above the dialog. html's `hidden` still locks the
  page. The deck picker and Settings still cover the page as before.
  Then a page, not a sheet (the user's calls: not a fan of the yellow curved edge, then no grey
  line either, the page's background): it fills the room between the bars in `--bg`, with no
  border, as Settings does. Desktop's dialog keeps its accent border.
- Checked at 390px on List, Cards, Reading, Letters, Write, the Dictionary's grid and a letter's
  list, at rest and scrolled, at text sizes 1 and 2 (the row is 76px at both); the Alphabet's set
  menu opens under it while scrolled; Cards and Write still fit without scrolling.

## Dictionary (2026-10-12, experiment, branch `2026-10-12-dictionary`)

The user wanted a dictionary as a top-level feature: a Dictionary tab (fitting the tabs on a phone
is for later).
- **Home** has a Dictionary card too. With four cards they make a 2 × 2 grid: Reading no longer
  spans both columns, and `.home-card-wide` went. Phones still show one column.
- **The way in:** a search box over a grid of the 44 letters, ก to ฮ, square tiles with just the
  letter (its name word and word count went the same day, the user's call; they're in the tooltip),
  44px (34px at first; the user asked for larger), no larger at Larger text so ฐ's tail stays in.
  Letters with no words (ฃ ฅ ฏ ฑ ษ ฬ) are greyed out.
- **A letter** lists its words. **The search** (the topic picker's `wordSearch`, now with a limit and
  a filter) lists up to 200 matches: Thai, English or rough transliteration. ‹ All letters and
  ✕ Clear search go back.
- **The table is the Topics page's**, rows and all. Its row builder became `wordRow(c, cols, added)`
  and its columns `wordlistColumns()`; both pages use them. So the rows have the word dialog from
  the Thai, transliteration and English, the note, and the add / spell / play buttons.
- **The words:** every word card in the topics, one row per card key, leaving out Thai Script's
  spelling examples and the stories' copies. Phrases are left out too (the user's call, the same
  day; `isPhrase`): cards listing their `words`, or written with a space (a doubled word like
  จริง ๆ stays). Compounds such as ข้าวเหนียว have no `words`, so they stay. That's about 7,100. They're in Thai dictionary order
  (`Intl.Collator('th')`, which files เ แ โ ใ ไ words under their consonant: เกิด under ก). ฤ and ฦ
  words file under ร and ล.

## Reading list as an accordion (2026-10-12, experiment, branch `2026-10-12-reading-accordion`)

The user wanted to see stories open in place on the Reading page, not on a page of their own with a
Back to Stories button.
- **The list:** each story is a row (`.reading-entry`) with its title button, which has
  `aria-expanded` and a › that turns when it's open.
- **Opening one:** `openReading` → `placeReader` moves the single `#reader` (the toggles and lines)
  under that title, joined to it with the accent border, and closes the story open before.
  - Tapped in the list, the page doesn't move: the title stays where it was on screen, even when a
    story open above it closes (the user's call, the same day; at first it scrolled the title to
    the top).
  - From a search result, the title is brought to the top under the sticky bar (`scrollToReading`).
    Read / Read all only scroll as much as keeps the title, then each line, on screen (`nearest`).
    At first they brought each story's title to the top, which the user didn't want.
- **Closing:** the open title again (`closeReading`), or the Reading tab, closes it.
- **From a search result:** a story that isn't one of the topic's is put first in the list, open,
  with the word lit as before.
- **Removed:** the separate passage page (`#reading-passage`, its heading and description) and
  `#reading-back`.
- **Read** (the user's request, same day) reads just the open story, the same way. It sits in the
  open story's title row, left of the › (`placeReader` moves it there; the row is a `.reading-head`
  around the title button, since a button can't hold another). It was beside Read all at first,
  greyed out with no story open. Both are `readStories(button)`; the other button stops a
  run and starts its own.
- **Read all** (`readStories`, the user's request, same day): a button where Topics has its
  Read all, in the same style (`.read-aloud`); on a phone it sits right-aligned under the topic
  button.
  - It opens each story in the list in turn, from the open one (or the first). It says the story's
    English title (its row lit; the titles are recorded with the English voice, gen_audio, keyed
    under `en`; Settings → Reading → Say the title, `readStoryTitles`, on by default, turns it off),
    then its lines one by one: the sentence recordings, 0.6 s apart, with 1.5 s
    between stories.
  - The line being read is lit (`.reader-line.now-playing`) and kept in view.
  - **Loop** (Settings → Reading, `readStoriesLoop`, on by default; the user's request, same day):
    when a run finishes it starts again. Read plays the same story, and Read all goes back to the
    first story.
  - **Pausing it** (the user's requests, same day): pressing the running button (❚❚ Pause), or
    opening a word's dialog, pauses the run (`pauseReadStories`). The button shows ▶ Paused (dashed
    accent border), the line or title stays lit, and pressing it carries on from that line
    (`readStories(btn, from)`, with the place kept in `storyReading.at`). The other button ends the
    pause and starts its own. (The running button showed ■ Stop and stopped, at first.)
  - **Stopping it:** leaving the page; changing topic; opening or closing a story by hand
    (the Reading tab too); or pressing a line's speaker. Each of these ends a pause too. The speaker matters on a
    phone, where the button scrolls out of view.
- **The toggles** (Transliteration, English, Word gaps) stay at the top of the open story. Moving
  them into the controls bar, between the topic button and Read, was tried the same day and taken
  back: it looked poor, and on a phone it took a third row of controls.
- **The word being said lights up** (the user's request, same day) as a sentence plays, from its
  own speaker, Read or Read all (`lightSpokenWord`, called from `tickPlayback` each frame).
  - **Timings:** they're the voice's own word boundaries. `tools/word_timings.py` asks edge-tts for
    each sentence again with `boundary='WordBoundary'` and writes `data/audio/timings.json`
    (`{sentence: [c, start ms, end ms, …]}`; c is the word's place in the sentence as said).
    - The new clip matches the stored one in length but not byte for byte (the same speech,
      encoded a little differently). So the stored clip is kept unless its length differs; then
      the new one replaces it, and the timings fit it exactly.
    - Re-runs do only the sentences without timings, so run it after adding stories.
  - **Lighting:** the voice's words are finer than the passage's (ผู้ก่อการร้าย comes as
    ผู้ ก่อ การ ร้าย). Each one lights the passage word it falls in (`renderReader` puts each word's
    place in the sentence on its span as `data-c0`/`c1`), from its start until the next word's.
    The light is `.rw.speaking`.
  - **Loading:** `loadWordTimings` fetches the file with the Reading page; it's in the service
    worker's shell. A sentence without timings plays unlit.
- **Rows, the same day:** the ✓ and the level went from the rows (the user's call), so a row is
  the title, the description and the ›. Nothing records opened stories any more (`readingDone`).

## Story tools (2026-10-11), `tools/stories.py`

**Why:** until 2026-10-11 the stories were built by `build_reading.py` and its source modules
(`stories_*.py`, `review_fixes.py`, `phrase_splits.json`, `split_senses.py`) in a session scratchpad,
which was lost. The scratchpad tools named in the sections below are gone. `decks.json` already held
every story in full, so the replacement works on it alone, and lives in the repo.

**Data:**
- A story is a topic with a `passage` (category Reading; group Little Stories, Easy, Medium or
  Harder). A line's `th` splits its words with `|`; spaces separate runs; `word:` is a speaker
  label; `_` is a space inside a word.
- Every Thai word is a card in the story's `cards`, a copy of a topic card without `partners`.
  Digits and symbols need none. One card per word in a story, since the reader looks them up by
  their Thai.
- A phrase card (with `words`) is split into its words in the passage, and the story keeps the
  phrase card and each word's card.
- A word's sense in a story is just the card the story holds.

**Commands** (`python3 -u tools/stories.py …`):
- **`check`**: every Thai word has a card, every card is in the passage (a phrase through its
  words), every card matches its topic card, and sizes and groups are right.
- **`sync`**: story copies are refreshed from topic cards after topic edits. A card whose
  English changed is matched by its Thai when that's unambiguous.
- **`add FILE`**: adds or replaces stories from a JSON list (`id`, `group`, `name`,
  `description`, `lines: [[th, en]…]`, `picks: {thai: english}`).
  - A word with several cards takes its pick, else the one it already has in this story, else the
    sense other stories use most. It says which, so you can pin another. Thai Script spelling
    examples are used only when there's nothing else.
  - A word with no card is an error: add it to a topic first.
  - New stories go at the end of their group.
- **`export ID…`**: stories as `add` source, phrases joined up again and every word pinned. To
  edit a story, export it, change the lines, and add it back. All 1,307 stories round-trip
  through export and add unchanged.
- **`coverage [--list N]`**: the share of topic cards (outside Thai Script) in a story (99.68%),
  and topics with fewer than 5 stories by the app's rule (`storiesFor`; 0).
- **`show ID`**: a story's lines and its cards.

`tools/decks_io.py` writes decks.json in the hand-written layout, byte for byte, so small changes
leave small diffs. Run the audit, then `node tools/spelling.mjs --write` and
`python3 -u tools/gen_audio.py` after adding stories (each line gets a recording).

## Tone Chants (2026-10-11), `script-tone-chants`

The user asked whether there's a canonical way to memorise the tone table. There is: Thai schools'
ผันวรรณยุกต์, which runs one syllable through every tone mark, class by class, as a chant. The new
topic Tone Chants (Thai Script → Tones & Reading, after Tone Rules) has 15 cards, each a whole chant or line
with its recording. The tone check in the audit and the Tones panel both read them syllable by
syllable.
- **Live chants:** กา ก่า ก้า ก๊า ก๋า; ปา ป่า ป้า ป๊า ป๋า (five real words); ขา ข่า ข้า; คา ค่า ค้า.
- **What schools teach with the chants** (the user asked how children learn live, dead, short and
  long; added the same day):
  - the line อักษรกลางผันได้ห้าเสียง อักษรสูงและอักษรต่ำผันได้สามเสียง;
  - พื้นเสียง, the base tone, with one line per class: อักษรกลาง คำเป็นเสียงสามัญ คำตายเสียงเอก, and so on;
  - the recited definitions of คำเป็น and คำตาย, by vowel length and the final-consonant families
    (แม่ ก กา; แม่กง กม เกย เกอว กน; แม่กก กด กบ).
  - `spell.js` learned เ-อ before a final ว (เกอว, as in แม่เกอว) so these read syllable by syllable.
    Three more cards now have a school spelling, and none lost one.
- **Dead, with marks:** จะ จ้ะ จ๊ะ.
- **Down the columns** (the user's request, same day): one sound with a mid, a high and a low
  letter. กา ขา คา is live, กัด ขัด คัด dead and short, ตาก ถาก ทาก dead and long; all are real
  words. They replaced the dead examples ขับ ผัก สุด and นก นาก.
- **Topic `about`:** the four rules learners add on top of the chants (mid class is the
  reference; high class rises unmarked; low class is one step higher; dead and unmarked is low,
  except low class), and that ข and ค fill each other's gaps.

Tone Rules' description points to the new topic.

## Film & TV Talk (2026-10-11), Spoken Thai

**Why:** the user met กังวลใจ in a film and found it missing ("it doesn't seem like complicated
vocab"). Core Words had ranked missing words by frequency across subtitle, written and textbook
Thai at once, which ranked words common mainly in speech low. Ranked by the film-subtitle list
alone (`research/freq/subs_words.tsv`, OpenSubtitles), the 600 commonest missing words were mostly
foreign-name fragments, plus about 120 everyday words.

**Added:**
- กังวลใจ, in ใจ Words: Feelings.
- 119 cards in five new topics, group Film & TV Talk (category Spoken Thai):
  - **Everyday Lines:** สุดยอด, อรุณสวัสดิ์, ยินดีต้อนรับ, เอาเลย, ไม่เชิง, เข้าท่า, ชะมัด, เถอะน่า…
  - **Feelings & Trust:** เชื่อใจ, เปลี่ยนใจ, ให้อภัย, ความหวัง, โดดเดี่ยว, เหลือเชื่อ…
  - **Crime & Danger:** แก้แค้น, หักหลัง, ข่าวลือ, สายลับ, เบาะแส, รอดชีวิต…
  - **Magic, Heroes & Legends:** แม่มด, คาถา, อัศวิน, นางฟ้า, โชคชะตา, หุ่นยนต์…
  - **People, Work & Life:** คู่หู, ขับรถ, งานแต่ง, ผู้เชี่ยวชาญ, หม่อมฉัน, เพคะ…
- Six more in Core topics: แม้กระทั่ง, ตราบใด, เยอะแยะ, อย่างเช่น, ย้อนกลับ, มุ่งหน้า.

**Stories:** 17 new ones, written with `tools/stories.py add`, so every new card is in a story. They
include a spy thriller, a hostage siege, a fairy tale, a movie night, a first day at work, a
reunion, a palace drama, a driving lesson and a vampire in the village. The two topics that fell
short of 5 stories got one more each that uses both. Coverage stayed at 99.68%, and every topic
has at least 5 stories.

**Left out:**
- foreign names and their fragments (ซา, จอห์น…);
- misspellings (มั๊ย, เป้น, งัย);
- words already carded in a longer phrase, which deserve their own cards later: ยินดีต้อนรับ,
  ขอตัว and ลองดู were added, but more remain;
- place names.

The next 300 or so missing subtitle words, down to rank about 6,000, are still to check.

## Missing cards and card fixes (2026-10-11)

The user asked for the cards the Core Words agents had found missing, and the card issues the
2026-10-09 story review had left open (the user's memory note).

**Added** (each used in a story, eight new ones written with `stories.py add`):
- เวทมนตร์ "magic, sorcery", ความเชื่อ "belief; superstition", มิตรภาพ, ลุกลาม;
- แต่ "nothing but, only", คำ as the classifier for mouthfuls, ตน for giants, ghosts and holy beings;
- ท่อ "pipe", ปั๊มน้ำ, สูบ "to pump", รก "placenta", ของโปรด, พวงกุญแจ, ขน "to carry, haul";
- ตอบโต้, สวน "to counter (a punch)", คู่ต่อสู้, พลเรือเอก (phon-lá-rʉa-èek), พริกน้ำส้ม, นะคะ;
- ล้ม "to fall over" in Everyday Actions: Moving About. Before, it was only a Tone Pairs card, in
  Thai Script.

The new stories are The Burst Pipe, Ten Years Later, The Giant's Spell, Grandma's Noodles, The
Keyring Stall, The Placenta Tree, Fire at the Navy Building and The Counter-Punch.

**Fixed:**
- **Glosses:**
  - เมื่อ is now "when, at the time (past or future)" and "when (past or future)".
  - จ๊ะ is now "soft, sweet particle (women; anyone to a child)".
  - จ่าย has a note for งดจ่ายน้ำ.
- **ฉัน phrase cards** now note what a man says (ผมต้องการติดต่อสถานทูต…). The Tourist Robbed's
  tourist, who said them with ครับ, is now a woman.
- **ตรงไหนเจ็บ** became เจ็บตรงไหน, the usual order, in its two stories as well.
- **Story lines:**
  - Bargaining at the Market: shirts are หลายตัว, not หลายอัน.
  - The New Neighbour: no longer asks a stranger สบายดีไหม.
  - I'm Not Angry: the line is now hers, so the woman says ไม่ใช่ของฉัน.
- **Already fixed by earlier work:** ใจง่าย's and ร่าน's notes, เจาะยาง's literal sense, ขวา
  "right", ประจำ, สำรอง.

## Reading practice (2026-10-08)

**Status:** kept and committed ("we'll keep reading although we will need to reshape and clean
it up"). The page's layout and shape are still to be reworked. It began as an uncommitted
experiment, since the user wanted to see it before deciding ("I am not sure of this").
- **First version:** passages were topics shown on the Topics page.
- **The user's verdict:** they liked the features but not the place ("too different from the other
  wordlists").
- **Now:** a **Reading page** of its own, reached from a third Home card (option A).
- **Then a tab too,** at the user's request: Topics | Flashcards | Reading. To make room, the top
  bar's title, which is the Home button, now says **Home** instead of "Learn Thai" (the user's
  suggestion; the page title is still Learn Thai). Tapping Reading's tab with a passage open goes
  back to the list.

In decks.json the passages are still topics, in a **Reading** category after Grammar, with groups
Little Stories, Easy, Medium and Harder, so their words work in Flashcards and search like any
card.

**Little Stories** (8, added after the user asked for "cat sat on the mat style" stories) are made
up for a first read. Each is 6 short lines that repeat and build, using words the app already has
plus 6 new ones (แดง, เหลือง, ออกไข่, ตะกร้า, ว่าย, หอม "smells good"):
- The Cat on the Mat
- The Tiger in a Shirt (เสือ / เสื้อ / เสื่อ)
- The Dog and the Horse (หมา / ม้า / มา)
- The Hen and the Egg
- Grandma Goes to Market
- It's Raining
- The Little Fish
- Dad's Fried Rice

**15 more Little Stories** came the same day, at the same level but with new vocabulary (the user:
"don't worry about how the page looks for now"). That's 23 in all.
- **The stories:**
  - My Family
  - The Big Elephant
  - Off to School (the morning routine)
  - I'm Not Well
  - At the Beach
  - Songkran
  - Where's the Cat? (under, on, in)
  - Which Shirt? (colours, and ตัว for clothes)
  - Five Little Ducks (counting)
  - The Bus
  - A Birthday
  - The Mango Tree
  - At the Temple
  - Grandma on the Phone
  - Night Time
- **16 new words:** กล่อง, ก๊าบ, ไข้, ครัว, ชุดนักเรียน, ดีกว่า, ปืนฉีดน้ำ, ฟ้า, ราตรีสวัสดิ์,
  วาดรูป, สว่าง, สุก, สุขสันต์, พร "blessing", มืด "dark", ดัง "to ring (a phone)".
- **Watch for spelling-example cards.** พร and มืด only had Thai Script example glosses ("a lone
  r after a consonant reads ɔɔn"), which the builder had picked as the only card. Check
  `build_reading.py`'s choices for that when adding passages.
- ตัว uses the classifier gloss where it counts things (shirts, ducks, a hen), and "body" for
  ตัวเล็ก / ตัวใหญ่.

**Sources for more**, noted for later at the user's request:
- **[StoryWeaver](https://storyweaver.org.in/en/stories?language=Thai)** (Pratham Books): about 255 Thai children's stories, all CC BY 4.0, levels 1–4.
- **[Bloom Library](https://bloomlibrary.org/language:th)** (SIL): about 347 Thai books, mostly Creative Commons, licence per book.

The catches:
- each story needs an attribution line (author, illustrator, translator, licence, link);
- they're picture books, so the text can lean on the pictures;
- translation quality varies;
- each needs word breaks marked, and cards for new words.

The plan was to try a few StoryWeaver Level 1 stories once the format proved itself.

The other ten passages:
- Easy: Signs Around Town, A Café Menu, A Text from a Friend.
- Medium: At the Market, Asking the Way, Today's Weather.
- Harder: My Morning, A Trip to Chiang Mai, Notice: Water Cut, Homework Piles Up (which ends on
  the idiom ดินพอกหางหมู).

- **Data:** a topic's `passage` is lines of `{ th, en }`. In `th`, `|` marks a word break and a
  space is a real space; a trailing `:` makes a speaker's label (ลูกค้า:). The topic's cards are
  its words in reading order: 220 in all. 192 of them reused existing cards, with the meaning picked for the
  passage (เย็น is "cool / cold" on the café menu but "evening" in the text message), and 28 are
  new (ละ "per / each" for กิโลละ, สะดวก, ประกาศ, …).
  - Built by scratchpad `decks/reading_topics.py` + `decks/build_reading.py` (backup
    `decks.backup31.json`).
  - `tools/audit_decks.py` checks passages: the line shape, word-break glitches, and that every
    Thai word is a card in its topic.
- **Audio:** `gen_audio.py` records each sentence whole. It's keyed by `sentence_text()`: the word
  breaks joined and the speaker's label dropped. In app.js that's `sentenceText()`; keep the two
  in step.
- **The Reading page** (view `'reading'`, `#reading-section`, `renderReading`):
  - **The list is per topic** (2026-10-08, the user's design). The page has the topic button, as
    on Topics and Flashcards, sharing the same choice (`state.currentDeckId`). It lists the
    stories that use that topic's words (`storiesFor`; a group or category pools its topics'
    words).
    - **Matching** is automatic: a story qualifies if it uses at least `READING_MIN_MATCH` (2) of
      the words. Very common words (`READING_COMMON`: particles, pronouns, ไป มา มี เป็น ของ ไม่ …)
      don't count, or "Spoken 1–20" would match every story.
    - **Order:** most matched words first, then alphabetical by title (since 2026-10-08, the user's
      call; it was the easier level).
    - **Each story** shows its title and description. On the right there were a ✓ once opened
      (prefs `readingDone`) and its level; both went on 2026-10-12 (the user's call). The matched words were shown as chips at first; the user had them removed.
      The list's "Reading" heading and intro line went too.
    - **There's never a list of every story**, as there will be too many (the user's call). A
      topic with none says "No stories for … yet" and offers "Try all of <category>".
    - **On 2026-10-08:** Food & Eating found 6, Numbers 0–20 found 2, and Farm Animals found 1.
      Greetings & Politeness found none: its stories share just one greeting each once ครับ/ค่ะ
      don't count. That's the case manual picks could fix if needed.
  - **Changing topic** on the Reading page returns to the list (`selectDeck`).
  - **A passage** has "Back to Stories" (a line ← icon, drawn like the other button icons; it was
    "‹ Stories"), its title and description, and the reader.
    - **Back to Stories sits in the controls bar** (`.reading-only`, hidden unless a story is
      open). On desktop it's at the right end, where Topics has Read all: same top and height
      (31px), and the same right edge once you allow for Topics' scrollbar. On the phone the bar
      wraps, so it's on its own row under the topic button. It had a "Words in
    this passage (N)" list (add each to Flashcards, play) and Add all to Flashcards; the user had
    both removed, since the Topics page does that.
  - It remembers the open passage while the app's open (`state.readingId`). The app still starts
    on Home.
  - **Where passages don't appear:**
    - the topic picker (`pickerModel` skips them), so they're not on the Topics page;
    - the start-up topic (`isPassage`).
  - **A search hit** for a word found only in a passage says "Reading: <passage>" and opens it,
    lighting the word (`openReading(id, word)`, `.rw.found`).
  - **Keys:** Flashcards' and Topics' shortcuts (Space, P, arrows) do nothing on the page.
- **The reader** (`renderReader`, `#reader`, on the passage page):
  - a line per sentence, with a play button (a `.row-speak`, so it lights while playing and stops
    when pressed again);
  - each word is a tap target (`.rw`). It plays the word, lights it, and shows a pop-up
    (`#reader-pop`) with its transliteration and meaning, centred under it and kept inside the
    box. A tap elsewhere, a resize, or a toggle closes it.
    - **On the Topics page too** (2026-10-09, the user's request): tapping a row's Thai (`td.col-thai`,
      focusable, Enter/Space too) opens the same pop-up under it.
      - **One shared pop-up:** `#reader-pop` moves into its host, `#reader` or `#wordlist-section`
        (now `position: relative`). It's placed and clamped there (`showWordPop`, `placeWordPop`,
        `hideWordPop`, formerly `showReaderWord` and friends).
      - **Table redraws:** adding the word to Flashcards from the pop-up redraws the table
        (`setInReview` → `renderWordlist`). `reanchorWordPop` then moves the pop-up to the word's
        new row, or closes it if the row has gone.
      - **Tested** at phone and desktop sizes: it opens under the row, tapping parts names them,
        adding works and it stays open, tapping another row's Thai switches it, tapping outside
        closes it, and the reader's pop-up still works.
    - **Buttons** (2026-10-09, the user's request): under the big word, centred, the Topics rows' three
      buttons (`.pop-actions`): add to or remove from Flashcards (✓ once added), spell aloud, play.
      The spell button used to sit beside the meaning.
      - **Bug fixed on the way:** the add button redraws itself (its icon becomes ✓). By the time
        the click reached the document's "tap elsewhere closes the pop-up" listener, its target
        had left the page, so `closest('.reader-pop')` found nothing and the pop-up closed. The
        listener now checks the click's `composedPath()`.
    - **Spelling** (2026-10-09, the user's request): the pop-up has the cards' กข spell-aloud
      button (`.pop-spell`, `speakSpelling`). It reads the word's spelling in the chosen style.
      Pressing it again stops it. Words with no spelling, such as a lone letter, get no button.
      - **No written spelling:** at first the button also wrote the spelling out under the
        meaning. The user found hearing it enough, so that went the same day.
      - **Highlighting instead:** each part of the big word lights up as it's read
        (`lightParts`, `.pop-reading`, lit from behind the text).
        - **Letter names:** the letter, the tone mark or the vowel being named.
        - **School method:** the syllable being built, just the tone mark for its step, then
          the whole word.
        - **How:** each spelling step carries `at`, the indexes of its characters (spell.js),
          and `speakSpelling` calls `onStep` as it reads each one.
        - **Tested** on ข้าว in both styles: ข, ้, า, ว; then the syllable, ้, the word. The
          highlight clears at the end.
        - **Tapping a card's large Thai** (2026-10-09, the user's request) names the tapped part and
          lights it, as in the pop-up (`tapCardThai`), instead of turning the card.
          - **Where:** the Thai → English front and the English → Thai back, on Flashcards and
            Recall (`cardLargeThai`, `recallLargeThai`).
          - **Turning still works:** a tap counts only on or within 8 px of a part
            (`CARD_TAP_REACH`). Anywhere else on the card turns it as before, or on Recall reveals
            the answer.
          - **Tested** on ดินพอกหางหมู: all 12 parts on each of the three sides were named and lit,
            with one sound each, and the card didn't turn. A tap below the word still turned it.
        - **On Flashcards and Recall too** (2026-10-09, the user's request): the card's กข button
          lights each part of the card's Thai as it's read (`lightOnCard`). The highlight goes on the
          card face, behind the text, which is `z-index: 1`.
          - **Where the Thai is** (`cardThaiShown`, `recallThaiShown`): Thai → English, the front word
            and the back's repeat; English → Thai and Listen, the back only. A side with no Thai
            text gets no highlight.
          - **Wrapped phrases:** `partBoxes` works on any element whose only child is the word's text
            node. It finds the baseline from a temporary empty inline-block at the end, applied per
            line (every line box is the same height), so phrases that wrap on a card work.
          - **Turning the card stops it** (2026-10-09, the user's request). Before, only a turn that
            spoke the word stopped it. `setFlipped` and `setReviewFlipped` now call `stopAudio` when a
            spelling is running and the side changes (`stopSpellingOnTurn`). Tested with ⟳ and with a
            tap on Flashcards, and with reveal and turn on Recall: the button is released, the
            highlight goes, and nothing more plays.
          - **Tested** on ดินพอกหางหมู in five cases: Browse Thai → English front and back, Browse
            English → Thai back, Recall Thai → English front, and Recall English → Thai after reveal.
            Each lit 12 parts in turn, all inside the text, then cleared.
    - **The word, large** (2026-10-09, the user's request): under the meaning, the pop-up shows the
      word big (`.pop-word`, 56 px; smaller if it would overflow, `fitPopWord`). Tapping any part of
      it says that part's name, the same clip as the spelling uses, e.g. ค gives คอ ควาย and ่
      gives ไม้เอก (`letterStep`, spell.js), and the part lights up briefly (`flashPart`). The name
      was also written underneath in yellow at first (`.pop-part`); the user found hearing it and
      the highlight enough, so that went the same day. Taps and the spelling highlight share one layout
      of the word's parts (`partBoxes`).
      - **Why one piece of text:** a vowel or tone mark in an element of its own isn't drawn on
        its letter in every browser (Safari), so the word is a single text node. `partAt` finds
        the part from its geometry.
      - **How `partAt` works:**
        - The letter cluster under the tap: a base character with the marks above and below it,
          plus ำ. It comes from a Range.
        - The baseline: an empty inline-block at the word's end (`.pop-baseline`) sits on it.
        - The letter's own top: canvas `measureText` in the same font.
        - Below the baseline is a vowel below (ุ ู). Above the letter's top is a mark above;
          with two (ที่), the higher one is the tone mark, split at the top of the lower one.
          Anything else is the letter itself. The right part of a cluster with ำ is ำ.
      - **Width:** the pop-up's width is held once it's laid out. A changing caption line made it
        narrower and re-centred the word, so the next tap missed. The headless test caught this.
      - **Tested:** headless Chromium at 390 px, tapping every part of ที่, ปู่, น้ำ, เป็น and
        ข้าว. All 17 parts were named right, each with one play. It's untested on a real iPhone.
  - **Show:** Transliteration and English toggles add those lines under each sentence.
  - **Word gaps** (2026-10-08, the user's request) puts a space between the Thai words, as
    written ones have none.
    - It is a separate chip at the row's right end (`.reader-spaces`), not one of the "Show"
      options, because it changes the Thai line rather than adding one.
    - The label was "Spaces between words" until 2026-10-09. At the Larger text size on an
      iPhone it wrapped onto a line of its own. A Thai label, ภาษา ไทย, was tried and found
      confusing. "Word gaps" is the label now; the tooltip and accessible name still say
      "Spaces between words".
    - On phones the "Show" label is hidden (mobile.css), so all three chips fit one row at
      Larger and Largest text on a 390 px screen. Only a 320 px screen at Largest wraps.
  - All three start off (the point is to read the script as written) and are remembered (prefs
    `readerTranslit`, `readerEnglish`, `readerSpaces`).
    - **How the spaces work:** `renderReader` puts a hidden `.rw-gap` space between the
      `|`-joined words of a run, and `.reader.show-spaces` shows them. A real space in the text is
      always there, and a word's own space (`_`, as in จริง ๆ) stays inside the word. An idiom
      card stays one block.
- **The words** are cards like any others, studied in Flashcards (on Everything) in any
  direction. The passage page no longer adds them (the user's call): that's done from Topics.
- **Tested:** all ten passages render at 320 px with no overflow, every sentence has its
  recording, and the tap, pop-up, toggles, play and press-to-stop all work, with no errors.

## Stories for every topic (2026-10-08)

(The scratchpad tools this section names are gone; see Story tools for their replacement.)

The user asked for two or three stories for every topic ("don't hold back with the slang topics… we
want real use"; letter topics creatively, e.g. the letter names). Written by me in batches of about
10% of the topics, stopping after each batch so the user can check resource use.

- **Source files** (scratchpad `decks/`):
  - `stories_more.py` gathers the batch modules (`stories_basics.py`, `stories_conv.py`,
    `stories_script.py`, `stories_b2_*.py`, `stories_b3_*.py`, `stories_b4_*.py`).
  - Each story is `(id, level, name, description, lines, extra)`. Ids are `rs-…`; level is Easy or
    Medium.
  - Each batch has a `NEW` dict of words the app lacks. New words are shared across batches, but
    a story's `pick` beats a shared new word: ละ is "per" at the market and the particle at the
    temple fair. A new sense of an existing word (หก "to spill") goes in that story's own `new`,
    or it would take over every story (หก "six").
- **`extra` keys:**
  - `for`: the topics the story is written for. The builder errors if the story uses fewer than 2
    of a target topic's words, counted as the app counts them, so the common words don't count.
  - `pick`: a word's meaning.
  - `new`: new words for this story only.
  - `topic_first`: keep the target topic's own cards, as the vowel stories want อะ / อา / อี as
    vowels.
- **`build_reading.py` chooses meanings automatically** when a word has several:
  1. **The target topic's card.** Exception: if the topic is in Thai Script and the word has a
     real meaning elsewhere, the spelling-example card is skipped. ลิง gets "monkey", not
     "final sound -ng".
  2. **Otherwise, the meaning used in the most topics,** leaving out spelling examples, dialect
     and slang unless the story is written for those.
  3. **`--picks` lists every automatic choice** for review. Wrong ones so far: กะ "with" for a
     work shift, คัน "itchy" for a car, ชั้น "I" for a floor, ล้ม "kill" for a falling tree,
     บาง "thin" for "some", พอ "enough" for "as soon as". Each was fixed with a `pick`.
  4. **When the app has only a slang or wrong sense, add a shared new card.** แกง had only the slang
     "to set someone up", เส้น only "connections", and ดวง only "fate". "Curry", "noodle" and the
     classifier for lights and the moon were added as shared new words. That also fixed earlier
     stories that had been getting the wrong sense (Grandma's Southern Kitchen; Loy Krathong).
     A word with a different sense in just one story gets that story's own `new` (แฟนมวย "boxing
     fan", not boyfriend).
     - Later fixes of the same kind: ยก had only the boxing "round", so "lift, carry" became a
       shared card, and Fight Night keeps "round" with a pick. พัน "to wrap" (not "thousand") is
       in one story's `new`.
     - **A shared new word beats the target topic's own card.** A story that needs the topic's
       sense back needs a `pick`.
  5. **Check story names and ids are unique** across every batch module before writing. Batch 4
     reused The Interview (and its id) and The Rainbow; the audit catches it too.
  - It also sorts the Reading topics by level, since the audit wants each group contiguous.
- **`coverage.py <category…>`** lists each topic's story count (as `storiesFor` counts) and the
  topics still short of 2.
- **Passage format addition:** `_` is a space inside a word (จริง_ๆ, แม่_ก_กา,
  งูใหญ่นอนอยู่_ณ_ริมวัด_โมฬีโลก). Cards with spaces can then be words in a passage. Handled
  by app.js (`renderReader`, `sentenceText`), gen_audio's `sentence_text` and the audit.
- **Letter topics:** stories use the letter names as words (ก ไก่ จ จาน…), so the letter cards
  match, plus the class rhymes. Vowel topics use the recited vowels (อะ อา อิ อี…). Tone Marks
  uses ๆ, ฯ and ฯลฯ in real text.
- **Progress:**
  - **Batch 1:** Basics, Conversation, Talking About Language, and 12 Thai Script topics. 42
    topics, 68 stories.
  - **Batch 2:** the rest of Thai Script, Grammar and Spoken Thai. 43 topics, 62 stories.
  - **Every topic in those six categories has at least 2 stories.**
  - **Batch 3:** 241 stories (now 404 in all) for 141 topics:
    - Slang & Swearing: real use, such as before a fight, road rage, the drunk at the bar.
    - Southern, Isan and Northern Thai: dialect words in simple frames. Their stories set `for`,
      since dialect cards are left out of the automatic meaning choice.
    - People & Relationships, Culture & Values, Food & Drink, Home, Shopping & Errands and Getting
      Around.
    - The two orphan stories now match a topic. The Mango Tree gets banana and coconut, so it
      matches Fruit. A Text from a Friend uses the Plans & Invitations phrases (ว่างไหม,
      ไปกินข้าวกันไหม, เจอกันที่ไหน…).
  - **Batch 4:** 310 stories (now 714 in all) for the last 157 topics:
    - Work & Education, Health & Medicine, Nature & Animals, Sport & Leisure, Music and News &
      Politics.
    - Crime & Law: real use, such as The Dealer, The Godfather, Gang War, The Hit, The Street
      Gang and Nabbed (the crime slang).
    - Mathematics and Science: classroom-style stories, one target topic each. That way the topic's
      own sense wins for words like จุด, ส่วน, นิ้ว, หัว, ราก, งาน and แก๊ส.
  - **Every one of the 438 topics now has at least 2 stories** (`coverage.py`: 0 short).
  - **Batch 5: to 5 stories a topic** (the user's call, 2026-10-08). The new stories should use
    words no story had yet.
    - **Each story serves 2–5 related topics**, with at least 2 words from each, so 902 topic slots
      take about 300 stories, not 900. Examples: Hospital + Costs + Medicine labels; letters from
      all four consonant classes in one story; all four idiom topics in one.
    - **Tools** (scratchpad `decks/`):
      - `plan5.py [--decks PATH] <category…>`: each topic under 5, with its words no story uses
        (NEW) and, if those run short, the used ones.
      - `build_reading.py --out trial.json`: a trial build, so coverage can be checked without
        touching decks.json (which a running browser test reads).
      - `dupcheck.py <module…>`: new story names and ids that clash with decks.json. Batch 5
        reused eight names (The Night Shift, Gossip, The Speech…) before this was added.
    - **Half 1** (2026-10-08): 159 stories (873 in all), for every category from Basics to
      Getting Around; every topic there has at least 5.
    - **Half 2** (2026-10-08): 132 stories (1,005 in all), for Work & Education, Health, Nature &
      Animals, Sport & Leisure, Music, News & Politics, Crime & Law, Mathematics and Science
      (418 slots). `plan5.py` now reports 0 slots short: **every topic has at least 5 stories.**
      - The automatic meanings needed picks again: ต่อย 'to punch' (not 'to sting'),
        หนัง 'film', รอบ 'round', ลูก as the classifier for dice, and ฝรั่ง 'Westerner'.
      - Audio: 24,597 samples (+713).
  - **Thai naturalness review** (2026-10-09). The user asked for every story to read as a Thai
    person would write or say it, so the learner doesn't pick up bad habits. All 1,005 stories
    were written by the AI, none by native speakers.
    - **How:** 8 parallel review agents each took about 125 stories, working from a brief and a
      validator (scratchpad `review/`: `BRIEF.md`, `validate.py`, `check.py`, `apply_review.py`).
      Each proposal was read before it was applied.
    - **What changed:** 614 stories; 1,132 Thai lines rewritten or added, plus 13 English-only
      fixes.
    - **Problems fixed:**
      - Missing links: ก็, เลย, จน, พอ…ก็, or a missing space before "so" เลย.
      - Speech particles missing in dialogue, or wrong for the speaker.
      - English calques: หัวปวด, ไปทำงานด้วยรถเมล์, มีน้ำตา.
      - Wrong collocations: ดูกระจก → ส่องกระจก, เล่นซอ → สีซอ.
      - Classifier order.
      - Royal and news register.
      - Crammed vocabulary-list lines.
      - Nonsense slang lines.
      - About 40 wrong facts, among them:
        - women may never touch monks (not "in some places");
        - a first driving licence is a 2-year temporary one;
        - ranks that skipped a level;
        - sums that didn't add up;
        - ASEAN now has 11 members.
    - **Rules kept:**
      - Every story keeps at least 2 words from each of its topics. That held every topic at 5+.
        Errands › Massage dipped to 4 when a story that only matched by accident was fixed, and
        rs-traditional-clinic was given two real massage words.
      - Phrase cards are kept verbatim even where they're unnatural, and flagged instead.
      - Slang stays strong.
      - Teaching devices (tone pairs, pronoun registers) stay.
    - **`review_fixes.py`** (scratchpad `decks/`):
      - `NEW` holds shared words the rewrites needed: ทราบ, เรียกร้อง, ที่ดิน, ขวา 'right'…
      - `STORY_NEW` holds new senses of words that already have cards, scoped to one story: เกาะ
        'to perch', เหรียญ 'medal', ordinal ที่, and เมื่อ 'when' outside the past. A shared NEW
        would override the card meaning in every story; for example, every island would become
        "to perch".
      - `PICKS` holds the reviewers' meaning picks.
    - **Typography:** a space now follows ๆ (ค่อย ๆ เดิน, not ค่อย ๆเดิน), as in standard Thai.
  - **Every story word is in a topic** (2026-10-09, the user's request).
    - **Before:** 321 words, and 23 senses of words that were in topics, existed only as story
      cards. Among them were basics such as แดง, ฟ้า, ครัว, แกง, ตะโกน, ทันที and เพื่อนบ้าน. You
      could study them in Flashcards, but they weren't on the Topics page.
    - **What `decks/story_words.py` did:** it put all of them into themed topics with room (about
      100 topics), staying under the 25-card limit. Words that would duplicate an English answer
      within a topic went elsewhere: แดง, already there as สีแดง 'red', went to Adjectives, not
      Colors.
    - **New topics:**
      - Adverbs: When, How & How Often (Grammar);
      - Adjectives: Senses & Qualities (Basics);
      - Everyday Actions: Handling Things, and Moving About (Grammar › Verbs);
      - Letter-Name Words: ก–ณ and ด–ฮ (Thai Script › Consonants), the 44 words that name the
        consonants. 18 of the story-only words were name words (ระฆัง, ฐาน, ปฏัก, มณโฑ, ฤๅษี…).
    - **Coverage:** five new stories (`decks/stories_b6_storywords.py`, 1,010 in all) bring the
      new topics to 5 stories each. They use only words that already had cards.
    - **The rule from now on:** a story uses only words that have a topic card. A new word gets a
      topic card as well (`plan5.py` and a story-only check, as in `story_words.py`).
  - **The Five Tones** (2026-10-11, the user's request): Thai Script › Tones & Reading had tone names,
    rules, marks and minimal pairs, but nothing on what each tone sounds like. The new topic
    `script-five-tones` comes first in that group.
    - **Format:** as in Tone Rules, the front is an everyday word in the tone, so its audio
      demonstrates it, and the English is the tone with its pitch shape. The note has the Thai
      name, a description with an English comparison, a shape (→ ↘ ↗ ↘↗), the word's meaning and
      three more examples.
    - **The five words:** ปลา mid, ไก่ low, ข้าว falling, ม้า high, หมา rising.
    - **Three extra cards:**
      - Two five-tone sets in the standard order (mid, low, falling, high, rising): คา ข่า ค่า ค้า ขา,
        and ไมล์ ใหม่ ไม่ ไม้ ไหม (mile, new, not, wood, silk), added the same day at the user's request.
        Each is one recording; with spaces in them, they stay whole.
      - The tongue-twister ไม้ใหม่ไม่ไหม้ไหม, split into words like any phrase. Its note says it isn't
        in tone order: high, low, falling, falling, rising, with no mid.
    - **Checked:** no story's meanings changed. A Thai Script card loses to a word's everyday
      meaning in stories, as with Tone Rules. The topic already has 5+ stories, and the audit is
      clean.
  - **Common words the story agents found missing** (2026-10-11, the user's request; a background agent,
    scratchpad `newcards/add_cards.py`): 34 cards.
    - **24 new words:** ดำเนินการ, หมัก, ลำบาก, เดือดร้อน, ต่อแถว, เซ, ดัน, เล็ก ๆ, ไถ่โทษ, ล้น, ลูกแกะ,
      ขึ้นเครื่อง, คดเคี้ยว, แข็งค่า, รวดเดียว, หนุ่ม ๆ, คั่ว, ครั้งแรก, ดีขึ้น, ได้ไหม, ดิบ, ขมับ, ใช้หนี้, แปลว่า.
    - **10 new senses:** สุก cooked, แข็ง hard, ฟัน to slash, ร้อง to cry out / sing, ทรง shape, ชม to view,
      แถว around, ค้าง to stay overnight, เลย past, ปั๊ม petrol station. Each went into a fitting topic
      with room.
    - **Stories:** rebuilt, and 31 meaning changes reviewed. แถว, ชม, ค้าง, แข็ง and the human ร้อง
      were fixes. Ten animal stories (ร้อง "to call, cry (any animal)") and two royal ones (ทรง, the
      verb prefix) are pinned back in `review_fixes.PICKS`. ดีขึ้น, ได้ไหม and แปลว่า were split into
      words like any phrase.
  - **Batch 7: stories for words no story used** (2026-10-10, the user's request: at least 98% of
    cards outside Thai Script in some story, by card, i.e. word and meaning).
    - **Before:** 92.67% (6,968 of 7,519), with 551 cards in 168 topics in no story. Most were
      Spoken Top-500 second glosses, Shopping, TV, Economy, Medical Staff and Beach words.
    - **How:** four agents, one share of categories each, wrote 136 stories (1,010 → 1,146) in
      `decks/stories_b7_1.py` to `_4.py`.
      - Each had a brief with the natural-Thai checklist (scratchpad `b7/brief.md`) and a target
        list (`b7/targets_N.md`, from `targets.py`).
      - `b7/check_batch.py` builds a trial with a draft (`build_reading.py --extra`) and shows
        errors, name clashes and the target cards covered.
      - I read every share as Thai before it went in. `b7/integrate.py` registers a share, rebuilds,
        and checks plan5, the audit and coverage.
      - Each share was committed and pushed with its audio.
    - **After: 99.97%** (7,517 of 7,519). Still in no story:
      - **555 "hahaha":** no Thai letters, so the builder can't read it as a word.
      - **หวาน "lying (Gen-Z)":** left out as a doubtful slang sense.
    - **Fixes on the way:** Southern จังหู้ became "very, really (Southern)" so it doesn't share an
      answer with มาก in a story. A space was added after ๆ in seven lines.
    - **Worth a native check:**
      - the Southern stories (Grandma's Orchard, The Deckhand and the Storm, Showing Off in the
        Village) and the Isan one (Koi with Grandma);
      - lines that quote a pattern card with its "…" (ขอ … หน่อย, ถ้า…ก็, ที่อื่นขาย…บาท).
    - **Cards worth adding someday:** the agents met common words with no card, which forced
      plainer wording: ครั้งแรก, ดีขึ้น, เล็ก ๆ, ดิบ, คั่ว, หมัก, ดำเนินการ, ลูกแกะ.
  - **Phrases in stories are split into their words** (2026-10-10, the user's report and call).
    - **The bug:** a phrase card such as คุณชื่ออะไร was one token in a story line. It was tapped as
      one "word", and Word gaps put no gaps inside it. This happened in 627 of the 1,010 stories:
      1,248 phrases, from questions to idioms and compounds such as พนักงานเสิร์ฟ.
    - **The rule:** a phrase splits at its card's transliteration spaces, one piece per
      transliterated word. For example, khun chʉ̂ʉ a-rai gives คุณ|ชื่อ|อะไร, and a hyphenated word
      such as mʉang-thai stays whole. Splitting applies to every phrase, compounds included (the
      user chose "everything" over "sentences only"). A piece that is itself a phrase card splits
      in turn (ออกเสียง).
    - **How (the builder, scratchpad `decks/build_reading.py`):**
      - `phrase_splits.json` lists the pieces for each phrase. It was made by scratchpad
        `split/align.mjs`: a piece is a card whose transliteration matches, or a new word whose
        syllables match (spell.js's reading). Five loanword phrases were split by hand.
      - `split_line` rewrites the passage's tokens.
      - **The phrase's own card stays in the story's word list.** It still links the story to its
        topic (`storiesFor`, the 5-stories check), and it can be learnt whole.
      - **Which meaning a piece takes:** a card pronounced as in the phrase, then the usual picks.
        `split_senses.py` overrides this: `GLOBAL` for words such as ที่, ของ, ผล, ใบ and ค่า, and
        `BY_PHRASE` for 38 phrases. All 936 pieces with more than one card were reviewed by hand.
        Examples: หนัง in ตัวอย่างหนัง is film, not leather; สี in สีซอ is to bow (a fiddle).
    - **New cards:**
      - **445 words** that had no card, glossed by hand (scratchpad `split/glosses.py`). Each went
        into its phrase's topic, or the nearest topic with room when that one was full.
      - **Three new topics:** Parcels: Shipping & Tracking, Documents: Certificates & Registration,
        and Traffic Offences: Checks & Insurance. The parcels and traffic topics also got copies of
        พัสดุ, ส่ง, ตำรวจ and ค่าปรับ, which bring them to 5 stories each.
      - **20 new senses** where a piece meant something its cards didn't. For example, ข้าวสาร in
        ผีฝากถุงข้าวสาร is uncooked rice, not Khao San Road; Northern ส้ม is sour and กา a
        question particle; ปะ in หนีเสือปะจระเข้ is to run into.
      - **Dialect and old words:** several dialect and idiom glosses are best guesses. These
        include Southern แข็บ and ด็อง, and ควัด.
    - **Clashes fixed:** nine cards were re-glossed where a phrase and its piece shared an English
      answer within a story. For example, มือถือ and โทรศัพท์มือถือ were both "mobile phone"; the
      latter is now "mobile phone (full name)".
    - **Story size:** a story's word list can now pass 50 (up to 67), with each idiom's card plus
      its words. The audit allows stories up to 70 (`STORY_MAX`); word topics keep 25.
    - **Checked:**
      - Every Thai token in every story has a card, and no phrase is left whole.
      - The audit has 0 errors, and `plan5.py` needs no slots.
      - In Chromium, The Nosy Auntie reads ป้า: คุณ ชื่อ อะไร with gaps, and tapping ชื่อ shows
        "name / to be called".
    - **The Topics page splits phrases too** (same day, the user's request).
      - **Data:** each phrase card has `words`, the card keys of its words, written by the builder.
        A phrase a story uses takes that story's (reviewed) card for each word; any other takes the
        builder's usual choice for its topic. The audit checks that the keys exist and spell the
        phrase.
      - **Covers every phrase:** 1,401 topic phrase cards (all but tone-mark names like ◌่). This
        needed 86 more splits for phrases no story uses (scratchpad `split/align_topics.mjs`) and
        16 more cards, such as สองพัน, Isan จั่ง/ได๋/ซี่ and ตกต่ำ.
      - **App:** `phraseWords` reads `words`. A phrase row's Thai cell is one `.tw` span per word,
        and each opens its own pop-up; the row's buttons still add, spell and play the whole phrase.
        Gaps between the words: Settings → Topics → "Word gaps in phrases" (`topicWordGaps`,
        `.wordtable.show-spaces`), off by default; the user asked for its own setting the same day.
        At first the gaps followed the reader's Word gaps button.
        `reanchorWordPop` finds the pop-up's word again by `data-pop` (row key | word index) after
        the table redraws.
      - **Checked in Chromium:** Small Talk: Questions shows คุณ ชื่อ อะไร as three words. Tapping
        ชื่อ opens its pop-up, and adding it from the pop-up keeps the pop-up on ชื่อ.
  - **Slang & Swearing card check** (2026-10-09). The deck's 286 cards plus the two crime-slang
    topics were read in full.
    - **Method:** about 50 doubtful cards were checked against Thai sources: the Longdo dict blog
      and Wongnai kathoey-slang lists, Wiktionary (หมาต๋า, from Hokkien), iLaw (พิซซ่า = Article
      112 cases), and the Supreme Court insult rulings.
    - **Almost all were real.** That includes the whole LGBTQ+ "Moods, Drama & Sayings" topic,
      which looked the most invented.
    - **Removed:** กะโหลก "dumb" and ราหู as a slur, which no source supports.
    - **Re-glossed:**
      - เม็ดเยอะ: full of tricks / too clever, not "cagey".
      - บ้ง: a fail.
      - เจาะยาง: a dead-leg kick, not shooting someone's legs.
      - ประเทือง: aimed at trans women.
      - Crime-slang แกง: to set up. ล้ม: to topple. Neither means "kill".
    - **Notes:** the "ruled unlawful" note was dropped from ดอกทอง; หมาต๋า, เก้ง, มือที่สาม and
      บุย gained notes.
    - The edits are in scratchpad `decks/slang_fix.py`, and decks.json is the source for
      non-Reading cards. rs-fired-up and rs-busted were adjusted to match.
    - Audit: 0 errors. All 404 batch 1–3 stories opened from a matching topic in the browser
      test, each sentence with its sample.

## Speaker icon (2026-10-08)

**Plain icons 50% larger** (2026-10-09, the user's request).
- **Which icons:** the ones with no circle round them: Topics rows and search results (add to
  Flashcards, spell, play), the reader's sentence speakers, and the word pop-up's three buttons.
- **Sizes:** icons went from 18–21 px to 27–31 px, and the ก spell icon from 17 to 26 px. Their
  buttons went from 34 to 50 px (48 px for the reader's speakers, 54 px in the pop-up).
- **Unchanged:** the card's circled buttons (speaker, ⟳, ก), which were already large.
- **Checked:** at 390 px a Topics row's Thai keeps 172 px beside the three icons, and nothing
  overflows.
- **The card's circled buttons, 50% larger as well** (same day): 72 → 108 px on desktop and 48 → 72 px
  on the phone. The A badge moved to sit on the new speaker's edge.
  - **Phone room:** the face's padding went from 56 to 84 px, and the card from 42vh to 46vh
    (240–380 px to 270–420 px), so the word keeps clear of the buttons.
  - **Checked:** 216 faces each on phone and desktop (idioms, doctor phrases and dishes, both
    directions, front and back), testing text lines against the buttons' boxes. The first run was
    void: no words were in Flashcards, so no card showed. The rerun found two phone overlaps, where
    a long idiom's transliteration met the badge, so the badge moved up 4 px.
- **The A badge moved beside the speaker** (2026-10-11, the user's request: the overlap was too fiddly
  on a phone). It now sits to the speaker's left, level with its middle, 12 px clear of it, so even
  its invisible 10 px tap margin stays off the speaker. Desktop: top 54, right 138. Phone: top 31,
  right 94. Checked on Flashcards and Recall, phone and desktop: the centres line up, the speaker's
  edge taps the speaker, and none of 432 faces has text under the badge.
- **No more 6 px scroll on long backs** (2026-10-10, the user's request): with the bigger buttons,
  two English → Thai idiom backs on a 390 px phone ran 6 px past the back, which then scrolled.
  `fitBack` shrinks the back's main line (`#card-english`, the Thai answer in English → Thai) a
  step at a time, down to 70%, until the back fits, as `fitText` already does for the front.
  - **Checked:** 108 phone backs. Only those two shrank (one step, about 6%), and none scrolls.
- **The smaller Thai on a Thai → English or Listen back is tappable too** (same day): letters name
  themselves, as on the large Thai (`tapCardThai` with `cardThaiShown` and `recallThaiShown`).

The 🔊 emoji came in each device's own colours (blue on some), while every other icon is a line in
the text colour. The user asked for it to match. It's now `speakerIcon()` (via `lineIcon`, class
`.speaker-icon`), and the same SVG is inline in index.html. It appears on:
- the card corners (Flashcards and Recall, front and back);
- the Topics list rows and search results;
- Read all, including after Stop;
- the Listen direction's phone label.

It's sized in `em` from the button's font size, as the emoji was.

**It animates while its word plays** (also at the user's request). The two sound waves are separate
paths (`.wave1`, `.wave2`) that pulse in turn, and the button takes the accent colour, like the
spell button's waves.
- **How it tracks the word:** `speakAndWait` records the Thai being said in `speakingText`, with a
  sequence number so only the latest call clears it. `markSpeakers()` lights every speaker for that
  word:
  - the Flashcards card's corners when it's the current card's word;
  - Recall's when it's the Recall card's;
  - Topics rows and search results by their `data-say`.
  
  So it lights for a tap, a card appearing, a turn to the script, and Read all as it reaches each
  row (not during the English).
- **Re-rendered rows** start lit if their word is still playing.
- **It stops when the voice stops,** not at the end of the file (the user saw it stay lit about a
  second after สวัสดีครับ). Every card clip ends in about a second of silence (edge-tts padding;
  the files are about 1.9 s, the voice about 0.7–0.9 s).
  - `waveformOf` gives each clip a `tail`: the last sample above 1% of its peak, plus
    `TAIL_MARGIN` (0.12 s). Every clip that plays is decoded for this, once, then cached in
    `waveInfo`.
  - From the tail, `tickPlayback` sets `speechOver`. The speakers rest (`sayingNow`) and the
    waveform goes dark.
  - The audio still runs to its end, so Read all's pacing is unchanged. A press on the speaker in
    that silent second plays the word again.
  - Measured on Greetings, from press to dark: 0.9–1.0 s, against about 1.9 s before. The first
    word after loading takes about 0.3 s longer to start.
- **Reduced motion** turns the pulse off.

**Pressing a lit speaker stops it** (the user's request, matching the spell button). `speakerPress`
backs the card corners, Recall, Topics rows and search results. If the button's word is playing
(it's lit), the press stops the audio. During Read all it stops the reading (`stopReadAloud`).
Otherwise it plays the word. The Listen waveform still replays on a tap.

**The small speaker lost its outline** (the user's request). On Topics rows and search results it
had a rounded border, while the add-to-Flashcards and spell icons beside it don't. Now all three
are plain icons in the same 34 px round button. On hover each turns the accent colour and gets a
faint round background. The card's big corner speaker keeps its circle.

## Listen → English, a third direction (2026-10-08)

The user asked for a listening option done cleanly. Listening is a third direction next to Thai →
English and English → Thai: `state.direction = 'listen'`, saved in prefs like the others. On the
phone the row reads TH→EN | EN→TH | 🔊→EN. It works the same in all three modes:

- **The card:** the front is the word's **waveform** (`listenButton`, `.listen-wave`; the user
  asked for it in place of a big 🔊).
  - **Drawing it:** `waveformOf(url)` fetches the clip, from the in-memory blob if there is one,
    and decodes it with an `OfflineAudioContext`. That needs no user gesture, so it works before
    the first tap on iOS. It trims the silence edge-tts pads every clip with (a threshold of 4%
    of the peak). The result is 30 bars of RMS loudness, scaled ^0.7, plus where the speech starts
    and ends in seconds. Each clip is cached in `waveforms`.
  - **Before it's ready:** until the clip is decoded, or if a word has no recording, the bars
    show a soft generic arch (`WAVE_PLACEHOLDER`). Heights ease into the real shape.
  - **Playback:** `playSample` records `playingUrl`. While the clip plays, `tickWaves` (an rAF
    loop started by the audio's `playing` event) lights the bars up to where the voice has got
    to, using `currentTime` against the trimmed start and end. The bars stay lit through the
    clip's trailing silence and go dark when it ends.
  - **Taps:** a tap on the waveform plays the word again and never flips the card. The word also
    plays by itself when the card appears, like Thai → English.
  - **The shape is a hint:** it shows the word's length and syllable rhythm (three humps for
    ไม่เผ็ดเลย), but not its tone.
  - **The back** is Thai → English's: the Thai, transliteration, English, note and spelling.
  - The front keeps Thai → English's corner buttons: 🔊 top right and spell-it-aloud bottom
    left. At first the corner 🔊 was hidden as a second play button; the user asked for both.
- **Recognition** offers English answers, as Thai → English does. On Tone Pairs and Sound Pairs
  the partners are the wrong answers, which makes a real ear test. It never offers a word that
  sounds the same (`audible()` in `buildLearnTrial`: the same transliteration, ignoring spaces
  and hyphens). So ย่า isn't asked against หญ้า, or ไม่ against ไหม้. A test of all 146 pair
  cards found 0.
- **Recall** shows the waveform on the front too. The old setting's "Show Thai" eye button
  (`#review-script`, `showReviewScript`) was there at first, then removed at the user's request:
  Browse and Recognition have no such peek, and spell-it-aloud is the hint. A card turned back to
  its front still shows the waveform, as on Browse.
- **Turning a card to the side that speaks says the word** (the user's request; `speakingSide`, called
  `thaiScriptSide` until 2026-10-09). The speaking sides are Thai → English's front, English → Thai's
  back and Listen → English's front. It applies on Flashcards (⟳ or a tap, `flipCard`) and on Recall
  (the reveal, `revealAnswer`, then `turnReviewCard`). Before this only English → Thai's reveal spoke.
  - **2026-10-09, the user's bug report:** Listen's speaking side was its script-bearing back.
    That meant the sound played on turning to the answer, and not on turning back to the sound side.
    It is now the front (the sound) only, and the back's speaker plays on demand.
  - **Tested:** every direction × Browse/Recall, counting plays on show, each turn and each turn
    back. Browse expected (and got) Thai → English 1/0/1, English → Thai 0/1/0, Listen 1/0/1.
    Recall's show/reveal/back/again expected (and got) 1/0/1/0, 0/1/0/1 and 1/0/1/0.
  - **Test-harness trap:** once a card has turned, click the visible face's ⟳. The hidden face's
    position can land on the other face's spell button.
  - **Bug found on the way:** `els.flipButtons` was `.flip-btn` everywhere, which included
    Recall's ⟳ (`.flip-btn.review-flip`). So every Recall turn also flipped the hidden Flashcards
    card, and in English → Thai it said the word twice. It's now `#card .flip-btn`.
- **Progress:** Listening has its own items (`key##listen`). Reading a word and catching it by
  ear are different skills, so Recall brings back the ones you miss by ear.
- **What went:** Settings → Recall → Show Thai script (`reviewScript`) and its settings group.
  The pair topics' tip now says "switch Flashcards to Listen → English".
- **Layout:**
  - On desktop the switches keep their labels on one line (they wrapped to two with three
    directions). The topic button gives way, its name ending in "…", and below 1000 px the row
    wraps.
  - Fixed at the same time: on the phone a long topic name pushed the topic button past the
    screen edge. `.deck-button { min-width: 0 }` makes it end in "…".

## Test mode

**No hover on phones for the answers and grades (2026-10-10, the user's report from the iPhone).**
- **The bug:** after an answer, the next question's answer in the same place showed grey, as if
  already chosen. A phone keeps `:hover` on the spot last tapped, and the new button drawn there
  took `.learn-pill:hover`.
- **The fix:** that rule, and Recall's `.grade:hover` (the same problem from card to card), now
  apply only under `@media (hover: hover)`, i.e. with a mouse.
- **Checked:** in Chromium emulating a touch screen, the answer under the pointer on the next
  question was grey (#eeece6) with the old styles and white like the others with the new.

**Recognition (Test mode's new name) is a continuous stream (2026-10-08, the user's request).**
- **Removed:** the round with a score, the end-of-round summary (`showRoundSummary`, `#round-summary`,
  `fillMissedList`), the "3 / 24" badge, ‹ ›, and the arrow keys. Answering is the only way on.
  Browse keeps ‹ › and the badge.
- **Moving on:** after an answer the card moves on by itself.
  - The wait is Settings → Flashcards → "Pause after a right answer" (`learnPauseMs`, 1.5 s) or
    "Pause after a wrong answer" (`wrongPauseMs`, 4 s; 3 s for its first hour), both shown in seconds.
  - At first a wrong answer waited twice the one pause. The user wanted it longer and separate
    (2026-10-08).
  - The new key needs no migration: it isn't in saved settings, so the default applies.
  - Checked in Chromium: 1.51 s and 3.01 s, and 4.52 s after setting 4.5.
  - "Move on after an answer" (`learnAutoProgress`, with its migration) and the pending rating
    that waited for › (`pendingLearnRating`) are gone.
  - The rating is saved as soon as you answer (`saveDeckRating`).
  - The move is a timer guarded by `state.answerSeq`. Changing mode, direction or topic
    (`resetRecognition`) cancels it, and nothing is lost.
- **Order:** passes through the words in Settings → Card order. Each pass is rebuilt by
  `buildFlashcardQueue` (reshuffled if Random) and never starts with the card just seen.
- **Relearning a miss** (`requeueRecognition`, `state.relearn`; expanding retrieval practice, as in
  Recall):
  - wrong → the card is spliced back 2–4 cards later (step 1);
  - right at step 1 → once more 6–9 cards later (step 2);
  - right at step 2, or first time → back to the normal passes;
  - wrong at any step starts again from step 1.
- **Comebacks past the end of a pass** go into the next pass at the same distance
  (`state.carry`), replacing that card's turn there. At first they were appended to the end of
  the pass, which could bring a card straight back. Those cards are taken out of the new pass
  before any is put back, so one can't shift another.
- **Checked in Chromium** (6 words, five runs, missing w1 once and w3 twice):
  - First comebacks came 2–4 cards later, and confirmations 6–9 later.
  - Nothing came back to back, and there was no summary.
  - A direction change during the pause cancelled the move.
  - When misses cluster, one comeback can slip a card later (5 instead of 2–4).
- The older Test-mode notes below describe the round version.

**Random order puts new words first** (2026-10-07, the user's request: newly added Review words
should come up first). In random order, `buildQueue` moves cards never answered in this direction
(`dueAt === 0`) to the front. They stay shuffled among themselves, and the rest follow in their
usual order (due first with Smart order, then box-weighted). List order and Learn mode are
unchanged.

1. The front shows the question; three answer pills sit below the card.
2. Two distractors come from the same deck, chosen deterministically (`buildLearnTrial`): an
   FNV-1a hash of `deckId::cardKey::seen::direction` seeds a Mulberry32 PRNG. A card shows the
   same pills until its `seen` count changes.
3. A correct answer turns green, flips the card and rates it `good`. A wrong answer turns your
   pick red and the right answer green, flips the card and rates it `again`. Flipping is blocked
   until the card has been answered.
4. Pills then lock. Going back with ‹ shows the locked state: you can flip but can't re-answer.
   The locked state is `state.learnAnswers`, which is session-only and cleared on reload or deck
   change. The SRS result persists.
5. By default the card waits after you answer: Next is disabled until then, and pulses once
   you've answered.
   - **"Test card auto-progress"** (`settings.learnAutoProgress`) is `'off'`, `'always'` or
     `'correct'`. `'correct'` advances by itself after a right answer but waits after a wrong one,
     so you can study it. It's the default since 2026-10-05; before that the default was `'off'`.
   - **Timing:** advancing happens after `learnPauseMs`, default 1500 ms. It was 3000 until
     2026-10-03, then 1000 until 2026-10-05.
   - **Changed defaults reach old saves through `migrateSettings()`.** Settings are saved in
     full, so a save made before a default changed still holds the old value. Each entry in
     `SETTINGS_MIGRATIONS` moves the old default to the new one: 3000 → 1000 → 1500 ms, and
     `'off'`/`false` → `'correct'`. It runs once per browser and is recorded in
     `store.settingsMigrations`, so a value the user picks afterwards sticks. (The first version
     of the pause fix ran on every load, which would have undone a deliberate 3000.)
   - **Old saves:** they stored a boolean, which `autoProgressMode()` maps (true → `'always'`,
     false → `'off'`).
   - **Decision:** `shouldAutoAdvance()` makes the call.

6. **End of a round** (2026-10-05): at the end of a pass, `advance()` calls
   `showRoundSummary()` instead of wrapping straight back to card 1. It shows the score (from
   `state.learnAnswers`), the percentage and the missed cards (with 🔊), plus a Start again button
   (Enter, Space or → also work).
   - **The next round is set up when the summary opens:** answers are cleared and the queue is
     rebuilt. Before this, wrapping round showed every card already answered.
   - **Leaving the summary:** `renderCard()` hides it. So Start again, picking a deck, or
     changing direction or mode all leave the summary for a fresh round.
   - **Learn mode** never reaches this: Next stops at the last card.

## Today review and scheduling (2026-10-05)

Phase 1 of `docs/review-design.md`. It replaced the per-deck Leitner boxes.

**Items.** Progress is per **item**: one card (`cardKey`) in one direction, `th-en` or `en-th`.
Items live in `store.items[`<cardKey>##<dir>`]`, global across decks, so a word in several decks
is learned once.
- **Fields:** `s` stability (days), `d` difficulty, `due`, `last`, `reps`, `lapses`, `mc`/`mcOk`
  (multiple-choice answers / was the last right), `rc` (recall answers), and `u` (th-en only: the
  en-th item is unlocked).
- **Unlock rule:** `u` is set when th-en is graded Hard or better at least about a day after its
  previous review (`gradeItem`).

**FSRS.** Uses FSRS-5 with the default `FSRS_W` parameters (`scheduleItem`, which is pure; the
grade buttons used to preview each interval with it, until 2026-10-07).
- **Two update rules:** a review on the same study day (`dayKey`, 4 am rollover) as the last one
  uses the same-day stability rule; later reviews use the forgetting curve.
- **Again:** due in `settings.waitAgainMin` minutes (default 10), and requeued in-session.
- **Otherwise:** due in `round(interval(S, retention))` days, at least 1.
- **Desired retention** is a setting (default 0.9). 95% roughly halves every interval.

**Changes to plain FSRS (2026-10-06).** The user found the defaults far too long, for example
"Hard 10d". That came from an old Leitner box-3 word converted to S = 7. FSRS counts Hard as a
success, so even a new word rated Hard every time went 3 → 5 → 7 → 10 → 13 days.
- **Hard means "only just":** the interval is at most 1.2× the last gap, and at least a day more
  than it. The last gap is the interval the item was given, or the time since its last review if
  longer (reviewed late). S is lowered to match, so later reviews start from it too.
- **A correct multiple-choice answer is scheduled as Hard** (Good since 2026-12-02: "Recognition
  counts as a right answer") (`scheduleItem(…, { mc })`, from
  `gradeItem`'s `mode`). That covers Flashcards Test mode and Review's first goes. Picking from
  three is recognition, so the first real recall check is the next day, not in 3.
- **Same-day repeats don't lengthen the gap.** On the same study day, the short-term update can
  only lower S (Again, Hard). A correct multiple-choice repeat, such as another Test round, leaves
  the item unchanged. Before, each same-day Good multiplied S by about 1.4, so four right answers
  in one day meant 9 days.
- **Effect on a new word** (one correct MC answer, then rated the same each time it's due):

  | Each time | Plain FSRS | Now |
  |---|---|---|
  | Hard | 3 → 5 → 7 → 10 → 13 days | 1 → 2 → 3 → 4 → 5 days |
  | Good | 3 → 11 → 35 → 101 days | 1 → 3 → 9 → 25 → 64 days |

- **The waits are settings** (Settings → Review, 2026-10-07): Again (minutes), and Hard and Easy
  first waits (days). The defaults are 10 min, 1 day and 3 days.
  - **The user's choice:** the first waits, then growth, rather than fixed waits every time,
    which would bring known words back forever.
  - **How it works:** a new item rated Hard or Easy (FSRS Good) starts at the stability whose
    interval is that many days (`days / fsrsInterval(1, retention)`), so the first wait is exact
    at any retention. FSRS grows it from there, and Hard keeps its 1.2× cap. A correct
    multiple-choice answer (Flashcards Test) counts as Hard, so it uses the Hard first wait.
  - **A word missed first,** then got right the same day, keeps FSRS's own small stability, so
    it's back the next day.
  - **Checked:** with 5 / 2 / 4, new words got 5 min, 2 days and 4 days, and a known word (last
    gap 6 days) rated Easy got 21 days.
- **Carried-over Leitner progress** still holds the generous converted S, so an old box-3 word
  shows Hard 8d. The user was advised to use Settings → Reset (now "Reset all progress"), since old progress
  doesn't need keeping.

**The Review icon** marks every "add to Review" control: "Add all to Review", the button on each
Wordlists row, and the corner button on a Flashcards card. Words already in Review show ✓
instead.
- **What it is:** Home's 🔁 redrawn as a line SVG (`reviewIcon()`, `.review-icon`) in the text
  colour. The emoji itself was too colourful next to the muted controls; the Home card keeps the
  emoji, beside 📖 and 📋.
- **Built with `lineIcon(cls, viewBox, d, label)`,** which the → arrows use too.

**What Review holds: only the words you add** (`store.reviewWords`, `{ cardKey: addedAt }`).
This was the "Only words I add" choice of Settings → Review → "Adding to Review"
(`settings.newSource`, 2026-10-06). Since 2026-10-07 it's the only behaviour, at the user's
request; the setting and "New cards per day" (`newPerDay`) are gone.
- **The words:**
  - **Review starts empty,** with a note on how to add words; the Home card says "Nothing added
    yet". The `review-manual` settings migration moved both automatic values to manual, and the
    user chose to start from an empty set.
  - **Ways to add:**
    - **Removed: "Add to Review…" on a deck Test round's score screen.** It opened a dialog of
      that round's words, none ticked, with All / Missed only / None. On 2026-10-07 it was first
      hidden while Review words only was on. When that became the only behaviour it could never
      show, since every word in a round is already in Review, so it was deleted along with
      `#add-modal`.
    - **Wordlists: a Review button on each row, left of the speaker** (`.row-review`): the Review
      icon, or a green ✓ once added. Tapping it toggles and shows a toast naming the word.
      - It's a plain icon with no border, so it reads as less important than the speaker.
      - History: a bordered + button there first looked as important as the speaker. On
        2026-10-06 it was replaced by press-and-hold (click with a mouse) opening a strip under
        the row. That was removed the same day, at the user's request, in favour of this button.
      - "Add all to Review" is in the toolbar.
    - **Not on Flashcards cards** (removed 2026-10-07, at the user's request: Review is changed
      in Wordlists, not while studying). There used to be a 🔁 / ✓ button in a card's top-right.
      Since then, on Flashcards the Review set only changes through Settings (Reset).
  - **There's no daily limit:** every added word that hasn't started yet shows up as new straight
    away, in the order added.
  - **Words already answered** in deck Test mode keep that progress: a miss is due within about
    10 minutes, a correct answer the next day (multiple choice counts as Hard; see "Changes to
    plain FSRS").
  - **Taking words out** is done in Wordlists (`setInReview(keys, false)`). It keeps their
    progress, so re-adding carries on. The Review page's ✕ buttons went with its category table
    (2026-10-07).
- **Automatic adding** (`started` / `current`, the earlier behaviour) was removed on 2026-10-07.
  It covered every word with progress, with new words drawn from started topics or the current one
  within "New cards per day".
  - Removed with it: `newCardDecks`, `NEW_PER_DECK`'s round-robin, and the per-topic and per-word
    exclusions (`reviewExcluded` / `reviewExcludedCards`). Reset all progress deletes any saved
    exclusions.
- **`reviewFilter()`** (the words, and `has(key)`) is used by `planReview` and `dueTomorrow`.

**Today** (`planReview` → `startReview`):
- **The Review screen** shows the topic button (what Review covers), the due and new counts, and
  Start.
  - Until 2026-10-07 a table under the card broke the session down by category, with ✕ buttons
    to remove a category or single words. The user removed it to make the page simpler, now that
    Review can be narrowed with Everything / By topic.
  - A Tomorrow / next 7 days forecast line was removed on 2026-10-05 as noise.
- **Practise again** (2026-10-07; gone 2026-10-08, when Review became a continuous stream with no
  end, see "Views"). The user finished their 6 words and wanted to keep going.
  - **Where:** the button shows on the Review screen when nothing's due, with "Nothing's due.
    Practising doesn't change when words come back." It also shows next to Done on the end
    screen, when nothing's left to review. Enter starts it from the Review screen.
  - **What:** `planPractice()` takes every started item (`store.items`) for words Review covers,
    in random order, in the directions Review would use (`reviewDeckId`).
  - **No schedule changes:** a practice session (`state.review.practice`) skips `gradeItem()` and
    the daily count.
    - Same-day repeats barely move FSRS anyway. An Again would push a well-known word back over a
      slip in extra practice.
    - Again still brings the card back later in the round.
  - **Labels:** cards carry a "Practice" badge, and the end screen says "Practice complete · N
    cards practised · X% right".
  - **The end screen's buttons** (Practise again, Done) sit under the card, not inside it, for
    Review and Practice alike (the user's call, 2026-10-07). `#review-summary` is a wrapper
    around the card (`.round-summary`) and the buttons (`.review-summary-actions`).
  - **Tested in Chromium:** a 6-word review, then practice. The store's `items` and `daily` were
    identical before and after the practice round, an Again requeued, and the buttons showed in
    each place.
- **By topic with none of its words in Review** (manual adding): instead of "0 due · 0 new", the
  same message box as Flashcards' (`#today-topic-empty`, sharing `.review-only-empty`), centred
  in the space under the topic button (`.today-topic-none` on the stage).
  - The third line differs: "Or switch to Everything with the button above to review all your
    words". It's the only way out there.
  - For a group or category, the heading names it.
  - **Nothing in Review at all** (2026-10-07): the same box, titled "No words in Review yet" on
    Everything. It replaced a plain "Review is empty. Add words from the Topics page." line, which
    the user pointed out didn't match the other messages or mention the 🔁 button.
    - **The "switch to Everything" line is hidden** whenever Review is empty, since Everything
      would be empty too (`#today-topic-empty-hint`).
- **Due items** are everything due by the end of the study day (days roll over at 4 am), weakest
  (lowest retrievability) first, capped by `maxReviews` minus today's `rv`. *(Superseded
  2026-10-08: Review is a continuous stream; see "Views". Due now, not by the end of the day, and
  no cap.)*
  - **They come from what Review covers** (see "Scopes" below): Everything by default, or a
    topic, group or category. `reviewDeckId(…, scopeIds)` skips items with no deck in scope;
    "due tomorrow" uses the same filter.
  - **The heading says which,** e.g. "55 due across all topics / in Food & Drink". The user was
    confused, back when "New cards from: Current deck only" existed, that due words from other
    decks still showed.
  - The old "Due reviews from: Current deck only" (`reviewScope`) is gone. The `review-by-topic`
    migration starts anyone who had it on Review → By topic.
- **New items have no daily limit:**
  - First, English → Thai items for unlocked words, oldest unlock first.
  - Then the words you've added that haven't started, in the order added.
  - Both are kept to what Review covers.
  - **Review always shows the topic button,** in the same place as on Flashcards, to pick what
    Review covers. Since 2026-10-07 that includes during a session, at the user's request.
    - Changing the choice mid-session ends the session (`leaveReviewSession`; answers are saved
      as you go) and shows the start screen for the new choice.
    - Re-picking the same choice carries on.
- **New items** are spread evenly through the reviews.

**A card in the session:**
- **Same size as the Flashcards card** (2026-10-07, at the user's request), with contents centred.
  It grows if a revealed answer needs more room.
  - **Desktop:** 16:9 and up to 900px; `.today` is now 900px, and the start screen keeps 720px.
  - **Phone:** the Flashcards height, `clamp(240px, 42vh…, 380px)`, and the face's padding.
  - **Corner pieces:** 🔊 is a `.speak` button (72px desktop, 48px phone, top right), and the
    New/Again badge matches the "1 / 24" badge.
  - **Measured equal:** 366×354 on the phone and 900×506 on desktop.
- **The session header** ("12 left · topic · End review", `#review-top`) lives in the topic bar, hidden
  outside a session. That puts it level with Flashcards' direction and Learn/Test controls, at the
  user's request. "End review" was a bare ✕ until 2026-10-07; the user found it unclear.
  - **Desktop:** it shares the topic button's row.
  - **Phone:** it's the second row, 37px tall like the controls.
  - **Result:** both cards start at the same height (165px on the phone, 160px on desktop; it was
    43px lower on desktop).
  - **Order** (user's request): the card's topic in the middle, then "12 left" and End review on
    the right. `.review-top` is a `1fr auto 1fr` grid, so the topic stays centred while it fits.
    - **Desktop:** during a session (`.review-session` on the stage) the whole bar is that grid,
      with the header's box `display: contents`. The topic sits at the screen's centre (measured
      640 of 1280).
    - **Phone:** the row is 366px and "12 left · End review" takes about 150px, so only a very
      short topic can be exactly centred. A longer one sits as close to the middle as it can (10px
      from "12 left"), then shortens with "…".
  - **Sizes match the other pages** (measured): the topic and "12 left" are the size of
    Flashcards' Thai → English (16px desktop, 13px phone). The topic is in the main text colour
    (`--ink`), so it stands out; "12 left" stays muted. End review is a `.ghost` button with a
    line "exit" icon, the same size, padding and border as Wordlists' Read all and Add all to
    Review (15px; 32px tall on desktop, 35px on the phone).
- **Mode: every item is recall,** new ones too (2026-10-07, the user's call: recognition is what
  Flashcards is for). Until then, a new item started with multiple choice, with a second go if
  the first was wrong, then switched to recall (`reviewMode`, `renderReviewPills`,
  `pickReviewPill`, the Continue button). All of that was removed.
- **Recall:** the front says "Say it aloud, then tap Show" (setting). The hint hides once the
  answer is showing (2026-10-07). Show reveals the answer and the grade buttons. The buttons
  showed each grade's next interval until 2026-10-07, when the user found it unnecessary and the
  waits became settings.
- **Three grades** (since 2026-10-07, at the user's request): **Again** (FSRS 1), **Hard** (2) and
  **Easy**, which schedules as FSRS **Good** (3).
  - It isn't FSRS Easy (4) because that would put a brand-new word about 16 days out (Good: 3
    days), and the user had already found long gaps too long.
  - FSRS Easy is no longer offered on Review.
- **Show Thai script** (Settings → Review, `settings.reviewScript`; added 2026-10-07, removed
  2026-10-08). Off made Thai → English cards audio only. Listen → English (below) replaced it.
- **Audio:** th-en plays the Thai on the front. en-th plays nothing until the answer is shown,
  which fixed the old English-first giveaway.
- **Requeue:** Again brings the item back 5–8 cards later, until it's right once
  (`recordGrade`).
- **End screen:** cards reviewed, % right, new count, due tomorrow, and the missed list.
- **Keys:** Enter/Space show the answer (then Easy, i.e. FSRS Good), and 1–3 grade (Again, Hard, Easy).

**Daily counters** live in `store.daily[dayKey]` (`g` gradings, `ok`, `n` new, `nd` new per deck,
`rv` due reviews), and only the last 60 days are kept.

**Flashcards (deck Test mode) now uses items too.**
- **Test answers** are graded `good`→3 / `again`→1 as MC (`saveDeckRating`). A first answer there
  counts against the day's new budget.
- **`mergeProgressIntoCards`** gives each card `dueAt`/`seen` from the item for the current
  direction. It also gives a `box` derived from stability (`boxForStability`) for
  `boxWeightedQueue`.
- **Switching direction** re-reads progress and starts a new round.
- **Picker "known"** means th-en stability ≥ 10 days.
- **Leitner conversion** (`migrateLeitnerToItems`, once, recorded as `fsrs-items`):
  - every Leitner card with `seen > 0` became a th-en item: box 1–5 → stability 1/3/7/14/30
    days, the due date kept, `rc: 1` (so no multiple choice), and `u` for box 2+
  - `store.decks` was deleted
- **Removed:** queue mode, interval presets, Again mode and the migration policy. Deck Test mode
  always runs due first, then study-ahead.

**Store cache:** `loadStore()` caches the parsed store (items are read on every card). The
`storage` event drops the cache if another tab writes.

**Checked in headless Chromium:**
- a fresh-profile session: 15 new cards, MC → recall, a forced miss requeued and passed, the end
  screen, and "All done"
- intervals: first-day Good 4d, and three days later Good 8d / Easy 19d
- the conversion from an old Leitner save
- deck Test answers saving items
- the unlock rule (two days' gap unlocks, three hours doesn't)
- the both-directions setting
- settings, wordlist and Learn mode, with no JS errors and no overflow at iPhone sizes

**Test card order** (`settings.testOrder`, added 2026-10-05; deck Test mode) is `'random'` (the
default) or `'deck'`.
- **With Smart order on,** due cards come first, then study-ahead. Random means shuffled due
  cards, then `boxWeightedQueue()`.
- **Learn mode** is always deck order.
- **A rebuilt queue is a new round** (`rebuildCurrentQueue()`): changing mode, direction, Smart
  order or Test card order clears Test answers. An answer still waiting for Next is saved first.

## Storage and settings

Everything lives in localStorage under `learnthai:v1`:

- `.settings` is merged over `DEFAULT_SETTINGS` in `getSettings()`, so a new setting gets its
  default for existing users automatically.
- `.prefs` holds the current deck, direction, mode, view and so on.
- `.items[cardKey##dir]` holds review progress, and `.daily[day]` the daily counters (see Today
  review).

The settings modal (gear icon, top right) is searchable through each group's `data-search`
keywords. Since 2026-10-07 its sections are Display, Audio, Topics (was Wordlists), Flashcards
(was "Deck mode"), Review (was "Daily review"), App and Reset, at the user's request. App moved
from first to just above Reset later the same day.
- **Flashcards' settings reviewed** (2026-10-08, at the user's request). There are now three
  parts:
  - **Test:** "Card order" (was "Test card order"), "Move on after an answer" (was "Auto-progress
    after multiple choice"; options Off / After a right answer / After every answer), and "Pause
    before moving on", now in seconds. It's still saved as `learnPauseMs`, so no migration was
    needed.
  - **Review:** Show Thai script.
  - **Scheduling (Test and Review):** the three waits and Desired retention. They were under
    "Review mode", but Test answers use the same schedule: a wrong one counts as Very Hard, a
    right one as Hard. The help says so.
  - **Smart order is gone** (prefs `srsOn`, with `isDue`, `boxForStability`, `BOX_WEIGHTS` and
    `boxWeightedQueue`). It put due cards first in Test, and spacing is now Review's job. Test is
    every word once per round: random with never-answered words first, or list order.
    - Checked in Chromium: 3 new and 5 answered words gave NNNooooo.
- **Read all's settings moved to Topics** (2026-10-08, at the user's request, after a review of
  what belongs where). Repeats, Pause between words and Speak English too only affect the Topics
  page's Read all, so they sit at the end of Topics under a "Read all" subheading. "Read-aloud
  repeats" became plain "Repeats".
  - **Repeats now defaults to 2** (was 1). Settings are saved in full, so the `read-repeats-2`
    migration moves a saved 1 to 2. A value the user picks afterwards sticks.
  - **The rest stayed:** Voice, Thai speed, Spelling and Offline audio affect cards and the
    Topics page alike, so they stay in Audio.
- **What moved:** Spelling went from Display to Audio. The Confirmations section's two settings
  joined Wordlists, beside the buttons they confirm: "Confirm “Add all to Review”" / "Ask before
  adding every word in the list", and the same for Remove.

Search doesn't look at section names, so each Flashcards group has
"flashcards" in its `data-search`.
- **Accordion** (since 2026-10-05): the sections start closed, and opening one closes the others.
- **Searching** opens every section with a match, and clearing the search closes those again
  (`data-search-opened`).

**Theme** (Display, added 2026-10-06): `theme` is one of `dark` (the default, the original
look), `charcoal`, `light`, `night`, `black` or `eink` (2026-12-03). Dim, Sepia and Match device (`system`) were added at first and removed
on 2026-10-07 at the user's request. A saved removed value shows as Dark, both in `applyTheme()`
and in the inline script.

- **Charcoal** (2026-10-13, the user's request: a best-practice dark theme beside Black). What the
  guidelines say, and how it follows them:
  - **WCAG 2 contrast:** text at least 4.5:1 (7:1 for AAA), large text 3:1, and the boundaries of
    controls (borders, outlines) 3:1 (1.4.11 Non-text Contrast). Charcoal: ink 11–14:1, secondary
    text 5.9–7.6:1, button text 9.5:1, borders 3.0–3.4:1, round-button outlines 4:1.
  - **Material Design's dark theme:** a dark grey page (#121212-ish), not black, which smears on
    OLED screens when scrolling and makes bright text glow (halation, worst for people with
    astigmatism); off-white text, not white (87% and 60% white for primary and secondary);
    surfaces lighter the higher they sit; desaturated colours, as saturated ones vibrate on dark.
    Charcoal: page #1b1c1f, panels #24262a and #2e3035, text #e8eaed, Google's softer
    green / yellow / red / blue for the ratings and tones, a paler orange accent. Its greys lean
    slightly blue, as Google's do (the user found neutral greys brownish on the iPhone).
  - **Apple's HIG** allows a true black base (Black follows that) but asks for 4.5:1, ideally 7:1.
  - A check (`contrast.py` in the session, ratios as above) also found Dark's borders at 1.2–1.3:1
    and its round-button outlines at 2.3:1, under the 3:1 rule. Raised the same day (the user's
    call): borders #5a6681 (3.0:1 on the panels, from #262b36), outlines #67738c (3.6:1), hover
    #76829c.
- **E-ink** (`eink`, 2026-12-03, the user's request, for an old ~10" Boox; the research and plan are
  docs/eink-theme.md). Picked by hand, as a Boox reports a colour screen, so `(monochrome)` and
  `(update: slow)` wouldn't find it. Last in the list, as the lightest. The user's calls:
  - light only;
  - one grey (#555) for secondary text, accepting that the fast refresh modes round it to black;
  - Progress's calendar as dots of five sizes, not greys, which the fast modes lose;
  - the rest to my judgement, "we can always iterate".

  What's in it:
  - **Tokens:** black and white only, no washes, shadows, blur or dimming backdrop.
  - **Overrides:** every rule is under `:root[data-theme="eink"]` in the E-ink section at the end of
    styles.css, so the other themes are untouched (the user's call). A before/after screenshot
    comparison of Dark, Light and Black across seven pages came out identical, apart from the random
    card and answer order.
  - **States:** meaning that was in a colour is in a shape:
    - selected, current and playing are inverted;
    - Flashcards' right pick is inverted with ✓, a wrong one dashed with ✗;
    - Listen and Spelling get a solid or dashed 3px edge;
    - the word being read is underlined;
    - the strength scale goes white, dotted, hatched, black (on the Alphabet tiles, by edge weight);
    - right/wrong dots are filled or hollow;
    - Time's night hours are ruled underneath;
    - "Where the time went" drops its six-colour bar for its key.
  - **Motion (app.js):** `EINK()` and `STILL()` (reduced motion or E-ink) replace the swipe
    handlers' own media queries. Smooth scrolling is off, and a swiped card doesn't follow the
    finger: its edge says Yes or No.
  - **Write's pad:** draws the letter as an outline (a 30% fill is a grey), missed parts hatched
    instead of red, and the start as a ring, with the messages to match ("hatched parts", "ring").
    Other themes draw as before.
  - Checked headless with `learnthai-shots-out/eink_probe.py` at 390×844 and 702×936 (a 10" Boox),
    including copies posterised to two levels (the fast modes).
- **Control outlines (`--control-border`) apart from container borders** (2026-10-13, the user's
  call, for Light and then Night): buttons, inputs, the segmented rows, the topic button, ⚙, the
  answer and grade buttons, letter tiles, the reader's toggles, the settings' action buttons and
  switches (their "off" track) and the auto-play badge's ring are outlined at 3:1 on every
  background (page, panel and raised panel) in every theme; cards, panels, tables, rows and
  dividers keep `--border`, which may be fainter (Light and Night keep their soft ones, with the
  cards' shadows). Light: outlines #8a8782 (3.0–3.6:1), round buttons the same, the accent #9e5a00
  (4.5:1 on the raised grey, from #a35d00). Night: #79664e (3.0–3.5:1), round buttons #816c53.
  Dark #606d8a and Charcoal #727982 (their borders were 2.6–2.7:1 against the raised panel).
  `--border-strong` (hover, the switches' track was its old user) is a step stronger than the
  outline in every theme.
- **The list is darkest to lightest** (the user's call): Black, Night, Dark, Charcoal, Light, by
  page luminance (Night's page is a hair darker than Dark's).
- **Black** (2026-10-13, the user's request, after the Grok app): white text on a pure black page
  (`--bg` #000, no glow), panels just off black (#0a0a0a, #151515; #111 and #1c1c1c at first, darker
  at the user's request), borders #666 to set them apart (#262626, #333 and #444 were all too dark
  on the user's iPhone; now #626875), all the greys a little blue (the user found the theme
  slightly brown, likely the iPhone's True Tone warming neutral greys), secondary
  text a light grey, and the plain buttons' text lighter still (`--button-ink` #d6d6d6: the tabs,
  the segmented rows, ghost buttons; it's `--muted` in the other themes). A card's back is as dark as its
  front (`--card-back`; a shade lighter in the other themes), at the user's request
  (#b4b4b4, about 10:1 on black), the accent and rating colours a touch brighter. The status bar
  goes black too. On a phone the Settings page now has the page's background (it had the panel
  colour, from when it was a sheet), so its lists show as panels in every theme.
- **Palettes:** each theme is a set of CSS variables in `styles.css`. Dark is plain `:root`; the
  others are `:root[data-theme="…"]`. Every colour in the styles comes from a variable, including
  hovers, the top bar, the modal backdrop, the danger tints, `--on-accent` (text on accent
  buttons) and `--bg-glow` (the page gradient). A new theme is just a new block. Light themes
  also set `color-scheme: light`, so native controls (selects, checkboxes, scrollbars) match.
- **Applying it:** `applyTheme()` in `app.js` sets `data-theme` on `<html>`, or removes it for
  dark. It also sets `<meta name="theme-color">` (the iPhone status bar) to the theme's `--bg`. An
  inline script in `index.html`'s `<head>` applies the saved theme before first paint, so a light
  theme never flashes dark on load.
- **Contrast:** text is at least 5:1 against its panel in every theme (checked: ink 10–16:1;
  muted, accent and the rating colours 5–10:1).
- **Round icon buttons** (2026-10-10, the user's report from the iPhone): in Dark and Night the card's
  speaker, ⟳ and ก buttons and the ‹ › arrows were hard to see. They were `--panel-2` or `--panel`
  on the card with a `--border` outline, all within a shade of the card. They now use their own
  tokens: `--control` (fill, a step lighter than the card), `--control-line` (a visible outline)
  and `--control-ink` (brighter icons than `--muted`). Light keeps its old values. The arrows' hover
  now matches the card buttons (accent icon and outline).
- **Next (›) is filled with the accent** in every theme, like Recall's ⟳ before the answer, so it's
  clear what to press. It's plain again when disabled at the end of the list.
- **Rationale given to the user:**
  - No colour scheme is shown to improve memory directly.
  - Dark text on a light page reads more accurately (positive-polarity studies, e.g. Piepenbrock
    et al. 2013).
  - Softer contrast avoids halation, i.e. bright text blooming on black, worse with astigmatism.
  - Night is warm, dim and low in blue light for studying in bed, since sleep consolidates
    memories (cf. Chang et al. 2014 on evening screens).
  - "Hard-to-read fonts aid recall" (the disfluency effect) didn't replicate, so it isn't used.

**Text size** (Display, added 2026-10-03) has five steps, -2 to 2, and `TEXT_SCALES` maps them to
0.8, 0.9, 1, 1.15 and 1.3.

- **How it works:** `applyTextSize()` sets the `--fs` CSS variable on `<html>`. It runs first
  thing in `init()`, so text never jumps size on load.
- **What scales:** content `font-size`s are written `calc(<size> * var(--fs, 1))`. That covers
  cards, Test-mode answers, the wordlist, the deck picker and settings.
- **What stays fixed:** the top bar, tabs, segmented controls, deck button and icon buttons, so
  the layout can't break.
- **Phone details:**
  - Inputs use `max(16px, …)`, because iOS zooms into anything smaller.
  - The card's height grew with `--fs`, so the longest card (เหี้ย, about 175 characters) still
    cleared the corner buttons at the largest size. Since 2026-10-12 a phone's card is sized to the
    screen instead (sizeCards; see "Flashcards fit a phone screen"), and the text shrinks to fit it.
- **Default:** step 1, Larger (1.15), since 2026-10-18 (the user's call; see "Defaults: Thai at
  0.7×, text Larger"). Step 0, now called Medium, was the default from 2026-10-03, after notes and
  descriptions went from 12–13px to 14–16px.

**To add a setting:**

1. Add a default to `DEFAULT_SETTINGS`.
2. Add a `.setting-group` with `data-search` in `index.html`.
3. Add the element to `els`.
4. Set its value in `renderSettings()`.
5. Add a listener in `bindSettings()`.

**Confirm dialog** (`confirmDialog`, 2026-10-06): the app's one confirm component, a small
centred card on every screen size (mobile.css turns the other modals into full-screen sheets).

- **Call:** `await confirmDialog({ title, message, confirmLabel, cancelLabel, setting, danger })`
  resolves `true` for the confirm button, `false` for Cancel, the backdrop or Escape. `message`
  can hold `\n` line breaks. Focus starts on the confirm button, so Enter confirms.
- **`danger`** (for what can't be undone): a red confirm button, and focus starts on Cancel so
  Enter doesn't confirm. No `setting` with it: these always ask.
- **"Don't ask again":** with `setting` (a boolean setting, `true` = ask), the dialog shows the
  checkbox. Ticking it and confirming sets the setting to `false`; ticking it and cancelling
  changes nothing. While the setting is `false`, the call resolves `true` straight away.
- **To add one:**
  1. Add the setting (default `true`) to `DEFAULT_SETTINGS`.
  2. Add a checkbox with `data-confirm-setting="<name>"` to Settings, in the section of the page
     that asks (the Wordlists ones are in Wordlists).
     `renderSettings` and its listener handle every such checkbox, so no `els` entry is needed.
  3. Call `confirmDialog({ …, setting: '<name>' })`.
- **Uses:**
  - **Wordlist "Add all to Review"** (`confirmAddAll`): "Add all 22 words in <deck> to Review?",
    or "Add the 3 words in <deck> that aren't in Review yet?" when some already are.
  - **Settings → Reset** (`danger`, always asks): "Reset all progress?", "Reset the Review list?"
    and "Reset all settings?".
    A toast confirms when it's done (this replaced the browser's `confirm()` / `alert()`).
    - **"Reset current topic" was removed** on 2026-10-06 at the user's request.
    - **"Reset Review list"** empties `store.reviewWords` (the "Only words I add" list) and keeps
      progress, so re-adding a word carries on. With nothing in Review it just says so. The
      Settings order is: progress, Review list, settings.
    - **"Reset settings"** clears `store.settings`, so every value falls back to `DEFAULT_SETTINGS`.
      It keeps `offlineAudio`, so downloaded audio stays downloaded. It then re-renders what
      settings drive directly, without redrawing the card, which would play its word.
    - **"Start over"** (2026-11-26, the user's call: "a reset all option… clear everything except
      cached audio"; the name was mine, as "Reset all" read too close to "Reset all progress").
      The last row, as the biggest. `startOver` empties the store, as on a new install: progress,
      lists (word, phrase and story), known words, settings, page choices. It keeps only
      what the downloaded audio needs: the clips themselves (IndexedDB, not the store), the prefs
      that keep them in step (`AUDIO_PREFS`: the clip-list signatures and the saved count), and
      `offlineAudio` if on, as Reset settings does. Then it reloads, as loading a backup does, so
      nothing in memory outlives it; the `sessionStorage` note shows "Started over" after. The
      dialog says to export a backup first (it's under App, just above).
  - **Settings → App "Delete downloaded audio"**: not `danger`, since clips download again as
    they're played. A toast confirms.
  - **Wordlist "✓ All in Review"** (`confirmRemoveAll`): once the whole deck is in Review, the same
    button removes it all: "Remove all 22 words in <deck> from Review? Your progress on them is
    kept." With a mouse, hovering it reads "− Remove all" (both labels share one grid cell, so the width
    doesn't change).

**Toast** (`toast(message, { ms, tone })`, 2026-10-06): a pill at the bottom of the screen that
fades in, then out after `ms` (default 2000). A new one replaces any still showing. It's
`role="status"` (read out by screen readers), ignores taps (`pointer-events: none`), and sits above
the "new version" bar when that's showing. `tone: 'good'` makes it green.
- **Uses:**
  - **The 🔁 / ✓ on a Flashcards card:** "✓ Added to Review" / "Removed from Review". It doesn't
    name the word, since that could give away the side of the card not yet seen.
  - **Wordlists:** the row button ("✓ Added เวลา to Review" / "Removed เวลา from Review") and
    the whole-deck button ("✓ Added 22 words to Review" / "Removed 22 words from
    Review"). These name the word, since it's on screen anyway.

**Arrows** (2026-10-06): every → shown in the UI is an inline SVG (`.arrow-icon`), not the →
character, which some fonts draw noticeably low.
- **Static text** uses the SVG in `index.html`. Text set from JS goes through
  `textWithArrows(el, text, { caps })`, including content from `decks.json`: topic descriptions
  (picker, Wordlists heading) and card notes (card back, Wordlists, Review). 8 descriptions and 2
  notes contain → as of 2026-10-06.
- **Centring:** `vertical-align: middle` centres it on lowercase letters; `.caps` centres it on
  capitals, for the "EN→TH" tag in Review's word breakdown. Measured within 0.3px of centre
  everywhere.
- **Screen readers** read it as "to" (`role="img" aria-label="to"`). The one in the confirm
  dialog's "Settings → Wordlists" pointer is `aria-hidden`.
- **The one exception** is the "Next (→)" tooltip, since a `title` can't hold markup.

---

## Spelling (2026-10-06), `spell.js`

Every word and phrase card has a spell-aloud button (ก with sound waves, `spellIcon()`) that reads its
spelling aloud, lighting each part of the Thai as it's read. The spelling was also written out on the
card back (`#card-spelling`, `#review-spelling`) until 2026-10-09; the user found hearing it enough, so
that line went.
- **On the card:** bottom left (since 2026-10-07, at the user's request; it was bottom centre).
  🔊 moved to the top right, ⟳ stays bottom right, and the "1 / 24" badge is top left.
  - It's always on the back.
  - It's on the front only in Thai → English mode, where the front shows the Thai (added
    2026-10-06 at the user's request). In English → Thai mode the front is English, and spelling
    the Thai there would give the answer away.
- **In Wordlists:** on each row, between the Review button and the speaker.
- **Every card has a spelling** (2026-10-07, the user's call: "every word / letter has the icon").
  `isSpellable` is now simply "`letterSpelling` names something", which is true of all 5,787
  cards.
  - **Lone letters, marks and numbers:** a lone letter spells as its name (ก → ก ไก่), a mark on ◌
    as the mark's name (◌่ → ไม้เอก), and digits as names (555 → 5 ห้า · 5 ห้า · 5 ห้า; digits now
    show their name, like letters).
  - **The old rule was a bug:** it needed two or more consonants, meant to skip lone letters. That
    also skipped 235 one-consonant words, including ค่ะ, ไม่, ได้, ดี, ไป, แม่, น้ำ and นะ.
  - The school method covers 98.1% of cards; the rest use letter names.
- **Three styles** (Settings → Audio → Spelling since 2026-10-07, was Display; `settings.spellingStyle`):
  - **School method (`school`):** สะกดคำ. Each syllable is built up: consonant sound +
    vowel name (+ final sound) → syllable, then the tone mark's name and the toned syllable.
    Words of several syllables end with the whole word; a phrase spells word by word and ends with
    the whole phrase.
    - บ้าน: บอ – อา – นอ – บาน – ไม้โท – บ้าน
    - สบาย: สอ – อะ – สะ · บอ – อา – ยอ – บาย · สบาย
  - **Letter names, as written (`letters`; the default from 2026-10-06 to 2026-10-09, when the
    `spelling-letters` migration moved saves off the school method):** dictation. Every symbol in
    written (typing) order by its name, so leading vowels come first.
    ข้าว: ข ไข่ · ไม้โท · สระอา · ว แหวน.
  - **Letter names, vowels whole (`vowels`, `vowelSpelling`; added and made the default on
    2026-10-09, the user's request; the `spelling-vowels` migration moves saves on `letters`):**
    - **Why:** as written, a vowel in several parts was named piece by piece. เรียน was
      สระเอ · ร เรือ · สระอี · ย ยักษ์ · น หนู, which hides that เ-ีย is one vowel, and the ย ยักษ์
      sounds like a consonant.
    - **Each syllable:** its consonant(s), its vowel named once (all its parts light up together),
      the final and any silent letters in written order, then the tone mark, with a syllable pause
      between syllables. เรียน: ร เรือ · สระเอีย · น หนู. เพื่อน: พ พาน · สระเอือ · น หนู · ไม้เอก.
    - **Which vowels are named whole:** `WHOLE_VOWELS`, the vowels written in several parts: เ-ะ,
      แ-ะ, โ-ะ, เ-าะ, เ-า, เ-อะ, เ-อ, เ-ียะ, เ-ีย, เ-ือะ, เ-ือ, -ัวะ, -ัว and -ือ. It also covers
      the short forms before a final: เ-็ (เป็น, สระเอะ), แ-็ (แข็ง, สระแอะ) and เ-ิ (เดิน, สระเออ).
      เลย is ล ลิง · สระเออ · ย ยักษ์, because เ-ย is เออ with ย as its final.
    - **Named part by part, as before:** a one-part vowel (สระอา, ไม้หันอากาศ, and อ อ่าง in ก่อน
      or ว แหวน in สวน, as Thais name them), ็อ (ล็อก), รร and ไ-ย.
    - **How:** it uses the school method's reading of the word (`reading()`, split out of
      `schoolSpelling`). Each syllable records where its onset (`onAt`) and its vowel's part of
      the word (`vAt`) are. So it covers the same 98.1% of cards and falls back to as-written for
      the rest. A hidden vowel (คน, สบาย's สะ) has nothing written, so nothing is named for it. A
      reused letter (ผลไม้'s ล) is named once. ๆ is named where it's written.
    - **Audio:** 13 new parts (the whole-vowel names, such as สระเอีย), so 4446 became 4459.
    - **Lighting:** a step whose characters aren't all neighbours (a vowel written round its
      consonant) gets a box on each part (`lightParts`), so the consonant between them stays
      unlit. One box round ีย would have covered the ร under the ี.
    - **Checked** in the reader's pop-up on โรงเรียน and เพื่อนบ้าน, in headless Chromium. With no
      saved setting it used the new style, and a saved school-method setting was kept.
      Flashcards and Recall still light each step.
    - **Tapping a part of a whole vowel** (2026-10-10, the user's request): it says the whole
      vowel and lights all its parts. In เช้า, tapping เ or า says สระเอา; ช and the tone mark are
      named as before. This works in the pop-up and on Flashcards and Recall (`tappedPart`). Whole
      steps are marked `vowel: true` in spell.js. With spelling set to "Letter names, as written",
      a tap still names just the part it hit.
- **How the school method is worked out (`schoolSpelling`):** Thai doesn't mark syllables or every
  vowel, so the parser tries every reading the spelling allows and keeps the one whose sounds match
  the card's transliteration, syllable for syllable.
  - Matching ignores tone, vowel length and aspiration: only the grouping into syllables is being
    checked.
  - It handles:
    - hidden vowels: คน โอะ, สบาย อะ, บริษัท ออ, อักษร ออ + ร
    - reused finals: ผลไม้, วิทยา, จักรยาน = จัก-กระ
    - clusters, silent leading ห and อ, รร (กรรม, ภรรยา), ฤ, ไทย
    - silent letters: ์, ญาติ, บุตร, พุทธ
    - loanwords with ร์ before a final (พอร์ต)
    - a leading vowel belonging to the second consonant (เสมอ = สะ-เมอ)
    - ๆ
  - If nothing matches, it returns null and the letter names are used. As of 2026-10-06 it spells
    5442 of 5496 words and phrases (99%). The rest are abbreviations, digits, irregular loanwords
    and transliteration oddities.
- **Reading aloud (`speakSpelling`):**
  - Each step plays its recording from the manifest's **`sp`** section, falling back to the
    browser voice.
  - The final whole word or phrase uses the card's own recording.
  - **Pace** (2026-10-06, the user found it slow): `SPELL_STEP_PAUSE` (180 ms) between parts and
    `SPELL_SYLLABLE_PAUSE` (450 ms) between syllables and words. That's all the gap there is,
    because the part recordings are trimmed (below). Before, every part was a 1.87 s clip with
    about 0.4 s of speech, so there was 1.4 s or more of silence after each letter.
  - **Parts are fetched up front** (`fetchSpellingParts`, 2026-10-07). Pressing the button fetches
    all of the word's parts at once, in parallel, as blob URLs, and each plays as the one before
    ends. Before, each part was loaded only when its turn came, by the `<audio>` element through
    the service worker, so every letter waited on a request.
    - **Test:** 400 ms of network latency, nothing saved, สวัสดี (6 parts). Old: 8.0–8.3 s, with
      1.4–1.5 s between letters. New: 6.1–6.3 s, with about 1.0 s between letters; with no
      latency it takes 5.6 s.
    - A part that fails to fetch falls back to `speakAndWait`. The blob URLs are revoked when the
      spelling ends.
  - **Stopping:** while a spelling plays, its buttons get `.playing` (accent colour, pulsing
    waves, `aria-pressed`). Pressing a spell button for the word being spelled stops it. Any
    other audio stops it too, and so does moving to another card, even in English → Thai, where
    the move itself is silent.
- **Recordings are per part, never per word** (the user's call):
  - `node tools/spelling.mjs --write` lists every distinct spoken step across all cards and both
    styles (letter names like กอ ไก่, sounds, vowel and tone-mark names, syllables, the words of
    phrases): 4060 parts, then 4113 once every card had a spelling. The 53 added were mostly
    one-consonant syllables, plus the letter names ฃ ขวด, ฅ คน and ฌ เฌอ.
  - `tools/gen_audio.py` records them under `sp`, so a part never clashes with a card's text. For
    example, the vowel step อา isn't the Thai Script card อา, whose recording says สระอา.
  - Recordings are named by what's said, so a part that's also a card word reuses that file.
    Only 2465 were new.
  - **Trimmed** (2026-10-06): edge-tts pads every clip with about 0.2 s of silence before and
    1.2–1.5 s after.
    - `gen_audio.py` cuts parts to 0.03 s before and 0.1 s after the speech. It uses ffmpeg
      `silenceremove` at −50 dB peak, once forwards and once on the reversed clip, then re-encodes
      at edge-tts's own 24 kHz mono 48 kbit/s. Clips went from 1.87 s to about 0.4–0.9 s, and
      checks with `silencedetect` showed no speech lost.
    - A trimmed part has its own name (`trimmed_name`, `trim` in the hash). That way a card's
      recording of the same text stays untrimmed, and phones that cached the old part fetch the
      new one.
    - It's made from the untrimmed recording when one exists, else from a throwaway recording.
    - Card recordings stay untrimmed: their trailing silence is the gap between words in Read
      all.
- **Card back layout:**
  - The back's text sits in `.face-body`: centred when it fits, scrolling when it doesn't, with
    the corner buttons fixed.
  - Spacer pseudo-elements do the centring, because `justify-content: center` would cut off the
    top of overflowing content.
  - The longest spelling (about 280 characters, an idiom) fits a 390px phone without scrolling.
- **Check coverage after content changes:** `node tools/spelling.mjs --failed 60` lists words
  that fall back; `--samples --random` prints spellings to eyeball.

## Audio / TTS (2026-10-02)

**Auto-play on/off** (2026-10-09, the user's request). Normally a card says its Thai by itself
when it shows it. The user wanted that off when learning to recognise letters, because the sound
gives the answer away: ก ไก่ says "chicken".
- **The control:** a small **A** badge on the edge of each card's speaker (`.auto-badge`, on
  Flashcards' card and Recall's, front and back). Filled means on; grey with a slash means off.
  Tapping it toggles pref `autoPlay` (default on) and shows a toast. The speaker itself still plays
  on demand.
- **What it gates:** `autoPlayOn()` covers every auto-play call. On Flashcards' card that is
  showing a card, flipping it, and answering in Recognition. On Recall it is presenting a card,
  revealing the answer, and turning the card.
- **Listen:** auto-play is always on, because the sound is the question, and its A is hidden.
- **Hiding:** an A also hides with its speaker, as on Recall's English → Thai front
  (`renderAutoBadges`).
- **Keys:** the card's keydown now ignores keys aimed at buttons on it. Before this, Enter on the
  speaker or the ⟳ also flipped the card.
- **Tested:** headless Chromium at phone and desktop sizes. The test uses real clicks, because
  auto-play needs a user gesture and scripted `.click()` doesn't count as one. It counted plays
  in each mode and direction.

Thai and English audio are **pre-generated neural-voice MP3s**, made with
[edge-tts](https://pypi.org/project/edge-tts/) and stored in `data/audio/`. Browser
`speechSynthesis` is the fallback, and a setting switches back to it entirely.

### Why edge-tts

- Browser `th-TH` TTS is robotic and gets tones wrong.
- Earlier candidates were Forvo (needs an API key, 500 req/day, per-word only) and local models
  (XTTS-v2, F5-TTS, Piper; all need installs, some a GPU).
- edge-tts was already installed (anaconda base `python3`, v7.2.8), needs no API key, and uses
  Microsoft's Azure neural voices. User listened to tone minimal sets (ใหม่/ไหม/ไม้/ไม่,
  ข้าว/ขาว/เข้า, มา/ม้า/หมา) and approved.
- **Caveat:** it uses the unofficial Edge "Read Aloud" endpoint, which can break or get blocked
  without warning. Because samples are generated once and kept, only *new* cards depend on it
  still working.
  - **It did break once** (2026-10-14): every request got HTTP 403 at the websocket handshake,
    even a single one. The clock was right; the client's Edge version string was what Microsoft
    now refused. `pip install -U edge-tts` (7.2.8 → 7.3.1, with the user's OK) fixed it. A 403 on
    everything means: upgrade first.

### Voices

| Use | Voice | Notes |
|---|---|---|
| Thai | `th-TH-NiwatNeural` (male) | Reliable: 0 failures across ~1000 requests. |
| English | `en-GB-SoniaNeural` (female) | User wants British, not US. Others: Ryan, Thomas (m), Libby, Maisie (f). |
| English gloss containing Thai script | `th-TH-NiwatNeural` | The en-GB voice silently drops Thai script. Applies to 2 cards: "formal version of เถอะ", "just (variant of เพิ่ง)". User OK with Niwat's accented English **only** for these. |

`th-TH-PremwadeeNeural` (the only other Thai voice) fails intermittently with
`NoAudioReceived`: 8 of 12 tone-test requests failed, some still failing after 3 retries. Avoid
it.

### Generator — `tools/gen_audio.py`

```bash
python3 -u tools/gen_audio.py            # generate whatever is missing (run after editing decks.json)
python3 -u tools/gen_audio.py --prune    # also delete samples no card references any more
python3 -u tools/gen_audio.py --help     # --th-voice, --en-voice, --rate, --jobs, --attempts
```

- **Output:** `data/audio/<sha1(voice|rate|spoken text)[:16]>.mp3`, plus `data/audio/manifest.json`:
  `{ "th": {voice, rate, files: {<card.thai>: <file>}}, "en": {…, files: {<card.english>: <file>}} }`.
  Keys are the exact card strings, so the app looks up `c.thai` / `c.english` directly and never
  needs to hash anything.
- **Voice and rate are in the hash.** Changing either regenerates everything rather than mixing
  voices; run with `--prune` to drop the old files. Editing a card's text likewise produces a new
  file and orphans the old one.
- **Text rewriting** (`spoken_text`), only where reading the card verbatim sounds wrong. The
  checks compared clip lengths against a spelled-out version of the same text.
  - **English alternatives:** `a / b` → `a, b`, because the voice otherwise runs alternatives
    together with no pause. `yes/no` → `yes or no`.
  - **English symbol-only brackets** like `(≠)`, `(≥)`, `(∀)` and `(∃)` are dropped, because the
    voice reads the symbol out as well (about +1 s each). Brackets containing letters or numbers,
    such as `(x²)`, `(H₀)`, `(½)` and `(π)`, read fine and stay.
  - **Thai digits** (๐–๙) become 0–9. Niwat all but skips Thai digits (0.6 s for the ten digits,
    against 2.2 s as words) but reads Arabic digits in Thai.
  - **Thai `555`** (internet laughter) becomes `ห้า ห้า ห้า`. Read as a number, it came out as
    "five hundred and fifty-five" (0.95 s, the same length as ห้าร้อยห้าสิบห้า).
  - **Left as-is** because they read fine:
    - English `+ − × ÷ =`, `...`, `4 — four` and ranges like `1–4 pm`
    - Thai ๆ, read as a doubled word
    - Thai `พ.ศ.`, read as an abbreviation
    - Thai `ถ้า...ก็`, which gets a pause
- **Card `say` field (2026-10-03):** an optional `say` replaces what the Thai voice reads, while
  the manifest stays keyed by `card.thai`. Thai Script uses it so that a lone letter or mark is
  read by its name (ก → กอ ไก่, ◌่ → ไม้เอก). The app's browser-TTS fallback reads `say` too
  (`sayText` in `app.js`). The generator warns if one `thai` string ends up with two `say` values.
- **Robustness:** up to 5 attempts per sample with exponential backoff. Files are written to
  `.part` then renamed, so the server never serves a half-written file. The manifest is rewritten
  in a `finally`, so a Ctrl-C'd run still leaves a usable manifest; just re-run to finish.
- **Size** (2026-10-02, after the big expansion): 3744 unique Thai + 4013 unique English
  strings = 7757 files, ~99 MB (~12 KB each); the whole project is ~105 MB,
  ~1 s per request.

### App side (`app.js`)

- **Tap-to-play Thai in notes and topic paragraphs** (2026-10-08, the user's pick from "what
  else"). 576 notes had an example like ยิ่งเร็วยิ่งดี = the sooner the better that could be read but
  not heard.
  - **What plays:** each run of Thai words in a card's `note` or a topic's `about` is a tap target
    (`.say`, dotted underline, accent while playing). This works on the Topics list, the Browse
    and Recognition card back, the Recall card back and the paragraphs. The tap stops propagation,
    so it never flips a card.
  - **What doesn't:** a run is playable if it has a consonant, doesn't start with a vowel or tone
    mark (a spelling note's –ือ), and isn't a list of one- or two-letter items (ด ต ถ ท ธ …).
  - **The rule lives twice,** in `THAI_RUN` / `playableThai()` in app.js and `THAI_RUN` /
    `playable_thai()` in gen_audio.py. Keep them in step. On 2026-10-08 both picked the same
    1441 runs, checked by a script.
  - **Recording:** gen_audio records each run under manifest `th`, like a card's Thai, so
    `speakAndWait(run, 'th')` finds it. A run that is a card's Thai keeps that card's sample,
    so a lone letter says its name. About 700 new clips, roughly 8 MB. The offline download takes
    every manifest clip, so it includes them.

- **Setting:** `settings.audioSource`, either `'samples'` (default) or `'browser'`. It's under
  Settings → Audio → **Voice**. The help text shows per-language coverage (e.g. "Thai 975 of 975"),
  which is a quick way to tell whether the generator needs re-running.
- **Loading:** `loadAudioManifest()` is fetched alongside `decks.json` in `init()`. A missing or
  broken manifest gives empty maps, so everything falls back to TTS and nothing breaks.
- **Playback:** `speakAndWait(text, lang)` plays the sample when the setting is `samples` and the
  manifest has the text. If there's no sample, or the file fails to load, it falls back to
  `ttsAndWait()` (browser TTS).
- **Mute** (Settings → Audio, 2026-10-17): `playSample()` and `ttsAndWait()` resolve at once and
  play nothing; see "Mute (2026-10-17)".
- **Stopping:** there's one shared `Audio` element (`sampleAudio`). `finishSample` holds the
  resolver for the in-flight playback, and `stopAudio()` (used by `speak()` and `stopReadAloud()`)
  pauses it and resolves the pending promise, so the Read-all loop can't hang when stopped
  mid-word. `stopAudio()` also cancels TTS.
- **Preloading:** `selectDeck()` calls `preloadDeckAudio()`.
  - **What it fetches:** the deck's Thai clips, then its English clips, four at a time, held as
    blob URLs in `sampleCache`.
  - **Playback:** `playSample()` plays the blob through `cachedSampleUrl()`, so a played clip never
    waits on the network.
  - **Cancelling:** a new deck aborts the previous preload, and the browser-voice setting turns
    preloading off.
  - **Memory cap:** an LRU cache of 600 clips (about 7 MB, roughly six decks); removed clips have
    their blob URLs revoked, except the one currently loaded in the player.
  - **Tests:** 11 Node checks against stub fetch and URL functions.
- **Thai speed:** `settings.thaiSpeed` is a multiplier from 0.5 to 1 (default 0.7 since 2026-10-18; 1 before), set under
  Settings → Audio → Thai speed. Changing it plays the current card as a preview.
  - Samples use `playbackRate`, which the browser applies without lowering the pitch. Loading a
    new `src` resets `playbackRate` to `defaultPlaybackRate`, so `playSample()` sets both.
  - Browser TTS uses `utterance.rate = 0.9 × thaiSpeed`; 0.9 was the existing Thai baseline, so
    behaviour at 1× is unchanged.
  - English is always 1×.
  - Below ~0.7× the stretching can sound warbly. If so, generate slower samples instead with
    `gen_audio.py --rate -30%`; that sounds more natural but is fixed per run.
- **Autoplay:** if the browser blocks autoplay (`NotAllowedError` before the first user gesture),
  playback resolves silently with no TTS fallback, because TTS would be blocked too.
- **What plays where:**

  | Trigger | Audio |
  |---|---|
  | Navigating to a flashcard; card 🔊 button; `P` key | Thai |
  | Wordlist row 🔊 | Thai |
  | Wordlist "Read all" | Thai, then English if "Speak English too" is on |

### Testing

No browser automation is available (no installs, see Constraints). The playback logic (the TTS
section of `app.js`, run as-is) was exercised in Node against stub `Audio`/`speechSynthesis`
objects. The 20 checks covered:

- sample vs fallback, and per-language lookup
- the browser setting
- stopping mid-sample
- a broken file, and blocked autoplay
- interrupting one playback with another
- Thai speed, for samples (surviving the `src` reset) and for TTS That
harness lived in the session scratchpad and wasn't kept. As of 2026-10-02 it had **not** been
click-tested in a real browser.

### Known gaps / ideas

- **English→Thai flashcards auto-play the Thai on navigation,** which gives away the answer. This
  predates the TTS work: `renderCard()` calls `speak(c.thai)`. Since 2026-10-04 it only does so
  while the Flashcards view is showing, because picking a deck from the Wordlist re-renders the
  hidden card and used to play it. `init()` sets the saved view before `selectDeck()` for the
  same reason.
- English is only spoken in Read-all; flashcards have no English audio.
- Thai speed is a single global setting; there's no per-deck speed and no quick toggle on the
  card itself.

---

## Frequency & slang research (2026-10-02), `research/`

This work feeds new decks; it isn't part of the app. Raw corpora aren't kept. The script
docstrings say where to download them.

**`research/slang/`** is a slang lexicon of 2045 Thai forms (404 offensive, 886 slang, 755
colloquial), built by `combine.py` and stored as `lexicon.json` / `.tsv`.

- **Wiktionary:** `wikt.py` pulls 18 Thai categories (slang, vulgarities, offensive, derogatory,
  internet slang, particles, interjections and others), 1816 entries with definitions. Wikimedia
  rate-limits anonymous API use (HTTP 429), so the script is serial, waits 1.5 s between
  requests, and backs off 60 s or more after a 429.
- **Web lists:** `web_*.txt` were hand-copied from about 13 learner, swearing, Gen-Z and
  LGBTQ+-slang pages; each file names its sources.
  - Their transliterations are unreliable, for example the ค่ะ/คะ tones are swapped on one page,
    so write fresh ones for cards.
  - Some sites refused (403), or the fetch tool's summariser declined to list profanity.
- **Register is coarse.** Wiktionary tags a whole word if any sense is slang, so common words
  like มัน, บ้าน and หมอ come out as "offensive". Count a term as genuine slang only if a web list
  sourced it or it's rare in written Thai (TNC count < 300).

**`research/freq/`** is spoken-Thai frequency, made by `subs.py` from the OpenSubtitles 2018 Thai
list (hermitdave/FrequencyWords).

- **Noise is removed before counting:**
  - mis-decoded UTF-8 (`เธ…`)
  - Latin text
  - subtitle credits
  - stray marks
- **Splitting phrases into words:** entries are space-separated *phrases*, so each is split into
  words with a unigram model over TNC words plus the slang lexicon. TTC and deck words are left
  out on purpose: their compounds (ไม่มี, ทำอะไร) don't match TNC's word boundaries and would
  distort the spoken-vs-written comparison.
- **Result:** 30.8M tokens, 28k words, with 0.1% left unrecognised. `subs_words.tsv` gives each
  word's rank, its TNC rank, `speech_skew` (spoken rate ÷ written rate, or `speech-only`), its
  lexicon register, and whether it's already in a deck.
- **Caveats:**
  - **The source is translated films (translationese).** พระเจ้า, โอ้, ที่รัก, เฮ้ and the archaic
    ข้า rank high.
  - **Subtitles soften swearing** into dubbing-style insults: ไอ้บ้า, สารเลว, ไอ้เวร, ระยำ,
    งี่เง่า. Real street profanity ranks low (เหี้ย #2890, ควย #9080, สัส #10769). Use the
    lexicon rather than frequency to choose slang and swear words.
  - **Names and fragments** pollute `speech_skew` at low written counts. Only compare words with
    a TNC count of at least 100.
- **Deck coverage:** our decks give their own card to 54% of the spoken top 100, 42% of the top
  500 and 25% of the top 2000.
  - **2026-11-14:** 100% of the top 100, 96% of the top 500, 90% of the top 1000 and 84% of the
    top 2000 have a card with exactly that Thai. `tools/frequency.py` writes those words, in this
    list's order, to `data/frequency.json` for Vocabulary's Most used.

---

## Thai font (2026-10-07), `fonts/`

The user found Thai "stylised" in Firefox on Linux. The font list ended with "Noto Sans Thai", the
modern **loopless** style, and Linux browsers picked it. iPhones use Thonburi, which is looped.
Now a looped face is embedded, as a file in the app rather than from a CDN (the user's wish), so
it's the same everywhere and works offline.

- **Two fonts, Settings → Display → Thai font** (`settings.thaiFont`): **Looped** (Noto Looped
  Thai, the default) or **Loopless** (Noto Sans Thai, the modern style, added at the user's
  request).
  - Each comes in Regular and Bold, under the SIL Open Font License 1.1 (`fonts/OFL.txt`, which
    holds both copyright lines and the licence text; Noto has no reserved name).
  - `data-thai-font="loopless"` on `<html>` switches `--thai-font`, which leads body's
    `font-family`. It's set by `applyThaiFont()`, and before first paint by the inline script in
    `index.html`, which also sets the theme. Reset settings goes back to Looped.
  - Only the looped Regular is preloaded.
  - Taken from the system's fonts-noto package and cut down with fontTools (`fontTools.subset
    --unicodes=U+0E00-0E7F,U+25CC --layout-features='*' --no-hinting --flavor=woff2`).
  - The result is about 10 KB per weight for looped and 8 KB for loopless, against 65–70 KB for
    the full fonts.
- **`@font-face` "Learn Thai Looped" and "Learn Thai Loopless"** in `styles.css`: Regular
  covers weights 100–500 and Bold 600–900. The `unicode-range` covers the Thai block and ◌, so only Thai characters use it and
  everything else stays in the system font.
  - It comes first in body's `font-family`, and "Noto Sans Thai" was removed.
  - `button, input, select, textarea { font-family: inherit }`, because buttons don't inherit by
    default and Thai shows up in them (Test answers, search boxes).
- **Loading:** `<link rel="preload" … crossorigin>` for the looped Regular. All four files are in
  `sw.js`'s SHELL, with the cache bumped to v5.
- **Checked in Chromium** with `CSS.getPlatformFontsForNode`: card Thai renders in Noto Looped
  Thai Bold (the embedded file), Test answers and Wordlists in Regular, and English text in the
  system font. Switching to Loopless gave Noto Sans Thai (the embedded file), applied before first
  paint after a reload. All four files were in the offline cache.
- **Looped font replaced, 2026-10-08:** it dropped tone marks.
  - **What I saw:** writing the Little Stories, เสือ เสื้อ เสื่อ showed as three "tigers".
  - **The bug:** Noto Looped Thai **1.00** (Debian's fonts-noto-core 20201225, the source of the
    files) positions a tone mark over an upper vowel (ิ ี ึ ื) 283 units *down*, onto the vowel,
    in its GPOS. So ่ vanished (นี่ → นี, ที่ → ที, ชื่อ → ชือ, เสื่อ → เสือ) and ้ collided with
    the vowel.
  - **Where:** this was in the font itself, not the trimming (HarfBuzz `hb-shape` / `hb-view` on
    the full .ttf did the same). It showed on every page since the font came in on 2026-10-07,
    on iPhone too.
  - **The fix:** the current release, **Noto Sans Thai Looped 2.000** (renamed upstream; from
    Google Fonts, `fonts.gstatic.com/s/notosansthailooped/v16`), places them correctly, ไม้ตรี
    and ไม้จัตวา included. It's trimmed the same way and saved under the old file names, so
    `styles.css`, the preload and `sw.js`'s SHELL list are unchanged.
  - **Other changes:** `SHELL_CACHE` went to v7 so installed copies fetch the new files, and
    `fonts/OFL.txt` has the 2022 Noto Project Authors copyright.
  - **Loopless** (Noto Sans Thai 2.000) was always fine.

## Phone layout (2026-10-03), `mobile.css`

`mobile.css` is loaded with `media="(max-width: 600px)"` after `styles.css`, so desktop is
untouched. It fixes what made the app cramped on iPhone:

- **Top tabs larger** (2026-10-08, the user's request). Topics | Flashcards were 13px everywhere
  (12px at ≤340px). They're now 16px on desktop, 15px on phones and 14px at ≤340px, with a little
  more padding. There's room since Review stopped being a third tab. The top bar's spare width,
  measured in Chromium, is 49px at 320, 55 at 360, 70 at 375 and 77 at 390. That's still above
  the ~30px kept for iOS's wider font from 375px up.
- **A third tab, Reading** (2026-10-08). The title became "Home" (was
  "Learn Thai") to make room. Spare width is now 15px at 320, 18 at 360, 33 at 375, 36 at 390
  and 76 at 430. That keeps the ~30px margin on iPhones (375 and up) but is tight on 320–360px
  screens.

- **Sideways overflow:** the controls bar didn't wrap, so the page was 502px wide on a 390px
  screen. Now the deck button gets its own row and the two toggles share the next.
- **Flashcard layout:**
  - `.card-row` uses `display: contents` inside a grid, so the card spans the full width, the
    answer pills sit below it, and prev/next sit under the thumb.
  - The card is `clamp(240px, 42vh, 380px)` tall instead of 16:9.
  - The corner buttons shrink from 72px to 48px, so they no longer cover the word.
- **Wordlist:** each table row becomes a grid card (text stacked on the left, 🔊 on the right).
  "Add all to Review" and "Read all" share their row in two equal halves, under the full-width
  topic button.
  The header row stays as a compact bar of column names.
- **Modals:** the deck picker and Settings become full-screen sheets; the deck rows
  drop the progress bar.
- **iOS details:**
  - Inputs are 16px, because iOS zooms into anything smaller.
  - `touch-action: manipulation` removes double-tap zoom and the tap delay.
  - Tap highlights are off.
- **Sheet scrolling on iOS (fixed 2026-10-03):** Settings stopped scrolling after opening a
  group, closing, and reopening. The fix had four parts:
  - **No auto-focus on touch screens:** opening a modal no longer focuses its search box
    (`TOUCH_SCREEN`). On iOS, focusing an input inside a fixed sheet shifts the page underneath.
  - **Page lock:** `html.modal-open` locks the page while any modal is open (`setModalOpen()`, used
    by all four open/close functions).
  - **Sheet sizing:** the sheet is sized `height: 100%` of the fixed `.modal`, not `100dvh`, which
    can disagree with it on iOS.
  - **Scroll containment:** `.modal-body` has `overscroll-behavior: contain` and `min-height: 0`.

  Settings also reopens scrolled to the top. Chromium can't fake touch scrolling in headless mode
  (synthetic swipes move nothing, even the plain page), so this was checked with wheel scrolling
  only. It still needs confirming on a real iPhone.
- **Sideways drift in sheets (2026-10-03):** a slightly diagonal swipe dragged the Settings content
  sideways. Two causes, both fixed:
  - **The sheets could pan sideways.** `.modal-body` now has `overflow-x: hidden;
    touch-action: pan-y pinch-zoom`.
  - **Something was a few pixels too wide.** Safari can size a `<select>` by its longest option.
    The setting rows are now `minmax(0, 1fr)` and the selects are `min-width: 0; max-width: 100%`.
    The hidden "Days per box" row also counted, because `.custom-intervals { display: flex }`
    overrode `[hidden]`; `styles.css` now has `.custom-intervals[hidden] { display: none; }`.

  The custom-interval inputs are now 16px too. This is also unconfirmed on a real iPhone.
- **Not covered:** iPhone landscape (844px wide) uses the desktop layout. There's no swipe
  navigation.

**Checking it:** `tools/phone_shots.py` drives headless snap Chromium through its DevTools
protocol, using a tiny stdlib WebSocket client because Node 18 has no WebSocket.

- It emulates iPhone 14 (390×844) and SE (375×667) and screenshots Learn, the card back, Test,
  Wordlist, the picker and Settings.
- It prints the page's `scrollWidth`; anything over the viewport width is sideways overflow.
- It uses a throwaway profile under `~/snap/chromium/common/`, deleted afterwards, and stops with
  an error if the app doesn't load.

---

- **Card Thai is about 15% larger** (2026-10-07, at the user's request), on Flashcards and Review:

  | Text | Desktop | Phone |
  |---|---|---|
  | `.thai` (card front, Review prompt) | `clamp(46px, 8vw, 92px)` | `clamp(36px, 36px + (100vw − 320px) × 0.18, 64px)` |
  | English → Thai answer (`.english.back-th`) | up to 69px | about 40px |
  | Test answer buttons (`.thai-pill`) | 32px | 27px |

  - **The phone size rises with screen width:** 36px at 320 (unchanged, since long phrases only
    just fit there), 49px at 390, 56px at 430.
  - **`fitCardText()`** shrinks the front's text a step at a time (to 70% at most) while it
    overflows the fixed-size card: a long phrase on a small screen, or a large Text size.
    - It runs after `renderCard`, on coming to Flashcards, on resize and Text size changes, and
      when fonts finish loading (`document.fonts` `loadingdone`). The embedded Thai font can
      arrive after the first fit, and it's larger than the fallback.
    - **Checked** against all 5,787 Thai strings: everything fits at full size at 390px and on
      desktop. On a 375×667 iPhone SE, การเปลี่ยนแปลงสภาพภูมิอากาศ shrinks to 43px.

### Layout: Auto, Mobile or Desktop (2026-12-05)

The user asked for "a display option… auto/phone/desktop view", named Auto / Mobile / Desktop (Settings →
Display → Layout, `settings.layout`, default `auto`). Auto is unchanged: the phone layout up to 600 wide.

- **How:** the 600px test lives in mobile.css's `<link media>`, styles.css's `@media (max-width: 600px)` and
  `(min-width: 601px)` blocks, and app.js `PHONE_LAYOUT`. An inline script after the stylesheets in
  index.html (`window.setLayout`) rewrites the link's media and those blocks' media text to `all` / `not all`
  (or back), before the first paint: inline scripts wait for the stylesheets above them. The head script
  reads the saved choice (`window.LAYOUT_PREF`). Other width queries (340, 360, 760, 900, 1000) are left to
  the real width. A new phone/desktop block in styles.css must use exactly `(max-width: 600px)` or
  `(min-width: 601px)` to follow the setting.
- **app.js:** `PHONE_LAYOUT` is an EventTarget whose `matches` is the setting, or `PHONE_WIDTH` on Auto;
  `applyLayout()` (at start, on the setting, after Reset) fires its `change` and a window `resize`, so
  More's rows, Stories' buttons and the cards' height redo themselves.
- **Mobile on a wide screen** is full width; the user's call: try it first, a narrower centred column can
  follow if wanted.
- **Desktop on a phone** is cramped (the word table runs off the side) and isn't laid out for it. The top
  bar wraps then (`:root[data-layout="desktop"] .topbar`), so ⚙, and the way back to Auto, stays on screen.
- Probe: learnthai-shots-out/layout_probe.py (each mode at 390 and 1280, on load and live).

## Offline & install (2026-10-04)

The app installs to the home screen and works offline. It needs HTTPS (or `localhost`), so it
works on the GitHub Pages site but not over `http://192.168.0.239`.

- **Install:**
  - On iPhone, a website can't trigger installation; it only happens through Share → Add to Home
    Screen. Settings → App → Install shows those instructions on iOS.
  - In Chrome (Android and desktop), the same spot shows a real Install button, driven by
    `beforeinstallprompt`. The iOS check comes first, because Chromium fires the event even
    with an iPhone user agent.
  - The user didn't want a first-visit banner.
- **`sw.js`:**
  - **App files (`SHELL`) are cache-first** in `learnthai-shell-v2`, precached on install. The app
    opens instantly whatever the connection.
    - **Why:** until 2026-10-06 they were network-first with a 4 s fallback. On a weak signal the
      user waited about 5 s to see the home page.
    - **Measured** with a local server adding a delay to every request (installed service worker,
      time until the home page's counts appear):

      | Delay per request | Network-first | Cache-first |
      |---|---|---|
      | 0 ms | 0.1 s | 0.1 s |
      | 300 ms | 0.7 s | 0.1 s |
      | 1500 ms | 3.1–4.9 s | 0.1 s |

  - **Updates (`refreshShell`):** each launch (navigation) revalidates every shell file in the
    background with `cache: 'no-cache'`, mostly cheap 304s.
    - If any file's ETag or Last-Modified changed, the whole set is stored together, so the page
      never mixes files from two versions (a new `app.js` with an old `index.html` would break).
    - Open pages then get an `update-ready` message, and show a "A new version is ready ·
      Reload" bar (`#update-bar`), but only if the code or looks changed (below).
    - Offline, or if a file fails, the current version stays.
  - **Why the bar came after every push** (the user, 2026-10-26: "it tells me there is a new
    upgrade available even though I have just upgraded it"):
    - GitHub Pages stamps every file with the publish time. Its ETag is `"<mtime hex>-<size
      hex>"`, so an icon unchanged since 2026-10-04 gets a new ETag on every push. Any push, even
      notes only, looked like a new version.
    - Pushes are frequent: 12 on 2026-10-25 between 20:49 and 23:37 (the user's time), mostly cards
      and stories from Claude sessions. So the bar was nearly always about a real newer version.
    - **Ruled out:** the CDN gives the same ETag from every cache node, and its 304s keep the weak
      `W/` ETag of the gzip copy, so a stored copy and a fresh one compare equal.
  - **What changed (2026-10-26, the user's call):**
    - **The bar only for code or looks:** once a new version is stored, any file outside `data/`
      whose ETag changed has its bytes compared with the stored copy (`store()`). If none differ,
      nothing is said: new cards, stories, audio lists and the handwriting model are just there at
      the next launch. A notes-only push changes nothing at all.
    - **Wait for it to settle:** a publish takes about 30 s (deployment statuses: 17–49 s from
      `in_progress` to `success`), and a check in the middle could store some files new and some
      old. A changed set is stored only once the same versions have been seen `SETTLE_MS` (60 s)
      apart. If they moved in between, it waits again, up to `LOOKS` (5) looks, then leaves it
      to the next launch.
    - **The first look is saved** in the shell cache under `update-pending` (not a file on the
      site), so a worker stopped mid-wait (iPhones stop them) carries on from it. If the next
      launch sees the same versions a minute or more later, it stores them straight away. The
      cost: a session shorter than a minute picks up an update one launch later.
    - **A new `sw.js`** is a code change too: the new worker notes on install that it's replacing
      one (`registration.active`), and tells open pages once it has taken over. Its install still
      fetches the set without waiting for it to settle; `sw.js` changes are rare.
    - **Tested in Chromium:** `sw_settle.py` in the screenshots folder serves a copy of the app
      with the wait cut to 4 s and edits files between launches: data only, a restamp with the
      same bytes, a CSS change, a file that changes again during the wait, a worker stopped
      mid-wait, and a new `sw.js`. All 15 checks pass. Chromium sometimes checks for a new
      `sw.js` 15 s or more after the launch; when it has, the bar follows within a second.
  - **Anything else on the site** is still network-first with the 4 s fallback.
  - **Audio** is served from the saved-clip store when it's there, else fetched and saved. Clip
    names are content hashes, so a saved clip never goes stale.
  - **Byte ranges:** Safari's `<audio>` requests byte ranges and won't play a plain 200, so
    `rangeResponse()` answers a `Range` header with a 206 sliced from the saved file.
  - **The saved-clip store is IndexedDB, not Cache Storage** (2026-10-07). `audio-store.js`
    defines `self.ClipStore` (`get`, `put`, `keys`, `delete`, `clear`) over database
    `learnthai-clips`, store `clips`, file name → the MP3's bytes (ArrayBuffer). `sw.js` loads it
    with `importScripts`, and the page with a classic `<script>` before `app.js`. It's in SHELL.
    - **Why:** every iPhone launch took 14 s once all 16,036 clips were saved: Settings → App →
      Launch time showed 14 s already at "from saved copy", before any of the app's code ran.
      With the downloaded audio deleted it was 0.04 s. Safari seems to read through a site's
      whole Cache Storage when the worker first opens it. IndexedDB looks a clip up by key.
    - **Moving over:** nothing is copied, so the user downloads again. The worker deletes the
      old `learnthai-audio` cache when it activates (shell cache bumped to v6). The old worker's
      last fetches can recreate it (seen in Chromium), so `syncOfflineAudio()` also deletes it
      once (`prefs.oldAudioCacheGone`).
    - **Tested in Chromium:**
      - Upgrading from the live version (served from a scratch copy, then replaced with the new
        files) deletes the old cache, and the new worker saves clips into IndexedDB.
      - With the server's audio taken away, a saved clip plays: a 200 of the right size, and a
        206 for `Range: bytes=0-1`. An unsaved clip gives a 404.
      - "Download all audio" saves all 16,036 clips (161 MB). Launch at CPU ×4 is unchanged
        (ready at 0.3 s).
      - The launch sync deletes a clip no card uses, and Delete empties the store.
      - Headless Chromium never showed the slow launch, so the real check is the iPhone.
- **Offline audio** (Settings → Audio, the last setting; it was under App until 2026-10-07, when
  the user asked to move it). The count is read when the section holding it opens, found with
  `closest('details')`, so moving it needed no code change.
  - Every clip that passes through the worker is cached, and `preloadDeckAudio()` fetches a whole
    deck, so opening a deck saves its audio.
  - **Spelling parts too** (since 2026-10-06): the parts a topic's cards use in the current
    style. These go only into the worker's audio cache, not the in-memory one, so they never evict
    the topic's own clips. The order is now Thai, parts, English (see the audio queue below).
  - **One audio queue** (2026-10-07, the user's request: the page's clips should come first).
    `audioQueue` fetches clips with `AUDIO_JOBS` (6) workers. It starts only once `launched` has
    resolved.
    - **Front:** what's on screen. `preloadDeckAudio()` queues a topic, or a Review session's
      cards: Thai words, then their spelling parts in the current style, then English, via
      `queuePageAudio()`. Thai and English are also kept in memory (`keep` → `sampleCache`).
    - **Skipped when already loaded:** in memory for `keep` items; in `offline.have` (when known)
      for the rest.
    - **A new page replaces the last page's unfetched items,** unless "Download all" also wants
      them.
    - **Back:** "Download all audio" queues every unsaved clip (`queueBulkAudio()`, `bulk` items).
      So opening a topic mid-download jumps its clips ahead.
    - **Checked in Chromium:** switching topic during Download all gave the next fetches as the
      topic's 21 Thai, 6 letters and 20 English, then the bulk resumed.
    - **Capped at `PRELOAD_MAX` (80) words** (2026-10-07). The user reported a 10s load on the
      phone, and a whole-category scope preloaded every word: 1,216 clip fetches at launch for a
      593-word category, busy for about 4s even on a desktop.
      - **Big scopes** now take their Review words (what Flashcards shows) first, then the top of
        the Topics page; the rest play on demand.
      - **Result:** 203 fetches, done by 1.5s at CPU ×4. A single topic is unaffected.
  - **"Download all audio"** goes through that queue, with a progress bar, and calls
    `navigator.storage.persist()`.
    - **Resumable:** cached clips are skipped.
    - **Stop** clears `settings.offlineAudio` and drops the queued bulk items
      (`stopDownloadAll`). A run ends (`finishDownloadAll`) when the queue's last worker finds it
      empty.
    - **Delete downloaded audio** clears the store (`ClipStore.clear()`).
  - **The Settings text always leads with "X of Y clips saved"** (2026-10-07). The user saw a
    blank section, just the two buttons, after reopening the app.
    - **Cause:** `renderOffline()` re-read the cache's keys on every render. On an iPhone with
      thousands of clips that takes seconds, and the startup prune and topic preloads read them
      too. Until a read finished, the HTML's blank starting state showed.
    - **Now `offline.have`** (the cached file names) is read once per visit: `readSavedAudio()`,
      shared by every caller while under way. Downloads, the topic preload and deletes keep it up
      to date.
    - **`renderOffline()` is synchronous.** Until this visit's read finishes it shows the last
      count, kept in `prefs.offlineSaved`, as "…, checking…". The HTML starts as "Checking saved
      audio…".
    - **The read happens only when its Settings section is open** (its `toggle` event), or when a sync
      or download needs it. It never happens at launch.
    - **"Download all audio"** switches to Stop and "Checking which of the N clips are already
      saved…" at once.
    - **The MB figure** (`navigator.storage.estimate()`) fills in when it arrives. It's hidden
      while downloading, since it isn't refreshed then, and when nothing is saved, since it lags
      behind a delete.
    - **Size estimate:** `AVG_CLIP_KB` is 9.8 (156 MB for 16k clips after the spelling parts were
      trimmed).
    - **Clips the worker saves during plain playback** count from the next visit's read.
- **Keeping the cache in step** (`syncOfflineAudio()`, 3 s after launch):
  - It deletes saved clips that the manifest no longer lists, in one transaction.
  - **Skipped when nothing changed** (2026-10-07). `audioListSignature()` is an FNV-1a hash of the
    manifest's file list. `prefs.audioPruned` holds the signature last pruned for, and
    `prefs.audioComplete` the one last fully downloaded for (cleared by Delete). A launch reads
    the cache only if the list changed, or if a "Download all" is unfinished.
  - If `offlineAudio` is set, it downloads any missing clips, so new cards' audio arrives
    automatically.
- **Launch** (2026-10-07; the user saw about 4 s of blank screen on iPhone):
  - **Not reproducible in Chromium.** First paint was about 0.1 s even at CPU ×4. The static
    HTML already shows the home screen, and nothing in `<head>` blocks.
  - **Launch work moved off the critical path,** because the iPhone's storage is slow with
    thousands of cached clips:
    - The cache key reads moved out of launch: the startup sync is deferred and usually skipped
      (see above), and the topic preload no longer checks the saved list first.
    - The audio queue (topic preloads, Download all) waits for `launched`, which resolves 1 s
      after the load event.
  - **Result at CPU ×4:** no long tasks (was up to 454 ms), with the home screen ready at about
    0.22 s.
  - **Settings → App → Launch time** reports this launch, from the Navigation Timing entry: when
    the page arrived from the worker's saved copy or the network, the first frame
    (`window.firstFrameAt`, from a `requestAnimationFrame` in `<head>`), and `app-ready` (a
    `performance.mark` at the end of `init()`).
    - Times count from the start of navigation. If they're far below what the user sees, the rest
      is iOS starting the app's processes, before any of our code runs.
  - **The real cause was the saved audio** (2026-10-07). Every launch took 10–14 s on the
    iPhone, with "from saved copy" already at 14 s, and 0.04 s once the downloaded audio was
    deleted. The clips moved from Cache Storage to IndexedDB (see the service worker section).
- **Backup** (Settings → App, 2026-10-07; rebuilt 2026-12-03, see "Backups that last": what follows is the first version): **Export** and **Load**.
  - **Export** writes the whole store (settings, prefs, items, daily, reviewWords,
    settingsMigrations) as `learnthai-backup-YYYY-MM-DD.json`:
    `{ format: 'learnthai-backup', version: 1, exported, data }`.
    - On iPhone it uses the share sheet (`navigator.share({ files })`, "Save to Files"), since a
      download link in a Home Screen app may just preview the file. Elsewhere it's an `<a
      download>`.
  - **Load** (a hidden file input) checks the format and that the main parts are objects, then
    asks before replacing.
    - The `danger` confirm shows the backup's date and "N words in Review, progress on M", for the
      backup and for this device.
    - It replaces the store (no merging: predictable when moving devices) and reloads the app. A
      `sessionStorage` note shows "Backup loaded" after the reload.
    - A wrong or unreadable file gets "That file isn't a Learn Thai backup".
  - **Not included:** downloaded audio (the cache), since it can be downloaded again.
  - **Tested in Chromium:** export, wipe, load, cancel, a wrong file and a corrupt file. The
    iPhone share-sheet path hasn't been tried.
- **Storage on iOS:** since iOS 17, a site's quota is a share of free disk, so 107 MB is fine.
  Safari's 7-day storage wipe doesn't apply to Home Screen apps.
- **Checked in headless Chromium** against a private server on :8766, which was then killed,
  because CDP's offline emulation doesn't cover the worker's own fetches:
  - The worker takes control and precaches 12 shell files.
  - Opening a deck caches its clips.
  - Download-all: 8,271 clips in 15 s from localhost.
  - A `Range: bytes=0-1` request gets a 206.
  - Stale clips are pruned.
  - With the server dead: reload, card text, audio playback and switching decks all work.
  - **Not yet tried on a real iPhone.**
- **Icons:** a gold ก (Noto Looped Thai Bold) on the app's dark gradient, drawn with Pillow.
  They're full-bleed squares, because iOS rounds the corners itself, and the glyph sits inside
  the maskable safe zone. Files: 512, 192, 180 (apple-touch-icon) and a 32px favicon.

## Backlog

- **Speaking** (parked 2026-12-01, the user: "we will come back to it"): record a word, its pitch
  curve beside the clip's in semitones from each voice's own middle, then a calibration so low and
  mid work for deep and high voices. The plan is in docs/speaking.md.
- **Sync, next:** built 2026-12-03 (snapshots).
  - Whether resets should carry across.
  - Diffs if snapshots grow.
  - Deleting a device's old chunks.
  - The user's test between desktop browsers, then the iPhone and the Boox.
  - Drag and drop for backups, and story ids in the card history (docs/backup.md's "Not built yet").
- **The E-ink theme on the real Boox** (built 2026-12-03, Settings → Display → Theme): the user to try
  it in HD and Fast modes; docs/eink-theme.md has what to look for.
- **End-to-end click-through.** There's no test suite. Try every mode × direction, the wordlist,
  settings and reset, including the new audio.
- **More decks.** The user often asks for specific topics.
- **Persist Test-mode locked answers across sessions?** They're session-only at the moment.
- **English→Thai auto-play** in deck mode still gives away the answer (Today's review doesn't).
- **Story audio keeps growing.** Every story sentence is its own recording, on top of each card's,
  so each new story adds about six. data/audio was 273 MB on 2026-10-08 and 412 MB (about 32K
  files) on 2026-10-18. The user (2026-10-08): "we need to do something about the story samples.
  We may need to trim and reuse words — not yet though." Don't change the scheme until they pick
  it up. Options to raise then: play a sentence by chaining its word clips, trim the silence,
  drop clips for short sentences, prune stories that add no new words.

## Progress's Tones card counts every wrong answer (2026-12-07)

The user: "the tones show up at 100% each - although I got some wrong". The card's rate was 1 − lapses ÷
answers, and FSRS counts a lapse only for a miss after a day or more away, so a tone missed and then
got right on the same day stayed at 100%. Items now keep `miss`, every wrong answer (`gradeItem`), and
the card uses `itemMisses(it)`. For items graded before `miss` existed it takes the larger of their
lapses and the misses among their last 8 answers (`h`), the best the store allows; the first answer
after the change starts `miss` from that guess. It's one more field on an item, which backups carry
whole, so no format change. Words that keep slipping still goes by lapses (slipping means forgetting
over time). Probe: tone_rates_probe.py.

## Classifiers, a Progress card of their own (2026-12-07)

The user: "the classifiers section is important enough to warrant its own card". It was the third
column of the stories' card (`progressMore`, which now has the two stories' columns). `progressClassifiers`
is a full-width card after the Alphabet: its title "Classifiers: N solid of 218 ›" goes to Classifiers;
the everyday 16 (tier 1) as tiles tinted by strength like the Alphabet's letters, each opening its
dialog; the other 202 as a bar by strength, with the same key; then how many are started on Cards and
Quiz's rate over 30 days. Everyday and The rest each go to Classifiers' list. Probe: clf_progress_probe.py.

## Listen's Meaning: wrong answers that sound like the line (2026-12-07)

The user on The Dog and the Horse: "'The dog comes' is the obvious answer since there is nothing about
a horse or other ma soundalike… story answers should be more related so they are harder". The wrong
answers were lines of about the same length from other stories. Now `soundalikeLines` scores every
story's lines against this one: 1 for a word in both, 2 for a soundalike (`storyWordSound`: the card's
transliteration through looseTranslit and soundTranslit, so หมา, ม้า and มา meet), ½ for an English word in
both, less ½ for each word it has besides, and ¾ for being in the same story. `meaningOptions` takes the
best and one of the next three, so a repeat varies; only short of two such lines does it fall back to the
old way. A line with the same Thai, or the same English bar its speaker and quotes (`bareEn`: Auntie's
and Him's "What's your name?"), is never a wrong answer, as the ear can't tell them apart.
For หมา|มา: The horse comes, and The dog and the horse come to see me or The dog is small. The horse is
big. Probe: listen_meaning_probe.py (four stories' lines).

## The new-version bar, roomier (2026-12-07)

The user's screenshot: "the text is cramped up… no need to cramp it up so much". New and Current were two
lines at 14 px beside Reload, kept to the button's 44 so the toast's place above the bar held. Now one
column: "A new version is ready." (17 × Text size, bold), New and Current under it (15 × Text size, 1.4
line height), then Reload the bar's width, 48 tall. About 166 tall at the default size, 185 at Largest.
The toast above it goes by the bar's measured height (`--update-h`, set by showUpdateBar) rather than a
fixed 64. Probe: update_bar_probe.py (390x664 and 430x844, sizes 0 and 2).

Later the same day the user asked to drop the consonant dialog's "All 630 starting with ก in the
Dictionary ›" button ("we don't need that"); the dialog ends with its Words section now.

## The player emptied before each clip (2026-12-07)

The user heard a stray "tuk" on arriving at Stories' Listen (The Dog and the Horse) from Phrases. Headless
Chromium played only the line's clip (หมามา), whose recording is sound; the likely cause is iOS Safari
playing a scrap of the last clip as the one shared player (`sampleAudio`) changes source. `playSample`
now pauses it, removes its src and calls load() before setting the new one, so nothing old is held
(the user: "sounds sensible anyway. please go ahead"). load() with no source sets the player empty without
an error event, so the onerror fallback to the browser's voice isn't tripped. Probe: tuk_probe.py (what
plays from Phrases to Stories, each clip by its text).

## Nothing plays by itself on arriving from another tab (2026-12-08)

The user, on the iPhone after the player fix above: Phrases → Stories' Listen said หิว, and Phrases →
Words' list said สีน้ำเงิน, the card Words' Cards would show though the list was on screen; "we should
not trigger any playing when navigating in from other sections". So it wasn't a scrap of an old clip:
pages were auto-playing as they were drawn on arrival. setView now opens a quiet spell (`arrivingQuiet`)
from its start, as switchKind and useSection can draw a card, kept only if the tab changes (pageNow:
Words, Phrases, Stories, Vocab, More); a change within a tab (Words' list to Cards) plays as before. While
it lasts, `autoPlayOn` is false (every card's auto-play goes through it), Listen doesn't play its line
and Time's quiz doesn't say its time. The next tap or key ends it (a 4 s limit otherwise); nothing is
played late. Probe: tuk_probe.py (Phrases → Stories and → Words quiet; Listen's ▶ still plays; the
code before played หมามา arriving on Stories).

## Sign-offs and parting wishes (2026-12-08)

The user asked whether "talk later" was in the app (it wasn't; only ไว้คุยกันต่อ, a meeting's "let's
discuss it another time"), then: "consider similar phrases we are missing. then add them". Catching Up &
Good Wishes (11 cards) gets 14, to 25: เดี๋ยวคุยกันนะ (talk to you later), ไว้ค่อยคุยกันนะ, เดี๋ยวทักไปนะ,
ไว้ติดต่อกันนะ, เจอกันพรุ่งนี้, กลับบ้านดี ๆ นะ, ขับรถดี ๆ นะ, ถึงแล้วบอกด้วยนะ, เดินทางปลอดภัยนะ, โชคดีนะ,
ฝากความคิดถึงด้วยนะ, คิดถึงนะ, ขอให้สนุกนะ, พักผ่อนเยอะ ๆ นะ. Three were already cards elsewhere
(เจอกันพรุ่งนี้ in Making Plans, เดินทางปลอดภัยนะ and โชคดีนะ in Responses), added with the same Thai and
English, so the same key and progress. ทัก in เดี๋ยวทักไปนะ is the chat sense, "to message (someone)",
a new card in Phone Calls & Messages: Words (the greeting sense stays in its topics).

## Settings: App split into Update and Reset (2026-12-08)

The user: "split the App settings page into Update and Reset pages in settings. order Sync&Backup,
Update, Reset, About". App held Install, Updates and, under a Reset heading, the four red buttons. Now
Update (`data-cat="update"`: Install and Updates, both about the app itself) and Reset
(`data-cat="reset"`: the four, unchanged), after Sync & Backup and before About. Start over's warning
said to export a backup "under App", stale since backups moved; it now says "under Sync & Backup".
Probe: settings_split_probe.py (the list's order, each page, search).

## Recall: Forgot and Remembered (2026-12-09)

The user: Hard and Easy "are poor word choices from a user perspective"; of the options offered, "1.
Forgot / Remembered. if swiping doesn't interfere with anything then add that too".
- **Why:** the two grades answer "did you bring it back?", not "how hard was it?": Hard was the miss
  (FSRS Again), so a word recalled with effort wasn't Hard at all. Now **Forgot** (FSRS Again, 1) and
  **Remembered** (FSRS Good, 3); the buttons' tooltips "Forgot (←)" and "Remembered (→)".
- **The swipe was there already** (since 2026-11-28, `bindYesNoSwipe` on `#review-card`): once the
  card is turned, right is Remembered and left Forgot, the card lit green or red. Unchanged, as are the
  keys (← or 1, → or 2, Enter).
- **Settings → Scheduling** follows: "Forgot: wait (minutes)" and "Remembered: first wait (days)", and
  their help; the search finds them by either name. Code and settings keys keep their names
  (`waitAgainMin`, `waitEasyDays`, `.grade-again`, `.grade-easy`).
- Checked headless (`recall_labels_probe.py`, in the shots folder) at 390 × 664, 430 × 844 (Largest)
  and 1280 × 800: both labels on one line (179, 199, 444 wide), the button and ← each grade one answer,
  Settings' labels; no script errors.

## Typing: เเ for แ, a mark typed twice, and Stories' box as Flashcards' (2026-12-09)

From a review of the app's typing (the user: "yes, fix those three").
- **เเ counts as แ** (`typing.js`, `tidy`): two เ look like แ in most fonts, so marked wrong it showed
  "✗ เเม่" beside แม่ with nothing to see. Now right, as ํ + า for ำ is, with the note "แ is one key:
  row 4, between ป and อ" (`tidiedNote`).
- **A mark typed twice is named** (`firstWrong`): ที่่ stacks the second ◌่ on the first, so the red
  showed nothing amiss and there was no note (the answer had run out). Now "◌่ typed twice: once is
  enough", in the middle of a word too.
- **Stories' Listen → Type box** (`listenCard`) as Flashcards' Type:
  - the attributes that kept the iPhone's suggestion bar and corrections away (`autocorrect` off,
    `writingsuggestions` false, `enterkeyhint` go); it had only `autocapitalize`.
  - answered wrong, what was typed is drawn in the box's place with the slip in red (`typedSlip`,
    `slipParts`, shared with `showTyped`), and the checker's note under it (`.sp-type-note`): the key
    wanted, or the slip; a right answer that needed tidying gets its note too (`run.typedA`).
  - the computer's keys as Thai through the same function as Flashcards' (`typeThaiKey`); it had its
    own copy.
- Checked headless (`typing_fix_probe.py`, in the shots folder) at 390 × 844: Type, Thai → English,
  แดง typed เเดง ✓ with its note; นุ่่ม ✗ with "◌่ typed twice"; d k typing กา in both boxes; Stories'
  box's attributes, กา for หวัดดี ว่าไง: กา in red in the box, "ห: row 3, between ฟ and ก"; no
  script errors. A tidied right answer in Stories wasn't reached (the line had nothing to tidy).

## Typing: a section of its own (2026-12-09)

The user, of the mock-up artifact "Typing section mock-up": "looks cool, please implement. add a card to
the progress/home page too". Before it, the same day: the order to learn the keys in (below), the terms
**base layer** and **shifted layer** (the user's), and that the first stage is the most used words. A
section for learning the keys was tried once before (2026-10-19, branch `2026-10-19-typing`, a lesson a
row at a time) and set aside; this one starts from words and follows the user's order.
- **Where:** More → Typing (`data-view="typing"`, `#typing-section`, `renderTyping`), after Time. Three
  states in one section: the path (`#ty-home`), a round (`#ty-lesson`), a round's end (`#ty-done`).
- **The path** (typing.js `TYPING_STAGES`, `stageKeys`, `stageFits`): First words top 5 (ไม่ ฉัน จะ ที่ คุณ,
  11% of the words said), top 10 (+ ได้ ว่า ไป เป็น ผม, 17.9%), then the number row with the home row, with
  row 2, with row 4 (a word must use both rows), all the base layer, then the shifted layer's rows 3, 1,
  2, 4 (the order of the words each adds to the base layer: +12, +9, +3, +2 of the top 200; a word must
  use the newest row). A stage's words are frequency.json's, most used first, with a card, not slang
  alone (`typingPool`): 103, 75, 27, 4,522, then 723, 334, 349, 544. Any stage can be started; the next
  is the first not done, marked on the path (an accent dot, "Next").
- **Typing's page is the path alone** (2026-12-10, the user's calls): Your keys moved to Home's card
  ("I don't like the 'your keys' at the bottom of the page. progress page can have it, but not the
  typing main page"), then the suggestion across the top with Go ("I think we can remove the top
  suggestion too"); a stage is started from its row. 720 wide at most, centred.
- **Text sizes raised** the same day (the user: "Are the fonts correctly sized in this section? they
  seem a bit small"): they were under the style guide's body 16 (path rows 15, their second lines 13).
  Now path rows 17 and 56 tall, second lines 15 (the Thai words 17), percentages 15; in a round the
  header and hint 16, the meaning 17; the keyboard's side labels 13; a round's end's key notes 15. With
  the phone's keyboard up the strip still ends inside Safari's 357: 331 at Larger, 342 at Largest.
- **Messaging** (2026-12-10, the user: "maybe a section with words or phrases that are often used in
  instant messaging? Or allow user to select a word or phrase from their lists or from a topic", then
  "please go ahead"): a panel under the path, three sets of ten (typing.js `MESSAGING_SETS`): Replies
  (ครับ ค่ะ โอเค ได้เลย ไม่เป็นไร ขอบคุณ จ้า จริงเหรอ ไม่รู้ รับทราบ), Asking (อยู่ไหน ทำอะไรอยู่ กินข้าวยัง
  ถึงบ้านยัง ว่างไหม ไปไหน เป็นไงบ้าง ถึงไหนแล้ว กี่โมง เมื่อไหร่), Feelings and sign-offs (คิดถึง ฝันดี รักนะ
  เจอกัน บ๊ายบาย รอแป๊บ ขอโทษ ดีใจด้วย ง่วง เดี๋ยวโทรกลับ). Each is a stage as the first words are (each
  once a round, shuffled; done at 90%; Next goes to the next set), saved in `typing.stages` under
  `msg-*` (backup.js's merge takes any stage id: no format change). Five had no card and were added
  to Phone Calls & Messages (`conv-phone`): อยู่ไหน, ถึงบ้านยัง, รอแป๊บ, เจอกัน, ไม่รู้ (บ๊ายบาย had one, so
  no บาย). 555 isn't there: a computer's Thai layout has no Arabic digits.
- **From a topic or list:** Words or Phrases opens the topic picker in a mode of its own
  (`openDeckPicker({ typing })`, `pickerFor: 'typing'`, as Vocabulary's "Go through"): a topic, a
  group's or category's All, or one of your lists starts a round of it (`typingScopeStage`,
  `startTypingScope`), not the topic. Its cards that can be typed (`typeable`: every letter on a key,
  or a space; 46 of 9,482 can't, with digits, … or ◌), shown with their own meaning (`tyShown`); ten
  in any order, those with weak keys likelier, fewer once they reach about 90 letters; the round counts
  toward the keys only (`stage: 'own'`). Its end: "The N phrases" for phrases, Another round. A round's
  end's last button is now Typing (The path before). Entry points on Words' topic bar were left out: its
  buttons are tight on a phone and in the line-up checks.
- **A space** (123 cards have one: เพื่อน ๆ, sayings): checked as a letter, its hint "a space: the space
  bar", lit on the drawn keyboard (a space bar row under the letters) and as the phone's strip. Not a
  key's answer.
- **Long phrases:** the word 30 over 12 letters and 24 over 22 (with the phone's keyboard up 26/30 and
  20/22), and the transliteration and meaning one line each there, ending in … (a phrase's wrapped past
  Safari's 357 at Largest). The phone probe: ฝันลมๆ แล้งๆ's strip ends at 328 (Larger) and 338 (Largest);
  เพื่อนกินหาง่าย เพื่อนตายหายาก's at 299 and 309.
- The sets' Thai is kept whole on a line (`.ty-nowrap`): กี่โมง broke across two.
- **A round** (`startTyping`, `typingRoundWords`): ten words. First words: the stage's own, shuffled
  (the top 5 twice). Otherwise ten of the stage's 60 most used, a word with a weak or untried key more
  likely. The word (tap: said), its transliteration and first meaning, and the box.
  - **Each letter is checked as it's typed** (`onTyInput`): what's right stays, green; a wrong letter is
    taken back out, the card flashes red (`.ty-slip`; reduced motion: an edge), and it counts against the
    key wanted, once a letter. ํ + า and เ + เ are let through on their way to ำ and แ.
  - **The next key:** in words (`keyHint`: "ค: row 1, between ◌ึ and ต"); on a computer the keyboard
    is drawn, the key lit, ⇧ outlined when it's wanted, bumps on ด and ◌่; on a phone, whose own keys
    can't be lit, that row is drawn as a strip with the key lit (the mock-up's idea).
  - **A computer's keys** type Thai by where they are, whatever the layout (`typeThaiKey`, shared with
    Type and Stories). **A phone's keyboard:** the box opens it in the tap (Go, a stage); while it's up
    the page is held still with the tab bar hidden (`html.type-kb`, `holdStill`, as Type's), and the
    round fits what Safari leaves (mobile.css).
  - ✕ or Escape ends a round (its keys are kept, the round isn't).
- **A round's end** (`finishTyping`, `renderTypingDone`): letters a minute (the time from each word's
  first letter to its last, so a pause between words doesn't count; "up from" the round before), and the
  share right first time; the ten words, those that slipped dashed in red (a tap opens the word); the
  keys that slipped, each with where it is; **Practise those keys** (a round of the stage's words with
  them), **Next: …** once the stage is done or **Again**, **The path**. **A stage is done** with a
  round of 90% or more right first time (`TYPING_PASS`).
- **Your keys** (on Home's card only; first on Typing's page too, under the path, taken off it the same day, the user: "I don't like the 'your keys' at the bottom of the page. progress page can have it, but not the typing main page"): the keyboard as the iPhone has it, Base layer | Shifted layer (`prefs.typingLayer`, the switch swapping the tiles in place),
  each key tinted as Home's letter tiles: from its answers (`keyStrength`: learning; young at 85% lately
  over 6 or more; solid at 95% over 15 or more; "lately" is each answer a fifth of the share).
- **Every typed answer counts toward the keys** (`noteTypedKeys`): Flashcards' Type and Stories' Listen →
  Type too: right, each letter; wrong, those before the slip, and the one wanted there missed.
- **Home's card** (`progressTyping`, wide, after Classifiers): "Typing: N letters a minute" (a link to
  Typing), then the speed and "up from", the share right in 30 days, stages done and the next, the keys
  tinted, base or shifted layer, the weakest keys. Before any round: "Learn the keys a few at a time, from the 10
  most used words."
- **Kept:** `store.typing` = { keys: { letter: { n, ok, r, at } }, stages: { id: { done, best, rounds, at } },
  rounds: [{ at, stage, cpm, acc, words }] (the last 100; a Practise round's stage is `keys`) }. The day
  log gains `ty`/`tyok` (words typed, and with no slip), counted as answers in the habit; time on Typing
  is Write's part, now "Write and Typing".
- **Backups:** a new section, `typing` (v1, backup.js `mergeTyping`): each key the copy answered later;
  each stage first done the earlier, its best and rounds the larger; the rounds together. An older app
  keeps the section whole and exports it again. Golden file `v2-2026-12-09-typing.json`, and checks in
  tools/backup_check.mjs (kept, merged with a later key and stage).
- **Checked** headless (`typing_section_probe.py`, `typing_phone_probe.py`, in the shots folder): at 1280 ×
  800 in Dark and Light, the path, Go, a round typed with a computer's keys (a slip taken out, the key
  lit, ⇧ outlined), its end (96%, one key slipped, the stage done), the store and the day log (`ty` 10,
  `tyok` 9), Escape, Home's card; at 390 × 664 and 844 with touch, text typed as the iPhone sends it, the
  strip, `html.type-kb` on and off, the keyboard's room (357) held: the strip's foot at 329 (Larger) and
  338 (Largest; the word and box capped for it); no sideways scroll; no script errors. Not yet on the
  iPhone itself.

## Typing: a section like the others (2026-12-10)

The user: "The layout of the Typing section bothers me - it does not match the feel of the rest of the
app", then, of the ideas offered (a bar and picker like the other sections, a keyboard-first Keys view,
Vocabulary-style rows, trims): "please go ahead and do all of this". The menu page (the path, Messaging,
From a topic or list, in bordered panels) is gone.
- **The bar** (as the Alphabet's and Classifiers'): the topic button names the choice
  (`prefs.typingChoice`: a stage's or set's id, or `scope:` + a topic's or list's scope id; none yet,
  the path's next stage, kept from the first round) with the keyboard icon (`PAGE_ICONS.typing`), and
  `.typing-switch`, **Type | Keys** (`prefs.typingPage`; Type's icon a text box with its caret: an I-beam read as the letter I, the user's call). It hides with the phone's keyboard up, as
  Cards' Type's does.
- **Type** opens on a round of the choice, at once (`renderTyping`); on a phone the box waits for a tap
  (focused outside one, the page took its keyboard-up layout with no keyboard). A round's end is in
  place: Practise those keys, Next: … (which makes it the choice), Again / Another round / Back to …;
  its stage's name isn't repeated over it. The ✕ and the round's Typing button went with the menu;
  Escape leaves the box, and on a computer a letter key typed away from it goes back to it.
- **The picker** (`openDeckPicker({ typing: true })`, "Choose what to type"): **Typing | Topics | My
  Lists**. Typing (`renderTypingPickerPane`): The path, then Messaging, a row each with its words (a
  row stage's six most used), ✓ and its best, or Next; the choice is the row marked current. Topics:
  word and phrase topics both (a category's or group's All is its words). My Lists: your word and phrase
  lists. It opens on the choice's tab.
- **Keys** (`renderTypingKeys`): the keyboard as the iPhone has it, Base layer | Shifted layer, each
  key a button tinted by strength, the choice's keys outlined (a path stage's or set's; the legend names
  it). A key tapped: where it is (`keyHint`), how it's going, and Practise it: a round of words using it
  from every key (`TYPING_ALL`). Keys are 48 tall (60 from 700 wide) with their width shrinking, as a
  phone keyboard's: their 4:5 shape turned a button's 44 minimum height into a width too wide for 12.
- **Shorter names** (they're on the button): Top 5 words, Top 10 words, Number + home row, Number + row
  2, Number + row 4, Base layer, Shifted row 3 / 1 / 2 / 4. Word counts went from the rows; the 90% and
  "any can be tried" are a line under the picker's Typing tab and at a round's end.
- Home's card is as it was. Checked headless: a computer (1280×800, Dark and Light) and a phone (390×664,
  390×844, touch, the keyboard's room; Larger and Largest: the strip ends at 331 and 342 of 357).

## Typing: a round's word opens its dialog (2026-12-12)

The user: "is it possible to make it so that clicking on a word opens the word dialog?" A round's word,
tapped, only said itself; a round's end already opened its words.
- **`openTypingWord`**: the word's dialog, or the phrase's, which says it as it opens. A word with no card,
  or one just typed (the next is 350 ms away), is only said.
- **The round waits:** the letters typed stay, and the time in the dialog isn't in the letters a minute
  (what's counted so far goes into `run.ms`, and the clock starts again at the next letter).
- **Closing** lands on the round. On a computer the box has the focus again, so typing carries on. On a
  phone the keyboard goes before the dialog opens (else it was placed as if the bar, hidden with the
  keyboard up, weren't there), and the box waits for a tap, as when Type opens: a swipe's close may not
  bring the keyboard back, which would leave the keyboard-up layout with no keyboard.
- **The caret:** a tap in the box puts it after the letters typed. Tapping back into a word half typed could
  put it before them, and the next right letter counted as a slip.
- **Checked** headless (`ty_word_dialog.py`, in the shots folder): 1280 × 800 (✕, Escape, the backdrop), 390 ×
  664 and 844 with touch (✕, the backdrop, a swipe down), a letter typed before each; then the round
  carried on to its end at 100%. Not yet on the iPhone itself.

## Card backs: a tap near the words opens the dialog (2026-12-12)

The user, of Browse's English and transliteration side: "sometimes it does, sometimes it flips the card".
A tap had to land on the line's own box, as small as 30 × 20 for a short word's transliteration on a phone
(the 8px of reach did nothing, as the tap's target had to be the line too); 5px off it turned the card.
- **`tapCardBack`** (was `tapCardText`, and `tapCardThai`'s `back`): the back's Thai, transliteration and
  English, each with 24px either side and 14 above and below, so there's no gap between them and
  each is at least 44 tall. The rest of the card still turns it. Browse and Recall alike; Recognition's and
  Type's backs are Browse's card.
- The front's Thai is as it was: a tap on a letter says its name.

## Typing: a round's end, the buttons above the details (2026-12-12)

The user, with a screenshot: "The button should be above the fold ... immediate summary should be before the
button and the user can scroll for details if they desire". Practise, Next and Again came last, under the
words and the keys that slipped.
- **The order now** (`renderTypingDone`): the two figures, one line (✓ Stage done, or what finishes it;
  none for a topic, a list or a key's practice), the buttons, then Keys that slipped and the words.
- **Practise names its keys** ("Practise ◌้"), as their panel is now under it: up to four, then "Practise
  6 slipped keys". Next and Again share a row under it.
- The words are as wide as each needs: in five equal columns ต่างหาก broke in two and made its row tall.
- The first button has the focus on a computer only, for Enter: on the iPhone it drew a blue ring.

## Alphabet → Tones: few of one tone in a row (2026-12-12)

The user, in Browse: "I went through about 5 mid tones and no others ... it should be unlikely to get 3+ but
it might be possible on a rare occasion". Read the Tone's 25, which come first, are in fives by tone, mid
first; the words after came as they fell, with runs of three to five.
- **`spreadTones`** keeps an order but for a third of a tone in a row, which waits for the next card of
  another tone; one in ten is let through, so two alike don't give the third away.
- **Browse** (`addToneDrill`): the 25 mixed, still before the words; the same order each visit, as the mix
  and the rare third go by the card. The set's own order, so Recall's new cards and Recognition's list
  order follow it. **🔀** and **Recognition**'s random order: spread after the shuffle.
- Over all 2,041 cards (`tone_runs.py`, in the shots folder): 18 runs of three in Browse, 9 to 12 with 🔀, none
  longer. Comebacks in Recognition and Recall aren't spread: a missed card keeps its turn.

## Cards: a vowel under the word cut off on the iPhone (2026-12-12)

The user's screenshot (installed, Recognition): เตะสูง with the foot of its ◌ู gone, with room to spare. The
front's word is a layer of its own (positioned, in a face with `backface-visibility: hidden`), and iOS sizes the
layer by the line and the font's stated descent, which the marks go past: the cut was 31px under the
baseline, the vowel 39. **`.card .face > .thai`** now has padding that holds the marks (.25em above, .35em
below) and as much negative margin, so the word's size and place are as they were; `fitText` leaves the
padding out, and the corner buttons sit over the box. Recall's front too.
Checked in WebKit on Linux (`webkit_card.py`, in the shots folder: webkit2gtk offscreen, no install needed; it
doesn't make the crop itself, so the proof is the marks being inside the box) and Chromium. The iPhone
is still to confirm it.

## Tones, a page of its own (2026-12-14)

The user: "the tones support in the app isn't ideal. I think we should move the tone symbols into the
Alphabet/Symbols page, remove the Tones section from Alphabet and create a dedicated tones section"; then,
to where it goes, whether to build listening now, and whether the marks show in both places: "More after
alphabet, might as well do listen now, both". The Alphabet's Tones set was three things under one name
(the marks, the chart, a reading drill), and nothing in the app asked for a tone by ear
(`review-design.md` §5's tone trainer was never built).

- **Tones**, in More after the Alphabet (view `tones`, `#tones-section`, `renderTones`), with
  Learn | Read | Listen (`.tone-switch`, `prefs.tonePage`). Nothing to choose, so the topic button is the
  page's name: in its place and size (the switch stays where every section's is) but not a button
  (`onTones`: no border, no ▾, out of the tab order, `aria-disabled`).
  - **Learn:** the Alphabet's old Tones page as it was (`renderTonesPage`: the five tones, the four marks,
    the chart), then *Go further, in Words*: a row each for The Five Tones, Live & Dead Syllables, Tone
    Rules, Leading ห & อ and the first Tone Pairs topic (`TONE_TOPICS`, `renderToneTopics`; a hidden topic is
    left out). The topics stay in Words; the page points to them.
  - **Read:** the Flashcards page with the tone cards (`setView('flashcards', { section: 'tones' })`, a third
    own section beside the Alphabet's and Classifiers': `OWN_SECTIONS`, `tonesScope`). The cards are the
    same (`TONES_SET`, built by `buildAlphabet`, still `alphaSet: 'tones'`), so their keys are still
    `abc:tones:…` and nothing saved moved. Its mode and direction are its own (`toneOrderMode`,
    `toneDirection`).
  - **Listen** (`nextToneQuestion`, `renderToneListen`, `answerTone`): a word is said, not shown (a ? in its
    place).
    - *Which tone:* one of the five. The words are Read's, the 120 most used of each tone with a recording
      (`pickToneWord`), a tone picked first so the five come equally often, rarely three alike running.
    - *Which word:* one of a Tone Pairs set (a card and its `partners`, from the topics shown: `toneSets`),
      each answer the Thai and its meaning. Two said alike (ไม่, ไหม้) are both right. A set of five is
      three to a row.
    - Answered: the word in its tone's colour (a tap opens its dialog), how it's said, what it means, and
      why it has its tone (`toneWhy`: `toneReason`, or just the tone for an exception); it's said again.
      In Which word the answers then show each word's transliteration, and a tap says that word, to
      compare them; the card drops its own transliteration and meaning there (the answers have them).
    - **Next ›**, not a timer: listening again takes as long as it takes. Its room is kept while it's
      hidden. A miss comes back three questions on. Keys: 1–5, P, → (Enter or Space off a button).
    - Its own score, not the cards' (no FSRS): the day's log keeps each tone's answers and those right
      (`tl`, as Read's `tn`; nested counters, which backups already merge). Time there counts as quiz.
    - Arriving from another tab it doesn't play (`arrivingQuiet`); between Tones' pages it does.
    - On a phone it fills the screen as the quizzes do: the card takes the height between.
- **Symbols has the tone marks** (`ALPHA_SETS.symbols`: 10 cards), in two sections, *Tone marks* and *Other
  marks and signs*. A tone mark's Details and long press open its own dialog (`showMarkPop`: the tone it
  gives each class), there and on Write. Write's From memory reads a tone mark among the four, as before
  (`isToneMark`, by the item, not the set). The marks hadn't been flashcards in the Alphabet (Tones' cards
  were the syllables); now they are, as `abc:symbols:◌่`.
- **The Alphabet's menu** has no Tones. `SETTINGS_MIGRATIONS` `tones-own-page`: an Alphabet left on Tones
  opens on Symbols, and Tones' Read takes the mode and direction its cards had (prefs only, this device's).
  `prefs.writeToneIndex` is no longer read.
- **Home:** the Tones panel's heading goes to Tones on its page last used; with answers by ear it has two
  sets of bars, *Read* and *By ear* (the last 4 weeks). Try next's two tone suggestions open Read, and a
  new one, *Tell the tones by ear* (`tones-listen`), comes once Read has been tried and Listen has under
  20 answers in 4 weeks.
- **Checked headless** (`tones_page_probe.py`, in the shots folder; 390 × 664 at Larger and Largest,
  390 × 844, 1280 × 800): the migration; More's row lit on all three pages; the switch at the same place on
  each; Learn's 5 tiles, 4 marks, 17 chart cells and 5 rows; a mark's dialog and the heard word's close
  back to their page (Escape); Read graded under `abc:tones:`; Listen's rows at the same y before and
  after an answer, Next ending 18 over the tab bar at 664 in both modes and both sizes, no sideways
  scroll; 1–5 and → ; the Alphabet's four sets, Symbols' two sections, a tone mark's line, dialog, card
  and Write item; Home's panel with both sets of bars; no script errors.


**Then, the same day: Cards, and Read a quiz.** The user, on Read being the Flashcards page: "I don't think
copying the flashcards to Read is the best way to handle this. some kind of quiz, or a few different kinds
of quiz might be better. It feels a bit poked in"; then "I feel type for example should not be there",
"quiz is a drill - also need to be able to browse/recog/recall in some way", "Or maybe we just call that
section Card and be done with it". Both, so the switch is **Learn | Cards | Read | Listen** (`TONE_PAGES`):

- **Cards** is what Read was above: the Flashcards page with the tone cards, named for what it is, with
  Browse, Recognition and Recall. **No Type** (`sectionHasMode`; its button hidden by
  `.stage[data-section="tones"]`): a card's answer is a tone, not a word to type. A saved Type there opens
  on Browse.
- **Read** is a quiz in Listen's frame (`#tones-quiz`, `renderToneQuiz`, one `state.toneQuiz` for the page
  last on), its kinds on the second switch (`TONE_QUIZ_MODES`, `prefs.toneQuizModes` by page):
  - *Which tone:* the word, which of the five.
  - *Step by step* (`toneSteps`, from `toneBreakdown`): the consonant's class, then live or dead (not asked
    under a tone mark, which decides on its own: two steps), then the tone. Each step says what it was
    ("✗ High class (ห in front makes ม high class), not mid class") and moves on by itself, 0.7 s after a
    right answer and 1.8 s after a wrong one; what's been found builds up under the word. Right only if
    every step was ("✗ Mid tone, after a slip" when the tone was right and a step before it wasn't).
  - *Which word:* a tone (its curve), which of a Tone Pairs set is written with it; the answers are the
    spellings alone, and show their transliteration once answered.
  - The word isn't said till it's answered (its sound would give the tone away), so the speaker is hidden
    till then, its room kept.
- Read's answers go in the day's log as `tq`, by tone, beside the cards' `tn` and Listen's `tl`. Home's
  *Read* bars count the cards and the quiz together (`toneRates`).
- Try next: *Work on the … tone* opens Cards; *Read the tones* opens the Read quiz.
- Checked headless (`tones_page_probe.py`): Cards' modes are Browse, Recognition, Recall; the switch and
  the page's name at the same place on all four pages; each Read kind's rows at the same y before and
  after an answer and through the steps, Next ending 18 over the tab bar at 390 × 664 at Larger and
  Largest; the three kinds' names fit their switch (118 wide each); 1280 × 800; no script errors.
- **Not done:** the two voices of the design (one voice is recorded); an answer's ✓ sits in its corner, over
  the end of the rising curve; `check_layout.py` has no check for the page (none asked for).

**Then: Cards is Browse only.** The user: "I feel like EN-TH in Tones/cards is pointless and should be
removed. I feel like the Recognition and recall / TH->EN, 🔊->EN is covered by the quizzes. This just leaves
TH->EN browse really", then "cards can stay, but only keep browse". So Tones' Cards open in Browse, Thai
first, whatever was saved (`sectionHasMode`, `sectionHasDirection`; no `SECTION_PREFS` entry, nothing
remembered for it), and its two switches are hidden (`.stage[data-section="tones"]`), so the card takes
their room (76 to 515 at 390 × 664, ‹ › where they always are). It's worked examples to flip through; Read
and Listen are the drills. This replaces "No Type" above. What was graded on the tone cards before stays in
the store and in Home's all-time tone figures (`toneRates`); nothing adds to it now. Try next's *Work on the
… tone* opens Read. Not done: Read and Listen don't yet ask more of the tones you miss (offered).
Checked headless (`tones_page_probe.py`, 390 × 664 and 1280 × 800): opened with Recognition saved for the
Alphabet, Tones' Cards are on Browse with no switch rows, › moves on and stores nothing, the Alphabet's
cards are still on Recognition; no script errors.

**Then: the tone's curve on a card's back.** The user: "we should have the coloured tone image on the back".
`showCardTone` (renderCard): on a tone card's back, between the Thai and the transliteration, the tone's
curve on its staff in the tone's colour (`#card-tone`; up to 150 × 84, less on a short screen), named for a
screen reader. Checked headless at 390 × 664 at Largest: ป่า's back shows the low curve and still fits
(the back's body 263 of 263); no script errors.

**Then: Learn is a lesson on one page, no links out.** The user: Learn "is the only section that links out
to the topics. I don't think this is a good user experience. Perhaps we should inline this info". The five
rows to topics in Words are gone (`TONE_TOPICS`, `renderToneTopics`, `#tones-more`), and `renderTonesPage`
draws what those topics teach, in order:

- **The five tones:** a row each, not a tile: its curve, its names, how it sounds and a word to hear it in
  (The Five Tones' cards); the row opens the tone's dialog as the tile did. Then all five on one syllable,
  twice (คา ข่า ค่า ค้า ขา, ไมล์ ใหม่ ไม่ ไม้ ไหม), a chip a word.
- **What gives a word its tone**, then the three things, numbered: **the consonant's class** (the 9, 11 and
  24 letters, in their colours, from the Alphabet's cards), **the tone marks** (the four tiles, as before),
  **live or dead** (Live & Dead Syllables' `about`, then its examples as chips, each with why: "a short
  vowel, but a final -n").
- **The chart**, then the two defaults and the low-class shortcut (from Tone Rules' `about`, reworded; the
  Thai in them is the topic's).
- **ห and อ in front:** Leading ห & อ's `about`, its seven pairs (มา → หมา), อ's four words, and the four
  two-syllable words (`TONE_LEAD_PAIRS`, `TONE_LEAD_FOUR`, `TONE_LEAD_TWO`, looked up by their Thai).
- A chip says its word; Thai in the text plays on a tap (`noteText`). The text is the topics' own where it
  could be, so the two don't drift; the topics stay in Words as they were.
- The page reads from every topic, hidden or not (`toneDeckOf`, over `allDecks`): hiding Thai Script's topics
  in Settings doesn't empty it.
- Its classes are `.lesson-…`: `.tone-row`, `.tone-word` and `.tones-hint` are the word dialog's, and the
  first draft's rows came out in its layout.
- Tone Pairs has no section: Read's and Listen's Which word are where its sets are used.
- Checked headless (`tones_page_probe.py`, 390 × 844, 390 × 664 at Largest, 1280 × 800): 5 rows, 4 marks, 17
  chart cells, 46 chips, 7 headings, no rows to topics; no button under 44 tall, nothing past the right
  edge, no sideways scroll; a tone's row opens its dialog and Escape returns to the page; no script errors.
  The page is about 4,500 tall on a phone.

**Then: the quizzes' card one size, the speaker in its corner.** The user: "tones/Listen - on phone - the
cards do not fit the page nicely so it is jarring moving between Which tone and which word... also put the
speaker icon on the top RHS as per cards". The answers were a row (the tones) or two (a set's words), and
the card took what was left, so it changed size with the kind.
- **The answers are one height, two rows' worth** (`.tl-answers`: 140, `grid-auto-rows: 1fr`): a single row
  (the five tones, a class, a set of two) fills it, taller. The words' text stops growing with Text size
  where two rows fit (27 and 15 px).
- **The card's lines keep their room in every kind** (Which word's transliteration and meaning are hidden,
  not removed), so the word is at one y too. Its lines are tighter (the word's line 1.3, the card's padding
  5 and gap 1 on a phone) so the five lines and two rows fit 664 at Largest.
- **The speaker** (`.tl-play`) is in the card's top right corner, 72 round, 10 in on a phone (14 on a wide
  screen), in a flashcard's `.speak` colours; the word has the card's middle.
- Checked headless (`tones_page_probe.py`; 390 × 664 at Larger and Largest, 390 × 763, 390 × 844,
  1280 × 800): on Read and Listen, in every kind, before and after an answer and with sets of 2, 3, 4 and 5,
  the card, the word, the speaker, the answers and Next are at the same y to the pixel (at 664: card
  175–378, answers 390–530, Next 542–590, 18 over the tab bar); no scroll; no script errors.
- The card's lines are a set height (`.tl-q .tl-th` and the three under it), not a least one: Thai from the
  fallback font made a line a pixel or two taller and moved the centred word.

**Then: Cards are decks of facts, with Recognition.** The user asked "what things required to know for tones
could be memorised in Cards", then "please go ahead". Cards had held the 2,000 words whose tone follows the
rules: practice at applying them, which Read does. Now six small decks (`TONE_DECKS`, `toneFactDecks`), 109
cards, made in the app from what it already holds:

| Deck | Cards | Front → back | From |
|---|---|---|---|
| Consonant classes | 44 | ก → Mid class | the Alphabet's letters, `consonantClass` |
| The chart | 17 | "Mid class, with ◌่" → Low tone, ก่า, its curve | `TONE_CHART`, `tableTone` |
| Live or dead | 14 | "A final -n" → Live, กิน | Live & Dead Syllables' cards |
| Tone marks | 4 | ◌่ → mái èek, tone mark 1 | Symbols' own cards (one progress) |
| The five tones | 5 | เสียงสามัญ → Mid tone, its curve | `TONE_THAI`, The Five Tones |
| ห and อ in front | 22 | หมา → High class, and why | Leading ห & อ's words (its three cards of terms left out) |

- **Picked** from a button under the bar (`#tone-deck-button`, where the direction switch is elsewhere; its
  menu is the Alphabet's sets' look, `toggleToneDecks`; closes on Escape, a tap outside, or a pick),
  remembered in `prefs.toneDeck`. On a wide screen it sits beside the order switch.
- **Browse | Recognition** (`sectionHasMode`; `prefs.toneOrderMode`). No Recall or Type, no direction.
- **A card that asks in words** (`front`: the chart's, the endings'): the Thai is the answer's example, so
  the front has no speaker, no A and no spelling, and the example is said on the turn (`.front-ask`).
- **Recognition's choices** where they're a fixed few (`answers`): the three classes, three of the five
  tones, Live and Dead (two pills).
- **Keys:** `abc:tf-<deck>:<fact>` (`abc:tf-class:ก`, `abc:tf-rule:M-ek`, `abc:tf-end:กิน`,
  `abc:tf-tone:mid`): by what's asked, not the example, so an example can change. `abc:` keys pass through
  backups as they are; `backup_check` passes. The words' old keys (`abc:tones:…`) are kept and still count
  on Home (`toneRates`); the words are still Read's and Listen's (`tonesScope`). Nothing is orphaned.
- A back's dialog: a letter's for a class card, the tone's for a tone's name (`showCardDialog`).
- **The tone's curve, in its colour, on the back** of every card with one tone to show (the user: "add the
  tone coloured picture to the back of the cards where appropriate"): the chart's, a tone's name, Live or
  dead's example, and Leading ห & อ's one-syllable words (there only, not on the same cards in Words). Not a
  class's or a mark's, which have no one tone. It's in the back's top band (`#card-tone`, now in the
  overlay), between the place and the speaker, level with the speaker's middle: among the back's lines it
  left no room for a note on a phone's card under the two rows.
- No deck of irregular words: `tones.js` knows one (เขา); the rest of its exceptions are loanwords.
- Checked headless (`tone_cards_probe.py`, 390 × 664 at Larger and Largest, 1280 × 800): six decks in the
  menu, each in Browse (front, back) and Recognition (choices, an answer); the deck button, the switch, the
  card and the pills at the same y in every deck; backs fit but Leading ห & อ's long notes (as in Words) and,
  at Largest, a tone mark's (as in Symbols); no script errors.
- **ห and อ in front asks for the class** that sets the word's tone (มา low, หมา high, อย่า mid, ขนม high),
  with the three classes to choose from. For its first hour it was the topic's own cards, asked for their
  meaning (the user, of หวาน beside "leading o-ang (silent; makes yo-yak mid class)": "the answers are too
  different, it is obviously not leading o-ang"). Its keys are `abc:tf-lead:<word>`, apart from Words'. The
  meaning and the topic's note are the back's note; the back's dialog is the word's own (`of`).

**Then: Listen trains the ear, not only tests it.** Asked what was wrong with Listen, I listed six things
(nothing to compare a miss with; five tones from the first question; every tone as often as the next; words
guessable from their ending; no slower replay; one voice, single words); the user: "this all sounds good.
please go ahead" (to the four I'd proposed building; a second voice and phrases are left).

- **Compare after an answer** (Which tone): each tone's pill then says a word with that tone, the word shown
  under its name (`toneAlts`): the word's own Tone Pairs set's where there is one (ข่า beside ข้า), else The
  Five Tones' คา ข่า ค่า ค้า ขา; the tone asked is the word itself. The why line says "Tap a tone to hear it."
- **Same?**, a third kind, first in the row: two words of a Tone Pairs set are said, the same one twice half
  the time (`pickTonePair`, `toneSayQuestion`: one, 450 ms, the other; a stop, a new question or leaving
  ends it between them: `tonePlayRun`). Same | Different. Answered, both words show in their tones' colours
  (26 px, to sit between the chips and the speaker), a tap says each.
- **What you mix up is kept**: `tl.x` in the day log, `{ "mid+low": 3 }` (`tonePairKey`: the two tones in
  TONE_ORDER's order, whichever was said): a tone picked for another, a word of another tone, two different
  ones called the same. Same?'s answers are `tl.sd` and `tl.sdok`, apart from the tones'. Both are counters
  inside `tl`, which backup.js already merges as it finds them (`maxCounters`, `addCounters`): no change to
  the backup format; `backup_check` passes.
- **It leans to what you miss**: with all five, a tone comes up to three times as often as a sure one, by
  its share right by ear in the last 4 weeks (`toneEar`, from 5 answers); Same?'s different word is more
  often of a tone you mix up with the first's.
- **Slower**, a chip above it (`prefs.toneSlow`): Listen's words at three quarters of the Thai speed
  (`toneSay`, Stories' Listen's `SLOWER`), the question said again at once.
- **Home**: By ear's note adds "You mix up high and rising most (8 times)." from three.
- Checked headless (`tone_listen_probe.py`; 390 × 664 at Larger and Largest, 1280 × 800; muted, so no sound
  was heard): the three kinds and the three levels, before and after answers: the card, the chips, the
  speaker, the answers and Next at the same y throughout; over 60 questions the word is never nearer than
  18 to the chips or 12 to the speaker; `tl`, `sd`, `sdok` and `x` logged; 1 and P; Read unchanged (no
  chips, five tones); Home's note; no script errors.

**Then, the same day, the user's three calls on it:**
- "I don't like the number of tones change option in which tone - please remove it and make it always 5":
  the "5 tones" chip and its two- and three-tone rounds are gone (`toneOffer`, `prefs.toneListenLevel`,
  which is left unread in a browser that set it). Same? is the easier rung.
- "The slower button looks very out of place": the chip in the card's corner is a small round badge on the
  speaker's lower edge, ¾ (`#tl-slow`; a flashcard's A badge's look, grey off and accent on, but not its
  class: `renderAutoBadges` takes every `.auto-badge` for Auto-play's).
- "instead of '? tap the speaker...' remove the text and put the waveform in the card": till it's answered
  the card holds the word's waveform (`#tl-wave`, `listenButton` with its own play), lighting as it's said
  and saying it again on a tap, and no text. Same? has two, plain: the same shape twice, or both lighting
  at once, would give "same" away, so neither has its clip's shape and each lights in its turn.
- Checked headless (`tone_listen_probe.py`, 390 × 664 at Largest and 1280 × 800): one layout throughout;
  the word clear of the badge and the speaker; no script errors. `node --check` passed a line the browser
  refused (`''' : ''`), which blanked the page till `err_probe.py` showed it: the probes' own error
  listener is added after load and misses a script that doesn't parse.
- "Same? has two waveforms": one now, as the other kinds have, plain and lit once for each of the two words.

**Then: Learn is a lesson in eight sections, one open at a time.** Asked what was wrong with Learn, I listed:
one wall of five and a half screens with no way to jump; the method never shown on a word; nothing leading to
the practice; 44 letters as a wall, none tappable; live or dead running long; text borrowed from the topics'
`about` that repeated itself; nothing on exceptions. The user: "it is worth it, please implement. We may do
away with the topics later" (of the text no longer coming from the topics).

- **Sections** (`renderTonesPage`'s `sections`): 1 The five tones · 2 How to read a word's tone · 3 Step 1:
  the consonant's class · 4 Step 2: the tone marks · 5 Step 3: live or dead · 6 The chart · 7 ห and อ in
  front · 8 When the rules don't hold. Each heading is a button (`.lesson-head`, 52 tall); opening one shuts
  the rest and brings its heading up, so the shut headings are the contents and the chart is a tap away.
  The open one is remembered (`prefs.toneLearnOpen`; none, if it was shut).
- **The text is the page's own.** The Thai in it and every example are still the topics' cards (looked up
  by their Thai in `allDecks`), so no Thai was written for it.
- **Worked examples** (section 2; `worked`): มา, สวย, จับ, ข้าว, each through the three questions to its tone
  and curve, from `toneBreakdown`, so the page can't differ from Read's Step by step. The word says itself.
- **Practise buttons** (`.lesson-practise`) at a section's end, all inside Tones: a Cards deck
  (`prefs.toneDeck`), a Read kind (`prefs.toneQuizModes.read`), or Listen.
- **The classes' letters** are buttons (44 square) to the letter's dialog, the nine rare and obsolete ones
  (`RARE_CONSONANTS`, the Alphabet's Common) dimmed.
- **Live or dead** is two short paragraphs, each with its examples as chips (their reason in the title).
- **When the rules don't hold** (`odd`): เขา, ไหม and ก็ with what the spelling would give and what's said
  (from `toneBreakdown`'s `rule` and `tone`), then four borrowed words the rules don't give, the first in
  English Loan Endings that `toneBreakdown` marks as exceptions.
- Checked headless (`tone_learn_probe.py`; 390 × 664 at Larger and Largest, 1280 × 800): eight headings,
  one open at a time; each section opened: no button under 44, nothing past the right edge, no sideways
  scroll; a letter's dialog closes back to the page with its section open (Escape, ✕); six practise
  buttons land on the deck or kind they name; coming back, Learn is on the section left; no script errors.
  The longest section is about 1,000 tall on a phone (4,500 for the page before).
- The line over the lesson ("Tap a tone or a mark for more on it, and any Thai to hear it.") is gone (the
  user: "this text is now out of place"): each section says what can be tapped in its own text.
- Same?'s second word follows 250 ms after the first's voice stops (`speechOver`), not 450 ms after its clip
  ends: a clip has a second or so of silence after the voice (the user: "the pause between words on Same? is
  too long").

**Then, the quizzes' card (the user's calls, 2026-12-14):**
- "in listen, remove the 3/4 button - I don't think it is worthwhile": Slower is gone (`#tl-slow`,
  `prefs.toneSlow`, left unread where it was set). Settings' Thai speed is what slows the voice.
- "In Tones/Read - the text in the main card is very small. it should be large and fit, like on cards": the
  word takes the card's room over the answer's lines and is sized to it (`fitToneWord`, to 150 px; 40 px
  whatever the card's size till then), with the speaker's width kept clear each side so it stays in the
  middle. Listen's word, once answered, and Same?'s two words (one line, sized together) the same.
- "fix the answer buttons to the bottom and make the card expand": the answers are the page's last thing, 18
  over the tab bar, and Next is a round button in the card's last row beside the reason (`.tl-foot`), its
  room kept, so nothing moves when it comes. The card has the 60 a Next under the answers took. The reason
  has three lines' room beside it.
- Checked headless (`tone_listen_probe.py`; 390 × 664 at Largest, 390 × 844, 1280 × 800): one layout in every
  kind, before and after answers (at 664: card 177–438, answers 450–590); Read's word 75 px at 664 and
  Largest, 150 at 844; the word 16 clear of the speaker; no script errors.
- On a wide screen the card is at least 36% of the window tall, so the word is large there too (about 90 px at 1280 × 800; 48 in the 240 it had).

**Then: Home and the new Tones.** The user: "Does the progress/home page link in nicely with the new tones
section? If it can be improved, please go ahead". It showed Read's and Listen's bars and linked only from the
panel's title; nothing of Cards' decks or Same?, and a newcomer was sent straight to Read's quiz.
- **The panel** (`progressTones`): its three parts are headed Read, Listen and Cards, each with an Open to
  that page of Tones (`openTonePage`), whether or not the others are there. Cards is new: a row a deck
  (`toneDeckProgress`: answered of its cards, the darker part of the bar solid, three weeks or more), the
  row a button to that deck (`openToneDeck`). Listen's note adds Same?'s share right (`tl.sd`, `tl.sdok`).
  The panel shows once any of the three has an answer.
- **Try next**: new to tones, "Learn how tones are written" opens the lesson (it was "Read the tones", the
  quiz); reading tones with under 80% of the Consonant classes deck answered, "Learn the consonant classes
  by heart" opens that deck; two tones mixed up five times by ear in 4 weeks, "Tell low from falling by ear"
  opens Listen's Same?.
- Checked headless (`tone_home_probe.py`, 390 × 844, after answers on Read, Listen, Same? and Cards): the
  panel's three parts and six deck rows, nothing past its edge; Open Read, Open Listen, Open Cards and a
  deck's row land where they say; the classes and by-ear suggestions are among Try next's; no script
  errors. The suggestions' own buttons weren't pressed (the probe didn't find them by their text).
- The panel's title has no Open (the user: "get rid of the Open next to Tones - just keep Read Open and
  Listen Open"); each part's own is the way in. Try next's rows were then pressed headless: the classes one
  lands on the Consonant classes deck, the mixed-up pair's on Listen's Same?.
- The panel made compact (the user: it "looks bulky and the Tones title is very bare - most cards have useful
  info here", "lots of dead space between elements"): the title says how many answers in 4 weeks; each
  heading its share right (Read's the weakest tone too, Listen's Same?, Cards' answered of 106), in place of
  the sentences under the bars; the tones' rows 2 apart, not 8 and spread over the panel's height; the decks
  two to a row, a name and count over a thin bar. 606 tall at 390 wide with all three parts (about 1,000).
- Learn's ห and อ in front: the pairs (มา → หมา) are in columns, every word the same width and the arrows in a
  line; each was as wide as its word (the user, with a screenshot: "a bit higglety-pigglety").
- The same for every row of words in Learn (the user: "same for these and others like them in the page",
  "both top set and bottom set"): `.lesson-words` is a grid of equal columns (two on a phone), and the
  irregular words' rows (`.lesson-odd`) have the word in a column of one width, the reasons lined up beside.
  Headless at 390 × 844: no word cut short in any section.
- Then the columns as wide as each set's widest word and no wider (`fitLessonWords` sets `--w`, measured when
  the lesson is drawn, a section opens, or the window or fonts change): stretched over the row, "short words
  take up a whole row though, be better if they only took up half" (the user). Three short words to a row on
  a phone, the pairs and the irregular words narrower too. A section's Practise buttons are the page's width
  on a phone, one under another (the user). Headless at 390 × 844: no word cut short, no script errors.

**Then: Tones' Cards, seven changes** (offered after going through the decks on a phone; the user: "all").
- **The back's word is large** (`.card.tone-fact`, `--bt` by the word's length, at most 84 px and 9% of the
  screen's height; `fitBack` shrinks the back if that's too tall): it was the answer's size, 20 px.
- **Recognition gives every answer, in one order** (`buildLearnTrial`, a card with `answers`): five tones
  drawn over their names (`.tone-pill`), three classes, live and dead; the right one and two others,
  shuffled, till then. The row is 76 tall in every deck (`.fact-pills`). The five-tones deck has `answers`
  too. Tone marks is Symbols' own cards and keeps its three of four.
- **The back says more**: a chart card's note is its class's whole row; a consonant's names its class's
  other letters (mid and high; "the 24 that aren't mid or high" for low).
- **Consonant classes**: the everyday letters first, the nine rare and obsolete last. None removed, so no keys change.
- **The deck menu** shows "3 of 44" and a bar for each deck (answered, the darker part solid).
- **All, mixed**: a seventh deck of the six's 106 cards (the same cards and keys: one progress). Left out of
  Home's rows (`mixed`).
- **A chart card's front** has its class in the class's colour (`frontCls`).
- Checked headless (`tone_cards_probe.py`, 390 × 664 and 844): seven decks, one layout in each before and
  after an answer, backs fit at 844; at 664 three backs' notes run a line or two over and scroll. Keys
  stored as before; no script errors. `backup_check` and `audit_decks --errors` pass.

**Then: Tones' Read, four changes** (offered after going through its three kinds; the user: "1-4").
- **By rule, not by tone.** Which tone and Step by step pick a cell of the chart, then a word in it
  (`pickReadWord`, `toneReadPools`: each tone's 120 most-used words, grouped by `toneRuleOf`, "L-tho" as a
  chart card's id). A cell missed in the last 4 weeks comes up to four times as often as a sure one, one not
  yet met 1.5 times; never the same cell twice running. Each tone as often as the next till then. Answers
  are logged by cell in the day's `tq.r` ("L-tho", "L-thook"; nested counters, so backups merge them with no
  format change), beside the per-tone counts, which stay. Which word (a tone, three spellings) has no one
  cell and logs none.
- **Home** shows Read as the chart once there's a cell logged: a class a row, each cell its % right, tinted
  under 60, under 85 and over (from 3 answers), and the weakest cell named (from 5). The five tones' bars
  for a browser with only the older per-tone counts.
- **The word worked through** (`.tl-trail`, in the reason's place): a chip for its class (the letter, in the
  class's colour), its mark or its ending, its tone. Step by step fills them as they're found, "?" for those
  to come, and marks the word: the consonant in its class's colour, then what makes it live or dead
  underlined (`toneWordMarked`: by whole letters with their marks, as a mark in a span of its own can part
  from its letter). Which tone has the three chips once answered. The sentence is the trail's title.
- **Which word**: three answers are three across (a hole in a grid of two till then), and the
  transliteration under each has a line height of 1.5 (its tone accents were cut off at 1.2).
- Checked headless (`tone_read_probe.py`, `tone_home_probe.py`, 390 × 844): the three kinds before and after
  an answer, the chips filling, Home's chart with cells logged; no script errors; `backup_check` passes.
- Step by step asks "Which class is its first consonant?" ("its consonant" till the user asked, of a word of three, whether that meant the first).
- Step by step's three steps are on the card from the start (the user: "what is step by step? I don't
  understand what it is asking"; then "yes put the three steps on the card"): the chips to come are named
  (Class, Ending, Tone; a mark's shows the mark), the one being asked ringed in the accent. The question
  over the card is larger (16, from 14) and in the ink while it's a question, in every kind and on Listen;
  "1 of 3:" is gone from it. Headless at 390 × 844 and, for Listen's layout, 390 × 664 at Largest.
- A step that names a tone mark shows the mark too ("With ◌่ ไม้เอก, which tone?"), mark and name a button
  that says the name (the user: "is that a tone marker name? I have no idea. why not show the symbol or at
  least make the thai text clickable so I can hear it"). Not the mark's dialog, tried first: its table of
  tones by class is the answer.
- Read's kinds are in the order Step by step | Which tone | Which word (the user's order).
- The step chips stay on one line (the user, with a picture of three on two lines): no wrapping; before an
  answer they may run over Next's empty room, and the same on the left; if they're still too wide, or once
  Next is there, their text shrinks to fit. Headless at 390 × 844, 390 × 664 at Largest and 340 × 700: one
  line each (16 px, or 13.6 at 340 once answered).
- Learn's chart section says how to learn it (the user: "Is the best way to learn the tone grid documented
  in the app? what is the best way"; then "yes add it to the chart section"): "How to remember it", the mid
  row as the base and what changes in the other two (high: live rises; low: a mark one step later, dead by
  the vowel's length), the five cells that differ from the mid row's ringed in the chart (`.tone-differs`),
  and the order to practise in, with a button to each. It replaces "Two to know first".

## Speaking: a mock-up (2026-12-14), `mockups/speaking.html`

The user, after a review of what the app lacks: "Speaking could be next. Can you cook up a really cool
speaking section mock up. bear in mind this must be able to run as a web app installed on iphone".
A page on its own, not part of the app: nothing links to it, it isn't in the worker's SHELL, and it
saves only the voice's middle (localStorage `learnthai-mock:speaking`). It takes its colours and fonts
from styles.css and its clips from data/audio. The plan it draws is docs/speaking.md.

- **Four pages**, each with the same foot (‹, your take, the microphone, the two together, ›):
  - **Say:** a word, its tone's shape as a band, the recording's own curve dashed, and your voice drawn
    over them as you speak. Then what it heard, in words ("Heard falling"), never a score.
  - **Five:** one syllable through the five tones (คา ข่า ค่า ค้า ขา). A wrong tone is another word, and
    it says which ("Heard falling: that's ค่า, value").
  - **Shadow:** a story line's melody across the screen, word by word in each tone's colour (the
    words placed by data/audio/timings.json), a playhead while it plays, and your take laid over it.
    A line is measured from its own middle, each word against its neighbours.
  - **Voice:** say มา มา มา, and low, mid and high are measured from your own middle (the doc's
    calibration). Until it's set, a level take is "mid or low?" and the page says so.
- **What an installed iPhone app can do, and all it uses:** `getUserMedia`, an `AnalyserNode` read
  each frame, YIN in plain JS on sound thinned to about 16 kHz (`pitchAt`), `MediaRecorder` for
  playing a take back, `decodeAudioData` for the clips' own curves. No speech recognition (Safari's
  doesn't run in a home-screen app). The microphone's tracks are stopped after each take, as an iPhone
  plays quietly while one is open. It needs HTTPS or localhost: anywhere else (the phone on the LAN's
  http), or with `?demo`, the microphone button plays a made-up take.
- **Checked headless** (`learnthai-shots-out/speak_probe.py`): the four pages at 390 × 664, 763 and
  430 × 844, nothing under the tab bar, no sideways scroll, no script errors; and real takes, with a
  clip pitched up 1.6× as Chromium's microphone (`mic`): recorded, drawn live, heard and played back.
- **Found, for the real thing:**
  - The tracker follows the clips well, and a live take's curve matches the clip it came from.
  - **The tone guess is rough.** Against 200 one-syllable clips (`test`) it names the card's tone for
    about half. Rising and high are confused (both end in a climb), and the recorded voice's low and
    mid words both start above its middle and fall, so on its clips they can't be told apart by these
    shapes. The shapes (`SHAPES`) are the textbook's; they need real voices, the user's first, before
    "Heard: …" can be trusted. Until then the curves are the feature and the verdict a hint.
  - A clip's last tenth of a second trails off or creaks well under its tone, and its first fifth is
    the consonant; both are trimmed or weighted down (`voiced`, `hearTone`).
- **Not tried:** a real iPhone (it needs a push, for HTTPS), a real voice, the other themes.

### In More, till it's built (2026-12-14)

The user: "after you push, how can I see it from the version installed on my iphone". An installed app
has no address bar, so More has **Speaking (mock-up)**, a `.more-item` with `data-href` (`pickMore`
goes there; the page is inside the manifest's scope, so the installed app opens it in place, and the
worker fetches it from the network as it does anything outside SHELL: it needs a connection). The
mock-up's ‹ (`.sk-back`) comes back to the app, which starts again on Home. Checked headless at
390 × 763 and 1280 × 800 (`learnthai-shots-out/more_speak_probe.py`): there and back. The row goes
when Speaking is built or dropped.

## Progress: the tone rules grid in the chart's column order (2026-12-15)

Home/Progress's Tones panel drew its by-rule grid in `TONE_CHART`'s order (live, the four marks, dead
short, dead long), unlike the tone chart in Tones' Learn and the word dialog's tone table, which go live,
dead short, dead long, then the marks (`TABLE_COLUMNS`, tones.js). The user's report: the grid now
takes `TABLE_COLUMNS`'s order too, headings and cells alike.

## Progress: the vowels in the Alphabet's shape (2026-12-15)

Home/Progress's Alphabet panel drew its 38 vowels as many as fit a row (6 on a phone, 18 on a laptop),
in card order. The user's call: the Alphabet's shape instead. `vowelGrid` (progressAlphabet) walks
`VOWEL_SECTIONS` as the Alphabet does: a short/long pair to a group, groups packed six tiles to a row
(three pairs a row; the extras' 4 + 2 on one; Before a final's two fours), 10px between sections, no
headings (the panel is a summary). One tile width throughout (`100cqw` over six, at most 72px), so the
columns line up and the rows are centred. A vowel no section names goes in a last section, as the
Alphabet's Others. Checked headless at 390, 430 and 1280, and at text size 2: nothing overflows.

## Progress: Typing's two layers, one under the other (2026-12-15)

Home's Typing panel had a Base layer | Shifted layer switch over its keys. The user's call: as the
Alphabet's panel has it. Each layer now sits under a line as the Alphabet's sets do ("Base layer · 7 of
44 solid", Open for Typing's Keys on that layer), the base then the shifted. For a few minutes the
shifted layer was behind its own "Show shifted layer ▾"; the user: just show it, since opening the
panel ("Show keys ▾") is already choosing to see it. `prefs.typingLayer` is now only the Keys page's
(Open sets it). Checked headless at 390 and 1280: both lines and grids, nothing past the panel, the
shifted layer's Open → Keys on the shifted layer.

## Dev features back, for Speaking's mock-up (2026-12-15)

The user's call: put More's Speaking (mock-up) behind a dev features switch, "perhaps next to Update".
Settings → Update → **Dev features**, under Updates, off by default (`devFeatures` in
`DEFAULT_SETTINGS`; it went 2026-12-03 when nothing was behind it). `applyDevFeatures` sets `html.dev`
(at start, on the switch, in `renderSettings` so a restored backup's settings apply, after Reset
settings); `.dev-only` is hidden without it (styles.css), and `moreRows` skips a hidden one so the
menu's arrow keys don't land on it. Speaking's More row is `.dev-only`. A store still holding the old
`devFeatures: true` from before 2026-12-03 turns it on again: the same name, meaning the same thing.
Settings is a free-form backup section, so no upgrader step. Checked headless at 390 and 1280: More
without Speaking, the switch on Update, on → html.dev and saved, after a reload More has Speaking.

## Speaking, for real: a first version (2026-12-15)

The user: "Can you please make the speaking section real. I'm not sure about the mock up, but we can work
through it like we did for tones, using the mock up as a starting part. I suppose the hard part will be
behind the scenes". More → **Speaking**, after Tones, still behind Dev features (`.dev-only`) till the user
says it's ready; the mock-up's More row went (the page stays in mockups/ for reference).

- **Behind the scenes: `speak.js`** (no page in it; app.js and the checker import it). The mock-up's YIN
  tracker (`pitchAt`, `trackOf`, `voiced`, `contour`: semitones from a middle, stretched to 24 points),
  and a new guess, `hearTone`: a softmax over each contour's features (`toneFeatures`: the 24 heights and
  their slopes, the mean, the peak and dip and where they fall, dead or not), trained on the app's clips.
  A dead syllable (`deadOf`: -k -t -p in the transliteration) is only ever low, falling or high.
- **`tools/speak_check.mjs`** decodes the 2,100 one-syllable words with a clip (ffmpeg; tracks cached in
  ~/.cache/learnthai), tone from the transliteration, trains on four fifths and tests on the fifth, five
  times, and prints the confusion. `--write` writes **data/speak-model.json** (8 KB, in SHELL), two models:
  `height` (from the speaker's middle: your voice set) and `shape` (from the take's own middle: not set),
  and `ref`, the recorded voice's middle (133.1 Hz), to draw its clips on your scale. On words it hadn't
  seen: height **83%** (mid 90, low 60, falling 94, high 85, rising 89; dead 90), shape **75%**. The
  mock-up's fixed shapes had **53%** (low 20%: in this voice low and mid are nearly the same curve).
  Rerun `--write` when the clips change much.
- **The page** (`renderSpeaking`, `#speaking-section`, Say | Five | Voice, `prefs.speakPage`; the topic
  button is its name, as Tones'): the word (a tap opens its dialog), its tone's band (the mock-up's
  textbook `SHAPES`, not the clips' means, which would draw mid and low alike), the recording's own curve
  dashed, and your voice drawn as you speak; then what it heard, in words, never a score.
  - *Say*: each tone's 60 most used one-syllable words of Tones' own (with a voice to hear), shuffled and
    dealt a tone at a time. *Five*: Tone Pairs' sets of three or more, fives first, in the tones' order; a
    right one ticks and moves on, a wrong one says which word you said ("that's ค่า, value").
    *Voice*: มา มา มา sets `settings.speakVoiceHz` (a setting, so backups carry it; free-form, no upgrader).
    With it unset a level take is "Level, as mid is… Mid or low? Set your voice".
  - The take is judged from its recording read whole (`trackOf` on MediaRecorder's sound), as the model's
    clips were; the frames read live only draw it. A live-read take had heard ไม่ as mid.
  - The microphone closes after each take and when the page goes (setView → `spStopAll`); it needs HTTPS
    or localhost, and says so (`spMicError`), as it does when refused.
- **Takes kept for tuning** (`spKeepTake`, localStorage `learnthai:speak-takes`, the last 400, this device
  only, not the store): each take's word, tone, what was heard and its curve as numbers, never the
  sound. Voice's **Copy takes (n)** copies them, for tuning the guess on a real voice.
- **Found:** the model knows one synthetic voice. Fed that voice pitched up 1.5× through ffmpeg (a
  slightly deeper fall at the end), ไม่ was heard as mid and หมา as low with a voice set, though both
  were right unpitched, and right by shape alone. Over all words a deeper end or a bigger swing costs a
  few points; a middle set a semitone off costs high and rising most (to about 65%). Augmenting the
  training (exaggerated, shifted copies) and a compact set of 15 features were tried: no better. Real
  takes are what's needed next.
- **Not yet:** Shadow (a story line's melody: the timings are per word, not per syllable), progress
  (nothing's counted; time there is "other"), the themes besides Dark, a real iPhone.
- **Checked headless** (`learnthai-shots-out/speaking_probe.py`, clips pitched 1.5× as Chromium's
  microphone): the three pages at 390 × 664 and 844, 430 × 844 and 1280 × 800, the foot 18 over the tab
  bar, no scroll, no sideways scroll; › to another word; the word's dialog and Escape back; Voice set to
  200.3 Hz from มา มา มา (the clip's 133.1 × 1.5); each tone's take heard right by shape (low as level),
  and three of five with the voice set (falling and rising missed: the pitched copies, above); Five ticks
  คา and moves to ข่า, and a falling take on คา says "that's ค่า, value"; takes kept; no script errors.

### No Voice page: your middle learnt from what you say (2026-12-15)

The user, asked whether the calibration page was needed: "yes, drop the Voice page". It was three มา for
a middle that low and high are measured from; each word said gives as good a one.

- Each tone sits at a typical height from the speaker's middle (the clips' median of each word's mean
  contour, dead syllables too: falling +3.65 semitones, high +2.0, rising −0.1, mid −0.5, and low +0.1:
  in the recorded voice a dead low sits high, as the model learnt it). speak_check
  `--write` keeps them in the model file (`heights`), and `voiceFrom(pts, tone, heights)` turns a take
  into the middle it implies: its own median pitch, less its tone's height.
- `settings.speakVoiceEst`: those of the last 20 takes (after each verdict, so a take never judges
  itself); `speakVoice()` is their median once there are `SPEAK_VOICE_MIN` (5). Tried on the clips, the
  median of 5 random words' estimates is within 0.5 semitones half the time (within 1.2 nine times in
  ten); of 10, 0.3; of 20, 0.2. Three มา were about as good as three or four words. A few wrong tones
  don't move a median; saying most words wrong would.
- The five test takes (มา ไข่ ไม่ ม้า หมา, pitched 1.5×) gave 174.5 Hz for a middle of 199.6: those five sit
  low in the recorded voice (the unpitched clips give 118.3 for 133.1). Say's 60 most used of each tone
  sit only 0.17 semitones low between them, and any five of them give it within 0.5 half the time.
- Till then a take is judged by shape (the `shape` model), and a level one says "Mid or low? After 3
  more words it knows your voice, and can tell."
- Settings → Update → **Speaking** (`.dev-only`, under Dev features): your middle or how many words till
  it's known, and the takes kept; **Reset my voice** (another speaker on the phone), and **Copy takes**
  (moved from Voice).
- Speaking is Say | Five; a saved `speakPage: 'voice'` opens Say. `speakVoiceHz` was never pushed, so it
  has no migration.

## Sync: manual only (2026-12-15)

The user: "the sync feature is really cool, but I'd like the app to not try to connect to nostr unless
prompted. I think this means manual sync only. is this feasible?" It connected on its own in three ways:
on launch (linked, or within a day of showing its code), every 3 minutes while open, and on going to the
background and coming back after a minute. All three went (`startSyncing`, `SYNC_EVERY`,
`SYNC_LOOK_FOR` and the visibilitychange handler).

- It connects only on **Sync now**, and while linking, each a tap's doing: showing the code posts "here"
  and looks every 4 seconds while it's open; scanning another's syncs and looks three times in the
  minute after (12, 30, 60 s), for the other's state.
- A device that showed its code and closed it before the other scanned used to find it was linked at its
  next automatic sync. Now Settings → Sync shows Sync now once the code's been shown (`prefs.syncShown`),
  with "Not linked yet: once the other device has scanned the code, Sync now." (`renderSyncRow`, also
  on closing the code, `closeSync`). Its first Sync now finds the other's state and links it.
- Making this device's code (`ensureSyncKey`) is local: no network.
- Checked headless (`learnthai-shots-out/sync_manual_probe.py`, the WebSocket constructor counted): linked,
  and code-shown-only: no WebSocket at launch, in 8 s idle, or on going to the background and back; the
  row and its line; Sync now opens the six relays.

### A second voice: Premwadee (2026-12-15)

The user asked whether the tone guess was as good as it could be; it had heard one voice. edge-tts has
one other Thai voice, th-TH-PremwadeeNeural (female; her middle 168 Hz to Niwat's 133). The user: "yes,
try the second voice". `tools/speak_voices.py` makes her clips of the same 2,109 one-syllable words
(gen_audio.py's respellings and retries; 3 came back empty) into ~/.cache/learnthai/voices/, for
training only: never shipped. `speak_check.mjs --voices app,th-TH-PremwadeeNeural` reads both, each from
its own middle, a held-out word held out in both; `--cross` trains on one and tests on the other.

| trained on → heard in | height (voice known) | shape |
|---|---|---|
| Niwat → Niwat (held out) | 83% | 75% |
| Niwat → Premwadee | **73%** (high 23%: heard as low) | 70% |
| Premwadee → Niwat | **56%** | 57% |
| both → both (held out) | **82%** (Niwat 80, Premwadee 84) | 76% |

A guess that has heard one voice doesn't carry to another: the shipped one would have heard a new
voice at about 70%, its high mostly as low. Trained on both, nothing collapses (mid 89, low 62, falling
96, high 76, rising 92), at the cost of 3 points on Niwat's own. data/speak-model.json is now trained on
both (`voices` says which; `ref` is still Niwat's, to draw the app's clips), and its tones' heights are
both voices': mid −0.17, low −0.82, falling +3.04, high +0.91, rising −0.88 (low now under mid, as
it's taught; in Niwat alone it sat a touch over). Two synthetic voices are still not people: Common
Voice's Thai (CC0, ~8,000 speakers, sentences) is the next step if it's wanted.

### Real speech: Gowajee and FLEURS (2026-12-15)

The user: "grab as many of those free sourced data as you can, I can install any software needed"; then
"use 8 (virtual) cores", and skip Wikimedia Commons (its servers throttle anonymous downloads, and the
user's address is never to be sent). Common Voice (CC0) needs an account; not fetched.

- **The sets,** in ~/Development/datasets/thai-speech/ (outside the repo, like Burapha-TH): Gowajee
  (Chulalongkorn's smart-home commands, MIT, 183 speakers) and FLEURS (read sentences, CC BY 4.0, a
  speaker per recording as it gives no ids).
- **Aligned** by the Montreal Forced Aligner (`conda` env `aligner`, `thai_mfa` model and dictionary,
  `--no_tokenization`: the transcripts come split into words, FLEURS's by the dictionary's words). Its
  dictionary marks each vowel's tone, so every syllable comes out timed and toned:
  `tools/speech_corpus.py prep | syllables`. 23,851 of 23,861 recordings; 280,000 syllables.
- **Pitch** by speak.js's own tracker, a recording tracked whole and cut by syllable:
  `tools/speech_tracks.mjs` (8 worker threads). 215,769 syllables from 3,837 speakers with a middle.
- **Checked** by `tools/speech_check.mjs` (five folds by speaker); training shared with speak_check in
  `tools/speak_train.mjs`.

| | all | phrase-end |
|---|---|---|
| shipped model (two synthetic voices), on real speech | **44%** | 42% |
| trained on real speech, unheard speakers | **60%** | 55% |
| the same, content words only (no particles, function words) | 60% | 57% |
| trained on real speech, heard in the synthetic single words | 51% (mid 2%) | |

What it shows: the synthetic voices' 82% doesn't carry to people (44%); and running speech isn't what a
drill hears. A syllable in a sentence carries too little of its citation tone for a guess that hears it
alone (studies of continuous Thai without context report about the same), and a model trained on it
hears careful single words badly. Particles weren't the cause (content words alone: the same).
Content words said deliberately did better (Gowajee's numbers: สอง 75%, สี่ 76%, ห้า 70%; ราคา 90%).
**data/speak-model.json is unchanged.** Real single words, said carefully, are the data a drill
needs; none was got here.

## Licensing notes (2026-12-15)

The user asked whether the app could be released under the GPL ("we won't switch yet, but good to have in
the back pocket"). The write-up is docs/licensing.md: GPLv3 works (GPLv2 doesn't, because of jsQR's Apache
2.0), with the handwriting model (Burapha-TH: non-commercial), the edge-tts recordings and the tone model
trained on them marked as not covered. Nothing in the app changed.

### Real speech: which tracker, which features (2026-12-15)

The user doubted the 60%: "Are you sure something didn't go wrong along the way?" Each stage checked, on a
slice of Gowajee (every 6th recording), a small network (numpy, 64 hidden), speakers held out:

- **Labels and alignment are right:** each tone's median curve has its textbook shape on real speech.
  Octave errors: 3% of syllables.
- **The clean-up (`voiced()`) is about right:** switching off its trim or smoothing changes nothing;
  dropping the stray filter costs 2–4 points; anything stricter (tighter strays, more smoothing or
  trimming, only clearly pitched or loud frames, a fitted cubic) is the same or worse, high most of all.
- **Length:** under 200 ms, a syllable is hard to judge (50–54% under 100 ms). From 200 ms accuracy
  levels off (about 77%). Training only on long syllables gains nothing.
- **The model:** a small network beats the linear softmax by 3–7 points. Balanced by tone (each tone's
  errors weighted by its rarity), the five tones come out even: mid no longer wins by default.
- **The tracker:** speak.js's YIN is 2–3 points behind Praat. Praat, pYIN (librosa) and CREPE (tiny) all
  score the same (`tools/speech_trackers.py`, `tools/speech_score.py`; 17,767 syllables all read): with
  voicing strength and loudness, 70–71% overall, 79–80% at 200 ms and over, a 5-tone average of 70–71%.
  The 20 ms offset in speak.js's frame times (a window's start, not its middle) makes no difference.
- **Praat's other measures** (full set, 238,459 syllables): voicing strength and loudness add about 3
  points (high 7); harmonics-to-noise adds little; a 4× bigger network nothing.

So the tracker isn't the limit past pYIN's level; what's left is the data (syllables cut from running
speech). pYIN is the one to port to speak.js: no model file (CREPE needs one, and a network run per
take), a published method with librosa to check against, and its voicing probability free.
Installed for this, in the `aligner` env: parselmouth, librosa (there already), torch (CPU), torchcrepe.

### Yes/no tone models (2026-12-15)

The user: "Have we tried single tone yes/no models?" `tools/speech_yesno.py`, on the full set (Praat's
pitch, voicing strength, loudness; 44,468 held-out syllables): five yes/no networks (one tone against the
rest, 50/50) score the same as the balanced five-way network's probability for the asked tone. AUC on
200 ms and over: mid 93%, low 94–95%, falling 95%, high 92%, rising 96%; averaging the two kinds adds at
most a point. Set to accept 90% of right takes, the five-way lets a wrong tone through from 2–3% (rising
asked, falling said) to 29% (high asked, rising said); the pairs that slip most: high/rising, low/rising,
mid/falling. Pair models with contrast-made features are the next thing to try there.

### Pair models and speaker range (2026-12-15)

The user: "yes, try pair models and speaker range normalisation". `tools/speech_pairs.py`, full set, held-out
speakers, 3 seeds each:

- **Range** (each speaker's curves also divided by their pitch spread, IQR/1.349): no change (five-way
  70% all, 77% at 200 ms+, every tone within a point). Speakers' spreads are alike here: median 2.7
  semitones, middle half 2.2–3.4.
- **Pair models** (two tones only, plus contrast features: start, lowest and end heights, the dip's depth
  and time in ms, the rise after it, the last third's movement, the peak's time) against the five-way's
  own choice between the two (its two probabilities' ratio): at most 1–2 points. At 200 ms+: high/rising
  89% (slip-through at 90% of the asked tone accepted: 12–13%), low/rising 90–91% (9–11%), mid/falling
  89% (12%), mid/low 90% (10–11%).
- **What matters for drills:** the same five-way network, asked "high or rising?" (the ratio), lets 13% of
  risings through; asked "high, or anything?" (its high probability alone, speech_yesno.py), 29%. A drill
  that knows the likely confusion (Five's sets, a pair drill) should ask the narrow question.
- The plateau holds: what pairs and range add, the five-way network already has.

### Speaking: a network trained on real speech (2026-12-15)

The user: "can we make the speech section the best we can in the meantime, I'd like to try it out as a
baseline", then "once speaking is ready, please push it (still under dev feature flag)". Built from what
the experiments found, with the app's own tracker (pYIN not ported yet: the user's call).

- **The model** (data/speak-model.json, 81 KB): a small network, one hidden layer of 64, both kinds
  (`height`, from the learner's middle; `shape`, from the take's own median: `own: true`). Inputs:
  speak.js's `toneFeatures` and the take's voiced length (`span`, s). Trained by
  `tools/speak_train_net.py` on real speech (Gowajee, FLEURS: 215,769 syllables read by speak.js's
  tracker, `tools/speech_tracks.mjs`, now with each syllable's span) and the synthetic words (a quarter
  of the weight: half cost real speakers 2–4 points for 1 on the words), each tone weighted by its
  rarity. Features are built in JS (`tools/speak_net_data.mjs`), so what's trained is what the app
  computes; `tools/speak_net_check.mjs` runs the held-out syllables through speak.js's `hearTone` and
  gets Python's numbers exactly.
- **Held out** (a fifth of the speakers; a fifth of the words), `height`: real speech 63% (5-tone
  average 62%; at 200 ms and over 67%), synthetic words 80%. The model it replaces: 44% on real speech.
  `shape`: real 53% (62% at 200 ms+), synthetic 74%. Weakest: synthetic mid (58%; their mid falls
  steeply, which a learner's shouldn't) and real high (51%).
- **`hearTone`** reads a network (`net`) or the old linear model; new options `span` and `among` (the
  only tones to choose between).
- **Five** asks only about its set's tones (`among`): the narrow question was heard far better on real
  speech (a rising let through as high 13%, against 29% for "high, or any of five?").
- **Too quick to tell:** a take whose voiced part is under 0.12 s (a syllable of about 150 ms) gets "Too
  quick to tell. Say it a little slower, holding the vowel." and no verdict: under 100 ms, real
  syllables were heard about half right.
- **Checked:** headless, fake microphone (`speaking_probe.py`): Say, voice unknown and known, each tone
  (the fake mid take falls 7 semitones, so "falling" is fair); Five: a falling, a high and a rising take
  on คา each named as ค่า, ค้า, ขา; no script errors. A hand-drawn level curve is heard as mid; a
  hand-drawn straight low line too, which isn't a real take's shape, but low is the one to watch.
- Still behind Dev features.

### The ceiling check: XLS-R (2026-12-15)

The user: "try the ceiling check". `tools/speech_ceiling.py`: XLS-R (facebook/wav2vec2-xls-r-300m, frozen,
on the GPU: torch 2.14.1+cu130 in the `aligner` env), each syllable's frames averaged in thirds at layers
6/12/18/24, the same small balanced network on top; the Gowajee slice the tracker tests used.

- Held-out speakers: XLS-R layer 12 91% (200 ms+ 93%, high 86%) against Praat's features' 71% (80%).
- **But held out by word as well** (`--words`: tested only on words never trained on, from speakers never
  heard; 775 syllables): XLS-R 74–75% (200 ms+ 76%), Praat's features 70% (77%). The 91% was word
  recognition: XLS-R hears the consonants and vowels, a Thai word's tone is fixed, and Gowajee repeats a
  small vocabulary. A model like that would accept a word said in any tone. Our pitch model scores the
  same either way (it can't recognise words).
- So on this speech the ceiling is about where the pitch model is. What's left is the data: syllables cut
  from sentences, not careful single words. Any model trained on speech that includes the word's sound
  must be tested on held-out words.

### About: Speaking's data credited (2026-12-15)

Settings → About → Speaking: the tone model (pushed today) is trained on Gowajee (MIT) and FLEURS
(CC BY 4.0), whose terms ask for credit (docs/licensing.md); found missing while writing pYIN.

### Speaking becomes Tones → Speak (2026-12-15)

The user: "remove the speaking section. Keep only the 'Say' part and add it as a 'Speak' subsection on
Tones, after Read and Listen". Still behind Dev features.

- **Tones' switch:** Learn, Cards, Read, Listen, Speak. Speak (`.dev-only`) is a fifth tone page
  (`TONE_PAGES`); `tonePage()` says Learn for a saved `speak` while Dev features are off, and turning
  them off in Settings while on Speak re-renders Tones on Learn. With Dev features on, a 390-wide phone's
  title shortens to "T…" beside the five buttons.
- **The page:** Speaking's section moved into #tones-section as #tones-speak (`renderTones` shows it and
  calls `renderSpeaking`). In mobile.css it fills down to the tab bar, as the quizzes do (the stage takes
  the height left: 166–685 at 430x932, as before).
- **Gone:** More's Speaking row, the Say | Five switch, Five (its tiles, its "that's ค่า" for a wrong
  tone, its `among` question), the `speaking` view, `PAGE_ICONS.speaking`. `hearTone`'s `among` stays in
  speak.js (unused for now). The `speakPage` preference is left unread.
- **The microphone** closes off Speak: `spQuiet()` (the mic and a take playing, not the app's audio)
  when Tones shows another page or the view leaves Tones; recording stops itself once `onSpeak()` is false.
- Settings → Update: "Shows work in progress: Speak, in Tones."; the voice and takes row is "Speak".
- **Checked** headless (`tones_speak_probe.py`, from speaking_probe.py): 390x664, 390x844, 430x932,
  1280x800; More without Speaking; each tab and back; away to Home and back (Speak kept); the word
  dialog's Escape back to Speak; Dev features off on Speak, and a fresh load with Dev features off and
  Speak saved, both on Learn; takes through a fake microphone (rising, falling) heard right and kept; no
  script errors.

### Tones' title: the icon alone where the word won't fit (2026-12-15)

With Speak a fifth tab, a 390-wide phone cut "Tones" to "T…". The user, on getting rid of it: "do it" (the
icon kept, so the corner isn't empty; the word only where it doesn't fit). `fitToneTitle()` measures the
label once laid out (renderDeckButton, a frame later), on resize, and on Dev features' switch; `.icon-only`
hides it visually, kept for a screen reader. Checked headless: 390x844 with Speak, icon only on every tab;
430x932, 1280x800 and Dev features off (four tabs), "Tones"; no script errors. The icon alone is centred
in its room (`.deck-button:has(.icon-only)`), not at the left (the user: "it looks weird off to the side").

**Fix, the same day (the user's report: "In Tones Learn/Read/Listen sections it seems to have a blank speak
card and the mic icons"):** `.speak-page { display: flex }` beat the `hidden` attribute, so Speak's page
showed under every Tones page. `.tones-speak[hidden] { display: none }` (styles.css, with Learn's and the
quiz's). The probe had read the attribute, which said hidden; it now checks what's drawn (`offsetParent`):
Speak and its microphone only on Speak, at 390x844 and 1280x800.

### pYIN, our own: the app's pitch tracker (2026-12-15)

The user, asked about pYIN's licence: "let's try writing our own impl first. we can still cite the paper
in about, out of politeness". speak.js now has pYIN written from the paper (Mauch & Dixon, ICASSP 2014),
no code ported (docs/licensing.md):

- **Each frame:** YIN's normalised difference (`diffAt`, shared with `pitchAt`, which is unchanged:
  checked identical on a clip and a Gowajee recording). Every dip some threshold would pick, for 100
  thresholds 0.01–1 under a Beta(2, 11.33) prior (mean 0.15), gets that threshold's weight; with no dip
  under a threshold, the deepest gets 1% of it.
- **The take:** a hidden Markov model over 10-cent bins, 70–480 Hz, each voiced or not; pitch moves at
  most 25 bins (2.5 semitones) a 10 ms frame, triangular weights; voicing stays 99%; a dip's probability
  trusted at 0.5. Viterbi picks the path; a voiced frame's pitch is its own candidate in the bin.
  `trackOf(samples, rate, 'pyin')`. About 50 ms a second of sound.
- **Tried with** `SPEAK_TRACKER=pyin` through the tools (speech_tracks.mjs, speak_check.mjs --dump,
  speak_net_data.mjs, speak_train_net.py, speak_net_check.mjs; files `-pyin`), and
  `tools/speak_tracker_compare.mjs`: each tracker's check model on the held-out syllables both found a
  pitch in (42,605 real). pYIN found a pitch in 5% more (229,328 syllables against 215,769).

  | held out, the same syllables | YIN | pYIN |
  |---|---|---|
  | real, all | 63% | 65% |
  | real, 200 ms and over | 67% | 69% |
  | synthetic words | 80% | 81% (mid 58 → 73) |
  | `shape` (voice not yet known), real | 53% | 56% |

  Low is its weaker tone (56% against 59%). The tracker test with librosa's pYIN had it 2–3 points
  ahead of YIN; ours gets about that.
- **The app uses it:** data/speak-model.json, retrained on pYIN's tracks (`--write`, share 0.25), has
  `tracker: 'pyin'` and its own `ref` (the app's voice's middle as pYIN hears it, 134 Hz); app.js tracks
  a take and a word's clip with `spTracker()`, the model's. The live drawing is still YIN's, a frame at a
  time. speak.js's hearTone gets Python's numbers exactly (64%, 69% at 200 ms+, 81%: its own held-out
  set, a little larger than the shared one).
- **Checked:** a fake-microphone take of each tone, voice 200 Hz: low, falling, high ("just"), rising
  right; mid heard as low, as with YIN (that take falls 7 semitones); no script errors.
- Settings → About → Speaking: "Its pitch tracker is our own, written from pYIN (Mauch and Dixon, ICASSP
  2014)."

**Fix (the user: "the Speak page is meant to have a speaker on the top right hand side- it doesn't display
correctly"):** #sk-listen never had its icon; `setupSpeaking` appends `speakerIcon()`, as Listen's
#tl-play gets its own (it shows muted, crossed, while sound is off, as every speaker does). Checked
headless at 390x844 and 1280x800.

### Speak's sets: what to say (2026-12-15)

The user asked for a menu like Cards', then, from the list suggested: "1-6 + 5 tones please" (5 tones read
as Five back: one syllable through its tones; option 2 already had each tone). Tones' Cards' deck button
and menu (#tone-deck-button, #tone-deck-menu) are Speak's too: on Speak, `renderToneDeckButton` and
`toggleToneDecks` show its sets (`spSets`, `spSetItems`); the choice is `prefs.speakSet` (Mixed when
unset). Each is a filter on one pool (`spPool`: Tones' one-syllable words with a recording, the most
used first), dealt afresh when chosen (`setSpeakSet`):

| Set | Words |
|---|---|
| Mixed | each tone's 60, a round of the five at a time (as before) |
| My words | the one-syllable words of the topic or list chosen on Words (`kindScopes.words`), by tone in rounds |
| Missed lately | words whose latest kept take was heard as another tone, the latest first; picked again, refreshed |
| Mid / Low / Falling / High / Rising only | that tone's 80, shuffled |
| High or rising, Mid or low, Falling or high | Tone Pairs' pairs of the two first, one after the other (น้า, หนา), then 40 of each alternating |
| Five tones | Tone Pairs' sets of three or more, the fives first, each in the tones' order |
| Live / Dead syllables | 40 of each tone (dead: low, falling, high), in rounds |

- **The question asked:** a pair's or a Five set's words carry `among` (their tones), so `hearTone`
  chooses only between them (13% against 29% high/rising slip-through on real speakers), and `partners`:
  a wrong tone that's another word of the set is named ("Heard rising: that's ขา, leg.").
- **Empty** (Missed lately before a miss; My words on a topic without such words): no word, the
  microphone off, and a line saying why.
- Counts on a phone (390x844, the probe's topics): Mixed 300, Mid/Low/Falling/High/Rising 80 each, High
  or rising 88, Mid or low 96, Falling or high 86, Five tones 46, Live 200, Dead 120.
- **Checked** headless (`tones_speak_probe.py sets`): every set's first words; the menu closes on a pick;
  the button only on Speak (Cards keeps its decks and title); takes still heard; 390x664's stage 191 px
  tall with the button's row; no script errors. On a wide screen the button is where Cards' is, at the
  bar's right.

### Tones → Cards' menu: no progress (2026-12-15)

The user: "Tones/Cards section - the menu has progress indicators - bars and ticks. please remove these -
this is the wrong place for it". Each deck's row is its name and size ("Consonant classes · 44", as the
button says) and what it asks; the "begun of n" count and the bar under it are gone (`.tone-deck-bar`
too). The ✓ stays: it marks the deck in use, as the Alphabet's sets menu and Speak's do, not progress.
Progress keeps its tone decks (toneDeckProgress). Checked headless at 390x844; no script errors.

### Speak for everyone (2026-12-15)

The user: "please make speak a non-dev feature (always on) and push". Tones' Speak tab and Settings →
Update's Speak row (your voice, Copy takes) lose `.dev-only`; `tonePage()` no longer sends a saved Speak
to Learn. Dev features stays, with nothing behind it ("Shows work in progress, when there is some"); it
went once before when empty (2026-12-03), so it can go again if the user says. Tones' title is now its
icon alone on a 390-wide phone (five tabs) whatever the setting. Checked headless with Dev features off:
Speak shown and kept across a reload, a fake-microphone take heard (falling), no script errors.

### More real speech: LOTUS, and the search for single words (2026-12-15)

The user: "can you have a search on the net - see if anything shows up. search on hugging face etc. too",
then "worth trying out all the CC licensed sources you mentioned lotus, UCLA, Chulalongkorn". No open
set of single Thai words with tones turned up on Hugging Face or elsewhere; nor a Thai tone model (the
Thai models there are speech to text). Three CC-licensed leads, all non-commercial:

- **UCLA Phonetics Lab Archive** (CC BY-NC 2.0): 11 word lists, about 100 words each, 1971–1994. Its
  server gives Git LFS pointers, not audio, and the two GitHub copies of the archive have no Thai: a dead
  end. Its word lists (text) are in ~/Development/datasets/thai-speech/ucla.
- **LOTUS** (NECTEC 2005, CC BY-NC-SA 3.0; github.com/korakot/corpus release v1.0, 571 MB): only its
  read sentences ("PD"), but with phones timed by hand and each syllable's tone in its sentence list.
  24 speakers, each recorded on two microphones in two rooms; `tools/speech_lotus.py` reads the
  close-talk ones, both rooms as one speaker, matching the labels to the sentence list's syllables
  (1,559 of 1,680 recordings; 24,781 syllables) → mfa/syllables-lotus.json. `speech_tracks.mjs --set
  lotus` tracks them (22,905 with a pitch, pYIN).
- **Chulalongkorn Corpus of Spoken Thai** (CC BY-NC-SA 4.0, Zenodo 17366698, 6.2 GB): 49 speakers, with
  a list of 206 one-syllable words read in four orders (some three times), and transcriptions with tones
  checked by phoneticians; the careful single words we've lacked. Read on 2026-12-16 (below).

**The app's model on LOTUS** (`tools/speak_set_check.mjs lotus`: every speaker, room and microphone new
to it): 77% (200 ms and over 82%, ending a phrase 83%); before a voice is known 67%. Against 64% on
Gowajee and FLEURS: part of that gap was those sets' recordings (phones, laptops) and the aligner's
boundaries, not the model. Low is weakest (57% at 200 ms+).

**LOTUS in training** (`SPEAK_SETS=lotus` for speak_net_data.mjs; `--skip lotus` in speak_train_net.py
--check leaves it out of training but tests on it; each source's held-out speakers now reported):
LOTUS's held-out speakers 78% → 79% (200 ms+ 83% → 85%); high better everywhere (Gowajee 51% → 59%);
the synthetic words' mid 73% → 68%. Not written to the app's model yet: waiting for the Chulalongkorn
words, to train on everything at once.

**Written to the app (2026-12-15, the user: "if you can improve things, please feel free to implement then
push"):** data/speak-model.json retrained with LOTUS (`SPEAK_SETS=lotus SPEAK_TRACKER=pyin
speak_train_net.py --write`; the model lists its `sets`). Held out: real speech 66% (200 ms+ 72%), up from
64% (69%); synthetic words 81%; speak.js matches. Settings → About → Speaking credits LOTUS (NECTEC, CC
BY-NC-SA 3.0); docs/licensing.md: the model is now non-commercial and share-alike, as write-model.bin is.
Fake-microphone takes: low, falling, high (now sure, was "just") and rising right; mid heard as low, as
before (that take falls); no script errors.

### Careful single words: the Chulalongkorn corpus (C-COST) (2026-12-16)

Following on from LOTUS, under the same go-ahead ("if you can improve things, please feel free to
implement then push"). C-COST (Pittayaporn et al.; CC BY-NC-SA 4.0, Zenodo 17366698) is in
~/Development/datasets/thai-speech/ccost: the 6.2 GB zip, with only its word-list recordings unzipped
(ccost/wl, 177 recordings, 2.7 GB). Each speaker reads 206 one-syllable words one at a time, the list in
two of four orders per recording. The TextGrids have the words, their canonical phones and the phones as
a corrector placed them by hand, each vowel with its tone (_1 mid, _2 low, _3 falling, _4 high, _5
rising).

`tools/speech_ccost.py` takes each vowel and coda as the syllable's span, as for LOTUS. Its tone is the
corrected one. It leaves out the 194 where that differs from the canonical tone (most likely a misread)
and the 8 recordings graded C for quality. The result is 20,316 syllables from 46 speakers
→ mfa/syllables-ccost.json, then `speech_tracks.mjs --set ccost` (19,842 with a pitch, pYIN).

**The app's model on them** (`speak_set_check.mjs ccost`; all 46 speakers new to it): 73%. Low is
weakest at 47%; rising 60%. These are the first numbers on what Speak actually asks
for, one word said carefully, rather than syllables cut from sentences.

**C-COST in training** (`SPEAK_SETS=lotus,ccost`; `--skip ccost` to compare): its held-out speakers go
78% → 83% (low 47% → 58%, rising 75% → 86%). Real speech overall is 67% → 68% (200 ms+ 73% → 74%) and
synthetic words stay at 81%. LOTUS, Gowajee and FLEURS hold within a point; LOTUS's high at 200 ms+
drops 84% → 77% (a small group). The split is by speaker, not by word, but the features are only the
pitch contour and dead or not, so knowing the 206 words gives little away. Written to
data/speak-model.json (its `sets` now list ccost). speak.js matches Python (68%, 74%, 81%). Settings →
About → Speaking credits it; docs/licensing.md notes it. Fake-microphone takes are as before: four of five
right, and mid is heard as low because that take falls. No script errors.

Low on single words (58%) is the weak spot now. The next thing to try is the features that would separate
it from mid (the contour's end below the speaker's mid, creak), not more data.

### pYIN's settings tried (2026-12-16)

The user: "have you tried pyin tuning". speak.js's pYIN had only ever had the paper's settings. Its
settings are now `let`, set by `pyTune()`, which only the tools call. The defaults produce identical
tracks; that was checked on 30 s of a C-COST recording. `SPEAK_PYIN` / `SPEAK_TAG` in speech_tracks.mjs
track with other settings into tagged files. `tools/speak_pyin_tune.mjs` tracks LOTUS's and C-COST's
syllables (about 45,000, hand-timed, 2.6 minutes a setting at 8 jobs). Then `tools/speak_pyin_eval.py`
trains the height network five times, each fifth of the speakers held out once.

The app's settings: 81.1% right where there's a pitch, and 76.9% of all syllables (no pitch counts as
wrong). Each setting moved both ways (Beta mean 0.1/0.2, stay 0.95/0.999, voice 0.3/0.7/0.9, jump 12/40,
none 0.001/0.1) scored 80.3–81.2% where there's a pitch. That's within noise: no setting hears tones
better. Settings that call more frames voiced find a pitch in more syllables. The best was voice 0.9: 77.7%
of all syllables, and on C-COST's single words 1.5% without a pitch against 2.3%. With stay 0.95 and
Beta(2, 8) as well, it reached 78.0%, but accuracy where there's a pitch slipped to 80.7%.

The other side of that: frames heard as voiced inside C-COST's marked pauses. Measured on a sixth of the speakers'
recordings, with a one-off scratch script, these were 2.2% with the app's settings, 3.2% with voice 0.9
and 4.2% with all three. In a take, a stray voiced frame before or after the word stretches its span and
bends its curve. So the paper's settings stay. The tools remain for trying the tracker against new data,
or once there are recordings of learners, the one thing this can't measure.

### The tone model hears loudness and voicing too (2026-12-16)

The user, of the ideas offered: "Can you go ahead with #1 please?" The Praat test (2026-12-15, "Real
speech: which tracker, which features") found that voicing strength and loudness added about 3 points
(high 7), but the app had only ever used the pitch curve.

- **speak.js:** `trackOf` gives each frame `v` and `db`. `v` is how voiced the frame is: for pYIN, the
  probability that the frame has a pitch (its candidates' weight, which it was working out anyway); for
  YIN, the depth of its deepest dip. `db` is the 40 ms window's power. The pitch is unchanged for both
  trackers (checked frame by frame). `moreOf(track, pts)` covers the take's voiced span and every frame in
  it, voiced or not, so a creaky dropout shows. It gives voicing at 8 points, loudness from the take's
  loudest at 8 points, and the share of frames with a pitch: 17 numbers. 24 points of each scored no
  better than 8 (LOTUS + C-COST, five folds: 82.2% against 82.3%). `hearTone` takes `more`. A model
  trained with it carries `more: true`, and a take without it (read live, with no recording) gets the
  training's average. The old model works as before.
- **App:** `spRecord` returns `more` from the take's track; `spVerdict` passes it on.
- **Tools:**
  - speech_tracks.mjs writes `m` on each syllable; speak_check.mjs --dump does the same for the synthetic
    words (its cache now holds [t, f, v, db]; older entries are re-tracked).
  - speak_net_data.mjs puts `m` after the pitch's features, and speak_train_net.py marks the model.
  - speak_net_check, speak_set_check and speak_tracker_compare pass it to `hearTone`.
  - speak_pyin_tune.mjs: SPEAK_MORE=1.
  - speak_set_check.mjs: `--model FILE` and SPEAK_TAG.
  - speech_tracks.mjs: SPEAK_CODEC (below).

**First, on LOTUS + C-COST** (speak_pyin_tune.mjs, the same 42,747 syllables, every speaker held out
once): 81.1% → 82.3%; high +3, mid +2, low +1.

**Then everything, held out by speaker** (speak_train_net.py --check; before → after):

| | before | after |
|---|---|---|
| real speech | 68% | 70% |
| real, 200 ms+ | 74% | 77% |
| synthetic words | 81% | 89% |
| C-COST's single words | 83% | 85% (low 58% → 67%) |
| LOTUS | 79% | 80% |
| Gowajee | 68% | 70% |
| FLEURS | 61% | 63% |

The shape model (before your voice is known) goes 59% → 62% on real speech. speak.js matches Python exactly
(70%, 77%, 89%). Written to data/speak-model.json (98 KB, was 81).

**Compression.** A take isn't the raw microphone: the app tracks what MediaRecorder saved (Opus in
Chrome and Firefox, AAC on an iPhone), and voicing strength might not survive that. With
`SPEAK_CODEC=opus:32k` / `aac:64k`, C-COST was re-tracked through each codec and scored with
speak_set_check over all 46 speakers (old model → new):

| | old model | new model |
|---|---|---|
| wav | 80% | 83% |
| Opus, 32k | 80% | 83% |
| AAC, 64k | 81% | 82% |

The new model's low on AAC is 66%, against 71% on wav. It's still better than the old model everywhere.

**Fake-microphone takes.** The old test recordings (probe dir, fake2) turn out to be odd: pYIN finds
them barely voiced (0.01–0.2, where a voice is near 0.9). On them the new model hears mid as falling and
high as falling, so they say little now. New ones, fake3 (local only, not in the repo), are real words cut
from C-COST speaker S11. That speaker is held out, with a middle of 181 Hz, and each word is the first of
its tone, not picked by how it's heard. They play through the whole app (`FAKE=fake3 tones_speak_probe.py
mic <tone> 181`):
- new model: mid, falling, high and rising right; low heard as mid;
- old model: all five right.

Offline, both models hear that low take as low, but the new one only at 48%: it's borderline, and in
the browser it tipped. Low is still the weak spot, though far better over C-COST as a whole (61% → 71%).
No script errors.

### Low tone: where it goes wrong, and two things that didn't help (2026-12-16)

The user: "improving low does sound like a good idea". `speak_pyin_eval.py --detail` breaks it down on
LOTUS + C-COST (five folds, with loudness and voicing). **Dead low is fine** (93–97%). **Live low is heard
as mid** about one time in five (C-COST 20%, LOTUS 22%). So the problem is low against mid on syllables
ending in a vowel or a sonorant.

Two tries, against 82.3% (low 78%), both within noise:
- **The speaker's floor and ceiling** (their pitch's 10th and 90th percentiles over every syllable, any
  tone, from their middle; `SPEAK_FLOOR=1` in speak_pyin_tune.mjs): 82.3%, low 78%.
- **Less trim at the end** (voiced() cuts the last 10%, which might hold low's sinking, creaky end;
  `SPEAK_TRIM` in speech_tracks.mjs, and voiced() takes `trim`, default unchanged): none 82.4%, 4% 82.4%,
  low 79% both.

The app is unchanged.

## The top of each section on a phone: the switch across, the topic under it, no titles (2026-12-16)

The user: "I have never been full satisfied with the top menus of the pages ... The icons at the top get
messy when there is more than 3 or so. e.g. Tones section ... maybe we let the submenu ... take up the full
width of the screen. On pages like Words/Phrases the topic selector can go underneath." The same day they
also agreed to no titles, the repeated topic heading dropped on phones, and only the switch pinned. Only
the phone layout has changed: desktop is to come another time.

- **index.html:** the topic button and the Alphabet's sets menu moved out of `.section-bar` (the pinned row)
  into `.topic-row`, after it and after the pinned "Adding words to …" bar. On a wider screen `.topic-row`
  is `display: contents`, as `.section-bar` and `.bar-rest` are, so desktop is unchanged: every box was
  measured in the same place at 1280 × 800, before and after.
- **mobile.css:**
  - The page switch has the pinned row to itself, its pages sharing it evenly. At 390 wide: two pages 178 px
    each, three 118, Tones' five 70.
  - `.topic-row` is the row under it, 48 px, like Tones' deck button (`.tone-deck-button`). It scrolls away
    with the page.
  - Tones has no topic row, so it has no title (its "Tones" name button, squeezed to its icon since
    2026-12-15, is gone on phones). Its Cards and Speak deck button is that row, as before.
  - The topic's name as a heading under the buttons (Words, Phrases and Stories' `.wordlist-title`, and
    Classifiers' `#clf-title`) is hidden; a topic's description stays.
- **tools/check_layout.py:** the two phone checks "the topic picker / set picker as tall as the switch,
  tops level" are now "the switch across the top row, the topic or set picker under it, as wide". The list
  under "What lines up" says so. Not run (it's run only when asked).
- **Checked headless** (scratch `topbar_probe.py` and `topbar_act_probe.py` in the shots dir), at 390 × 664
  and 430 × 932:
  - every section's row as above;
  - on Words scrolled 400 px, the switch stays at the top and the topic button scrolls away;
  - a word's dialog starts under the switch (76 px) and closes with Escape;
  - the topic picker and Classifiers' picker open and close;
  - the Alphabet's sets menu opens just under its button, and picking Symbols takes;
  - at the two largest text sizes Tones' labels fit in their 70 px with half to spare;
  - no sideways scroll and no script errors.

### Time and the Dictionary the same (2026-12-16)

The user, of the new top rows: "Time and Dictionary need the same treatment please. On time - explore and
quiz can get icons and become sub menu items. On dictionary - Thai and English become submenu items. home
and settings are OK as-is". Phone only, except Time's icons.

- **Time:** Explore (a compass) and Quiz (the question mark, as Classifiers' Quiz) are each an icon over
  their name, as the other sections' pages are, across the pinned row (it was 280 px wide, centred). On a
  wider screen they have the same icons beside their names, so the switch is 44 px tall like the others'
  (34 without icons), in the same place.
- **Dictionary:** Thai | English moved into `.dict-pin`, the pinned row, across the screen. The search is
  the row under it, 52 px as before, and scrolls away like the topic row. `.dict-top` is `display:
  contents` on a phone; on a wider screen `.dict-pin` is, so desktop is unchanged (measured the same at
  1280 × 800). The word dialog's top is measured from `.dict-pin` (showWordModal).
- **tools/check_layout.py:** the Dictionary's checks are updated for the new rows, and Settings' search
  is checked against the Dictionary's for height and left edge, not its top (Settings is as it was).
  Not run.
- **Checked headless** at 390 × 664 and 430 × 932 (scratch `dict_top_probe.py`): a search finds "water"
  (59 rows); with a letter's words scrolled 500 px, Thai | English stays pinned (hairline on) and the
  search scrolls away; a word's dialog starts under it (76 px); English switches; Time's Quiz still fits
  with nothing to scroll. No script errors.

**The search pinned too (the same day, the user: "keep the dictionary search pinned too").** `.dict-top` is
the pinned box again on a phone, with two rows: Thai | English (`.dict-pin`, now just a row) and the search
under it, 12 apart. That's 140 px, with the hairline under both once scrolled. The page's scroll padding is
152 px on the Dictionary, so a row scrolled to stays clear of them. The word dialog starts under the search
(140 px). check_layout.py checks that both rows stay put. Checked at 390 × 664 and 430 × 932: scrolled
500 px, both stay; search, English, the dialog and no script errors as before. Desktop is unchanged
(measured).

## Time → Learn (2026-12-16)

The user: "Tones has a Learn section - perhaps this would be useful for Time as well. We might have
something in topics we could move over", then "build Learn with those six sections. duplicate data for
now - we can cleanup topics later. I like the months and dates idea."

- **A third page, first:** Learn | Explore | Quiz in Time's switch (Learn has Tones' Learn icon), and
  where Time opens till another is picked (`timePage()`; a saved `explore` or `quiz` is kept).
  `#time-learn`, built by `renderTimeLearn()`.
- **Shared with Tones:** the lesson's pieces left `renderTonesPage` for module level: `lessonEl`,
  `lessonChip`, `lessonChips`, `lessonText`, `lessonSub`, `lessonPractise`, `lessonRow`, and
  `buildLesson(box, sections, prefKey, first)`, which does the one-open-at-a-time headings. The open
  section is kept in `prefs.toneLearnOpen` and `prefs.timeLearnOpen`. `fitLessonWords(page)` takes the
  page (Tones' by default). The headings' ids are now `<box id>-<section>` (`alpha-tones-tones`,
  `time-learn-hours`). Nothing referred to the old `lesson-<id>`.
- **Six sections:** the hours of the day (first, two lines on what the blocks are: the day cut into
  blocks, each with its word that goes with the hour, the same number a different time in each; the
  user's call, same day: "should explain briefly what the hour blocks are"; then the blocks and their
  hours as one line. A row per block, in the clock ring's colours and each playing an hour, went the
  same day: the user, "I don't think the boxes examples in section 1 are useful. We have explore for
  that"); minutes, half past and the 24-hour clock (no examples of minutes and half past, which
  Explore says: "Some of them in section 2 too"); parts of the day; how long and how long ago; days of the week (planet and
  colour, from days-of-week's about); months and the date (the months by ending, -คม 31, -ยน 30,
  February, with each one's abbreviation; the date's order; the Buddhist year, this year + 543).
- **Duplicated, as asked:** every example is a Time & Date topic's card, looked up by its Thai
  (`card(deck, th)`; one that's gone is just left out), so it plays its recording and needs no new
  audio. The text around them is the page's own, from the topics' descriptions and notes. When the
  topics are cleaned up, the lookups here move with them.
- **Practise:** Explore and Quiz (`goTimePage`), and each topic's cards (`openTopicCards`: Words or
  Phrases → Cards on the topic, as Home's Carry on).
- No new Thai: every Thai line is a card's or a part of one.
- Checked headless at 390x664 (time_learn_probe.py in learnthai-shots-out): each section opens with
  its words, none cut; Practise → Explore, back to Learn with the section kept; Practise → the topic's
  cards (flashcards, phrases, Telling the Time: Day); Tones' Learn still builds; no errors.

## Time | Date: dates and days, with their own Learn, Explore and Quiz (2026-12-16)

The user, asked whether dates and days should have Explore and Quiz pages of their own: "plese gop ahead,
but I think Time | Date should be top level choices and Expore | Quiz the sub level". Their picks: Learn
split between the two, and Time | Date first in the row under the switch, as a topic is. Then, having
tried it: "I think Time | Date should be the top menu and Learn | Explore | Quiz submenu".

- **The top:** Time | Date (`prefs.timeKind`) is the pinned top row, and Learn | Explore | Quiz
  (`prefs.timePage`, one for both) is under it. Both are pinned on a phone, as the Dictionary's two rows
  are, so the page can be changed from far down Learn. Both use the icon-over-name switch. On a
  desktop they sit side by side. `renderTimeSection` shows one of five pages: Learn (both kinds, one box),
  Time's Explore or Quiz, Date's Explore or Quiz.
- **Learn split:** Date's Learn is Days of the week and Months and the date; Time's is the other four
  (`renderTimeLearn(kind)`; open sections `timeLearnOpen` and `dateLearnOpen`). Date's sections have
  Practise → Explore and Quiz too.
- **date.js** (new; in sw.js's SHELL, v32): the weekdays (Sunday first, with a Thai calendar's column
  heads อา. จ. …), the months (with their short forms), the relative days (เมื่อวานซืน to มะรืนนี้),
  `datePhrase(y, m, d)`: วันพุธที่สิบหกธันวาคม, the Saying the Date topic's order. พฤหัสบดี is in
  full, as a date is written.
- **Audio:** a date is said from its parts' clips, one after another (registered in `phraseParts`,
  as counted phrases are), never recorded whole (the user's rule of 2026-12-02). The weekdays, months,
  ที่ and relative days were all cards already. Twelve day numbers no time used (สิบสาม, ยี่สิบสอง…)
  were recorded: `tools/time_phrases.mjs --write` now adds `allDateTexts()`. `speakAndWait` no longer
  fetches the classifiers for a phrase whose parts are already known.
- **Explore:** a month's calendar in a card: the heading is the month and the year as Thai writes it
  (ธันวาคม พ.ศ. 2569, December 2026 under it), with Today (hidden on today), ‹ and ›. Day cells, today
  ringed, the date picked in the accent. A tap on a day says its date. ‹ › or a swipe across the grid
  go a month, keeping the day (or the month's last). ← → go a day. Under it the date's Thai with ▶, its
  transliteration and English (a tap opens the word dialog, as the time's does), and the day from today
  if it has a word (พรุ่งนี้, tomorrow).
- **Quiz:** Thai → English, English → Thai, Listen → English (`prefs.dateQuizDir`), Time's card and
  answers. A fifth each of weekdays and months, a fifth days from today, the rest whole dates:
  - Weekday decoys: the days either side and one other.
  - Month decoys: look-alikes (มีนาคม and มิถุนายน, พฤษภาคม and พฤศจิกายน), the neighbours, then the same
    ending.
  - A whole date, this year or next: each wrong answer is wrong in one part (the weekday, the day, 6 for
    16, or the month).
  - Days from today: "Today is Wednesday." and มะรืนนี้: which day? English → Thai asks for "Friday", the
    answers the four words.
  - A miss comes back three questions later. Answers count as Time's in Progress (`qt`): no new store part.
- **Fitting 664 tall:** the second pinned row cost Time's Quiz its fit (it was exact). Under 700 tall
  (mobile.css), its clock, ▶ row and answers are smaller, as are the calendar's days (32) and gaps.
  Every Time and Date page now fits 390x664 at text size 1, a six-week month included (January 2027). At
  text size 2, a six-week month on Date's Explore scrolls 13 px.
- `tools/date_quiz_check.mjs` (new): 12,000 questions, each with four different answers and the right
  one first. It found two bugs: February had only two decoys (no other -พันธ์), and the weekend's
  neighbours were counted twice round the week's end. Both are fixed.
- Probes (learnthai-shots-out): date_probe.py (every page, taps, Today, the dialog and Escape, every quiz
  direction), date_fit_probe.py (each page's overflow at a size and text size). No errors.

## Phrases said from parts: one joined clip, without the gaps (2026-12-16)

The user, of Date's Quiz: "there are long gaps between words - is this intentional? sounds very weird
to me". It wasn't. A phrase said from its parts' clips (a date, and every counted phrase: รถสามคัน,
`phraseParts`) played each clip whole, one after another. edge-tts pads every clip with about 0.2 s
of silence before the word and 1.2–1.5 s after, and each new clip took time to load and start. A date
had some 5 s of silence in it.

- Now `joinedPhraseUrl(text, parts)` makes the phrase one clip. Each part's clip is decoded at 22.05 kHz
  (`partVoice`) and cut to its voice: from 4% of its peak, less 0.02 s, to where it falls under 1%, plus
  0.04 s (as `waveformOf` finds them). The voices are joined with 0.06 s of silence between (about 0.13 s
  between words with their edges) and written as a mono 16-bit WAV (`wavBlob`). That plays through the
  same player as any clip, so the Thai speed keeps its pitch, and the speakers light as they do for a
  clip. The parts' voices are kept (a few hundred KB for a page of dates), and the last 40 joined
  clips as blob URLs.
- If a part's clip can't be had, the parts play one by one as before, but each only from just before
  its voice to its `tail` (`playSample`'s new `span`). The speaker stays lit across all the parts (it
  went dark when the first part's voice ended, for counted phrases too).
- Measured headless (date_audio_probe.py): วันพุธที่สิบหกธันวาคม is now one play, 2.25 s, its four
  words in order with short pauses (before: four plays over 4.3 s, plus each clip's tail). A counted
  phrase (ธนบัตรสองใบ, Classifiers' Quiz) is one joined play too.

## Tones → Listen: Same? dealt evenly; nothing said again after an answer (2026-12-16)

- The user: "I got 5 different in a row - need to have about an equal chance of different vs same". It
  was already a fair coin each question (`Math.random() < 0.5`), but a run of five comes about one time
  in sixteen. Now it's dealt: two of each in every four, shuffled (`quiz.sameBag`, in `pickTonePair`), so
  over any four it's even and a run is four at the most. A missed question coming back doesn't draw from
  the deal. Headless, 24 questions: 12 and 12, the longest run 2.
- The user: "make it not play the sound again if you get it right or wrong. user can play it themselves
  if they want to hear it". `answerTone` said Listen's question again once answered ("now it can be
  read"). It doesn't now. ▶, P, and a tap on a word or on an answer's tone (after answering) still play.
  Read still says its word on an answer, as that's the first time it's heard. Headless
  (tone_same_probe.py): no sound after any answer on Same? or Which tone.

## Tones → Read and Listen: on to the next word after a right answer; Settings → Tones (2026-12-16)

The user: "getting an answer right on Read and Listen - I think perhaps it should auto-progress to the
next word after a pause, like cards do. Perhaps make this a setting option on settings (new Tones section
which we can poke newer section settings into eventually). auto-progress after a pause is the default",
then "Read doesn't need to say the answer".

- After a right answer, `answerTone` moves to the next word after Cards' Pause after a right answer
  (`learnPauseMs`, as Time's and Classifiers' quizzes use it; no second timing setting). A wrong answer
  waits for ›, so it can be studied and its words compared. A press in the card or on an answer during
  the pause (▶, a word, an answer's tone) holds it (`holdToneNext`).
- `settings.toneAutoNext` (default true), in a new Settings section, Tones ("Read and Listen" → Move on
  after a right answer). Settings are backed up whole, and a missing key takes its default, so there's
  no backup change.
- Read no longer says its word on an answer (Listen hasn't since earlier the same day). Nothing plays on
  an answer now: ▶, P or a tap does.
- Headless (tone_autonext_probe.py): on, a right answer moves on after the pause and a wrong one waits,
  on Read and on Listen; ▶ pressed in the pause holds it; off, both wait; no sound on any answer.

## Grammar: a section of its own, its first two chapters (2026-12-16)

The user: "I think next we should add a grammar section. It should cover all aspects of Thai grammar. It should
have learning info copied from topics, maybe with cleanup/reorg. It should also have learning / memory aids /
quizes." A mock-up first, then the user's calls on it: the joined voice is fine but "didn't have enough space
between words"; "Let's try not to record full sentences please"; "Let's see how cards feels once built"; "keep
the old topics for now, we can clean up later"; the chapters are ours to choose.

- **Where:** More → Grammar (`data-view="grammar"`), Learn | Explore | Cards | Quiz (`prefs.grammarPage`), the
  chapter on the topic button (`prefs.grammarChapter`, `toggleGrammarMenu`), hidden on Explore, which is one
  sentence for the whole section. Built as Tones is; Cards is the Flashcards page with `section: 'grammar'`.
- **Content:** `grammar.js` (no page code). A chapter has frames (a pattern: "ยังไม่ได้ + verb"), sections,
  `lines` and `means`. Examples are found by their Thai among the cards and story lines, so their recording and
  English are kept in one place (`CARD` picks between two cards with the same Thai). Some Thai in it is nobody's
  card (`SAY`, Explore's sentences): said from its words' clips. `tools/grammar_check.mjs` checks all of it:
  run it after changing grammar.js, or a card or story line it uses.
- **Nothing recorded for it.** Explore's 216 sentences, the Meaning questions and the Thai in the text play from
  words' clips, joined with 0.16 s between (`WORD_GAP`, `phraseGaps`; about 0.23 s of quiet measured, the
  mock-up's and a date's being 0.06 and about 0.13). Dates and counted phrases keep theirs.
- **Learn:** numbered sections (`buildLesson`), opening on a table of the chapter's patterns, a row opening its
  section. An example's ▶ says it; its words open the card's dialog, or the story the line is from. "Try it in
  Explore" opens the sentence the section is about. Two kinds of tip: Remember, and An English habit to drop.
- **Explore:** who, verb, thing; Say it | Say no | Ask; nine ways (in general, right now … want to). The verb
  never changes, which is the point. A change says the sentence, as Time's Explore does. Ask never asks with ฉัน.
- **Cards** (their backs redone the same day: the next section): a card a pattern: the English on the front, the
  pattern on the back. Browse | Recognition | Recall, one way. Recognition's wrong answers are the patterns it's mistaken
  for (`mix`). Keys are `abc:gr-no:yet` (the frame's id, not its wording), so backups carry them as they do the
  Alphabet's; changing an id needs a migration. Recall learnt to show a card's `front` (Tones' decks have no
  Recall, so it never had to).
- **Quiz:** Which word | Put in order | Meaning (`prefs.grammarQuizKind`). Every answer says why. A miss comes
  back three questions on. A right answer moves on after Cards' pause and a press in the card holds it; a
  wrong one waits for ›. Put in order takes other right orders (`alts`: a time word first or last), says its
  line once it's right, and waits. Answers count in the day's log as `gq`/`gqok` (the streak, the week's totals, and a
  Grammar row under Progress → Practice): a day's counters merge by themselves, so no backup change.
- **Colour:** only the accent marks grammar words. Green and red are right and wrong, and the tones have the rest.
- **Chapters planned (15), these two built first** (the rest the same day, under "the other thirteen chapters"): Sentence building; Saying no ✓; Asking questions (and question
  words as any and no one: อะไรก็ได้, ไม่มีใคร); Past, present and future ✓; Can, must, want; Describing things (and amounts:
  ทุก, แต่ละ, บาง, ทั้ง); Comparing; I, you and they; Whose and which one (ของ, นี้, ที่); Where and when; Verbs in a row (ไป, มา,
  ให้, ไว้); Joining sentences; Passive and causing (ถูก, โดน, ทำให้); Polite and softening words; Saying it well (ๆ, short
  forms). The menu lists only what's built.
- **Not yet:** (Home's panel and Try next came the same day: "Home: Grammar's panel") a way in from a word's dialog, the old Grammar topics' clean-up.
- Fixed while collecting examples: "I don't shave for three days" (rs-forgot-toothpaste) is "I haven't shaved";
  อาจ's note had อาจจะฝนตก, now ตอนบ่ายอาจจะมีฝนตก, which a story already has recorded.
- Probes (learnthai-shots-out): grammar_probe.py (every page and every question at a size, theme and text size),
  grammar_dialogs_probe.py (each way out, leaving and coming back, the quizzes' moving on), grammar_gap_probe.py.
  At 390x664, 390x844 and 1280x800 nothing moves between a question and its answer and Explore and Quiz fit
  (one Put in order line scrolls 2 px at 664 after a wrong Check). At the largest text a long question scrolls.

## Learn on a phone: an opened section's heading stops under the pinned rows (2026-12-16)

In Tones' and Time's Learn, opening a section left its heading about 90 px too low, the headings before it still
showing: `.lesson-head`'s scroll-margin was added to `html`'s scroll-padding, which already allows for the pinned
switch. On a phone the margin is now 0, and 64 in Time, for its second pinned row. All three Learn pages stop
12 px under the bar (tone_learn_head_probe.py, 390x664).

## Grammar → Cards: the back is the pattern, the example apart and labelled (2026-12-16)

The user: "not a fan of the cards as-is... it is too strong a mix of pattern/rule and example. e.g. don't...,
isn't... - flip it and the audio says mai kho jai and has most of the card dedicated to this thai,
transliteration and english. The audio should play the actual thing - 'mai' - and the example should be clearly
labelled as such".

- The back is the pattern, large, drawn as in Learn (`grammarCardBack`), with its word's transliteration (frames'
  new `tl`). The voice says that word: ไม่, or for two with a slot between them, both with 0.45 s between
  (กำลัง … อยู่, `SLOT_GAP`). A tap on the pattern opens the word's dialog, or says it if it has no card.
- Under it a smaller box headed Example: its Thai, transliteration and English. A tap says it and doesn't turn
  the card. The spell button is gone from these cards.
- On a phone the box is at the card's foot beside ⟳, where the spell button was. Between the corners' bands, as
  other backs are, everything shrank to 10 px at 390x664.
- Keys are as they were, so no progress moves. Probe: grammar_cards_probe.py (all 20 backs fit at 390x664, 390x844
  and 1280x800; taps on ⟳, the example and the pattern).

## Grammar: the other thirteen chapters (2026-12-16)

The user: "go ahead and do all the other grammar topics. Just do them all one by one and I can review at the end."
All in grammar.js, in the shape of the first two, and no page code. Nothing is recorded for them either.

- Story lines can now be a pattern's example on its card, as the card's back says it rather than opening a dialog.
- A chapter keeps its own joined Thai (`say`: 'ไกล|เหรอ'), gathered into `SAY`.
- `tools/grammar_check.mjs` also holds each transliteration in grammar.js to the cards' own, and each word of `say`
  to a recording. `tools/grammar_find.py` finds recorded examples for a word (`--lines`: ones fit for the quiz).
- **Building a sentence** (`order`): who, verb, thing; leaving out what's clear; what it's about going first;
  no "is" before a describing word; เป็น, คือ, มี, อยู่, ชอบ. First in the menu, so it's the one a new browser opens
  on.
- **Asking questions** (`ask`): ไหม, ใช่ไหม, หรือเปล่า, หรือยัง, เหรอ; the question words, staying where the answer
  goes; answering with the verb; อะไร and ใคร as anything, nothing and no one.
- **Can, must and want** (`can`): the three cans after the verb (ได้, เป็น, ไหว), ได้ before it (got to), ต้อง,
  ควร, อาจจะ, น่าจะ, อยาก and อยากได้, ลอง … ดู. Mix-up: ได้ไป, ไปได้.
- **Describing things** (`describe`): the word after the thing; มาก, จัง, เกินไป; colours; how it's done (อย่าง);
  ทุก, แต่ละ, บาง, หลาย, ทั้ง. Mix-up: ทุกวัน, ทั้งวัน.
- **Comparing** (`compare`): กว่า, ที่สุด, เท่ากัน, เหมือนกัน, ต่างกัน, เหมือน, ดีกว่า after a verb, ขึ้น and ลง, ยิ่ง … ยิ่ง.
  Mix-up: แพงกว่า, แพงขึ้น.
- **I, you and they** (`who`): ผม, ฉัน, หนู, เรา, คุณ; family words (พี่, น้อง) as I and you; เขา, มัน, พวก; เอง,
  คนเดียว, กัน, ด้วยกัน. Mix-up: เอง, คนเดียว.
- **Whose and which one** (`which`): ของ, counting, นี้, นั้น, ไหน, นี่, the ที่ of "the one that", หนึ่ง, เดียว, อีก, and
  ที่ before a number. Mix-up: นี่, นี้.
- **Where and when** (`where`): ที่, ใน, บน, ใต้, หน้า, หลัง, ข้าง and ข้างบน; จาก, ถึง, ตอน, ตั้งแต่, กับ. Mix-up: ตั้งแต่,
  จาก.
- **Verbs in a row** (`chain`): ไป and มา before a verb (go and do) and after it (which way); พา, เอา; up,
  down; ไว้, เสร็จ; trying and not managing (หาไม่เจอ); ดู; … ไป … ไป. Mix-up: เอาไป, เอามา.
- **Joining sentences** (`join`): เพราะ, เลย, แต่, และ, แล้วก็, หรือ, ถ้า … ก็, พอ … ก็, ถึงจะ … ก็, ก่อน, หลังจาก,
  จนกว่าจะ, จน, ว่า, ทั้ง … ทั้ง, เพื่อ. Mix-up: ถ้า, พอ.
- **Make, let and get done** (`give`): ให้ in all its jobs (give, for, have or let, บอกให้, อยากให้, so that),
  ทำให้, โดน, ถูก, ได้รับ. Mix-up: บอกว่า, บอกให้.
- **Polite and softening words** (`polite`): ครับ, ค่ะ, คะ, นะ, สิ, หรอก, ล่ะ, เถอะ; asking with ช่วย, ขอ and หน่อย;
  ด้วย, กรุณา, เชิญ. Mix-up: ช่วยดู, ขอดู.
- **Making words** (`words`): ความ, การ, น่า, ขี้, นัก, ช่าง, ๆ, and the spoken spellings มั้ย, รึยัง, ยังไง, เค้า.
  Mix-up: ความรัก, น่ารัก.
- Headless (learnthai-shots-out/grammar_all_probe.py: every section, card back and question of all 15, at 390x664,
  390x844 and 1280x800): all fit, but for the 2 px Put in order line noted above; the menu's last chapter can be
  reached and tapped. At 390x664 with the largest text the card backs fit, and the Quiz scrolls in every chapter (a few
  px, up to about 80).

## Settings → Menu: Beginner, Experienced or Custom (2026-12-16)

The user: "a feature for users to customise the menu layout. It should handle phone and desktop simultaneously, but
geared to phone ... choose a beginner, experienced or custom menu layout. Custom should let them change the section
menu buttons to whatever order they like... although More... should always be there."

- **One order of the twelve sections:** the first four on the bar, the rest in More's list in that order. More is
  always the bar's last, Settings the list's. A wider screen has Home in the corner and Settings as ⚙, so it passes
  over Home and its bar takes the next section.
- **Experienced** is the menu as it was (Words, Phrases, Stories, Vocab) and the default, so nobody's changed.
  **A new install starts on Beginner** (`noteFirstRun`; the user's call, rather than a fifth setup step), and so does
  Start over, which empties the app as a new install.
  **Beginner** is Alphabet, Words, Phrases, Dictionary (the user's call; Tones for Dictionary at first); More: Home,
  Tones, Stories, Vocab, Grammar, Classifiers, Time, Typing.
- **Where:** a row at the top of Settings under Theme, saying which is on, that opens a page of its own with ‹, as
  the sections do (the user: "at the same main level as Mute, Text size, Theme and have it pop up in a dialog"). A
  search finds the row.
- **Custom** starts from the menu in use and keeps its order while another is chosen. Its list has ▲ ▼ and a handle
  to drag by on each row (`dragMenuRow`: pointer events, the page scrolling near its edges), with a strip where More
  starts. Changes save and show at once; a phone's bar is in view under Settings.
- **How:** index.html's `MENU`, a script under More's list, so the bar is right when first drawn. It makes every
  section a tab and a row and leaves one of each out of a layout (`.no-phone`, `.no-desk`). app.js calls it again on a
  change (`applyMenu`). A new section goes in both its orders.
- **Saved** as `settings.menu` and `settings.menuOrder`. A section this version doesn't know is passed over and kept;
  one the saved order lacks goes last. No backup change: they're in `settings`, so each device has its own.
- The bar's tabs are even unless a name needs more (Classifiers at the largest text).
- Headless (learnthai-shots-out/menu_probe.py): 390x664 at Medium and Largest, 1280x800, and 601 to 1000 wide with the
  four longest names: nothing cut, ⚙ on screen. Arrows, drags by touch and mouse (up past the top too), a reload, the
  lit tab, and narrowing with Settings open.

## Settings → Sections: Tones with Stories, Vocabulary and Writing (2026-12-16)

The user's calls: Tones' setting moved in with Stories, Vocabulary & Writing, and the group is **Sections**, as four
names were too long. A heading for each section of the app (Stories, Vocabulary, Writing, Tones): a new section's
settings go there. Its icon is a stack, not Stories' book. Saved settings are untouched. Headless
(settings_sections_probe.py, 390x664 and 1280x800): the page, the switch saving, and searches for tones, stories and
writing.

## Home: Grammar's panel, Date apart from Time, and their suggestions (2026-12-16)

The user: "do the new and updated sections have progress displayed on the progress/home page and have links in from
there?" Tones, Typing and Classifiers did; Grammar had only its Quiz under Practice, and Date was mixed into Time.

- **Grammar's panel** (`progressGrammar`, folding on a phone as Classifiers' does): a tile a chapter, tinted by its
  cards' average strength rounded down (off grey from the first answer, green only when all are solid), opening it.
  Its Quiz's rate is there now, so its row under Practice went, as Classifiers' and Typing's aren't there.
- **The day's log** has `gc`, Grammar's Quiz by chapter (`no`, `nook`), and `qd`/`qdok`, Date's Quiz. Date's answers
  before this are in Time's `qt` and can't be told apart. Counters merge by themselves (`addCounters`): no backup change.
- **Practice:** Date has its own row; Time's and Date's each open their own Quiz (Time's opened whichever was last on).
- **Try next:** Grammar from 30 known words or once begun: a chapter part-way (its cards), else the next one's lesson,
  then its cards once the lesson's been opened from here (`tryDone['grammar-<id>']`); and the chapter its Quiz catches
  you on (10 answers, under 75%). Date: its lesson, then its Quiz. Time's first is its lesson (Explore, from before
  there was one).
- Headless (home_sections_probe.py): each suggestion, tile and row opens its page, at 390x664 (Medium, Largest),
  390x844 E-ink and 1280x800.

## Numbers: a section of its own (2026-12-16), `numbers.js`

The user: "Does anything else exist in topics that should be it's own section", then "OK add Numbers as a section".
The topics have about fifty fixed numbers; the skill is catching and saying any of them. In More after Dictionary, or
Classifiers on the Beginner menu; a saved custom menu gets it last.

- **`numbers.js`:** any number as groups that each mean something (สองแสน ห้าหมื่น), prices (and the short way a round
  one's said: พันห้า, สองหมื่นห้า; not with a one last, as พันหนึ่ง could be 1,001), phone numbers, Thai digits, English
  words, and the Quiz's questions and wrong answers. `node tools/numbers_check.mjs` after changing it: every number to
  120,000 and 100,000 bigger ones read back, the topics' cards said the same, a clip for every word.
- **Said from the words' clips** (`phraseParts`), nothing recorded, the words 0.02 s apart (`NUMBER_GAP`). A part of `' '`
  is a 0.25 s breath, between a phone number's groups.
- **Learn:** six parts, as Time's lesson. Its examples are made by numbers.js, so they're right by construction.
- **Explore:** typed on the keypad (or keys): a column a place, millions to units, with the digit's word over the
  place's, so หมื่น and แสน have columns of their own; ยี่ and เอ็ด, which aren't their digit's word, in the accent. A
  column says its part. Said once typing stops (0.7 s). Every line has a set height, so the keypad never moves.
- **Quiz:** Listen, Thai or Thai digits, typed on the keypad, not picked from four, as four to choose from give a
  heard number away; 123 → Thai is four to pick from (a place out, two digits swapped, a digit out). Five sets: 1–99,
  100s, 1,000s, Prices, Phone. Right goes on by itself after Cards' pause, or half a second after the voice; wrong waits
  for › and comes back three on.
- **Home:** its own count (`qn`/`qnok`), a row under Practice, and in Try next from eight of one to ten known: the
  lesson, then catching prices by ear.
- **Found on the way:** E-ink's and Reduce Motion's `transition-duration: .01ms` started a transition on every change, so
  text being fitted measured its old size and shrank to the least (Time's and Date's Quiz too). Now 0s. Time's
  Learn | Explore | Quiz overflowed its 280 on a wide screen: 340.
- Headless (numbers_probe.py): every page, way and set, before and after answering, at 390x664 (Medium, Largest),
  390x763, 390x844 E-ink and 1280x800: nothing cut, nothing scrolls on Explore or Quiz, and the keypad stays put.

## The page switch in the main menu's style (2026-12-16)

The user, once the switch had the width of the screen: "let's make the text and icons a bit larger - a bit like the main
(bottom) menu. I also dont' know if the current style is best", then, from five mock-ups, "torn between underline and D,
like bottom menu. Let's try A, underline first", then on seeing it: "it is too distracting. plese just make it the same
style as the main menu".

- **On a phone:** no box; the page you're on told by its colour alone, as a tab is (E-ink: inverted); icons 24, as the
  tabs', names 14 (they were 20 and 12.5), to 16 with Text size; a hairline across the screen under it. A boxed switch is
  now always a choice within the page. Not the underline again.
- **Shorter:** 62, not 76 (`--pinned-h`), so every page has 14 more under it, Time 20. What's placed under the pinned row
  (the letters' line, Adding words' Done, where a lesson's heading stops) is worked out from `--pinned-h`.
- **`.page-switch`** is on every section's switch, so a new section's needs only that for this look on a phone.
- **Wider screens unchanged:** the switch there already has the top menu's look, a box with the icon beside the name.
- Found on the way: Numbers' lesson headings, when opened, stopped 64 too low (Time's second row counted there too).
- Headless (submenu_probe.py): every page of all eleven sections at 390x664 (Medium, Largest), 390x844 E-ink and
  1280x800: names fit, nothing sideways, the row in one place. `check_layout.py`'s three checks of this row are updated
  but not run.

## Grammar → Learn: each section complete where it is (2026-12-16)

The user: "I dont' like all the jumping around... e.g. Building a sentence/Which "is"? - if I click on the hluglighted
words I jump down to another section... this is bad UI. each section should be self contained, with links at the end
maybe into learing aids".

- **The first section's table:** a row opens its pattern's example under it, in place, and says it; the first is open
  from the start. The rest stay as they are, so nothing above the tap moves. The rows were links to their sections.
  Every example shown at once was tried: up to 2,800 px before section 2 (Joining sentences); now 1,116.
- **An example only says itself.** Its words used to open the card's dialog, or the story it's from.
- **Every section ends with "Practise this chapter":** Cards and Quiz, and Explore where the section has a sentence
  there. Coming back to Learn lands where you left it (`grammarLearnAt`), not at its top.
- Headless (gl_new.py): everything tappable in all 144 sections of the 15 chapters tapped, at 390x664 (Largest), 390x844
  (dark, E-ink) and 1280x800: nothing moves, no dialog opens, each link and the way back land right.

## Time's Learn | Explore | Quiz: a boxed row, not a second menu (2026-12-16)

The user, with a screenshot of Date: "The second level submenu is styleed like the top submenu. Elsewhere in the app it
has a different styling .. see Tones/Read. Can you make it look loike the Tones/Read second level sumenu".

- On a phone it's now as every row under a page switch: boxed, names only, 15 px (`.sub-switch`), at the same place and
  size as Tones' Read's. Time | Date keeps the menu's style. Both stay pinned, 138 px together (120 before).
- So one unboxed row to a section, at its top; anything under it is boxed. Numbers' Learn | Explore | Quiz is its top
  row, so it's unchanged. Wider screens are unchanged.
- Headless (tsub.py): Time and Date, each page, at 390x664 (Medium, Largest), 390x844 E-ink and 1280x800: Explore and
  Quiz still fit, before and after an answer.
