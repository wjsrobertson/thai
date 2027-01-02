// Home's Try next: what it suggests.
import * as Backup from '../backup.js';
import { TYPING_ALL, TYPING_STAGES, keyStrength, onCircle } from '../typing.js';
import { alphaSets, ownSection, RARE_CONSONANTS, setAlphaSet } from './alphabet.js';
import { startQuiet } from './cards.js';
import { applyClfSet, CLF_EVERYDAY, clfData, goClfPage } from './classifiers.js';
import { cardKey, listedTopic } from './data.js';
import { progressDays, strengthOf } from './day-log.js';
import { isScriptPiece, knownView, loadVocabFreq, VOCAB_ASIDE, VOCAB_MOST_USED, vocabFreq, vocabIndex, vocabSource, vocabWordCard } from './known.js';
import { kindNoun } from './lists.js';
import { goTo, nudgeTopEdge, sectionEngines, setView } from './nav.js';
import {
  countOf, foldTryNext, grammarProgress, nextMostUsed, openGrammar, pctOf, practiseSlips, RATE_DAYS, slipList, TONE_LABELS, toneRates, tryNextShown,
} from './progress.js';
import { dayKey, fsrsR, itemKeyOf, itemMisses } from './review.js';
import { resolveScope, selectDeck } from './scopes.js';
import { DAY, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { showStoryPop } from './stories.js';
import { storyById } from './story-lists.js';
import { practiceLines, practiseStory } from './story-practice.js';
import { toneEar, toneFactDecks } from './tones-page.js';
import { chooseTyping, startTyping, typingNextStage } from './typing-page.js';
import { fmtCount, plural } from './ui.js';
import { vocabPhraseSets } from './vocab-lists.js';
import { storyNewCard, storyOpeners, vocabStorySets } from './vocab-stories.js';
import { checkKnown, KNOWN_CHECK_MIN, knownToCheck, startVocabRun } from './vocab.js';
import { isPhraseCard } from './word-dialog.js';

// ----- Try next (2026-12-01) -----
// The user's call, in place of a "Due today" count: "'Try next' is a better feature than 'Due today'...
// 1. user might want to do more than is just due today. 2. user should not feel pressured to do
// something today". One suggestion with its reason, and two more under it: no counts of what's due,
// nothing about what wasn't done. Each is from what the app keeps; the kinds take turns (one started
// today, or that part studied today, goes down the list), and each is a few minutes' worth.
// 2026-12-13, the user: "it was added before some features / pages", "an option to load more suggestions
// too in case the user doesn't fancy any of the existing ones", and "targeted at what the user knows...
// no use suggesting typing if they can't read letters at all". So every section has its suggestions,
// each with what it needs known first (tryLetters, the numbers, words), and Show more adds three at a time.

// Opens Flashcards on a set of words (try:<name>), afresh; or of phrases, on Phrases' (kind 'phrases',
// 2026-12-02: fading phrases). The topic or list it takes the place of is kept (prefs.tryFrom), for
// "Carry on with" it (2026-12-13: a set started here used to hide that suggestion). `view` 'wordlist': on its List
// instead (2026-12-24, the headline's next words), with a topic's Select into list, Add all to list and Read all.
// Which (2027-01-02, the user's call): words or phrases new to you open on List, to look through first; ones you've
// studied (Refresh, Practise) on Cards.
// `reopen`: what was over the page it's opened from (a story), to open again on ‹ (leaveTrySet).
export function openTrySet(name, label, keys, kind = 'words', view = 'flashcards', reopen = null) {
  const from = state.kindScopes[kind];
  const scope = ['wordlist', 'flashcards', 'reading'].includes(state.view) && !ownSection() ? state.currentDeckId : null;
  tryBacks.set(name, {
    view: state.view, section: state.section, scope, scroll: window.scrollY, shown: tryNextShown(), vocabFromHome: state.vocabFromHome, reopen,
    // Opened from itself (a story from a word in the last story's new words): that list, which this one takes the place of.
    was: scope === `try:${name}` ? { set: loadStore().trySets?.[name], back: tryBacks.get(name) } : null,
  });
  if (from && !from.startsWith('try:')) setPreferences({ tryFrom: { ...getPreferences().tryFrom, [kind]: from } });
  const store = loadStore();
  (store.trySets ||= {})[name] = { label, keys: [...keys], kind };
  saveStore(store);
  setView(view, { section: kind });
  state.flashScopeId = null; // the same set again, with new words: started afresh
  selectDeck(`try:${name}`);
  window.scrollTo(0, 0);
}

// A list for now's ‹ (2027-01-02, the user: "Ideally we'd have a back button or way to get back to the source page"): the page
// it was opened from, as far down as it was, and the story that was over it. Words (or Phrases) goes back to the topic or
// list it was on. Where each was opened from, by its set's name: this visit's, as the app opens on Home (so Home, or Stories for a story's).
const tryBacks = new Map();
// The list for now that's showing, for back and forward (app/back-forward.js): its words, as another takes its name's place,
// and its ‹'s way back. Put back, `true` if the name had other words meanwhile.
export function trySetNow() {
  if (!state.currentDeckId?.startsWith('try:')) return null;
  const name = state.currentDeckId.slice(4);
  return { name, set: loadStore().trySets?.[name], back: tryBacks.get(name) };
}
export function putTrySet({ name, set, back }) {
  const store = loadStore();
  const other = JSON.stringify(store.trySets?.[name]) !== JSON.stringify(set);
  if (other) {
    (store.trySets ||= {})[name] = set;
    saveStore(store);
  }
  if (back) tryBacks.set(name, back);
  return other;
}
export function leaveTrySet() {
  const id = state.currentDeckId;
  if (!id?.startsWith('try:')) return;
  const name = id.slice(4);
  const back = tryBacks.get(name);
  tryBacks.delete(name);
  if (back?.was) {
    const store = loadStore();
    store.trySets[name] = back.was.set;
    saveStore(store);
    if (back.was.back) tryBacks.set(name, back.was.back);
    state.flashScopeId = null; // the same set's name, other words
  }
  // The topic or list to be on: the source page's own where it's this section's, or the one before the list. Chosen before
  // leaving, as Cards keeps what it has for a section left (useSection); quietly, as it can draw a card.
  const own = (back?.section === state.section && back.scope) || getPreferences().tryFrom?.[state.kind];
  startQuiet();
  if (own) selectDeck(own);
  if (!back) {
    goTo(name === 'story-new' ? 'stories' : 'home');
    return;
  }
  foldTryNext(back.shown); // Home's Show more as it was
  setView(back.view, { section: back.section });
  if (back.view === 'vocab') state.vocabFromHome = back.vocabFromHome;
  window.scrollTo(0, back.scroll);
  nudgeTopEdge();
  back.reopen?.();
}

// How well a letter is known, 0–3: its best card, on the Alphabet's Cards or in a Thai Script topic, either
// direction. The Alphabet panel's tiles and Try next both go by it, so their counts agree (2026-12-13).
export const letterStrength = (c, items) => Math.max(...[cardKey(c), `${c.thai}::${c.english}`]
  .flatMap((k) => ['th-en', 'en-th'].map((dir) => strengthOf(items[itemKeyOf(k, dir)]))));
export const commonConsonants = () => (alphaSets.consonants?.cards || []).filter((c) => !RARE_CONSONANTS.has(c.thai));

// What of the script you can read. A letter is held when its card is young or better (a week's memory or
// more), on the Alphabet's Cards or in a Thai Script topic, either direction, or its key is in Typing.
// reads: most of the common consonants and a good part of the vowels; or, for someone who could read
// before the app, 20 lines built right from Thai tiles, or five rounds typed.
function tryLetters(store) {
  const items = store.items || {};
  const keys = store.typing?.keys || {};
  const strength = (c) => letterStrength(c, items);
  const held1 = (c) => strength(c) >= 2 || keyStrength(keys[c.thai]) >= 2;
  const cons = commonConsonants();
  const vowels = alphaSets.vowels?.cards || [];
  const held = (cards) => cards.filter(held1).length;
  const heldCons = new Set(cons.filter(held1).map((c) => c.thai));
  const built = Object.values(Backup.combinedDaily(store)).reduce((a, d) => a + (d.sbok || 0), 0);
  const typed = (store.typing?.rounds || []).length;
  return {
    strength, cons, vowels, heldCons, heldVowels: held(vowels),
    reads: (heldCons.size >= cons.length * 0.7 && held(vowels) >= vowels.length * 0.4) || built >= 20 || typed >= 5,
  };
}

// The topic of a kind to start after `d`: the next in its group not begun, then in its category, then
// any (not Thai Script's, which the Alphabet has, nor a dialect's or slang's).
function tryNextTopic(d, begun) {
  const aside = (x) => VOCAB_ASIDE.has(x.category) || x.category === 'Slang & Swearing';
  const all = state.decks.filter((x) => listedTopic(x) && !!x.phrases === !!d.phrases && x.cards.length);
  const after = all.slice(all.indexOf(d) + 1).filter((x) => !begun(x));
  return after.find((x) => x.category === d.category && x.group === d.group)
    || after.find((x) => x.category === d.category) || after.find((x) => !aside(x)) || null;
}

// The suggestions there are now, best first: { kind, area, title, why, go, label, score }. `area` is the
// part of the app: each one already listed from an area puts its others down, so the first few differ.
export function trySuggestions(known) {
  const store = loadStore();
  const items = store.items || {};
  const today = progressDays(1)[0].d;
  const startedToday = (kind) => store.tryDone?.[kind] && dayKey(store.tryDone[kind]) === dayKey();
  // A little turn-taking day to day, so ties don't always fall the same way.
  const jitter = (kind) => [...dayKey() + kind].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 997, 7) % 7;
  const out = [];
  const add = (kind, area, score, s) => out.push({ kind, area, score: score + jitter(kind) - (startedToday(kind) ? 40 : 0), ...s });
  const started = (key) => !!items[itemKeyOf(key, 'th-en')];
  const letters = tryLetters(store);
  const cardsToday = today.t?.cards > 600 ? 15 : 0;
  const names = (cards) => cards.slice(0, 3).map((c) => c.thai).join(', ');

  // ----- Cards -----

  // Words you keep missing.
  const slips = slipList();
  if (slips.length >= 3) add('slipping', 'cards', 80 - cardsToday, {
    title: `Practise ${slips.length} slipping words`, why: `You’ve missed ${names(slips.map((e) => e.card))} more than once.`,
    label: 'Practise them', go: () => practiseSlips(slips.map((e) => e.key)),
  });

  // The cards you're most likely to be forgetting, in the direction you study: as many as you like
  // (not "due": the 20 most faded). Words and phrases apart (2026-12-02, the user: "Refresh fading words"
  // gave นึกคำไม่ออก "I can't think of the word", a phrase, on Words; "we should probably have a separate
  // 20 phrases link"): a phrase is a card in a topic of phrases (isPhraseCard), as slipping words go.
  const dir = ['th-en', 'en-th'].includes(state.direction) ? state.direction : 'th-en';
  const now = Date.now();
  // Only a card you've got right at least once (2026-12-21, the user: หลัง as a classifier came up, a meaning never
  // known; one miss gave it the lowest recall of all, so it led the list). A card only ever missed is Slipping's.
  const gotRight = (it) => (it.h ? it.h.includes('1') : (it.reps || 0) > itemMisses(it));
  const faded = Object.entries(items).filter(([ik, it]) => ik.endsWith(`##${dir}`) && !ik.startsWith('abc:') && it.s && it.last && gotRight(it))
    .map(([ik, it]) => ({ key: ik.slice(0, -(dir.length + 2)), r: fsrsR((now - it.last) / DAY, it.s) }))
    .filter((e) => e.r < 0.9 && state.cardIndex.has(e.key) && !isScriptPiece(state.cardIndex.get(e.key).card)).sort((a, b) => a.r - b.r);
  const phraseOf = (e) => isPhraseCard(state.cardIndex.get(e.key).card);
  const fading = faded.filter((e) => !phraseOf(e)).slice(0, 20);
  const fadingPhrases = faded.filter(phraseOf).slice(0, 20);
  if (fading.length >= 5) add('fading', 'cards', 75 - cardsToday, {
    title: `Refresh ${fading.length} fading words`, why: 'The words you’re most likely to be forgetting, before they go.',
    label: 'Refresh them', go: () => openTrySet('fading', 'Fading words', fading.map((e) => e.key)),
  });
  if (fadingPhrases.length >= 5) add('fading-phrases', 'cards', 72 - cardsToday, {
    title: `Refresh ${fadingPhrases.length} fading phrases`, why: 'The phrases you’re most likely to be forgetting, before they go.',
    label: 'Refresh them', go: () => openTrySet('fading-phrases', 'Fading phrases', fadingPhrases.map((e) => e.key), 'phrases'),
  });

  // Where you were on Words and on Phrases: a topic or list part-way through, or not begun; or, all of it
  // started, the next topic not begun. On a set of Try next's, the topic or list before it.
  for (const kind of ['words', 'phrases']) {
    const at = state.kindScopes[kind];
    const scope = resolveScope(at?.startsWith('try:') ? getPreferences().tryFrom?.[kind] : at);
    if (!scope || scope.kind === 'try' || !scope.cards.length) continue;
    const down = kind === 'phrases' ? (known.size < 30 ? 25 : 6) : 0; // phrases once there are some words to make them of
    const n = scope.cards.filter((c) => started(cardKey(c))).length;
    const tag = kind === 'phrases' ? '-phrases' : '';
    if (n && n < scope.cards.length) add(`carry${tag}`, 'cards', 65 - down, {
      title: `Carry on with ${scope.label}`, why: `${fmtCount(n)} of its ${fmtCount(scope.cards.length)} ${kindNoun(kind, scope.cards.length)} started.`,
      label: 'Carry on', go: () => {
        setView('flashcards', { section: kind });
        if (state.currentDeckId !== scope.id) selectDeck(scope.id);
        window.scrollTo(0, 0);
      },
    });
    if (scope.kind !== 'topic' || (n && n < scope.cards.length)) continue;
    const d = scope.decks[0];
    const next = n ? tryNextTopic(d, (x) => x.cards.some((c) => started(cardKey(c)))) : d;
    if (next) add(`topic${tag}`, 'cards', (known.size < 30 ? 70 : 45) - down, {
      title: `Start ${next.name}`,
      why: n ? `${next.category === d.category ? `Next in ${next.group || next.category}, after` : 'A new topic, after'} ${d.name}.` : `${plural(next.cards.length, kindNoun(kind, 1))} you haven’t started.`,
      label: 'Open it', go: () => { setView('wordlist', { section: kind }); selectDeck(next.id); window.scrollTo(0, 0); },
    });
  }

  // The most used words you've said in Vocabulary that you don't know, not yet on Cards.
  const cardOfWord = (w) => vocabWordCard(w)?.card;
  const mostSrc = vocabSource(VOCAB_MOST_USED);
  const notKnown = mostSrc ? knownView(mostSrc).known : {};
  const fresh = (mostSrc?.words || []).filter((w) => notKnown[w] === 0 && !known.has(w)).map(cardOfWord)
    .filter((c) => c && !isPhraseCard(c) && state.cardIndex.has(cardKey(c)) && !started(cardKey(c))).slice(0, 10);
  if (fresh.length >= 5) add('new-words', 'cards', 62 - cardsToday, {
    title: `Learn ${fresh.length} new words`, why: `Common ones you’ve said you don’t know: ${names(fresh)}…`,
    label: 'Learn them', go: () => openTrySet('new-words', 'New words', fresh.map(cardKey), 'words', 'wordlist'),
  });

  // Phrases made only of words you know, not turned down in Vocabulary nor started: the shortest first.
  const knownMapNow = Object.fromEntries([...known.keys()].map((t) => [t, 1]));
  const phrases = vocabPhraseSets(knownMapNow).known.filter((p) => store.phraseChoices?.[cardKey(p.card)] !== 0 && store.known?.[p.card.thai] !== 1 && !started(cardKey(p.card)))
    .sort((a, b) => a.words.length - b.words.length || a.card.thai.length - b.card.thai.length).slice(0, 10);
  if (phrases.length >= 5) add('ready-phrases', 'cards', 61 - cardsToday, {
    title: `Learn ${phrases.length} phrases from your words`, why: `You know every word in them: ${phrases[0].card.thai}, “${phrases[0].card.english}”.`,
    label: 'Learn them', go: () => openTrySet('ready-phrases', 'Phrases from your words', phrases.map((p) => cardKey(p.card)), 'phrases', 'wordlist'),
  });

  // Words, and phrases, marked known in Vocabulary a while ago and never on Cards: nothing else asks about
  // them again (2026-12-14, the user: "would a refresh known words be a good idea", "also phrases").
  for (const [kind, noun, score] of [['words', 'word', 59], ['phrases', 'phrase', 56]]) {
    const due = knownToCheck(kind, store);
    if (due.length >= KNOWN_CHECK_MIN) add(`check-${kind}`, 'vocab', score - ((today.v || 0) >= 25 ? 30 : 0), {
      title: `Check ${plural(due.length, noun)} you know`, why: 'You marked these a while ago. Do you still know them?',
      label: 'Check them', go: () => checkKnown(kind, due),
    });
  }

  // ----- Stories -----

  // Stories you can read now and haven't, not turned down in Vocabulary: the best one, then two others.
  const readIds = store.storiesRead || {};
  const wanted = (d) => store.storyChoices?.[d.id] !== 0;
  const sets = vocabStorySets(knownMapNow, { solid: true });
  sets.ready.filter((x) => !readIds[x.story.id] && wanted(x.story)).slice(0, 3).forEach((x, i) => add('story', 'stories', 70 - i * 15 - ((today.sr || 0) ? 30 : 0), {
    title: `Read “${x.story.name}”`, why: x.missing.length ? `You know all its words but ${x.missing[0]}.` : 'You know every word in it now.',
    label: 'Read it', go: () => showStoryPop(null, x.story),
  }));
  // One a few words short: those words first.
  const almost = sets.almost.find((x) => !readIds[x.story.id] && wanted(x.story) && x.missing.every((w) => storyNewCard(x.story, w)));
  if (almost) add('story-words', 'stories', 52, {
    title: `Learn ${plural(almost.missing.length, 'word')} for “${almost.story.name}”`, why: `${names(almost.missing.map((w) => storyNewCard(almost.story, w)))}: then you’ll know all its words.`,
    label: 'Learn them', go: () => openTrySet('story-words', `Words for “${almost.story.name}”`, almost.missing.map((w) => cardKey(storyNewCard(almost.story, w))), 'words', 'wordlist'),
  });

  // Ten words at most that would make several more stories readable (2027-01-01, the user's OK, "from the home page only").
  const openers = storyOpeners(sets, { wanted: (d) => !readIds[d.id] && wanted(d), learning: (c) => started(cardKey(c)) });
  if (openers) add('story-openers', 'stories', 54, {
    title: `Learn ${plural(openers.cards.length, 'word')} to read ${openers.stories.length} more stories`,
    why: `${names(openers.cards)}${openers.cards.length > 3 ? '…' : ''}: then you’ll know all the words in each, or all but one.`,
    label: 'Learn them', go: () => openTrySet('story-openers', `Words for ${openers.stories.length} more stories`, openers.cards.map(cardKey), 'words', 'wordlist'),
  });

  // A story you've read but not listened to (2026-12-01, with Stories' Listen); one read or heard but not
  // built (its tiles are Thai, so once you read it); and one with lines missed last time.
  const heard = store.storyPractice?.listen || {};
  const built = store.storyPractice?.build || {};
  const latest = (from, not, kind) => Object.entries(from).map(([id, v]) => ({ d: storyById(id), at: v?.at || (typeof v === 'number' ? v : 0) }))
    .filter(({ d }) => d && !not[d.id] && practiceLines(kind, d).length).sort((a, b) => b.at - a.at)[0]?.d;
  const toHear = latest(readIds, heard, 'listen');
  if (toHear) add('listen', 'stories', 58 - ((today.sl || 0) ? 25 : 0), {
    title: `Listen to “${toHear.name}”`, why: 'You’ve read it. Now follow it by ear, a line at a time.',
    label: 'Listen', go: () => practiseStory('listen', toHear),
  });
  const toBuild = letters.reads && latest({ ...readIds, ...heard }, built, 'build');
  if (toBuild) add('build', 'stories', 57 - ((today.sb || 0) ? 25 : 0), {
    title: `Build “${toBuild.name}”`, why: `You’ve ${heard[toBuild.id] ? 'heard' : 'read'} it. Now put its lines together, word by word.`,
    label: 'Build it', go: () => practiseStory('build', toBuild),
  });
  for (const [kind, rec] of [['listen', heard], ['build', built]]) {
    if (kind === 'build' && !letters.reads) continue;
    const d = latest(Object.fromEntries(Object.entries(rec).filter(([, v]) => v?.r?.includes(0))), {}, kind);
    if (!d) continue;
    const n = rec[d.id].r.filter((r) => r === 0).length;
    add(`${kind}-again`, 'stories', 48 - ((today[kind === 'listen' ? 'sl' : 'sb'] || 0) ? 25 : 0), {
      title: `${kind === 'listen' ? 'Listen to' : 'Build'} “${d.name}” again`, why: `You missed ${plural(n, 'line')} last time.`,
      label: kind === 'listen' ? 'Listen' : 'Build it', go: () => practiseStory(kind, d),
    });
  }

  // ----- Vocabulary -----

  // The next most used words to mark; with none known yet, what marking them is for.
  const f = vocabFreq;
  if (f?.counts) {
    const toMark = nextMostUsed({ has: (w) => known.has(w) || store.known?.[w] === 0 }, (m) => m === 25); // not answered yet
    const gain = countOf(toMark);
    const n = toMark.length;
    if (n >= 5) add('mark', 'vocab', 60 - ((today.v || 0) >= 25 ? 30 : 0), {
      title: known.size ? `Mark ${n} more common words` : 'Mark the words you know already',
      why: known.size ? `Together they make up about ${(gain / f.total * 100).toFixed(1)}% of everyday Thai.` // "Those you know add about…" till the user asked (2026-12-01)
        : 'Then stories, phrases and what’s suggested here can fit them.',
      label: 'Go through them', go: () => { goTo('vocab'); loadVocabFreq().then(() => startVocabRun(VOCAB_MOST_USED, null, { fromHome: true })); },
    });
  }

  // ----- the Alphabet -----

  // Consonants not yet solid: higher up while you can't read, as so much else waits on them.
  const { cons } = letters;
  const notSolid = cons.filter((c) => letters.strength(c) < 3).length;
  const begun = cons.some((c) => letters.strength(c) > 0);
  const wrote = (today.t?.write || 0) > 300 ? 15 : 0;
  if (notSolid) add('letters', 'alphabet', (letters.reads ? 50 : 67) - wrote, {
    title: begun ? `Learn ${notSolid} more consonants` : 'Start the consonants',
    why: begun ? `${fmtCount(cons.length - notSolid)} of the ${cons.length} common ones are solid.` : `The ${cons.length} common ones: the first step to reading Thai.`,
    label: 'Consonants flashcards', go: () => openAlphaCards('consonants'),
  });
  // The vowels, once some consonants are held.
  const vowelsBegun = letters.vowels.some((c) => letters.strength(c) > 0);
  const vowelsLeft = letters.vowels.filter((c) => letters.strength(c) < 3).length;
  if (vowelsLeft && (letters.heldCons.size >= 12 || vowelsBegun)) add('vowels', 'alphabet', (letters.reads ? 48 : 64) - wrote, {
    title: vowelsBegun ? `Learn ${vowelsLeft} more vowels` : 'Start the vowels',
    why: vowelsBegun ? `${fmtCount(letters.vowels.length - vowelsLeft)} of the ${letters.vowels.length} are solid.` : `You know ${letters.heldCons.size} consonants. With the nine main vowels you can read words.`,
    label: 'Vowels flashcards', go: () => openAlphaCards('vowels'),
  });
  // A tone well behind the others; or, once you read, the tones not yet tried.
  const rated = toneRates(items).filter((t) => t.reps >= 10).sort((a, b) => a.rate - b.rate);
  if (rated.length > 1 && rated[1].rate - rated[0].rate >= 0.05) add('tone', 'alphabet', 55, {
    title: `Work on the ${rated[0].label.toLowerCase()} tone`, why: `${rated[0].label}: ${Math.round(rated[0].rate * 100)}% right; the next lowest ${Math.round(rated[1].rate * 100)}%.`,
    label: 'Read the tones', go: () => openTonePage('read'),
  });
  // New to tones: the lesson first (Read's quiz till 2026-12-14, when Learn became one).
  else if (!rated.length && letters.reads) add('tones-start', 'alphabet', 53, {
    title: 'Learn how tones are written', why: 'You can read the letters. A word’s tone is in its spelling: three steps give it.',
    label: 'Tones lesson', go: () => openTonePage('learn'),
  });
  // Reading tones, but the classes not yet by heart: every word's tone starts with its consonant's class.
  const classDeck = toneDeckProgress(items).find((d) => d.set === 'class');
  if (rated.length && classDeck && classDeck.begun < classDeck.n * 0.8) add('tones-classes', 'alphabet', 51, {
    title: 'Learn the consonant classes by heart', why: classDeck.begun ? `You’ve answered ${fmtCount(classDeck.begun)} of the ${classDeck.n}. A word’s tone starts with its first letter’s class.` : 'A word’s tone starts with its first letter’s class: mid, high or low.',
    label: 'Consonant classes cards', go: () => openToneDeck('class'),
  });
  // Two tones mixed up by ear again and again: Same? sets them side by side.
  const [mixed, mixedTimes] = Object.entries(toneEar().x).sort((a, b) => b[1] - a[1])[0] || [];
  if (mixedTimes >= 5) add('tones-mix', 'alphabet', 50, {
    title: `Tell ${mixed.replace('+', ' from ')} by ear`, why: `You’ve mixed them up ${fmtCount(mixedTimes)} times on Listen in the last 4 weeks.`,
    label: 'Same or different', go: () => openTonePage('listen', 'same'),
  });
  // Tones by ear, once you've read some: Listen not yet tried much in the last 4 weeks (2026-12-14).
  const heardLately = progressDays(RATE_DAYS).reduce((a, { d }) => a + TONE_LABELS.reduce((n, [t]) => n + (d.tl?.[t] || 0), 0), 0);
  if (toneRates(items).some((t) => t.reps) && heardLately < 20) add('tones-listen', 'alphabet', 52, {
    title: 'Tell the tones by ear', why: 'You’ve read a word’s tone from its spelling. Now a word is said, not shown: pick its tone.',
    label: 'Listen', go: () => openTonePage('listen', 'tone'), // Which tone, as it says: not Same? or Which word, if one was last on (2026-12-20)
  });
  if (letters.reads && !(alphaSets.digits?.cards || []).some((c) => letters.strength(c) > 0)) add('digits', 'alphabet', 40, {
    title: 'Learn the Thai digits', why: '๐ to ๙, as you’ll see on signs and prices.',
    label: 'Digits flashcards', go: () => openAlphaCards('digits'),
  });
  // Write: traced while the letters are new, from memory once a good few are held.
  if (letters.heldCons.size >= 5) {
    const memory = letters.heldCons.size >= 15;
    add('write', 'write', 47 - ((today.w || 0) + (today.wr || 0) >= 10 ? 25 : 0), {
      title: memory ? 'Write consonants from memory' : 'Trace the consonants',
      why: memory ? `You know ${letters.heldCons.size} by sight. Can you draw them?` : 'Writing a letter helps you remember it.',
      label: 'Write', go: () => {
        setPreferences({ alphaPage: 'write', writeMode: memory ? 'memory' : 'trace' });
        setAlphaSet('consonants');
        goTo('alphabet');
      },
    });
  }

  // ----- Typing -----

  // The path's next stage, once you know its letters: a stage of words needs most of its own consonants
  // held (and some vowels); a stage of rows, reading. Every stage done: the weakest keys.
  const ty = store.typing;
  const stage = typingNextStage(ty);
  const allDone = !!ty?.stages?.[stage.id]?.done; // typingNextStage gives the last when none's left
  const stageCons = stage.words ? cons.filter((c) => stage.words.some((w) => w.includes(c.thai))) : [];
  const canType = letters.reads || (stage.words && letters.heldVowels >= 5 && stageCons.filter((c) => letters.heldCons.has(c.thai)).length >= stageCons.length * 0.8);
  if (canType) {
    const typedToday = (today.ty || 0) >= 10 ? 25 : 0;
    const weak = Object.entries(ty?.keys || {}).filter(([, k]) => k.n >= 5 && keyStrength(k) < 3).sort((a, b) => a[1].r - b[1].r).slice(0, 4).map(([ch]) => ch);
    const prev = TYPING_STAGES[TYPING_STAGES.indexOf(stage) - 1];
    const type = (st) => () => {
      setPreferences({ typingPage: 'type' });
      goTo('typing');
      chooseTyping(st);
      window.scrollTo(0, 0);
    };
    if (!allDone) add('typing', 'typing', 56 - typedToday, {
      title: ty?.rounds?.length ? `Type: ${stage.name}` : 'Start typing in Thai',
      why: !ty?.rounds?.length ? `You know the letters. Find their keys with the ${stage.name.toLowerCase()}.` : prev ? `Next in Typing, after ${prev.name}.` : 'The first step in Typing.',
      label: 'Type', go: type(stage),
    });
    else if (weak.length) add('typing', 'typing', 50 - typedToday, {
      title: `Practise ${weak.length === 1 ? 'your weakest key' : `your ${weak.length} weakest keys`}`, why: `${weak.map(onCircle).join(' ')} slip most often.`,
      // Keys' own practice, as a key's from the Keys page: no topic button; back to Home at its end (Keys till 2026-12-28). The button named
      // the choice last typed ("My words") over keys from everywhere till 2026-12-23.
      label: 'Type', go: () => {
        setPreferences({ typingPage: 'keys' });
        goTo('typing');
        startTyping(TYPING_ALL, new Set(weak), { fromKeys: true, fromHome: true });
        window.scrollTo(0, 0);
      },
    });
  }

  // ----- Classifiers and Time -----

  // The everyday classifiers, once there are words to count; their Quiz once half are started.
  const everyday = (clfData?.classifiers || []).filter((c) => c.tier === 1);
  if (everyday.length && (known.size >= 50 || everyday.some((c) => started(c.card)))) {
    const n = everyday.filter((c) => started(c.card)).length;
    const left = everyday.filter((c) => strengthOf(items[itemKeyOf(c.card, 'th-en')]) < 3).length;
    const open = (page) => () => { applyClfSet(CLF_EVERYDAY); goClfPage(page); window.scrollTo(0, 0); };
    if (left) add('classifiers', 'classifiers', 54, {
      title: n ? `Learn ${left} more everyday classifiers` : 'Start the everyday classifiers',
      why: n ? `${fmtCount(everyday.length - left)} of the ${everyday.length} are solid.` : 'The words for counting things: คน for people, ตัว for animals.',
      label: 'Classifiers flashcards', go: open('flashcards'),
    });
    if (n >= everyday.length / 2) add('classifiers-quiz', 'classifiers', 49 - ((today.qc || 0) >= 10 ? 25 : 0), {
      title: 'Quiz yourself on classifiers', why: 'Three cars, two dogs: which word counts them?',
      label: 'Start the quiz', go: open('quiz'),
    });
  }

  // The time, once you know the numbers it's told with: Explore first, then its Quiz.
  const numbers = ['หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า', 'สิบ'];
  const numberKnown = (w) => known.has(w) || (vocabIndex().get(w)?.cards || []).some(({ card }) => strengthOf(items[itemKeyOf(cardKey(card), 'th-en')]) >= 2);
  if (numbers.filter(numberKnown).length >= 8) {
    // Any number, before the time it tells: the lesson, then catching prices by ear (2026-12-16).
    const counted = Object.values(Backup.combinedDaily(store)).some((d) => d.qn) || !!store.tryDone?.numbers;
    add(counted ? 'numbers-quiz' : 'numbers', 'numbers', 47 - ((today.qn || 0) >= 10 ? 25 : 0), {
      title: counted ? 'Catch numbers by ear' : 'Build any number', why: counted ? 'Hear a number and type it.' : 'You know one to ten. A few more words take you to the millions.',
      label: counted ? 'Start the quiz' : 'Numbers lesson', go: () => { setPreferences({ numberPage: counted ? 'quiz' : 'learn', ...(counted ? { numberQuizDir: 'listen' } : {}) }); goTo('numbers'); },
    });
    const asked = Object.values(Backup.combinedDaily(store)).reduce((a, d) => a + (d.qt || 0), 0);
    const quiz = asked > 0 || !!store.tryDone?.time;
    add(quiz ? 'time-quiz' : 'time', 'time', 46 - ((today.qt || 0) >= 10 ? 25 : 0), {
      title: quiz ? 'Quiz yourself on the time' : 'Learn to tell the time', why: quiz ? 'Read it, say it or hear it, and pick the right clock.' : 'You know the numbers. See how Thai splits up the day.',
      label: quiz ? 'Start the quiz' : 'Time lesson', go: () => { setPreferences({ timePage: quiz ? 'quiz' : 'learn', timeKind: 'time' }); goTo('time'); }, // Learn since 2026-12-16 (Explore before there was one)
    });
    // Date, the same way (2026-12-16): its own kind, its own answers.
    const dates = Object.values(Backup.combinedDaily(store)).some((d) => d.qd) || !!store.tryDone?.date;
    add(dates ? 'date-quiz' : 'date', 'time', 45 - ((today.qd || 0) >= 10 ? 25 : 0), {
      title: dates ? 'Quiz yourself on days and dates' : 'Learn the days, months and dates', why: dates ? 'Weekdays, months, whole dates and the day after tomorrow.' : 'Each day has its planet, and a month’s ending says how long it is.',
      label: dates ? 'Start the quiz' : 'Date lesson', go: () => { setPreferences({ timePage: dates ? 'quiz' : 'learn', timeKind: 'date' }); goTo('time'); },
    });
  }

  // ----- Grammar (2026-12-16) -----

  // Its chapters in their order, once there are words to put together: one begun, its cards; else the first
  // not begun, its lesson (or, the lesson opened from here before, its cards). And one its Quiz catches you on.
  const chapters = grammarProgress(items);
  const chapterBegun = (c) => c.begun || c.asked;
  if (known.size >= 30 || chapters.some(chapterBegun)) {
    const grammarToday = (today.gq || 0) >= 10 ? 25 : 0;
    const part = chapters.find((c) => c.begun && c.begun < c.n);
    const next = chapters.find((c) => !chapterBegun(c));
    const c = part || next;
    if (c) {
      const seen = c.begun || store.tryDone?.[`grammar-${c.ch.id}`];
      const first = !chapters.some(chapterBegun);
      add(`grammar-${c.ch.id}`, 'grammar', 53 - grammarToday, {
        title: c.begun ? `Carry on with “${c.ch.name}”` : first && !seen ? 'Start Grammar: building a sentence' : `${seen ? 'Practise' : 'Learn'} “${c.ch.name}”`,
        why: c.begun ? `${fmtCount(c.begun)} of its ${c.n} patterns started.` : seen ? `Its ${c.n} patterns, as cards.` : first ? 'You know some words. See how they go together.' : `The next chapter of Grammar: ${c.ch.about}.`,
        label: seen ? 'Grammar cards' : 'Grammar lesson', go: () => openGrammar(c.ch.id, seen ? 'cards' : 'learn'),
      });
    }
    const weak = chapters.filter((x) => x.asked >= 10 && x.right / x.asked < 0.75).sort((a, b) => a.right / a.asked - b.right / b.asked)[0];
    if (weak) add('grammar-again', 'grammar', 51 - grammarToday, {
      title: `Go over “${weak.ch.name}”`, why: `You got ${pctOf(weak.right, weak.asked)}% right on its Quiz in the last 4 weeks.`,
      label: 'Start the quiz', go: () => openGrammar(weak.ch.id, 'quiz'),
    });
  }

  // Best first, an area's others going down as it's listed, so the first few aren't all one thing.
  const list = [];
  const used = {};
  while (out.length) {
    const score = (s) => s.score - 12 * (used[s.area] || 0);
    const best = out.reduce((a, b) => (score(b) > score(a) ? b : a));
    out.splice(out.indexOf(best), 1);
    used[best.area] = (used[best.area] || 0) + 1;
    list.push(best);
  }
  return list;
}

// The Alphabet's Flashcards on a set (and part).
// Tones on one of its pages (Home's links and suggestions).
export function openTonePage(page, mode = null) { // mode: a Read or Listen kind to open on
  setPreferences({ tonePage: page, ...(mode ? { toneQuizModes: { ...getPreferences().toneQuizModes, [page]: mode } } : {}) });
  goTo('tones');
}
// Tones' Cards on one of its decks of facts.
export function openToneDeck(set) {
  setPreferences({ tonePage: 'cards', toneDeck: set });
  delete sectionEngines.tones;
  goTo('tones');
}
// Tones' decks of facts, as Home shows and suggests them: [{ set, label, n, begun, solid }] (a card is begun
// once answered, solid when remembered three weeks or more).
export function toneDeckProgress(items = loadStore().items || {}) {
  return Object.values(toneFactDecks()).filter((s) => !s.mixed).map((s) => {
    const tints = s.cards.map((c) => letterStrength(c, items));
    return { set: s.set, label: s.label, n: s.cards.length, begun: tints.filter((t) => t > 0).length, solid: tints.filter((t) => t === 3).length };
  });
}

function openAlphaCards(set) {
  setAlphaSet(set);
  setPreferences({ alphaPage: 'cards' });
  goTo('alphabet');
}
