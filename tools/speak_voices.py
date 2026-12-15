"""Another voice's clips of the one-syllable words, for Speaking's tone guess (2026-12-15).

The user asked whether the tone guess was as good as it could be; it had heard one voice, the app's own
(edge-tts th-TH-NiwatNeural). The only other Thai voice edge-tts has is th-TH-PremwadeeNeural (female).
Her clips of the same words show how well a guess trained on Niwat hears someone else, and training on
both makes it sturdier (tools/speak_check.mjs --voices).

They're for training only, never shipped: ~/.cache/learnthai/voices/<voice>/, with index.json (Thai →
file). Said as gen_audio.py says them (spoken_text), at the same rate.

    python3 -u tools/speak_voices.py [--voice th-TH-PremwadeeNeural] [--jobs 6]
"""
import argparse
import asyncio
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from gen_audio import spoken_text, synth  # noqa: E402  the app's own respellings and retries

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path.home() / '.cache/learnthai/voices'


def words():
    """The one-syllable words speak_check.mjs trains on: Thai only, one syllable, a clip in the app."""
    files = json.loads((ROOT / 'data/audio/manifest.json').read_text())['th']['files']
    seen, out = set(), []
    for d in json.loads((ROOT / 'data/decks.json').read_text())['decks']:
        for c in d['cards']:
            tl = (c.get('translit') or '').strip()
            thai = c['thai']
            if not tl or re.search(r'[\s\-–.,/(]', tl) or not re.fullmatch(r'[ก-๎]+', thai) or thai in seen or thai not in files:
                continue
            seen.add(thai)
            out.append(thai)
    return out


async def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--voice', default='th-TH-PremwadeeNeural')
    ap.add_argument('--rate', default='+0%')
    ap.add_argument('--jobs', type=int, default=6)
    args = ap.parse_args()
    out = CACHE / args.voice
    out.mkdir(parents=True, exist_ok=True)
    index_path = out / 'index.json'
    index = json.loads(index_path.read_text()) if index_path.exists() else {}
    todo = [w for w in words() if not (w in index and (out / index[w]).exists())]
    print(f'{len(index)} already, {len(todo)} to make in {args.voice}')
    sem = asyncio.Semaphore(args.jobs)
    failed = []
    done = 0

    async def one(thai):
        nonlocal done
        name = hashlib.sha1(f'{args.voice}|{args.rate}|{thai}'.encode()).hexdigest()[:16] + '.mp3'
        async with sem:
            err = await synth(spoken_text(thai, 'th'), args.voice, args.rate, out / name, 4)
        if err:
            failed.append((thai, str(err)))
        else:
            index[thai] = name
        done += 1
        if done % 100 == 0:
            print(f'  {done} of {len(todo)}')
            index_path.write_text(json.dumps(index, ensure_ascii=False))

    await asyncio.gather(*(one(w) for w in todo))
    index_path.write_text(json.dumps(index, ensure_ascii=False))
    print(f'done: {len(index)} in all, {len(failed)} failed', *[f'  {t}: {e}' for t, e in failed[:10]], sep='\n')


if __name__ == '__main__':
    asyncio.run(main())
