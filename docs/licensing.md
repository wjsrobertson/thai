# Licensing: notes for a GPL release (2026-12-15)

The user asked whether there's any reason not to release the app under the GPL. It's public on GitHub with
no licence yet. The user's call: "we won't switch yet, but good to have in the back pocket". This is a
practical reading of the licences involved, not legal advice.

## Released under GPL 3 or later (2026-12-18)

The user's call: "yes, add GPL 3 or later and push. note it in the README as well". `LICENSE` is the
GPLv3 text (the same bytes as gnu.org's gpl-3.0.txt); the README's "Licence" has the notice and what
isn't covered; Settings → About has a Licence row. The cards and stories are covered with the code (a
separate licence for them was offered and not taken). The rest of this file is the reading from
2026-12-15 that the release follows. Since then the C-COST interviews and Nilsen's list were used only
to find missing words; no text or counts from either is in the repo.

## In short

Nothing stands in the way, if it's **GPL version 3** ("or later" is a choice to make). The code is the
user's to license, and everything bundled with it is compatible with GPLv3. Two data files and the
recordings need marking as not covered, but they would under any licence.

## What's bundled, and how it sits with GPLv3

| Part | Where | Licence | With GPLv3 |
|---|---|---|---|
| The app's code, docs, card and story content | everything not listed below | the user's | Licensed as the user chooses |
| qrcode-generator 2.0.4 (Kazuhiko Arase) | `vendor/qrcode.mjs` | MIT | Compatible |
| @noble/secp256k1 3.2.0 (Paul Miller) | `vendor/secp256k1.mjs` | MIT | Compatible |
| jsQR 1.4.0 (Cosmo Wolfe) | `vendor/jsQR.js` | Apache 2.0 | Compatible with GPL**v3** only (not GPLv2): the reason to choose v3 |
| Noto Looped Thai, Noto Sans Thai (Google) | `fonts/` | SIL Open Font License 1.1 | Ships alongside, staying under the OFL (`fonts/OFL.txt`) |
| EFF large wordlist | `vendor/eff_large_wordlist.txt` | CC BY 3.0 US | Data, credited in Settings → Credits |
| Word frequencies, from OpenSubtitles 2018 via FrequencyWords (Hermit Dave) | `data/frequency.json` | CC BY-SA 4.0 (and PyThaiNLP's word lists, CC0) | Creative Commons lists BY-SA 4.0 as one-way compatible with GPLv3. ShareAlike: the file stays BY-SA (or GPLv3) |
| Word origins, from Wiktionary via kaikki.org | `data/etymology.json`, `tools/specs/etymology.json` | CC BY-SA 4.0 | As the word frequencies: ShareAlike, so the files stay BY-SA |
| FSRS-5 (Open Spaced Repetition) | `app.js` implements its published formulas and default parameters; no code copied | MIT (their implementations) | Compatible; credited |

vendor/README.md lists each vendored file's version, source and licence. Settings → Credits credits them
in the app.

## Not to be covered by the GPL

These need a line in the licence notice saying they're excluded and on what terms. The problem with each
isn't the GPL: no licence the user could choose would cover them.

- **`data/write-model.bin`**, the handwriting model (Write → From memory). It is trained on Burapha-TH,
  whose terms are research and education use, not commercial, citing the paper (Onuean et al., *Applied
  Sciences*, 2022). The GPL lets anyone use the app commercially, so the weights must keep the dataset's
  terms. Settings → About credits it already.
- **`data/audio/`**, the recordings: Microsoft's neural voices (Niwat; Sonia for English), made with
  edge-tts. edge-tts uses Edge's read-aloud service, not a licensed Azure Speech account, so the right to
  redistribute the recordings is unclear whatever the app's licence. They shouldn't be presented as GPL.
  If that ever matters, Azure Speech's own terms, or a voice with an open licence, would settle it.
- **`data/speak-model.json`**, the tone guess (Tones → Speak). Since 2026-12-15 it's trained on real
  speech, Gowajee (MIT; cite its techreport), FLEURS (CC BY 4.0), LOTUS (NECTEC; CC BY-NC-SA 3.0, so
  the model is non-commercial and share-alike, as write-model.bin is) and, since 2026-12-16, C-COST
  (Chulalongkorn; CC BY-NC-SA 4.0, Zenodo 17366698), all credited in Settings → About,
  and on edge-tts clips (the app's voice and Premwadee's), a quarter of the weight, so it still inherits
  the recordings' uncertainty. Retrained on real speech alone, that would go. Common Voice is CC0, if it's
  ever used.
- **speak.js's pYIN** (2026-12-15) is our own code, written from the paper (Mauch & Dixon, ICASSP 2014),
  not ported, so it's ours to license; the paper is cited in About out of politeness (the user's call).
  librosa's `pyin` (ISC) and the authors' Vamp plugin (GPL) were not used.

## Which GPL

- **GPLv3, not GPLv2:** jsQR's Apache 2.0 licence isn't compatible with GPLv2.
- **"or later":** lets the app move to a future GPL version without asking every contributor. Plain
  "version 3 only" keeps that decision with the user. Either works.
- **Not the AGPL.** The AGPL's extra obligation is for software run on a server for others to use. This
  app runs entirely in the browser. Serving its JavaScript counts as distributing it, and the source is
  already public, which meets the GPL's main obligation.

## What switching would take

1. `LICENSE`: the GPLv3 text.
2. A short notice (in the README or a `NOTICE` file): the app is GPLv3 (or later), except for the files
   in "Not to be covered by the GPL" above, on their stated terms; vendored files keep their own licences
   (vendor/README.md); the fonts are under the OFL.
3. A line in Settings → Credits (or About): the app's own licence and where its source is.
4. Contributions are the user's (with Claude Code's help, credited in commit trailers), so there's no
   one else to ask.

## Related

- **Praat** (the pitch tracker tested for Speaking, 2026-12-15) is GPL. Under GPLv3 its code could be
  used, but Speaking's tracker is written from the published method (Boersma 1993), which keeps the
  licence a free choice either way.
- If the app ever needed a licence that lets others close it up again (MIT, Apache), nothing above
  blocks that either, except the same exclusions. GPLv3 is a choice, not a requirement.
