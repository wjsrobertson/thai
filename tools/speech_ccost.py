"""C-COST's word-list syllables, for Speak's tone guess (2026-12-16; the user, of the CC-licensed sources found:
"worth trying out all the CC licensed sources you mentioned lotus, UCLA, Chulalongkorn").

C-COST (Chulalongkorn Corpus of Spoken Thai; Pittayaporn et al.; Zenodo 17366698, CC BY-NC-SA 4.0; the zip
in ~/Development/datasets/thai-speech/ccost, only its word-list bundles unzipped, in ccost/wl) has 49
speakers each reading a list of 206 one-syllable words (WL_12, WL_34: the list's four orders, two to a
recording), one word at a time: careful single words, as a learner says them in Speak, which neither
Gowajee, FLEURS nor LOTUS has.

Each recording's TextGrid has the words (ORT-MAU), their canonical phones (KAN-MAU) and the phones as a
corrector placed them by hand (MAU), each vowel carrying its tone: _1 mid, _2 low, _3 falling, _4 high,
_5 rising. A syllable's span is its vowel and coda, as for LOTUS and the aligner's. Its tone is the
corrected one (MAU); where that isn't the canonical one the speaker may have misread the word (the
metadata's Misread), so the syllable is left out. So are the recordings graded C for quality.

Writes mfa/syllables-ccost.json, rows as syllables.json's (`spk` ccost-S1, so held-out speakers stay out).

  python3 -I -u tools/speech_ccost.py
"""
import csv, glob, json, os, re

ROOT = os.path.expanduser('~/Development/datasets/thai-speech')
C = os.path.join(ROOT, 'ccost')
TONE = {'1': 'mid', '2': 'low', '3': 'falling', '4': 'high', '5': 'rising'}
STOPS = {'p', 't', 'k'}  # dead as the app reads it (speak.js deadOf): -k, -t, -p


def tiers(path):
    """{tier name: [(xmin, xmax, text)]} from a long-format TextGrid."""
    out, name, cur, iv = {}, None, None, {}
    for line in open(path, encoding='utf-8-sig'):
        line = line.strip()
        m = re.match(r'name = "(.*)"', line)
        if m:
            name = m.group(1)
            cur = out.setdefault(name, [])
            continue
        m = re.match(r'(xmin|xmax|text) = (.*)', line)
        if m and cur is not None:
            k, v = m.groups()
            iv[k] = v.strip().strip('"') if k == 'text' else float(v)
            if k == 'text':
                if 'xmin' in iv and 'xmax' in iv:
                    cur.append((iv['xmin'], iv['xmax'], iv['text']))
                iv = {}
    return out


def at(rows, t):
    return next((r for r in rows if r[0] <= t < r[1]), None)


def main():
    meta = {r['bundle']: r for r in csv.DictReader(open(os.path.join(C, 'CCOST_metadata.csv'), encoding='utf-8-sig'))}
    rows, files, skipped, differ = [], 0, 0, 0
    for tg in sorted(glob.glob(os.path.join(C, 'wl/C-COST/*/ccost_S*_WL_*.TextGrid'))):
        bundle = os.path.basename(tg)[:-9]
        wav = tg[:-9] + '.wav'
        m = meta.get(bundle, {})
        if m.get('Quality_grade') == 'C' or not os.path.exists(wav):
            skipped += 1
            continue
        t = tiers(tg)
        mau, ort, kan = t['MAU'], t['ORT-MAU'], t['KAN-MAU']
        files += 1
        spk = 'ccost-S' + bundle.split('_')[1][1:]
        for i, (s, e, ph) in enumerate(mau):
            v = re.fullmatch(r'(.+)_(\d)', ph)
            if not v or v.group(2) not in TONE:
                continue
            word, canon = at(ort, (s + e) / 2), at(kan, (s + e) / 2)
            if not word or not word[2]:
                continue
            want = re.search(r'_(\d)', canon[2]) if canon else None
            if not want or want.group(1) != v.group(2):
                differ += 1
                continue
            # The coda: the phones after the vowel, up to the word's end.
            end, coda = e, None
            for s2, e2, p2 in mau[i + 1:]:
                if s2 >= word[1] - 1e-6 or p2.startswith('<'):
                    break
                end, coda = e2, p2
            rows.append({'src': 'ccost', 'spk': spk, 'wav': wav, 's': round(s, 3), 'e': round(end, 3),
                         'tone': TONE[v.group(2)], 'dead': coda in STOPS, 'word': word[2], 'final': True})
    json.dump(rows, open(os.path.join(ROOT, 'mfa/syllables-ccost.json'), 'w'), ensure_ascii=False)
    tones = {x: sum(r['tone'] == x for r in rows) for x in TONE.values()}
    print(f'{len(rows)} syllables from {files} recordings ({skipped} skipped, {differ} heard as another tone), '
          f'{len({r["spk"] for r in rows})} speakers; {tones}')


if __name__ == '__main__':
    main()
