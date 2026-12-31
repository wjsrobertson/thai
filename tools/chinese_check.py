#!/usr/bin/env python3
"""The Mandarin clips for the origins' Chinese (tools/gen_audio.py, `zh`): is each said with the tone its reading should have?
A character with two readings can be said with the wrong one (了 le for liǎo), and nobody here can hear that. Its pitch, against
the voice's own middle: level and high (1), rising (2), low (3), falling (4). One it doubts isn't always wrong: compare it.
In the aligner env (parselmouth): python tools/chinese_check.py [-v]"""
import json, subprocess, sys, tempfile  # noqa: E401
from pathlib import Path
import numpy as np
import parselmouth

ROOT = Path(__file__).resolve().parent.parent
READ = dict(x.split(':') for x in '''包:bāo 告:gào 過:guò 廣:guǎng 干:gān 膠:jiāo 幾:jǐ 膾:kuài 鯁:gěng 幹:gàn 橫:héng 琴:qín 騎:qí 掘:jué 君:jūn 混:hùn 喉:hóu 牿:gù
枷:jiā 鉗:qián 價:jià 牙:yá 真:zhēn 拆:chāi 稱:chēng 茶:chá 指:zhǐ 字:zì 助:zhù 匠:jiàng 象:xiàng 胡:hú 答:dá 凳:dèng 脫:tuō 退:tuì 豆:dòu 炭:tàn 斗:dǒu
塗:tú 唐:táng 地:dì 燕:yàn 剝:bō 爸:bà 夫:fū 膚:fū 蜂:fēng 甫:fǔ 破:pò 粉:fěn 翻:fān 憑:píng 本:běn 敗:bài 浮:fú 望:wàng 茄:qié 馬:mǎ 仍:réng 二:èr 染:rǎn
話:huà 雙:shuāng 三:sān 十:shí 一:yī 色:sè 四:sì 熟:shú 膿:nóng 墨:mò 萬:wàn 玉:yù 頭:tóu 烘:hōng 樣:yàng 益:yì 溫:wēn 盎:àng 故:gù 九:jiǔ 毫:háo 七:qī
主:zhǔ 陶:táo 定:dìng 變:biàn 平:píng 伴:bàn 尿:niào 牢:láo 聲:shēng 鷂:yào 餌:ěr 腰:yāo 羹:gēng 交:jiāo 解:jiě 客:kè 脛:jìng 狹:xiá 漬:zì 瓜:guā 條:tiáo
扁:biǎn 法:fǎ 八:bā 餅:bǐng 片:piàn 苗:miáo 了:liǎo 堂:táng 許:xǔ 雞:jī 開:kāi 牌:pái'''.split())
TONE = {c: n for n, cs in {1: 'āēīōūǖ', 2: 'áéíóúǘ', 3: 'ǎěǐǒǔǚ', 4: 'àèìòùǜ'}.items() for c in cs}
files = json.loads((ROOT / 'data/audio/manifest.json').read_text())['zh']['files']


def pitch(name):
    """Ten steps of its pitch, in semitones, from the voiced stretch it's loudest in."""
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', ROOT / 'data/audio' / name, '-ac', '1', f.name], check=True)
        snd = parselmouth.Sound(f.name)
    loud = snd.to_intensity(60, 0.005)
    # Twice: the second time only near where the first found it, or it jumps an octave.
    hz = snd.to_pitch_ac(0.005, 110, very_accurate=True, pitch_ceiling=500, octave_jump_cost=1.2).selected_array['frequency']
    q = np.percentile(hz[hz > 0], [25, 75])
    p = snd.to_pitch_ac(0.005, max(90, q[0] * .6), very_accurate=True, pitch_ceiling=q[1] * 1.7, octave_jump_cost=1.2)
    top = loud.values.max()
    hz = [h for t, h in zip(p.xs(), p.selected_array['frequency']) if h > 0 and (loud.get_value(t) or 0) > top - 22]
    return np.array([np.median(x) for x in np.array_split(12 * np.log2(np.array(hz) / 100), 10)])


def main():
    st = {w: pitch(f) for w, f in files.items() if w in READ}
    want = {w: next(TONE[c] for c in READ[w] if c in TONE) for w in st}
    doubts = []
    for w, s in st.items():
        # The usual shape of each tone in the other clips, and which this is nearest.
        off = {t: np.sqrt(np.mean((s - np.median([st[x] for x in st if want[x] == t and x != w and files[x] != files[w]], axis=0)) ** 2)) for t in (1, 2, 3, 4)}
        got = min(off, key=off.get)
        if got != want[w]:
            doubts.append(w)
        if '-v' in sys.argv or got != want[w]:
            print(w, READ[w], f'nearest tone {got}', ' '.join(f'{t}:{o:.1f}' for t, o in off.items()), '|', ' '.join(f'{x:.0f}' for x in s))
    for t in (1, 2, 3, 4):
        print('tone', t, ' '.join(f'{x:.1f}' for x in np.median([st[x] for x in st if want[x] == t], axis=0)))
    print(f'{len(st)} clips, {len(doubts)} in doubt: {" ".join(doubts)}; no reading here for {" ".join(w for w in files if w not in READ)}')


if __name__ == '__main__':
    main()
