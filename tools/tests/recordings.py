"""Every card, story line and story title has its recording, and each file the manifest names is there (tools/test.py;
2026-12-24). Says what's missing: run tools/gen_audio.py. The files on disk that nothing refers to are gen_audio.py --prune's."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import decks_io  # noqa: E402

AUDIO = decks_io.ROOT / 'data' / 'audio'
files = {lang: x['files'] for lang, x in json.loads((AUDIO / 'manifest.json').read_text()).items()}
timings = json.loads((AUDIO / 'timings.json').read_text())
sentence = lambda th: ' '.join(''.join(r.split('|')).replace('_', ' ') for r in th.split(' '))
missing = []
for d in decks_io.load()['decks']:
    for c in d['cards']:
        if c.get('say', c['thai']) not in files['th']: missing.append(f"{d['id']}: {c['thai']}")
        if c['english'] not in files['en']: missing.append(f"{d['id']}: {c['english']}")
    if d.get('passage') and d['name'] not in files['en']: missing.append(f"{d['id']}: its title")
have = set(os.listdir(AUDIO))
gone = [f'{lang}: {k} ({f})' for lang, x in files.items() for k, f in x.items() if f not in have]
for x in missing[:10] + gone[:10]: print(x)
print(f'{len(missing)} not recorded, {len(gone)} files missing')
sys.exit(bool(missing or gone))
