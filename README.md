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
