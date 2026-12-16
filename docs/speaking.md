# Speaking (an idea 2026-12-01; a mock-up 2026-12-14; built 2026-12-15)

**Now:** Tones → Speak, for everyone since 2026-12-15 (behind Dev features till then): a word at a time, your pitch over its
tone's (Speaking's Say). It was a page of its own, More → Speaking, with Say, Five and (briefly) Voice,
till the user's call on 2026-12-15: "remove the speaking section. Keep only the 'Say' part and add it as
a 'Speak' subsection on Tones, after Read and Listen". speak.js has the pitch tracker and the tone guess,
a small network trained on real speech and the app's clips (tools/speak_train_net.py). See
docs/implementation-notes.md, "Speaking, for real" and the sections after it. No voice is learnt and no height judged since
2026-12-16 (anyone may be speaking): each take goes by its own shape, and is marked wrong only when it clearly
is (the notes' "Speak: less strict, for any speaker"). Below is the plan as written
before, kept for its reasoning.

Written up so we can come back to it. The user: "Regarding the speaking feature... will it
be possible to do low, mid, etc. for people with deep or high voices. We'd have to take into account
relative pitch", then "write up the speech idea - we will come back to it".

## Why

The app covers reading, writing the letters, recognising and recalling words, and listening to single
words (Listen → English). Nothing practises **saying** Thai. Tones are the hardest part of speaking it,
and the app can say which tone a word has but not whether you said it.

## What it would do

1. **Say it** (first version): a microphone button on the word dialog and on Flashcards' back. You
   record the word and play it beside the native clip, and both pitch curves are drawn on one chart
   (below). There's no score; you judge the shapes yourself.
2. **Which tone it heard** (second version): after a short calibration, "I heard: falling" next to the
   word's tone, with your curve drawn over the five tone shapes, scaled to your voice.
3. Later, perhaps: phrases and story lines (each syllable judged against its neighbours), and
   shadowing a story line.

## Relative pitch: deep and high voices

Pitch is never compared in Hz. Each voice is measured against its own range.

- **Measure the pitch.** Record with `getUserMedia` + `MediaRecorder`; it works in iPhone Safari and
  in the home-screen app (it needs HTTPS, which GitHub Pages has). Read the pitch about 100 times a
  second with a small pitch tracker in plain JS (YIN or autocorrelation, a page of code; no
  library, nothing to install), from an `AudioContext` decode of the recording.
- **Convert to semitones from the speaker's own middle:** `12 * log2(f / ref)`, where `ref` is the
  speaker's typical pitch. A 100 Hz voice and a 220 Hz voice both sit near 0, and a fall of 3
  semitones looks the same for both. The native clip gets the same treatment against its own `ref`.
- **Stretch to the same length:** both curves are stretched to 0–1 in time, so a slow attempt lines up
  with the clip. What remains is the shape and the height relative to the voice's own range, which is
  what Thai listeners hear.
- **Keep only the voiced part.** Breath, creak and voiceless consonants (ส, ป, ข…) give no pitch;
  drop the frames the tracker isn't confident about and the edges of the syllable, and smooth.

### Low and mid on a single word

Three tones have a shape of their own: falling (up, then down), rising (dips, then rises) and high
(rising, high in the range; in modern Bangkok speech it often sounds rising). Shape tells them apart
in any voice.

Mid and low are both fairly level. They differ mainly in **height**, and a word said alone has nothing
to measure height against. Two ways to get a reference:

- **Calibration (the plan):** say four or five words once, a few mid-tone words such as มา and กิน
  and a low and a high, to give the app your mid (`ref`) and your range. After that "low" means
  below your mid, whatever your voice. This is how speech research handles it (speaker
  normalisation). Keep it in settings, with a way to redo it.
- **Phrases:** in ไม่เป็นไร each syllable is judged against the others, so no calibration is needed.
  That works only for phrases, not single-word cards.

## Things to remember

- **The clips are synthetic** (edge-tts, `th-TH-NiwatNeural`, a male voice). Their tones are usually
  right, but not as reliable as a native speaker's, especially in running speech. Comparing against
  the five tone shapes is safer than matching one clip exactly. Check a sample of clips' curves
  against their tones before relying on them; a misread clip (`spoken_text()` in tools/gen_audio.py
  has the known ones) would teach the wrong shape.
- **Tones shift in speech:** high sounds rising, unstressed syllables flatten, and a word's last
  syllable carries the clearest tone. Feedback is reliable on single words and short phrases.
- **No percentage score.** The measurement isn't good enough to justify one, and it would put the
  pressure on that the user has asked to avoid (see Try next in implementation-notes.md).
- **Privacy:** recordings stay on the device and are dropped after use; nothing is sent anywhere.
  At most, keep the last attempt per word for playback.
- **Permissions:** the iPhone asks for the microphone the first time; a home-screen app may ask
  again after a restart. Say clearly what's wrong if it's refused or there's no microphone.
- **Phone layout:** the chart has to fit the word dialog at 390 wide and at heights 664, 763 and 844,
  and use the theme tokens for its two curves (yours and the clip's).

## Where to start, when we come back

1. A spike: record, track the pitch, draw both curves in semitones from each voice's
   middle, on the word dialog only. Try it on the iPhone with a few words of each tone, with deep
   and high voices.
2. If the curves look right, add the button to Flashcards, then calibration and "I heard: …".
