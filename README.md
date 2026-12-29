# learnthai

A personal web app for learning Thai: words, phrases, stories, grammar, listening, speaking, reading
and writing, all with recordings.

**The site is available at <https://wjsrobertson.github.io/thai/>.**

It's made for phones and works best installed to the home screen, where it also
runs offline. It works in a desktop browser too.

Plain HTML, CSS and JavaScript, with no build step. To run it locally:

    python3 -m http.server 8765

## Developer tools

The app needs none of this. The scripts in `tools/` (checks, builders, recordings) run on Python 3 and
Node; most use only the standard library.

- `tools/requirements.txt`: the two packages the everyday tools need, `edge-tts` for the recordings
  and `numpy`.
- `tools/envs/learnthai-train.yml`: the conda environment that trains the handwriting model.
- `tools/envs/aligner.yml`: the conda environment for the speech and tone tools (needs an NVIDIA GPU).

CLAUDE.md says which tool to run when; docs/implementation-notes.md says what was built and why.

## Credits

These are also listed in the app, under Settings → About.

**In the app**

- **Thai fonts:** Noto Looped Thai and Noto Sans Thai, by Google (SIL Open Font License 1.1).
- **Recordings:** Microsoft's neural voices, Niwat for Thai and Sonia for English, made with
  [edge-tts](https://github.com/rany2/edge-tts).
- **Most used words:** counted from the OpenSubtitles 2018 Thai list in Hermit Dave's
  [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0), split into words with
  [PyThaiNLP](https://github.com/PyThaiNLP/pythainlp)'s word lists (CC0).
- **Word origins:** based on [Wiktionary](https://en.wiktionary.org)'s Thai entries, by its contributors
  (CC BY-SA 4.0), as extracted by [kaikki.org](https://kaikki.org) (Tatu Ylonen's Wiktextract), shortened
  and reworded.
- **Scheduling:** FSRS, the Free Spaced Repetition Scheduler, from the
  [Open Spaced Repetition](https://github.com/open-spaced-repetition) project (MIT).
- **Handwriting:** Write → From memory recognises letters with a model trained on Burapha-TH,
  handwriting by over a thousand Thai writers (Onuean et al., *Applied Sciences*, 2022), used for
  education.
- **Speaking:** the tone model is trained on real Thai speech: the Gowajee corpus (Chulalongkorn
  University, Chuangsuwanich et al., 2021; MIT), FLEURS (Google, Conneau et al., 2022; CC BY 4.0),
  LOTUS (NECTEC, 2005; CC BY-NC-SA 3.0) and the
  [Chulalongkorn Corpus of Spoken Thai](https://aclanthology.org/2026.lrec-1.247/) (Pittayaporn et al.;
  CC BY-NC-SA 4.0). Its pitch tracker is our own, written from pYIN (Mauch and Dixon, ICASSP 2014).
- **QR codes:** qrcode-generator by Kazuhiko Arase (MIT) makes them; jsQR by Cosmo Wolfe (Apache 2.0)
  reads them where the browser can't. QR Code is a registered trademark of DENSO WAVE.
- **Sync:** the six words are from the Electronic Frontier Foundation's
  [large wordlist](https://www.eff.org/dice) (CC BY 3.0 US); signatures by @noble/secp256k1, by Paul
  Miller (MIT).

**Used to choose which words to teach** (nothing of theirs is copied into the app)

- The Thai National Corpus and Thai Textbook Corpus word frequencies, by way of PyThaiNLP (CC0).
- The Royal Institute Dictionary and [Wiktionary](https://en.wiktionary.org/), for checking meanings
  and finding slang.
- The interviews in the Chulalongkorn Corpus of Spoken Thai, for words people say that film subtitles
  miss.
- Jørgen Nilsen's [Thai frequency list](https://thaifrequency.com/), for gaps among the 4,000 most
  used words.

## Licence

Copyright © 2026 wjsrobertson.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU
General Public License as published by the Free Software Foundation, either version 3 of the License,
or (at your option) any later version. It is distributed in the hope that it will be useful, but
WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR
PURPOSE. The full text is in [LICENSE](LICENSE).

That covers the app's code, its documents, and its cards and stories. These parts are **not** covered,
and keep their own terms:

- **`data/audio/`, the recordings:** made with Microsoft's neural voices through edge-tts. No licence
  to reuse them is given here.
- **`data/write-model.bin`, the handwriting model:** trained on Burapha-TH, whose terms are research
  and education use, not commercial, citing its paper.
- **`data/speak-model.json`, the tone model:** trained partly on LOTUS (CC BY-NC-SA 3.0) and C-COST
  (CC BY-NC-SA 4.0), so non-commercial and share-alike, and partly on the recordings above.
- **`data/frequency.json`, the word counts:** from OpenSubtitles 2018 by way of FrequencyWords,
  CC BY-SA 4.0.
- **`data/etymology.json` and `tools/specs/etymology.json`, the word origins:** adapted from Wiktionary,
  CC BY-SA 4.0.
- **`vendor/` and `fonts/`:** other people's work under their own licences (MIT, Apache 2.0,
  CC BY 3.0 US, SIL Open Font License 1.1), listed in `vendor/README.md` and `fonts/OFL.txt`.

[docs/licensing.md](docs/licensing.md) has the detail.
