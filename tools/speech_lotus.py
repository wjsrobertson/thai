"""LOTUS's syllables, for Speak's tone guess (2026-12-15; the user, of the CC-licensed sources found: "worth
trying out all the CC licensed sources you mentioned lotus, UCLA, Chulalongkorn").

LOTUS (NECTEC, 2005; CC BY-NC-SA 3.0; the copy at github.com/korakot/corpus, release v1.0, unzipped in
~/Development/datasets/thai-speech/lotus) is read sentences ("PD", phonetically distributed), each with its
phones' times placed by hand (.lab, in 100 ns units) and, in Supplement/PDsen.txt, each syllable's phones
and tone (onset-vowel-coda^-tone: 0 mid, 1 low, 2 falling, 3 high, 4 rising; z an empty onset, z^ no coda).
24 speakers (F001-F024, M025-M048, some numbers unused), each in four recordings of the same sentences:
two microphones (C close-talk, U unidirectional) in two rooms (Clean, Office). Only the close-talk ones are
read here, both rooms, as one speaker (`lotus-F001`), so held-out speakers stay held out.

No aligner: a syllable's span is its vowel and coda from the hand-placed times, as speech_corpus.py takes
the aligner's. Writes mfa/syllables-lotus.json, rows as syllables.json's.

  python3 -u tools/speech_lotus.py
"""
import glob, json, os, re

ROOT = os.path.expanduser('~/Development/datasets/thai-speech')
L = os.path.join(ROOT, 'lotus/LOTUS')
TONE = {'0': 'mid', '1': 'low', '2': 'falling', '3': 'high', '4': 'rising'}
STOPS = {'p^', 't^', 'k^'}  # dead as the app reads it (speak.js deadOf): -k, -t, -p


def sentences():
    """pd id → [syllables, each (word, phones, vowel, tone, dead)], in order."""
    out = {}
    for line in open(os.path.join(L, 'Supplement/PDsen.txt'), encoding='utf-8-sig'):
        parts = line.rstrip('\n').split('\t')
        if len(parts) < 3 or not parts[0].startswith('pd'):
            continue
        words, prons = parts[1].split(' '), parts[2]
        sylls = []
        # Words are separated by '|' in the pronunciation, syllables by ' ' within a word.
        wprons = [w for w in prons.split('|') if w.strip()]
        for wi, wp in enumerate(wprons):
            for sp in wp.strip().split(' '):
                m = re.fullmatch(r'([^-]+)-([^-]+)-([^-]+\^)-(\d)', sp)
                if not m:
                    sylls.append(None)
                    continue
                onset, vowel, coda, tone = m.groups()
                phones = ([] if onset == 'z' else [onset]) + [vowel] + ([] if coda == 'z^' else [coda])
                sylls.append((words[wi] if wi < len(words) else '', phones, vowel, TONE.get(tone), coda in STOPS))
        out[parts[0]] = sylls
    return out


def labs(path):
    """[(start s, end s, phone)], silence and short pauses left out."""
    rows = []
    for line in open(path, encoding='utf-8', errors='replace'):
        p = line.split()
        if len(p) == 3 and p[2] not in ('sil', 'sp', 'z'):  # z: an empty onset, which PDsen.txt leaves out
            rows.append((int(p[0]) / 1e7, int(p[1]) / 1e7, p[2]))
    return rows


def match(sylls, phones):
    """Each syllable's (start of its vowel, its end), walking the labelled phones; None where they disagree."""
    out, i = [], 0
    for syl in sylls:
        if syl is None or i >= len(phones):
            return None
        _, want, vowel, _, _ = syl
        # The labels may split a cluster (phl as ph, l) or not: take phones till their letters make the syllable's.
        target, got, j = ''.join(want), '', i
        while j < len(phones) and len(got) < len(target):
            got += phones[j][2]
            j += 1
        if got != target:
            return None
        vs = next((p for p in phones[i:j] if p[2] == vowel), None)
        if vs is None:
            return None
        out.append((vs[0], phones[j - 1][1]))
        i = j
    return out if i == len(phones) else None


def main():
    sens = sentences()
    index = {}
    for line in open(os.path.join(L, 'Supplement/index.txt'), encoding='utf-8-sig'):
        p = line.split('\t')
        if len(p) >= 3 and p[0].startswith('Pa'):
            index[(p[0], p[1])] = p[2].strip()
    rows, files, bad = [], 0, 0
    for wav in sorted(glob.glob(os.path.join(L, 'PD/C/*/Wav/*/*.wav'))):
        name = os.path.basename(wav)[:-4]  # CCF001_Pa001_008: Clean, close-talk, female 001; set Pa001, item 008
        code, pset, item = name.split('_')
        who = code[2:]  # F001: the person, whichever room
        lab = glob.glob(os.path.join(L, 'PD/C/*/*lab', name + '.lab'))
        sid = index.get((pset, item))
        if not lab or sid not in sens:
            bad += 1
            continue
        sylls, spans = sens[sid], match(sens[sid], labs(lab[0]))
        if not spans:
            bad += 1
            continue
        files += 1
        for k, ((word, _, _, tone, dead), (s, e)) in enumerate(zip(sylls, spans)):
            final = k == len(sylls) - 1 or spans[k + 1][0] - e > 0.15
            rows.append({'src': 'lotus', 'spk': f'lotus-{who}', 'wav': wav, 's': round(s, 3), 'e': round(e, 3),
                         'tone': tone, 'dead': dead, 'word': word, 'final': final})
    json.dump(rows, open(os.path.join(ROOT, 'mfa/syllables-lotus.json'), 'w'), ensure_ascii=False)
    tones = {t: sum(r['tone'] == t for r in rows) for t in TONE.values()}
    print(f'{len(rows)} syllables from {files} recordings ({bad} not matched), {len({r["spk"] for r in rows})} speakers; {tones}')


if __name__ == '__main__':
    main()
