"""Real Thai speech, syllable by syllable, for Speaking's tone guess (2026-12-15; the user: "grab as many of
those free sourced data as you can"). Free sets in ~/Development/datasets/thai-speech/ (Wikimedia
Commons' single words were dropped the same day: its servers throttle anonymous downloads):

  gowajee/   Chulalongkorn's smart-home commands, 188 speakers (MIT; cite the techreport)
  fleurs/    Google's FLEURS, read sentences (CC BY 4.0)

Steps:
  python3 -u tools/speech_corpus.py prep        # wavs + transcripts, one folder per speaker, for the aligner
  nice conda run -n aligner mfa align --clean --no_tokenization -j 8 --output_format json \\
      ~/Development/datasets/thai-speech/mfa/corpus thai_mfa thai_mfa ~/Development/datasets/thai-speech/mfa/aligned
  python3 -u tools/speech_corpus.py syllables   # → mfa/syllables.json

The aligner (Montreal Forced Aligner, its Thai model and dictionary) times every phone, and its dictionary
marks each vowel's tone (˧ mid, ˨˩ low, ˥˩ falling, ˦˥ high, ˩˩˦ rising), so each syllable comes out
with where it is and its tone, nothing labelled by hand. A syllable's span is its vowel and final
(where the pitch is), with: the speaker, the word, whether it's dead (a stop final), and whether it ends
its phrase (a sentence's last syllable, or one before a pause, is the nearest to a word said alone).
FLEURS has no spaces between words: they're split by the dictionary's words (fewest words that cover
the line). It has no speaker ids either, so each recording is its own speaker.
"""
import json, os, re, subprocess, sys, tarfile

ROOT = os.path.expanduser('~/Development/datasets/thai-speech')
MFA = os.path.join(ROOT, 'mfa')
CORPUS = os.path.join(MFA, 'corpus')
TONE = {'˧': 'mid', '˨˩': 'low', '˥˩': 'falling', '˦˥': 'high', '˩˩˦': 'rising'}
TONE_RE = re.compile('(' + '|'.join(sorted(TONE, key=len, reverse=True)) + ')$')
CODA = {'m', 'n', 'ŋ', 'j', 'w', 't̚', 'k̚', 'p̚', 'ʔ'}
STOP = {'t̚', 'k̚', 'p̚'}  # dead as the app reads it (speak.js deadOf): -k, -t, -p; not a short vowel's ʔ


def dictionary_words():
    words = set()
    for line in open(os.path.join(MFA, 'thai_mfa.dict'), encoding='utf8'):
        words.add(line.split('\t', 1)[0])
    return words


def segment(text, words, longest=20):
    """Fewest dictionary words covering each run of Thai; what no word covers stays one token."""
    out = []
    for run in re.findall(r'[ก-๛]+', text):
        if run == 'ๆ': continue
        n = len(run)
        best = [(0, None)] + [(10 ** 9, None)] * n  # (cost, previous cut)
        for i in range(n):
            if best[i][0] >= 10 ** 9: continue
            for j in range(i + 1, min(n, i + longest) + 1):
                cost = best[i][0] + (1 if run[i:j] in words else 5 * (j - i))  # unknown letters: dear
                if cost < best[j][0]: best[j] = (cost, i)
        cuts, j = [], n
        while j: cuts.append((best[j][1], j)); j = best[j][1]
        out += [run[i:j] for i, j in reversed(cuts)]
    return out


def link(src, dest):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if not os.path.exists(dest): os.symlink(src, dest)


def prep():
    words = dictionary_words()
    # Gowajee: spaced already; its speaker ids.
    g = os.path.join(ROOT, 'gowajee/v0.9.2')
    n = 0
    for split in ('train', 'dev', 'test'):  # not lu: a slang
        spk = dict(l.split() for l in open(os.path.join(g, split, 'utt2spk')))
        wav = dict(l.split(maxsplit=1) for l in open(os.path.join(g, split, 'wav.scp')))
        for l in open(os.path.join(g, split, 'text'), encoding='utf8'):
            utt, text = (l.rstrip('\n').split(' ', 1) + [''])[:2]
            if not text.strip() or utt not in wav: continue
            d = os.path.join(CORPUS, 'gowajee-' + spk[utt])
            link(os.path.join(g, wav[utt].strip()), os.path.join(d, utt + '.wav'))
            open(os.path.join(d, utt + '.lab'), 'w', encoding='utf8').write(text.strip() + '\n')
            n += 1
    print('gowajee:', n)
    # FLEURS: the wavs out of their tars; the raw transcription, split into words.
    f = os.path.join(ROOT, 'fleurs')
    wavs = os.path.join(f, 'wav')
    for split in ('train', 'dev', 'test'):
        tar = os.path.join(f, split + '.tar.gz')
        done = os.path.join(wavs, split + '.done')
        if os.path.exists(tar) and not os.path.exists(done):
            os.makedirs(wavs, exist_ok=True)
            with tarfile.open(tar) as t:
                for m in t:
                    if m.isfile() and m.name.endswith('.wav'):
                        m.name = os.path.basename(m.name)  # flat, and nothing outside the folder
                        t.extract(m, wavs, filter='data')
            open(done, 'w').close()
    n = 0
    for split in ('train', 'dev', 'test'):
        tsv = os.path.join(f, split + '.tsv')
        if not os.path.exists(tsv): continue
        for l in open(tsv, encoding='utf8'):
            cols = l.rstrip('\n').split('\t')
            if len(cols) < 3 or not os.path.exists(os.path.join(wavs, cols[1])): continue
            utt = 'fleurs-' + cols[1][:-4]
            d = os.path.join(CORPUS, utt)  # a speaker each: FLEURS gives none
            link(os.path.join(wavs, cols[1]), os.path.join(d, utt + '.wav'))
            open(os.path.join(d, utt + '.lab'), 'w', encoding='utf8').write(' '.join(segment(cols[2], words)) + '\n')
            n += 1
    print('fleurs:', n)


def syllables_of(phones):
    """[(start, end, phone)] of one word → [(start, end, tone, dead)], a syllable per toned vowel."""
    out = []
    for i, (s, e, p) in enumerate(phones):
        m = TONE_RE.search(p)
        if not m: continue
        end, dead = e, False
        nxt = phones[i + 1] if i + 1 < len(phones) else None
        after = phones[i + 2] if i + 2 < len(phones) else None
        if nxt and nxt[2] in CODA and not (after and TONE_RE.search(after[2])):
            end, dead = nxt[1], nxt[2] in STOP
        out.append((s, end, TONE[m.group(1)], dead))
    return out


def syllables():
    aligned = os.path.join(MFA, 'aligned')
    rows = []
    for spk in sorted(os.listdir(aligned)):
        d = os.path.join(aligned, spk)
        if not os.path.isdir(d): continue
        source = spk.split('-', 1)[0]
        for name in sorted(os.listdir(d)):
            if not name.endswith('.json'): continue
            utt = name[:-5]
            t = json.load(open(os.path.join(d, name), encoding='utf8'))['tiers']
            words = [w for w in t['words']['entries'] if w[2] and w[2] not in ('<unk>', 'spn', 'sil')]
            phones = t['phones']['entries']
            sylls = []
            for ws, we, word in words:
                ph = [p for p in phones if p[0] >= ws - 1e-4 and p[1] <= we + 1e-4]
                if any(p[2] in ('spn', 'sil', '') for p in ph): continue
                for s, e, tone, dead in syllables_of(ph):
                    sylls.append({'s': round(s, 3), 'e': round(e, 3), 'tone': tone, 'dead': dead, 'word': word})
            for k, x in enumerate(sylls):  # ends its phrase: the last, or a pause (0.15 s) before the next
                x['final'] = k == len(sylls) - 1 or sylls[k + 1]['s'] - x['e'] > 0.15
            wav = os.path.join(CORPUS, spk, utt + '.wav')
            rows += [{'src': source, 'spk': spk, 'wav': os.path.realpath(wav), **x} for x in sylls]
    json.dump(rows, open(os.path.join(MFA, 'syllables.json'), 'w', encoding='utf8'), ensure_ascii=False)
    by = {}
    for r in rows: by.setdefault(r['src'], [0, 0, set()]); by[r['src']][0] += 1; by[r['src']][1] += r['final']; by[r['src']][2].add(r['spk'])
    for src, (n, fin, spks) in by.items(): print(f'{src}: {n} syllables ({fin} ending a phrase), {len(spks)} speakers')


if __name__ == '__main__':
    {'prep': prep, 'syllables': syllables}[sys.argv[1]]()
