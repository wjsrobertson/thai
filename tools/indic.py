"""Sanskrit and Pali for a voice (2026-12-31, the user's request). Neither has one of its own, so both are written in Kannada's
script, which Sanskrit is still printed and recited in, for a Kannada voice. Measured, not guessed: that voice says the last vowel
(guṇa, 45 of 45 words tried); Hindi's drops it (gun, which is what Thai did to it), and Sinhala's, the first choice for Pali, says
magga, maggā and magg all the same.

An origin's line has them in scholars' spelling (IAST), which goes over letter for letter; the check writes each back and compares.
tools/gen_audio.py records them. Run: python3 tools/indic.py [-v] (the words found, and the check)."""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONS = 'k kh g gh ṅ c ch j jh ñ ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r l v ś ṣ s h ḷ'.split()
VOWELS = 'a ā i ī u ū ṛ e ai o au'.split()
KANNADA = 'ಕಖಗಘಙಚಛಜಝಞಟಠಡಢಣತಥದಧನಪಫಬಭಮಯರಲವಶಷಸಹಳ'
ALONE = 'ಅಆಇಈಉಊಋಏಐಓಔ'
SIGNS = ['', 'ಾ', 'ಿ', 'ೀ', 'ು', 'ೂ', 'ೃ', 'ೇ', 'ೈ', 'ೋ', 'ೌ']  # e and o are Sanskrit's, always long
VIRAMA, ANUSVARA, VISARGA = '್', 'ಂ', 'ಃ'
SHORT = {'ೇ': 'ೆ', 'ೋ': 'ೊ', 'ಏ': 'ಎ', 'ಓ': 'ಒ'}  # Pali's e and o before two consonants: mettā
LETTER = re.compile('|'.join(sorted([*CONS, *VOWELS, 'ṃ', 'ḥ'], key=len, reverse=True)))
LABEL = re.compile(r'\b(Sanskrit|Pali|Old Khmer|Middle Khmer|Khmer|Tamil|Malay|Hindi|Persian|Arabic|Chinese|Mon|Portuguese|French|English|Javanese|Lao)\b')
CODE = {'Sanskrit': 'sa', 'Pali': 'pi'}
NOT_WORDS = {'and', 'or', 'word', 'form', 'words', 'a', 'the', 'from', 'both', 'perhaps', 'probably', 'worn', 'its', 'warrior'}


def words(line):
    """The (sa or pi, word)s of a line: after "Sanskrit" or "Pali", and after a +, a colon or an "or" from there to the next
    language's name, outside its quotes. Keep in step with app/word-dialog.js's originSpoken(), which looks for what's recorded."""
    out = []
    bare = re.sub(r'"[^"]*"', lambda m: ' ' * len(m[0]), line)
    marks = [*LABEL.finditer(bare)]
    for m, to in zip(marks, [*(x.start() for x in marks[1:]), len(bare)]):
        if m[1] in CODE:
            for w in re.findall(r'(?:^|\+|:|\bor|\band)\s+([^\s,.;:"()+]+)', ': ' + bare[m.end():to].lstrip(': ') if bare[m.end():m.end() + 1] in ' :' else ''):
                if w not in NOT_WORDS and not re.search('[\u0e00-\u0e7f]', w):
                    out.append((CODE[m[1]], w))
    return out


def letters(word):
    # Vedic's accent (samudrá, ṛ́) isn't said so now; ā, ś and the dots under a letter aren't accents.
    word = re.sub('(?<=[aiueo\u0323])\u0301', '', unicodedata.normalize('NFD', word.lower()))
    word = unicodedata.normalize('NFC', word)
    got = LETTER.findall(word)
    if ''.join(got) != word:
        raise ValueError(f'{word}: not all letters known ({got})')
    return got


def written(word, lang):
    got, out, open_ = letters(word), '', False  # open_: a consonant waiting for its vowel
    for i, x in enumerate(got):
        if x in VOWELS:
            c = (SIGNS if open_ else ALONE)[VOWELS.index(x)]
            if lang == 'pi' and x in 'eo' and len(got) > i + 2 and got[i + 1] in CONS and got[i + 2] in CONS:
                c = SHORT[c]
            out, open_ = out + c, False
        elif x in 'ṃḥ':
            out += ANUSVARA if x == 'ṃ' else VISARGA
        else:
            out, open_ = out + (VIRAMA if open_ else '') + KANNADA[CONS.index(x)], True
    return out + (VIRAMA if open_ else '')


def back(text):
    long = {v: k for k, v in SHORT.items()}
    out = ''
    text = [long.get(c, c) for c in text]
    for i, c in enumerate(text):
        if c in KANNADA:
            after = text[i + 1] if i + 1 < len(text) else ''
            out += CONS[KANNADA.index(c)] + ('' if after == VIRAMA or after in SIGNS[1:] and after else 'a')
        elif c in ALONE:
            out += VOWELS[ALONE.index(c)]
        elif c in SIGNS[1:]:
            out += VOWELS[SIGNS.index(c)]
        elif c != VIRAMA:
            out += 'ṃ' if c == ANUSVARA else 'ḥ'
    return out


def all_words():
    return sorted({x for line in json.loads((ROOT / 'data' / 'etymology.json').read_text()).values() for x in words(line)})


def main():
    bad = [(lang, w) for lang, w in all_words() if back(written(w, lang)) != ''.join(letters(w))]
    for lang in CODE.values():
        mine = [w for x, w in all_words() if x == lang]
        print(lang, len(mine), 'words')
        if '-v' in sys.argv:
            print(' '.join(f'{w} {written(w, lang)}' for w in mine))
    print('not the same written back:', bad)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
