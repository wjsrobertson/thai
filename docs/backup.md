# Backup files that last: design

**Built 2026-12-03: steps 1–4**, see "Card keys that last" and "Backups that last" in
docs/implementation-notes.md.
- Built: the card history, `backup.js`, the golden files and `tools/backup_check.mjs`, the store's
  list and day changes, and Load's preview with Merge / Replace, the safety copy and Undo.
- Built from the extras: "Last exported", and file names by device.
- Not built yet:
  - drag and drop;
  - the `sha256` (a cut-off file already fails as JSON);
  - story ids in the history.
- **Dropped (the user, 2026-12-03):**
  - the backup reminder ("this is still experimental");
  - a typed passphrase as the way to protect things ("I don't want to encumber the user").

  In its place: a key made by the app and carried between devices by QR code, shown on one and
  scanned with the other's camera. Without a camera, or with camera access refused, the same key is
  shown as words to type ("fallback to passphrase would be OK"). See "The sync key" below.
- Where the build differs from the plan below:
  - a schema 1 file's days merge into the loading device's own;
  - sorted choices merge as a union, with no times;
  - a list's order is the device's, so only its members are order-free.

The rest is the design as written.

Written 2026-12-03, for the user's request: "let's start with just the file based backup. It would
need to be future proof, if we add / remove words / sections etc. so forward and backwards compatible
for any changes we make." Sync between devices comes later (Nostr, QR codes, devices near each other; discussed the same day,
summed up at the end), so this is built as the first half of sync rather than a one-off export. Nothing here is built yet.

## Where things stand

- Settings → App → Backup has had **Export** and **Load** since 2026-10-07 (implementation notes,
  "Backup"). Export writes `{ format: 'learnthai-backup', version: 1, exported, data }`, where `data`
  is the whole localStorage store, raw. Load checks the format and replaces the store.
- The store (`learnthai:v1`) has about 20 parts:
  - `items`: progress per card and direction, keyed `thai::english##th-en`;
  - `known` and `knownAt`: Vocabulary's answers, keyed by Thai;
  - `lists`, `storyLists` and `clfLists`: your lists of card keys, story ids and classifiers (and since 2026-12-16 `alphaLists`, of letters);
  - `folders` and `foldersGone`: the folders those lists are in (2027-01-01; a list says which by its `folder`, and when it was put there by `foldered`);
  - `daily`: the day logs, keyed `2026-12-3`;
  - `storiesRead` and `storyPractice`;
  - `wordChoices`, `phraseChoices` and `storyChoices`;
  - `trySets` and `tryDone`;
  - `settings`, `prefs` and `settingsMigrations`;
  - a few others.

### What breaks today

1. **Card keys change.** A card's key is its Thai plus its English, and the English is edited often.
   Since 13 October, the last time renames were mapped (`CARD_RENAMES`, a one-off), 35 card keys have
   changed:
   - 25 have the same Thai and only one card now;
   - 9 share their Thai with several cards;
   - 1 Thai is gone altogether.

   Progress saved under an old key is still in the store but is never shown again. A backup carries
   that loss forward.
2. **Load replaces everything.** Loading a backup from your phone onto the Boox wipes what the Boox
   had. Fine for moving to a new device, wrong for two devices in use.
3. **No version handling.** A newer app's file in an older app: the store is swapped in raw, so the
   old app sees fields it doesn't know and may misread them. An old file in a newer app: it works only
   as long as no part of the store has changed shape, which nothing checks.

## The requirement (also in CLAUDE.md)

- **Backward:** a backup written by any version of the app loads into every later version, with
  nothing lost that the later version still has a place for.
- **Forward:** a backup from a newer version loads into an older one. What the older one doesn't
  understand is kept as it is, not dropped, and goes out again in its own exports.
- **Content changes don't lose progress:** a card renamed, merged, split, moved to another topic,
  removed and re-added; a topic or story renamed or removed; a whole section added or removed.
- **Loading twice is harmless,** and so is loading in either order (A then B, or B then A).

## The design

Four parts:

1. a file format made of independent, versioned sections;
2. a card identity that survives edits;
3. merging, not replacing;
4. tests that hold the line.

### 1. The file

```json
{
  "format": "learnthai-backup",
  "schema": 2,
  "readable_by": 2,
  "app": "1.0.497",
  "exported": "2026-12-03T10:22:05Z",
  "device": { "id": "d-7f3c9a21", "name": "iPhone" },
  "about": "A Learn Thai backup: Settings → App → Backup → Load. Sections are independent; keep any you don't understand.",
  "sections": {
    "cards":    { "v": 1, "…": "the identity of every card referred to below" },
    "progress": { "v": 1, "…": "FSRS items" },
    "known":    { "v": 1, "…": "Vocabulary's answers" },
    "knownSince": { "v": 1, "…": "when each word still known was first known (since 2026-12-14)" },
    "knownCards": { "v": 1, "…": "Vocabulary's answers by meaning, per card (since 2026-12-21)" },
    "lists":    { "v": 1, "…": "word, phrase, story and classifier lists" },
    "days":     { "v": 1, "…": "the day logs, per device" },
    "stories":  { "v": 1, "…": "read, practised, sorted" },
    "settings": { "v": 1, "…": "settings and which settings migrations have run" },
    "typing":   { "v": 1, "…": "Typing's keys, stages and rounds (since 2026-12-09)" }
  },
  "sha256": "of `sections`, to catch a truncated or edited file"
}
```

- **Sections are independent.** Each one has its own `v`, and a reader handles each on its own. An
  unknown section is kept whole. A known section with a newer `v` than the reader knows is also kept
  whole: it's not merged, just stored, and exported again unchanged.
- **Unknown fields are kept too.** Each record is copied with every field it has, not rebuilt from
  the ones the reader knows. An item's FSRS fields today are s, d, due, last, reps, lapses, mc, mcOk,
  rc, u, h and solidAt. One added next year passes through an old app untouched.
- **`schema` versus `readable_by`.** `schema` is the version that wrote the file. `readable_by` is the
  oldest version that can still merge it safely. Most changes add sections or fields, which older
  readers keep without understanding, so `readable_by` stays put. It's raised only for a real break,
  which should never happen. An older app given a file it can't read fully says so, and stores the
  file's sections for later, rather than refusing.
- **Upgraders, in order.** Each section has a chain of small functions: v1 to v2, v2 to v3, and so on.
  A file from 2026 goes through every step since. The steps are never edited or removed once
  released; a new step is added.
- **Kept for later.** Whatever a load can't place goes into the store under `held`: unknown sections,
  newer sections, and progress for cards this version doesn't have. It's retried on every start, so it
  comes alive when the app gains the card or the code. Every export includes it.
  (Sections only since 2026-12-16: `releaseHeld`, asked at each start, and `readFile` for what another
  device held. `knownSince` stays held: alone it means nothing.)
- **Pretty JSON by default.** It's readable, so a person or a future script can rescue it. With a
  passphrase it's compressed and encrypted (see Extras).

### 2. Card identity that survives edits

Progress refers to cards by key, as it does now. The file also carries each card's description, and
the app keeps a record of every key change.

**The `cards` section.** Every key the file uses has an entry:

```json
"สามี::husband": { "thai": "สามี", "english": "husband", "translit": "sǎa-mii", "topics": ["family"] }
```

A loader that doesn't recognise a key can still match the card by what it is.

**`data/card-history.json`** is new: a log of every card key that has gone, and where to.

```json
{
  "ม่าย::widowed": { "to": "ม่าย::widowed (another spelling)", "on": "2026-12-03" },
  "สีแดง::red":    { "to": "สีแดง::red (the colour)", "on": "2026-10-13" },
  "เอกซ์::x":      { "to": null, "on": "2026-12-03", "why": "not a word: the letter x" }
}
```

- `tools/card_history.py` writes it by comparing `data/decks.json` with the last commit's. A key that
  vanished while a card with the same Thai appeared is a rename. With one such card it's recorded
  automatically; with several, it asks.
- It also runs as a step of the data pipeline. `audit_decks.py --errors` fails if a key is gone with
  no entry, so a rename can't slip by.
- The 278 `CARD_RENAMES` from 13 October go into it as its first entries, and the 35 lost since are
  added too. One general migration then replaces the one-off `migrateCardRenames`.

**Resolving a key**, on load and at every start (for live progress as well as backups), in order:

1. The key exists: use it.
2. It's in the history: follow the `to` chain (a card renamed twice goes the whole way). `null`
   means removed: the progress is held, not used.
3. The file's description matches exactly one card: the same Thai, and the same English or
   transliteration. Use that card. This is the fallback for keys renamed in a version the history
   doesn't cover yet, as happens when an older app loads a newer file.
4. Otherwise, hold it under `held`, for a later version to place.

Two old keys can resolve to one card (a merge). Their progress is combined by the same rules as
merging two devices: the item reviewed most recently wins, and lapses and reps are kept from that one.

The same applies to story ids, topic ids and list references: story ids go in the same history file
(`story:read-cat-mat`). Classifiers and Vocabulary's words are keyed by Thai alone, which doesn't
change, so they need none of this.

### 3. Merging, not replacing

**Load** first shows what the file would change, then offers:

- **Merge into this device** (the default): both devices' work is kept.
- **Replace this device**: as now, for a fresh start or setting up a new device.

The preview might read:

> From the iPhone, 3 Dec 2026, Learn Thai 1.0.497
> - 312 cards: 120 newer than here, 40 older (kept as they are), 152 new to this device
> - 2 lists new, 1 list with 6 more words
> - 14 days of study this device hasn't seen
> - 6 cards this version doesn't have: kept for later
> - Settings: not changed (*Also take its settings*)

Each part merges with a rule that gives the same result whatever the order, and loading the same file
twice changes nothing:

| Part | Merge rule |
|---|---|
| progress (items) | Per card and direction, the copy reviewed most recently (`last`); a tie goes to more reps |
| known | Per word, the later answer (`knownAt`) |
| knownCards | Per card, the later answer (`at`; a tie, the Yes). Then `reconcileKnown`: see "Known by meaning" |
| lists | A list by its id. A word is in if it was added after it was last removed. This needs a time for each word added or removed in the store; adding those is part of building this. |
| a deleted list | Kept deleted if it was deleted after its last change elsewhere |
| days | Per day **per device**, the larger of each counter; the day's total is the sum over devices (see below) |
| stories read, practised | Per story, the later one |
| choices (sorted, try next) | Per entry, the later one; they gain a time where they don't have one |
| typing (2026-12-09) | Each key the copy answered later; each stage first done the earlier, its best and rounds the larger; the rounds together by when, the last 100 |
| settings | Not merged unless asked: each device keeps its own (E-ink on the Boox, Dark on the phone). *Also take its settings* copies them; settings migrations run on them as on start |
| prefs (the page you were on, and so on) | Never: they belong to the device |

**Why days are kept per device.** If a day's counters were simply added, loading the same file twice
would double them. Taking the larger would undercount a day studied on two devices. So each device
gets a random id the first time it runs (kept in `prefs`), and keeps its own counters for each day.
Merging takes the larger value for each device and day, and Progress adds up the devices. This is a
standard conflict-free counter (a CRDT G-counter): exact, safe to repeat, and in any order. The same
logic is what makes sync over Nostr safe later, as each sync becomes a merge of two files.

The store changes this needs:

- `daily[day]` becomes `daily[day][deviceId]`, with an upgrader for the old shape, filed under this
  device;
- list words get an added time and a removed record;
- the choices that lack one get a time.

These are the only changes to the live store. Each is a migration in the existing style, run once per
browser.

### 4. Tests that hold the line

- **`backup.js`, a module of its own** with no DOM, holding these pure functions:
  - `exportFrom(store, decks)` gives a file;
  - `readFile(text)` gives sections, upgraded;
  - `mergeInto(store, sections, decks, mode)` gives `{ store, report }`;
  - `resolveKey(key, card, history, decks)`.

  app.js calls it, and Node can test it without a browser.
- **Golden files** in `tools/fixtures/backups/`: a real export kept from each schema version, plus
  edge cases:
  - a file from the current version 1;
  - an empty store;
  - a file with a section and fields from the future;
  - a file that uses renamed and removed card keys;
  - a corrupt file and a truncated one.
- **`node tools/backup_check.mjs`** loads every golden file into the current code against today's
  decks, and checks:
  - nothing is lost (every item is placed or held);
  - loading twice gives the same store;
  - A+B equals B+A;
  - exporting and loading back gives the same file;
  - the future section and fields come back out of an export.

  It runs with the data pipeline, after `audit_decks.py`. A change that would break an old backup
  fails there, before it's committed.
- **When the format changes,** the change gets an upgrader step and a new golden file, and the old
  golden files stay forever.

## Extras that make it nice

- **A safety copy.** Before any load, the store as it was goes into IndexedDB. *Undo the last load*
  shows in Settings for 30 days, so a wrong load is never final.
- **An optional passphrase.** It uses AES-256-GCM with a key from PBKDF2-SHA-256 (600,000 rounds),
  through the browser's own WebCrypto, after gzip (CompressionStream).
  - The file is then `learnthai-backup-…-locked.json`: `{ format, schema, encrypted: { kdf, salt,
    iv, data } }`, so it's recognisable without the passphrase.
  - A forgotten passphrase can't be recovered; the dialog says so.
  - This envelope is exactly what goes to Nostr relays later.
- **A reminder.** Settings → Backup shows "Last exported 12 days ago (iPhone)". After 30 days with
  a change worth keeping, Home's Try next can offer *Back up your progress* once.
- **Names that say where from:** `learnthai-2026-12-03-iphone.json`. The device name is set once
  (it defaults to the browser's platform, "iPhone" or "Linux"), and the preview uses it too.
- **Drag and drop** a backup file onto the page on a computer opens the same preview.
- **A plain-text summary** at the top of the file (`about`, plus counts), for anyone who opens it.

## How it grows into sync

Sync is "export, send, merge", repeated, and every piece above is built for it:

- the merge is safe in any order and safe to repeat;
- per-device counters;
- the encrypted envelope;
- device ids.

The later steps add only the transport:

- **QR pairing:** one device shows a QR code holding a sync key; the other scans it.
- **Nostr:** each device publishes its encrypted file to a few relays as a NIP-78 replaceable event,
  under a key made from the sync key, and fetches the others' files to merge.
- **Devices near each other:** the same files over WebRTC, with the QR code as the handshake.

## Building it, in order

1. `data/card-history.json` and `tools/card_history.py`:
   - seed it from `CARD_RENAMES` and the keys lost since 13 October (done: 61, found across 67
     commits, not just the 35 a straight before/after comparison shows);
   - add the audit check;
   - replace `migrateCardRenames` with the general migration.

   This alone brings back progress that's been silently lost.
2. `backup.js` with schema 2, reading version 1 files (today's export: the raw store) through an
   upgrader. Write the golden files and `backup_check.mjs`.
3. The store migrations: per-device days, and times on list words and choices.
4. Settings → Backup:
   - export;
   - load with the preview and Merge / Replace;
   - the safety copy and Undo.
5. The extras: passphrase, reminder, drag and drop.

Steps 1–2 are the core and can be checked before any UI. Step 1 is worth doing even if the rest waits.

## The sync key (planned 2026-12-03; built the same day, but not the Nostr keys: implementation notes, "The sync key")

On screen it's "Link devices": Show our code and Scan another code, never a "key" or a "check code",
and every device makes its code by itself (the user's calls, 2026-12-03). This section uses the inside
names.

- **Made, not chosen.** The first device picks six words at random from EFF's large Diceware list
  (7,776 words, about 77 bits; the user's pick, 2026-12-03, over BIP-39's 12 or 24: "this isn't
  crypto level security requirements").
  - They're stretched by PBKDF2-SHA-256 (600,000 rounds), so each guess against what's on the relays
    costs real time.
  - The result derives (HKDF) an AES-256-GCM key, to encrypt what goes to relays, and the Nostr key
    pair that signs it.
- **Carried by QR code.** The six words make a small QR code (`learnthai-sync:1:crumpet-oyster-…`).
  - One device shows it (Settings → Sync → Show the key), only on a tap, as it's the whole
    of the access.
  - The other scans it in the app: the camera through `getUserMedia`, decoded by `BarcodeDetector`
    where the browser has it (Chrome on Android), or by a small vendored decoder elsewhere (Safari,
    Firefox).
  - It isn't a link for the phone's own camera app: on an iPhone that opens Safari, whose storage is
    separate from the Home Screen app's.
- **Either way round.** Whichever device has a camera scans. Most Boox readers have none, so the Boox
  shows the code and the phone scans it.
- **The fallback:** the same six words, typed on the other device: nothing to make up or remember,
  just copy once. Camera refused, or not there, offers it.
  - Typing is forgiving: case and spaces don't matter, and each word is checked against the list as
    it's typed.
- **Files stay readable.** Exports aren't encrypted with the key: a file is the backup for when every
  device, and so the key, is lost.
- **Needs (third-party code, to vendor into the repo and ask about first):**
  - a QR encoder (about 20 KB);
  - a QR decoder for browsers without `BarcodeDetector` (about 130 KB, loaded only to scan);
  - secp256k1 signing for Nostr (WebCrypto hasn't that curve, about 20 KB);
  - EFF's large wordlist (CC BY 3.0, credited in Settings → About).


## Sync: snapshots first, then diffs (planned 2026-12-03)

**Snapshots built the same day** (implementation notes, "Sync over Nostr"): six relays, 30,000-character
chunks, nothing sent till two devices are linked. Diffs aren't built. **Manual only since 2026-12-15**
(the user: "I'd like the app to not try to connect to nostr unless prompted"): it connects on Sync now and
while linking, never on its own (implementation notes, "Sync: manual only").

The user asked whether sync would have to send everything or could send only what changed. It can do
either, because the merge (above) is safe in any order and safe to repeat. A diff is just a small
file of the same kind, holding only what changed, and it merges like any other, even if it arrives
late, out of order or twice.

- **Snapshots first.** Each device publishes its whole encrypted state as a NIP-78 replaceable event
  (kind 30078), which takes the place of its last one. The others fetch it and merge it.
  - It's small: the test store compresses to 29 KB, and a year of real use might reach about 100 KB.
  - So this is cheap, and simplest to get right.
- **Diffs when they're worth it:** if the store grows, or relays refuse large events (many cap one at
  64–128 KB).
  - After studying, a device publishes only what changed since its last upload, as ordinary events.
  - A device coming back online asks each relay for the others' events `since` its last sync. A
    long-absent one takes the latest snapshot and the diffs after it.
  - After each new snapshot, the diffs before it are deleted (a NIP-09 deletion request; relays
    mostly honour it).
- **What changed, from what's kept already:**
  - items: `last`;
  - Vocabulary's answers: `knownAt`;
  - lists: `at`, `gone` and `changed` on each list, plus `listsGone`;
  - days: only today's counters move;
  - stories: the times read and practised.
- **The gap:** sorted choices (`wordChoices`, `phraseChoices`, `storyChoices`) have no times. They'd
  need one each before diffs, a small store change with its own migration.
- **What relays see:** only encrypted bytes. That includes how big each event is and when it's sent,
  so diffs would show roughly when you study. Snapshots on a timer show less.

## Known by meaning (2026-12-21)

The user: หลัง, the classifier for houses, was "marked as a known word… I know the same spelling as 'back'", then
"marking words as known by Thai spelling alone is wrong and must be remedied", and of the format: "we should make
the data backwards/forwards compatible, falling back to current behaviour possibly".

- **`knownCards`**: a card's key -> `{ k: 1 | 0, at }`, only for a spelling with more than one card (493 of 8,980).
  A section of its own, as `knownSince` was, so `known` keeps its version and an older app still merges it.
- **`known`, `knownAt`, `knownSince` stay, by spelling**, and are always written: for such a spelling, known if any
  of its cards is, asked when the last of them was. That's the current behaviour an older app falls back to.
- **Newer file, older app:** it merges `known` as ever, holds `knownCards` and writes it out again.
- **Older file, newer app** (and a store from before): an answer by spelling with no answer by card, or later than
  every one (an older app changed it since), is the answer of the card Most used leads with for that spelling, at
  its own time; of every card where the spelling isn't in Most used. `reconcileKnown` (backup.js) does this after
  every merge and at every start (app.js `reconcileKnownNow`, once Most used's list is fetched; until then such a
  spelling's cards all read its answer, as before). It then rewrites the spelling's answer from its cards. Twice is
  once; two files in either order give the same.
- **Card keys:** an answer follows `data/card-history.json` as an item does (`followCardHistory`, and `resolveKey`
  on a load), the later of two that land on one card.
- Golden file: `v2-2026-12-21-known-cards.json`; `tools/backup_check.mjs`, "by meaning".
