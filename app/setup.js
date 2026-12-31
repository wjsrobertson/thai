// First run: the setup's steps.
import { playSample, preloadDeckAudio, sampleFiles, speedFor, stopAudio, thaiVoice, ttsAndWait } from './audio.js';
import { applyTopicsIfChanged, toggleHiddenTopic, TOPIC_GROUPS } from './data.js';
import { AVG_CLIP_KB } from './offline.js';
import { renderProgress } from './progress.js';
import { currentScope } from './scopes.js';
import { applyMenu, applyTextSize, applyTheme, AUDIO_PREFS, menuChoice, renderSettings } from './settings.js';
import { els, state } from './state.js';
import { getPreferences, getSettings, loadStore, setPreferences, setSettings } from './store.js';
import { fmtCount, PHONE_LAYOUT, speakerIcon, toast } from './ui.js';

// ---------- First run (2026-11-28) ----------
// The user's call: "when the user first visits, or is reset with start over a wizard should be
// displayed when the user navigates to the home page. It makes the user select three options - they
// can change them live and see the results. recorded sounds do not start downloading immediately
// though, perhaps one sample for the user to hear. They should be prompted to check if their browser
// handles Thai text to speech ok and be told the tradeoff of space usage if they choose the other
// option… User should be notified they can change later in settings."
// Home shows three steps in place of its cards (renderSetup): text size, theme, voice. Each choice
// is saved and put on as it's tapped, so the page itself is the preview (and a sample word, on the
// first two). The voice step plays one recording, or the browser's Thai, when a choice is tapped or
// its Play pressed; nothing else downloads till it's done (preloadDeckAudio waits on setupPending).
// Till Start it's the whole screen: no bars, and every page is Home (2026-12-03, the user's call; the
// tabs went elsewhere before). prefs.setupDone: true once
// done. A store already in use when this came in counts as done (noteFirstRun), so only a new install
// or Start over (which keeps only the audio prefs) sees it.
// The fourth step, Slang (2026-12-03, the user's call): topics to leave out (TOPIC_GROUPS), and Text
// size became Text to make room for it.
// The fifth, Menu (2026-12-16, the user: "move the menu layout option into the initial setup wizard, along with a
// sensible description"), a new install having been put on Beginner unasked for half a day.
const SETUP_STEPS = ['textSize', 'theme', 'menu', 'voice', 'topics'];
const SETUP_NAMES = { textSize: 'Text', theme: 'Theme', menu: 'Menu', voice: 'Voice', topics: 'Slang' };
const SETUP_SAY = 'สวัสดีครับ';
export const setupPending = () => getPreferences().setupDone === false;

export function noteFirstRun() {
  const store = loadStore();
  const prefs = store.prefs || {};
  if ('setupDone' in prefs) return;
  const has = (x) => (Array.isArray(x) ? x.length : x && typeof x === 'object' ? Object.keys(x).length : !!x);
  const used = Object.keys(prefs).some((k) => !AUDIO_PREFS.includes(k))
    || Object.keys(store.settings || {}).some((k) => k !== 'offlineAudio')
    || Object.entries(store).some(([k, v]) => !['prefs', 'settings'].includes(k) && has(v));
  setPreferences({ setupDone: used });
  // A new install starts on the Beginner menu till its setup asks (the Menu step), and anyone already here keeps
  // Experienced (2026-12-16, the user's call).
  if (!used) {
    setSettings({ menu: 'beginner' });
    applyMenu();
  }
}

export function renderSetup() {
  const on = setupPending();
  document.documentElement.classList.toggle('setup-open', on); // full screen, no bars, till Start
  els.setupSection.hidden = !on;
  els.progressSection.hidden = on;
  if (!on) {
    if (state.view === 'home') renderProgress(); // Home is Progress (2026-12-01)
    return;
  }
  const i = Math.min(state.setupStep || 0, SETUP_STEPS.length - 1);
  const step = SETUP_STEPS[i];
  // No line under a step's title (2026-12-03, the user's call: the steps speak for themselves), but Menu's, which
  // the user asked for: what it chooses can't be seen while the setup has the screen.
  els.setupHelp.hidden = step !== 'menu';
  state.setupReached = Math.max(state.setupReached || 0, i);
  const s = getSettings();
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  // The steps in a row joined by a line, each a button: a number in a circle over its name, the one shown lit, a tick
  // on those seen (2026-12-16, the user asked how to make them "look navigable"; a switch of tabs till then, which
  // five didn't fit). Any can be gone to: each has a choice already.
  els.setupTabs.replaceChildren(...SETUP_STEPS.map((name, k) => {
    const done = k !== i && k <= state.setupReached;
    const b = el('button', `setup-tab${done ? ' done' : ''}`);
    b.type = 'button';
    b.append(el('span', 'setup-tab-n', done ? '✓' : String(k + 1)), el('span', 'setup-tab-name', SETUP_NAMES[name]));
    if (k === i) b.setAttribute('aria-current', 'step');
    b.setAttribute('aria-label', `Step ${k + 1} of ${SETUP_STEPS.length}: ${SETUP_NAMES[name]}${done ? ', done' : ''}`);
    b.addEventListener('click', () => stepSetup(k - i));
    return b;
  }));
  const choices = (options, current, pick) => {
    const box = el('div', 'setup-choices');
    box.setAttribute('role', 'radiogroup');
    box.setAttribute('aria-labelledby', 'setup-title');
    for (const o of options) {
      const b = el('button', 'setup-choice');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(o.value === current));
      b.append(el('span', 'setup-choice-mark'), Object.assign(el('span', 'setup-choice-text'), {}));
      b.lastChild.append(el('span', 'setup-choice-name', o.name), ...(o.help ? [el('span', 'setup-choice-help', o.help)] : []));
      b.addEventListener('click', () => pick(o.value));
      box.append(b);
    }
    return box;
  };
  // A word as a card shows it: the Thai, its transliteration and the English, at the page's sizes.
  const sample = () => {
    const box = el('div', 'setup-sample');
    box.append(Object.assign(el('p', 'setup-sample-th', 'สวัสดีครับ'), { lang: 'th' }), el('p', 'setup-sample-tr', 'sà-wàt-dii khráp'), el('p', 'setup-sample-en', 'hello (male speaker)'));
    return box;
  };
  const optionsOf = (select) => [...select.options].map((o) => ({ value: o.value, name: o.textContent.replace(/ \(default\)$/, '') }));
  if (step === 'textSize') {
    els.setupTitle.textContent = 'Text size';
    els.setupBody.replaceChildren(choices(optionsOf(els.setTextSize), String(s.textSize), (v) => {
      setSettings({ textSize: Number(v) });
      applyTextSize();
      renderSetup();
    }), sample());
  } else if (step === 'theme') {
    els.setupTitle.textContent = SETUP_NAMES.theme;
    els.setupBody.replaceChildren(choices(optionsOf(els.setTheme), s.theme, (v) => {
      setSettings({ theme: v });
      applyTheme();
      renderSetup();
    }), sample());
  } else if (step === 'menu') {
    els.setupTitle.textContent = 'Your menu';
    els.setupHelp.textContent = `Which sections get a button at the ${PHONE_LAYOUT.matches ? 'bottom' : 'top'}; the rest are under More. Change this later, or make your own menu, in Settings → Menu.`;
    // The bar as it will be: the setup covers the real one.
    const bar = el('div', 'setup-sample setup-bar');
    bar.setAttribute('aria-hidden', 'true');
    const { BAR, orderOf } = window.MENU;
    const ids = orderOf(s).filter((id) => PHONE_LAYOUT.matches || id !== 'home').slice(0, BAR);
    for (const row of [...ids.map((id) => els.moreMenu.querySelector(`[data-view="${id}"]`)), document.getElementById('tab-more')]) {
      const svg = row.querySelector('svg').cloneNode(true);
      svg.setAttribute('class', 'page-icon');
      const item = el('span', 'setup-bar-item');
      item.append(svg, el('span', '', row.id === 'tab-more' ? 'More' : row.querySelector('.more-label').textContent));
      bar.append(item);
    }
    els.setupBody.replaceChildren(choices([
      { value: 'beginner', name: 'Beginner', help: 'New to Thai: letters, first words and phrases, and a dictionary.' },
      { value: 'experienced', name: 'Experienced', help: 'You read some Thai: words, phrases, stories and your vocabulary.' },
    ], menuChoice(), (v) => {
      setSettings({ menu: v });
      applyMenu();
      renderSetup();
    }), bar);
  } else if (step === 'topics') {
    els.setupTitle.textContent = 'Slang and dialects';
    const hidden = s.hiddenTopics || [];
    const box = el('div', 'setup-choices');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-labelledby', 'setup-title');
    for (const g of TOPIC_GROUPS) {
      const b = el('button', 'setup-choice');
      b.type = 'button';
      b.setAttribute('role', 'checkbox');
      b.setAttribute('aria-checked', String(!hidden.includes(g.id)));
      b.append(el('span', 'setup-choice-mark'), el('span', 'setup-choice-text'));
      b.lastChild.append(el('span', 'setup-choice-name', g.name));
      b.addEventListener('click', () => {
        toggleHiddenTopic(g.id, b.getAttribute('aria-checked') !== 'true');
        renderSetup();
        els.setupBody.querySelectorAll('.setup-choice')[TOPIC_GROUPS.indexOf(g)]?.focus();
      });
      box.append(b);
    }
    els.setupBody.replaceChildren(box);
  } else {
    els.setupTitle.textContent = SETUP_NAMES.voice;
    const thai = !!thaiVoice;
    els.setupBody.replaceChildren(choices([
      { value: 'samples', name: 'Recorded (recommended)', help: `Natural voices, recorded for every word and story. Each clip downloads the first time it plays and stays on this device: a few MB for each topic you open, up to about ${fmtCount(setupAllMb())} MB if you use everything.` },
      { value: 'browser', name: "Your browser's voice", help: `Nothing to download, but Thai from a browser is often poor: flat tones, odd words, or an English voice reading it. ${thai ? 'Tap to check it sounds right.' : 'This browser has no Thai voice, so you may hear nothing.'}` },
    ], s.audioSource, (v) => {
      setSettings({ audioSource: v });
      renderSetup();
      previewVoice(v);
    }));
    // Both, whichever is picked, so the two can be heard side by side: two even buttons in a row, named
    // as the choices are (2026-12-03, the user: "make the play … buttons neater"; they were stacked,
    // of two widths).
    const plays = el('div', 'setup-plays');
    for (const [source, label, full] of [['samples', 'Recorded', 'Play a recording'], ['browser', 'Browser', "Play the browser's Thai"]]) {
      const play = el('button', 'ghost setup-play');
      play.type = 'button';
      play.setAttribute('aria-label', full);
      play.append(speakerIcon(), label);
      play.addEventListener('click', () => previewVoice(source));
      plays.append(play);
    }
    els.setupBody.append(plays);
  }
  els.setupBack.hidden = i === 0;
  els.setupNext.textContent = i === SETUP_STEPS.length - 1 ? 'Start' : `Next: ${SETUP_NAMES[SETUP_STEPS[i + 1]]}`; // where it goes (2026-12-16)
}

// Every clip's size, as Settings → Audio's Download all estimates it, to the 50 MB.
function setupAllMb() {
  const clips = ['th', 'en', 'sp', 'zh', 'yue', 'km'].reduce((n, lang) => n + Object.keys(sampleFiles[lang] || {}).length, 0);
  return Math.round((clips * AVG_CLIP_KB) / 1000 / 50) * 50;
}

// One clip of the voice picked, whatever's set: the recording (fetched alone) or the browser's Thai.
function previewVoice(source) {
  stopAudio();
  const file = sampleFiles.th[SETUP_SAY];
  if (source === 'samples' && file) playSample(`data/audio/${file}`, speedFor('th'));
  else ttsAndWait(SETUP_SAY, 'th');
}

export function stepSetup(by) {
  const i = (state.setupStep || 0) + by;
  if (i >= SETUP_STEPS.length) return finishSetup();
  state.setupStep = Math.max(0, i);
  renderSetup();
  els.setupSection.scrollIntoView?.({ block: 'start' });
  window.scrollTo(0, 0);
  els.setupTitle.focus?.({ preventScroll: true });
}

function finishSetup() {
  stopAudio();
  state.setupStep = 0;
  state.setupReached = 0;
  setPreferences({ setupDone: true });
  renderSetup();
  renderSettings();
  window.scrollTo(0, 0);
  const deck = currentScope();
  if (deck) preloadDeckAudio(deck); // held back till now
  // Topics left out on the Slang step: a reload applies them (the toast after it).
  if (applyTopicsIfChanged('All set')) return; // "You can change these any time in Settings" went (the user's call, 2026-12-03)
  toast('All set', { tone: 'good' });
}
