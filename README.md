# learnthai

A personal web app for learning Thai: words, phrases, stories, grammar, listening, speaking, reading
and writing, all with recordings.

**The site is available at <https://wjsrobertson.github.io/thai/>.**

It's made for phones (390–430 px wide) and works best installed to the home screen, where it also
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
- **`vendor/` and `fonts/`:** other people's work under their own licences (MIT, Apache 2.0,
  CC BY 3.0 US, SIL Open Font License 1.1), listed in `vendor/README.md` and `fonts/OFL.txt`.

[docs/licensing.md](docs/licensing.md) has the detail. The app credits all of these in Settings → About.
