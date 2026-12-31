#!/usr/bin/env python3
"""Pre-generate Thai and English audio samples for every card in data/decks.json.

Uses edge-tts (Microsoft Edge's online neural TTS; no API key, needs network).
Writes data/audio/<hash>.mp3 plus data/audio/manifest.json, which maps each
card's exact `thai` / `english` string to its file, per language. The app looks
samples up in the manifest and falls back to browser TTS for anything missing.

It also records the parts spellings are read out with (data/spelling-parts.json, written by
`node tools/spelling.mjs --write`): letter names, sounds, vowel and tone-mark names, syllables.
They're keyed under the manifest section `sp`, so a part never collides with a card's text.
Parts are trimmed of the silence edge-tts pads every clip with (about 0.2 s before and 1.2–1.5 s
after the speech), so a spelling plays briskly; the app sets the pause between parts. Trimming
needs ffmpeg, and makes a part from the untrimmed recording if one exists (a card's, or an older
run's), else records one.

Re-runs skip samples that already exist, so it's cheap to run after adding cards:

    python3 -u tools/gen_audio.py            # generate missing samples
    python3 -u tools/gen_audio.py --prune    # also delete samples no card uses
"""
import argparse
import asyncio
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import edge_tts

import decks_io
import indic

ROOT = Path(__file__).resolve().parent.parent
DECKS = ROOT / 'data' / 'decks.json'
AUDIO_DIR = ROOT / 'data' / 'audio'
MANIFEST = AUDIO_DIR / 'manifest.json'
CLASSIFIERS = ROOT / 'data' / 'classifiers.json'  # its counted phrases aren't recorded (see the notes' loop)
SPELLING_PARTS = ROOT / 'data' / 'spelling-parts.json'
TIME_PHRASES = ROOT / 'data' / 'time-phrases.json'
ETYMOLOGY = ROOT / 'data' / 'etymology.json'
LEARN_PHRASES = ROOT / 'data' / 'learn-phrases.json'

# manifest language -> card field
FIELDS = {'th': 'thai', 'en': 'english'}


# Chinese in an origin's line (2026-12-31, the user's request), under manifest sections `zh` (Mandarin) and `yue`
# (Cantonese): only what a voice can say truly, so what the line calls just "Chinese", Mandarin or Cantonese. Teochew,
# Hokkien, Old Chinese and the rest have no voice, and Mandarin in their place would hide the likeness (櫥 is du in Teochew,
# chú in Mandarin). Keep in step with app/word-dialog.js's originSpoken().
HAN_RUN = re.compile('[\u3400-\u9fff\U00020000-\U0003ffff]+')
CHINESE_LABEL = re.compile('Old Chinese|Middle Chinese|Teochew|Hokkien|Cantonese|Taishanese|Hakka|Hainanese|Mandarin|Chinese|Japanese')
CHINESE = {'Chinese': 'zh', 'Mandarin': 'zh', 'Cantonese': 'yue'}
# Not said: 衰 (ซวย's own line says it's Hokkien or Teochew), and 正 "awesome", zeng, which alone is read zing.
NOT_SAID = {('zh', '衰'), ('yue', '正')}
# A character with two readings, or a rare one, is read as another that has only the reading meant: 了 as liǎo "finished",
# not le. tools/chinese_check.py measures each
# clip's tone against its reading's (瞭 for 了 came out liào).
SAID_AS = {'了': '蓼', '地': '第', '干': '甘', '斗': '抖', '燕': '雁', '幾': '己', '答': '達', '剝': '波', '稱': '撐', '熟': '贖', '色': '瑟',
           '片': '騙', '膾': '快', '牿': '故', '鯁': '耿', '鷂': '耀', '漬': '自', '脛': '敬', '枷': '家', '鉗': '前', '掘': '決', '餌': '耳',
           '狹': '霞', '韆鞦': '千秋', '憑': '平', '橫': '恆', '騎': '奇', '烘': '轟', '凳': '鄧', '膿': '農', '指': '紙', '甫': '府', '塗': '圖'}


# Today's Khmer, all of it in its script (tools/etymology.py's with_khmer): `km`. Old Khmer is romanised, and not said.
KHMER_RUN = re.compile('[\u1780-\u17ff]+')
# The same for Cantonese: 易 jik6 "exchange", not ji6 "easy"; 帽 mou6, not its everyday mou2; 鐙 the voice won't say.
SAID_AS_YUE = {'易': '亦', '帽': '冒', '鐙': '凳'}


def origin_chinese(line):
    """The Chinese in an origin's line that's recorded: (manifest section, word)s."""
    out = []
    for m in HAN_RUN.finditer(line):
        labels = CHINESE_LABEL.findall(line[:m.start()])
        lang = CHINESE.get(labels[-1]) if labels else None
        if lang and (lang, m[0]) not in NOT_SAID:
            out.append((lang, m[0]))
    return out


# The living languages an origin names a word of (2026-12-31, the user's pick): tools/specs/origin-words.json, by manifest
# section, the word as the line has it -> what the voice reads: its own script (Wiktionary's), as "gulāb" isn't Persian to it.
# English is every line's English "word", in the app's own English voice, but those listed there, which it would misread.
ORIGIN_WORDS = json.loads((ROOT / 'tools' / 'specs' / 'origin-words.json').read_text())
ORIGIN_VOICES = {'ms': 'ms-MY-OsmanNeural', 'jv': 'jv-ID-DimasNeural', 'fr': 'fr-FR-YvesNeural', 'pt': 'pt-PT-DuarteNeural',
                 'it': 'it-IT-DiegoNeural', 'nl': 'nl-NL-MaartenNeural', 'vi': 'vi-VN-NamMinhNeural', 'ko': 'ko-KR-InJoonNeural',
                 'ja': 'ja-JP-KeitaNeural', 'fa': 'fa-IR-FaridNeural', 'ar': 'ar-SA-HamedNeural', 'hi': 'hi-IN-MadhurNeural',
                 # Sanskrit and Pali, written in Kannada's script by tools/indic.py, which says why.
                 'sa': 'kn-IN-SapnaNeural', 'pi': 'kn-IN-SapnaNeural',
                 'bn': 'bn-IN-BashkarNeural', 'ta': 'ta-IN-ValluvarNeural', 'my': 'my-MM-ThihaNeural'}
ORIGIN_ENGLISH = re.compile('English (?:[a-z]+ )*"([^"]+)"')


THAI_DIGITS = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')

# สระ meaning vowel (sà-rà), for spoken_text: not อิสระ, and not the pool or hair-washing (sà).
SARA = re.compile('(?<!อิ)(?<!ลง)สระ(?!ผม|ว่ายน้ำ|น้ำ|บัว|ไดร์)')


# A letter and its name word, as notes write it ("ณ เณร"), to the letter's name as its card says it
# ("นอ เณร"): read verbatim, the voice can take a lone letter for a word (ณ as ná). Filled from the
# letter cards' `say` in main().
LETTER_NAMES = {}


def spoken_text(text, lang):
    """What the voice actually says, where reading the card text verbatim sounds wrong."""
    if lang == 'th' and text in LETTER_NAMES:
        return LETTER_NAMES[text]
    if lang == 'th':
        # Thai laughter "555" (5 = ห้า, hâa) would be read as "five hundred and fifty-five".
        if re.fullmatch(r'5+', text):
            return ' '.join(['ห้า'] * len(text))
        # The obsolete letters ฦ and ฦๅ (in a note) get no audio at all from the voice: read them
        # as they sound, lʉ and lʉʉ, as the ฤๅ card's 'say' does for its sibling.
        text = {'ฦ': 'ลึ', 'ฦๅ': 'ลือ'}.get(text, text)
        # The voice sounds out ยักษ์'s silent ษ์ as a second syllable (yák-sà; 570 ms against ยัก's
        # 190 ms; the user heard "yaw yak yai" for ยอ ยักษ์, 2026-10-15): say it as it sounds, ยัก.
        # It reads other ษ์ words right (อนุรักษ์ the same length either way).
        text = text.replace('ยักษ์', 'ยัก')
        # The voice says ผอ in two pulses, phɔ̌… ɔɔ (the user heard "paw aw pung" for ผอ ผึ้ง; alone,
        # its loudness falls to a fifth and rises again, where ขอ, สอ, ถอ and ฝอ swell once). With ๋
        # it says one rising syllable (its pitch dips and rises, as ขอ's), but in the name, run into
        # ผึ้ง, it clips it short and level; after a comma it keeps the rise, at the cost of a pause.
        text = {'ผอ': 'ผ๋อ', 'ผอ ผึ้ง': 'ผ๋อ, ผึ้ง'}.get(text, text)
        # The voice reads เณร without its n: its เณร and its เอน are the same sound, loudness and
        # spectrum (the user heard "naw ain" for นอ เณร), in สามเณร too. เนน sounds as เณร should.
        text = text.replace('เณร', 'เนน')
        # The voice reads ชีตาห์ (cheetah) with a level last syllable, its ชีตา point for point in pitch; it's said
        # with a falling one, chii-tâa, which the spelling doesn't show (2026-12-24, measured, not heard by the user).
        text = text.replace('ชีตาห์', 'ชีต้า')
        # The voice drops ะ after ัว (ผัวะ is its ผัว): its อัวะ, the vowel's card, was its อัว frame for
        # frame (2026-10-15, found measuring the vowels for the user, who can't check them by ear).
        # อั่ว, with the low tone อัวะ has, comes out short and cut off (150 ms against 190) and lower.
        # Its name too: สะหระอัวะ was สะหระอัว frame for frame, and สะหระอั่ว is shorter (2026-10-18).
        # In its name, run on, เออะ is said เอะ: the same clip as สระเอะ, its F2 2,040 Hz (front)
        # against 1,510 alone. After a space it's ə again (1,525); the other names are the same
        # either way (2026-10-18).
        text = {'อัวะ': 'อั่ว', 'สระอัวะ': 'สระอั่ว', 'สระเออะ': 'สระ เออะ'}.get(text, text)
        # The voice reads สระ as sà, "pond" or "to wash (hair)", every time: its สระอี was its สะอี
        # (590 ms against 554, and สระ alone was สะ frame for frame; the user heard "sa ee",
        # 2026-10-18). The word for vowel is sà-rà, as in every vowel's name and the lines about
        # vowels, so say it สะหระ, as the สระ homograph card's say does. Pools and hair-washing stay
        # sà (สระผม, สระว่ายน้ำ, ลงสระ, the swim story's card says สะ), and อิสระ it reads right.
        text = SARA.sub('สะหระ', text)
        # The Thai voice all but skips Thai digits (๐–๙) but reads Arabic ones in Thai.
        return text.translate(THAI_DIGITS)
    # English glosses list alternatives as "a / b", which the voice runs together with no pause.
    text = re.sub(r'\s+/\s+', ', ', text)            # "money / silver" -> "money, silver"
    text = re.sub(r'(?<=\w)/(?=\w)', ' or ', text)   # "yes/no" -> "yes or no"
    # Symbol-only brackets like "(≠)" or "(∀)" are for the eye; the voice reads them out again.
    text = re.sub(r'\s*\((?:(?!\w)[^\s)])+\)', '', text)
    return text


# A run of Thai words in a note or topic paragraph, and whether the app plays it: it has a
# consonant, doesn't start with a vowel or tone mark (a spelling note's –ือ), and isn't a list of
# letters (ด ต ถ ท ธ …). Keep in step with THAI_RUN and playableThai() in app.js.
THAI_RUN = re.compile('[\u0E01-\u0E5B]+(?:[ \u00A0]+[\u0E01-\u0E5B]+)*')


def playable_thai(run):
    if not re.search('[\u0E01-\u0E2E]', run) or re.match('[\u0E30-\u0E3A\u0E45-\u0E4E]', run):
        return False
    words = re.split('[ \u00A0]+', run)
    return not (len(words) >= 3 and all(len(w) <= 2 for w in words))


def sentence_text(th):
    """A passage line as it's said: word breaks (|) joined up, and a speaker's label ("ลูกค้า: ")
    left off. Keep in step with sentenceText() in app.js."""
    return re.sub(r'^[^ ]+: ', '', th).replace('|', '').replace('_', ' ')


def voice_for(said, lang, voices):
    # The English voice silently drops Thai script, so English glosses that
    # quote a Thai word ("formal version of เถอะ") use the Thai voice instead.
    if lang == 'en' and re.search(r'[฀-๿]', said):
        return voices['th']
    return voices[lang]


def sample_name(text, voice, rate):
    # Voice and rate are part of the hash so changing either regenerates
    # everything rather than leaving a mix of old and new voices.
    return hashlib.sha1(f'{voice}|{rate}|{text}'.encode()).hexdigest()[:16] + '.mp3'


def trimmed_name(text, voice, rate):
    # A spelling part's trimmed clip. Named apart from the untrimmed recording, which a card can
    # share (a part such as กา can also be a card's word), and so phones that cached an untrimmed
    # part fetch the new one.
    return hashlib.sha1(f'{voice}|{rate}|trim|{text}'.encode()).hexdigest()[:16] + '.mp3'


# Keep 0.03 s before the speech and 0.1 s after: silenceremove on the start, then on the reversed
# clip for the end. -50 dB (peak) is below the quietest speech tails (a final ด or บ).
TRIM_FILTER = ('silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03:detection=peak,'
               'areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1:detection=peak,'
               'areverse')


def trim_silence(src, dest):
    """Write src without its padding to dest, in edge-tts's own format (24 kHz mono, 48 kbit/s)."""
    tmp = dest.with_suffix('.part')
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-af', TRIM_FILTER,
                        '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-f', 'mp3', str(tmp)],
                       capture_output=True, text=True)
    if r.returncode or not tmp.exists() or tmp.stat().st_size == 0:
        tmp.unlink(missing_ok=True)
        return r.stderr.strip() or 'ffmpeg failed'
    tmp.replace(dest)
    return None


async def synth(text, voice, rate, dest, attempts):
    """Write one sample, retrying: the service intermittently returns no audio."""
    tmp = dest.with_suffix('.part')
    err = None
    for i in range(attempts):
        try:
            await edge_tts.Communicate(text, voice, rate=rate).save(str(tmp))
            if tmp.stat().st_size > 0:
                tmp.replace(dest)  # atomic, so a half-written file is never served
                return None
        except Exception as e:  # NoAudioReceived, websocket/network errors
            err = e
        await asyncio.sleep(2 ** i)
    tmp.unlink(missing_ok=True)
    return err or 'empty audio'


def write_manifest(entries, voices, rate):
    manifest = {}
    for lang in [*FIELDS, 'sp', 'zh', 'yue', 'km', *ORIGIN_VOICES]:
        files = {key: name for (l, key), name in entries.items()
                 if l == lang and (AUDIO_DIR / name).exists()}
        # 'voice' is the language's main voice; see voice_for() for exceptions. sp is Thai.
        manifest[lang] = {'voice': voices['th' if lang == 'sp' else lang], 'rate': rate, 'files': files}
    tmp = MANIFEST.with_suffix('.part')
    tmp.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True))
    tmp.replace(MANIFEST)
    return manifest


async def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--th-voice', default='th-TH-NiwatNeural', help='Thai voice (default: %(default)s)')
    ap.add_argument('--en-voice', default='en-GB-SoniaNeural', help='English voice (default: %(default)s)')
    ap.add_argument('--rate', default='+0%', help='speed adjustment, e.g. -20%% (default: %(default)s)')
    ap.add_argument('--jobs', type=int, default=3, help='concurrent requests (default: %(default)s)')
    ap.add_argument('--attempts', type=int, default=5, help='tries per sample (default: %(default)s)')
    ap.add_argument('--prune', action='store_true', help='delete samples not referenced by any card')
    args = ap.parse_args()
    voices = {'th': args.th_voice, 'en': args.en_voice, 'zh': 'zh-CN-XiaoxiaoNeural', 'yue': 'zh-HK-WanLungNeural', 'km': 'km-KH-PisethNeural', **ORIGIN_VOICES}

    decks = decks_io.load(DECKS)['decks']
    for c in (c for d in decks for c in d['cards']):
        if len(c['thai']) == 1 and ' ' in c.get('say', ''):
            LETTER_NAMES[f"{c['thai']} {c['say'].split(' ', 1)[1]}"] = c['say']
    # (lang, card text) -> sample filename
    entries = {}
    # sample filename -> (spoken text, voice, trimmed); several card texts can share one sample
    samples = {}
    by_say = set()     # Thai keys whose sample is a card's `say`
    by_letter = set()  # ... and of those, a letter's name
    for d in decks:
        for c in d['cards']:
            for lang, field in FIELDS.items():
                # A card's optional 'say' replaces what the Thai voice reads, e.g. a lone
                # letter is read by its name (ก -> กอ ไก่). It's keyed by its Thai and by the `say`
                # text, which the app plays for the card (cardSay). When cards share a Thai, its key
                # goes to a plain reading, else a letter's name (a lone letter in a note means the
                # letter), else the first. So ณ (the letter, นอ เณร) keeps 'ณ' and ณ "at" plays its
                # own say, นะ; เขา (hill, khǎo) keeps 'เขา' and เขา "he" plays เค้า (2026-10-12).
                text = c.get('say', c[field]) if lang == 'th' else c[field]
                said = spoken_text(text, lang)
                voice = voice_for(said, lang, voices)
                name = sample_name(said, voice, args.rate)
                samples[name] = (said, voice, False)
                key = (lang, c[field])
                letter = len(c[field]) == 1
                if lang == 'th' and 'say' in c:
                    entries.setdefault(('th', c['say']), name)
                    if key in entries and (key not in by_say or key in by_letter or not letter):
                        continue
                    by_say.add(key)
                    if letter:
                        by_letter.add(key)
                elif key in by_say:
                    if key in by_letter:
                        print(f'warning: {c[field]!r} said plainly ({d["id"]}) takes the letter\'s Thai key: give it a say')
                    by_say.discard(key)
                    by_letter.discard(key)
                elif entries.get(key, name) != name:
                    print(f'warning: {c[field]!r} is said two ways; using {said!r} ({d["id"]})')
                entries[key] = name
    # Thai in notes and topic paragraphs, which the app makes tap-to-play (appendNoteText,
    # 2026-10-08): each playable run, keyed under 'th' like a card's Thai. A run that is a card's
    # Thai keeps that card's sample (its 'say' and all).
    # Not a counted phrase (รถสามคัน, a classifier card's note): the app says it from its words' clips.
    clf = json.loads(CLASSIFIERS.read_text()) if CLASSIFIERS.exists() else {}
    counted = {n['phrase'] for c in clf.get('classifiers', []) for n in c['nouns'] + c.get('more', [])}
    counted |= {n['phrase'] for n in clf.get('self', []) + clf.get('plain', [])}
    # And the word dialog's Origin lines (2026-12-29): the parts they name.
    origins = list(json.loads(ETYMOLOGY.read_text()).values()) if ETYMOLOGY.exists() else []
    for text in [c.get('note', '') for d in decks for c in d['cards']] + [d.get('about', '') for d in decks] + origins:
        for run in THAI_RUN.findall(text):
            if not playable_thai(run) or ('th', run) in entries or run in counted:
                continue
            said = spoken_text(run, 'th')
            name = sample_name(said, voices['th'], args.rate)
            entries[('th', run)] = name
            samples[name] = (said, voices['th'], False)
    for lang, word in {x for line in origins for x in [*origin_chinese(line), *(('km', w) for w in KHMER_RUN.findall(line))]}:
        said = {'zh': SAID_AS, 'yue': SAID_AS_YUE}.get(lang, {}).get(word, word)
        name = sample_name(said, voices[lang], args.rate)
        entries[(lang, word)] = name
        samples[name] = (said, voices[lang], False)
    english = {w: spoken_text(w, 'en') for line in origins for w in ORIGIN_ENGLISH.findall(line)}
    ancient = {lang: {w: indic.written(w, lang) for line in origins for x, w in indic.words(line) if x == lang} for lang in indic.CODE.values()}
    for lang, words in {**ORIGIN_WORDS, **ancient, 'en': {**english, **ORIGIN_WORDS['en']}}.items():
        for word, said in words.items():
            if (lang, word) in entries and word not in ORIGIN_WORDS['en']:
                continue # a card's English too
            name = sample_name(said, voices[lang], args.rate)
            entries[(lang, word)] = name
            samples[name] = (said, voices[lang], False)
    # A topic's tiles to tap (its `board`: renderLetterBoard, 2026-10-12): each a Thai string keyed
    # like a card's Thai. One that is a card's Thai keeps that card's sample (a letter says its name).
    for d in decks:
        board = d.get('board') or {}
        for text in board.get('tiles') or [t for group in board.get('groups', []) for t in group]:
            if ('th', text) in entries:
                continue
            said = spoken_text(text, 'th')
            name = sample_name(said, voices['th'], args.rate)
            entries[('th', text)] = name
            samples[name] = (said, voices['th'], False)
    # Reading passages (a topic's `passage`): each sentence, so the reader can play it whole. Keyed
    # by sentence_text(), as the app's reader does.
    for d in decks:
        for line in d.get('passage', []):
            text = sentence_text(line['th'])
            if ('th', text) in entries:
                continue
            said = spoken_text(text, 'th')
            name = sample_name(said, voices['th'], args.rate)
            entries[('th', text)] = name
            samples[name] = (said, voices['th'], False)
    # Story titles in English, which Reading's Read all says before each story (2026-10-12), keyed
    # under 'en' like a card's English.
    for d in decks:
        if d.get('passage') and ('en', d['name']) not in entries:
            said = spoken_text(d['name'], 'en')
            name = sample_name(said, voices['en'], args.rate)
            entries[('en', d['name'])] = name
            samples[name] = (said, voices['en'], False)
    # The Time section's times and their parts (data/time-phrases.json, written by
    # `node tools/time_phrases.mjs --write`; the Time spike, 2026-10-21), keyed under 'th' like a
    # card's Thai. One that is a card's Thai (บ่าย, เที่ยงคืน) keeps that card's sample.
    # Thai that a Learn page's text says and no card, note or story has (data/learn-phrases.json, kept by hand;
    # 2026-12-20, when the topics' intros, which had been recorded, moved into the lessons: app.js
    # renderStudyLearn), keyed under 'th' like a card's Thai.
    if LEARN_PHRASES.exists():
        for text in json.loads(LEARN_PHRASES.read_text()):
            if ('th', text) in entries:
                continue
            said = spoken_text(text, 'th')
            name = sample_name(said, voices['th'], args.rate)
            entries[('th', text)] = name
            samples[name] = (said, voices['th'], False)
    if TIME_PHRASES.exists():
        for text in json.loads(TIME_PHRASES.read_text()):
            if ('th', text) in entries:
                continue
            said = spoken_text(text, 'th')
            name = sample_name(said, voices['th'], args.rate)
            entries[('th', text)] = name
            samples[name] = (said, voices['th'], False)
    # No counted phrases (รถสามคัน): the app says them from the noun's, the number's and the classifier's
    # own clips, one after another (2026-12-02, the user: "recordings waste bandwidth and space for
    # users - this app is already heavy… They should all use phrases constructed from multiple samples";
    # they were recorded from 2026-11-29, 2,000 of them by then).
    # Spelling parts, read by the Thai voice (see the module docstring).
    if SPELLING_PARTS.exists():
        for part in json.loads(SPELLING_PARTS.read_text()):
            said = spoken_text(part, 'th')
            name = trimmed_name(said, voices['th'], args.rate)
            entries[('sp', part)] = name
            samples[name] = (said, voices['th'], True)
    AUDIO_DIR.mkdir(exist_ok=True)

    todo = [(name, said, voice, trim) for name, (said, voice, trim) in sorted(samples.items())
            if not (AUDIO_DIR / name).exists()]
    if any(trim for *_, trim in todo) and not shutil.which('ffmpeg'):
        sys.exit('ffmpeg is needed to trim spelling parts (see the module docstring)')
    print(f'{len(samples)} samples needed ({voices["th"]}, {voices["en"]}, rate {args.rate}); '
          f'{len(samples) - len(todo)} already exist; {len(todo)} to generate with {args.jobs} jobs')

    sem = asyncio.Semaphore(args.jobs)
    failed = []
    done = 0

    async def one(name, said, voice, trim):
        nonlocal done
        dest = AUDIO_DIR / name
        async with sem:
            if not trim:
                err = await synth(said, voice, args.rate, dest, args.attempts)
            else:
                # Trim the untrimmed recording if there is one, else record a throwaway one.
                src = AUDIO_DIR / sample_name(said, voice, args.rate)
                raw = src if src.exists() else dest.with_suffix('.raw.mp3')
                err = None if raw.exists() else await synth(said, voice, args.rate, raw, args.attempts)
                if not err:
                    err = await asyncio.to_thread(trim_silence, raw, dest)
                if raw != src:
                    raw.unlink(missing_ok=True)
        done += 1
        if err:
            failed.append(said)
            print(f'FAIL {said!r}: {err!r}')
        if done % 50 == 0 or done == len(todo):
            print(f'{done}/{len(todo)} done, {len(failed)} failed')

    try:
        await asyncio.gather(*(one(*t) for t in todo))
    finally:
        # Written even on Ctrl-C so whatever finished is usable.
        manifest = write_manifest(entries, voices, args.rate)
        for lang, field in [*FIELDS.items(), ('sp', 'spelling-part'), ('zh', 'Mandarin'), ('yue', 'Cantonese'), ('km', 'Khmer'), *((x, x) for x in ORIGIN_VOICES)]:
            total = sum(1 for l, _ in entries if l == lang)
            print(f'manifest {lang}: {len(manifest[lang]["files"])}/{total} {field} strings have samples')

    if args.prune:
        keep = set(entries.values())
        stale = [p for p in AUDIO_DIR.iterdir()
                 if (p.suffix == '.mp3' and p.name not in keep) or p.suffix == '.part']
        for p in stale:
            p.unlink()
        print(f'pruned {len(stale)} unused files')

    if failed:
        print(f'{len(failed)} failed; re-run to retry them.')
        sys.exit(1)


if __name__ == '__main__':
    asyncio.run(main())
