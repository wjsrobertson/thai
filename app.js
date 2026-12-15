import { letterSpelling, letterStep, schoolSpelling, vowelSpelling, isSpellable, consonantClass, syllableReading } from './spell.js';
import { toneBreakdown, tableTone, TABLE_COLUMNS, TONE_THAI, CLASS_NAMES, MARK_NAMES } from './tones.js';
import { KEDMANEE, sameThai, tidy, tidiedNote, firstWrong, clusters, keyHint, onCircle, keyPlace, TYPING_STAGES, stageKeys, stageFits, keyStrength, PHONE_ROWS, COMPUTER_ROWS, MESSAGING_SETS, typeable, TYPING_ALL, rowKeys } from './typing.js';
import { periodOf, timePhrase, timeEnglish } from './time.js';
import { APP_VERSION } from './version.js';
import * as Backup from './backup.js';
import * as Sync from './sync.js';
import * as Nostr from './nostr.js';

// Learn Thai — flashcard app
// Plain JS module, no build step. Loads decks from data/decks.json, schedules reviews with FSRS
// (see docs/review-design.md) and persists progress in localStorage.

const els = {
  stage: document.querySelector('.stage'),
  tabs: document.querySelectorAll('.tab[data-view]'), // not the phone's More (tabMore)
  deckButton: document.getElementById('deck-button'),
  deckButtonLabel: document.getElementById('deck-button-label'),
  deckButtonIcon: document.querySelector('#deck-button .deck-button-icon'),
  deckPickerTitle: document.getElementById('deck-picker-title'),
  deckPicker: document.getElementById('deck-picker'),
  deckPickerSearch: document.getElementById('deck-picker-search'),
  deckPickerTree: document.getElementById('deck-picker-tree'),
  reviewOnlyEmpty: document.getElementById('review-only-empty'),
  reviewOnlyEmptyTitle: document.querySelector('#review-only-empty .review-only-empty-title'),
  card: document.getElementById('card'),
  thai: document.getElementById('card-thai'),
  translit: document.getElementById('card-translit'),
  backThai: document.getElementById('card-back-thai'),
  english: document.getElementById('card-english'),
  note: document.getElementById('card-note'),
  cardSpell: document.getElementById('card-spell'),
  cardSpellFront: document.getElementById('card-spell-front'), // Thai → English only: the front is Thai
  speakButtons: document.querySelectorAll('.speak-btn'),
  autoBadges: document.querySelectorAll('.auto-badge'),
  flipButtons: document.querySelectorAll('#card .flip-btn'), // not Recall's, which share the look (.review-flip)
  posBadges: document.querySelectorAll('.stat-pos'),
  learnPills: document.getElementById('learn-pills'),
  typeBar: document.getElementById('type-bar'), // Type mode's box, in the answers' place
  typeField: document.getElementById('type-field'),
  typeBox: document.getElementById('type-box'),
  typeResult: document.getElementById('type-result'),
  typeCheck: document.getElementById('type-check'),
  typeHint: document.getElementById('type-hint'),
  prevBtn: document.getElementById('prev-btn'),
  nextBtn: document.getElementById('next-btn'),
  randomBtn: document.getElementById('random-btn'),
  orderButtons: document.querySelectorAll('.seg-btn[data-order]'),
  directionButtons: document.querySelectorAll('.seg-btn[data-direction]'),
  wordlistSection: document.getElementById('wordlist-section'),
  wordlistDeckName: document.getElementById('wordlist-deck-name'),
  wordtable: document.getElementById('wordtable'),
  dictSection: document.getElementById('dictionary-section'),
  dictSearch: document.getElementById('dict-search'),
  dictHead: document.getElementById('dict-head'),
  dictBack: document.getElementById('dict-back'),
  dictHeading: document.getElementById('dict-heading'),
  dictGrid: document.getElementById('dict-grid'),
  dictLangButtons: document.querySelectorAll('[data-dict-lang]'),
  alphaSection: document.getElementById('alphabet-section'),
  alphaHint: document.getElementById('alpha-hint'),
  alphaVowels: document.getElementById('alpha-vowels'),
  alphaTones: document.getElementById('alpha-tones'),
  // Tones, a page of its own (2026-12-14): Learn (alphaTones) and the quizzes.
  tonesSection: document.getElementById('tones-section'),
  tonesLearn: document.getElementById('tones-learn'),
  tonesQuiz: document.getElementById('tones-quiz'),
  toneDeckButton: document.getElementById('tone-deck-button'),
  toneDeckLabel: document.getElementById('tone-deck-label'),
  toneDeckMenu: document.getElementById('tone-deck-menu'),
  tonePageButtons: [...document.querySelectorAll('[data-tone-page]')],
  tlModes: document.getElementById('tl-modes'),
  tlScore: document.getElementById('tl-score'),
  tlPlay: document.getElementById('tl-play'),
  tlWave: document.getElementById('tl-wave'),
  tlTh: document.getElementById('tl-th'),
  tlTr: document.getElementById('tl-tr'),
  tlEn: document.getElementById('tl-en'),
  tlWhy: document.getElementById('tl-why'),
  tlAnswers: document.getElementById('tl-answers'),
  tlNext: document.getElementById('tl-next'),
  alphaGlyphs: document.getElementById('alpha-glyphs'),
  alphaSetMenu: document.getElementById('alpha-set-menu'),
  alphaTop: document.querySelector('.alpha-top'),
  alphaWrite: document.getElementById('alpha-write'),
  writeModeSwitch: document.getElementById('write-mode'),
  writeActions: document.querySelector('.write-actions'),
  writeCanvas: document.getElementById('write-canvas'),
  writeName: document.getElementById('write-name'),
  writeFeedback: document.getElementById('write-feedback'),
  alphaSetItems: document.querySelectorAll('[data-alpha-set]'),
  alphaGrid: document.getElementById('alpha-grid'),
  alphaPageButtons: document.querySelectorAll('[data-alpha-page]'),
  studyPageButtons: document.querySelectorAll('[data-study-page]'),
  storyPageButtons: [...document.querySelectorAll('[data-story-page]')], // Stories' Read | Listen | Build (2026-12-01)
  cardPic: document.getElementById('card-pic'),
  cardTone: document.getElementById('card-tone'),
  reviewPic: document.getElementById('review-pic'),
  dictEmpty: document.getElementById('dict-empty'),
  dictTable: document.getElementById('dict-table'),
  dictTableHead: document.getElementById('dict-table-head'),
  dictTableBody: document.getElementById('dict-table-body'),
  wordtableHead: document.getElementById('wordtable-head'),
  wordtableBody: document.getElementById('wordtable-body'),
  settingsSection: document.getElementById('settings-section'),
  settingsModal: document.getElementById('settings-modal'),
  settingsButton: document.getElementById('settings-button'),
  tabSettings: document.getElementById('tab-settings'), // a phone's, in the tab bar (back from More's list, 2026-10-14)
  tabMore: document.getElementById('tab-more'), // a phone's, hidden for now (index.html)
  moreMenu: document.getElementById('more-menu'), // its list
  moreItems: document.querySelectorAll('.more-item'),
  timeSection: document.getElementById('time-section'),
  typingSection: document.getElementById('typing-section'), // Typing (2026-12-09): its path, a round, a round's end
  tyKeysPage: document.getElementById('ty-keys-page'), // Keys (2026-12-10)
  typingPageButtons: [...document.querySelectorAll('[data-typing-page]')], // the bar's Type | Keys
  tyLesson: document.getElementById('ty-lesson'),
  tyDone: document.getElementById('ty-done'),
  tyLname: document.getElementById('ty-lname'),
  tyLcount: document.getElementById('ty-lcount'),
  tyBarfill: document.getElementById('ty-barfill'),
  tyCard: document.getElementById('ty-card'),
  tyWord: document.getElementById('ty-word'),
  tyTr: document.getElementById('ty-tr'),
  tyEn: document.getElementById('ty-en'),
  tyBox: document.getElementById('ty-box'),
  tyHint: document.getElementById('ty-hint'),
  tyStrip: document.getElementById('ty-strip'),
  tyKbd: document.getElementById('ty-kbd'),
  vocabSection: document.getElementById('vocab-section'),
  vocabHome: document.getElementById('vocab-home'),
  vocabTotal: document.getElementById('vocab-total'), // "You know 18 words
  vocabSources: document.getElementById('vocab-sources'),
  vocabChoose: document.getElementById('vocab-choose'),
  vocabRun: document.getElementById('vocab-run'),
  vocabDone: document.getElementById('vocab-done'),
  vocabRunName: document.getElementById('vocab-run-name'),
  vocabRunCount: document.getElementById('vocab-run-count'),
  vocabCard: document.getElementById('vocab-card'),
  vocabQ: document.getElementById('vocab-q'),
  vocabTh: document.getElementById('vocab-th'),
  vocabPlay: document.getElementById('vocab-play'),
  vocabActs: document.getElementById('vocab-acts'), // the bookmark, spell and ▶ under the meaning
  vocabTr: document.getElementById('vocab-tr'),
  vocabEn: document.getElementById('vocab-en'),
  vocabEnd: document.getElementById('vocab-end'),
  progressSection: document.getElementById('progress-section'),
  progressBody: document.getElementById('progress-body'),
  vocabLastText: document.getElementById('vocab-last-text'),
  vocabUndo: document.getElementById('vocab-undo'),
  vocabAnswers: document.getElementById('vocab-answers'),
  vocabNo: document.getElementById('vocab-no'),
  vocabYes: document.getElementById('vocab-yes'),
  setupSection: document.getElementById('setup-section'), // the first run's steps (renderSetup)
  setupTabs: document.getElementById('setup-tabs'),
  settingTopics: document.getElementById('setting-topics'),
  setupTitle: document.getElementById('setup-title'),
  setupHelp: document.getElementById('setup-help'),
  setupBody: document.getElementById('setup-body'),
  setupBack: document.getElementById('setup-back'),
  setupNext: document.getElementById('setup-next'),
  resetVocab: document.getElementById('reset-vocab'),
  timeClock: document.getElementById('time-clock'),
  timePrev: document.getElementById('time-prev'),
  timeNext: document.getElementById('time-next'),
  timeBand: document.getElementById('time-band'),
  timeTh: document.getElementById('time-th'),
  timeTr: document.getElementById('time-tr'),
  timeEn: document.getElementById('time-en'),
  timePlay: document.getElementById('time-play'),
  timePageButtons: document.querySelectorAll('[data-time-page]'),
  timeExplore: document.getElementById('time-explore'),
  timeQuiz: document.getElementById('time-quiz'),
  timeDirButtons: document.querySelectorAll('[data-time-dir]'),
  timeQClock: document.getElementById('time-q-clock'),
  timeQPrompt: document.getElementById('time-q-prompt'),
  timeQPlay: document.getElementById('time-q-play'),
  timeQReveal: document.getElementById('time-q-reveal'),
  timeAnswers: document.getElementById('time-answers'),
  setWaitAgain: document.getElementById('setting-wait-again'),
  setWaitHard: document.getElementById('setting-wait-hard'),
  setWaitEasy: document.getElementById('setting-wait-easy'),
  setRetention: document.getElementById('setting-retention'),
  reviewBy: document.getElementById('review-by'), // the picker's tabs and their line (hidden for Classifiers')
  pickerTabs: document.querySelectorAll('[data-picker-tab]'), // the picker's Topics | My Words (or My Phrases, My Stories)
  reviewByHelp: document.getElementById('review-by-help'),
  reviewOnlyAdd: document.getElementById('review-only-add'), // an empty list's Add words, on Cards
  addingBar: document.getElementById('adding-bar'), // the List page while adding words to a list
  addingName: document.getElementById('adding-name'),
  addingDone: document.getElementById('adding-done'),
  listActions: document.getElementById('list-actions'), // a list's Rename and Delete, on the List page
  listMove: document.getElementById('list-move'),
  listAdd: document.getElementById('list-add'),
  listReadAll: document.getElementById('list-read-all'),
  listRemove: document.getElementById('list-remove'),
  readAloud: document.getElementById('read-aloud'),
  wordlistSelect: document.getElementById('wordlist-select'),
  confirmInput: document.getElementById('confirm-input'),
  confirmChange: document.getElementById('confirm-change'), // an add's Change (confirmDialog's `change`)
  wordlistAddAll: document.getElementById('wordlist-add-all'),
  confirmModal: document.getElementById('confirm-modal'),
  wordModal: document.getElementById('word-modal'),
  moveModal: document.getElementById('move-modal'),
  moveTitle: document.getElementById('move-title'),
  moveDefault: document.getElementById('move-default'),
  moveLists: document.getElementById('move-lists'),
  wordModalTr: document.getElementById('word-modal-tr'),
  wordModalEn: document.getElementById('word-modal-en'),
  wordModalBody: document.getElementById('word-modal-body'),
  wordModalClose: document.getElementById('word-modal-close'),
  wordModalBack: document.getElementById('word-modal-back'),
  confirmTitle: document.getElementById('confirm-title'),
  confirmMessage: document.getElementById('confirm-message'),
  confirmOk: document.getElementById('confirm-ok'),
  confirmCancel: document.getElementById('confirm-cancel'),
  confirmAlt: document.getElementById('confirm-alt'),
  confirmCheckRow: document.getElementById('confirm-check-row'),
  confirmCheck: document.getElementById('confirm-check'),
  confirmCheckLabel: document.getElementById('confirm-check-label'),
  updateBar: document.getElementById('update-bar'),
  updateTitle: document.getElementById('update-title'),
  updateVersions: document.getElementById('update-versions'),
  updateNew: document.getElementById('update-new'),
  updateCurrent: document.getElementById('update-current'),
  toast: document.getElementById('toast'),
  updateReload: document.getElementById('update-reload'),
  updateHelp: document.getElementById('update-help'),
  updateCheck: document.getElementById('update-check'),
  updateReset: document.getElementById('update-reset'), // shown when an update couldn't be installed
  homeLink: document.getElementById('home-link'),
  review: document.getElementById('review'),
  reviewCard: document.getElementById('review-card'),
  reviewSpell: document.getElementById('review-spell'),
  reviewSpellBack: document.getElementById('review-spell-back'),
  reviewBackThai: document.getElementById('review-back-thai'),
  reviewPrompt: document.getElementById('review-prompt'),
  reviewSpeak: document.getElementById('review-speak'),
  reviewFlip: document.getElementById('review-flip'),
  reviewMain: document.getElementById('review-main'),
  reviewTranslit: document.getElementById('review-translit'),
  reviewNote: document.getElementById('review-note'),
  reviewGrades: document.getElementById('review-grades'),
  resetAll: document.getElementById('reset-all'),
  resetSettings: document.getElementById('reset-settings'),
  startOver: document.getElementById('start-over'),
  setMuted: document.getElementById('setting-muted'),
  setAudioSource: document.getElementById('setting-audio-source'),
  setWriteCheck: document.getElementById('setting-write-check'),
  writeCheckHelp: document.getElementById('setting-write-check-help'),
  audioSourceHelp: document.getElementById('setting-audio-source-help'),
  aboutRecordings: document.getElementById('about-recordings'),
  setThaiSpeed: document.getElementById('setting-thai-speed'),
  setSpelling: document.getElementById('setting-spelling'),
  setTheme: document.getElementById('setting-theme'),
  setThaiFont: document.getElementById('setting-thai-font'),
  setLayout: document.getElementById('setting-layout'),
  themeColorMeta: document.querySelector('meta[name="theme-color"]'),
  setTextSize: document.getElementById('setting-text-size'),
  setWordlistFirst: document.getElementById('setting-wordlist-first'),
  setListOrder: document.getElementById('setting-list-order'),
  setVocabPhraseOrder: document.getElementById('setting-vocab-phrase-order'),
  vocabPhrasePanel: document.getElementById('vocab-phrase-panel'),
  vocabPhrases: document.getElementById('vocab-phrases'),
  vocabPhrasesDone: document.getElementById('vocab-phrases-done'),
  vocabPhraseKinds: [...document.querySelectorAll('[data-phrase-kind]')],
  vocabPhraseHelp: document.getElementById('vocab-phrase-help'),
  vocabPhraseExpand: document.getElementById('vocab-phrase-expand'), // Expand all / Collapse all, by topic
  vocabPhraseAdd: document.getElementById('vocab-phrase-add'),
  vocabPhraseRows: document.getElementById('vocab-phrase-rows'),
  vocabPhraseMore: document.getElementById('vocab-phrase-more'),
  vocabPhraseSort: document.getElementById('vocab-phrase-sort'),
  vocabCheck: document.getElementById('vocab-check'), // Check new words' dialog (openVocabCheck)
  vocabCheckBody: document.getElementById('vocab-check-body'),
  vocabCheckCount: document.getElementById('vocab-check-count'), // One by one (openPhraseSort)
  vocabPhraseDoneToggle: document.getElementById('vocab-phrase-done-toggle'), // Show / Hide the ones gone through
  // Stories from your words (renderVocabStories, 2026-11-29), laid out as the phrases' list.
  // Classifiers (renderClf, 2026-11-29).
  clfSection: document.getElementById('clf-section'),
  clfPageButtons: [...document.querySelectorAll('[data-clf-page]')],
  clfExplore: document.getElementById('clf-explore'),
  clfList: document.getElementById('clf-list'),
  clfTitle: document.getElementById('clf-title'),
  clfActions: document.getElementById('clf-actions'),
  clfQuiz: document.getElementById('clf-quiz'),
  clfScore: document.getElementById('clf-score'),
  clfQEn: document.getElementById('clf-q-en'),
  clfQTh: document.getElementById('clf-q-th'),
  clfQPlay: document.getElementById('clf-q-play'),
  clfQReveal: document.getElementById('clf-q-reveal'),
  clfAnswers: document.getElementById('clf-answers'),
  vocabStoryPanel: document.getElementById('vocab-story-panel'),
  vocabStories: document.getElementById('vocab-stories'),
  vocabStoriesDone: document.getElementById('vocab-stories-done'),
  vocabStoryKinds: [...document.querySelectorAll('[data-story-kind]')],
  vocabStoryHelp: document.getElementById('vocab-story-help'),
  vocabStoryCheck: document.getElementById('vocab-story-check'),
  vocabStorySort: document.getElementById('vocab-story-sort'),
  vocabStoryAdd: document.getElementById('vocab-story-add'),
  vocabStoryRows: document.getElementById('vocab-story-rows'),
  vocabStoryMore: document.getElementById('vocab-story-more'),
  vocabStoryDoneToggle: document.getElementById('vocab-story-done-toggle'),
  phraseSort: document.getElementById('phrase-sort'),
  phraseSortTitle: document.getElementById('phrase-sort-title'),
  phraseSortCount: document.getElementById('phrase-sort-count'),
  psCard: document.getElementById('ps-card'),
  psChange: document.getElementById('ps-change'),
  psLastText: document.getElementById('ps-last-text'),
  psUndo: document.getElementById('ps-undo'),
  psAnswers: document.getElementById('ps-answers'),
  psNo: document.getElementById('ps-no'),
  psYes: document.getElementById('ps-yes'),
  setTopicWordGaps: document.getElementById('setting-topic-word-gaps'),
  setDevFeatures: document.getElementById('setting-dev-features'),
  setReadStoryTitles: document.getElementById('setting-read-story-titles'),
  setReadStoriesLoop: document.getElementById('setting-read-stories-loop'),
  installHelp: document.getElementById('install-help'),
  installActions: document.getElementById('install-actions'),
  installBtn: document.getElementById('install-btn'),
  offlineHelp: document.getElementById('offline-help'),
  wordlistAbout: document.getElementById('wordlist-about'),
  wordlistLetters: document.getElementById('wordlist-letters'),
  wordlistLetterGrid: document.getElementById('wordlist-letter-grid'),
  wordlistLettersHint: document.getElementById('wordlist-letters-hint'),
  readingSection: document.getElementById('reading-section'),
  readingLibrary: document.getElementById('reading-library'),
  readingList: document.getElementById('reading-list'),
  readingLibrary: document.getElementById('reading-library'),
  storyPractice: document.getElementById('story-practice'), // Listen and Build (renderStoryPractice)
  readingBarRight: document.getElementById('reading-bar-right'), // a topic's buttons on a wider screen
  readingRead: document.getElementById('reading-read'),
  moveDefaultLabel: document.getElementById('move-default-label'),
  wordlistSearch: document.getElementById('wordlist-search'),
  wordlistMore: document.getElementById('wordlist-more'),
  reader: document.getElementById('reader'),
  readerLines: document.getElementById('reader-lines'),
  readerTranslit: document.getElementById('reader-translit'),
  readerEnglish: document.getElementById('reader-english'),
  readerSpaces: document.getElementById('reader-spaces'),
  backupExport: document.getElementById('backup-export'),
  backupLoad: document.getElementById('backup-load'),
  backupFile: document.getElementById('backup-file'),
  backupUndo: document.getElementById('backup-undo'),
  syncJoin: document.getElementById('sync-join'),
  syncStatus: document.getElementById('sync-status'),
  syncStatusText: document.getElementById('sync-status-text'),
  syncNow: document.getElementById('sync-now'),
  syncShow: document.getElementById('sync-show'),
  syncModal: document.getElementById('sync-modal'),
  syncTitle: document.getElementById('sync-title'),
  syncShowPane: document.getElementById('sync-show-pane'),
  syncQr: document.getElementById('sync-qr'),
  syncWords: document.getElementById('sync-words'),
  syncJoinPane: document.getElementById('sync-join-pane'),
  syncCamera: document.getElementById('sync-camera'),
  syncVideo: document.getElementById('sync-video'),
  syncScan: document.getElementById('sync-scan'),
  syncScanNote: document.getElementById('sync-scan-note'),
  syncInput: document.getElementById('sync-input'),
  syncInputNote: document.getElementById('sync-input-note'),
  syncMirror: document.getElementById('sync-mirror'),
  syncSuggest: document.getElementById('sync-suggest'),
  syncUse: document.getElementById('sync-use'),
  backupLast: document.getElementById('backup-last'),
  offlineProgress: document.getElementById('offline-progress'),
  offlineDownload: document.getElementById('offline-download'),
  offlineDelete: document.getElementById('offline-delete'),
  setReadRepeats: document.getElementById('setting-read-repeats'),
  setReadPause: document.getElementById('setting-read-pause'),
  setReadEnglish: document.getElementById('setting-read-english'),
  setLearnPause: document.getElementById('setting-learn-pause'),
  setWrongPause: document.getElementById('setting-wrong-pause'),
  setTestOrder: document.getElementById('setting-test-order'),
  settingsSearch: document.getElementById('settings-search'),
  settingsBack: document.getElementById('settings-back'),
  aboutVersion: document.getElementById('about-version'),
  settingsTitle: document.getElementById('settings-modal-title'),
  settingsEmpty: document.getElementById('settings-empty'),
};

const STORAGE_KEY = 'learnthai:v1';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const DEFAULT_SETTINGS = {
  waitAgainMin: 10,               // Again: back after this many minutes (scheduleItem)
  waitHardDays: 1,                // Hard: a new word's first wait; later waits grow from it
  waitEasyDays: 3,                // Easy (FSRS Good): a new word's first wait; later waits grow from it
  retention: 0.9,                 // FSRS desired retention
  // confirmAddAll and confirmRemoveAll went (2026-12-03, the user's call): Add all and Remove all always
  // ask. A store's false is left there, unread, for an older version (docs/backup.md).
  muted: false,                   // Settings → Audio → Mute: no sound at all (isMuted)
  audioSource: 'samples',         // 'samples' (data/audio MP3s, TTS fallback) | 'browser' (always TTS); Thai and English
  thaiSpeed: 0.7,                 // playback speed multiplier for Thai audio (samples and TTS), 0.5–1 (1 until 2026-10-18)
  theme: 'dark',                  // Settings → Theme: dark | charcoal | light | night | black
  thaiFont: 'looped',             // Settings → Display → Thai font: 'looped' (Noto Looped Thai) | 'loopless' (Noto Sans Thai)
  layout: 'auto',                 // Settings → Display → Layout: 'auto' (by width) | 'mobile' | 'desktop' (applyLayout)
  spellingStyle: 'vowels',        // the spell-aloud buttons: 'vowels' (names, vowels whole) | 'letters' (names, as written) | 'school' (sounds)
  textSize: 1,                    // -2..2 steps (see TEXT_SCALES); Larger by default (0 until 2026-10-18)
  offlineAudio: false,            // user chose "Download all audio": keep every clip cached
  readRepeats: 2,                 // times Read all says each word (Settings → List; 1 until 2026-10-08)
  readPauseSec: 1.5,              // seconds of silence between words
  readSpeakEnglish: true,         // whether to speak English after Thai
  learnPauseMs: 1500,             // Recognition: pause after a right answer before the next card
  wrongPauseMs: 4000,             // Recognition: pause after a wrong one (its own setting since 2026-10-08; 3 s at first)
  testOrder: 'random',            // Test-mode card order: 'random' | 'deck' (the deck's own order)
  wordlistFirst: 'thai',          // the Topics page's first column: 'thai' | 'english' (Settings → List)
  listOrder: 'newest',            // your lists' words: 'newest' | 'oldest' added first (Settings → List; resolveListScope)
  vocabPhraseOrder: 'topic',      // Vocabulary's Phrases from your words: 'topic' | 'shortest' (Settings → Vocabulary)
  topicWordGaps: false,           // the Topics page: spaces between a phrase's words (Settings → List)
  // devFeatures went 2026-12-03 (nothing behind it) and came back 2026-12-15 (the user's call): Speaking's
  // mock-up in More shows only with it on. A store's old true (from before 2026-12-03) turns it on again.
  devFeatures: false,             // Settings → Update → Dev features: work in progress shows (applyDevFeatures)
  readStoryTitles: true,          // a story's Read says its English title first (Settings → Stories)
  readStoriesLoop: true,          // a story's Read starts again when it finishes (Settings → Stories)
  writeCheck: 'normal',           // Write → From memory: how sure the model must be, 'lenient' | 'normal' | 'strict' (WRITE_CHECK)
  hiddenTopics: [],               // TOPIC_GROUPS left out of the app (Settings → Display → Topics; the setup's Slang step)
};

const state = {
  decks: [],
  currentDeckId: null,       // the topic or list the section shows (List, Cards and Read): a scope id (resolveScope); the kind's own (kindScopes)
  kind: 'words',             // the section of List | Cards | Read showing, or last shown: 'words' | 'phrases' | 'stories' (STUDY_KINDS)
  kindScopes: {},            // each kind's choice, the current one's in currentDeckId too (prefs.scopes)
  kindAdding: {},            // each kind's addingTo, while another kind shows
  pickerFor: 'study',        // the topic picker was opened from 'study' (the Topics page), 'flashcards' or 'review'
  listCards: [],      // the topic's cards (with progress merged): the Topics page
  cards: [],          // Flashcards' cards: the same list By topic, every card on Everything (loadCards)
  flashScopeId: null, // the scope `cards` was built for: the topic's or list's id (or the Alphabet's)
  queue: [],          // ordered indices into `cards`
  pos: 0,             // index into queue
  randomAt: null,     // { queue, pos }: the card 🔀 drew, shown as "? / n" till ‹ › move on (goRandom)
  randomBag: null,    // { queue, left }: the places 🔀 hasn't drawn yet
  timeQuiz: null,     // Time's Quiz: { q, options, picked, dir, comebacks, seq, ahead: the next new time } (nextTimeQuestion)
  time: (() => { const d = new Date(); const at = Math.round((d.getHours() * 60 + d.getMinutes()) / 5) * 5 % 1440; return { h: Math.floor(at / 60), m: at % 60 }; })(), // Time's clock (renderTime): now, to the 5 minutes
  showingBack: false,
  section: 'words',  // whose cards the Cards engine holds: a kind ('words', 'phrases', 'stories'), or 'alphabet' on the Alphabet's Cards page (useSection)
  leftHome: false,    // been anywhere but Home since the app opened (markMore)
  view: 'home',       // 'home' | 'flashcards' (the Flashcards tab) | 'wordlist' (the Topics tab, once Wordlists). The Review tab ('today') became Flashcards' Review mode on 2026-10-08.
  dictLetter: null,   // the Dictionary's letter (ก…ฮ, or A…Z in English), or null for the grid (renderDictionary)
  dictLang: 'th',     // the Dictionary's way in: 'th' (ก–ฮ, Thai first) or 'en' (A–Z, English first); prefs.dictLang
  dictQuery: '',      // and its search box
  wordQuery: '',      // the List page's search (renderWordlist)
  wordShown: 25,      // and how many of its rows show (WORD_PAGE, Show more)
  wordFor: null,      // the scope those are for: another starts afresh (wordsFor)
  takenOut: new Set(), // words taken out of the list being added to, while adding (faded: renderWordlist)
  addedHere: new Set(), // words put in it on this visit, which aren't faded when taken out (setInTarget)
  readingId: null,    // the Reading page's open passage (renderReading), or null for the list. 'reading' is a view too, reached from Home.
  readingShown: 10,   // how many of the list's stories show (READING_PAGE more with each Show more)
  readingFor: null,   // the scope (and level) those were for: a new one starts them afresh
  orderMode: 'practice', // Flashcards' mode: 'practice' (Learn) | 'test' | 'review' | 'type' (Recognition, typed: 2026-10-19)
  direction: 'th-en', // 'th-en' (Thai on front, English on back) | 'en-th' (English on front, Thai on back) | 'listen' (the Thai's sound on front, as th-en behind)
  pickerOpen: false,
  pickerFilter: '',
  settingsOpen: false,
  moreOpen: false, // the phone's More list
  expandedCategories: new Set(), // open picker categories; reset to the current deck's on each open (openDeckPicker)
  expandedGroups: new Set(),     // same for deck groups, keyed `${category}::${group}`
  lastFocus: null,
  reading: { active: false, token: 0, currentKey: null },
  // A story's Read (readStories): running (active), the button it was started from (btn), where it's
  // got to (at: { ids, idx, line }), and, while a word's dialog has it paused, where to carry on
  // (paused: { btn, ids, idx, line }).
  storyReading: { active: false, token: 0, btn: null, at: null, paused: null },
  storyPractice: null, // Stories' Listen or Build run (practiceRun), or null
  relearn: new Map(),       // Recognition: card key -> relearning step (requeueRecognition)
  carry: [],                // Recognition: comebacks past the end of the pass, for the next one
  trail: [],                // Recognition and Type: the cards before, to swipe back to (streamBack)
  ahead: [],                // and those come back past, to retrace going on
  modeSnap: { practice: null, test: null, type: null }, // Browse's, Recognition's and Type's places while in another mode (snapMode)
  answerSeq: 0,             // Recognition and Type: bumped to cancel a pending move to the next card
  learnAnswers: new Map(),  // cardKey -> { pickedText, isCorrect, seedSeen }, or Type's { typed, right, note, at }, for this session
  cardIndex: new Map(),     // cardKey -> { card, deckIds } across all decks (see buildCardIndex)
  review: null,             // Review mode's stream while it runs (see enterReview)
  confirm: null,            // the open confirm dialog: { resolve, setting, lastFocus }
  moving: null,             // the open Change dialog (openMoveWords): { lastFocus }
  pickerOf: 'words',        // the kind the picker shows: 'words' | 'phrases' | 'stories' (openDeckPicker)
  pickerPane: 'topics',     // its tab: 'topics' | 'mine' (Topics | My Words, My Phrases or My Stories; renderPickerHead)
  addTo: null,              // the list the picker is choosing words for (Add words), or null
  addingTo: null,           // the list the List page's 🔁 are adding to from another topic or list (renderWordlist)
  vocabRun: null,           // Vocabulary's run while one is open: { id, src, history, thai, card } (startVocabRun)
  vocabPhrases: null,       // Phrases from your words while its list shows: 'known' | 'short' | 'short2' (renderVocabPhrases)
  vocabPhraseShown: 50,     // and how many of it show (VOCAB_PHRASE_PAGE more with each Show more), shortest first
  vocabPhraseOpen: new Set(), // by topic: the categories ('c:' + name) and topics ('t:' + id) open
  vocabPhraseShowDone: false, // the phrases gone through one by one shown too (store.phraseChoices)
  clfReading: { active: false, token: 0, thai: null }, // its List's Read all (readAllClf)
  clfQuiz: null,            // its Quiz (nextClfQuestion)
  toneQuiz: null,           // Tones' Read or Listen, the one last on (nextToneQuestion)
  vocabStories: null,       // Stories from your words while its list shows: 'ready' | 'almost' (renderVocabStories)
  vocabStoryShown: 20,      // how many of it show (VOCAB_STORY_PAGE more with each Show more)
  vocabStoryShowDone: false, // the stories already sorted shown too (store.storyChoices)
};

// ---------- storage ----------

// The parsed store is cached: progress is read on every card, and re-parsing thousands of items
// each time would add up. Another tab writing the store drops the cache (the storage event).
let storeCache = null;
let listsOfCache = null; // listsOf: each word's lists, rebuilt after any save
window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) storeCache = listsOfCache = null; });

function loadStore() {
  if (!storeCache) {
    try {
      storeCache = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      storeCache = {};
    }
  }
  return storeCache;
}

function saveStore(store) {
  storeCache = store;
  listsOfCache = null;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function getPreferences() {
  const store = loadStore();
  return store.prefs || { currentDeckId: null };
}

function setPreferences(prefs) {
  const store = loadStore();
  store.prefs = { ...(store.prefs || {}), ...prefs };
  saveStore(store);
}

function getSettings() {
  const store = loadStore();
  return { ...DEFAULT_SETTINGS, ...(store.settings || {}) };
}

// One-off moves of saved settings onto a new default. Settings are saved in full, so a save made
// before a default changed still holds the old one. Each step runs once per browser (recorded in
// store.settingsMigrations), so a value the user picks afterwards sticks.
const SETTINGS_MIGRATIONS = [
  // 2026-10-03: Test-mode pause default 3000 -> 1000 ms.
  ['pause-1000', (s) => (s.learnPauseMs === 3000 ? { learnPauseMs: 1000 } : null)],
  // 2026-10-05: Test-mode pause default 1000 -> 1500 ms. Runs after pause-1000, so 3000 ends at 1500.
  ['pause-1500', (s) => (s.learnPauseMs === 1000 ? { learnPauseMs: 1500 } : null)],
  // 2026-10-06: Review became manual by default (words you add); both automatic sources move to it.
  ['review-manual', (s) => (['started', 'current'].includes(s.newSource) ? { newSource: 'manual' } : null)],
  // 2026-10-06: the default spelling style became letter names (it was the school method).
  ['spelling-letters', (s) => (s.spellingStyle === 'school' ? { spellingStyle: 'letters' } : null)],
  // 2026-10-09: the default became letter names with whole vowels (เรียน: ร เรือ · สระเอีย · น หนู).
  ['spelling-vowels', (s) => (s.spellingStyle === 'letters' ? { spellingStyle: 'vowels' } : null)],
  // 2026-10-07: "Due reviews from: Current topic only" became Review → "By topic" (prefs.reviewBy),
  // which follows Wordlists and Flashcards' topic, group or category, and narrows new words too.
  ['review-by-topic', (s, store) => {
    if (s.reviewScope === 'current') store.prefs = { ...(store.prefs || {}), reviewBy: 'topic' };
    return null;
  }],
  // 2026-10-08: Read all says each word twice by default (it was once).
  ['read-repeats-2', (s) => (s.readRepeats === 1 ? { readRepeats: 2 } : null)],
  // 2026-10-18: Thai plays at 0.7× and text is a step larger (Larger) by default (the user's call).
  ['thai-speed-0.7', (s) => (s.thaiSpeed === 1 ? { thaiSpeed: 0.7 } : null)],
  ['text-size-larger', (s) => (s.textSize === 0 ? { textSize: 1 } : null)],
  // Tones left the Alphabet for a page of its own (2026-12-14, the user's call), its marks in Symbols: an
  // Alphabet left on Tones opens on Symbols. Only this device's prefs; no setting changes.
  ['tones-own-page', (s, store) => {
    if (store.prefs?.alphaSet === 'tones') store.prefs = { ...store.prefs, alphaSet: 'symbols' };
    return null;
  }],
];

function migrateSettings() {
  const store = loadStore();
  const done = new Set(store.settingsMigrations || []);
  for (const [id, step] of SETTINGS_MIGRATIONS) {
    if (done.has(id)) continue;
    const patch = store.settings && step(store.settings, store); // a step may also set store.prefs
    if (patch) store.settings = { ...store.settings, ...patch };
    done.add(id);
  }
  store.settingsMigrations = [...done];
  saveStore(store);
}

function setSettings(patch) {
  const store = loadStore();
  store.settings = { ...DEFAULT_SETTINGS, ...(store.settings || {}), ...patch };
  saveStore(store);
}

// ---------- review items & FSRS ----------
// Progress is kept per item: one card (by cardKey) in one direction, 'th-en' (see the Thai,
// recall the meaning) or 'en-th' (see the English, produce the Thai). Items live in store.items,
// global across decks, so a word that appears in several decks is learned once.
// Item fields: s stability (days), d difficulty (1–10), due, last (ms), reps, lapses,
// mc / mcOk (multiple-choice answers / was the last one right), rc (recall answers),
// u (th-en only: the en-th item is unlocked).
// Scheduling is FSRS-5 with its default parameters (see docs/review-design.md), plus three
// changes made 2026-10-06 because the defaults felt far too long for a beginner (scheduleItem,
// gradeItem):
//  - Hard means "only just": the next gap is at most 1.2× the last one, and at least a day longer.
//  - A correct multiple-choice answer counted as Hard (recognition is weaker evidence than recall)
//    till 2026-12-02; now Good, but a new item's first wait is Settings' Recognised (scheduleItem).
//  - Answers repeated on the same study day don't lengthen the gap; only the first one each day
//    does. Misses on the same day still shorten it.

const FSRS_W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const FSRS_DECAY = -0.5;
const FSRS_FACTOR = 19 / 81;             // with DECAY, makes retrievability 90% after S days
const DAY_ROLLOVER_HOURS = 4;            // a study day runs 4 am to 4 am, so late-night reviews count for that day

const itemKeyOf = (key, dir) => `${key}##${dir}`;
const splitItemKey = (itemKey) => itemKey.split('##');

function getItem(itemKey) {
  return loadStore().items?.[itemKey] || null;
}

const fsrsR = (days, s) => Math.pow(1 + FSRS_FACTOR * days / s, FSRS_DECAY);   // retrievability
const fsrsInterval = (s, retention) => (s / FSRS_FACTOR) * (Math.pow(retention, 1 / FSRS_DECAY) - 1);
const fsrsClampD = (d) => Math.min(10, Math.max(1, d));
const fsrsInitD = (g) => fsrsClampD(FSRS_W[4] - Math.exp(FSRS_W[5] * (g - 1)) + 1);

function fsrsNextD(d, g) {
  const damped = d - FSRS_W[6] * (g - 3) * (10 - d) / 9;
  return fsrsClampD(FSRS_W[7] * fsrsInitD(4) + (1 - FSRS_W[7]) * damped);   // mean reversion
}

function fsrsRecallS(d, s, r, g) {
  const hard = g === 2 ? FSRS_W[15] : 1;
  const easy = g === 4 ? FSRS_W[16] : 1;
  return s * (Math.exp(FSRS_W[8]) * (11 - d) * Math.pow(s, -FSRS_W[9]) * (Math.exp(FSRS_W[10] * (1 - r)) - 1) * hard * easy + 1);
}

function fsrsForgetS(d, s, r) {
  return Math.min(s, FSRS_W[11] * Math.pow(d, -FSRS_W[12]) * (Math.pow(s + 1, FSRS_W[13]) - 1) * Math.exp(FSRS_W[14] * (1 - r)));
}

// The item after grading it g (1 Again, 2 Hard, 3 Good, 4 Easy) at `now`. Pure: doesn't save.
// `mc`: a multiple-choice answer (Recognition; Type's Listen). A correct one is Good, but a new item's
// first wait is Settings' Recognised (waitHardDays, 1 day), so the first check is the next day; on the
// same day it leaves the item as it was. Till 2026-12-02 it was Hard, which caps each gap at 1.2× the
// last: a letter right every time it came up took 17 reviews and 4½ months to be solid (Progress). The
// user: "4.5 months is way too long", "why does it count as hard at all? it is ridiculous". As Good:
// waits of 1 → 4 → 14 → 43 days, solid after 4 right answers on 4 days (day 19). The same-day rule kept
// (the user: "count as good, keep the same-day rule").
function scheduleItem(prev, grade, now, { mc = false } = {}) {
  const it = { ...(prev || {}) };
  const retention = getSettings().retention;
  const g = grade;
  if (it.s == null) {
    // A new item: Hard and Easy (FSRS Good) start from Settings → Review's first waits, as the
    // stability whose interval is that many days; FSRS grows it from there. Others: FSRS's own.
    // A right pick in Recognition starts from the Recognised wait (waitHardDays), as when it was Hard.
    const first = mc && g > 1 ? getSettings().waitHardDays : { 2: getSettings().waitHardDays, 3: getSettings().waitEasyDays }[g];
    it.s = first ? first / fsrsInterval(1, retention) : FSRS_W[g - 1];
    it.d = fsrsInitD(g);
  } else {
    const days = Math.max(0, (now - it.last) / DAY);
    const sameDay = dayKey(now) === dayKey(it.last);
    if (sameDay && mc && grade > 1) {
      it.reps = (it.reps || 0) + 1; // a correct multiple-choice repeat on the same day: no change
      return it;
    }
    const d = it.d;
    it.d = fsrsNextD(d, g);
    if (sameDay) {
      // Same study day: FSRS's short-term update, but never upwards, so repeating a word (another
      // Test round, a requeue) doesn't push it further out. Misses and Hard still shorten it.
      it.s *= Math.min(1, Math.exp(FSRS_W[17] * (g - 3 + FSRS_W[18])));
    } else if (g === 1) {
      it.s = fsrsForgetS(d, it.s, fsrsR(days, it.s));
      it.lapses = (it.lapses || 0) + 1;
    } else {
      it.s = fsrsRecallS(d, it.s, fsrsR(days, it.s), g);
    }
    if (g === 2) {
      // Hard: at most 1.2× the last gap, and at least a day more than it. The last gap is the one
      // the item was given, or the time since its last review if that's longer (reviewed late).
      const gap = Math.max(days, (prev.due - prev.last) / DAY || 0);
      const cap = Math.max(Math.round(gap) + 1, Math.round(gap * 1.2));
      it.s = Math.min(it.s, cap / fsrsInterval(1, retention)); // the stability whose interval is `cap`
    }
  }
  it.s = Math.max(0.01, Math.round(it.s * 1000) / 1000);
  it.d = Math.round(it.d * 1000) / 1000;
  const interval = Math.max(1, Math.round(fsrsInterval(it.s, retention)));
  it.due = g === 1 ? now + getSettings().waitAgainMin * MINUTE : now + interval * DAY; // Again: Settings → Review
  it.last = now;
  it.reps = (it.reps || 0) + 1;
  return it;
}

// Grade an item and save it. mode: 'mc' (multiple choice) or 'recall'. deckId: where the card was
// met, for the per-deck new-card count.
function gradeItem(key, dir, g, { mode = 'recall', deckId = null, now = Date.now() } = {}) {
  const itemKey = itemKeyOf(key, dir);
  const prev = getItem(itemKey);
  const it = scheduleItem(prev, g, now, { mc: mode === 'mc' });
  if (mode === 'mc') {
    it.mc = (it.mc || 0) + 1;
    it.mcOk = g > 1;
  } else {
    it.rc = (it.rc || 0) + 1;
  }
  // A word's en-th item unlocks once its meaning has been recalled after a gap of a day or more.
  if (dir === 'th-en' && g > 1 && prev?.last && now - prev.last >= 0.9 * DAY) it.u = 1;
  // For Progress (2026-12-01): the last 8 answers, right (1) or not (0), for Words that keep slipping;
  // when it first became solid (PROGRESS_SOLID days), for Words known over time.
  it.h = ((prev?.h || '') + (g > 1 ? '1' : '0')).slice(-8);
  // Every wrong answer (2026-12-07): lapses count only a miss after a day or more away, so the Tones
  // card showed 100% for tones the user had got wrong on the day (the user: "the tones show up at
  // 100% each - although I got some wrong"). Items from before start from their best guess.
  it.miss = itemMisses(prev || {}) + (g > 1 ? 0 : 1);
  if (!it.solidAt && (it.s || 0) >= PROGRESS_SOLID) it.solidAt = now;
  const store = loadStore();
  (store.items ||= {})[itemKey] = it;
  const day = dayLog(store, now);
  day.g = (day.g || 0) + 1;
  if (g > 1) day.ok = (day.ok || 0) + 1;
  if (prev?.last && now - prev.last >= 7 * DAY) { // remembered after a week away (Progress)
    day.aw = (day.aw || 0) + 1;
    if (g > 1) day.awok = (day.awok || 0) + 1;
  }
  if (!prev) {
    day.n = (day.n || 0) + 1;
    if (deckId) (day.nd ||= {})[deckId] = (day.nd?.[deckId] || 0) + 1;
  }
  if (key.startsWith('abc:tones:')) { // each tone's answers by day (2026-12-13), for Progress's last 4 weeks
    const card = state.cardIndex.get(key)?.card;
    if (card) {
      const tone = toneOfTranslit(card.translit);
      day.tn ||= {};
      day.tn[tone] = (day.tn[tone] || 0) + 1;
      if (g > 1) day.tn[`${tone}ok`] = (day.tn[`${tone}ok`] || 0) + 1;
    }
  }
  saveStore(store);
  return it;
}

// An item's wrong answers. Items graded before `miss` was kept (2026-12-07): the more of its lapses
// and the misses among its last 8 answers, the closest guess the store allows.
function itemMisses(it) {
  return it.miss ?? Math.max(it.lapses || 0, (it.h || '').split('0').length - 1);
}

// Study days: 4 am to 4 am local time.
function dayKey(ts = Date.now()) {
  const d = new Date(ts - DAY_ROLLOVER_HOURS * HOUR);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function endOfStudyDay(ts = Date.now()) {
  const d = new Date(ts - DAY_ROLLOVER_HOURS * HOUR);
  d.setHours(0, 0, 0, 0);
  return d.getTime() + DAY + DAY_ROLLOVER_HOURS * HOUR;
}

// Today's counters in store.daily (g gradings, ok correct, n new items, nd new per deck; rv, due
// reviews done, until Review's daily maximum went on 2026-10-08). Keeps the last 400 days (60 till
// 2026-12-01, when Progress's streak and calendar came). Progress's own (bumpDay, noteStudyTime):
// aw/awok gradings a week or more after the last and those right, v Vocabulary answers, qt/qtok and
// qc/qcok Time's and Classifiers' quiz answers and those right, wr/wrok Write's checks (wa, w and
// one wok for the two of them till 2026-12-13: dayAway, dayWrite), sr stories read,
// t seconds by part ({ cards, vocab, stories, quiz, write, other }), tn the Tones flashcards' answers by
// tone and those right ({ low, lowok, … }, from 2026-12-13), tq and tl the same for Tones' Read and Listen quizzes
// (from 2026-12-14).
function dayLog(store, now = Date.now()) {
  store.daily ||= {};
  const key = dayKey(now);
  if (!store.daily[key]) {
    store.daily[key] = {};
    const keys = Object.keys(store.daily);
    for (const old of keys.slice(0, Math.max(0, keys.length - 400))) delete store.daily[old];
  }
  return store.daily[key];
}

// One-off (2026-10-05): per-deck Leitner progress becomes th-en items. Box → rough stability; due
// dates are kept. Cards already reviewed skip multiple choice (rc: 1); box 2+ unlocks en-th.
function migrateLeitnerToItems() {
  const store = loadStore();
  const done = new Set(store.settingsMigrations || []);
  if (done.has('fsrs-items')) return;
  const items = store.items || {};
  const stabilityForBox = [0, 1, 3, 7, 14, 30];
  const now = Date.now();
  for (const prog of Object.values(store.decks || {})) {
    for (const [key, p] of Object.entries(prog?.cards || {})) {
      if (!p || !(p.seen > 0)) continue;
      const itemKey = itemKeyOf(key, 'th-en');
      const s = stabilityForBox[clamp(p.box || 1, 1, 5)];
      if (items[itemKey] && items[itemKey].s >= s) continue; // the same card may be further on in another deck
      items[itemKey] = { s, d: 5, due: p.dueAt || now, last: p.lastSeen || now, reps: p.seen, lapses: 0, rc: 1, ...(p.box >= 2 ? { u: 1 } : {}) };
    }
  }
  store.items = items;
  delete store.decks;
  done.add('fsrs-items');
  store.settingsMigrations = [...done];
  saveStore(store);
}

// Where card keys that have gone went (2026-12-03, docs/backup.md step 1; the user's call: saved
// progress and backups must survive any change, CLAUDE.md). A card's key is its Thai and English, and
// the English is edited often; data/card-history.json (tools/card_history.py, checked by
// audit_decks.py and the commit hook) records each old key's new one, or null for a card removed.
// Everything saved under an old key moves to the card's key now, on every start: a file loaded from
// an old backup is caught up the same way. It replaced the one-off CARD_RENAMES of 2026-10-13, whose
// 278 renames are the file's first entries; 61 more (renames from then until now) brought back what
// was saved under them.
let cardHistory = {};
async function loadCardHistory() {
  try {
    const res = await fetch('data/card-history.json', { cache: 'no-cache' });
    if (res.ok) cardHistory = await res.json();
  } catch {
    // none: nothing moves this time; the next start tries again
  }
}

// A key's card now: itself if it's not in the history; the end of its chain (a card renamed twice goes
// the whole way); null if the card was removed, or the chain ends at a card this version doesn't have.
function cardKeyNow(key) {
  const seen = new Set();
  let k = key;
  while (cardHistory[k] && !seen.has(k)) {
    seen.add(k);
    k = cardHistory[k].to;
    if (k == null) return null;
  }
  return state.cardIndex.has(k) ? k : null;
}

// The newer of two copies of one item: reviewed later, or on a tie answered more (docs/backup.md's
// merge rule, the same for two old keys merged into one card as for two devices later).
const newerItem = (a, b) => ((a.last || 0) - (b.last || 0) || (a.reps || 0) - (b.reps || 0)) > 0;

function followCardHistory() {
  const store = loadStore();
  let changed = false;
  // A removed card's things stay under its old key, unused, in case it comes back.
  const moved = (key) => {
    if (!(key in cardHistory)) return key;
    const to = cardKeyNow(key);
    if (!to || to === key) return key;
    changed = true;
    return to;
  };
  const items = store.items || {};
  for (const [itemKey, it] of Object.entries(items)) {
    const [key, dir] = splitItemKey(itemKey);
    const to = moved(key);
    if (to === key) continue;
    const toItem = itemKeyOf(to, dir);
    if (!items[toItem] || newerItem(it, items[toItem])) items[toItem] = it;
    delete items[itemKey];
  }
  const words = store.reviewWords || {}; // the old Cards words (kept since the lists, migrateLists)
  for (const [key, at] of Object.entries(words)) {
    const to = moved(key);
    if (to === key) continue;
    words[to] = Math.min(at, words[to] ?? at);
    delete words[key];
  }
  const keyList = (keys) => [...new Set(keys.map(moved))]; // in order, a merged card once
  for (const l of store.lists || []) l.words = keyList(l.words || []);
  for (const t of Object.values(store.trySets || {})) if (t.keys) t.keys = keyList(t.keys);
  for (const name of ['wordChoices', 'phraseChoices']) { // Vocabulary's sorted words and phrases
    const choices = store[name] || {};
    for (const [key, v] of Object.entries(choices)) {
      const to = moved(key);
      if (to === key) continue;
      if (!(to in choices)) choices[to] = v;
      delete choices[key];
    }
  }
  if (changed) saveStore(store);
}

// Smooth scrolling, unless the device asks for reduced motion (2026-10-13), or the E-ink theme's on
// (2026-12-03: on e-ink each frame of a move is a refresh that leaves a ghost; docs/eink-theme.md).
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
const EINK = () => document.documentElement.dataset.theme === 'eink';
const STILL = () => REDUCED_MOTION.matches || EINK();
const SCROLL_BEHAVIOR = () => (STILL() ? 'auto' : 'smooth');

// iOS Safari applies :active (the pressed tint, styles.css) only on pages with a touchstart listener.
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------- Settings' buttons: an icon each (2026-12-03, the user: "all buttons of that sort in
// settings should have an icon and be tidy") ----------
// A button names its icon in data-icon; decorateButtons puts the icon in front and its words in a
// span, which buttonLabel changes later (so a new label keeps the icon, or swaps it).
const BUTTON_ICONS = {
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  trash: 'M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6',
  stop: 'M6 6h12v12H6z',
  refresh: 'M23 4v6h-6M20.49 15a9 9 0 1 1-2.12-9.36L23 10',
  restart: 'M18.36 6.64a9 9 0 1 1-12.73 0M12 2v10',
  reset: 'M1 4v6h6M3.51 15a9 9 0 1 0 2.13-9.36L1 10',
  install: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 6v8M9 11l3 3 3-3M11 18h2',
  undo: 'M3 7v6h6M21 17a9 9 0 0 0-15-6.7L3 13',
  sync: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
};
function buttonIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'page-icon btn-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', BUTTON_ICONS[name] || '');
  svg.append(path);
  return svg;
}
function decorateButtons(root = document) {
  for (const b of root.querySelectorAll('button[data-icon]')) {
    if (b.querySelector('.btn-label')) continue;
    const label = Object.assign(document.createElement('span'), { className: 'btn-label', textContent: b.textContent.trim() });
    b.replaceChildren(buttonIcon(b.dataset.icon), label);
  }
}
function buttonLabel(b, text, icon = null) {
  if (!b.querySelector('.btn-label')) decorateButtons(b.parentElement || document);
  const label = b.querySelector('.btn-label');
  if (label) label.textContent = text;
  else b.textContent = text;
  if (icon && icon !== b.dataset.icon) {
    b.dataset.icon = icon;
    b.querySelector('.btn-icon')?.replaceWith(buttonIcon(icon));
  }
}

// ---------- data loading ----------

// Topics a learner can leave out (2026-12-03, the user's call: some "may not want to see Swearing /
// Slang / Isan / Northern or other dialects"; Settings → Display → Topics, and the setup's Slang step).
// Left out as the decks load (shownDecks), so no page has them: the topic picker, Everything, the
// Dictionary, Vocabulary, Stories. A story goes too if it uses a word only a left-out topic has. Their
// progress and list entries stay saved (a list skips a card it can't find), back when they're ticked
// again. A change applies by a reload, as caches all over are built from the decks once.
const TOPIC_GROUPS = [
  { id: 'swearing', name: 'Swearing and insults', is: (d) => d.category === 'Slang & Swearing' && d.group === 'Swearing & Insults' },
  { id: 'slang', name: 'Slang', is: (d) => d.category === 'Slang & Swearing' && d.group !== 'Swearing & Insults' },
  { id: 'isan', name: 'Isan (north-east)', is: (d) => d.category === 'Isan Thai' },
  { id: 'northern', name: 'Northern Thai', is: (d) => d.category === 'Northern Thai' },
  { id: 'southern', name: 'Southern Thai', is: (d) => d.category === 'Southern Thai' },
];
let allDecks = [];       // every topic and story, as loaded; state.decks is those shown
let topicsApplied = '';  // the hidden groups the decks were filtered by, to tell a change

function shownDecks(all, hidden) {
  const groups = TOPIC_GROUPS.filter((g) => hidden.includes(g.id));
  if (!groups.length) return all;
  const hiddenIds = new Set(all.filter((d) => !d.passage && groups.some((g) => g.is(d))).map((d) => d.id));
  const shownKeys = new Set();
  const hiddenKeys = new Set();
  for (const d of all) if (!d.passage) for (const c of d.cards) (hiddenIds.has(d.id) ? hiddenKeys : shownKeys).add(`${c.thai}::${c.english}`);
  const onlyHidden = (c) => { const k = `${c.thai}::${c.english}`; return hiddenKeys.has(k) && !shownKeys.has(k); };
  return all.filter((d) => !hiddenIds.has(d.id) && !(d.passage && d.cards.some(onlyHidden)));
}

// The hidden groups saved differ from those the decks were filtered by: reload to apply them.
function applyTopicsIfChanged(message = 'Topics updated') {
  if ([...(getSettings().hiddenTopics || [])].sort().join(',') === topicsApplied) return false;
  try { sessionStorage.setItem('learnthai:toast', message); } catch { /* no toast then */ }
  location.reload();
  return true;
}

function toggleHiddenTopic(id, shown) {
  const hidden = new Set(getSettings().hiddenTopics || []);
  if (shown) hidden.delete(id);
  else hidden.add(id);
  setSettings({ hiddenTopics: TOPIC_GROUPS.map((g) => g.id).filter((g) => hidden.has(g)) });
}

// Settings → Display → Topics: a box a group, ticked when shown.
function renderTopicBoxes() {
  const hidden = getSettings().hiddenTopics || [];
  els.settingTopics.replaceChildren(...TOPIC_GROUPS.map((g) => {
    const label = Object.assign(document.createElement('label'), { className: 'topic-box' });
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !hidden.includes(g.id) });
    box.addEventListener('change', () => toggleHiddenTopic(g.id, box.checked));
    label.append(box, g.name);
    return label;
  }));
}

async function loadDecks() {
  // Each data file asks the server whether it's changed (no-cache): a page not under the service worker
  // (a hard reload) otherwise got the browser's own copy, which Firefox keeps a while for a server that
  // gives no cache headers (2026-12-02, the user on localhost: 1.0.468's code with 29 November's
  // classifiers.json, so no classifiers in the word dialog). Under the worker its copy is used anyway.
  const res = await fetch('data/decks.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Failed to load decks: ${res.status}`);
  const data = await res.json();
  return data.decks;
}

// Built by tools/gen_audio.py. If it's missing, everything just uses browser TTS.
async function loadAudioManifest() {
  const files = { th: {}, en: {}, sp: {} };   // sp: spelling parts (tools/spelling.mjs)
  try {
    const res = await fetch('data/audio/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return files;
    const m = await res.json();
    for (const lang of Object.keys(files)) files[lang] = m[lang]?.files || {};
  } catch {
    // fall through with empty maps
  }
  return files;
}

// What a card's Thai sound is filed under: its `say` when it has one (a letter, read by its name: ก
// is กอ ไก่), else its Thai. gen_audio keys both, so a plain card with the same Thai (ณ "at") keeps
// its own reading (2026-10-12).
const cardSay = (card) => card.say || card.thai;

function cardKey(card) {
  // The Alphabet's letters have their own progress (the user's call, 2026-10-14), apart from the
  // same letters' cards in Thai Script's topics: abc:ก.
  // A Tones fact card (toneFactDecks) is keyed by what it asks, not its example: abc:tf-rule:M-live.
  if (card.alpha) return card.alphaSet === 'consonants' ? `abc:${card.thai}` : `abc:${card.alphaSet}:${card.fact || card.thai}`;
  // Stable id per card; thai+english is unique enough for hand-curated decks.
  return `${card.thai}::${card.english}`;
}

// Deck mode's view of progress: each card with its item in the current direction.
function mergeProgressIntoCards(deckCards) {
  const items = loadStore().items || {};
  return deckCards.map((c) => {
    const key = cardKey(c);
    const it = items[itemKeyOf(key, state.direction)];
    // dueAt 0 = never answered (always eligible).
    return { ...c, key, seen: it?.reps || 0, dueAt: it ? it.due : 0 };
  });
}

// cardKey -> { card, deckIds }: Today's review works across all decks.
function buildCardIndex() {
  state.cardIndex = new Map();
  for (const d of state.decks) {
    for (const c of d.cards) {
      const key = cardKey(c);
      if (!state.cardIndex.has(key)) state.cardIndex.set(key, { card: c, deckIds: [] });
      state.cardIndex.get(key).deckIds.push(d.id);
    }
  }
  for (const scope of Object.values(alphaSets)) for (const c of scope.cards) state.cardIndex.set(cardKey(c), { card: c, deckIds: [scope.id] });
}

// ---------- queue building ----------

function buildQueue(cards) {
  const all = cards.map((_, i) => i);
  // Learn: list order.
  if (state.orderMode === 'practice') return all;
  // Test: every card once per round, in Settings → Flashcards → Card order: list order, or random
  // with new words (never answered in this direction, e.g. just added to Review) first, shuffled
  // among themselves (the user's request, 2026-10-07). Smart order, which put due cards first and
  // weighted the rest by stability, went on 2026-10-08: spacing is Review mode's job.
  if (getSettings().testOrder === 'deck') return all;
  const isNew = (i) => cards[i].dueAt === 0;
  const queue = shuffled(all);
  const order = [...queue.filter(isNew), ...queue.filter((i) => !isNew(i))];
  return cards[0]?.alphaSet === 'tones' ? spreadTones(order, { tone: (i) => toneOfTranslit(cards[i].translit) }) : order;
}

// ---------- what Cards goes through: every word in its scope ----------
// Since 2026-10-20 (the lists spike), every word of the topic, list or Everything. From 2026-10-07
// it was only the words you'd added with 🔁, with a message to add some when there were none.

// Which words those are, as a string, to tell when they've changed: only a list's can.
function reviewOnlySignature() {
  const scope = flashScope();
  return scope?.kind === 'list' || scope?.kind === 'stories' ? `${scope.id}\n${scope.cards.map(cardKey).join('\n')}` : scope?.id || '';
}

// The Cards queue: indices into state.cards, the scope's words (Recognition's answer choices come
// from them too).
function buildFlashcardQueue() {
  state.reviewOnlySig = reviewOnlySignature();
  return buildQueue(state.cards);
}

// An empty list: a message in place of the card (the stage's .review-only-none hides it), with Add
// words. Called from renderCard, so it follows every queue change.
function renderReviewOnly() {
  const empty = !!state.flashScopeId && state.queue.length === 0;
  els.reviewOnlyEmpty.hidden = !empty;
  els.stage.classList.toggle('review-only-none', empty);
  const noun = kindNoun(scopeKind(flashScope())); // a phrase list's: phrases (2026-11-22)
  els.reviewOnlyAdd.parentElement.hidden = false;
  if (empty) els.reviewOnlyEmptyTitle.textContent = `'${flashScope()?.name || 'This list'}' has no ${noun} yet`;
  if (empty) {
    els.reviewOnlyAdd.textContent = `Add ${noun}`;
    els.reviewOnlyAdd.nextElementSibling.textContent = `Choose ${noun} from a topic or another of your lists`;
  }
}

// After a list changes. Away from Cards there's nothing to do: coming back rebuilds the queue if the
// list it shows changed (setView). On Cards (the word dialog opened over it) the queue is rebuilt at
// once, around the card on screen if it's still in.
function syncReviewOnly() {
  if (!state.flashScopeId || state.view !== 'flashcards' || reviewOnlySignature() === state.reviewOnlySig) {
    renderReviewOnly();
    return;
  }
  const c = currentCard();
  loadCards();
  const queue = buildFlashcardQueue();
  let at = c ? queue.findIndex((i) => state.cards[i].key === c.key) : -1;
  if (at > 0 && answeringMode()) {
    queue.unshift(...queue.splice(at, 1)); // a shuffled round: start it with this card
    at = 0;
  }
  state.queue = queue;
  state.pos = Math.max(at, 0);
  if (at >= 0) {
    updateStats(); // same card: just the "n / total"
    renderReviewOnly();
  } else {
    renderCard();
  }
}

function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- rendering ----------

function currentCard() {
  if (state.queue.length === 0) return null;
  const idx = state.queue[state.pos];
  return state.cards[idx];
}

// The card's front text on a fixed-size card: a long Thai phrase on a small screen (or a large Text
// size) can overflow it, so shrink it a step at a time, down to 70%, until it fits. Ordinary words
// keep the full size. Runs after renderCard, on coming to Flashcards, on resize and on a Text size
// change. (Review's card grows, so it doesn't need it.)
// The front's big text on Flashcards' card and Review's, and Flashcards' back.
function fitCardText() {
  fitPills();
  sizeCards();
  fitText(els.thai);
  if (els.reviewPrompt) fitText(els.reviewPrompt);
  fitBack(els.english);
  fitBack(els.reviewMain);
}

// On a phone the card takes the height the page leaves it: from under the controls down to the tab
// bar, less what's under the card (Recognition's answers, the ‹ › buttons, Recall's grades), so the
// whole page fits the screen at any text size (2026-10-12, the user's choice). It was a share of
// the screen's height, growing with the text size: at Larger and Largest the buttons went under the
// tab bar, and on an iPhone SE in Safari even at Default. The text then fits the card (fitText,
// fitBack). Below CARD_MIN_H the page scrolls instead.
// Whether the phone's layout is showing: Settings → Display → Layout (2026-12-05, the user's request),
// Auto being the width, as mobile.css's <link media>. A 'change' when either moves (applyLayout).
const PHONE_WIDTH = matchMedia('(max-width: 600px)');
let layoutPref = 'auto';
const PHONE_LAYOUT = new (class extends EventTarget {
  get matches() { return layoutPref === 'auto' ? PHONE_WIDTH.matches : layoutPref === 'mobile'; }
})();
PHONE_WIDTH.addEventListener('change', () => { if (layoutPref === 'auto') PHONE_LAYOUT.dispatchEvent(new Event('change')); });
const CARD_MIN_H = 240; // the 72px corner buttons, top and bottom, and a line of text between
const CARD_MIN_H_TYPING = 200; // Type, a phone's keyboard up: the corners close in on the word
let typingFrom = 0; // the visible height when Type's box took the focus, before the keyboard came
function sizeCards() {
  // Type with a phone's keyboard up (html.type-kb): down to the keyboard, the tab bar hidden.
  const keyboard = document.documentElement.classList.contains('type-kb');
  // Another field's keyboard (html.kb, syncKeyboardUp), the tab bar hidden: as it was till then.
  const otherKeyboard = !keyboard && document.documentElement.classList.contains('kb');
  const room = window.visualViewport?.height ?? window.innerHeight;
  for (const card of [els.card, els.reviewCard]) {
    if (otherKeyboard) continue;
    if (keyboard && room > 0.8 * typingFrom) continue; // the keyboard's still coming: as it was till then
    card.style.height = '';
    if (!PHONE_LAYOUT.matches || state.view !== 'flashcards' || !card.offsetParent) continue;
    const floor = keyboard ? room : document.querySelector('.tabs').getBoundingClientRect().top;
    // The lowest of the stage's parts, and the stage's padding under it, in page coordinates: from
    // the page's own top, which holds however iOS has scrolled it with the keyboard up.
    const bottom = Math.max(...[...els.stage.children].filter((e) => e.getClientRects().length)
      .map((e) => e.getBoundingClientRect().bottom)) - document.documentElement.getBoundingClientRect().top;
    const spare = floor - parseFloat(getComputedStyle(els.stage).paddingBottom) - bottom;
    card.style.height = `${Math.max(keyboard ? CARD_MIN_H_TYPING : CARD_MIN_H, Math.floor(card.offsetHeight + spare))}px`;
  }
}

// Recognition's answers and Recall's grades keep to the band a phone gives them, ‹ ›'s 56 px (two
// lines of an answer; mobile.css): a longer one shrinks, down to 12 px, the style guide's least for
// reading (2026-10-16; it was 70% of three lines' room), so the card (sizeCards) keeps Browse's height
// for it. The few longer still (27 of the 16,800 answers) make the row taller, the card shorter.
function fitPills() {
  const rows = [els.learnPills, els.reviewGrades];
  const pills = rows.flatMap((row) => [...row.children]);
  pills.forEach((pill) => { pill.style.fontSize = ''; });
  if (!PHONE_LAYOUT.matches) return;
  // Each its own height while measured: a row stretches its buttons to the tallest, so an answer
  // shrank, to the floor, until the longest one beside it fitted (2026-10-16).
  rows.forEach((row) => { row.style.alignItems = 'flex-start'; });
  for (const pill of pills) {
    if (!pill.offsetParent) continue;
    const room = parseFloat(getComputedStyle(pill).minHeight);
    const base = parseFloat(getComputedStyle(pill).fontSize);
    for (let k = 0.96; base * k >= 12 && pill.getBoundingClientRect().height > room + 0.5; k -= 0.04) pill.style.fontSize = `${base * k}px`;
  }
  rows.forEach((row) => { row.style.alignItems = ''; });
}

// The back scrolls when there's too much on it, but on a phone the longest idioms went just over
// (6 px, 2026-10-10, once the corner buttons grew): shrink the back the same way, down to 70%, until
// it fits. Backs that fit are untouched. All its lines shrink together (the Thai again, the
// transliteration, the answer, the note) since 2026-10-12: the card sized to fit the screen
// (sizeCards) is shorter at Largest text, and shrinking the answer alone left them over.
// A letter's back (the Alphabet's cards, with its picture: 2026-10-16, the user's report: a large
// picture and a tiny letter, the words cut off): the letter 2.5 times the English's size; when the letter,
// the picture and the words don't fit one above another (an iPhone in Safari: 135 px of room), the
// picture beside the words (.pic-beside), then without the note (.no-note); then, as for any back,
// the words smaller until they fit.
function fitBack(el) {
  const body = el.closest('.face-body');
  const lines = [...body.children];
  for (const line of lines) line.style.fontSize = '';
  body.classList.remove('pic-beside', 'no-note');
  if (!body.offsetParent || !el.textContent) return;
  const pic = body.querySelector('.card-pic:not([hidden])');
  const letter = pic && body.querySelector('.back-script:not([hidden])');
  if (letter) letter.style.fontSize = `${parseFloat(getComputedStyle(letter).fontSize) * 2.5}px`;
  if (pic && body.scrollHeight > body.clientHeight + 1) body.classList.add('pic-beside');
  // Still too tall beside it: the letter's note goes (its class and sound are in its dialog), rather
  // than everything shrinking.
  if (pic && body.scrollHeight > body.clientHeight + 1) body.classList.add('no-note');
  const bases = lines.map((line) => parseFloat(getComputedStyle(line).fontSize));
  for (let k = 0.94; k > 0.69 && body.scrollHeight > body.clientHeight + 1; k -= 0.06) {
    lines.forEach((line, i) => { line.style.fontSize = `${bases[i] * k}px`; });
  }
}

// The card's front, sized to the card: a letter or a short word grows to fill it (2026-10-16, the
// user's call: a single letter looked lost on the card), as large as fits between the corner
// buttons' bands (the face's padding) on one line, up to CARD_TEXT_MAX; long text shrinks, as before.
const CARD_TEXT_MAX = 150;
function fitText(el) {
  el.style.fontSize = '';
  const face = el.closest('.face');
  if (!face?.offsetParent || !el.textContent) return;
  const cs = getComputedStyle(face);
  const room = face.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const base = parseFloat(getComputedStyle(el).fontSize);
  const width = face.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const lineAt = (px) => (parseFloat(getComputedStyle(el).lineHeight) || px * 1.15);
  // Against the face's room: a word with nowhere to break (ขอบคุณ) widens its own box past the card.
  // Its lines' height, without the padding that holds the marks (.card .face > .thai).
  const tall = () => { const t = getComputedStyle(el); return el.offsetHeight - parseFloat(t.paddingTop) - parseFloat(t.paddingBottom); };
  const fits = () => el.scrollWidth <= width + 1 && el.offsetWidth <= width + 1 && tall() <= room + 1;
  const oneLine = (px) => tall() <= lineAt(px) * 1.5;
  if (fits() && oneLine(base)) {
    let lo = base, hi = Math.min(CARD_TEXT_MAX, room / 1.15);
    for (let i = 0; i < 9 && hi - lo > 1; i++) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = `${mid}px`;
      if (fits() && oneLine(mid)) lo = mid;
      else hi = mid;
    }
    el.style.fontSize = lo > base + 1 ? `${Math.floor(lo)}px` : '';
    return;
  }
  for (let k = 0.94; k > 0.69 && !fits(); k -= 0.06) {
    el.style.fontSize = `${base * k}px`;
  }
}
let fitTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(() => { fitCardText(); sizeLetterTiles(); fitTimeSay(); fitTimeQuiz(); fitSortCard(); if (state.view === 'tones') { fitToneWord(); fitLessonWords(); } }, 150);
});
// The embedded Thai font can arrive after the first fit (font-display: swap), and it's wider than
// the fallback: fit again once it's in.
document.fonts?.addEventListener?.('loadingdone', () => { fitCardText(); sizeLetterTiles(); fitTimeSay(); fitSortCard(); if (state.view === 'tones') { fitToneWord(); fitLessonWords(); } });

function renderCard() {
  renderReviewOnly();
  // Showing the back? Jump to the front before the new card's text goes in. Flipping back with
  // the animation would show the new card's answer for the first half of the turn.
  if (state.showingBack) setFlipped(false, { instant: true });
  const c = currentCard();
  if (!c) {
    els.learnPills.hidden = true;
    els.thai.textContent = '✓';
    els.backThai.hidden = true;
    els.translit.textContent = '';
    const dueLater = state.cards.find((card) => card.dueAt > Date.now());
    if (state.cards.length === 0) {
      els.english.textContent = 'No cards in this topic.';
      els.note.textContent = '';
    } else if (dueLater) {
      els.english.textContent = 'All caught up for now!';
      els.note.textContent = `Next card due ${formatRelative(dueLater.dueAt)}.`;
    } else {
      els.english.textContent = 'No cards available.';
      els.note.textContent = '';
    }
    els.cardSpell.hidden = true;
    els.cardSpellFront.hidden = true;
    showPic(els.cardPic, null);
    showCardTone(null);
    setFlipped(false);
    updateStats();
    renderTypeBar();
    return;
  }
  // The .thai element acts as the front face; .english/.translit/.note are the back.
  // Direction decides which language sits where.
  // Thai → English's back also repeats the Thai, styled as the English (the user's request,
  // 2026-10-08). English → Thai's back already leads with it.
  // Listen → English (2026-10-08) is Thai → English with the front's Thai replaced by its sound: a
  // big 🔊 that plays it again (listenButton).
  const thaiSide = state.direction !== 'en-th';
  els.backThai.textContent = thaiSide ? c.thai : '';
  els.backThai.hidden = !thaiSide;
  if (thaiSide) {
    if (state.direction === 'listen') els.thai.replaceChildren(listenButton(cardSay(c)));
    else els.thai.textContent = c.front || c.thai; // a Tones rule card asks in words (c.front); its Thai is the back's example
    if (c.frontCls && state.direction !== 'listen') { // its class in the class's colour, so the three look apart at a glance
      const [head, ...rest] = c.front.split(', ');
      els.thai.replaceChildren(Object.assign(document.createElement('span'), { className: `cls-${c.frontCls}`, textContent: head }), `, ${rest.join(', ')}`);
    }
    els.thai.classList.toggle('front-en', !!c.front);
    els.translit.textContent = c.translit;
    els.english.textContent = c.english;
    els.english.classList.remove('back-th');
  } else {
    els.thai.textContent = c.english;
    els.thai.classList.add('front-en');
    els.translit.textContent = c.translit;
    els.english.textContent = c.thai;
    els.english.classList.add('back-th');
  }
  els.card.classList.toggle('front-ask', !!c.front);
  // A Tones fact card's back: its letter or example word large, as a front's is (2026-12-14: it was the
  // answer's size, a 20 px word on a 500 px card). By its length; fitBack shrinks the back if it's then too tall.
  const factCard = state.section === 'tones' && thaiSide;
  els.card.classList.toggle('tone-fact', factCard);
  els.backThai.style.setProperty('--bt', factCard ? `${Math.min(84, Math.floor(420 / Math.max(1, c.thai.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length)))}px` : '');
  noteText(els.note, cardNote(c));
  showPic(els.cardPic, c);
  showCardTone(c);
  renderSpelling();
  setFlipped(false);
  updateStats();
  renderLearnPills();
  renderTypeBar();
  // Auto-play Thai audio on navigation, only while the card is on screen (picking a deck or
  // changing a setting from the wordlist re-renders the hidden card too), and only if the Thai is
  // showing: English → Thai keeps quiet until the card is flipped (flipCard, handleLearnPick), or the
  // sound would give the answer away. An answered Test card opens on its Thai back.
  fitCardText();
  renderAutoBadges();
  if (state.view === 'flashcards' && state.orderMode !== 'review' && !state.reading.active) { // Review mode hides this card
    if (((state.direction !== 'en-th' && !c.front) || state.showingBack) && autoPlayOn()) speak(cardSay(c)); // c.front: its example would give the answer away
    else stopAudio(); // nothing to say yet, but don't carry on with the last card's word or spelling
  }
}

function formatRelative(ts) {
  const diff = ts - Date.now();
  if (diff <= 0) return 'now';
  const min = Math.round(diff / MINUTE);
  if (min < 60) return `in ${min} min${min === 1 ? '' : 's'}`;
  const hr = Math.round(diff / HOUR);
  if (hr < 24) return `in ${hr} hour${hr === 1 ? '' : 's'}`;
  const days = Math.round(diff / DAY);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

// Browse's "3 / 24" and ‹ 🔀 ›. Recognition hides them: it's a stream, and you move on by answering.
// A random card's place is "? / 24" (goRandom). With ‹ › going round, only a single card stops them.
function updateStats() {
  const random = state.randomAt?.queue === state.queue && state.randomAt.pos === state.pos;
  const posText = state.queue.length
    ? `${random ? '?' : state.pos + 1} / ${state.queue.length}`
    : '—';
  els.posBadges.forEach((p) => { p.textContent = posText; });
  els.prevBtn.disabled = els.nextBtn.disabled = els.randomBtn.disabled = state.queue.length < 2;
}

// `instant` skips the flip animation (.no-anim).
// Turning a card stops a spelling being read out (2026-10-09, the user's request): it's lighting the
// side being turned away. (While one is read, any sound playing is the spelling's own.)
function stopSpellingOnTurn(turning) {
  if (turning && spelling) stopAudio();
}

function setFlipped(flipped, { instant = false } = {}) {
  stopSpellingOnTurn(state.showingBack !== flipped);
  state.showingBack = flipped;
  if (instant) els.card.classList.add('no-anim');
  els.card.classList.toggle('flipped', flipped);
  if (instant) {
    void els.card.offsetWidth; // apply the new side before the transition comes back
    els.card.classList.remove('no-anim');
  }
}

// ---------- actions ----------

function flipCard() {
  const c = currentCard();
  if (!c) return;
  // In Recognition and Type the card only flips by answering — unless the user has already
  // answered it, in which case they can freely flip to review.
  if (answeringMode() && !state.learnAnswers.has(c.key)) return;
  setFlipped(!state.showingBack);
  // Turning to the side that speaks says the word (speakingSide).
  if (speakingSide(c.front ? 'en-th' : state.direction, state.showingBack) && autoPlayOn()) speak(cardSay(c));
}

// The side of a card that says its Thai when turned to (or shown): Thai → English's front (the
// script) and English → Thai's back (the answer), since 2026-10-08 (the user's request). Listen →
// English's front, the sound side, since 2026-10-09: it was the script-bearing back until then, so
// the sound played on turning to the answer and not on turning back to the question (the user's
// bug report). Each side's speaker plays on demand.
function speakingSide(dir, back) {
  return dir === 'en-th' ? back : !back;
}

// Auto-play (2026-10-09, the user's request): the card says its Thai by itself when it shows it,
// unless turned off with the A on the speaker (pref autoPlay). Off, it keeps quiet until the
// speaker is pressed: learning to recognise letters, the sound would give the answer away. Listen
// always plays, as there the sound is the question (and its A is hidden).
function autoPlayOn() {
  if (arrivingQuiet()) return false;
  return state.direction === 'listen' || getPreferences().autoPlay !== false;
}

// Nothing plays by itself on arriving at a page from another (2026-12-08, the user: from Phrases, Stories'
// Listen said หิว and Words' list said the hidden card's สีน้ำเงิน; "we should not trigger any playing when
// navigating in from other sections"). setView opens a quiet spell when the tab changes (Words, Phrases,
// Stories, Vocab, More; a page within one, Words' list to Cards, still plays as before); the page's own auto-play (a card's,
// Listen's line, Time's quiz) waits for the next tap or key, which ends it. A safety limit of 4 s, as an
// arrival's late drawing (a story loading) comes well inside it.
let arriveQuietUntil = 0;
let arriveQuietAt = 0;
const arrivingQuiet = () => performance.now() < arriveQuietUntil;
for (const type of ['pointerdown', 'keydown']) {
  // After the tab's own press (setView runs on its click, which follows): the next one ends the spell.
  document.addEventListener(type, () => { if (arrivingQuiet() && performance.now() - arriveQuietAt > 50) arriveQuietUntil = 0; }, true);
}

function renderAutoBadges() {
  const on = getPreferences().autoPlay !== false;
  els.autoBadges.forEach((b) => {
    b.hidden = state.direction === 'listen' || !!b.previousElementSibling?.hidden; // with its speaker
    b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Auto-play is on: tap to turn it off' : 'Auto-play is off: tap to turn it on';
  });
}

// Recognition answers ('good' or 'again') update the same items as Recall: right counts as FSRS
// Good (gradeItem's mode 'mc': Hard till 2026-12-02; a new card's first wait is still Recognised's),
// wrong as FSRS Again (1: Recall's Hard since 2026-11-28).
function saveDeckRating(c, rating) {
  const deckId = flashScope()?.deckOf.get(c.key)?.id || state.currentDeckId; // the card's own topic
  const it = gradeItem(c.key, state.direction, rating === 'again' ? 1 : 3, { mode: 'mc', deckId });
  c.dueAt = it.due;
  c.seen = it.reps;
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

// Flashcards' modes (prefs.orderMode, alphaOrderMode). Recognition and Type are streams you move
// through by answering, with no ‹ ›: Type is Recognition with the answer typed in Thai (2026-10-19).
const ORDER_MODES = ['practice', 'test', 'review', 'type'];
function answeringMode() {
  return state.orderMode === 'test' || state.orderMode === 'type';
}

// ---------- Recognition: a continuous stream ----------
// Since 2026-10-08 (the user's request) Recognition (was Test) isn't a round with a score: it's a
// stream with no ‹ ›, where answering moves you on. Words come round in passes, in Settings →
// Card order (each pass rebuilt, reshuffled if Random, never starting with the card just seen).
// A miss is relearnt, expanding retrieval practice (Landauer & Bjork) as in Recall:
// - wrong: back RELEARN_GAPS[1] cards later (step 1);
// - right at step 1: once more RELEARN_GAPS[2] cards later (step 2), to make sure it's stuck;
// - right at step 2, or first time: back to the normal rotation.
// A wrong answer at any step starts again from step 1.
const RELEARN_GAPS = { 1: [2, 4], 2: [6, 9] };

// A fresh stream: no words being relearnt, and no pending move to the next card.
function resetRecognition() {
  state.relearn = new Map();
  state.carry = [];
  state.trail = [];
  state.ahead = [];
  state.answerSeq += 1;
}

function requeueRecognition(c, isCorrect) {
  const step = isCorrect ? (state.relearn.get(c.key) === 1 ? 2 : 0) : 1;
  if (!step) {
    state.relearn.delete(c.key);
    return;
  }
  state.relearn.set(c.key, step);
  const [lo, hi] = RELEARN_GAPS[step];
  const at = state.pos + 1 + lo + Math.floor(Math.random() * (hi - lo + 1));
  // Past the end of this pass: into the next one, the same distance on (appending it here could
  // bring it straight back).
  if (at > state.queue.length) state.carry.push({ idx: state.queue[state.pos], at: at - state.queue.length });
  else state.queue.splice(at, 0, state.queue[state.pos]);
}

// Recognition's next card: on through the pass, then straight into the next one.
// Recognition's and Type's way back (2026-11-28, the user's call: swipe right to go back as left goes
// on): each card left is kept with its answer, if any (state.trail); a swipe right shows it again as
// it was, an answered one still answered, so it can't be graded twice; going on from there retraces
// the cards come back past (state.ahead) before the stream moves on. Each entry holds the queue it was
// in, since a new pass makes a new one. A fresh stream (resetRecognition) starts both empty.
const TRAIL_MAX = 50;
function streamPlace() {
  const key = state.queue[state.pos] != null ? state.cards[state.queue[state.pos]]?.key : null;
  return { queue: state.queue, pos: state.pos, answer: key != null ? state.learnAnswers.get(key) || null : null, key };
}
function toStreamPlace(p) {
  state.queue = p.queue;
  state.pos = p.pos;
  state.learnAnswers = p.answer ? new Map([[p.key, p.answer]]) : new Map();
  renderCard();
}
function streamBack() {
  if (!state.trail.length) return false;
  state.ahead.push(streamPlace());
  toStreamPlace(state.trail.pop());
  return true;
}

function advance() {
  state.trail.push(streamPlace());
  if (state.trail.length > TRAIL_MAX) state.trail.shift();
  if (state.ahead.length) {
    toStreamPlace(state.ahead.pop());
    return;
  }
  state.learnAnswers = new Map(); // a card that comes round again starts unanswered
  state.pos += 1;
  if (state.pos >= state.queue.length) {
    const last = state.queue[state.queue.length - 1];
    // Comebacks carried over take the place of that card's turn in the new pass: take those cards
    // out first, then put each in at its distance (in order, so one can't shift another).
    const carried = new Map(state.carry.map((c) => [c.idx, c.at])); // a card's latest comeback wins
    const queue = buildFlashcardQueue().filter((i) => !carried.has(i));
    if (queue.length > 1 && queue[0] === last) [queue[0], queue[1]] = [queue[1], queue[0]];
    for (const [idx, at] of [...carried].sort((x, y) => x[1] - y[1])) queue.splice(Math.min(queue.length, at), 0, idx);
    state.carry = [];
    state.queue = queue;
    state.pos = 0;
  }
  renderCard();
}

// Browse's ‹ ›, going round: past the last card is the first again, and back from the first the
// last (2026-10-21, the user's request; they stopped at the ends).
// Moving on from a random card forgets it was one: come round to it again and it has its number
// (2026-10-21, the user's report: the "?" came back).
function goPrev() {
  if (answeringMode() || state.queue.length < 2) return;
  state.pos = (state.pos - 1 + state.queue.length) % state.queue.length;
  state.randomAt = null;
  renderCard();
}

function goNext() {
  if (answeringMode() || state.queue.length < 2) return;
  state.pos = (state.pos + 1) % state.queue.length;
  state.randomAt = null;
  renderCard();
}

// Browse's 🔀 (2026-10-21, the user's request): a card from anywhere in the topic, its place shown
// as "? / 24", since in a topic's own order the number gives the word away. The draws go through
// every card before one comes again (a shuffled bag, kept with the queue it's drawn from, so a new
// queue starts a new one), and ‹ › go on from the card drawn.
function goRandom() {
  if (answeringMode() || state.queue.length < 2) return;
  let bag = state.randomBag;
  if (bag?.queue !== state.queue || !bag.left.some((p) => p !== state.pos)) {
    let left = shuffled(state.queue.map((_, p) => p).filter((p) => p !== state.pos));
    const at = (p) => state.cards[state.queue[p]];
    if (at(state.pos)?.alphaSet === 'tones') { // few of one tone running, as ‹ › (drawn from the end)
      const tone = (p) => toneOfTranslit(at(p).translit);
      left = spreadTones(left, { tone, before: [tone(state.pos)] }).reverse();
    }
    bag = state.randomBag = { queue: state.queue, left };
  }
  let pos = bag.left.pop();
  if (pos === state.pos) pos = bag.left.pop(); // reached with ‹ › since: the next one instead
  state.pos = pos;
  state.randomAt = { queue: state.queue, pos };
  renderCard();
}

// ---------- scopes: a topic, a group of topics, a whole category, or a list ----------
// List, Cards and Reading show a scope (state.currentDeckId, prefs.currentDeckId). A scope id is a
// topic's id, `group:<category>::<group>`, `cat:<category>`, `list:<id>` (your lists), `stories:<id>`
// (your story lists, resolveStoriesScope), or 'all'
// (every topic: Recognition's wrong answers for a short list). resolveScope() gives { id, kind, name, label,
// description, decks, cards, deckOf }: cards are the decks' cards with repeats dropped (a word in
// two topics counts once), and deckOf maps a card key to the first of the scope's decks with it.
// A list has no decks: its cards are its words, and deckOf each word's first topic.
const scopeCache = new Map();
function resolveScope(id) {
  if (!id) return null;
  if (scopeCache.has(id)) return scopeCache.get(id);
  if (id.startsWith('try:')) return resolveTryScope(id); // Try next's words (not cached: they change)
  if (id.startsWith('list:') || id.startsWith('stories:')) {
    const scope = id.startsWith('list:') ? resolveListScope(id) : resolveStoriesScope(id);
    if (scope) scopeCache.set(id, scope);
    return scope;
  }
  const catOf = (d) => d.category || 'Uncategorized';
  let kind = 'topic';
  let name = '';
  let decks = [];
  // A category's or group's All is of one kind (2026-11-22, the picker's Words | Phrases): cat: and
  // group: its word topics, pcat: and pgroup: its topics of phrases.
  const phrasesId = /^p(cat|group):/.test(id);
  const ofKind = (d) => !!d.phrases === phrasesId;
  if (id === 'all') { // every topic's words (distractorPool); Cards and Reading had it as Everything until 2026-10-20
    [kind, name, decks] = ['all', 'Everything', state.decks.filter((d) => !d.passage)];
  } else if (/^p?cat:/.test(id)) {
    [kind, name] = ['category', id.slice(id.indexOf(':') + 1)];
    decks = state.decks.filter((d) => catOf(d) === name && ofKind(d));
  } else if (/^p?group:/.test(id)) {
    const [cat, group] = id.slice(id.indexOf(':') + 1).split('::');
    [kind, name] = ['group', group];
    decks = state.decks.filter((d) => catOf(d) === cat && d.group === group && ofKind(d));
  } else {
    const d = state.decks.find((x) => x.id === id);
    if (d) [name, decks] = [d.name, [d]];
  }
  if (!decks.length) return null;
  const deckOf = new Map();
  const cards = [];
  for (const d of decks) {
    for (const c of d.cards) {
      const key = cardKey(c);
      if (deckOf.has(key)) continue;
      deckOf.set(key, d);
      cards.push(c);
    }
  }
  const n = decks.length;
  const many = kind === 'group' || kind === 'category';
  const phrases = kind === 'topic' ? !!decks[0].phrases : phrasesId; // a topic of phrases, or a phrases All
  const scope = {
    id, kind, name, decks, cards, deckOf, phrases,
    description: many ? `All ${n} ${phrases ? 'phrase ' : ''}topics` : kind === 'all' ? 'Every topic' : decks[0].description || '',
    label: many ? `${name} · all ${n} ${phrases ? 'phrase ' : ''}topics` : name,
  };
  scopeCache.set(id, scope);
  return scope;
}
const currentScope = () => resolveScope(state.currentDeckId);
const groupScopeId = (cat, group, phrases = false) => `${phrases ? 'p' : ''}group:${cat}::${group}`;
const catScopeId = (cat, phrases = false) => `${phrases ? 'p' : ''}cat:${cat}`;
// What a choice holds: 'phrases' (a topic of phrases, a phrases All, a phrase list) or 'words' (the
// rest, a story list too: its words, 2026-11-22).
const scopeKind = (scope) => (scope?.phrases ? 'phrases' : 'words');

let deckById = null;
const deckOfId = (id) => (deckById ||= new Map(state.decks.map((d) => [d.id, d]))).get(id);

// Try next's sets of words (2026-12-01): the words a suggestion goes over on Flashcards (fading,
// slipping), kept in store.trySets[name] = { label, keys } rather than as lists of yours, which they'd
// clutter. Its own kind, so the List page has no list tools for it.
function resolveTryScope(id) {
  const set = loadStore().trySets?.[id.slice(4)];
  if (!set) return null;
  const cards = [];
  const deckOf = new Map();
  for (const key of set.keys) {
    const entry = state.cardIndex.get(key);
    if (!entry) continue;
    cards.push(entry.card);
    deckOf.set(key, deckOfId(entry.deckIds.find((d) => !deckOfId(d)?.passage) || entry.deckIds[0]));
  }
  const phrases = set.kind === 'phrases';
  return { id, kind: 'try', phrases, name: set.label, decks: [], cards, deckOf, description: `${cards.length} ${kindNoun(phrases ? 'phrases' : 'words', cards.length)}`, label: set.label };
}

function resolveListScope(id) {
  const list = listById(id.slice(5));
  if (!list) return null;
  const cards = [];
  const deckOf = new Map();
  // Newest added first, or oldest (Settings → List, the user's call, 2026-10-21: it was oldest).
  // list.words keeps the order they went in; a word put back goes in again, as the newest.
  const keys = getSettings().listOrder === 'oldest' ? list.words : [...list.words].reverse();
  for (const key of keys) {
    const entry = state.cardIndex.get(key);
    if (!entry) continue; // its card was edited or removed
    cards.push(entry.card);
    deckOf.set(key, deckOfId(entry.deckIds.find((d) => !deckOfId(d)?.passage) || entry.deckIds[0]));
  }
  const n = cards.length;
  const phrases = listKind(list) === 'phrases'; // a phrase list (2026-11-22)
  return { id, kind: 'list', phrases, name: list.name, decks: [], cards, deckOf, description: `${n} ${kindNoun(phrases ? 'phrases' : 'words', n)}`, label: list.name };
}

// One of your story lists (2026-11-22, the user's call: in the picker, Topics | My Words | My Stories,
// rather than a switch on Read): Read shows its stories, newest saved first. Its cards are their
// words, which List and Cards showed till Stories became Read only, the same day (not their phrases), each once, the very common ones left out ("leave out the very common words": READING_COMMON,
// which Read leaves out when it matches stories to a topic). decks are the stories, for the List
// page's headings (groupOf: a word's first story in the list); deckOf is each word's first topic, as a
// word list's is, which grades and Tone Pairs' partners go by. A word's card is its topic's (with its
// note), not the story's copy.
const storiesScopeId = (id) => `stories:${id}`;
function resolveStoriesScope(id) {
  const list = storyListById(id.slice(8));
  if (!list) return null;
  const decks = savedStories(list);
  const cards = [];
  const deckOf = new Map();
  const groupOf = new Map();
  for (const d of decks) {
    for (const c of d.cards) {
      const key = cardKey(c);
      // Its words only (2026-11-22): a phrase belongs in a phrase list, so Add all stays one kind.
      if (groupOf.has(key) || READING_COMMON.has(c.thai) || isPhraseCard(c)) continue;
      const entry = state.cardIndex.get(key);
      const topic = deckOfId(entry?.deckIds.find((x) => !deckOfId(x)?.passage));
      groupOf.set(key, d);
      deckOf.set(key, topic || d);
      cards.push(topic?.cards.find((t) => cardKey(t) === key) || c);
    }
  }
  const n = decks.length;
  return { id, kind: 'stories', name: list.name, decks, cards, deckOf, groupOf, description: `${n} ${n === 1 ? 'story' : 'stories'}`, label: list.name };
}

// What Cards and Reading show: the topic or list the List page shows, the picker's one choice. Cards
// had Everything as well from 2026-10-07 (prefs.flashcardsBy; every word you'd added), and Reading
// with it in the lists spike (every story, by level); the user dropped it on 2026-10-20 as not useful,
// so the picker is the same on all three pages.
function flashScope() {
  if (state.section === 'alphabet') return alphaScope();
  if (state.section === 'tones') return toneCardsScope();
  if (state.section === 'classifiers') return clfFlashScope();
  return currentScope();
}

// The topic's cards for the Topics page, and Flashcards': the same list By topic; on Everything
// every topic's cards. Both keep resolveScope's order, so a queue's indices stay valid across a reload.
function loadCards() {
  if (state.section === 'alphabet') { // the letters, every one (nothing to add first)
    state.cards = mergeProgressIntoCards(alphaScope().cards);
    return;
  }
  if (state.section === 'tones') { // Tones' Cards: the deck of facts in use, every card
    state.cards = mergeProgressIntoCards(toneCardsScope().cards);
    return;
  }
  if (state.section === 'classifiers') { // the set's (or list's) classifiers, every one
    state.cards = mergeProgressIntoCards(clfFlashScope().cards);
    return;
  }
  const topic = currentScope();
  state.listCards = topic ? mergeProgressIntoCards(topic.cards) : [];
  state.cards = state.listCards;
}

// A new Flashcards round for its current scope. In Review mode, a new session for it.
function reloadFlashcards() {
  if (state.review) stopAudio();
  discardModes();
  resetRecognition();
  state.learnAnswers = new Map();
  loadCards();
  state.flashScopeId = flashScope()?.id || null;
  state.queue = buildFlashcardQueue();
  state.pos = 0;
  renderReviewOnly();
  renderCard();
  enterReview();
}

// Changing what Review covers (the topic, the direction, the mode) starts the stream afresh.
// Grades are saved as you go.
function leaveReviewSession() {
  if (!state.review) return;
  stopAudio();
  state.review = null;
  renderToday();
}

// Recall's stream starts when you choose the mode, a direction or a topic, or come to Flashcards in
// Recall with none running. It's kept while you're in another mode or on another page.
function enterReview() {
  if (state.orderMode !== 'review') return;
  // Back in Recall: carry on with its stream, the same card from its front.
  if (state.review && state.view === 'flashcards') presentEntry();
  if (!state.review && state.view === 'flashcards' && state.cardIndex.size) {
    const pool = reviewPool();
    if (pool.length) {
      state.review = {
        count: 0,             // cards shown so far
        shownAt: new Map(),   // itemKey -> count when last shown
        returnAt: new Map(),  // itemKey -> count from which a missed or hard card comes back
        sinceNew: 0,          // cards since the last new word
        lastKey: null,
        current: null,
        revealed: false,
        answered: false,
      };
      preloadDeckAudio({ cards: pool.map((e) => state.cardIndex.get(e.key).card) });
      nextEntry();
    }
  }
  renderToday();
}

// The topic button: what the page shows (Flashcards can be on Everything).
function renderDeckButton() {
  // Tones has nothing to choose: the button is its name, not to be tapped or tabbed to (styles.css).
  els.deckButton.tabIndex = onTones() ? -1 : 0;
  els.deckButton.setAttribute('aria-disabled', String(onTones()));
  if (onTones()) {
    els.deckButtonLabel.classList.remove('has-part');
    els.deckButtonLabel.textContent = 'Tones';
    renderToneDeckButton(); // Cards' deck of facts, under the bar
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.tones));
    return;
  }
  if (state.view === 'typing') { // Typing's choice (2026-12-10): a stage, a set, a topic or list
    els.deckButtonLabel.classList.remove('has-part');
    els.deckButtonLabel.textContent = typingChoice().name;
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.typing));
    return;
  }
  if (state.view === 'classifiers' || (state.view === 'flashcards' && state.section === 'classifiers')) { // its set (openClfPicker)
    els.deckButtonLabel.textContent = clfSetLabel(clfSet());
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.classifiers));
    return;
  }
  els.deckButtonLabel.classList.remove('has-part');
  if (onAlphabet()) { // the Alphabet's set (toggleAlphaSets)
    // Its part on a second line (2026-11-30): "Vowels · Short" was cut to "Vowels · S…" on a phone.
    const part = alphaPartNow();
    els.deckButtonLabel.textContent = ALPHA_SETS[alphaSetNow()].label;
    if (part) {
      els.deckButtonLabel.classList.add('has-part');
      els.deckButtonLabel.replaceChildren(...[ALPHA_SETS[alphaSetNow()].label, part.label].map((t, i) => Object.assign(document.createElement('span'), { className: i ? 'deck-button-part' : '', textContent: t })));
    }
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.alphabet));
    return;
  }
  const scope = state.view === 'flashcards' || state.view === 'reading' ? flashScope() : currentScope();
  els.deckButtonLabel.textContent = scope?.label || 'Choose a topic';
  const icon = !scope ? 'topics' : scope.kind === 'topic' ? (scope.phrases ? 'phrases' : 'topics') : scope.kind === 'list' ? 'mylist' : scope.kind === 'stories' ? 'reading' : 'group';
  els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS[icon]));
}

function selectDeck(deckId) {
  const deck = resolveScope(deckId);
  if (!deck || deck.kind === 'all') return;
  if (state.reading.active) stopReadAloud();
  if (storyRunOn()) stopReadStories();
  state.currentDeckId = deckId;
  state.kindScopes[state.kind] = deckId;
  setPreferences({ scopes: { ...state.kindScopes } });
  if (deckId !== state.flashScopeId) reloadFlashcards(); // a new topic starts Cards afresh
  else state.listCards = mergeProgressIntoCards(deck.cards);
  renderDeckButton();
  if (state.orderMode !== 'review' || state.view !== 'flashcards') preloadDeckAudio(deck); // a session preloads its own
  renderWordlist();
  if (state.view === 'reading') { // Reading lists the new topic's stories
    state.readingId = null;
    renderReading();
  }
}

// ---------- deck picker modal ----------

// "Known" = the meaning (th-en) is held for 10 days or more.
function deckProgress(deckId, deck) {
  const items = loadStore().items || {};
  let known = 0;
  for (const c of deck.cards) {
    if ((items[itemKeyOf(cardKey(c), 'th-en')]?.s || 0) >= 10) known += 1;
  }
  return { known, total: deck.cards.length };
}

// The picker tree: category -> items, where an item is a deck or a group of decks (a deck's
// optional `group` field). Order follows decks.json. With a search query, only matching decks
// are kept and everything is open; otherwise what's open is state.expandedCategories / Groups.
// openDeckPicker resets those to the current deck's category and group.
function pickerModel(q) {
  const cats = new Map();
  for (const d of state.decks) {
    if (d.passage) continue; // Reading's passages have their own page
    if (state.pickerFor !== 'typing' && !!d.phrases !== (pickerKind() === 'phrases')) continue; // the picker's kind: words or phrases (Stories' and Vocabulary's: words; Typing's: both)
    const cat = d.category || 'Uncategorized';
    // Names only: descriptions matched too until word search (2026-10-08), whose results they
    // pushed off a phone screen ("like" found nine topics).
    if (q && ![d.name, cat, d.group || ''].some((s) => s.toLowerCase().includes(q))) continue;
    if (!cats.has(cat)) {
      cats.set(cat, {
        name: cat,
        open: !!q || state.expandedCategories.has(cat),
        deckCount: 0,
        items: [],
        groups: new Map(),
      });
    }
    const c = cats.get(cat);
    c.deckCount += 1;
    if (!d.group) {
      c.items.push({ deck: d });
      continue;
    }
    if (!c.groups.has(d.group)) {
      const key = `${cat}::${d.group}`;
      const g = {
        name: d.group,
        key,
        open: !!q || state.expandedGroups.has(key),
        decks: [],
      };
      c.groups.set(d.group, g);
      c.items.push({ group: g });
    }
    c.groups.get(d.group).decks.push(d);
  }
  return [...cats.values()];
}

// The picker picks the topic or list that List, Cards and Reading share.
function pickerSelectedId() {
  if (state.pickerFor === 'typing') return getPreferences().typingChoice?.startsWith('scope:') ? getPreferences().typingChoice.slice(6) : null; // Typing's choice
  return state.pickerFor === 'vocab' ? null : state.currentDeckId; // Vocabulary's: nothing is "current"
}

function pickScope(id) {
  if (state.pickerFor === 'vocab') { // Vocabulary's "Go through a topic or list": a run, not the topic
    closeDeckPicker();
    startVocabRun(id);
    return;
  }
  if (state.pickerFor === 'typing') { // Typing's "From a topic or list": a round of its words, not the topic
    closeDeckPicker();
    startTypingScope(id);
    return;
  }
  if (state.pickerFor === 'add') { // a list's Add words: One by one over the list (sortIntoList)
    const [to, stories] = [state.addTo, state.addToStories];
    closeDeckPicker();
    if (stories) sortStoriesIntoList(to, id);
    else sortIntoList(to, id);
    return;
  }
  // Add words (pickerFor 'add') showed where they came from on the List page, its 🔁 adding to the
  // list (state.addingTo), till 2026-11-27 (sortIntoList). Picked plainly, a list becomes where 🔁 adds.
  state.addingTo = state.pickerFor === 'add' ? state.addTo : null;
  if (state.pickerFor !== 'add' && id.startsWith('list:')) setTarget(id.slice(5));
  if (state.pickerFor !== 'add' && id.startsWith('stories:')) setStoryTarget(id.slice(8)); // where a story's bookmark saves
  if (id === state.currentDeckId) { // the same choice again: carry on
    closeDeckPicker();
    freshListCards();
    renderWordlist();
    return;
  }
  selectDeck(id); // rebuilds Flashcards (and a Review session) if its scope changed
  renderDeckButton();
  closeDeckPicker();
  // A new topic or list starts at its top, not where the last one was scrolled to; the same one
  // again stays put (above). After the close: the page is locked while the picker is open (the
  // user's call, 2026-10-25).
  window.scrollTo(0, 0);
}

// What the picker shows (state.pickerOf): the section's kind, Words, Phrases or Stories (2026-11-22;
// Vocabulary's is words, Add words' (or phrases') the kind of the list being added to). It has two
// tabs (state.pickerPane), Topics and your lists of that kind: Topics | My Words, Topics | My Phrases,
// Topics | My Stories (the user's call, 2026-11-22: "change the topic picker back to the way it used
// to be"; for a few hours it was your lists over the topics in one pane, with no tabs, and before that
// Words | Phrases | Stories, then Topics | My Words | My Stories; Topics | My lists from the lists
// spike, 2026-10-20). Topics is the topics of the kind (pickerModel; Stories' are the word topics, for
// the stories that use their words), then, searching, the cards of the kind it finds.
const MY_TAB = { words: 'My Words', phrases: 'My Phrases', stories: 'My Stories' };
function renderPickerHead() {
  const typing = state.pickerFor === 'typing';
  els.pickerTabs.forEach((b) => { if (b.dataset.pickerTab === 'typing') b.hidden = !typing; });
  if (typing) { // Typing | Topics | My Lists (2026-12-10)
    els.pickerTabs.forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.pickerTab === state.pickerPane));
      if (b.dataset.pickerTab === 'topics') b.textContent = 'Topics';
      if (b.dataset.pickerTab === 'mine') b.textContent = 'My Lists';
    });
    els.reviewByHelp.hidden = true;
    els.deckPickerSearch.placeholder = state.pickerPane === 'typing' ? 'Search stages and sets' : state.pickerPane === 'mine' ? 'Search your lists' : 'Search topics';
    return;
  }
  // Classifiers' (2026-11-29): Classifiers | My Classifiers, as Topics | My Words.
  const clf = state.pickerFor === 'clf';
  els.pickerTabs.forEach((b) => { if (b.dataset.pickerTab === 'topics') b.textContent = clf ? 'Classifiers' : 'Topics'; });
  if (clf) {
    const mine = state.pickerPane === 'mine';
    els.pickerTabs.forEach((b) => {
      b.setAttribute('aria-checked', String((b.dataset.pickerTab === 'mine') === mine));
      if (b.dataset.pickerTab === 'mine') b.textContent = 'My Classifiers';
    });
    els.reviewByHelp.hidden = !state.addTo;
    els.reviewByHelp.textContent = state.addTo ? `Pick a ${mine ? 'list' : 'set'}, then add its classifiers to '${clfListById(state.addTo)?.name || ''}'` : '';
    els.deckPickerSearch.placeholder = mine ? 'Search your lists' : 'Search classifiers and nouns';
    return;
  }
  const of = state.pickerOf;
  const mine = state.pickerPane === 'mine';
  els.pickerTabs.forEach((b) => {
    b.setAttribute('aria-checked', String((b.dataset.pickerTab === 'mine') === mine));
    if (b.dataset.pickerTab === 'mine') b.textContent = MY_TAB[of];
  });
  // A line under the tabs only when adding words (the tabs' own taglines went: the user's call, 2026-10-20).
  const adding = state.pickerFor === 'add';
  const into = adding ? `'${addToName()}'` : '';
  els.reviewByHelp.hidden = !adding;
  els.reviewByHelp.textContent = !adding ? '' : `Pick a ${mine ? 'list' : 'topic'}, then add its ${of === 'stories' ? 'stories' : kindNoun(pickerKind())} to ${into}`;
  els.deckPickerSearch.placeholder = mine ? `Search your ${of}` : of === 'stories' ? 'Search topics and stories' : `Search topics and ${of}`;
}

function pickPickerTab(pane) {
  if (pane !== state.pickerPane) { // a new tab, a new search
    state.pickerFilter = '';
    els.deckPickerSearch.value = '';
  }
  state.pickerPane = pane;
  renderPickerHead();
  renderDeckPicker();
  els.deckPickerTree.scrollTop = 0;
}

// The kind of topics the picker lists: Stories' are the word topics.
const pickerKind = () => (state.pickerOf === 'phrases' ? 'phrases' : 'words');

// My Words or My Phrases: your lists of the kind, a row each (its count, not its progress), then New
// list. Add words leaves out the list being added to. A search finds a list by its name or by a word
// in it (wordMatches).
function renderListsPane(kind) {
  const q = state.pickerFilter.trim();
  const lists = (kind === 'all' ? getLists() : listsOfKind(kind)).filter((l) => (state.pickerFor !== 'add' || l.id !== state.addTo)
    && (!q || l.name.toLowerCase().includes(q.toLowerCase()) || resolveScope(listScopeId(l.id)).cards.some((c) => wordMatches(c, q))));
  const rows = lists.map((l) => {
    const id = listScopeId(l.id);
    const scope = resolveScope(id);
    // No "11 words" under the name (2026-11-27, the user's call, with the row's Rename and Delete icons).
    const row = pickerDeckRow({ id, name: l.name, description: '', cards: scope.cards }, { progress: false });
    row.classList.add('list-row');
    return listRowTools(row, l.name, () => renameList(l.id), () => deleteList(l.id));
  });
  if (!lists.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = q ? `No list matches "${q}".` : state.pickerFor === 'add' ? 'No other lists yet.'
      : kind === 'all' ? 'No lists yet. Make one on Words or Phrases, from any topic, or with a bookmark.'
      : `No lists yet. Make one, then add ${kindNoun(kind)} to it from any topic, or with a ${kindNoun(kind, 1)}'s bookmark.`;
    rows.push(empty);
  }
  if (state.pickerFor === 'study') {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'ghost new-list';
    add.textContent = '＋ New list';
    add.addEventListener('click', async () => {
      const name = await askListName('New list', '', 'Make list');
      if (!name) return;
      const list = createList(name, { kind });
      pickScope(listScopeId(list.id));
      // On its List page, to add words to it, from Cards, Read or Home too (the user's call, 2026-10-22).
      if (state.view !== 'wordlist') setView('wordlist');
    });
    rows.push(add);
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A list's Rename and Delete, as icons on its row in the picker's My Words, My Phrases and My Stories
// (2026-11-27, the user's call: "Rename and Delete should be removed from inside the list. The buttons
// can be made into icons and displayed inline in the list under 'My Words/Stories/Phrases' tab in the
// topic picker"): a pencil and a bin, 44 square, right of the row (a button can't hold buttons, so the
// row and they share a .list-row-wrap). Only when choosing what to study: Add words' and Vocabulary's
// pickers are for picking. The picker stays open, drawn again after (askListName and confirmDialog
// sit over it, as ＋ New list's does).
const ICON_RENAME = 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4';
// Move items' and Remove items' icons (2026-11-27, the user's call), as in index.html's #list-move and
// #list-remove: an arrow to a line, and a minus in a circle.
const ICON_MOVE = 'M3 12h13M11 7l5 5-5 5M20 5v14';
const ICON_REMOVE = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8';
const ICON_DELETE = 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6';
function listRowTools(row, name, rename, del) {
  if (state.pickerFor !== 'study' && state.pickerFor !== 'clf') return row; // Classifiers' lists have them too
  const wrap = popEl('div', 'list-row-wrap');
  const tool = (cls, d, label, fn) => {
    const b = popEl('button', `ghost list-tool ${cls}`);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(lineIcon('page-icon', '0 0 24 24', d));
    b.addEventListener('click', async () => {
      await fn();
      if (state.pickerOpen) renderDeckPicker();
    });
    return b;
  };
  wrap.append(row, tool('list-rename', ICON_RENAME, `Rename '${name}'`, rename), tool('list-delete danger', ICON_DELETE, `Delete '${name}'`, del));
  return wrap;
}

// My Stories (2026-11-22): a row for each of your story lists (how many stories and words), then New
// list. A search finds one by its name or a story's title in it.
function renderStoryListsPane() {
  const q = state.pickerFilter.trim().toLowerCase();
  const lists = getStoryLists().filter((l) => (state.pickerFor !== 'add' || l.id !== state.addTo) && (!q || l.name.toLowerCase().includes(q) || savedStories(l).some((d) => d.name.toLowerCase().includes(q))));
  const rows = lists.map((l) => {
    const id = storiesScopeId(l.id);
    const scope = resolveScope(id);
    // No "11 words" under the name (2026-11-27, the user's call, with the row's Rename and Delete icons).
    const row = pickerDeckRow({ id, name: l.name, description: '', cards: scope.cards }, { progress: false });
    row.classList.add('list-row');
    return listRowTools(row, l.name, () => renameStoryList(l.id), () => deleteStoryList(l.id));
  });
  if (!lists.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = q ? `No story list matches "${state.pickerFilter.trim()}".` : state.pickerFor === 'add' ? 'No other story lists yet.' : 'No story lists yet. Save a story on Read with its bookmark, or make a list here.';
    rows.push(empty);
  }
  if (state.pickerFor === 'study') {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'ghost new-list';
    add.textContent = '＋ New list';
    add.addEventListener('click', async () => {
      const name = await askListName('New list', '', 'Make list');
      if (!name) return;
      pickScope(storiesScopeId(createStoryList(name).id));
      if (state.view !== 'reading') setView('reading'); // where its stories are saved
    });
    rows.push(add);
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A category or group heading: the collapsible header and, on its right, "All N" to pick all of it.
function pickerHead(prefix, name, countText, container, q, openSet, key, scopeId) {
  const row = document.createElement('div');
  row.className = `${prefix}-head`;
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'scope-all' + (scopeId === pickerSelectedId() ? ' current' : '');
  const words = (state.pickerFor === 'vocab' ? vocabSource(scopeId)?.words : resolveScope(scopeId)?.cards)?.length || 0; // Vocabulary's: no phrase topics
  // Stories' (2026-11-22): the stories that use all of its words, not a count of words.
  const stories = state.pickerOf === 'stories';
  all.textContent = stories ? 'All' : `All ${words}`;
  all.title = stories ? `The stories for all of ${name}` : `All of ${name}: ${words} words`;
  all.setAttribute('aria-label', all.title);
  all.addEventListener('click', () => pickScope(scopeId));
  row.append(pickerHeader(prefix, name, countText, container, q, openSet, key), all);
  return row;
}

// Collapsible header for a category ('cat') or group ('sub'); toggling records the choice in openSet.
// It's an accordion: opening one closes its open siblings (other categories, or other groups in
// the same category).
function pickerHeader(prefix, name, countText, container, q, openSet, key) {
  container.dataset.key = key;
  const header = document.createElement('button');
  header.type = 'button';
  header.className = `${prefix}-header`;
  header.innerHTML = `<span class="${prefix}-caret">▾</span><span class="${prefix}-name"></span><span class="${prefix}-count"></span>`;
  header.querySelector(`.${prefix}-name`).textContent = name;
  header.querySelector(`.${prefix}-count`).textContent = countText;
  header.addEventListener('click', () => {
    if (q) return; // collapsing while searching would be confusing
    const nowOpen = container.classList.toggle('collapsed') === false;
    if (!nowOpen) {
      openSet.delete(key);
      return;
    }
    openSet.add(key);
    for (const sib of container.parentElement.querySelectorAll(`:scope > .${prefix}-group`)) {
      if (sib === container || sib.classList.contains('collapsed')) continue;
      sib.classList.add('collapsed');
      openSet.delete(sib.dataset.key);
    }
    // A section closing above can move this one off screen.
    header.scrollIntoView({ block: 'nearest' });
  });
  return header;
}

// A topic's row: its name and description, and how many of its words are known (deckProgress) as a
// bar and "known/total". A list's leaves those out (`progress` false; the user's call, 2026-10-20):
// its description already says "N words", and the count read as a puzzle.
function pickerDeckRow(d, { progress = true } = {}) {
  const { known, total: cards } = deckProgress(d.id, d);
  const pct = cards === 0 ? 0 : Math.round((known / cards) * 100);
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'deck-row' + (d.id === pickerSelectedId() ? ' current' : '');
  row.innerHTML = `
    <span class="deck-row-main">
      <span class="deck-row-name"></span>
      <span class="deck-row-desc"></span>
    </span>` + (progress ? `
    <span class="deck-row-bar"><span class="deck-row-bar-fill" style="width:${pct}%"></span></span>
    <span class="deck-row-count">${known}/${cards}</span>` : '');
  row.querySelector('.deck-row-name').textContent = d.name;
  textWithArrows(row.querySelector('.deck-row-desc'), d.description || '');
  row.addEventListener('click', () => pickScope(d.id));
  return row;
}

function pickerGroup(g, q, cat) {
  const wrap = document.createElement('div');
  wrap.className = 'sub-group' + (g.open ? '' : ' collapsed');
  let known = 0;
  let cards = 0;
  for (const d of g.decks) {
    const p = deckProgress(d.id, d);
    known += p.known;
    cards += p.total;
  }
  // Stories' rows leave out how many words you know (2026-11-22): the choice is of stories there.
  const stories = state.pickerOf === 'stories';
  const count = `${g.decks.length} topic${g.decks.length === 1 ? '' : 's'}${stories ? '' : ` · ${known}/${cards}`}`;
  wrap.appendChild(pickerHead('sub', g.name, count, wrap, q, state.expandedGroups, g.key, groupScopeId(cat, g.name, pickerKind() === 'phrases')));
  const list = document.createElement('div');
  list.className = 'sub-decks';
  for (const d of g.decks) list.appendChild(pickerDeckRow(d, { progress: !stories }));
  wrap.appendChild(list);
  return wrap;
}

function renderDeckPicker() {
  if (state.pickerFor === 'clf') {
    if (state.pickerPane === 'mine') renderClfListsPane();
    else renderClfPicker();
    return;
  }
  const kind = pickerKind();
  const stories = state.pickerOf === 'stories';
  if (state.pickerFor === 'typing' && state.pickerPane !== 'topics') {
    if (state.pickerPane === 'typing') renderTypingPickerPane();
    else renderListsPane('all'); // your word lists and phrase lists
    return;
  }
  if (state.pickerPane === 'mine') {
    if (stories) renderStoryListsPane();
    else renderListsPane(kind);
    return;
  }
  const q = state.pickerFilter.trim().toLowerCase();
  const cats = pickerModel(q);
  els.deckPickerTree.replaceChildren();

  for (const c of cats) {
    const group = document.createElement('div');
    group.className = 'cat-group' + (c.open ? '' : ' collapsed');
    const count = `${c.deckCount} topic${c.deckCount === 1 ? '' : 's'}`;
    group.appendChild(pickerHead('cat', c.name, count, group, q, state.expandedCategories, c.name, catScopeId(c.name, kind === 'phrases')));
    const list = document.createElement('div');
    list.className = 'cat-decks';
    for (const item of c.items) {
      list.appendChild(item.deck ? pickerDeckRow(item.deck, { progress: !stories }) : pickerGroup(item.group, q, c.name));
    }
    group.appendChild(list);
    els.deckPickerTree.appendChild(group);
  }

  // A word's row opens its topic: not for Vocabulary, nor Stories. The picker's kind only.
  const words = q && state.pickerFor !== 'vocab' && state.pickerFor !== 'typing' && !stories ? wordSearch(q, { keep: (w) => (isPhraseCard(w.card) ? 'phrases' : 'words') === kind }) : null;
  if (words?.total) els.deckPickerTree.appendChild(wordHitsSection(words, kind));
  // Above the topics: a topic matching on its description ("cat" in "certificates") put them out of sight.
  const storyHits = q && stories ? storyTitleHits(q) : [];
  if (storyHits.length) els.deckPickerTree.prepend(storyHitsSection(storyHits));
  if (cats.length === 0 && !words?.total && !storyHits.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = `Nothing matches "${state.pickerFilter.trim()}".`;
    els.deckPickerTree.appendChild(empty);
  }
}

// Stories by title, in Stories' picker (2026-12-02, the user: "When I search for a story by title in
// Stories / Topics picker it does not show up. I think it should"; it found topics only). A title
// starting with the query first, then one with a word starting with it, then containing it; a tap opens
// the story's dialog (Read, Listen, Build), which closes back to the Stories page.
const STORY_HITS_SHOWN = 40;
function storyTitleHits(q) {
  const rank = (name) => {
    const n = name.toLowerCase();
    return n.startsWith(q) ? 0 : new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(n) ? 1 : n.includes(q) ? 2 : -1;
  };
  return state.decks.filter((d) => d.passage).map((d) => ({ d, r: rank(d.name) })).filter((h) => h.r >= 0)
    .sort((a, b) => a.r - b.r || a.d.name.localeCompare(b.d.name));
}
function storyHitsSection(hits) {
  const section = popEl('div', 'word-hits story-hits');
  section.append(popEl('div', 'word-hits-head', `${fmtCount(hits.length)} ${hits.length === 1 ? 'story' : 'stories'}`));
  for (const { d } of hits.slice(0, STORY_HITS_SHOWN)) {
    const row = popEl('div', 'word-hit');
    const main = popEl('button', 'word-hit-main');
    main.type = 'button';
    main.title = `Open "${d.name}"`;
    main.append(popEl('span', 'word-hit-english story-hit-name', d.name), popEl('span', 'word-hit-topic', [d.group, d.description].filter(Boolean).join(' · ')));
    main.addEventListener('click', () => {
      closeDeckPicker();
      showStoryPop(null, d);
    });
    row.append(main);
    section.append(row);
  }
  if (hits.length > STORY_HITS_SHOWN) section.append(popEl('p', 'word-hits-more', `Showing the first ${STORY_HITS_SHOWN}. Type more to narrow it down.`));
  return section;
}

// ---------- word search (the picker's search box, below the topics) ----------

// Added 2026-10-08: the user kept asking "do we have X?". A Thai query matches the Thai; any other
// matches the English or the transliteration. Ranked: the whole thing exactly, then one meaning of
// several ("time" in "once / time"), then starts-with (a word start, for English), then contains;
// one row per card key, however many topics share it.
const WORD_HITS_SHOWN = 40;
let searchIndex = null;

// Transliteration, loosely: no tone marks, hyphens or spaces, ʉ ɔ ɛ ə as u o e e (ue, ae and oe
// typed for them too), and doubled letters single, so "nuea", "nua" and "nʉ̂a" all meet.
function looseTranslit(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ʉ/g, 'u').replace(/ɔ/g, 'o').replace(/[ɛə]/g, 'e').replace(/ue/g, 'u').replace(/[ao]e/g, 'e')
    .replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
}

// Looser still, by sound (2026-10-27, after the user typed "pr" for a "phr" word): the consonants an
// ear or a romanisation mixes up meet too: p ph bp, t th dt, k kh g (not the g of ng), ch j; so
// "prom" finds พร้อม, "kai" ไก่, "bpai" ไป. Takes looseTranslit's result.
function soundTranslit(loose) {
  return loose.replace(/bp/g, 'p').replace(/dt/g, 't').replace(/([ptk])h/g, '$1').replace(/ch/g, 'j')
    .replace(/ng/g, 'N').replace(/g/g, 'k').replace(/N/g, 'ng').replace(/(.)\1+/g, '$1');
}

// Popular romanisation (2026-11-01, the user's request: "peng yai bang" found nothing), as signs,
// menus and phrasebooks spell Thai, read the app's way: ee as i (dee, ดี), oo as u (pood, พูด), eu as
// ʉ (neung, หนึ่ง), a silent r after a vowel (aharn, อาหาร), and a syllable's end: y as i (aroy), w as
// o, or u after i (laew, hiw), b d s as p t t (kob, pood, sawasdee). A second reading of the query
// (translitKeys), not a replacement: the app's own ee and oo (เพลง phleeng, โมง moong) still match.
// `awAsO`: aw with no vowel after as ɔ, as phrasebooks write it (gaw gai, paw, khawp khun), not ao:
// a third reading (2026-11-07, the user's "taw tee" for โทษที found nothing). `ayAsE`: ay as long e,
// as menus write ทะเล (talay), not ai (sabay): a further reading (2026-11-09, the user's call, "talay"
// found only ฟ้าทะลายโจร). Only ending a word, after another syllable: on any ay, "play" went from 29
// hits to 110 (only 40 are shown) and "payment" gained a false near miss.
function popularTranslit(s, awAsO = false, ayAsE = false) {
  const end = '(?![aeiouy])'; // a syllable's end: no vowel after
  if (awAsO) s = s.toLowerCase().replace(new RegExp(`aw${end}`, 'g'), 'o');
  if (ayAsE) s = s.toLowerCase().replace(/([aeiou][^aeiou\s]+)ay\b/g, '$1e');
  return s.toLowerCase().replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/eu/g, 'u')
    .replace(new RegExp(`([aeiou])r${end}`, 'g'), '$1')
    .replace(new RegExp(`([aeiou])y${end}`, 'g'), '$1i')
    .replace(new RegExp(`iw${end}`, 'g'), 'iu').replace(new RegExp(`([aeou])w${end}`, 'g'), '$1o')
    .replace(new RegExp(`([aeiou])b${end}`, 'g'), '$1p').replace(new RegExp(`([aeiou])[ds]${end}`, 'g'), '$1t');
}

// A typed transliteration's sound keys: as typed, then as popular romanisation reads it (aw as ao,
// then aw as ɔ; ay as ai, then ay as long e, with either aw), each only if it differs; and how many
// letters a near miss may be out (startDistance): 1 from 5 letters, 2 from 9.
function translitKeys(q) {
  const readings = [q, popularTranslit(q), popularTranslit(q, true), popularTranslit(q, false, true), popularTranslit(q, true, true)];
  const keys = [...new Set(readings.map((s) => soundTranslit(looseTranslit(s))))];
  return { keys, edits: keys[0].length >= 9 ? 2 : keys[0].length >= 5 ? 1 : 0 };
}

// Near misses (2026-11-01): the fewest letters to change, add or drop in the query to make it the
// start of a card's sound key, or most + 1 once it's past `most`. Levenshtein with the key's end left
// free, so "pengyaibang" is 1 from pengaibang (pen ngai bâang); the key is cut to the query's length
// plus `most`, all a start within `most` can use.
function startDistance(q, t, most) {
  t = t.slice(0, q.length + most);
  let prev = Array.from({ length: t.length + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= t.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (q[i - 1] === t[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > most) return most + 1;
    prev = cur;
  }
  return Math.min(...prev);
}

// Thai, by sound (2026-10-27): no tone marks, ็ or ์, and letters that sound the same at the start
// of a syllable as one (ข ฃ ค ฅ ฆ, ส ศ ษ ซ, ท ธ ฑ ฒ ถ ฐ, พ ผ ภ…), ใ as ไ, so a word typed as it
// sounds finds its spelling: "คาว" finds ข้าว, "พาสา" ภาษา.
const THAI_SOUND_ALIKE = { ข: 'ค', ฃ: 'ค', ฅ: 'ค', ฆ: 'ค', ศ: 'ส', ษ: 'ส', ซ: 'ส', ธ: 'ท', ฑ: 'ท', ฒ: 'ท', ถ: 'ท', ฐ: 'ท',
  ผ: 'พ', ภ: 'พ', ฝ: 'ฟ', ฉ: 'ช', ฌ: 'ช', ณ: 'น', ฬ: 'ล', ญ: 'ย', ฏ: 'ต', ฎ: 'ด', ฮ: 'ห', ใ: 'ไ' };
function looseThai(s) {
  return s.replace(/[\s็-์]/g, '').replace(/[ขฃฅฆศษซธฑฒถฐผภฝฉฌณฬญฏฎฮใ]/g, (ch) => THAI_SOUND_ALIKE[ch]);
}

function wordSearch(query, { limit = WORD_HITS_SHOWN, keep = null } = {}) {
  if (!searchIndex) {
    searchIndex = [...state.cardIndex].map(([key, { card, deckIds }]) => ({
      key, card, deckIds,
      thai: card.thai.replace(/\s/g, ''),
      thaiLoose: looseThai(card.thai),
      english: card.english.toLowerCase(),
      parts: card.english.toLowerCase().replace(/\([^)]*\)/g, '').split(/[/,;]/).map((s) => s.trim()),
      translit: looseTranslit(card.translit || ''),
    }));
    for (const w of searchIndex) w.sound = soundTranslit(w.translit);
  }
  const thai = /[฀-๿]/.test(query);
  const q = thai ? query.replace(/\s/g, '') : query.toLowerCase();
  if (!thai && q.length < 2) return { hits: [], total: 0 };
  const qt = thai ? looseThai(q) : looseTranslit(q);
  const { keys, edits } = thai ? { keys: [], edits: 0 } : translitKeys(q);
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wholeWord = new RegExp(`(^|[^a-z])${esc}($|[^a-z])`);
  const wordStart = new RegExp(`(^|[^a-z])${esc}`);
  const hits = [];
  for (const w of searchIndex) {
    let score = 4;
    if (thai) {
      if (w.thai === q) score = 0;
      else if (w.thai.startsWith(q)) score = 2;
      else if (w.thai.includes(q)) score = 3;
      // By sound, each just behind its spelt kind: "ไก" finds ไก่ (1.75) before ไก่ชน (2).
      if (score > 0) {
        if (w.thaiLoose === qt) score = Math.min(score, 1.75);
        else if (w.thaiLoose.startsWith(qt)) score = Math.min(score, 2.5);
        else if (w.thaiLoose.includes(qt)) score = Math.min(score, 3.5);
      }
    } else {
      if (w.english === q) score = 0;
      else if (w.parts.includes(q)) score = 1;
      else if (wholeWord.test(w.english)) score = 1.5;
      else if (wordStart.test(w.english)) score = 2;
      else if (w.english.includes(q)) score = 3;
      // Just behind an English match of the same kind, so "same" finds "about the same" before
      // เสมอ (sà-mə̌ə, loosely "same"), but "nam" finds น้ำ before "name"; the whole word by
      // sound just behind that, so "chai" finds ชาย and ใช่ before ใจ (jai). A start, by sound
      // and from 2 letters, is level with an English word start (2026-10-27): "pr" had put 182
      // of those (problem, price…) before พร้อม and พระ, at 2.5 from 3 letters.
      // The popular romanisation's readings (popularTranslit) a step behind each, 0.05 a reading
      // (2026-11-01; aw as ɔ the third, 2026-11-07; ay as long e after those, 2026-11-09).
      if (keys[0].length >= 2 && score > 0) {
        if (w.translit === qt) score = Math.min(score, 1.75);
        keys.forEach((k, i) => {
          const lag = i * 0.05;
          if (w.sound === k) score = Math.min(score, 1.8 + lag);
          else if (w.sound.startsWith(k)) score = Math.min(score, 2 + lag);
          else if (k.length >= 3 && w.sound.includes(k)) score = Math.min(score, 3.5 + lag);
        });
      }
    }
    if (score < 4 && (!keep || keep(w))) hits.push({ ...w, score });
  }
  // Near misses, only when nothing else matched (2026-11-01): the start of a card's sound 1 or 2
  // letters out (startDistance), the fewer first. With matches as well they'd trail a long tail
  // ("neung" added 132 to its 31), and odd ones: "kob kun" ended with ข่มขืน.
  if (!hits.length && edits) {
    for (const w of searchIndex) {
      if (keep && !keep(w)) continue;
      const d = Math.min(...keys.map((k) => startDistance(k, w.sound, edits)));
      if (d <= edits) hits.push({ ...w, score: 3.7 + d / 10 });
    }
  }
  hits.sort((a, b) => a.score - b.score || a.thai.length - b.thai.length);
  return { hits: hits.slice(0, limit), total: hits.length };
}

function wordHitsSection({ hits, total }, kind = 'words') {
  const section = document.createElement('div');
  section.className = 'word-hits';
  const head = document.createElement('div');
  head.className = 'word-hits-head';
  head.textContent = `${total} ${kindNoun(kind, total)}`;
  section.appendChild(head);
  const inList = targetWords(kind);
  for (const h of hits) section.appendChild(wordHitRow(h, inList));
  if (total > hits.length) {
    const more = document.createElement('p');
    more.className = 'word-hits-more';
    more.textContent = `Showing the best ${hits.length}. Type more to narrow it down.`;
    section.appendChild(more);
  }
  return section;
}

// A result: tap it to see the word in its topic (the current topic if it's there); 🔁 adds it to
// the target list and 🔊 plays it, as on the Topics page.
function wordHitRow(h, inList) {
  const row = document.createElement('div');
  row.className = 'word-hit';
  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'word-hit-main';
  main.innerHTML = '<span class="word-hit-thai"></span><span class="word-hit-translit"></span><span class="word-hit-english"></span><span class="word-hit-topic"></span>';
  main.querySelector('.word-hit-thai').textContent = h.card.thai;
  main.querySelector('.word-hit-translit').textContent = h.card.translit || '';
  main.querySelector('.word-hit-english').textContent = h.card.english;
  // Its topic: the current one if it's there. A word found only in Reading's passages opens the
  // passage instead (they aren't topics on the Topics page).
  const topicIds = h.deckIds.filter((id) => !isPassage(id));
  const deckId = topicIds.includes(state.currentDeckId) ? state.currentDeckId : topicIds[0];
  if (deckId) {
    const others = topicIds.length - 1;
    main.querySelector('.word-hit-topic').textContent = (resolveScope(deckId)?.name || '') + (others ? ` +${others} more` : '');
    main.title = `Show ${h.card.thai} in its topic`;
    main.addEventListener('click', () => showWordInTopic(h.key, deckId));
  } else {
    const passageId = h.deckIds[0];
    main.querySelector('.word-hit-topic').textContent = `Reading: ${resolveScope(passageId)?.name || ''}`;
    main.title = `Show ${h.card.thai} in its passage`;
    main.addEventListener('click', () => {
      closeDeckPicker();
      openReading(passageId, h.card.thai);
    });
  }
  const rv = reviewButton(h.key, h.card.thai, inList);
  const sp = document.createElement('button');
  sp.type = 'button';
  sp.className = 'row-speak' + (sayingNow(cardSay(h.card)) ? ' playing' : '');
  sp.dataset.say = cardSay(h.card);
  sp.setAttribute('aria-label', `Play ${h.card.thai}`);
  sp.append(speakerIcon());
  sp.addEventListener('click', () => speakerPress(sp, cardSay(h.card)));
  row.append(main, rv, sp);
  return row;
}

// Opens the word's topic on the List page, scrolled to the word and briefly highlighted: in Words, or
// Phrases for a topic of phrases (2026-11-22).
function showWordInTopic(key, deckId) {
  if (state.pickerOpen) state.addingTo = state.pickerFor === 'add' ? state.addTo : null; // as pickScope
  closeDeckPicker();
  const kind = deckOfId(deckId)?.phrases ? 'phrases' : 'words';
  if (state.view !== 'wordlist' || state.kind !== kind) setView('wordlist', { section: kind });
  if (deckId !== state.currentDeckId) selectDeck(deckId);
  else renderWordlist();
  const row = els.wordtableBody.querySelector(`tr[data-key="${CSS.escape(key)}"]`);
  if (!row) return;
  row.scrollIntoView({ block: 'center' });
  row.classList.add('search-hit');
  setTimeout(() => row.classList.remove('search-hit'), 2500);
}

// On touch screens, don't auto-focus a modal's search box: on iOS, focusing an input inside a
// fixed-position sheet shifts the page underneath, after which the sheet can stop scrolling.
const TOUCH_SCREEN = window.matchMedia('(pointer: coarse)').matches;

// With none focused but by a tap, a touch screen's field has the keyboard just while it has the
// focus, and while it does the phone's tab bar goes, as an app's does under its keyboard (html.kb, mobile.css). iOS keeps the bar
// at the foot of the page's full height, which the keyboard doesn't shrink, so the Dictionary's
// results scrolled with the keyboard up showed it halfway up the screen (the user's screenshot,
// 2026-10-19). What's sized to the bar (sizeCards, sizeWritePad) keeps its size meanwhile, and
// the cards fit again when it's back.
const KEYBOARD_FIELDS = 'input[type=text], input[type=search], input[type=number], textarea';
function syncKeyboardUp(field) {
  const up = TOUCH_SCREEN && !!field?.matches?.(KEYBOARD_FIELDS);
  // Type's box and a dialog's are held still instead (holdStill).
  const closes = up && field !== els.typeBox && field !== els.confirmInput && field !== els.tyBox;
  document[closes ? 'addEventListener' : 'removeEventListener']('touchstart', dragStart, { passive: true });
  document[closes ? 'addEventListener' : 'removeEventListener']('touchmove', dragClosesKeyboard, { passive: false });
  if (up === document.documentElement.classList.contains('kb')) return;
  document.documentElement.classList.toggle('kb', up);
  if (!up) fitCardText();
}

// With any other field's keyboard up (the Dictionary's search, Settings' and the picker's, Read's
// and a list's, Settings' numbers), iOS let the page, or the sheet over it, be dragged about under
// the keyboard (the user's report, 2026-10-21). So a drag moves nothing, and once it's more than a
// tap's wobble it closes the keyboard, as an app's search does; the next drag scrolls. One on the
// field itself is left alone (it moves the caret). The listeners are there only while it's up
// (syncKeyboardUp), so they don't slow scrolling otherwise.
let dragFrom = null;
function dragStart(e) {
  const t = e.touches[0];
  dragFrom = t ? { x: t.clientX, y: t.clientY } : null;
}
function dragClosesKeyboard(e) {
  const field = document.activeElement;
  const t = e.touches[0];
  if (!t || e.target === field) return;
  if (e.cancelable) e.preventDefault();
  if (!dragFrom || Math.hypot(t.clientX - dragFrom.x, t.clientY - dragFrom.y) < 8) return;
  // The rest of this drag moves nothing either (these listeners go with the focus; without that it
  // scrolled the rest of the way, the probe).
  document.addEventListener('touchmove', holdTillLifted, { passive: false });
  document.addEventListener('touchend', lifted);
  document.addEventListener('touchcancel', lifted);
  field.blur();
}
function holdTillLifted(e) {
  if (e.cancelable) e.preventDefault();
}
function lifted(e) {
  if (e.touches.length) return;
  document.removeEventListener('touchmove', holdTillLifted, { passive: false });
  document.removeEventListener('touchend', lifted);
  document.removeEventListener('touchcancel', lifted);
}

// While a modal is open the page behind it is locked (html.modal-open), so scrolls stay in the sheet.
function setModalOpen(open) {
  document.documentElement.classList.toggle('modal-open', open);
}

// `addTo`: a list's id, for its Add words (openAddWords); with `stories`, a story list's (Add stories,
// 2026-11-27).
const addToName = () => ((state.addToStories ? storyListById(state.addTo) : listById(state.addTo))?.name || '');
function openDeckPicker({ addTo = null, vocab = false, stories = false, clf = false, typing = false } = {}) {
  state.pickerOpen = true;
  state.lastFocus = document.activeElement;
  els.deckPicker.hidden = false;
  setModalOpen(true);
  els.deckButton.setAttribute('aria-expanded', 'true');
  state.pickerFilter = '';
  els.deckPickerSearch.value = '';
  state.addTo = addTo;
  state.addToStories = !!addTo && stories;
  state.pickerFor = clf ? 'clf' : addTo ? 'add' : vocab ? 'vocab' : typing ? 'typing' : 'study';
  if (clf) { // Classifiers' sets (renderClfPicker), or My Classifiers (renderClfListsPane); the set chosen open
    const set = clfSet();
    els.deckPickerTitle.textContent = addTo ? `Add classifiers to '${clfListById(addTo)?.name || ''}'` : 'Choose classifiers';
    state.pickerPane = set.startsWith('list:') && !addTo ? 'mine' : 'topics';
    renderPickerHead();
    renderDeckPicker();
    els.deckPickerTree.querySelector('.deck-row.current, .scope-all.current')?.scrollIntoView({ block: 'center' });
    if (!TOUCH_SCREEN) setTimeout(() => els.deckPickerSearch.focus(), 0);
    return;
  }
  // The section's kind; Add words', the list's; Vocabulary's, words. The tab of the current choice
  // (one of your lists: My Words; a topic: Topics); Add words' and Vocabulary's, Topics.
  state.pickerOf = addTo ? (stories ? 'stories' : listKind(listById(addTo))) : vocab || typing ? 'words' : state.kind; // Typing's: words and phrases both (pickerModel)
  const nowScope = state.pickerFor === 'study' ? resolveScope(state.currentDeckId) : null;
  state.pickerPane = nowScope?.kind === 'list' || nowScope?.kind === 'stories' ? 'mine' : 'topics';
  if (typing) { // Typing's (2026-12-10): Typing | Topics | My Lists, on the tab of the choice
    const id = getPreferences().typingChoice || '';
    state.pickerPane = id.startsWith('scope:list:') ? 'mine' : id.startsWith('scope:') ? 'topics' : 'typing';
  }
  els.deckPickerTitle.textContent = addTo ? `Add ${stories ? 'stories' : kindNoun(state.pickerOf)} to '${addToName()}'` : vocab ? 'Go through a topic or list' : typing ? 'Choose what to type' : 'Choose a topic or list';
  renderPickerHead();
  // Every open starts from the current choice: its category and group open, the rest closed.
  const current = resolveScope(pickerSelectedId());
  state.expandedCategories.clear();
  state.expandedGroups.clear();
  if (current?.decks[0] && current.kind !== 'stories') {
    const d = current.decks[0];
    state.expandedCategories.add(d.category || 'Uncategorized');
    if (d.group && current.kind !== 'category') state.expandedGroups.add(`${d.category || 'Uncategorized'}::${d.group}`);
  }
  renderDeckPicker();
  els.deckPickerTree.querySelector('.deck-row.current, .scope-all.current')?.scrollIntoView({ block: 'center' });
  // Focus search after the modal becomes visible.
  if (!TOUCH_SCREEN) setTimeout(() => els.deckPickerSearch.focus(), 0);
}

function closeDeckPicker() {
  state.pickerOpen = false;
  els.deckPicker.hidden = true;
  setModalOpen(false);
  els.deckButton.setAttribute('aria-expanded', 'false');
  // Without preventScroll, focusing the topic button scrolled the page to it: picking the same
  // topic again jumped a scrolled-down list (the probe, 2026-10-25: 1500 to 1104).
  if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
    state.lastFocus.focus({ preventScroll: true });
  }
}

// ---------- settings modal ----------

// On a phone Settings is a page (mobile.css), opened from the tab bar's Settings: it stops at the bar,
// whose Settings is lit (html.settings-open), and another tab leaves it (bindEvents). A dialog on
// wider screens. (For a day it was in More's list, which is kept, hidden.)
function openSettings() {
  state.settingsOpen = true;
  document.documentElement.classList.add('settings-open');
  state.lastFocus = document.activeElement;
  els.settingsModal.hidden = false;
  setModalOpen(true);
  closeSettingsCat({ focus: false }); // it opens on its list of sections
  els.settingsSection.scrollTop = 0;
  markSettingsScrolled();
  for (const b of [els.settingsButton, els.tabSettings]) b.setAttribute('aria-expanded', 'true');
  markMore();
  renderSettings();
  if (!TOUCH_SCREEN) setTimeout(() => els.settingsSearch.focus(), 0);
}

// The hairline under Settings' search once its list scrolls under it (mobile.css), as the other
// pages' pinned rows have.
function markSettingsScrolled() {
  els.settingsModal.classList.toggle('scrolled', els.settingsSection.scrollTop > 0);
}

function closeSettings() {
  if (applyTopicsIfChanged()) return; // Topics changed: the app reloads with them
  state.settingsOpen = false;
  document.documentElement.classList.remove('settings-open');
  els.settingsModal.hidden = true;
  setModalOpen(false);
  for (const b of [els.settingsButton, els.tabSettings]) b.setAttribute('aria-expanded', 'false');
  markMore();
  if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
    state.lastFocus.focus();
  }
}

// ---------- the Alphabet ----------

// The Alphabet (2026-10-14, the user's design): the 44 consonants in a grid like the Words page's,
// each opening a dialog (showLetterPop) with its picture, name, class and sound; and its own Browse,
// Recognition and Recall (its Cards page). The letters are Alphabet in Order's cards, with their
// own progress (cardKey: abc:ก) and their own place, mode and direction (useSection).
// The Alphabet's sets (2026-10-14, the user's call): the topic button picks one for both its pages.
// Each set's cards come from Thai Script topics, with their own progress (cardKey).
const ALPHA_SETS = {
  consonants: { label: 'Consonants', topics: ['script-consonants-all'], hint: 'Tap a letter to hear its name. Hold it for its details.' },
  // Vowels Before a Final too (2026-11-10, the user's call: ั was on the page only inside อัว).
  vowels: { label: 'Vowels', topics: ['script-vowels', 'script-diphthongs', 'script-closed-vowels'], hint: 'Tap a vowel to hear it. Hold it for its details.' },
  // Symbols and Digits (2026-12-06, the user's call: ๆ "isn't in the alphabet section"). Symbols: Tone Marks
  // & Symbols' cards, the four tone marks too since 2026-12-14 (the user's call: Tones, the set that had
  // them, became a page of its own), not its ไม้เอก word card. Digits: Thai Numerals' cards written in
  // digits (not its ๐–๙ overview); the ten, then the numbers (renderGlyphGrid's sections).
  symbols: { label: 'Symbols', topics: ['script-marks'], has: (c) => /^(◌[่้๊๋็ั์]|ๆ|ฯ|ฯลฯ)$/.test(c.thai),
    hint: 'Tap a symbol to hear its name. Hold it for its details.' },
  digits: { label: 'Digits', topics: ['numbers-thai-numerals'], has: (c) => /^[๐-๙]/.test(c.thai) && !/^[๐-๙] [๐-๙]/.test(c.thai),
    hint: 'Tap a digit or number to hear it. Hold it for its details.' },
};
// The tone words (the Alphabet's third set till 2026-12-14): a scope built as the sets' are, for Tones'
// Cards, and the words its quizzes ask (pickToneWord). Their cards are still keyed abc:tones:… (cardKey),
// so their progress came with them.
const TONES_SET = { label: 'Tones', topics: ['script-read-tone'] };
const isToneMark = (thai) => /^[◌อ][่้๊๋]$/.test(thai); // a tone mark's card, or its Write item on the faint อ
// The sets drawn as plain tiles (renderGlyphGrid). Which can be written From memory: TRACE_ONLY_SETS.
const GLYPH_SETS = new Set(['symbols', 'digits']);
// Every letter's picture (images/letters/, SVG; all 44 since 2026-10-14). A letter without one would show none.
const LETTER_PICS = {
  ก: 'chicken', ข: 'egg', ฃ: 'bottle', ค: 'buffalo', ฅ: 'person', ฆ: 'bell', ง: 'snake',
  จ: 'plate', ฉ: 'cymbals', ช: 'elephant', ซ: 'chain', ฌ: 'tree', ญ: 'woman', ฎ: 'headdress',
  ฏ: 'ox-goad', ฐ: 'pedestal', ฑ: 'montho', ฒ: 'old-man', ณ: 'novice-monk', ด: 'child',
  ต: 'turtle', ถ: 'bag', ท: 'soldier', ธ: 'flag', น: 'mouse', บ: 'leaf', ป: 'fish', ผ: 'bee',
  ฝ: 'lid', พ: 'tray', ฟ: 'tooth', ภ: 'junk', ม: 'horse', ย: 'giant', ร: 'boat', ล: 'monkey',
  ว: 'ring', ศ: 'pavilion', ษ: 'hermit', ส: 'tiger', ห: 'chest', ฬ: 'kite', อ: 'basin', ฮ: 'owl'
};
const alphaSets = {}; // set -> a scope as resolveScope makes them, for the Cards engine (flashScope)
// A set's parts (2026-11-30, the user's call: the Alphabet had no way to drill a few, as lists do
// elsewhere; ready-made groups, not lists of your own; Consonants just All | Common). Flashcards and
// Write go over the part; Letters keeps every tile, those outside it faded (markAlphaPart).
// prefs.alphaParts, { set: part id }; none, or 'all', is the whole set.
// The rare consonants: ฃ ฅ obsolete, the rest under 0.05% of the letters in the app's Thai (ฌ ฒ ฑ ฏ ฆ ฬ
// ฎ, counted 2026-11-30); the next, ฐ and ฮ at 0.08% (รัฐบาล, ฮา), are kept. Common is the other 35.
const RARE_CONSONANTS = new Set([...'ฃฅฌฒฑฏฆฬฎ']);
const inVowelSection = (i) => (c) => VOWEL_SECTIONS[i].groups.some((g) => g.includes(c.thai));
const ALPHA_PARTS = {
  consonants: [
    { id: 'all', label: 'All', desc: 'Every letter' },
    { id: 'common', label: 'Common', desc: 'Without the 9 rare and obsolete', has: (c) => !RARE_CONSONANTS.has(c.thai) },
  ],
  // The grid's sections (Short and Long too for a day: the user didn't want them, 2026-11-30).
  vowels: [
    { id: 'all', label: 'All', desc: 'Every vowel and shape' },
    { id: 'nine', label: 'The nine', desc: 'Short and long', has: inVowelSection(0) },
    { id: 'diphthongs', label: 'Diphthongs', desc: 'Two vowels in one', has: inVowelSection(1) },
    { id: 'extras', label: 'Extras', desc: 'A final built in, and ฤ ฤๅ', has: inVowelSection(2) },
    { id: 'final', label: 'Before a final', desc: 'How some vowels change', has: inVowelSection(3) },
  ],
};
const alphaPartNow = (set = alphaSetNow()) => (ALPHA_PARTS[set] || []).find((p) => p.has && p.id === getPreferences().alphaParts?.[set]) || null;
const alphaPartCards = (set) => {
  const part = alphaPartNow(set);
  return part ? alphaSets[set].cards.filter(part.has) : alphaSets[set].cards;
};
const alphaSetLabel = (set = alphaSetNow()) => ALPHA_SETS[set].label + (alphaPartNow(set) ? ` · ${alphaPartNow(set).label}` : '');
const alphaPartScopes = {};
let alphaCards = [];  // the consonants: their grid, and their dialog's same-sound and look-alike letters
const alphaSetNow = () => (ALPHA_SETS[getPreferences().alphaSet] ? getPreferences().alphaSet : 'consonants');
const alphaScope = () => {
  const set = alphaSetNow();
  const part = alphaPartNow(set);
  if (!part) return alphaSets[set];
  const whole = alphaSets[set];
  return alphaPartScopes[`${set}:${part.id}`] ||= { ...whole, id: `${whole.id}:${part.id}`, name: alphaSetLabel(set), label: alphaSetLabel(set), cards: whole.cards.filter(part.has) };
};
const tonesScope = () => { addToneDrill(); return alphaSets.tones; };
const onAlphabet = () => state.view === 'alphabet' || state.section === 'alphabet';
const onTones = () => state.view === 'tones' || state.section === 'tones'; // its pages, and its Cards on Flashcards
// The sections with cards of their own on Flashcards, not a kind's (Words, Phrases, Stories): the
// Alphabet's (2026-10-14), and Classifiers' (2026-11-29, the user's call: Flashcards "the same layout
// and features as Alphabet/Words/Phrases", its cards Words' Grammar → Classifiers cards, progress shared).
const OWN_SECTIONS = new Set(['alphabet', 'classifiers', 'tones']); // Tones' Cards since 2026-12-14
const ownSection = (s = state.section) => OWN_SECTIONS.has(s);
const SECTION_PREFS = { alphabet: ['alphaOrderMode', 'alphaDirection'], classifiers: ['clfOrderMode', 'clfDirection'], tones: ['toneOrderMode', 'toneDirection'] };
// Tones' Cards are Browse and Recognition, one way (2026-12-14). Browse only for a few hours, while its
// cards were 2,000 words (the user: "type for example should not be there", "EN-TH in Tones/cards is
// pointless", "only keep browse"); Recognition came back with the decks of facts (toneFactDecks: things to
// know by heart are worth being tested on). No Recall or Type, and no direction switch (styles.css).
const sectionHasMode = (section, mode) => section !== 'tones' || mode === 'practice' || mode === 'test';
const sectionHasDirection = (section, direction) => section !== 'tones' || direction === 'th-en';

function buildAlphabet() {
  for (const [set, def] of Object.entries({ ...ALPHA_SETS, tones: TONES_SET })) {
    const cards = def.topics.flatMap((id) => state.decks.find((d) => d.id === id)?.cards || []).filter(def.has || (() => true))
      .map((c) => ({ ...c, alpha: true, alphaSet: set, pic: set === 'consonants' ? LETTER_PICS[c.thai] || null : null }));
    const id = `alphabet:${set}`;
    const deck = { id, name: def.label, cards };
    alphaSets[set] = { id, kind: 'alphabet', name: def.label, label: def.label, description: '', decks: [deck], cards, deckOf: new Map(cards.map((c) => [cardKey(c), deck])) };
  }
  alphaCards = alphaSets.consonants.cards;
}

// The Tones set's cards: Read the Tone's 25, then every one-syllable word in the topics whose tone
// follows the rules (tones.js; not the loanwords and the like in tone_exceptions.txt, which would
// teach the wrong rule), the most used first: about 1,700 (the user's call, 2026-10-14: 25 was far
// too few). Built the first time the set is used, not at startup: a toneBreakdown each.
let toneDrillAdded = false;
function addToneDrill() {
  if (toneDrillAdded || !alphaSets.tones) return;
  toneDrillAdded = true;
  const scope = alphaSets.tones;
  const have = new Set(scope.cards.map((c) => c.thai));
  const scriptIds = new Set(state.decks.filter((d) => d.category === 'Thai Script').map((d) => d.id));
  const best = new Map(); // thai -> its most used card
  for (const { card, deckIds } of state.cardIndex.values()) {
    if (card.alpha || have.has(card.thai) || !/^[\u0E00-\u0E7F]+$/.test(card.thai) || /[\s-]/.test(card.translit || '')) continue;
    if (deckIds.every((id) => scriptIds.has(id))) continue; // Thai Script's spelling examples
    if ((best.get(card.thai)?.n || 0) >= deckIds.length) continue;
    best.set(card.thai, { card, n: deckIds.length });
  }
  const deck = scope.decks[0];
  for (const { card } of [...best.values()].sort((x, y) => y.n - x.n)) {
    const syl = toneBreakdown(card.thai, card.translit);
    if (syl?.length !== 1 || syl[0].exception) continue;
    const c = { thai: card.thai, translit: card.translit, english: `${syl[0].tone} tone — ${card.english}`, note: toneReason(syl[0]),
      ...(card.say ? { say: card.say } : {}), alpha: true, alphaSet: 'tones', pic: null };
    scope.cards.push(c); // also the deck's (the same array)
    scope.deckOf.set(cardKey(c), deck);
    state.cardIndex.set(cardKey(c), { card: c, deckIds: [scope.id] });
  }
  // The 25, in fives by tone, mixed among themselves, so they still come first, then the words. Browse's
  // order is the same each visit, so the mix and the rare third go by the card, not at random.
  const mix = (c) => [...c.thai].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7);
  const rare = (c) => mix(c) % 10 === 0;
  const tone = (c) => toneOfTranslit(c.translit);
  const first = spreadTones(scope.cards.slice(0, have.size).sort((x, y) => mix(x) * 7919 % 9973 - mix(y) * 7919 % 9973), { rare });
  const rest = spreadTones(scope.cards.slice(have.size), { rare, before: first.slice(-2).map(tone) });
  scope.cards.splice(0, scope.cards.length, ...first, ...rest); // in place: the deck's array too
}

// Tones' cards in an order that rarely says one tone three times running (2026-12-12, the user: "I went
// through about 5 mid tones and no others ... it should be unlikely to get 3+ but it might be possible on
// a rare occasion"; Read the Tone's 25 are in fives, mid first, and the words after fell as they came).
// `cards` stay in order but for a third of a tone in a row, which waits for the next card of another
// tone; one time in ten (`rare`) it's let through, so two alike don't give the third away. `before`:
// the tones just shown. With only one tone left, they come as they are.
function spreadTones(cards, { tone = (c) => toneOfTranslit(c.translit), rare = () => Math.random() < 0.1, before = [] } = {}) {
  const left = cards.slice();
  const out = [];
  const tones = before.slice(-2);
  while (left.length) {
    const [a, b] = tones.slice(-2);
    let i = 0;
    if (b && a === b && tone(left[0]) === b && !rare(left[0])) i = Math.max(0, left.findIndex((c) => tone(c) !== b));
    const [c] = left.splice(i, 1);
    out.push(c);
    tones.push(tone(c));
  }
  return out;
}

// Why a syllable has its tone, from toneBreakdown's reading of it: "High class + ไม้โท: falling."
function toneReason(s) {
  const cls = `${cap(CLASS_NAMES[s.cls])} class` + (s.clsWhy ? ` (${s.clsWhy})` : '');
  const how = s.mark ? ` + ${MARK_NAMES[s.mark]}` : s.column === 'live' ? ', live, no mark' : `, dead (${s.column === 'deadShort' ? 'short' : 'long'}), no mark`;
  return `${cls}${how}: ${s.tone}.`;
}

// The set menu, under the topic button on the Alphabet's pages. A set with parts is a heading that
// opens and closes, its parts rows under it, as the topic picker's tree (2026-11-30, the user's call:
// chips "look weird... more like topics"); built once (buildAlphaParts). A set without parts
// (Symbols, Digits) is picked by its row.
function buildAlphaParts() {
  for (const b of els.alphaSetItems) {
    const set = b.dataset.alphaSet;
    const parts = ALPHA_PARTS[set];
    if (!parts) continue;
    b.classList.add('has-parts');
    b.prepend(Object.assign(document.createElement('span'), { className: 'alpha-set-caret', textContent: '▾', ariaHidden: 'true' }));
    const list = Object.assign(document.createElement('div'), { className: 'alpha-part-list', id: `alpha-parts-${set}` });
    list.dataset.partsFor = set;
    list.setAttribute('role', 'group');
    b.setAttribute('aria-controls', list.id);
    for (const p of parts) {
      const row = Object.assign(document.createElement('button'), { type: 'button', className: 'alpha-part' });
      row.dataset.alphaPart = p.id;
      row.setAttribute('role', 'menuitemradio');
      const span = (className, textContent = '') => Object.assign(document.createElement('span'), { className, textContent });
      const main = span('alpha-part-main');
      main.append(span('alpha-part-name', p.label), span('alpha-part-desc', p.desc || ''));
      row.append(main, span('alpha-part-count'));
      row.addEventListener('click', () => setAlphaSet(set, p.id));
      list.append(row);
    }
    b.after(list);
  }
}
const showAlphaParts = (b, open) => {
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
  document.getElementById(b.getAttribute('aria-controls')).hidden = !open;
};
// A set's row: a heading opens or closes its parts; one without parts is picked.
function alphaSetRowTapped(b) {
  if (!b.classList.contains('has-parts')) return setAlphaSet(b.dataset.alphaSet);
  showAlphaParts(b, b.getAttribute('aria-expanded') !== 'true');
  fitAlphaSetMenu();
}
// Within the screen, above a phone's tab bar; it scrolls when the vowels' parts are open.
function fitAlphaSetMenu() {
  const bar = document.querySelector('.tabs');
  const bottom = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : window.innerHeight;
  els.alphaSetMenu.style.maxHeight = `${Math.max(200, bottom - els.deckButton.getBoundingClientRect().bottom - 18)}px`;
}

function toggleAlphaSets(open = els.alphaSetMenu.hidden) {
  if (!open && els.alphaSetMenu.hidden) return;
  els.alphaSetMenu.hidden = !open;
  els.deckButton.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (!open) return;
  const set = alphaSetNow();
  els.alphaSetItems.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.alphaSet === set ? 'true' : 'false');
    if (b.classList.contains('has-parts')) showAlphaParts(b, b.dataset.alphaSet === set); // the set in use open
  });
  els.alphaSetMenu.querySelectorAll('[data-alpha-part]').forEach((r) => {
    const s = r.closest('[data-parts-for]').dataset.partsFor;
    const part = ALPHA_PARTS[s].find((p) => p.id === r.dataset.alphaPart);
    r.querySelector('.alpha-part-count').textContent = part.has ? alphaSets[s].cards.filter(part.has).length : alphaSets[s].cards.length;
    r.setAttribute('aria-checked', s === set && r.dataset.alphaPart === (alphaPartNow(s)?.id || 'all') ? 'true' : 'false');
  });
  const b = els.deckButton;
  // The bar's width on a phone, to 420 on a wide screen: at a larger text size its notes wrapped in 300
  // (2026-12-07, with the menu's text following Text size).
  const across = Math.min(els.alphaSetMenu.offsetParent.clientWidth - 2 * b.offsetLeft, 420);
  Object.assign(els.alphaSetMenu.style, { top: `${b.offsetTop + b.offsetHeight + 6}px`, left: `${b.offsetLeft}px`, width: `${Math.max(b.offsetWidth, 300, across)}px` });
  fitAlphaSetMenu();
  const on = els.alphaSetMenu.querySelector('.alpha-part[aria-checked="true"]') || [...els.alphaSetItems].find((x) => x.dataset.alphaSet === set);
  if (!TOUCH_SCREEN) on?.focus();
}

// A new set: both pages show it; its cards start afresh (as a new topic does on Cards).
// A part (a row under the set) picks the set too.
function setAlphaSet(set, part = null) {
  toggleAlphaSets(false);
  if (!ALPHA_SETS[set]) return;
  const parts = { ...getPreferences().alphaParts };
  if (part) parts[set] = part;
  if (set === alphaSetNow() && (alphaPartNow(set)?.id || 'all') === (parts[set] || 'all')) return;
  setPreferences({ alphaSet: set, alphaParts: parts });
  delete sectionEngines.alphabet;
  if (state.section === 'alphabet') {
    reloadFlashcards();
    fitCardText();
  }
  renderDeckButton();
  if (state.view === 'alphabet') renderAlphabet();
}

const picSrc = (pic) => `images/letters/${pic}.svg`;

// A card's picture on its back (renderCard, presentEntry): only the Alphabet's have one.
function showPic(img, card) {
  img.hidden = !card?.pic;
  if (!card?.pic) return;
  img.src = picSrc(card.pic);
  img.alt = (card.english.split(' — ')[1] || '').replace(/ \(.*\)$/, '');
}

// A tone card's back (Tones' Cards): its tone's curve on the staff, in the tone's colour, over the
// transliteration (2026-12-14, the user: "we should have the coloured tone image on the back").
function showCardTone(card) {
  // .curve: a Tones fact card's (the chart's, a tone's name, an example word of one syllable):
  // the user, 2026-12-14: "add the tone coloured picture to the back of the cards where appropriate".
  const tone = card?.curve || (card?.alphaSet === 'tones' ? toneOfTranslit(card.translit) : null);
  els.cardTone.hidden = !tone;
  if (!tone) { els.cardTone.replaceChildren(); return; }
  const curve = toneCurve(tone);
  curve.classList.add(`tone-${tone}`);
  curve.setAttribute('role', 'img');
  curve.setAttribute('aria-label', `${tone} tone`);
  els.cardTone.replaceChildren(curve);
}

// A letter's facts, from its card: the sound it starts a syllable with and ends one with (its note
// says "Final: -k", "Never a final", or "No longer used"), its class, and whether it's obsolete.
function letterFacts(c) {
  const [sound, word] = c.english.split(' — ');
  const final = c.note?.match(/Final: (-[a-zʔ]+)/)?.[1] || null;
  const obsolete = /No longer used/.test(c.note || '');
  const cls = consonantClass(c.thai);
  return { sound, word: word?.replace(/ \(obsolete\)$/, ''), final, obsolete, cls };
}

function renderAlphabet() {
  const set = alphaSetNow();
  const writing = getPreferences().alphaPage === 'write';
  els.alphaWrite.hidden = !writing;
  els.alphaTop.hidden = writing;
  if (writing) {
    for (const el of [els.alphaGrid, els.alphaVowels, els.alphaGlyphs]) el.hidden = true;
    renderWrite();
    // Arriving (a tab, the page switch, another set): its name or sound, as moving to it does (the
    // user's call, 2026-10-15). Only straight after a tap: not when the app opens on Write.
    if (navigator.userActivation?.isActive ?? true) speak(cardSay(writeCard()));
    return;
  }
  els.alphaHint.replaceChildren(Object.assign(document.createElement('span'), { className: 'alpha-hint-text', textContent: ALPHA_SETS[set].hint }));
  // One height for the hint or a letter's line (the consonants and vowels: pickAlpha), and the Tones
  // page's hint too, so the pages line up when switching (the user's call); pinned on a phone.
  els.alphaHint.classList.add('line-hint');
  els.alphaTop.classList.add('line-top');
  els.alphaGrid.hidden = set !== 'consonants';
  els.alphaVowels.hidden = set !== 'vowels';
  els.alphaGlyphs.hidden = !GLYPH_SETS.has(set);
  if (GLYPH_SETS.has(set) && els.alphaGlyphs.dataset.set !== set) renderGlyphGrid(set);
  if (set === 'vowels') {
    if (!els.alphaVowels.childElementCount) renderVowelGrid();
    markAlphaPart(set); // before sizing: the tiles shown
    sizeVowelTiles();
  }
  if (set === 'consonants' && !els.alphaGrid.childElementCount) els.alphaGrid.replaceChildren(...alphaCards.map((c) => { // drawn once
    const f = letterFacts(c);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dict-letter letter-tile' + (f.obsolete ? ' obsolete' : '');
    b.lang = 'th';
    b.textContent = c.thai;
    b.title = `${c.thai} ${c.say?.split(' ')[1] || ''}: ${c.english}`;
    b.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
    b.setAttribute('aria-pressed', 'false');
    // The line: its name in the transliteration's yellow, its sound and picture word, and its class
    // in the class's colour, as the dialog has it (2026-10-15, the user's request).
    b.addEventListener('click', () => pickAlpha(els.alphaGrid, b, c, 'consonants', () => showLetterPop(b, c)));
    onLongPress(b, () => showLetterPop(b, c));
    return b;
  }));
  markAlphaPart(set);
}

// The Letters page shows only the set's part: the other tiles, and a vowel group or section left
// empty, are taken out (2026-11-30, the user's call: fading them was pointless, "just don't show them").
function markAlphaPart(set) {
  const grid = { consonants: els.alphaGrid, vowels: els.alphaVowels }[set];
  if (!grid) return;
  const part = alphaPartNow(set);
  for (const b of grid.querySelectorAll('.letter-tile')) b.classList.toggle('out-of-part', !!part && !part.has({ thai: b.textContent }));
  for (const g of grid.querySelectorAll('.letter-group, .vowel-section')) g.classList.toggle('out-of-part', !g.querySelector('.letter-tile:not(.out-of-part)'));
}

// Small tappable chips in a dialog's facts (other letters, a vowel's partner): each opens its own.
function chipRow(items, label, onPick, cls = () => '') {
  const box = document.createElement('div');
  box.className = 'letter-chips';
  for (const item of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `letter-chip ${cls(item)}`;
    b.lang = 'th';
    b.textContent = item.thai;
    b.title = label(item);
    b.addEventListener('click', () => onPick(item));
    box.append(b);
  }
  return box;
}

// Opens the word dialog's frame on these contents (the vowel, tone and mark dialogs); `open` shows
// them again, for ‹ (popEnter).
function openPop(anchor, tr, en, parts, open) {
  if (state.storyReading.active) pauseReadStories();
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  anchor?.classList.add('on');
  els.wordModalTr.textContent = tr;
  els.wordModalEn.textContent = en;
  popEnter(open, { home: true }); // a vowel's, a mark's, the tone table
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  els.wordModalClose.focus({ preventScroll: true });
}

function factList() {
  const dl = document.createElement('dl');
  dl.className = 'letter-facts';
  dl.add = (label, ...value) => {
    const dd = document.createElement('dd');
    dd.append(...value);
    dl.append(Object.assign(document.createElement('dt'), { textContent: label }), dd);
  };
  return dl;
}

function playButton(say, title) {
  const actions = document.createElement('div');
  actions.className = 'pop-actions';
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak' + (sayingNow(say) ? ' playing' : '');
  play.dataset.say = say;
  play.title = title;
  play.setAttribute('aria-label', title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, say));
  actions.append(play);
  return actions;
}

// ---------- the Alphabet: Write ----------

// Tracing (2026-10-14, the user's go-ahead after the plan): the consonant shows faintly on a square
// pad, in the app's looped font, as large as fits; you trace it with a finger and press Check. Scored against the font's
// own shape at WRITE_N × WRITE_N: how much of your line is on the letter (within a band either side)
// and how much of the letter your line covers. What it missed shows red. Where a letter has one head
// loop (found in the glyph as its one loop-sized hole), a green dot marks where to start, and starting
// elsewhere gets a tip; letters with two such loops (ฆ ฉ ฌ ญ ฎ ฏ ฐ ฒ ณ น ม ษ ห) have no dot, which loop
// is the head being unsure, and ก ธ have no head.
const WRITE_N = 240;
const WRITE_INK = 14;        // the line's width as the checks take it, at WRITE_N
const WRITE_LINE = 7;        // the line as the pad shows it: half that (2026-10-15, the user's call: too thick)
// Loosened 2026-10-14 after the user found the check too strict: a finger wobbles more than the
// simulated tracing did (it was band 10, reach 6, passing at 75% on and 85% covered).
const WRITE_BAND = 16;       // how far off the letter a line may stray
const WRITE_REACH = 12;      // how near a line must pass to cover the letter
const WRITE_PASS = { onLetter: 0.6, covered: 0.7 };
const MEMORY_PASS = { f1: 0.65 }; // From memory without the model: its score at the tolerances above, to pass
const MODEL_PASS = { rival: 0.6 }; // From memory with it: another letter named at this; to pass, WRITE_CHECK
// How strict From memory is (Settings → Writing, 2026-10-15, the user's call: Lenient, the first rule,
// passed a loose ธ). A consonant: the model's first pick (among the consonants) at `own`, or Lenient's
// first pick or 10%; Strict, the drawing's shape on the letter's (writeScore's f1) too. A vowel's or
// mark's part: first among its place's shapes at `place` of them, and `whole` of the model's belief.
// Calibrated on Burapha-TH's test writers: right consonants pass 98.8% / 95.6% / ~89%, another
// letter 0.2% / 0.03% / 0.01%; right parts 98.5% / 97.2% / 95.0%.
const WRITE_CHECK = {
  lenient: { own: 0.1, either: true, part: { whole: 0.1, either: true },
    help: 'Your letter passes if the model thinks it at all likely: a loose drawing can pass.' },
  normal: { own: 0.6, part: { place: 0.8, whole: 0.1 },
    help: 'It must be the model\'s first choice, and fairly sure of it.' },
  strict: { own: 0.85, shape: 0.6, part: { place: 0.9, whole: 0.2 },
    help: 'First choice and very sure, and its shape must match the letter\'s.' },
};
const writeCheck = () => WRITE_CHECK[getSettings().writeCheck] || WRITE_CHECK.normal;
const surePct = (p) => ` · ${Math.round(p * 100)}%`;
// From memory tells letters apart at the first, tighter tolerances, or a look-alike's small part
// (ป's tail) would vanish in the loose band: the letter asked for must be within `behind` of the best
// match there, and a rival is named if it wins by more and scores `rival`.
const TELL_APART = { band: 10, reach: 6, behind: 0.05, rival: 0.8 };
const writeFont = (px) => `${px}px "Learn Thai Looped"`;
const write = { strokes: [], drawing: false, result: null, back: [], shown: null }; // back: From memory's letters so far, for ‹; shown: the set and item drawn on (renderWrite)
// From memory needs the handwriting model to know the item. Since the third model (2026-12-06, the user:
// "writing digits is very valuable") it knows every set's: the digits and ๆ too (tools/train_writing.py).
// A set here would be Trace only.
const TRACE_ONLY_SETS = new Set();
const writeMemory = () => getPreferences().writeMode === 'memory' && !TRACE_ONLY_SETS.has(alphaSetNow());
// Consonants a learner mixes up by their look: the Look-alike Letters topic's groups (its board, read
// from decks.json, so the topic stays the source) and these, which it doesn't have. The Alphabet's
// Recognition offers them as the wrong answers (2026-12-02, the user's call: "too easy as-is", with
// ด/ต, ค/ฅ and ผ/พ as examples). Written for Write's messages (WRITE_LOOKALIKES), which never used them;
// its check scores all 44. ฌ/ณ added from a pixel comparison of the app's font (0.94, as close as ม/ฆ).
const MORE_LOOKALIKES = [['บ', 'ป', 'ษ'], ['ค', 'ศ', 'ฅ'], ['ด', 'ต', 'ค'], ['ข', 'ช', 'ซ', 'ฃ'], ['ผ', 'พ'], ['ฝ', 'ฟ'],
  ['ถ', 'ภ'], ['ฎ', 'ฏ'], ['ท', 'ฑ'], ['ม', 'ฆ'], ['น', 'ม'], ['ห', 'ฬ'], ['ฌ', 'ณ']];
const lookalikesOf = (ch) => {
  const board = state.decks.find((d) => d.id === 'script-lookalikes')?.board?.groups || [];
  return [...new Set([...board, ...MORE_LOOKALIKES].filter((g) => g.includes(ch)).flat())].filter((x) => x !== ch);
};
const writeShapes = new Map(); // letter -> { target, band, count, head }

// What Write practises, by the Alphabet's set (2026-10-15, the user's call): the consonants; the
// vowels, written round a faint อ that holds the consonant's place; the marks (Symbols: the four tone marks among them), on a faint
// อ. Each set keeps its place (prefs).
const WRITE_CARRIER = 'อ';
let writeSymbolItems = null;
function writeItems() {
  const set = alphaSetNow();
  if (set === 'vowels') return alphaPartCards('vowels'); // the set's part (ALPHA_PARTS)
  // Symbols: a mark on the faint อ, the tone marks among them (theirs was Tones' Write till 2026-12-14);
  // Digits: the ten (2026-12-06).
  if (set === 'symbols') {
    // Made once: checkWrite knows the item by identity. card: for its dialog.
    return writeSymbolItems ||= alphaSets.symbols.cards.map((c) => ({ ...c, thai: c.thai.replace('◌', WRITE_CARRIER), card: c }));
  }
  if (set === 'digits') return alphaSets.digits.cards.filter((c) => /^[๐-๙]$/.test(c.thai));
  return alphaPartCards('consonants');
}
const WRITE_INDEX_PREF = { consonants: 'writeIndex', vowels: 'writeVowelIndex', symbols: 'writeSymbolIndex', digits: 'writeDigitIndex' };
const writeIndexPref = () => WRITE_INDEX_PREF[alphaSetNow()] || 'writeIndex';
const writeIndex = () => Math.min(Math.max(getPreferences()[writeIndexPref()] | 0, 0), writeItems().length - 1);
const writeCard = () => writeItems()[writeIndex()];
// Where a vowel's or mark's carrier อ is in its form (เอือ: 1), or -1 (the consonants; ฤ ฤๅ).
const writeCarrierAt = (ch) => (alphaSetNow() !== 'consonants' && ch.length > 1 ? ch.indexOf(WRITE_CARRIER) : -1);
// The carrier rubbed out of a drawing of the whole form (its fill and a hair round it), so only
// the vowel's or mark's own strokes are left: at the form's origin plus the advance of what's before it.
function eraseCarrier(x, ch, at, p) {
  if (at < 0) return;
  x.save();
  x.globalCompositeOperation = 'destination-out';
  x.lineWidth = 3;
  x.lineJoin = 'round';
  const dx = x.measureText(ch.slice(0, at)).width;
  x.fillText(WRITE_CARRIER, p.x + dx, p.y);
  x.strokeText(WRITE_CARRIER, p.x + dx, p.y);
  x.restore();
}

// Where the letter sits on a pad `size` across: as large as fits in 80% of it, its ink centred. `scale`
// is its font size against 62% of the pad, the size the head-loop limits were measured at.
function placeGlyph(x, ch, size) {
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  x.font = writeFont(100);
  let m = x.measureText(ch);
  const px = Math.min(size * 0.8 * 100 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    size * 0.8 * 100 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), size * 0.95);
  x.font = writeFont(px);
  m = x.measureText(ch);
  return {
    x: size / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    y: size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    scale: px / (size * 0.62),
  };
}

function writeMask(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = WRITE_N;
  const x = c.getContext('2d', { willReadFrequently: true });
  draw(x);
  const d = x.getImageData(0, 0, WRITE_N, WRITE_N).data;
  const m = new Uint8Array(WRITE_N * WRITE_N);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 100 ? 1 : 0;
  return m;
}

// The letter's shape, the band around it, and its head: the one loop-sized enclosed hole, or none.
function writeShape(ch) {
  const at = writeCarrierAt(ch);
  const key = `${ch}|${at}`;
  if (writeShapes.has(key)) return writeShapes.get(key);
  const target = writeMask((x) => { const p = placeGlyph(x, ch, WRITE_N); x.fillText(ch, p.x, p.y); eraseCarrier(x, ch, at, p); });
  const bandOf = (w) => writeMask((x) => {
    const p = placeGlyph(x, ch, WRITE_N);
    x.lineWidth = w * 2;
    x.lineJoin = 'round';
    x.strokeText(ch, p.x, p.y);
    x.fillText(ch, p.x, p.y); // the carrier's place too: tracing the faint อ as well is no fault
  });
  const band = bandOf(WRITE_BAND);
  const bandTight = bandOf(TELL_APART.band);
  const N = WRITE_N;
  const k = placeGlyph(document.createElement('canvas').getContext('2d'), ch, N).scale ** 2; // the loop limits, at this size
  const seen = new Uint8Array(N * N);
  const loops = [];
  for (let s = 0; s < N * N; s++) {
    if (target[s] || seen[s]) continue;
    let area = 0, sx = 0, sy = 0, edge = false;
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const p = stack.pop();
      const px = p % N, py = (p / N) | 0;
      area++; sx += px; sy += py;
      if (!px || !py || px === N - 1 || py === N - 1) edge = true;
      for (const [q, ok] of [[p - 1, px > 0], [p + 1, px < N - 1], [p - N, py > 0], [p + N, py < N - 1]]) {
        if (ok && !target[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    if (!edge && area >= 100 * k && area <= 150 * k) loops.push([sx / area, sy / area]); // a head-sized loop
  }
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  target.forEach((v, i) => { if (v) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  const head = alphaSetNow() === 'consonants' && loops.length === 1 ? loops[0] : null; // where to start: consonants' heads
  // The carrier's box, 0..1 (From memory sorts a vowel's strokes by where they are against it).
  let carrierBox = null;
  if (at >= 0) {
    const cm = writeMask((x) => { const p = placeGlyph(x, ch, WRITE_N); x.fillText(WRITE_CARRIER, p.x + x.measureText(ch.slice(0, at)).width, p.y); });
    let cx0 = N, cy0 = N, cx1 = 0, cy1 = 0;
    cm.forEach((v, i) => { if (v) { const x = i % N, y = (i / N) | 0; cx0 = Math.min(cx0, x); cx1 = Math.max(cx1, x); cy0 = Math.min(cy0, y); cy1 = Math.max(cy1, y); } });
    carrierBox = [cx0 / N, cy0 / N, cx1 / N, cy1 / N];
  }
  const shape = { target, band, bandTight, count: target.reduce((n, v) => n + v, 0), head, box: [x0, y0, x1, y1], carrierBox };
  writeShapes.set(key, shape);
  return shape;
}

// The strokes, drawn `width` wide on a pad `size` across; `fit` maps a point first (From memory's
// drawing, scaled onto a letter's box).
function drawStrokes(x, size, width, fit = (p) => p) {
  x.lineWidth = width;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  for (const s of write.strokes) {
    x.beginPath();
    s.map(fit).forEach(([u, v], i) => (i ? x.lineTo(u * size, v * size) : x.moveTo(u * size, v * size)));
    if (s.length === 1) { const [u, v] = fit(s[0]); x.lineTo(u * size + 0.01, v * size); }
    x.stroke();
  }
}

// ---------- From memory's handwriting model (tools/train_writing.py, 2026-10-15) ----------
// A small network trained on Burapha-TH, real handwriting of the 44 consonants by over a thousand
// Thai writers (the user's call, when the shape matching proved too strict): it says which letter a
// drawing is, as a probability for each. data/write-model.bin: a header (the layers, their weights'
// places) and float16 weights; run here in plain JavaScript (a few tens of milliseconds).
const WRITE_MODEL_LINE = 2.8; // the lines' width in its 48 box: the handwriting's median (train_writing.py prep)
let writeModelLoad = null;
function writeModel() {
  writeModelLoad ||= fetch('data/write-model.bin').then((r) => {
    if (!r.ok) throw new Error(`write model: ${r.status}`);
    return r.arrayBuffer();
  }).then((buf) => {
    const len = new DataView(buf).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
    const half = new Uint16Array(buf, 4 + len);
    const f16 = (h) => {
      const e = (h >> 10) & 31, f = h & 1023, s = h & 0x8000 ? -1 : 1;
      return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15);
    };
    const take = ({ offset, shape }) => Float32Array.from(half.subarray(offset, offset + shape.reduce((a, b) => a * b, 1)), f16);
    head.layers = head.layers.map((l) => (l.w ? { ...l, shape: l.w.shape, w: take(l.w), b: take(l.b) } : l));
    return head;
  });
  writeModelLoad.catch(() => { writeModelLoad = null; }); // try again next time
  return writeModelLoad;
}

// The model on one image (size × size, 0..1): a probability per letter (model.letters' order).
function runWriteModel(m, input) {
  let x = input;
  let c = 1;
  let h = m.size;
  let w = m.size;
  for (const l of m.layers) {
    if (l.type === 'conv') {
      const [co, ci, k] = l.shape;
      const r = (k - 1) / 2;
      const out = new Float32Array(co * h * w);
      for (let o = 0; o < co; o++) {
        const ob = o * h * w;
        out.fill(l.b[o], ob, ob + h * w);
        for (let i = 0; i < ci; i++) {
          const ib = i * h * w;
          for (let ky = 0; ky < k; ky++) {
            for (let kx = 0; kx < k; kx++) {
              const wt = l.w[((o * ci + i) * k + ky) * k + kx];
              if (!wt) continue;
              const dy = ky - r, dx = kx - r;
              const y0 = Math.max(0, -dy), y1 = Math.min(h, h - dy), x0 = Math.max(0, -dx), x1 = Math.min(w, w - dx);
              for (let y = y0; y < y1; y++) {
                const orow = ob + y * w, irow = ib + (y + dy) * w + dx;
                for (let xx = x0; xx < x1; xx++) out[orow + xx] += wt * x[irow + xx];
              }
            }
          }
        }
      }
      x = out;
      c = co;
    } else if (l.type === 'relu') {
      for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0;
    } else if (l.type === 'pool') {
      const h2 = h >> 1, w2 = w >> 1;
      const out = new Float32Array(c * h2 * w2);
      for (let i = 0; i < c; i++) {
        for (let y = 0; y < h2; y++) {
          for (let xx = 0; xx < w2; xx++) {
            const a = i * h * w + 2 * y * w + 2 * xx;
            out[(i * h2 + y) * w2 + xx] = Math.max(x[a], x[a + 1], x[a + w], x[a + w + 1]);
          }
        }
      }
      x = out;
      h = h2;
      w = w2;
    } else if (l.type === 'dense') {
      const [no, ni] = l.shape;
      const out = new Float32Array(no);
      for (let o = 0; o < no; o++) {
        let s = l.b[o];
        for (let i = 0; i < ni; i++) s += l.w[o * ni + i] * x[i];
        out[o] = s;
      }
      x = out;
      c = no;
      h = w = 1;
    }
  }
  const top = Math.max(...x);
  const e = Array.from(x, (v) => Math.exp(v - top));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}

// The drawing as the model sees it (train_writing.py normalize): cropped to its ink, fitted into the
// model's box with `inner` on the long side, centred, shape kept, its lines WRITE_MODEL_LINE wide.
function writeImage(m, strokes = write.strokes) {
  const pts = strokes.flat();
  const ux0 = Math.min(...pts.map((p) => p[0])), ux1 = Math.max(...pts.map((p) => p[0]));
  const uy0 = Math.min(...pts.map((p) => p[1])), uy1 = Math.max(...pts.map((p) => p[1]));
  const k = (m.inner - WRITE_MODEL_LINE) / Math.max(ux1 - ux0, uy1 - uy0, 1e-3);
  const cx = (ux0 + ux1) / 2, cy = (uy0 + uy1) / 2;
  const canvas = Object.assign(document.createElement('canvas'), { width: m.size, height: m.size });
  const x = canvas.getContext('2d');
  x.strokeStyle = '#000';
  x.lineWidth = WRITE_MODEL_LINE;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const at = ([u, v]) => [(u - cx) * k + m.size / 2, (v - cy) * k + m.size / 2];
  for (const s of strokes) {
    x.beginPath();
    s.map(at).forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v)));
    if (s.length === 1) { const [u, v] = at(s[0]); x.lineTo(u + 0.01, v); }
    x.stroke();
  }
  const d = x.getImageData(0, 0, m.size, m.size).data;
  return Float32Array.from({ length: m.size * m.size }, (_, i) => d[i * 4 + 3] / 255);
}

// The model's probabilities for some strokes, as a map from character to probability (all of its
// classes: the consonants' model has 44, the second 68).
function modelProbs(model, strokes) {
  const p = runWriteModel(model, writeImage(model, strokes));
  return new Map([...model.letters].map((ch, i) => [ch, p[i]]));
}

// ---------- From memory: vowels and tone marks (2026-10-15) ----------
// Written round the faint อ: the strokes sorted by where they are against it (before, above, below,
// after; on it, the carrier itself, set aside), each place's strokes read by the model, and the
// parts compared with the form's. A part passes if the model gives it PART_PASS of its whole
// belief (all 68 shapes: among a place's few, a scribble would score); another shape is named only
// when the model is sure of it among those that go there.
const PART_SLOT = (ch) => ('เแโใไ'.includes(ch) ? 'before' : 'ัิีึื็่้๊๋์'.includes(ch) ? 'above' : 'ุู'.includes(ch) ? 'below' : 'after');
const SLOT_SHAPES = { before: 'เแโใไ', above: 'ัิีึื็่้๊๋์', below: 'ุู', after: 'ะาำอยว' };
const SLOT_WORDS = { before: 'in front', above: 'above', below: 'below', after: 'after the อ' };
const SLOT_HEADS = { before: 'In front', above: 'Above', below: 'Below', after: 'After' };
const TONE_MARKS = '่้๊๋';
const PART_PASS = { rival: 0.6 }; // another shape named at this, among its place's; to pass, WRITE_CHECK's `part`
const partName = (ch) => ('ัิีึื็่้๊๋์ุู'.includes(ch) ? `◌${ch}` : ch);
const writeParts = (form) => {
  const at = form.indexOf(WRITE_CARRIER);
  return [...form].filter((_, i) => i !== at).map((ch) => ({ ch, slot: PART_SLOT(ch) }));
};
const strokeBox = (s) => [Math.min(...s.map((p) => p[0])), Math.min(...s.map((p) => p[1])), Math.max(...s.map((p) => p[0])), Math.max(...s.map((p) => p[1]))];

// Strokes that touch (a point of one within `gap` of the other's) are one part, however many pieces
// it was drawn in, and its place is the whole part's.
function joinTouching(strokes, gap = 0.015) {
  const parent = strokes.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const near = (a, b) => a.some((p) => b.some((q) => Math.abs(p[0] - q[0]) < gap && Math.abs(p[1] - q[1]) < gap));
  for (let i = 0; i < strokes.length; i++) {
    for (let j = i + 1; j < strokes.length; j++) if (find(i) !== find(j) && near(strokes[i], strokes[j])) parent[find(i)] = find(j);
  }
  const parts = new Map();
  strokes.forEach((s, i) => parts.set(find(i), [...(parts.get(find(i)) || []), s]));
  return [...parts.values()];
}

// A part's place against the carrier's box: its middle left of it is before (เ แ โ ใ ไ, tall,
// beside the อ); all of it over the อ's top is above, wherever across (a tone mark sits over the
// อ's right edge); all of it under the อ's foot is below; its middle right of it is after; the rest
// is the carrier itself (a learner who writes the อ too).
function partSlot(strokes, b) {
  const [x0, y0, x1, y1] = strokeBox(strokes.flat());
  const cx = (x0 + x1) / 2;
  const w = b[2] - b[0], h = b[3] - b[1];
  if (cx < b[0]) return 'before';
  if (y1 < b[1] + h * 0.15) return 'above';
  if (y0 > b[3] - h * 0.15) return 'below';
  if (cx > b[2] - w * 0.15) return 'after';
  return 'carrier';
}

// Strokes in a place, split into `n` parts at the widest gaps between them, left to right.
function splitParts(strokes, n) {
  if (n <= 1 || strokes.length <= 1) return [strokes];
  const sorted = [...strokes].sort((a, b) => strokeBox(a)[0] - strokeBox(b)[0]);
  let right = strokeBox(sorted[0])[2];
  const gaps = [];
  for (let i = 1; i < sorted.length; i++) {
    const [x0, , x1] = strokeBox(sorted[i]);
    gaps.push({ i, gap: x0 - right });
    right = Math.max(right, x1);
  }
  const cuts = gaps.sort((a, b) => b.gap - a.gap).slice(0, n - 1).map((g) => g.i).sort((a, b) => a - b);
  const bounds = [0, ...cuts, sorted.length];
  return bounds.slice(0, -1).map((from, k) => sorted.slice(from, bounds[k + 1]));
}

// { pass, text, detail } for a vowel's or tone mark's drawing (the set's form c.thai, its shape).
function checkParts(c, shape, model) {
  const tones = isToneMark(c.thai); // a tone mark (in Symbols): read among the four, and its messages
  const parts = writeParts(c.thai);
  const read = (strokes, shapes) => {
    const probs = modelProbs(model, strokes);
    const among = [...shapes].map((ch) => ({ ch, p: probs.get(ch) || 0 }));
    const sum = among.reduce((a, x) => a + x.p, 0) || 1;
    return { probs, best: among.sort((a, b) => b.p - a.p)[0], sure: among[0].p / sum, share: (ch) => (probs.get(ch) || 0) / sum };
  };
  const rule = writeCheck().part;
  let least = 1; // the least sure part, for the feedback
  // ฤ ฤๅ ฯ ฯลฯ ๆ and the digits have no carrier: each part, left to right, read among the consonants and
  // ฤ ฦ ฯ ๆ, or a digit among the digits (Symbols and Digits, 2026-12-06); ๅ, which the model doesn't
  // know, only has to be there.
  if (!shape.carrierBox) {
    const groups = splitParts(write.strokes, parts.length);
    const among = alphaSetNow() === 'digits' ? [...model.letters].filter((ch) => /[๐-๙]/.test(ch)).join('')
      : [...model.letters].filter((ch) => alphaCards.some((a) => a.thai === ch) || 'ฤฦฯๆ'.includes(ch)).join('');
    if (parts.some((p) => !among.includes(p.ch) && /[๐-๙ๆ]/.test(p.ch))) return { pass: false, text: 'Needs the newer handwriting model: reload the app' }; // an older model, cached
    let least = 1;
    const detail = {};
    for (const [k, p] of parts.entries()) {
      if (!groups[k]) return { pass: false, text: `Missing ${p.ch}${k ? ' after' : ''}`, detail };
      if (!model.letters.includes(p.ch)) continue;
      const r = read(groups[k], among);
      const own = r.probs.get(p.ch) || 0;
      detail[`${k}${p.ch}`] = +own.toFixed(3);
      const first = r.best.ch === p.ch;
      const ok = rule.either ? first || own >= rule.whole : first && r.share(p.ch) >= rule.place && own >= rule.whole;
      if (!ok) return { pass: false, text: parts.length > 1 ? `Not quite: the ${['first', 'second', 'third'][k] || 'last'} part should be ${p.ch}` : 'Not quite', detail };
      least = Math.min(least, r.share(p.ch));
    }
    return { pass: true, text: `✓ ${c.thai}${surePct(least)}`, detail };
  }
  const bySlot = { before: [], above: [], below: [], after: [] };
  for (const part of joinTouching(write.strokes)) {
    const slot = partSlot(part, shape.carrierBox);
    if (slot !== 'carrier') bySlot[slot].push(...part);
  }
  const want = (slot) => parts.filter((p) => p.slot === slot);
  // ำ's circle sits over the อ's right edge: with nothing wanted above, it's part of ำ.
  if (!want('above').length && want('after').some((p) => p.ch === 'ำ')) bySlot.after.push(...bySlot.above.splice(0));
  const problems = [];
  const detail = {};
  for (const slot of ['before', 'above', 'below', 'after']) {
    const wanted = want(slot);
    const strokes = bySlot[slot];
    if (!wanted.length) {
      if (strokes.length) problems.push(tones ? 'A tone mark goes above' : `Nothing goes ${SLOT_WORDS[slot]}`);
      continue;
    }
    if (!strokes.length) {
      problems.push(tones ? 'Write the mark above the อ' : `Missing ${wanted.map((p) => partName(p.ch)).join(' ')} ${SLOT_WORDS[slot]}`);
      continue;
    }
    const groups = splitParts(strokes, wanted.length);
    wanted.forEach((p, k) => {
      if (!groups[k]) { problems.push(`Missing ${partName(p.ch)} ${SLOT_WORDS[slot]}`); return; }
      const r = read(groups[k], tones ? TONE_MARKS : SLOT_SHAPES[slot]);
      const own = r.probs.get(p.ch) || 0;
      const share = r.share(p.ch);
      least = Math.min(least, share);
      detail[p.ch] = { own: +own.toFixed(3), share: +share.toFixed(3), best: r.best.ch, sure: +r.sure.toFixed(2) };
      const first = r.best.ch === p.ch;
      if (rule.either ? own >= rule.whole || first && own >= rule.whole / 4 : first && share >= rule.place && own >= rule.whole) return;
      problems.push(r.best.ch !== p.ch && r.sure >= PART_PASS.rival
        ? `${SLOT_HEADS[slot]}: ${partName(p.ch)}, not ${partName(r.best.ch)}`
        : `${SLOT_HEADS[slot]}: should be ${partName(p.ch)}`);
    });
  }
  const pass = !problems.length;
  return { pass, text: pass ? `✓ ${tones ? c.say : c.thai}${surePct(least)}` : problems[0], detail }; // the first problem: one line
}

// From memory: the drawing, wherever and however big, scaled (keeping its shape) and centred onto a
// letter's box on the pad, so it can be laid over the letter.
function fitTo(shape) {
  const pts = write.strokes.flat();
  const ux0 = Math.min(...pts.map((p) => p[0])), ux1 = Math.max(...pts.map((p) => p[0]));
  const uy0 = Math.min(...pts.map((p) => p[1])), uy1 = Math.max(...pts.map((p) => p[1]));
  const [gx0, gy0, gx1, gy1] = shape.box.map((v) => v / WRITE_N);
  const k = Math.min((gx1 - gx0) / Math.max(ux1 - ux0, 1e-3), (gy1 - gy0) / Math.max(uy1 - uy0, 1e-3));
  const ucx = (ux0 + ux1) / 2, ucy = (uy0 + uy1) / 2, gcx = (gx0 + gx1) / 2, gcy = (gy0 + gy1) / 2;
  return ([u, v]) => [gcx + (u - ucx) * k, gcy + (v - ucy) * k];
}

// How well the drawing (through `fit`) matches a letter: on (the line's share on it), covered (its
// share under the line), and the two together (f1).
function writeScore(shape, fit, tight = false) {
  const ink = writeMask((x) => drawStrokes(x, WRITE_N, WRITE_INK, fit));
  const reach = writeMask((x) => drawStrokes(x, WRITE_N, WRITE_INK + (tight ? TELL_APART.reach : WRITE_REACH) * 2, fit));
  const band = tight ? shape.bandTight : shape.band;
  let inked = 0, onLetter = 0, covered = 0;
  const missed = new Uint8Array(ink.length);
  for (let i = 0; i < ink.length; i++) {
    if (ink[i]) { inked++; if (band[i]) onLetter++; }
    if (shape.target[i]) { if (reach[i]) covered++; else missed[i] = 1; }
  }
  const on = inked ? onLetter / inked : 0;
  const cov = covered / shape.count;
  return { on, cov, f1: on + cov ? (2 * on * cov) / (on + cov) : 0, ink: inked / shape.count, missed }; // ink: the line's area against the letter's
}

function renderWrite() {
  const c = writeCard();
  if (!c) return;
  const set = alphaSetNow();
  // Another item (another set, or any way but ‹ ›, which clear it themselves): a clean pad (2026-10-16,
  // the user's report: a vowel traced stayed on the pad over the consonant after switching sets).
  // From memory's ‹ history is the set's places, so it goes with the set.
  const shown = `${set}:${c.thai}`;
  if (write.shown !== shown) {
    if (write.shown?.split(':')[0] !== set) write.back = [];
    write.strokes = [];
    write.result = null;
    write.drawing = false;
    write.shown = shown;
  }
  document.querySelectorAll('[data-write-mode]').forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.writeMode === (writeMemory() ? 'memory' : 'trace') ? 'true' : 'false');
    b.disabled = b.dataset.writeMode === 'memory' && TRACE_ONLY_SETS.has(set); // no model for them yet
  });
  if (writeMemory()) writeModel().catch(() => {}); // ready by the first Check
  // The Letters page's line (alphaLineText), the user's call (2026-10-15): the letter, then its rows.
  // From memory names it without showing it: a consonant's picture in the letter's place; a vowel or
  // mark, which have none, an empty box. The letter keeps its room either way (hidden From memory,
  // its slot at least the picture's width), so the rows don't move between Trace and From memory.
  const slot = Object.assign(document.createElement('button'), { type: 'button', className: 'write-slot', title: 'Hear it' });
  slot.addEventListener('click', () => speak(cardSay(c)));
  const glyph = Object.assign(document.createElement('span'), { className: 'alpha-line-glyph', lang: 'th', textContent: c.thai });
  slot.append(glyph);
  if (writeMemory()) {
    glyph.style.visibility = 'hidden';
    slot.append(c.pic ? Object.assign(document.createElement('img'), { className: 'alpha-line-pic write-cover', src: picSrc(c.pic), alt: '', width: 52, height: 52 })
      : Object.assign(document.createElement('span'), { className: 'write-blank write-cover' }));
  }
  const words = Object.assign(document.createElement('span'), { className: 'alpha-line-text' });
  // Details, as on the Letters page (the user's call): its dialog. From memory it would give the
  // answer away, so it's there (taking its room) only once the drawing is checked (drawWritePad).
  // A speaker (the user's call, 2026-10-15): the name or sound again; lit while it plays (markSpeakers).
  // At the row's right end, so it stays put From memory, where Details waits hidden before it.
  const say = Object.assign(document.createElement('button'), { type: 'button', className: 'row-speak write-speak', title: 'Hear it' });
  say.setAttribute('aria-label', 'Hear it');
  say.dataset.say = cardSay(c);
  say.append(speakerIcon());
  say.addEventListener('click', () => speakerPress(say, cardSay(c)));
  const details = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost alpha-line-more', textContent: 'Details ›' });
  details.addEventListener('click', () => (set === 'vowels' ? showVowelPop(details, c) : isToneMark(c.thai) ? showMarkPop(details, c.card)
    : GLYPH_SETS.has(set) ? showWordPop(details, c.card || c) : showLetterPop(details, c)));
  els.writeName.replaceChildren(slot, words, details, say); // the speaker at the right, Details before it (the user's call)
  fillAlphaText(words, c, set);
  sizeWritePad();
  document.fonts.load(writeFont(100), c.thai).then(drawWritePad);
  drawWritePad();
}

// The pad as big as the screen leaves (2026-10-15, the user's reports: on an iPhone 12 Pro in Safari
// the ‹ Check › row sat under the tab bar; then, as Cards' card does): on a phone the width it has and
// the height down to the buttons, which sit 12 px above the tab bar (taller than wide on a tall screen,
// shorter on a short one; the buttons 18 px under it and 18 above the tab bar, as Cards'); on a wider screen, square. Its drawing square, the largest that fits, is
// in its middle (writeSquare): the letter, the strokes and the checks are in that square's terms.
function sizeWritePad() {
  const pad = els.writeCanvas.parentElement;
  if (els.alphaWrite.hidden || !pad.offsetParent) return;
  if (document.documentElement.classList.contains('kb')) return; // a field's keyboard up, the tab bar hidden: as it was
  pad.style.height = '';
  const full = pad.clientWidth;
  if (!PHONE_LAYOUT.matches) { pad.style.height = `${full}px`; return; }
  const floor = document.querySelector('.tabs').getBoundingClientRect().top;
  const top = pad.getBoundingClientRect().top + window.scrollY; // where it sits with the page at its top
  pad.style.height = `${Math.max(200, Math.floor(floor - top - 18 - els.writeActions.offsetHeight - 18))}px`; // the buttons in the middle of 36 px, as Cards'
}

// The pad's drawing square: its side and where it starts in the pad (CSS pixels).
function writeSquare(w, h) {
  const S = Math.min(w, h);
  return { S, ox: (w - S) / 2, oy: (h - S) / 2 };
}

function drawWritePad() {
  const canvas = els.writeCanvas;
  const PW = canvas.clientWidth, PH = canvas.clientHeight;
  if (!PW || !PH) return;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(PW * dpr) || canvas.height !== Math.round(PH * dpr)) {
    canvas.width = Math.round(PW * dpr);
    canvas.height = Math.round(PH * dpr);
  }
  const x = canvas.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, PW, PH);
  // Everything from here in the drawing square, W across (writeSquare).
  const { S: W, ox, oy } = writeSquare(PW, PH);
  const toSquare = () => x.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
  toSquare();
  const css = getComputedStyle(document.documentElement);
  const ch = writeCard().thai;
  const shape = writeShape(ch);
  const memory = writeMemory();
  // The letter to trace, faint; From memory shows it only once checked, to compare. A vowel's or a
  // mark's carrier อ fainter still: it only holds the place (eraseCarrier: the rest drawn on its own).
  const ink = css.getPropertyValue('--ink').trim() || '#ccc';
  const at = writeCarrierAt(ch);
  const details = els.writeName.querySelector('.alpha-line-more');
  if (details) details.style.visibility = memory && !write.result ? 'hidden' : ''; // From memory: once checked
  // E-ink (2026-12-03, docs/eink-theme.md): a faint fill is a grey, which a fast refresh drops or
  // dithers, so the letter is drawn as its outline instead, and the carrier's outline dashed.
  const eink = EINK();
  const ghost = (c, text, gx, gy, carrier) => {
    if (!eink) return c.fillText(text, gx, gy);
    c.save();
    c.globalAlpha = 1;
    c.strokeStyle = ink;
    c.lineWidth = carrier ? 1.5 : 2;
    c.setLineDash(carrier ? [3, 4] : []);
    c.strokeText(text, gx, gy);
    c.restore();
  };
  x.fillStyle = ink;
  const p = placeGlyph(x, ch, W);
  if (at < 0) {
    x.globalAlpha = memory ? (write.result ? 0.35 : 0) : 0.3;
    if (x.globalAlpha) ghost(x, ch, p.x, p.y);
  } else if (!memory || write.result) { // From memory: the อ alone until checked
    x.globalAlpha = 0.1;
    ghost(x, ch, p.x, p.y, true);
    const part = document.createElement('canvas');
    part.width = part.height = Math.round(W * dpr);
    const px = part.getContext('2d');
    px.setTransform(dpr, 0, 0, dpr, 0, 0);
    px.fillStyle = ink;
    const q = placeGlyph(px, ch, W);
    ghost(px, ch, q.x, q.y);
    eraseCarrier(px, ch, at, q);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = eink ? 1 : 0.3;
    x.drawImage(part, Math.round(ox * dpr), Math.round(oy * dpr));
    toSquare();
  } else {
    x.globalAlpha = 0.1;
    ghost(x, WRITE_CARRIER, p.x + x.measureText(ch.slice(0, at)).width, p.y, true);
  }
  x.globalAlpha = 1;
  // After a Check that fell short: what the line missed, red (tracing).
  if (write.result && !write.result.pass && !memory) {
    const m = document.createElement('canvas');
    m.width = m.height = WRITE_N;
    const mx = m.getContext('2d');
    const img = mx.createImageData(WRITE_N, WRITE_N);
    // E-ink: hatched black, not red, unsmoothed so the lines stay crisp (the line drawn is solid).
    const hatched = (i) => ((i % WRITE_N) + Math.floor(i / WRITE_N)) % 6 < 2;
    write.result.missed.forEach((v, i) => {
      if (v && !eink) img.data.set([224, 68, 58, 230], i * 4);
      else if (v && hatched(i)) img.data.set([0, 0, 0, 255], i * 4);
    });
    mx.putImageData(img, 0, 0);
    x.imageSmoothingEnabled = !eink;
    x.drawImage(m, 0, 0, W, W);
    x.imageSmoothingEnabled = true;
  }
  canvas.dataset.head = shape.head ? shape.head.map(Math.round).join(',') : ''; // where the head is, at WRITE_N (for tests)
  // Where to start (tracing).
  if (shape.head && !memory) {
    x.fillStyle = '#3c9d61';
    x.beginPath();
    x.arc(shape.head[0] * W / WRITE_N, shape.head[1] * W / WRITE_N, Math.max(6, W * 0.022), 0, Math.PI * 2);
    if (eink) { // a black ring: the green would be a mid-grey
      x.strokeStyle = ink;
      x.lineWidth = 3;
      x.stroke();
    } else x.fill();
  }
  // Your line.
  x.strokeStyle = css.getPropertyValue('--accent').trim() || '#f7b733';
  drawStrokes(x, W, WRITE_LINE * W / WRITE_N);
  if (!write.result) {
    els.writeFeedback.className = 'write-feedback';
    // One short line (2026-10-15, the user's call: the feedback pushed the buttons under the tab bar).
    els.writeFeedback.textContent = write.strokes.length ? ''
      : memory && alphaSetNow() === 'vowels' ? (at >= 0 ? 'Write this vowel round the faint อ' : 'Write this vowel')
      : memory && alphaSetNow() === 'symbols' ? (at >= 0 ? 'Write this mark on the faint อ' : 'Write this symbol')
      : memory && alphaSetNow() === 'digits' ? 'Write this digit'
      : memory ? 'Write the letter for this picture'
      : shape.head ? `Trace it, starting at the ${eink ? 'ring' : 'green dot'}`
      : alphaSetNow() === 'symbols' ? (at >= 0 ? 'Trace the mark on the faint อ' : 'Trace the symbol')
      : alphaSetNow() === 'digits' ? 'Trace the digit'
      : at >= 0 ? 'Trace the vowel round the faint อ'
      : alphaSetNow() === 'vowels' ? 'Trace the vowel' : 'Trace the letter';
  }
}

async function checkWrite() {
  if (!write.strokes.length) return;
  const c = writeCard();
  const memory = writeMemory();
  const model = memory ? await writeModel().catch(() => null) : null; // without it (offline, first time), the shapes
  if (!write.strokes.length || writeCard() !== c) return; // cleared, or moved on, meanwhile
  const shape = writeShape(c.thai);
  if (memory && alphaSetNow() !== 'consonants') { // a vowel or tone mark (checkParts)
    const r = model && model.letters.length > alphaCards.length ? checkParts(c, shape, model)
      : { pass: false, text: 'Needs the handwriting model: try online' };
    els.writeFeedback.dataset.score = JSON.stringify(r.detail || {}); // for tuning
    write.result = { pass: r.pass, missed: new Uint8Array(WRITE_N * WRITE_N) };
    bumpDay('wr', r.pass); // Progress
    els.writeFeedback.className = 'write-feedback ' + (r.pass ? 'good' : 'bad');
    els.writeFeedback.textContent = r.text;
    drawWritePad();
    return;
  }
  const fit = memory ? fitTo(shape) : undefined;
  const score = writeScore(shape, fit);
  // The head and loop-first tips went with the long feedback (2026-10-15, the user's call); the green
  // dot still shows where to start.
  let pass;
  let text;
  if (model) {
    // The handwriting model: the letter asked for passes if it's the model's first pick or likely
    // enough (MODEL_PASS); another letter is named only when the model is sure of it. A drawing
    // that's mostly fill (more ink than twice the letter's) isn't a try.
    // Among the consonants only (the second model knows vowels and marks too).
    const probs = modelProbs(model, write.strokes);
    const cons = alphaCards.map((a) => a.thai).filter((ch) => probs.has(ch));
    const sum = cons.reduce((a, ch) => a + probs.get(ch), 0) || 1;
    const ranked = cons.map((ch) => ({ ch, p: probs.get(ch) / sum })).sort((a, b) => b.p - a.p);
    const own = (probs.get(c.thai) || 0) / sum;
    const fair = score.ink <= 2;
    els.writeFeedback.dataset.score = JSON.stringify({ model: 1, own: +own.toFixed(3), best: ranked[0].ch, bestP: +ranked[0].p.toFixed(3), next: ranked[1].ch, nextP: +ranked[1].p.toFixed(3), ink: +score.ink.toFixed(2) }); // for tuning
    const level = writeCheck();
    const first = ranked[0].ch === c.thai;
    pass = fair && (level.either ? first || own >= level.own : first && own >= level.own && (!level.shape || score.f1 >= level.shape));
    text = pass ? `✓ ${c.thai}${surePct(own)}`
      : fair && ranked[0].ch !== c.thai && ranked[0].p >= MODEL_PASS.rival ? `Looks more like ${ranked[0].ch} than ${c.thai}`
      : `Not quite${first ? surePct(own) : ''}`;
  } else if (memory) {
    // Which letter it looks like: against every consonant, each with the drawing fitted to its box,
    // at the tighter tolerances.
    const own = writeScore(shape, fit, true).f1;
    const rivals = alphaCards.filter((o) => o.thai !== c.thai).map((o) => ({ ch: o.thai, f1: writeScore(writeShape(o.thai), fitTo(writeShape(o.thai)), true).f1 }));
    const best = rivals.reduce((b, x) => (x.f1 > b.f1 ? x : b), { ch: c.thai, f1: own });
    els.writeFeedback.dataset.score = JSON.stringify({ f1: +score.f1.toFixed(3), own: +own.toFixed(3), best: best.ch, bestF1: +best.f1.toFixed(3), ink: +score.ink.toFixed(2) }); // for tuning
    // Calibrated 2026-10-14 on every consonant drawn in two other looped fonts (FreeSerif, Noto Serif
    // Thai) as stand-ins for other hands, then loosened (MEMORY_PASS) when the user found it strict.
    // A drawing that's mostly fill (more ink than twice the letter's) isn't a try.
    const fair = score.ink <= 2;
    pass = fair && score.f1 >= MEMORY_PASS.f1 && best.f1 <= own + TELL_APART.behind;
    text = pass ? `✓ ${c.thai}`
      : fair && best.ch !== c.thai && best.f1 >= TELL_APART.rival ? `Looks more like ${best.ch} than ${c.thai}`
      : 'Not quite';
  } else {
    pass = score.on >= WRITE_PASS.onLetter && score.cov >= WRITE_PASS.covered;
    const missed = score.cov < WRITE_PASS.covered, off = score.on < WRITE_PASS.onLetter;
    const red = EINK() ? 'hatched' : 'red'; // E-ink draws them hatched (renderWrite)
    text = pass ? '✓ Well done' : missed && off ? `Trace the ${red} parts; keep to the letter` : missed ? `Trace the ${red} parts too` : 'Keep your line on the letter';
  }
  write.result = { pass, missed: score.missed, on: score.on, cov: score.cov, f1: score.f1 };
  bumpDay('wr', pass); // Progress
  els.writeFeedback.className = 'write-feedback ' + (pass ? 'good' : 'bad');
  els.writeFeedback.textContent = text;
  drawWritePad();
}

function clearWrite() {
  write.strokes = [];
  write.result = null;
  drawWritePad();
}

function moveWrite(step) {
  const n = writeItems().length;
  let to = (writeIndex() + step + n) % n;
  if (writeMemory()) { // at random, so the next letter can't be guessed; ‹ goes back through them
    if (step > 0) {
      write.back.push(writeIndex());
      do to = Math.floor(Math.random() * n); while (to === writeIndex() && n > 1);
    } else if (write.back.length) to = write.back.pop();
  }
  setPreferences({ [writeIndexPref()]: to });
  clearWrite();
  renderWrite();
  speak(cardSay(writeCard()));
}

function bindWritePad() {
  const canvas = els.writeCanvas;
  const at = (e) => { // in the drawing square's terms, 0..1 (writeSquare); outside it, beyond them
    const r = canvas.getBoundingClientRect();
    const { S, ox, oy } = writeSquare(r.width, r.height);
    return [(e.clientX - r.left - ox) / S, (e.clientY - r.top - oy) / S];
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer that can't be captured still draws */ }
    if (write.result) { write.strokes = []; write.result = null; } // a new try after a Check
    write.drawing = true;
    write.strokes.push([at(e)]);
    drawWritePad();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!write.drawing) return;
    write.strokes[write.strokes.length - 1].push(at(e));
    drawWritePad();
  });
  const end = () => { write.drawing = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  document.getElementById('write-clear').addEventListener('click', clearWrite);
  document.getElementById('write-check').addEventListener('click', checkWrite);
  document.getElementById('write-prev').addEventListener('click', () => moveWrite(-1));
  document.getElementById('write-next').addEventListener('click', () => moveWrite(1));
  document.querySelectorAll('[data-write-mode]').forEach((b) => b.addEventListener('click', () => {
    setPreferences({ writeMode: b.dataset.writeMode === 'memory' ? 'memory' : 'trace' });
    write.back = [];
    clearWrite();
    renderWrite();
  }));
  window.addEventListener('resize', () => { if (!els.alphaWrite.hidden) { sizeWritePad(); drawWritePad(); } });
}

// ---------- the Alphabet's vowels ----------

// The grid's sections (2026-10-15, the user's call: split by kind, in the order Thai schools teach,
// which reads straight through them): the nine short and long pairs, three to a row; the diphthongs;
// the extra vowels, the four with a final built in and ฤ ฤๅ; then (2026-11-10, the user's call) the
// shapes vowels take before a final, two rows of four in the order of the vowels they come from.
const VOWEL_SECTIONS = [
  { title: 'The nine vowels', note: 'short and long',
    groups: [['อะ', 'อา'], ['อิ', 'อี'], ['อึ', 'อือ'], ['อุ', 'อู'], ['เอะ', 'เอ'], ['แอะ', 'แอ'], ['โอะ', 'โอ'], ['เอาะ', 'ออ'], ['เออะ', 'เออ']] },
  { title: 'Diphthongs', note: 'two vowels in one', groups: [['เอียะ', 'เอีย'], ['เอือะ', 'เอือ'], ['อัวะ', 'อัว']] },
  { title: 'Extra vowels (สระเกิน)', note: 'four with a final built in, and two from Sanskrit',
    groups: [['อำ', 'ใอ', 'ไอ', 'เอา'], ['ฤ', 'ฤๅ']], cls: 'vowel-extras' },
  { title: 'Before a final', note: 'how some vowels change',
    groups: [['อั', 'อื', 'เอ็', 'แอ็'], ['อ็อ', 'เอิ', 'เอย', 'อว']], cls: 'vowel-extras' },
];
const VOWEL_GROUPS = VOWEL_SECTIONS.flatMap((s) => s.groups);
// Each shape before a final -> the vowel it's a shape of: its length, and the dialog's links both
// ways. โอะ has none: before a final it isn't written at all (คน), which its dialog says.
const VOWEL_FORM_OF = { อั: 'อะ', อื: 'อือ', เอ็: 'เอะ', แอ็: 'แอะ', อ็อ: 'เอาะ', เอิ: 'เออ', เอย: 'เออ', อว: 'อัว' };
const VOWEL_LIVE_SHORT = new Set(['อำ', 'ใอ', 'ไอ', 'เอา']); // short, but ending in -m, -i, -o: live
const vowelShort = (v) => {
  v = VOWEL_FORM_OF[v] || v;
  return v.endsWith('ะ') || ['อิ', 'อึ', 'อุ', 'ฤ'].includes(v) || VOWEL_LIVE_SHORT.has(v);
};
// The marks a vowel is written with (Vowel Symbol Names' names). ◌ึ: only the part that's sure.
const VOWEL_PART_NAMES = {
  'ะ': ['วิสรรชนีย์'], 'ั': ['ไม้หันอากาศ'], '็': ['ไม้ไต่คู้'], 'า': ['ลากข้าง'], 'ำ': ['หยาดน้ำค้าง', 'ลากข้าง'],
  'ิ': ['พินทุ์อิ'], 'ี': ['พินทุ์อิ', 'ฝนทอง'], 'ึ': ['พินทุ์อิ'], 'ื': ['พินทุ์อิ', 'ฟันหนู'], 'ุ': ['ตีนเหยียด'], 'ู': ['ตีนคู้'],
  'เ': ['ไม้หน้า'], 'แ': ['ไม้หน้า', 'ไม้หน้า'], 'ใ': ['ไม้ม้วน'], 'ไ': ['ไม้มลาย'], 'โ': ['ไม้โอ'],
  'อ': ['ตัวออ'], 'ย': ['ตัวยอ'], 'ว': ['ตัววอ'],
};
function vowelParts(v) {
  if (v === 'ฤ') return ['ตัวรึ'];
  if (v === 'ฤๅ') return ['ตัวรือ'];
  return [...v.replace('อ', '')].flatMap((ch) => VOWEL_PART_NAMES[ch] || []); // the first อ only holds the place
}
// A mark's name -> how it's drawn (Vowel Symbol Names' cards: ◌า for ลากข้าง).
let markGlyphs = null;
const markGlyph = (name) => {
  markGlyphs ||= new Map((state.decks.find((d) => d.id === 'script-vowel-names')?.cards || []).map((c) => [c.say, c.thai]));
  return markGlyphs.get(name) || { ตัวรึ: 'ฤ', ตัวรือ: 'ฤๅ' }[name] || '';
};

// Symbols' and Digits' tiles (2026-12-06): a section each of the ten digits and of numbers; Symbols one.
// A tile says its name or number; held, or Details, the word dialog (as a Tones syllable's).
function renderGlyphGrid(set) {
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const cards = alphaSets[set].cards;
  const sections = set === 'digits'
    ? [{ title: 'The ten digits', cards: cards.filter((c) => /^[๐-๙]$/.test(c.thai)) }, { title: 'Numbers', cards: cards.filter((c) => !/^[๐-๙]$/.test(c.thai)), wide: true }]
    : [{ title: 'Tone marks', cards: cards.filter((c) => isToneMark(c.thai)) }, { title: 'Other marks and signs', cards: cards.filter((c) => !isToneMark(c.thai)) }];
  // A tone mark's dialog is its own (the tone it gives each class), as on the Tones page.
  const open = (b, c) => (isToneMark(c.thai) ? showMarkPop(b, c) : showWordPop(b, c));
  els.alphaGlyphs.dataset.set = set;
  els.alphaGlyphs.replaceChildren(...sections.filter((x) => x.cards.length).map((x) => {
    const section = el('section', 'vowel-section');
    const grid = el('div', `dict-grid glyph-grid${x.wide ? ' wide' : ''}`);
    grid.append(...x.cards.map((c) => {
      const b = el('button', 'dict-letter letter-tile', c.thai);
      b.type = 'button';
      b.lang = 'th';
      b.title = `${c.translit}: ${c.english}`;
      b.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => pickAlpha(els.alphaGlyphs, b, c, set, () => open(b, c)));
      onLongPress(b, () => open(b, c));
      return b;
    }));
    section.append(el('h3', 'vowel-head', x.title), grid);
    return section;
  }));
}

function renderVowelGrid() {
  const byThai = new Map(alphaSets.vowels.cards.map((c) => [c.thai, c]));
  const placed = new Set(VOWEL_GROUPS.flat());
  const rest = alphaSets.vowels.cards.map((c) => c.thai).filter((v) => !placed.has(v)); // any the sections miss
  const sections = [...VOWEL_SECTIONS, ...(rest.length ? [{ title: 'Others', groups: [rest] }] : [])];
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  els.alphaVowels.replaceChildren(...sections.map((s) => {
    const section = el('section', 'vowel-section');
    const head = el('h3', 'vowel-head', s.title);
    if (s.note) head.append(el('span', 'vowel-head-note', ` · ${s.note}`));
    const rows = el('div', `letter-groups vowel-rows ${s.cls || ''}`.trim());
    rows.append(...s.groups.map((group) => {
      const g = el('div', 'letter-group');
      for (const v of group) {
        const c = byThai.get(v);
        if (!c) continue;
        const b = el('button', 'dict-letter letter-tile', v);
        b.type = 'button';
        b.lang = 'th';
        b.title = `${c.translit}: ${c.english}`;
        b.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => pickAlpha(els.alphaVowels, b, c, 'vowels', () => showVowelPop(b, c)));
        onLongPress(b, () => showVowelPop(b, c));
        g.append(b);
      }
      return g;
    }));
    section.append(head, rows);
    return section;
  }));
}

// The line a consonant, vowel or tone mark gets, on the Letters page (pickAlpha) and atop Write
// (renderWrite), as rows (the user's calls, 2026-10-15): a consonant's transliteration (yellow, as
// everywhere), its sound and picture word, its class in its colour ("mid class", no ●); a vowel's
// sound (yellow), then what it is (the card's English split at its dash: "ʉa — short (almost
// unused)"); a mark's Thai name, transliteration, what it is. `short`: without the English's bracket.
function alphaLineText(c, set, short) {
  const span = (className, ...kids) => { const el = Object.assign(document.createElement('span'), { className }); el.append(...kids); return el; };
  const trim = (t) => (short ? t.replace(/ \(.*\)$/, '') : t);
  if (set === 'vowels') {
    const [sound, ...rest] = c.english.split(' — ');
    const what = rest.join(' — ');
    return what ? [span('alpha-line-row alpha-line-tr', sound), span('alpha-line-desc', trim(what))] : [c.english];
  }
  if (set === 'symbols') return [span('alpha-line-row', c.say || ''), span('alpha-line-row alpha-line-tr', c.translit), span('alpha-line-row', c.english)];
  if (set === 'digits') return [span('alpha-line-row alpha-line-tr', c.translit), span('alpha-line-row', trim(c.english))];
  const name = CLASS_NAMES[letterFacts(c).cls];
  return [span('alpha-line-row alpha-line-tr', c.translit), span('alpha-line-row', trim(c.english)), ...(name ? [span(`alpha-line-row cls-${name}`, `${name} class`)] : [])];
}

// Fills a line's text box (in the page already, to be measured): the full text, or, if it doesn't
// fit (ฑ's "(Ramakien queen)" at the larger text sizes), without the bracket; then "…" (CSS).
function fillAlphaText(words, c, set) {
  const fill = (short) => words.replaceChildren(...alphaLineText(c, set, short));
  fill(false);
  const over = () => words.scrollHeight > words.clientHeight + 1 || [...words.querySelectorAll('.alpha-line-row')].some((r) => r.scrollWidth > r.clientWidth + 1)
    || [...words.querySelectorAll('.alpha-line-desc')].some((r) => r.scrollHeight > r.clientHeight + 1);
  if (over()) fill(true);
}

// A vowel or consonant tapped (2026-10-15, the user's calls: usually just to hear it; the vowels,
// then the consonants): it's said (a letter's name) and its tile marked, and the line above the grid
// becomes it (alphaLineText), with Details, which calls `open` (its dialog), and a speaker. A long press opens the
// dialog straight away (onLongPress). No picture for a consonant: too small to see there (the user's
// call); the dialog has it.
function pickAlpha(grid, b, c, set, open) {
  speakerPress(b, cardSay(c));
  grid.querySelectorAll('.letter-tile[aria-pressed="true"]').forEach((t) => t.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', 'true');
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const glyph = el('span', 'alpha-line-glyph', c.thai);
  glyph.lang = 'th';
  const slot = el('span', 'write-slot'); // the room Write gives it, so going there doesn't shift the line
  slot.append(glyph);
  const details = el('button', 'ghost alpha-line-more', 'Details ›');
  details.type = 'button';
  details.addEventListener('click', open);
  // A speaker at the right end, where Write's is (2026-10-16, the user's call): the name or sound
  // again without hunting for the tile; lit while it plays (markSpeakers).
  const say = el('button', 'row-speak write-speak');
  say.type = 'button';
  say.title = 'Hear it';
  say.setAttribute('aria-label', 'Hear it');
  say.dataset.say = cardSay(c);
  say.append(speakerIcon());
  say.addEventListener('click', () => speakerPress(say, cardSay(c)));
  const words = el('span', 'alpha-line-text');
  els.alphaHint.replaceChildren(slot, words, details, say);
  fillAlphaText(words, c, set);
}

// Every vowel tile one width, the widest one's (so the columns line up from section to section), no
// wider than lets a row of three pairs fit; then their side padding shrinks (.tight), and if the
// widest (เอือะ) still doesn't fit, every tile's text a little smaller (.shrunk; on a phone).
function sizeVowelTiles() {
  const box = els.alphaVowels;
  if (box.hidden || !box.offsetParent) return;
  box.style.removeProperty('--tile-w');
  box.style.removeProperty('--tile-fs');
  box.classList.remove('tight', 'shrunk');
  const widest = Math.ceil(Math.max(...[...box.querySelectorAll('.letter-tile')].map((t) => t.getBoundingClientRect().width)));
  const rows = [...box.querySelectorAll('.vowel-rows')].find((r) => r.offsetParent); // the first shown (a part can hide the first: markAlphaPart)
  if (!(widest > 0) || !rows) return;
  const groupGap = parseFloat(getComputedStyle(rows).columnGap) || 0;
  const pairGap = parseFloat(getComputedStyle(rows.firstElementChild).columnGap) || 0;
  const room = Math.floor((rows.clientWidth - 2 * groupGap - 3 * pairGap) / 6);
  box.style.setProperty('--tile-w', `${Math.min(widest, room)}px`);
  box.classList.toggle('tight', room < widest);
  const tiles = [...box.querySelectorAll('.letter-tile:not(.out-of-part)')]; // those shown (markAlphaPart)
  const over = Math.max(...tiles.map((t) => t.scrollWidth / t.clientWidth));
  if (over > 1) {
    box.style.setProperty('--tile-fs', `${Math.floor(parseFloat(getComputedStyle(tiles[0]).fontSize) / over) - 1}px`);
    box.classList.add('shrunk');
  }
}

// A vowel's dialog: the vowel large (tap: its sound), its sound and length, its partner, the marks
// it's written with (each says its name), live or dead, and its note.
// ---------- Words a letter, vowel, tone or symbol is in ----------
// The user (2026-12-07): "at the bottom of vowels, consonants, tones symbols dialog screens please add a
// Words section which has 5 words the letter/symbol is used in, along with a load more button… ordered in
// Thai-language use frequency order so the user is more likely to see words they can use". The
// Dictionary's words (not its phrases), the most used first (frequency.json: subtitles), then those it
// hasn't, by how many topics have them. A vowel, a tone and a consonant are found by reading the word
// (syllableReading): a vowel by its syllables' vowels, whichever shape it's written in (กัน has อะ, as
// อั); a consonant as a syllable's first or last letter, not a vowel's part (อ in เอือ); a tone by the
// syllables' transliteration. A word is read only when the list gets to it, and kept.
const GLYPH_WORDS_FIRST = 5;
const GLYPH_WORDS_MORE = 10;
const glyphWordsShown = new Map(); // a dialog's id -> how many it shows (kept for ‹ back to it)
const glyphWordsFound = new Map(); // a dialog's id -> { hits, at }: its scan so far
const glyphReadings = new Map();   // Thai -> syllableReading (or null)
let glyphWordOrder = null;

function glyphWordOrderNow() {
  if (glyphWordOrder || !vocabFreq) return glyphWordOrder;
  buildDictionary();
  const rank = new Map(vocabFreq.words.map((w, i) => [w, i]));
  const reach = (e) => state.cardIndex.get(e.key)?.deckIds.length || 0;
  const byThai = new Map(); // one card a word: the everyday sense's (frequency.json's lead), or the most widely used
  for (const e of dictEntries) {
    if (isPhraseCard(e)) continue;
    const had = byThai.get(e.thai);
    const lead = vocabFreq.lead?.[e.thai];
    if (!had || (lead && e.english === lead && had.english !== lead) || (!(lead && had.english === lead) && reach(e) > reach(had))) byThai.set(e.thai, e);
  }
  const at = (e) => rank.get(e.thai) ?? Infinity;
  glyphWordOrder = [...byThai.values()].sort((a, b) => at(a) - at(b) || reach(b) - reach(a) || a.thai.length - b.thai.length);
  return glyphWordOrder;
}
const glyphReading = (e) => {
  if (!glyphReadings.has(e.thai)) glyphReadings.set(e.thai, syllableReading(e.thai, e.translit));
  return glyphReadings.get(e.thai);
};
// Every index of `str` in `text`.
const indicesOf = (text, str) => {
  const out = [];
  for (let i = text.indexOf(str); i >= 0; i = text.indexOf(str, i + 1)) out.push(...[...str].map((_, k) => i + k));
  return out;
};
// The vowel cards a syllable shows (the Vowels set's: อะ, and อั when it's written so). None for a hidden
// อะ or ออ (สบาย, บริษัท), which aren't written; คน's hidden โอะ counts, as โอะ's dialog says.
function syllableVowels(syl) {
  if (syl.hiddenA || syl.hiddenAw || (syl.hidden && syl.vowel !== 'o') || syl.ruu || syl.ri) return [];
  const t = syl.text;
  const form = syl.vowel === 'a' && t.includes('ั') ? 'อั'
    : syl.vowel === 'vv' && !/ื[่้๊๋]?อ/.test(t) ? 'อื'
      : syl.vowel === 'e' && t.includes('็') ? 'เอ็'
        : syl.vowel === 'ae' && t.includes('็') ? 'แอ็'
          : syl.vowel === 'aw' && !syl.lead && t.includes('็') ? 'อ็อ'
            : syl.vowel === 'erer' && syl.lead === 'เ' && t.includes('ิ') ? 'เอิ'
              : syl.vowel === 'erer' && syl.final?.inVowel ? 'เอย'
                : syl.vowel === 'ua' && !t.includes('ั') ? 'อว' : null;
  return form ? [syl.vowelName, form] : [syl.vowelName];
}
// Where in a syllable its vowel is written: its cards' letters but their อ (เอือ: เ ◌ื อ; ฉัน, อะ as อั:
// ◌ั), not the syllable's first consonants or its final; the whole syllable when it isn't written (คน).
function vowelAt(thai, syl, vowels) {
  const letters = new Set(vowels.flatMap((v) => [...v.replace('อ', '')]));
  let onset = [...(syl.onset?.letters || '')].length;
  const finalAt = syl.final && !syl.final.inVowel ? syl.at.findLast((i) => thai[i] === syl.final.letter) : -1;
  const hits = syl.at.filter((i) => {
    if (/[ก-ฮ]/.test(thai[i]) && onset > 0) { onset -= 1; return false; } // the syllable's first consonants
    return i !== finalAt && letters.has(thai[i]) && thai[i + 1] !== '์';
  });
  return hits.length ? hits : syl.at;
}
// What a dialog looks for, as a function of a word: the indices in its Thai to light, or null if it
// isn't there ([] when it is but where can't be said).
const glyphMatchers = {
  text: (str) => (e) => {
    let hits = indicesOf(e.thai, str);
    if (str === 'ฯ') hits = hits.filter((i) => !indicesOf(e.thai, 'ฯลฯ').includes(i)); // ฯลฯ is its own
    if (str === 'ฤ') hits = hits.filter((i) => e.thai[i + 1] !== 'ๅ');
    return hits.length ? hits : null;
  },
  consonant: (ch) => (e) => {
    if (!e.thai.includes(ch)) return null;
    const r = glyphReading(e);
    if (!r) return indicesOf(e.thai, ch);
    const hits = r.flatMap((syl) => {
      const used = syl.onset?.letters?.includes(ch) || (syl.final && !syl.final.inVowel && syl.final.letter === ch);
      return used ? syl.at.filter((i) => e.thai[i] === ch) : [];
    });
    return hits.length ? hits : null;
  },
  vowel: (v) => (e) => {
    const r = glyphReading(e);
    const hits = r ? r.flatMap((syl) => { const vs = syllableVowels(syl); return vs.includes(v) ? vowelAt(e.thai, syl, vs) : []; }) : [];
    return hits.length ? hits : null;
  },
  tone: (tone) => (e) => {
    const r = glyphReading(e);
    if (!r) return (e.translit || '').split(/[-\s]+/).some((tl) => tl && toneOfTranslit(tl) === tone) ? [] : null;
    const hits = r.flatMap((syl) => (toneOfTranslit(syl.tl) === tone ? syl.at : []));
    return hits.length ? hits : null;
  },
};
// The word, its matching part in the accent colour: whole clusters (a consonant and the marks on it),
// as a mark coloured apart from its consonant can be drawn loose (a dotted circle) in some browsers.
function glyphWordThai(thai, hits) {
  const on = new Set();
  const mark = (i) => /[ัิ-ฺ็-๎]/.test(thai[i] || '');
  for (let i of hits) {
    while (i > 0 && mark(i)) i -= 1;
    on.add(i);
    for (let k = i + 1; mark(k); k++) on.add(k);
  }
  const span = popEl('span', 'letter-word-th');
  span.lang = 'th';
  for (let i = 0; i < thai.length;) {
    let k = i;
    while (k < thai.length && on.has(k) === on.has(i)) k += 1;
    span.append(on.has(i) ? popEl('b', 'glyph-hit', thai.slice(i, k)) : thai.slice(i, k));
    i = k;
  }
  return span;
}
// The section: a heading, the words, Show more. Filled when frequency.json is in (it's cached offline).
function glyphWordsSection(id, title, match) {
  const box = popEl('section', 'glyph-words');
  const list = popEl('div', 'glyph-words-list');
  const more = popEl('button', 'ghost letter-all glyph-words-more', 'Show more');
  more.type = 'button';
  more.hidden = true;
  box.append(popEl('p', 'letter-words-head', title), list, more);
  const fill = () => {
    const order = glyphWordOrderNow();
    if (!order) return;
    const want = glyphWordsShown.get(id) || GLYPH_WORDS_FIRST;
    const found = glyphWordsFound.get(id) || { hits: [], at: 0 };
    glyphWordsFound.set(id, found);
    while (found.hits.length <= want && found.at < order.length) {
      const e = order[found.at++];
      const hits = match(e);
      if (hits) found.hits.push({ e, hits });
    }
    list.replaceChildren(...found.hits.slice(0, want).map(({ e, hits }) => {
      const b = popEl('button', 'letter-word');
      b.type = 'button';
      const meta = popEl('span', 'letter-word-meta');
      meta.append(popEl('span', 'letter-word-tr', e.translit || ''), popEl('span', 'letter-word-en', e.english));
      b.append(glyphWordThai(e.thai, hits), meta);
      b.addEventListener('click', () => showWordPop(null, e));
      return b;
    }));
    if (!found.hits.length) list.append(popEl('p', 'letter-note', 'None of the app\'s words have it yet.'));
    more.hidden = found.hits.length <= want;
  };
  more.addEventListener('click', () => {
    glyphWordsShown.set(id, (glyphWordsShown.get(id) || GLYPH_WORDS_FIRST) + GLYPH_WORDS_MORE);
    fill();
  });
  if (glyphWordOrderNow()) fill();
  else loadVocabFreq().then(fill);
  return box;
}

function showVowelPop(anchor, c) {
  popSay(cardSay(c));
  const short = vowelShort(c.thai);
  const big = document.createElement('button');
  big.type = 'button';
  big.className = 'letter-big' + ([...c.thai].length > 2 ? ' wide' : '');
  big.lang = 'th';
  big.textContent = c.thai;
  big.title = `Say ${c.thai}`;
  big.addEventListener('click', () => speak(cardSay(c)));
  const hero = Object.assign(document.createElement('div'), { className: 'letter-hero' });
  hero.append(big);
  const facts = factList();
  facts.add('Sound', `${c.english.split(' — ')[0]}, ${short ? 'short' : 'long'}`);
  const group = VOWEL_GROUPS.find((g) => g.includes(c.thai)) || [];
  const mates = alphaSets.vowels.cards.filter((o) => o !== c && group.includes(o.thai));
  const sameSound = mates.filter((o) => ['ใอ', 'ไอ'].includes(o.thai) && ['ใอ', 'ไอ'].includes(c.thai));
  const partner = group.length === 2 ? mates : [];
  if (partner.length) facts.add(short ? 'Long partner' : 'Short partner', chipRow(partner, (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  if (sameSound.length) facts.add('Same sound', chipRow(sameSound, (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  // A shape before a final and its vowel, linked both ways (VOWEL_FORM_OF).
  const vowelCard = (v) => alphaSets.vowels.cards.find((o) => o.thai === v);
  const base = vowelCard(VOWEL_FORM_OF[c.thai]);
  const forms = Object.keys(VOWEL_FORM_OF).filter((f) => VOWEL_FORM_OF[f] === c.thai).map(vowelCard).filter(Boolean);
  if (base) facts.add('Without a final', chipRow([base], (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  if (forms.length) facts.add('Before a final', chipRow(forms, (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  if (c.thai === 'โอะ') facts.add('Before a final', 'Not written: คน khon');
  const parts = vowelParts(c.thai);
  if (parts.length) {
    const box = Object.assign(document.createElement('div'), { className: 'letter-chips' });
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const twice = parts[i + 1] === name;
      if (twice) i += 1;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mark-chip';
      b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: markGlyph(name) }),
        Object.assign(document.createElement('span'), { lang: 'th', textContent: name + (twice ? ' ×2' : '') }));
      b.title = `Say ${name}`;
      b.addEventListener('click', () => speak(name));
      box.append(b);
    }
    facts.add('Written with', box);
  }
  facts.add('Syllable', base ? (c.thai.endsWith('ย') ? 'Live: ย is its final' : 'Live or dead by its final')
    : short && !VOWEL_LIVE_SHORT.has(c.thai) ? 'Dead when nothing follows (a short vowel)' : 'Live');
  const items = [hero, playButton(cardSay(c), `Play ${c.thai}`), facts];
  if (c.note) items.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), c.note));
  items.push(glyphWordsSection(`vowel:${c.thai}`, `Words with ${c.thai}`,
    ['ฤ', 'ฤๅ'].includes(c.thai) ? glyphMatchers.text(c.thai) : glyphMatchers.vowel(c.thai)));
  openPop(anchor, c.translit, c.english, items, () => showVowelPop(anchor, c));
}

// ---------- the tones: Learn's tiles and chart (the Tones page; the Alphabet's Tones set till 2026-12-14) ----------

const TONE_ORDER = ['mid', 'low', 'falling', 'high', 'rising'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// The tone chart's syllables, by column (none, a mark, dead) and class (tableTone gives the tone).
// They're Tone Chants'; ๊ and ๋ go on mid class only. Drawn a row a class (renderTonesPage).
const TONE_CHART = [
  ['live', 'No mark', ['กา', 'ขา', 'คา']],
  ['่', 'ไม้เอก', ['ก่า', 'ข่า', 'ค่า']],
  ['้', 'ไม้โท', ['ก้า', 'ข้า', 'ค้า']],
  ['๊', 'ไม้ตรี', ['ก๊า', null, null]],
  ['๋', 'ไม้จัตวา', ['ก๋า', null, null]],
  ['deadShort', 'Dead, short', ['กัด', 'ขัด', 'คัด']],
  ['deadLong', 'Dead, long', ['ตาก', 'ถาก', 'ทาก']],
];
const CHART_CLASSES = ['M', 'H', 'L'];
// The Thai Script topics Learn teaches from, hidden or not (allDecks: Settings → Topics can hide a topic
// from Words; this page doesn't depend on that).
const toneDeckOf = (id) => allDecks.find((d) => d.id === id) || null;
const toneDeck = (id) => toneDeckOf(id)?.cards || [];
// Leading ห & อ's examples, by their Thai: a low letter alone and with ห in front; อ's four; two syllables.
const TONE_LEAD_PAIRS = [['มา', 'หมา'], ['นา', 'หนา'], ['มี', 'หมี'], ['ลาย', 'หลาย'], ['เงา', 'เหงา'], ['วาน', 'หวาน'], ['ไม้', 'ไหม้']];
const TONE_LEAD_FOUR = ['อย่า', 'อยู่', 'อย่าง', 'อยาก'];
const TONE_LEAD_TWO = ['ขนม', 'สนุก', 'อร่อย', 'ขยัน'];
const fiveTones = () => toneDeck('script-five-tones');
const toneMarkCards = () => toneDeck('script-marks').filter((c) => '่้๊๋'.includes(c.thai.replace('◌', '')) && c.thai.length === 2);
// The Five Tones' card for a tone: its example word and description.
const toneCard = (tone) => fiveTones().find((c) => c.english.startsWith(`${tone} tone`));

function chartCell(syl, cls, column) {
  if (!syl) return Object.assign(document.createElement('td'), { className: 'tone-none', textContent: '—' });
  const tone = tableTone(cls, column);
  const td = document.createElement('td');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tone-cell' + (sayingNow(syl) ? ' playing' : '');
  b.dataset.say = syl;
  b.title = `${syl}: ${tone} tone`;
  b.setAttribute('aria-label', `${syl}, ${tone} tone`);
  const curve = toneCurve(tone, { staff: false });
  curve.classList.add(`tone-${tone}`);
  b.append(Object.assign(document.createElement('span'), { className: 'cell-th', lang: 'th', textContent: syl }), curve);
  b.addEventListener('click', () => speakerPress(b, syl));
  td.append(b);
  return td;
}

function renderTonesPage() {
  const head = (text) => Object.assign(document.createElement('p'), { className: 'alpha-tones-head', textContent: text });
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const thai = (tag, className, text) => Object.assign(el(tag, className, text), { lang: 'th' });
  const text = (t) => noteText(el('p', 'tones-text'), t); // its Thai plays on a tap
  const card = (id, th) => toneDeck(id).find((c) => c.thai === th);
  // A word to hear: its Thai, how it's said in its tone's colour, and (in its title, or beside it) what it is.
  const chip = (c, label = '') => {
    const b = el('button', 'mark-chip lesson-word');
    b.type = 'button';
    b.title = `${c.thai} ${c.translit}: ${c.english}`;
    b.append(thai('span', 'mark-glyph', c.thai), el('span', `tone-${toneOfTranslit(c.translit)}`, c.translit), ...(label ? [el('span', 'lesson-word-what', label)] : []));
    b.addEventListener('click', () => speak(cardSay(c)));
    return b;
  };
  const chips = (list, className = '') => { const row = el('div', `letter-chips lesson-words ${className}`.trim()); row.append(...list.filter(Boolean)); return row; };
  // The five, a row each: its curve, its names, how it sounds (The Five Tones' cards) and a word to hear
  // it in. The row opens the tone's dialog. Tiles till 2026-12-14, when the topics' teaching came onto the
  // page (the user: Learn "is the only section that links out to the topics... we should inline this info").
  const tones = el('div', 'lesson-rows');
  for (const tone of TONE_ORDER) {
    const c = toneCard(tone);
    const b = el('button', 'lesson-row');
    b.type = 'button';
    const words = el('span', 'lesson-row-text');
    const name = el('span', 'lesson-row-name');
    name.append(el('b', `tone-${tone}`, cap(tone)), thai('span', '', TONE_THAI[tone]));
    words.append(name, el('span', 'lesson-row-how', c ? c.english.split(': ').slice(1).join(': ') : ''));
    b.append(toneCurve(tone), words, ...(c ? [thai('span', 'lesson-row-word', c.thai)] : []));
    b.addEventListener('click', () => showTonePop(b, tone));
    tones.append(b);
  }
  // All five on one syllable, twice (The Five Tones' two rows of five): a word each, in tone order.
  const fives = fiveTones().filter((c) => c.thai.split(' ').length === 5).map((c) => {
    const tl = c.translit.split(' ');
    return chips(c.thai.split(' ').map((th, i) => chip({ thai: th, translit: tl[i], english: `${toneOfTranslit(tl[i])} tone` })), 'tone-fives');
  });
  // The classes' letters, in the alphabet's order: each a button to its dialog, the rare and obsolete
  // ones (the Alphabet's Common leaves them out) dimmed.
  const classes = el('div', 'tone-classes');
  for (const cls of CHART_CLASSES) {
    const letters = alphaCards.filter((c) => consonantClass(c.thai) === cls);
    const row = el('div', 'tone-class');
    const grid = el('div', 'tone-class-letters');
    grid.append(...letters.map((c) => {
      const b = thai('button', `tone-letter cls-${CLASS_NAMES[cls]}${RARE_CONSONANTS.has(c.thai) ? ' rare' : ''}`, c.thai);
      b.type = 'button';
      b.title = `${c.thai} ${c.translit}: ${CLASS_NAMES[cls]} class${RARE_CONSONANTS.has(c.thai) ? ', rare' : ''}`;
      b.addEventListener('click', () => showLetterPop(b, c));
      return b;
    }));
    row.append(el('b', `cls-${CLASS_NAMES[cls]}`, `${cap(CLASS_NAMES[cls])} · ${letters.length}`), grid);
    classes.append(row);
  }
  // A word of any topic, by its Thai (the examples below are the topics' words).
  const word = (th) => { for (const d of allDecks) { const c = d.cards.find((x) => x.thai === th); if (c) return c; } return null; };
  // The method on a word: its class, its mark or its ending, so its tone. From the rules' own reading of it
  // (toneBreakdown), so the page can't say other than Read's Step by step does.
  const worked = (th) => {
    const c = word(th);
    const syl = c && toneBreakdown(c.thai, c.translit);
    if (syl?.length !== 1 || syl[0].exception) return null;
    const x = syl[0];
    const box = el('div', 'lesson-worked');
    const say = thai('button', 'lesson-worked-word', c.thai);
    say.type = 'button';
    say.title = `Hear ${c.thai}`;
    say.addEventListener('click', () => speak(cardSay(c)));
    const steps = el('ol', 'lesson-steps');
    const li = (...parts) => { const i = el('li', ''); i.append(...parts); return i; };
    const end = { live: 'live: it ends in a sound you can hold', deadShort: 'dead, with a short vowel', deadLong: 'dead, with a long vowel' }[x.column];
    steps.append(
      li(thai('b', `cls-${CLASS_NAMES[x.cls]}`, x.clsLetter), ` is ${CLASS_NAMES[x.cls]} class${x.clsWhy ? ` (${x.clsWhy})` : ''}.`),
      x.mark ? li('It has ', thai('b', '', `◌${x.mark}`), ' ', thai('span', '', MARK_NAMES[x.mark]), ', so the ending doesn’t matter.') : li('No tone mark.'),
      ...(x.mark ? [] : [li(`The syllable is ${end}.`)]),
    );
    const curve = toneCurve(x.tone, { staff: false });
    curve.classList.add(`tone-${x.tone}`);
    const out = el('p', 'lesson-worked-tone');
    out.append(curve, el('b', `tone-${x.tone}`, `${cap(x.tone)} tone`), el('span', `tone-${x.tone}`, c.translit), el('span', 'lesson-worked-en', c.english.replace(/^(live|dead|\w+ tone): .*$/, '').trim()));
    box.append(say, steps, out);
    return box;
  };
  // A word the rules don't give: what they'd say, and what's said.
  const odd = (th) => {
    const c = word(th);
    const x = c && toneBreakdown(c.thai, c.translit)?.[0];
    if (!x?.exception) return null;
    const row = el('div', 'lesson-odd');
    const why = el('span', 'lesson-odd-why', `Spelt as ${x.rule}, said ${x.tone}.`);
    row.append(chip(c), why);
    return row;
  };
  const ld = toneDeckOf('script-live-dead');
  const ending = (kind) => chips((ld?.cards || []).filter((c) => c.english.startsWith(`${kind}: `) && !c.thai.includes(' ')).map((c) => Object.assign(chip(c), { title: `${c.thai} ${c.translit}: ${c.english}` })), 'tone-endings');
  const lead = toneDeckOf('script-leading');
  const pair = (a, b) => { const row = el('div', 'tone-pair'); row.append(chip(a), Object.assign(el('span', 'tone-pair-to', '→'), { ariaHidden: 'true' }), chip(b)); return row; };
  const pairs = el('div', 'tone-pairs');
  pairs.append(...TONE_LEAD_PAIRS.map(([a, b]) => [card('script-leading', a), card('script-leading', b)]).filter(([a, b]) => a && b).map(([a, b]) => pair(a, b)));
  const marks = Object.assign(document.createElement('div'), { className: 'mark-tiles' });
  for (const c of toneMarkCards()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mark-tile';
    b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: c.thai }),
      Object.assign(document.createElement('b'), { lang: 'th', textContent: c.say || '' }));
    b.addEventListener('click', () => showMarkPop(b, c));
    marks.append(b);
  }
  // The tone chart as the word dialog's tone table has it (the user's call: the same way round): a row
  // a class; columns live, dead short, dead long, then the four marks.
  const sylAt = (cls, column) => TONE_CHART.find(([c]) => c === column)?.[2][CHART_CLASSES.indexOf(cls)] || null;
  const table = document.createElement('table');
  table.className = 'tone-chart';
  const th = (text, attrs = {}) => Object.assign(document.createElement('th'), { textContent: text, ...attrs });
  const head1 = document.createElement('tr');
  head1.append(th(''), th('no mark', { colSpan: 3 }), th('tone mark', { colSpan: 4 }));
  const head2 = document.createElement('tr');
  head2.append(th(''), ...TABLE_COLUMNS.map((c) => (TABLE_HEADS[c] ? th(TABLE_HEADS[c]) : th(`◌${c}`, { lang: 'th' }))));
  const thead = document.createElement('thead');
  thead.append(head1, head2);
  const tbody = document.createElement('tbody');
  for (const cls of CHART_CLASSES) {
    const tr = document.createElement('tr');
    tr.append(th(cap(CLASS_NAMES[cls]), { scope: 'row', className: `cls-${CLASS_NAMES[cls]}` }));
    tr.append(...TABLE_COLUMNS.map((column) => chartCell(sylAt(cls, column), cls, column)));
    tbody.append(tr);
  }
  table.append(thead, tbody);
  // The cells that differ from the mid row's are ringed: the chart is the mid row and three changes (below).
  [...tbody.rows].forEach((tr, i) => TABLE_COLUMNS.forEach((column, j) => {
    const t = tableTone(CHART_CLASSES[i], column);
    if (i && t && t !== tableTone('M', column)) tr.cells[j + 1].classList.add('tone-differs');
  }));
  const sub = (t) => el('p', 'tones-sub', t);
  // "Practise this": on to the part of Tones that drills the section (a Cards deck, a Read kind, Listen).
  const practise = (label, go) => {
    const b = el('button', 'ghost lesson-practise', `${label} ›`);
    b.type = 'button';
    b.addEventListener('click', go);
    return b;
  };
  const deckOf = (set, label) => practise(`Practise: ${label} cards`, () => { setPreferences({ toneDeck: set }); delete sectionEngines.tones; goTonePage('cards'); });
  const readOf = (mode, label) => practise(`Practise: ${label}`, () => { setPreferences({ toneQuizModes: { ...getPreferences().toneQuizModes, read: mode } }); goTonePage('read'); });
  const row = (...buttons) => { const r = el('div', 'lesson-practise-row'); r.append(...buttons); return r; };
  const loans = toneDeck('script-loan-endings').filter((c) => { const x = toneBreakdown(c.thai, c.translit); return x?.length === 1 && x[0].exception; }).slice(0, 4);
  // The lesson, a section at a time (2026-12-14: one page of everything till then, five and a half screens
  // on a phone; asked what was wrong with Learn I listed that, no worked example, nothing leading to the
  // practice, a wall of 44 letters, borrowed text that repeated itself, and no word on exceptions; the user:
  // "it is worth it, please implement. We may do away with the topics later"). The text is this page's own
  // now, not the topics' `about`; the Thai in it and the examples are still theirs. One section open at a
  // time (prefs.toneLearnOpen), so its headings are the contents and the chart is a tap away.
  const sections = [
    ['tones', 'The five tones', [
      text('Every Thai syllable is said on one of five tones, and the tone is part of the word: change it and it’s another word. Tap a tone for more on it.'),
      tones,
      ...(fives.length ? [sub('All five on one syllable. Tap each to hear it:'), ...fives] : []),
      row(practise('Practise: Listen', () => goTonePage('listen')), deckOf('tone', 'The five tones')),
    ]],
    ['method', 'How to read a word’s tone', [
      text('The tone is in the spelling. Ask three things, in this order:'),
      (() => { const l = el('ol', 'lesson-steps lesson-method'); l.append(el('li', '', 'Which class is the first consonant: mid, high or low?'), el('li', '', 'Is there a tone mark? If so, the class and the mark give the tone.'), el('li', '', 'If not, is the syllable live or dead? The class and the ending give it.')); return l; })(),
      sub('Four words, worked through. Tap one to hear it:'),
      ...['มา', 'สวย', 'จับ', 'ข้าว'].map(worked).filter(Boolean),
      row(readOf('steps', 'Step by step')),
    ]],
    ['class', 'Step 1: the consonant’s class', [
      text('Every consonant belongs to one of three classes. The names are only names: a low-class letter isn’t said low. Learn the nine mid and the high ones; every other consonant is low. The dimmed letters are rare. Tap a letter for more on it.'),
      classes,
      row(deckOf('class', 'Consonant classes')),
    ]],
    ['marks', 'Step 2: the tone marks', [
      text('A mark sits over the first consonant and decides the tone with its class, whatever the ending. ◌่ and ◌้ are the common two; ไม้ตรี and ไม้จัตวา go on mid-class letters only.'),
      marks,
      text('On a low-class letter a mark gives the tone one step on from a mid- or high-class one: ◌่ is falling, not low; ◌้ is high, not falling. So ไม่ is falling and ไม้ high, while ป่า is low and ป้า falling.'),
      row(deckOf('mark', 'Tone marks')),
    ]],
    ...(ld ? [['ends', 'Step 3: live or dead', [
      text('With no mark, the ending decides. Hum the end of the syllable: if the sound can go on, it’s live (คำเป็น); if it stops short, it’s dead (คำตาย).'),
      text('Live: a long vowel, or a final -m, -n, -ng, -i or -o. ◌ำ, ไ, ใ and เ-า count, as they end in -m, -i and -o.'),
      ending('live'),
      text('Dead: a short vowel with nothing after it, or a final -k, -t or -p, however long the vowel.'),
      ending('dead'),
      row(deckOf('end', 'Live or dead')),
    ]]] : []),
    ['chart', 'The chart', [
      text('All of it on one grid: find the class’s row, then the column for the mark or the ending. Tap a syllable to hear it.'),
      table,
      // How to learn it, not only what it is (2026-12-14, the user: "Is the best way to learn the tone grid
      // documented in the app? what is the best way"; then "yes add it to the chart section"). "Two to know
      // first" (high class rising, mid and high dead low) till then: the first of these says both.
      sub('How to remember it'),
      text('Don’t learn seventeen cells. Learn the mid row, then what changes in the other two (the ringed cells).'),
      (() => {
        const ol = el('ol', 'lesson-steps lesson-remember');
        const li = (head, ...lines) => { const x = el('li', ''); x.append(el('b', '', head), ...lines.map((t) => el('span', '', t))); return x; };
        ol.append(
          li('Mid class is the base.', 'No mark, live: mid. The four marks give their tones in order: ◌่ low, ◌้ falling, ◌๊ high, ◌๋ rising. Dead: low.'),
          li('High class: one change.', 'No mark, live: rising, not mid (ขา, สี, หู). The rest as the mid row.'),
          li('Low class: two changes.', 'A mark lands one step later: ◌่ falling, ◌้ high. Dead goes by the vowel: short high, long falling. Those are the same two tones, so it’s one pattern twice.'),
        );
        return ol;
      })(),
      text('The class comes first: if you can’t tell it at a glance, the chart is no use. So the classes’ cards, then Step by step until the three questions are automatic, then Which tone for speed.'),
      row(deckOf('class', 'Consonant classes'), readOf('steps', 'Step by step'), deckOf('rule', 'The chart'), readOf('tone', 'Which tone')),
    ]],
    ...(lead ? [['lead', 'ห and อ in front', [
      text('The low-class letters ง ญ น ม ย ร ล ว have no high-class twin, so a silent ห is written in front to give them high-class tones.'),
      pairs,
      text('A silent อ does the same for ย in four words, making it mid class:'),
      chips(TONE_LEAD_FOUR.map((t) => card('script-leading', t)).filter(Boolean).map((c) => chip(c))),
      text('In a word of two syllables, a high- or mid-class letter with no vowel of its own lends its class to the low letter after it:'),
      chips(TONE_LEAD_TWO.map((t) => card('script-leading', t)).filter(Boolean).map((c) => chip(c))),
      row(deckOf('lead', 'ห and อ in front')),
    ]]] : []),
    ['odd', 'When the rules don’t hold', [
      text('The rules give nearly every Thai word its tone. A few common words are said otherwise, and these are worth knowing by heart:'),
      (() => { const box = el('div', 'lesson-odds'); box.append(...['เขา', 'ไหม', 'ก็'].map(odd).filter(Boolean)); return box; })(),
      ...(loans.length ? [text('Words borrowed from English keep the tones Thai speakers gave them, often high on the last syllable, whatever the spelling says:'), chips(loans.map((c) => chip(c)))] : []),
    ]],
  ];
  const open = sections.some(([id]) => id === getPreferences().toneLearnOpen) ? getPreferences().toneLearnOpen : 'tones';
  const parts = sections.map(([id, title, body], i) => {
    const sec = el('section', 'lesson-sec');
    const h = el('button', 'lesson-head');
    h.type = 'button';
    h.id = `lesson-${id}`;
    h.append(el('span', 'lesson-head-n', `${i + 1}`), el('span', 'lesson-head-title', title), Object.assign(el('span', 'lesson-head-go', '›'), { ariaHidden: 'true' }));
    const inner = el('div', 'lesson-body');
    inner.append(...body.filter(Boolean));
    const set = (on) => { inner.hidden = !on; h.setAttribute('aria-expanded', String(on)); };
    set(id === open);
    h.addEventListener('click', () => {
      const on = inner.hidden;
      parts.forEach((p) => p.set(false));
      set(on);
      fitLessonWords();
      setPreferences({ toneLearnOpen: on ? id : '' });
      stopAudio();
      if (on) h.scrollIntoView({ block: 'start' }); // its heading to the top (under the bar: scroll-margin)
    });
    sec.append(h, inner);
    return { sec, set };
  });
  els.alphaTones.replaceChildren(...parts.map((p) => p.sec));
  fitLessonWords();
}
// The lesson's words, each set in columns as wide as its widest word and no wider (--w; measured, as a grid
// can't repeat a column sized by its content). Stretched to fill the row till then, a short word's button
// was half a phone's width (2026-12-14, the user: "short words take up a whole row though, be better if
// they only took up half"). A shut section measures nothing: again when one opens.
function fitLessonWords() {
  for (const box of els.alphaTones.querySelectorAll('.lesson-words, .tone-pairs, .lesson-odds')) {
    if (!box.offsetParent) continue;
    box.style.removeProperty('--w');
    box.classList.add('measuring');
    const w = Math.max(0, ...[...box.querySelectorAll('.lesson-word')].map((b) => b.getBoundingClientRect().width));
    box.classList.remove('measuring');
    if (w) box.style.setProperty('--w', `${Math.ceil(w)}px`);
  }
}

// ---------- Tones, a page of its own (2026-12-14) ----------
// The user's call: tones weren't well served as the Alphabet's third set ("move the tone symbols into the
// Alphabet/Symbols page, remove the Tones section from Alphabet and create a dedicated tones section";
// then "More after alphabet, might as well do listen now, both": the marks on this page too). Its switch,
// Learn | Cards | Read | Listen. Learn is a lesson on one page (renderTonesPage: the Alphabet's old Tones
// page, then with the Thai Script topics' teaching on it too). Cards is the Flashcards page with the tone cards (setView('flashcards', { section:
// 'tones' })), as Classifiers' is, Browse only (sectionHasMode). Read and Listen are quizzes in one frame (below).
// Cards was called Read at first, with no quiz; the user, the same day: "I don't think copying the
// flashcards to Read is the best way to handle this. some kind of quiz, or a few different kinds of quiz
// might be better", then "quiz is a drill - also need to be able to browse/recog/recall in some way", "Or
// maybe we just call that section Card": so both, the cards named for what they are.
const TONE_PAGES = ['learn', 'cards', 'read', 'listen'];
const tonePage = () => (TONE_PAGES.includes(getPreferences().tonePage) ? getPreferences().tonePage : 'learn');
const toneOnCards = () => state.view === 'flashcards' && state.section === 'tones';
function paintToneSwitch() {
  // Cards is the Flashcards page; on Tones' own page with Cards last used, Learn.
  const page = toneOnCards() ? 'cards' : tonePage() === 'cards' ? 'learn' : tonePage();
  els.tonePageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tonePage === page)));
}
function goTonePage(page) {
  setPreferences({ tonePage: page });
  clearTimeout(toneStepTimer);
  if (page === 'cards') {
    if (!toneOnCards()) setView('flashcards', { section: 'tones' });
  } else if (state.view !== 'tones') setView('tones');
  else {
    stopAudio();
    renderTones();
  }
  paintToneSwitch();
  window.scrollTo(0, 0); // Learn scrolls; the others fit the screen
}

function renderTones() {
  const page = tonePage() === 'cards' ? 'learn' : tonePage(); // Cards is Flashcards': here with it last used, Learn
  els.tonesLearn.hidden = page !== 'learn';
  els.tonesQuiz.hidden = page === 'learn';
  if (page === 'learn') {
    if (!els.alphaTones.childElementCount) renderTonesPage();
    return;
  }
  const mode = toneQuizMode(page);
  els.tlModes.setAttribute('aria-label', page === 'read' ? 'Read: what to work out' : 'Listen: what to pick');
  els.tlModes.replaceChildren(...TONE_QUIZ_MODES[page].map(([id, label, title]) => {
    const b = Object.assign(clfEl('button', 'seg-btn', label), { type: 'button', title });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === mode));
    b.addEventListener('click', () => setToneQuizMode(page, id));
    return b;
  }));
  const quiz = state.toneQuiz;
  if (quiz?.page !== page || quiz.mode !== mode || !quiz.q || quiz.stepPicked != null) nextToneQuestion();
  else {
    renderToneQuiz();
    if (quiz.picked === null) sayToneQuestion(); // back on a question not yet answered
  }
}

// ---- Cards: decks of facts ----
// What there is to know by heart about tones, a small deck each (2026-12-14, the user asked what "could be
// memorised in Cards", then "please go ahead"). Till then Cards held the 2,000 words whose tone follows the
// rules (addToneDrill): practice at applying the rules, which is Read's job; those words are still Read's and
// Listen's, and their old answers still count on Home (toneRates). The cards are made here from what the
// app already knows (the Alphabet's letters, the chart, the Thai Script topics), so nothing is in two places.
// A card: `fact`, what it asks, for its key (cardKey); `front`, a question in words where the Thai would give
// it away (renderCard); `answers`, Recognition's choices where they're a fixed few (buildLearnTrial);
// `curve`, a tone to draw on the back (showCardTone).
const TONE_DECKS = [
  ['class', 'Consonant classes', 'Each letter: mid, high or low'],
  ['rule', 'The chart', 'A class with a mark or an ending: which tone'],
  ['end', 'Live or dead', 'An ending: live or dead'],
  ['mark', 'Tone marks', 'The four marks and their names'],
  ['tone', 'The five tones', 'Each tone’s Thai name and its shape'],
  ['lead', 'ห and อ in front', 'Which class sets the tone: the letter’s own, or a silent one’s'],
];
const TONE_RULE_FRONT = { live: 'live, no mark', deadShort: 'dead, short vowel', deadLong: 'dead, long vowel' };
const TONE_RULE_ID = { '่': 'ek', '้': 'tho', '๊': 'tri', '๋': 'jattawa' };
let toneFacts = null;
function toneFactDecks() {
  if (toneFacts) return toneFacts;
  const fact = (set, id, c) => ({ pic: null, note: '', ...c, alpha: true, alphaSet: `tf-${set}`, fact: id });
  // A chart syllable's transliteration: from a card of its own, or its place in a chant's row (กา ก่า ก้า).
  const said = new Map();
  for (const d of allDecks) for (const c of d.cards) {
    const th = c.thai.split(' '), tl = (c.translit || '').split(' ');
    if (th.length === 1) said.set(c.thai, c.translit || ''); // a card of its own wins (เสียงสามัญ sǐang sǎa-man)
    else if (th.length === tl.length) th.forEach((t, i) => { if (!said.has(t)) said.set(t, tl[i]); });
  }
  const tones = TONE_ORDER.map((t) => `${cap(t)} tone`);
  const classes = CHART_CLASSES.map((k) => `${cap(CLASS_NAMES[k])} class`);
  const cards = {
    // The everyday letters first, the nine rare and obsolete after them (alphabet order till 2026-12-14: ฃ
    // was the third card). The back names the class's other letters, the mid and high being worth knowing as
    // sets: the rest are low.
    class: [...alphaCards.filter((c) => !RARE_CONSONANTS.has(c.thai)), ...alphaCards.filter((c) => RARE_CONSONANTS.has(c.thai))].map((c) => {
      const cls = consonantClass(c.thai);
      const mates = alphaCards.filter((x) => consonantClass(x.thai) === cls).map((x) => x.thai);
      return fact('class', c.thai, { thai: c.thai, translit: c.translit, english: `${cap(CLASS_NAMES[cls])} class`,
        note: `${c.english}. ${cls === 'L' ? `Low class: the ${mates.length} that aren’t mid or high` : `${cap(CLASS_NAMES[cls])} class: ${mates.join(' ')}`}`, ...(c.say ? { say: c.say } : {}), answers: classes });
    }),
    rule: TONE_CHART.flatMap(([column, , syls]) => syls.map((syl, i) => {
      if (!syl) return null;
      const cls = CHART_CLASSES[i], tone = tableTone(cls, column);
      // The back gives the class's whole row of the chart: the answer among its neighbours.
      const rowOf = TONE_CHART.filter(([, , s]) => s[i]).map(([col]) => `${TONE_RULE_FRONT[col]?.replace(', no mark', '') || `◌${col}`} ${tableTone(cls, col)}`).join(' · ');
      return fact('rule', `${cls}-${TONE_RULE_ID[column] || column}`, { thai: syl, translit: said.get(syl) || '', english: `${cap(tone)} tone`, curve: tone, answers: tones,
        front: `${cap(CLASS_NAMES[cls])} class, ${TONE_RULE_FRONT[column] || `with ◌${column}`}`, frontCls: CLASS_NAMES[cls], note: `${cap(CLASS_NAMES[cls])} class: ${rowOf}` });
    }).filter(Boolean)),
    end: toneDeck('script-live-dead').filter((c) => /^(live|dead): /.test(c.english) && !c.thai.includes(' ')).map((c) => {
      const [kind, why] = c.english.split(': ');
      return fact('end', c.thai, { thai: c.thai, translit: c.translit, english: cap(kind), curve: toneOfTranslit(c.translit), of: c, note: c.note || '', front: cap(why), answers: ['Live', 'Dead'] });
    }),
    mark: (alphaSets.symbols?.cards || []).filter((c) => isToneMark(c.thai)), // Symbols' own cards: one progress
    tone: TONE_ORDER.map((t) => fact('tone', t, { thai: TONE_THAI[t], translit: said.get(TONE_THAI[t]) || '', english: `${cap(t)} tone`, curve: t, answers: tones,
      note: toneCard(t)?.english.split(': ').slice(1).join(': ') || '' })),
    // Leading ห & อ's words, asked for the class that sets their tone: the letter's own (มา, low), or the
    // silent letter's (หมา, high; อย่า, mid; ขนม, ข's for นม). Its own cards asked for the meaning till
    // 2026-12-14, the same day (the user, of หวาน beside "leading o-ang (silent; makes yo-yak mid class)" and
    // "to be at / stay / live": "the answers are too different, it is obviously not leading o-ang"): a
    // meaning isn't a tone fact, and its three cards of terms stood out among the words. The terms are left out.
    lead: toneDeck('script-leading').filter((c) => !c.thai.includes(' ') && c.thai !== 'อย่าอยู่อย่างอยาก').map((c) => {
      const [a, b] = c.thai.replace(/^[เแโใไ]/, '');
      const cls = a === 'ห' && 'งญนมยรลว'.includes(b) ? 'H' : a === 'อ' && (b === 'ย' || TONE_LEAD_TWO.includes(c.thai)) ? 'M' : consonantClass(a);
      const one = /^[^\s-]+$/.test(c.translit || '');
      return fact('lead', c.thai, { thai: c.thai, translit: c.translit, english: `${cap(CLASS_NAMES[cls])} class`, note: [c.english, c.note].filter(Boolean).join('. '),
        answers: classes, of: c, ...(one ? { curve: toneOfTranslit(c.translit) } : {}), ...(c.say ? { say: c.say } : {}) });
    }),
  };
  toneFacts = {};
  // Every deck's cards as one (2026-12-14): the same cards and keys, so one progress; mixed, the deck's name
  // doesn't say what kind of answer is wanted.
  cards.all = TONE_DECKS.flatMap(([set]) => cards[set] || []);
  for (const [set, label, description] of [...TONE_DECKS, ['all', 'All, mixed', 'Every deck’s cards together']]) {
    const list = cards[set];
    if (!list.length) continue;
    const id = `tones:${set}`;
    const deck = { id, name: label, cards: list };
    toneFacts[set] = { id, set, mixed: set === 'all', kind: 'alphabet', name: label, label, description, decks: [deck], cards: list, deckOf: new Map(list.map((c) => [cardKey(c), deck])) };
    for (const c of list) if (!state.cardIndex.has(cardKey(c))) state.cardIndex.set(cardKey(c), { card: c, deckIds: [id] });
  }
  return toneFacts;
}
const toneDeckNow = () => { const d = toneFactDecks(); return d[getPreferences().toneDeck] ? getPreferences().toneDeck : Object.keys(d)[0]; };
const toneCardsScope = () => toneFactDecks()[toneDeckNow()];
function setToneDeck(set) {
  toggleToneDecks(false);
  if (!toneFactDecks()[set] || set === toneDeckNow()) return;
  setPreferences({ toneDeck: set });
  delete sectionEngines.tones; // its cards start afresh, as a new set's do on the Alphabet's
  if (state.section === 'tones') { reloadFlashcards(); fitCardText(); }
  renderToneDeckButton();
}
function renderToneDeckButton() {
  if (state.section !== 'tones') return;
  const s = toneCardsScope();
  els.toneDeckLabel.textContent = s ? `${s.label} · ${s.cards.length}` : '';
}
// The decks' menu, under their button (the Alphabet's sets' look: .alpha-set-menu).
function toggleToneDecks(open = els.toneDeckMenu.hidden) {
  if (!open && els.toneDeckMenu.hidden) return;
  els.toneDeckMenu.hidden = !open;
  els.toneDeckButton.setAttribute('aria-expanded', String(open));
  if (!open) return;
  const now = toneDeckNow();
  // How far through each (2026-12-14): answered of its cards, the bar's darker part solid, as Home's rows.
  const items = loadStore().items || {};
  els.toneDeckMenu.replaceChildren(...Object.values(toneFactDecks()).map((s) => {
    const tints = s.cards.map((c) => letterStrength(c, items));
    const begun = tints.filter((t) => t > 0).length, solid = tints.filter((t) => t === 3).length;
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'alpha-set-item' });
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(s.set === now));
    const text = Object.assign(document.createElement('span'), { className: 'alpha-set-text' });
    const bar = Object.assign(document.createElement('span'), { className: 'pg-bar tone-deck-bar' });
    bar.append(Object.assign(document.createElement('i'), { className: 'pg-bar-begun', style: `width:${Math.round(begun / s.cards.length * 100)}%` }),
      Object.assign(document.createElement('i'), { className: 'pg-bar-solid', style: `width:${Math.round(solid / s.cards.length * 100)}%` }));
    text.append(Object.assign(document.createElement('b'), { textContent: `${s.label} · ${begun} of ${s.cards.length}` }), Object.assign(document.createElement('span'), { textContent: s.description }), bar);
    b.append(text, Object.assign(document.createElement('span'), { className: 'alpha-set-check', ariaHidden: 'true', textContent: '✓' }));
    b.addEventListener('click', () => setToneDeck(s.set));
    return b;
  }));
  const b = els.toneDeckButton;
  const bar = document.querySelector('.tabs');
  const bottom = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : window.innerHeight;
  Object.assign(els.toneDeckMenu.style, { top: `${b.offsetTop + b.offsetHeight + 6}px`, left: `${b.offsetLeft}px`, width: `${Math.max(b.offsetWidth, 340)}px`, maxHeight: `${Math.max(200, bottom - b.getBoundingClientRect().bottom - 18)}px` });
  if (!TOUCH_SCREEN) (els.toneDeckMenu.querySelector('[aria-checked="true"]') || els.toneDeckMenu.firstElementChild)?.focus();
}

// ---- Read and Listen: the quizzes ----
// One frame: what to work out (a switch), a line that asks and then says how it went, a card, the
// answers, Next. Next, not a timer: looking or listening again takes as long as it takes. A miss comes
// back three questions on. Their own score, not the cards' (no FSRS): the day's log keeps each tone's
// answers and those right, Read's in tq and Listen's in tl, for Home's Tones panel.
//
// Read, a word's tone from its spelling (the words are the ones the rules give: addToneDrill):
//   tone   the word; which of the five.
//   steps  the rule, a step at a time: the consonant's class, live or dead (not asked under a tone mark,
//          which decides on its own), then the tone. Right only if every step was.
//   word   a tone; which of a Tone Pairs set is written with it.
// Listen, by ear (the tone trainer of docs/review-design.md §5): the word is said and not shown.
//   tone   which of the five (words with a recording).
//   word   which of a Tone Pairs set was said, each with its meaning.
// Answered, the word shows in its tone's colour (a tap opens its dialog) with how it's said, what it
// means and why it has its tone, and is said. In the word kinds the answers then show each word's
// transliteration, and a tap says that word, to compare them.
const TONE_QUIZ_MODES = {
  // Step by step first (the user's order, 2026-12-14): it's the way in, the two after it the test.
  read: [['steps', 'Step by step', 'The rule a step at a time: class, live or dead, tone'], ['tone', 'Which tone', 'A word: which tone is it written with?'], ['word', 'Which word', 'A tone: which word is written with it?']],
  listen: [['same', 'Same?', 'Two words are said: the same tone, or different?'], ['tone', 'Which tone', 'A word is said: which tone?'], ['word', 'Which word', 'A word is said: which of a set that differs only by tone?']],
};
const TONE_QUIZ_EACH = 120; // each tone's most-used words in play
const toneQuizMode = (page) => {
  const saved = getPreferences().toneQuizModes?.[page];
  return TONE_QUIZ_MODES[page].some(([id]) => id === saved) ? saved : 'tone';
};
function setToneQuizMode(page, mode) {
  if (mode === toneQuizMode(page)) return;
  setPreferences({ toneQuizModes: { ...getPreferences().toneQuizModes, [page]: mode } });
  stopAudio();
  clearTimeout(toneStepTimer);
  renderTones();
}
// A word with a clip to play (the recorded voice), or any when the device's own voice says them.
const toneHearable = (c) => getSettings().audioSource !== 'samples' || !!sampleUrl(cardSay(c), 'th');

// A word of a tone picked first, so the five come equally often; rarely one tone three times running.
// Listen's must have a recording.
// ---- Read: the chart's cells ----
// A word's cell of the chart, as a Tones chart card names it ("L-tho", "M-deadShort"), or null for a word
// the rules don't give or one of more than a syllable.
function toneRuleOf(card) {
  const s = toneBreakdown(card.thai, card.translit);
  return s?.length === 1 && !s[0].exception ? `${s[0].cls}-${TONE_RULE_ID[s[0].column] || s[0].column}` : null;
}
// Read's answers by cell over the last 4 weeks (dayLog's tq.r: "L-tho" and "L-thook"): { n, ok }.
function toneRules() {
  const n = {}, ok = {};
  for (const { d } of progressDays(RATE_DAYS)) for (const [k, v] of Object.entries(d.tq?.r || {})) {
    if (k.endsWith('ok')) ok[k.slice(0, -2)] = (ok[k.slice(0, -2)] || 0) + v;
    else n[k] = (n[k] || 0) + v;
  }
  return { n, ok };
}
// Read's words by cell (each tone's most used, as before), worked out once for the words there are.
let toneReadPool = null;
function toneReadPools() {
  const cards = tonesScope().cards;
  if (toneReadPool?.size === cards.length) return toneReadPool.by;
  const seen = Object.fromEntries(TONE_ORDER.map((t) => [t, 0])), by = {};
  for (const c of cards) {
    const t = toneOfTranslit(c.translit);
    if (!(t in seen) || seen[t] >= TONE_QUIZ_EACH) continue;
    seen[t] += 1;
    (by[toneRuleOf(c) || 'other'] ||= []).push(c);
  }
  toneReadPool = { size: cards.length, by };
  return by;
}
// Read asks by cell, not by tone (2026-12-14, the user's go-ahead): what's got wrong reading is a rule (low
// class with ไม้โท), and each tone as often as the next asked the common cells over and over. A cell missed
// comes up to four times as often as a sure one; one not yet met a little more than a sure one.
function pickReadWord(quiz) {
  const by = toneReadPools();
  let ids = Object.keys(by);
  if (!ids.length) return null;
  if (ids.length > 2) ids = ids.filter((id) => id !== quiz.lastRule);
  const { n, ok } = toneRules();
  const id = weighted(ids, (r) => (r === 'other' ? 0.5 : (n[r] || 0) >= 4 ? 1 + 3 * (1 - (ok[r] || 0) / n[r]) : 1.5));
  quiz.lastRule = id;
  const pool = by[id].filter((c) => c.thai !== quiz.last);
  return toneWordQ((pool.length ? pool : by[id])[Math.floor(Math.random() * (pool.length || by[id].length))], id === 'other' ? null : id);
}
// A question from a drill card: the word's own card for its meaning and dialog, what's said, its tone.
function toneWordQ(c, rule = null) {
  const english = c.english.split(' — ').slice(1).join(' — ') || c.english;
  const own = state.cardIndex.get(`${c.thai}::${english}`)?.card;
  return { card: own && !own.alpha ? own : { ...(vocabIndex().get(c.thai)?.cards[0]?.card || c), english }, say: cardSay(c), tone: toneOfTranslit(c.translit), rule };
}
function pickToneWord(quiz) {
  if (quiz.page === 'read') return pickReadWord(quiz);
  const by = Object.fromEntries(TONE_ORDER.map((t) => [t, []]));
  for (const c of tonesScope().cards) {
    const list = by[toneOfTranslit(c.translit)];
    if (list.length < TONE_QUIZ_EACH && (quiz.page === 'read' || toneHearable(c))) list.push(c);
  }
  let tones = TONE_ORDER.filter((t) => by[t].length);
  const [a, b] = quiz.heard.slice(-2);
  if (a && a === b && tones.length > 1 && Math.random() >= 0.1) tones = tones.filter((t) => t !== a);
  if (!tones.length) return null;
  // Listen: a tone you miss by ear comes more often (up to three times a sure one's share).
  const ear = quiz.page === 'listen' ? toneEar() : null;
  const tone = weighted(tones, (t) => (ear && ear.n[t] >= 5 ? 1 + 2 * (1 - ear.ok[t] / ear.n[t]) : 1));
  const pool = by[tone].filter((c) => c.thai !== quiz.last);
  const c = (pool.length ? pool : by[tone])[Math.floor(Math.random() * (pool.length || by[tone].length))];
  // The word's own card (the drill's is made from it, "mid tone — to come": addToneDrill), for its
  // meaning and its dialog; Read the Tone's 25 may have none, and show as they are without the tone.
  const english = c.english.split(' — ').slice(1).join(' — ') || c.english;
  const own = state.cardIndex.get(`${c.thai}::${english}`)?.card;
  return { card: own && !own.alpha ? own : { ...(vocabIndex().get(c.thai)?.cards[0]?.card || c), english }, say: cardSay(c), tone };
}

// ---- Listen: what's on offer, and what you mix up ----
// The user's go-ahead (2026-12-14) to what Listen lacked: nothing to compare a miss with, five tones from the
// first question, every tone as often as the next whatever you miss, no slower replay.
const weighted = (list, w) => {
  const ws = list.map(w);
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  return list[Math.max(0, ws.findIndex((x) => (r -= x) < 0))] ?? list[list.length - 1];
};
// Two tones, as a key whichever was said: "mid+low" (in TONE_ORDER's order). dayLog's tl.x counts each pair
// mixed up on Listen: a tone picked for another, two different ones called the same.
const tonePairKey = (a, b) => [a, b].sort((x, y) => TONE_ORDER.indexOf(x) - TONE_ORDER.indexOf(y)).join('+');
// The last 4 weeks by ear: each tone's answers and those right, and each pair's mix-ups.
function toneEar() {
  const out = { n: {}, ok: {}, x: {} };
  for (const { d } of progressDays(RATE_DAYS)) {
    for (const t of TONE_ORDER) {
      out.n[t] = (out.n[t] || 0) + (d.tl?.[t] || 0);
      out.ok[t] = (out.ok[t] || 0) + (d.tl?.[`${t}ok`] || 0);
    }
    for (const [k, n] of Object.entries(d.tl?.x || {})) out.x[k] = (out.x[k] || 0) + n;
  }
  return out;
}
// (A Slower badge, prefs.toneSlow, for some hours on 2026-12-14; the user: "remove the 3/4 button - I don't
// think it is worthwhile". Settings' Thai speed is what slows it.)
let tonePlayRun = 0; // a newer play, or a stop, ends a pair half said
function toneSay(text) {
  tonePlayRun += 1;
  stopAudio();
  return speakAndWait(text, 'th');
}
// The question, said: its word, or Same?'s two, one after the other.
async function toneSayQuestion() {
  const quiz = state.toneQuiz;
  const q = quiz?.q;
  if (!q) return;
  if (!q.pair) { toneSay(q.say); return; }
  const seq = quiz.seq;
  const turn = (i) => { const w = els.tlWave.firstElementChild; if (w) w.dataset.url = sampleUrl(cardSay(q.pair[i]), 'th') || ''; }; // the one waveform lights for each
  els.tlPlay.dataset.say = cardSay(q.pair[0]);
  turn(0);
  const first = toneSay(cardSay(q.pair[0]));
  const run = tonePlayRun;
  const live = () => run === tonePlayRun && state.toneQuiz === quiz && quiz.seq === seq && state.view === 'tones' && tonePage() === 'listen';
  els.tlPlay.classList.add('pairing');
  // On to the second when the voice has stopped (speechOver: tickPlayback, from the clip's shape), not when
  // the clip ends: each has a second or so of silence after it, and with the pause on top the gap was far
  // too long to hold the first tone in the ear (the user, 2026-12-14: "the pause between words on Same? is
  // too long"). Then a short gap.
  let done = false;
  first.then(() => { done = true; });
  await new Promise((r) => { const t = setInterval(() => { if (done || speechOver || !live()) { clearInterval(t); r(); } }, 30); });
  if (live()) await new Promise((r) => { setTimeout(r, isMuted() ? 0 : 250); });
  if (live()) {
    els.tlPlay.dataset.say = cardSay(q.pair[1]);
    turn(1);
    toneSay(cardSay(q.pair[1]));
    tonePlayRun = run; // the same play still
    await 0;
  }
  if (run === tonePlayRun) els.tlPlay.classList.remove('pairing');
}
function toneSpeakerPress() {
  if (tonePage() !== 'listen') return speakerPress(els.tlPlay, els.tlPlay.dataset.say);
  if (els.tlPlay.classList.contains('playing') || els.tlPlay.classList.contains('pairing')) {
    tonePlayRun += 1;
    els.tlPlay.classList.remove('pairing');
    stopAudio();
  } else toneSayQuestion();
}
// Same?: two words of a Tone Pairs set, the same one twice half the time; a different one is more often
// of a tone you mix up with the first's.
function pickTonePair(quiz) {
  const sets = toneSets().map((set) => set.filter(toneHearable)).filter((set) => set.length > 1);
  if (!sets.length) return null;
  const fresh = sets.filter((set) => !set.some((c) => c.thai === quiz.last));
  const set = (fresh.length ? fresh : sets)[Math.floor(Math.random() * (fresh.length || sets.length))];
  const tone = (c) => toneOfTranslit(c.translit);
  const a = set[Math.floor(Math.random() * set.length)];
  const others = set.filter((c) => tone(c) !== tone(a));
  const { x } = toneEar();
  const b = Math.random() < 0.5 || !others.length ? a : weighted(others, (c) => 1 + 3 * (x[tonePairKey(tone(a), tone(c))] || 0));
  return { card: b, pair: [a, b], same: a === b, say: cardSay(b), tone: tone(b) };
}
// After an answer, each tone's pill says a word with it, to compare: the word's own set's (ข่า beside ข้า)
// where the Tone Pairs have one, else The Five Tones' คา ข่า ค่า ค้า ขา. The tone asked: the word itself.
function toneAlts(q) {
  const set = toneSets().find((s) => s.some((c) => c.thai === q.card.thai)) || [];
  const row = fiveTones().find((c) => c.thai.split(' ').length === 5 && c.thai.startsWith('คา'))?.thai.split(' ') || [];
  return Object.fromEntries(TONE_ORDER.map((t, i) => {
    if (t === q.tone) return [t, { thai: q.card.thai, say: q.say }];
    const own = set.find((c) => toneOfTranslit(c.translit) === t && toneHearable(c));
    const ref = row[i] && toneHearable({ thai: row[i] }) ? { thai: row[i], say: row[i] } : null;
    return [t, own ? { thai: own.thai, say: cardSay(own) } : ref];
  }));
}

// The Tone Pairs sets, from the topics shown: a card and its partners, each set once.
function toneSets() {
  const seen = new Set();
  const out = [];
  for (const d of state.decks) {
    if (d.group !== 'Tone Pairs') continue;
    for (const c of d.cards) {
      if (!c.partners?.length) continue;
      const cards = [c, ...c.partners.map((k) => state.cardIndex.get(k)?.card).filter(Boolean)];
      const id = cards.map(cardKey).sort().join('|');
      if (cards.length < 2 || seen.has(id)) continue;
      seen.add(id);
      out.push(cards);
    }
  }
  return out;
}
function pickToneSet(quiz) {
  const sets = toneSets().map((set) => (quiz.page === 'read' ? set : set.filter(toneHearable))).filter((set) => set.length > 1);
  if (!sets.length) return null;
  const fresh = sets.filter((set) => !set.some((c) => c.thai === quiz.last));
  const set = (fresh.length ? fresh : sets)[Math.floor(Math.random() * (fresh.length || sets.length))];
  const card = set[Math.floor(Math.random() * set.length)];
  return { card, say: cardSay(card), tone: toneOfTranslit(card.translit), set };
}

// Step by step's steps for a word, from the rules' reading of it (toneBreakdown).
const TONE_STEP_ENDS = [['live', 'Live'], ['deadShort', 'Dead, short'], ['deadLong', 'Dead, long']];
function toneSteps(q) {
  const s = toneBreakdown(q.card.thai, q.card.translit)?.[0];
  if (!s) return [{ ask: 'Which tone is it?', options: TONE_ORDER, answer: q.tone, kind: 'tone' }];
  const cls = `${cap(CLASS_NAMES[s.cls])} class${s.clsWhy ? ` (${s.clsWhy})` : ''}`;
  return [
    { ask: 'Which class is its first consonant?', // "first": the user, 2026-12-14, of a word of three consonants, "does that mean which class is the first consonant?"
      options: CHART_CLASSES, answer: s.cls, kind: 'cls', fact: cls },
    ...(s.mark ? [] : [{ ask: 'Live or dead?', options: TONE_STEP_ENDS.map(([id]) => id), answer: s.column, kind: 'end', fact: TONE_STEP_ENDS.find(([id]) => id === s.column)[1].toLowerCase() }]),
    { ask: s.mark ? `With ◌${s.mark} (${MARK_NAMES[s.mark]}), which tone?` : 'So which tone?', mark: s.mark, options: TONE_ORDER, answer: s.tone, kind: 'tone' },
  ];
}

// Listen's word is said, unless the page was just arrived at from another tab (arrivingQuiet: the
// speaker is there to tap). Read's is said only once it's answered.
function sayToneQuestion() {
  const quiz = state.toneQuiz;
  if (quiz?.q && quiz.page === 'listen' && !arrivingQuiet()) toneSayQuestion();
}

let toneStepTimer = 0; // Step by step: on to the next step
function nextToneQuestion() {
  const page = tonePage() === 'listen' ? 'listen' : 'read';
  const mode = toneQuizMode(page);
  clearTimeout(toneStepTimer);
  const quiz = state.toneQuiz?.page === page && state.toneQuiz.mode === mode ? state.toneQuiz
    : { page, mode, seq: 0, comebacks: [], right: 0, asked: 0, heard: [], last: null };
  state.toneQuiz = quiz;
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const back = quiz.comebacks.findIndex((c) => c.in <= 0);
  tonePlayRun += 1; // a pair half said stops here
  els.tlPlay.classList.remove('pairing');
  const q = back >= 0 ? quiz.comebacks.splice(back, 1)[0].q : mode === 'word' ? pickToneSet(quiz) : mode === 'same' ? pickTonePair(quiz) : pickToneWord(quiz);
  const steps = !q ? [] : mode === 'steps' ? toneSteps(q)
    : [{ options: mode === 'word' ? shuffled(q.set) : mode === 'same' ? ['same', 'different'] : TONE_ORDER, kind: mode }];
  Object.assign(quiz, { q, steps, step: 0, stepPicked: null, slipped: false, picked: null, wasRight: false, last: q?.card.thai || null });
  if (q) quiz.heard = [...quiz.heard.slice(-1), q.tone];
  renderToneQuiz();
  sayToneQuestion();
}

// A word in letters with their marks (clusters), the class's consonant coloured and, if asked, its ending
// underlined: the final consonant, or with none the vowel's own letters (เ-า, ะ, ไ).
function toneWordMarked(thai, s, ending) {
  const clusters = thai.match(/[\u0e01-\u0e2e\u0e2f-\u0e30\u0e32\u0e33\u0e40-\u0e46][\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]*|./gu) || [thai];
  const at = clusters.findIndex((c) => c[0] === s.clsLetter[0]);
  const last = s.final?.letter ? clusters.map((c) => c[0]).lastIndexOf(s.final.letter) : -1;
  const w = clfThai('span', '', '');
  clusters.forEach((c, i) => {
    const vowel = /^[\u0e30\u0e32\u0e33\u0e40-\u0e44]/.test(c);
    const end = ending && i !== at && (last > at ? i === last : vowel);
    w.append(clfEl('span', [i === at ? `cls-${CLASS_NAMES[s.cls]}` : '', end ? 'tl-end-mark' : ''].join(' ').trim(), c));
  });
  return w;
}

// Why the word has its tone, from its spelling ("Low class + ไม้โท: high."), or just the tone for one
// the rules don't give (a loanword, a spoken form).
function toneWhy(card, tone) {
  const syl = toneBreakdown(card.thai, card.translit);
  return syl?.length === 1 && !syl[0].exception ? toneReason(syl[0]) : `${cap(tone)} tone.`;
}

// Whether an answer is right at this step: a tone, a class or an ending by its id; a word by its sound
// (Listen: two said alike, ไม่ and ไหม้, are both right) or its tone (Read).
function toneOptionRight(quiz, o) {
  const step = quiz.steps[quiz.step];
  if (step.kind === 'same') return (o === 'same') === quiz.q.same;
  if (step.kind !== 'word') return o === (step.answer ?? quiz.q.tone);
  return quiz.page === 'listen' ? o.translit === quiz.q.card.translit : toneOfTranslit(o.translit) === quiz.q.tone;
}

// The card's word as large as its room allows, as a flashcard's is (fitText): the room is the card less
// the lines kept under it for the answer, and less the speaker's width each side, so it stays centred and
// clear of it (2026-12-14, the user: "the text in the main card is very small. it should be large and fit,
// like on cards"; it was 40 px whatever the card's size). Same?'s two words are one line, sized together.
const TONE_WORD_MAX = 150;
function fitToneWord() {
  const el = els.tlTh;
  el.style.fontSize = '';
  if (!el.offsetParent || !el.textContent) return;
  const cs = getComputedStyle(el);
  const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const h = el.clientHeight;
  const base = parseFloat(cs.fontSize);
  const range = document.createRange();
  range.selectNodeContents(el);
  const wide = (px) => { el.style.fontSize = `${px}px`; return range.getBoundingClientRect().width; };
  let px = Math.min(TONE_WORD_MAX, h / 1.45); // a line and its marks, above and below
  const at = wide(px);
  if (at > w) px = Math.max(16, px * (w / at) * 0.98);
  el.style.fontSize = `${Math.floor(Math.max(px, Math.min(base, px)))}px`;
}

function renderToneQuiz() {
  const quiz = state.toneQuiz;
  const { q, picked, mode, page } = quiz;
  const answered = picked !== null;
  const step = quiz.steps[quiz.step];
  const shown = answered ? picked : quiz.stepPicked; // the answer picked at this step, or null
  const tally = quiz.asked ? ` · ${fmtCount(quiz.right)} of ${fmtCount(quiz.asked)} right` : '';
  els.tlScore.className = `clf-count${answered ? (quiz.wasRight ? ' tl-good' : ' tl-bad') : ''}`;
  els.tlNext.disabled = !answered;
  els.tonesQuiz.dataset.mode = mode; // the word kinds' card: no transliteration or meaning (styles.css)
  const wordCard = mode !== 'word' || page === 'listen'; // the card holds a word; Read's Which word, a tone
  // The speaker: Listen's always; Read's once the word's been answered (its sound would give it away).
  els.tlPlay.style.visibility = q && wordCard && (page === 'listen' || answered) ? '' : 'hidden';
  if (!q) { // nothing to ask: the Tone Pairs topics hidden, or no recordings yet (offline, the first time)
    els.tlScore.textContent = '';
    els.tlTh.replaceChildren();
    els.tlTr.textContent = '';
    els.tlEn.textContent = mode !== 'tone' && mode !== 'steps' ? 'No tone pairs here.' : 'No words here.';
    els.tlWhy.textContent = mode !== 'tone' && mode !== 'steps' ? 'The Tone Pairs topics are hidden (Settings → Topics), or their recordings haven’t loaded.' : 'Their recordings haven’t loaded.';
    els.tlAnswers.replaceChildren();
    return;
  }
  const ask = step.ask || (page === 'listen' ? (mode === 'word' ? 'Which word did you hear?' : mode === 'same' ? 'The same tone, or different?' : 'Which tone did you hear?')
    : mode === 'word' ? `Which word has a ${q.tone} tone?` : 'Which tone is it?');
  const said = (o) => (step.kind === 'tone' ? o : step.kind === 'cls' ? `${CLASS_NAMES[o]} class` : TONE_STEP_ENDS.find(([id]) => id === o)[1].toLowerCase());
  els.tlScore.textContent = (answered && mode === 'same' ? `${quiz.wasRight ? '✓' : '✗'} ${q.same ? 'The same' : 'Different'}`
    : answered
    ? `${quiz.wasRight ? '✓' : '✗'} ${cap(q.tone)} tone${step.kind === 'tone' && step.options[picked] !== q.tone ? `, not ${step.options[picked]}`
      : !quiz.wasRight && quiz.steps.length > 1 ? ', after a slip' : ''}` // Step by step: the tone right, a step before it not
    : shown != null ? (toneOptionRight(quiz, step.options[shown]) ? `✓ ${cap(step.fact)}` : `✗ ${cap(step.fact)}, not ${said(step.options[shown])}`)
    : ask) + tally; // ("1 of 3:" before a step's question till the steps were on the card, 2026-12-14)
  els.tlScore.classList.toggle('tl-asking', !answered && shown == null);
  // A step that names a tone mark shows the mark with its name, a button that says the name (not the mark's
  // dialog, whose table of tones is the answer) (the user, 2026-12-14, of "With ไม้เอก, which tone?": "is that a tone marker name? I have no idea. why
  // not show the symbol or at least make the thai text clickable so I can hear it").
  const markCard = !answered && shown == null && step.mark ? toneMarkCards().find((c) => c.thai === `◌${step.mark}`) : null;
  if (markCard) {
    const b = clfEl('button', 'tl-ask-mark');
    b.type = 'button';
    b.title = `Hear ${MARK_NAMES[step.mark]}${markCard.translit ? ` (${markCard.translit})` : ''}`;
    b.append(clfThai('b', '', `◌${step.mark}`), clfThai('span', '', ` ${MARK_NAMES[step.mark]}`));
    b.addEventListener('click', () => speak(cardSay(markCard)));
    els.tlScore.replaceChildren('With ', b, `, which tone?${tally}`);
  }
  if (!els.tlPlay.classList.contains('pairing')) els.tlPlay.dataset.say = q.say;
  els.tlPlay.classList.toggle('playing', sayingNow(els.tlPlay.dataset.say));
  if (!wordCard) { // Read's Which word: the tone asked for, its curve and name
    const curve = toneCurve(q.tone);
    curve.classList.add('tl-curve', `tone-${q.tone}`);
    els.tlTh.replaceChildren(curve);
  } else if (q.pair && answered) { // Same?'s two, each in its tone's colour; a tap says it
    els.tlTh.replaceChildren(...q.pair.flatMap((c, i) => {
      const w = clfThai('span', `tl-tap tone-${toneOfTranslit(c.translit)}`, c.thai);
      w.tabIndex = 0;
      w.setAttribute('role', 'button');
      w.title = `Hear ${c.thai}`;
      w.addEventListener('click', () => toneSay(cardSay(c)));
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); toneSay(cardSay(c)); } });
      return i ? [clfEl('span', 'tl-then', ' · '), w] : [w];
    }));
  } else if (page === 'read' || answered) {
    // The word: Read's from the start; in its tone's colour once answered, when a tap opens its dialog.
    const w = clfThai('span', answered ? `tl-tap tone-${q.tone}` : '', q.card.thai);
    if (answered) {
      w.tabIndex = 0;
      w.setAttribute('role', 'button');
      w.title = `Open ${q.card.thai}`;
      w.addEventListener('click', () => showWordPop(w, q.card));
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); showWordPop(w, q.card); } });
    }
    els.tlTh.replaceChildren(w);
  } else els.tlTh.replaceChildren(); // Listen's word, not yet shown: its waveform instead (below)
  // Listen, till it's answered: the word as a waveform in the card, as the Listen cards elsewhere have
  // (listenButton), a tap saying it again (the user, 2026-12-14: "instead of '? tap the speaker...' remove
  // the text and put the waveform"). Same? has one for its two words, as the other kinds have one (two for a
  // few minutes; the user: "Same? has two waveforms"): plain, as neither word's shape is the question's, and
  // lit once for each word as it's said (toneSayQuestion).
  const waves = page !== 'listen' || answered ? [] : [listenButton(q.say, { play: toneSayQuestion, plain: !!q.pair })];
  if (waves.length || els.tlWave.childElementCount) { // (kept while a pair is half said and nothing's changed)
    if (!(waves.length && els.tlWave.dataset.for === `${quiz.seq}` && els.tlWave.childElementCount === waves.length)) els.tlWave.replaceChildren(...waves);
    els.tlWave.dataset.for = waves.length ? `${quiz.seq}` : '';
  }
  els.tlWave.hidden = !waves.length;
  fitToneWord();
  const both = (f) => (q.pair && !q.same ? q.pair.map(f).join(' · ') : f(q.card));
  els.tlTr.textContent = answered ? both((c) => c.translit) : '';
  els.tlEn.textContent = answered ? both((c) => c.english) : '';
  // Under it: why, once answered; till then what the steps have found, or how to hear it again.
  const found = quiz.steps.slice(0, quiz.step + (shown != null ? 1 : 0)).map((x) => x.fact).filter(Boolean);
  els.tlWhy.textContent = answered && q.pair ? (q.same ? `The same word twice: ${q.tone} tone. Tap it to hear it again.` : `${cap(toneOfTranslit(q.pair[0].translit))}, then ${q.tone}. Tap a word to hear it.`)
    : answered && page === 'listen' && mode === 'tone' ? `${toneWhy(q.card, q.tone)} Tap a tone to hear it.`
    : answered ? (wordCard ? toneWhy(q.card, q.tone) : `${cap(q.tone)} tone, ${TONE_THAI[q.tone]}.`)
    : found.length ? `${cap(found.join(', '))}.` : ''; // Listen: nothing till then; its waveform says it (tl-wave)
  // Read's word worked through, in the reason's place: its class, its mark or ending, its tone, a chip each.
  // Step by step fills them as they're found (those to come a "?"); Which tone has all three once answered
  // (2026-12-14, the user's go-ahead: the steps found were one grey line under an empty card).
  const s1 = page === 'read' && wordCard && q.rule ? toneBreakdown(q.card.thai, q.card.translit)?.[0] : null;
  if (s1 && (answered || mode === 'steps')) {
    const done = answered ? 3 : found.length;
    // A step to come is named (Class, Ending, Tone), the one being asked ringed, so the three are on the card
    // from the start (the user, 2026-12-14: "what is step by step? I don't understand what it is asking";
    // then "yes put the three steps on the card"). "?" in each till then.
    const now = answered ? -1 : found.length; // the step being asked, counted in chips (a mark's chip is never asked)
    const chip = (on, cls, name, at, ...kids) => { const c = clfEl('span', `tl-chip${on ? ` ${cls}` : ` tl-chip-todo${at === now ? ' tl-chip-now' : ''}`}`); c.append(...(on ? kids : [name])); return c; };
    const parts = [chip(done > 0, `cls-${CLASS_NAMES[s1.cls]}`, 'Class', 0, clfThai('b', '', s1.clsLetter), ` ${cap(CLASS_NAMES[s1.cls])}`)];
    if (s1.mark) parts.push(chip(true, '', '', -2, clfThai('b', '', `◌${s1.mark}`)));
    else parts.push(chip(done > 1, '', 'Ending', 1, TONE_STEP_ENDS.find(([id]) => id === s1.column)[1]));
    parts.push(chip(answered, `tone-${s1.tone}`, 'Tone', s1.mark ? 1 : 2, cap(s1.tone)));
    const trail = clfEl('span', 'tl-trail');
    trail.title = toneReason(s1);
    parts.forEach((p, i) => trail.append(...(i ? [Object.assign(clfEl('span', 'tl-trail-to', '›'), { ariaHidden: 'true' })] : []), p));
    els.tlWhy.replaceChildren(trail);
    // One line: till Next is there it may run over Next's empty room and the like room on the left; then, or
    // if that's still too little, its text shrinks to fit (the user, 2026-12-14, with a picture of three
    // chips on two lines: "there is enough space for the sequence diagram to be on one line but it wraps").
    const room = els.tlWhy.clientWidth + (answered ? 0 : 2 * (els.tlNext.offsetWidth + 8));
    for (let px = parseFloat(getComputedStyle(trail).fontSize); px > 10 && trail.scrollWidth > room; px -= 0.5) trail.style.fontSize = `${px}px`;
  }
  // The word itself, while its steps are being found: its consonant in its class's colour, and what makes it
  // live or dead underlined. By whole letters with their marks, never a mark alone (a mark in a span of its
  // own can part from its letter). Once answered the word is in its tone's colour, as before.
  if (s1 && mode === 'steps' && !answered && found.length) els.tlTh.replaceChildren(toneWordMarked(q.card.thai, s1, found.length > 1 && !s1.mark));
  const locked = shown != null;
  els.tlAnswers.className = `learn-pills tl-answers tl-${step.kind}${step.kind === 'word' && (step.options.length > 4 || step.options.length === 3) ? ' tl-many' : ''}${locked ? ' locked' : ''}`;
  els.tlAnswers.replaceChildren(...step.options.map((o, i) => {
    const b = clfEl('button', 'learn-pill');
    b.type = 'button';
    if (step.kind === 'word') {
      // Listen's answers have each word's meaning; Read's only the spelling, which is the question.
      const under = locked ? (page === 'listen' ? `${o.translit} · ${o.english}` : o.translit) : page === 'listen' ? o.english : '';
      b.append(clfThai('span', 'tl-opt-th', o.thai), clfEl('span', 'tl-opt-en', under));
      b.title = locked ? `Hear ${o.thai} (${i + 1})` : `${page === 'listen' ? o.english : o.thai} (${i + 1})`;
    } else if (step.kind === 'tone') {
      const curve = toneCurve(o, { staff: false });
      curve.classList.add(`tone-${o}`);
      b.append(curve, clfEl('b', `tone-${o}`, cap(o)));
      b.title = `${cap(o)} tone (${i + 1})`;
      // Listen: once answered each says a word with its tone (toneAlts).
      const alt = page === 'listen' && locked ? (q.alts ||= toneAlts(q))[o] : null;
      if (alt) { b.append(clfThai('span', 'tl-opt-alt', alt.thai)); b.title = `Hear ${alt.thai}, ${o} tone (${i + 1})`; b.classList.add('tl-hear'); }
    } else if (step.kind === 'same') {
      b.append(clfEl('b', '', o === 'same' ? 'Same' : 'Different'));
      b.title = `${o === 'same' ? 'The same tone' : 'Different tones'} (${i + 1})`;
    } else {
      b.append(clfEl('b', step.kind === 'cls' ? `cls-${CLASS_NAMES[o]}` : '', step.kind === 'cls' ? cap(CLASS_NAMES[o]) : TONE_STEP_ENDS.find(([id]) => id === o)[1]));
      b.title = `${cap(said(o))} (${i + 1})`;
    }
    if (locked) b.classList.add(toneOptionRight(quiz, o) ? 'correct' : i === shown ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerTone(i));
    return b;
  }));
}

function answerTone(i) {
  const quiz = state.toneQuiz;
  const step = quiz?.steps[quiz.step];
  const o = step?.options[i];
  if (!quiz?.q || o == null || quiz.stepPicked != null) return;
  if (quiz.picked !== null) { // answered: an answer's word, to compare them (Listen's tones: toneAlts)
    if (step.kind === 'word') (quiz.page === 'listen' ? toneSay : speak)(cardSay(o));
    else if (step.kind === 'tone' && quiz.page === 'listen' && quiz.q.alts?.[o]) toneSay(quiz.q.alts[o].say);
    return;
  }
  const right = toneOptionRight(quiz, o);
  if (!right) quiz.slipped = true;
  if (quiz.step < quiz.steps.length - 1) { // Step by step: what it was, then the next step (longer after a miss)
    quiz.stepPicked = i;
    renderToneQuiz();
    const seq = quiz.seq;
    toneStepTimer = setTimeout(() => {
      if (state.toneQuiz !== quiz || quiz.seq !== seq || state.view !== 'tones') return;
      Object.assign(quiz, { step: quiz.step + 1, stepPicked: null });
      renderToneQuiz();
    }, right ? 700 : 1800);
    return;
  }
  const allRight = !quiz.slipped;
  Object.assign(quiz, { picked: i, wasRight: allRight, asked: quiz.asked + 1, right: quiz.right + (allRight ? 1 : 0) });
  if (!allRight && !quiz.comebacks.some((c) => c.q.card.thai === quiz.q.card.thai)) quiz.comebacks.push({ q: quiz.q, in: 3 });
  // Each tone's answers and those right, by day (Home's Tones panel): Read's tq, Listen's tl.
  const store = loadStore();
  const log = (dayLog(store)[quiz.page === 'listen' ? 'tl' : 'tq'] ||= {});
  const tone = step.kind === 'same' ? 'sd' : quiz.q.tone; // Same?'s answers apart (sd, sdok): they aren't a tone's
  log[tone] = (log[tone] || 0) + 1;
  if (allRight) log[`${tone}ok`] = (log[`${tone}ok`] || 0) + 1;
  // Read's word, by its cell of the chart too (tq.r): what Read asks more of, and Home's chart.
  if (quiz.page === 'read' && quiz.q.rule) {
    const r = (log.r ||= {});
    r[quiz.q.rule] = (r[quiz.q.rule] || 0) + 1;
    if (allRight) r[`${quiz.q.rule}ok`] = (r[`${quiz.q.rule}ok`] || 0) + 1;
  }
  // By ear, which two were mixed up (tl.x, "mid+low"): the tone picked for the one said, a word of another
  // tone, two different ones called the same. Weights what's asked (pickTonePair), and Home says it.
  const other = step.kind === 'tone' ? o : step.kind === 'word' ? toneOfTranslit(o.translit) : step.kind === 'same' && !quiz.q.same ? toneOfTranslit(quiz.q.pair[0].translit) : null;
  if (quiz.page === 'listen' && !allRight && other && other !== quiz.q.tone) {
    const k = tonePairKey(quiz.q.tone, other);
    (log.x ||= {})[k] = (log.x[k] || 0) + 1;
  }
  saveStore(store);
  renderToneQuiz();
  // Said: Listen's again, now it can be read; Read's for the first time; Which word's, the word with the tone.
  if (quiz.page === 'listen') toneSayQuestion();
  else speak(step.kind === 'word' ? cardSay(step.options.find((x) => toneOptionRight(quiz, x))) : quiz.q.say);
}

// The quizzes' keys: 1–5 an answer, P the word again, → (or Enter or Space off a button) the next.
function handleToneKey(e) {
  const quiz = state.toneQuiz;
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT' || !['read', 'listen'].includes(tonePage()) || !quiz?.q) return;
  const key = e.key.toLowerCase();
  const answered = quiz.picked !== null;
  if (/^[1-5]$/.test(key)) answerTone(+key - 1);
  else if (key === 'p' && (quiz.page === 'listen' || answered)) (quiz.page === 'listen' ? toneSayQuestion() : speak(quiz.q.say));
  else if (answered && (key === 'arrowright' || ((key === 'enter' || key === ' ') && e.target.tagName !== 'BUTTON' && e.target.getAttribute('role') !== 'button'))) {
    e.preventDefault();
    nextToneQuestion();
  }
}

// A tone's dialog: its curve, its Thai name, how it sounds (The Five Tones), what gives it in the
// chart, and the Read the Tone syllables with it.
function showTonePop(anchor, tone) {
  const card = toneCard(tone);
  if (card) popSay(cardSay(card));
  const curve = toneCurve(tone);
  curve.classList.add('tone-big');
  const items = [curve];
  if (card) items.push(playButton(cardSay(card), `Play ${card.thai}`));
  const facts = factList();
  if (card) facts.add('Example', Object.assign(document.createElement('span'), { lang: 'th', textContent: card.thai }), ` ${card.translit}`);
  const how = Object.assign(document.createElement('div'), { className: 'letter-chips' });
  for (const [column, label, syls] of TONE_CHART) {
    syls.forEach((syl, i) => {
      if (!syl || tableTone(CHART_CLASSES[i], column) !== tone) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mark-chip';
      b.title = `${cap(CLASS_NAMES[CHART_CLASSES[i]])} class, ${label}`;
      // "mid + ไม้โท", or "low, dead, long"
      const how1 = document.createElement('span');
      how1.append(`${CLASS_NAMES[CHART_CLASSES[i]]}${column.length === 1 ? ' + ' : `, ${label.toLowerCase()}`}`);
      if (column.length === 1) how1.append(Object.assign(document.createElement('span'), { lang: 'th', textContent: label }));
      b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: syl }), how1);
      b.addEventListener('click', () => speak(syl));
      how.append(b);
    });
  }
  facts.add('Made by', how);
  items.push(facts);
  if (card?.note) items.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), card.note));
  // Words with the tone, the most used first (replacing Read the Tone's eight chips, 2026-12-07).
  items.push(glyphWordsSection(`tone:${tone}`, `Words with a ${tone} tone`, glyphMatchers.tone(tone)));
  openPop(anchor, TONE_THAI[tone], card ? card.english : `${tone} tone`, items, () => showTonePop(anchor, tone));
}

// A tone mark's dialog: the mark large (tap: its name), and the tone it gives each class.
function showMarkPop(anchor, c) {
  popSay(cardSay(c));
  const mark = c.thai.replace('◌', '');
  const big = document.createElement('button');
  big.type = 'button';
  big.className = 'letter-big';
  big.lang = 'th';
  big.textContent = c.thai;
  big.title = `Say ${c.say || ''}`;
  big.addEventListener('click', () => speak(cardSay(c)));
  const hero = Object.assign(document.createElement('div'), { className: 'letter-hero' });
  hero.append(big);
  const facts = factList();
  const row = TONE_CHART.find(([column]) => column === mark);
  CHART_CLASSES.forEach((cls, i) => {
    const tone = tableTone(cls, mark);
    const syl = row?.[2][i];
    const value = document.createElement('span');
    if (!tone) value.textContent = 'not used';
    else {
      value.append(Object.assign(document.createElement('span'), { className: `tone-${tone}`, textContent: `${tone} tone` }));
      if (syl) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mark-chip';
        b.style.marginLeft = '10px';
        b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: syl }));
        b.title = `Say ${syl}`;
        b.addEventListener('click', () => speak(syl));
        value.append(b);
      }
    }
    facts.add(`${cap(CLASS_NAMES[cls])} class`, value);
  });
  const items = [hero, playButton(cardSay(c), `Play ${c.say || c.thai}`), facts];
  if (c.note) items.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), c.note));
  items.push(glyphWordsSection(`mark:${mark}`, `Words with ${c.thai}`, glyphMatchers.text(mark)));
  openPop(anchor, c.translit, c.english, items, () => showMarkPop(anchor, c));
}

// The letter's dialog, in the word dialog's frame (so closing, Escape and the backdrop are its):
// the letter, large (tap: its name), its picture, its class, sound, letters with the same sound
// and letters it looks like (each opens that letter's), its note, and a few words that start with it.
function showLetterPop(anchor, c) {
  if (state.storyReading.active) pauseReadStories();
  popSay(cardSay(c));
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  anchor?.classList.add('on');
  const f = letterFacts(c);
  els.wordModalTr.textContent = c.translit;
  els.wordModalEn.textContent = c.english;
  const hero = document.createElement('div');
  hero.className = 'letter-hero';
  const big = document.createElement('button');
  big.type = 'button';
  big.className = 'letter-big';
  big.lang = 'th';
  big.textContent = c.thai;
  big.title = `Say ${c.say || c.thai}`;
  big.addEventListener('click', () => speak(cardSay(c)));
  hero.append(big);
  if (c.pic) {
    const img = document.createElement('img');
    img.className = 'letter-pic';
    img.src = picSrc(c.pic);
    img.alt = f.word || '';
    hero.append(img);
  }
  const actions = document.createElement('div');
  actions.className = 'pop-actions';
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak' + (sayingNow(cardSay(c)) ? ' playing' : '');
  play.dataset.say = cardSay(c);
  play.title = `Play ${c.say || c.thai}`;
  play.setAttribute('aria-label', play.title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, cardSay(c)));
  actions.append(play);

  const facts = document.createElement('dl');
  facts.className = 'letter-facts';
  const fact = (label, ...value) => {
    const dd = document.createElement('dd');
    dd.append(...value);
    facts.append(Object.assign(document.createElement('dt'), { textContent: label }), dd);
  };
  const chips = (letters) => {
    const box = document.createElement('div');
    box.className = 'letter-chips';
    for (const other of letters) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `letter-chip cls-${CLASS_NAMES[consonantClass(other.thai)] || 'mid'}`;
      b.lang = 'th';
      b.textContent = other.thai;
      b.title = `${other.thai}: ${other.english}`;
      b.addEventListener('click', () => showLetterPop(null, other));
      box.append(b);
    }
    return box;
  };
  fact('Name', Object.assign(document.createElement('span'), { lang: 'th', textContent: c.say || c.thai }), ` ${c.translit}`);
  const clsName = CLASS_NAMES[f.cls];
  if (clsName) fact('Class', Object.assign(document.createElement('span'), { className: `cls-${clsName}`, textContent: `● ${clsName[0].toUpperCase()}${clsName.slice(1)}` }));
  fact('Sound', f.obsolete ? 'No longer used' : /silent/.test(f.sound) ? 'Silent: it carries a vowel'
    : `${f.sound} at the start; ${f.final ? `${f.final} at the end` : 'never at the end'}`);
  const same = alphaCards.filter((o) => o !== c && !/silent/.test(f.sound) && o.english.split(' — ')[0] === f.sound);
  if (same.length) fact('Same sound', chips(same));
  const looks = state.decks.find((d) => d.id === 'script-lookalikes')?.board?.groups?.find((g) => g.includes(c.thai)) || [];
  const alike = alphaCards.filter((o) => o !== c && looks.includes(o.thai));
  if (alike.length) fact('Looks like', chips(alike));

  const parts = [hero, actions, facts];
  if (c.note) parts.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), c.note));
  // Words with it, the most used first, and Show more (glyphWordsSection, 2026-12-07; until then five
  // that start with it, by how many topics have them). The button to the Dictionary's page of those that
  // start with it went the same day (the user: "please remove the 'All 630 starting...' button").
  parts.push(glyphWordsSection(`letter:${c.thai}`, `Words with ${c.thai}`, glyphMatchers.consonant(c.thai)));
  popEnter(() => showLetterPop(anchor, c), { home: true });
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  els.wordModalClose.focus({ preventScroll: true });
}

// Whose cards the Cards engine holds. Words', Phrases', Stories' (2026-11-22) and the Alphabet's
// each keep theirs (place, mode, direction, Recall stream, the List page's cards) while another's are
// in; one starts afresh on its first visit, in its saved mode and direction (the Alphabet's own,
// prefs.alphaOrderMode, alphaDirection; the three sections share prefs.orderMode, direction), on the
// section's choice (state.currentDeckId: setView swaps it in first).
const ENGINE_STATE = ['cards', 'listCards', 'flashScopeId', 'queue', 'pos', 'showingBack', 'orderMode', 'direction', 'relearn', 'carry', 'trail', 'ahead', 'modeSnap', 'learnAnswers', 'review', 'reviewOnlySig'];
const sectionEngines = {};
function useSection(section) {
  if (state.section === section) return;
  sectionEngines[state.section] = Object.fromEntries(ENGINE_STATE.map((k) => [k, state[k]]));
  state.section = section;
  els.stage.dataset.section = section;
  const saved = sectionEngines[section];
  if (saved) {
    Object.assign(state, saved);
  } else {
    const p = getPreferences();
    const [mode, dir] = (SECTION_PREFS[section] || ['orderMode', 'direction']).map((k) => p[k]);
    Object.assign(state, {
      orderMode: ORDER_MODES.includes(mode) && sectionHasMode(section, mode) ? mode : 'practice',
      direction: ['th-en', 'en-th', 'listen'].includes(dir) && sectionHasDirection(section, dir) ? dir : 'th-en',
      cards: [], queue: [], pos: 0, showingBack: false, flashScopeId: null, relearn: new Map(), carry: [], trail: [], ahead: [],
      modeSnap: { practice: null, test: null, type: null }, learnAnswers: new Map(), review: null, reviewOnlySig: '',
    });
  }
  els.stage.dataset.order = state.orderMode;
  els.orderButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.order === state.orderMode ? 'true' : 'false'));
  els.directionButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.direction === state.direction ? 'true' : 'false'));
  if (saved) {
    // The "none in Cards" message is the stage's, so it's redrawn for this section even in Recall,
    // which has no renderCard: it was the other's, the Topics message over the Alphabet's Recall
    // and none on Topics' empty one (the user's report, 2026-10-20).
    renderReviewOnly();
    if (state.orderMode !== 'review') renderCard();
  } else {
    reloadFlashcards();
  }
  renderToday();
}

// ---------- the phone's More list ----------

// More, the phone's last tab, lists the pages without a tab of their own (Home and Settings since
// 2026-10-22; the user's call, 2026-10-14, so new pages fit; Dictionary and Time since 2026-11-22, the
// user's call, for Phrases and Stories). Its tab is lit while one of them shows (markMore), but not on
// Home as the app opens: only once you've been somewhere else and come back (the user's call,
// 2026-10-22; `state.leftHome`). On a wider screen (2026-11-22) it's a list under its tab of what has
// no tab there, Alphabet (since 2026-11-27), Dictionary and Time: not the .more-phone rows (Home's the corner's, Vocabulary a tab,
// Settings ⚙).
const moreRows = () => [...els.moreItems].filter((b) => (PHONE_LAYOUT.matches || !b.classList.contains('more-phone')) && (!b.classList.contains('dev-only') || document.documentElement.classList.contains('dev')));
const moreViews = () => new Set(moreRows().map((b) => b.dataset.view).filter(Boolean));

function openMore() {
  state.moreOpen = true;
  // Under its tab on a wider screen, its left edge kept on screen (styles.css); a phone's sits on the bar.
  const r = els.tabMore.getBoundingClientRect();
  els.moreMenu.style.setProperty('--more-top', `${Math.round(r.bottom + 6)}px`);
  els.moreMenu.style.setProperty('--more-left', `${Math.round(Math.max(8, Math.min(r.left, innerWidth - 248)))}px`);
  els.moreMenu.hidden = false;
  document.documentElement.classList.add('more-open');
  els.tabMore.setAttribute('aria-expanded', 'true');
  markMore();
  if (!TOUCH_SCREEN) moreRows()[0].focus();
}

function closeMore(refocus = false) {
  if (!state.moreOpen) return;
  state.moreOpen = false;
  els.moreMenu.hidden = true;
  document.documentElement.classList.remove('more-open');
  els.tabMore.setAttribute('aria-expanded', 'false');
  if (refocus) els.tabMore.focus();
}

function markMore() {
  const here = state.settingsOpen ? 'settings' : pageNow();
  els.tabMore.classList.toggle('current', moreViews().has(pageNow()) && (pageNow() !== 'home' || state.leftHome));
  for (const b of els.moreItems) {
    if ((b.dataset.view || b.dataset.action) === here) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
}

function pickMore(b) {
  closeMore();
  if (b.dataset.href) { location.href = b.dataset.href; return; } // a page outside the app: Speaking's mock-up (2026-12-14)
  if (b.dataset.action === 'settings') {
    if (state.settingsOpen) return;
    els.tabMore.focus({ preventScroll: true }); // where focus returns when Settings closes
    openSettings();
    return;
  }
  if (state.settingsOpen) closeSettings();
  goTo(b.dataset.view);
}

// The Topics section (2026-10-14, the user's calls; "Study" for a day, still its internal name): the
// topic's List, Cards and Reading as one section, its pages picked by the .study-switch.
const STUDY_VIEWS = new Set(['wordlist', 'flashcards', 'reading']);
// Words, Phrases and Stories, sections of their own (2026-11-22, the user's call: "the Words section is
// getting too cumbersome"; till then the topic picker's Words | Phrases | Stories, in one section),
// Words and Phrases each with List | Cards; Stories Read only (the user's calls, the same day: Stories
// "doesn't need the Read|List|Cards buttons", then "Phrases and Words don't need the Read section
// now"; for a few hours all three had all three, Words' and Phrases' Read the stories that use a
// topic's words or a list's phrases, a story list's List and Cards its stories' words). Each keeps its
// choice (kindScopes, prefs.scopes), its page (prefs.pages) and its Cards (useSection).
const STUDY_KINDS = ['words', 'phrases', 'stories'];
const kindPage = (kind) => {
  if (kind === 'stories') return 'reading';
  const p = getPreferences();
  const page = p.pages?.[kind] ?? (kind === 'words' ? p.studyPage : null); // studyPage: the one section's, before
  return page === 'flashcards' ? page : 'wordlist';
};

// The page a tab, a home card or More's row names: Words, Phrases, Stories and the Alphabet open on
// whichever of their pages you were last on.
// Another page from the tab bar, More or Home starts at its top (2026-12-01, the user's report: Home
// opened as far down as Vocabulary had been scrolled, so on an iPhone its cards were under the status
// bar, which iOS 26 fades: "the very top of this page is faded black").
function goTo(view) {
  const p = getPreferences();
  const from = pageNow();
  if (STUDY_KINDS.includes(view)) setView(kindPage(view), { section: view });
  else if (view === 'alphabet' && p.alphaPage === 'cards') setView('flashcards', { section: 'alphabet' });
  else if (view === 'classifiers' && p.clfPage === 'flashcards') goClfPage('flashcards'); // the page last on (2026-11-29)
  else if (view === 'tones' && p.tonePage === 'cards') setView('flashcards', { section: 'tones' }); // likewise
  else setView(view);
  if (pageNow() !== from) {
    window.scrollTo(0, 0);
    nudgeTopEdge();
  }
}

// iOS 26 decides whether to fade the page's top under the status bar (no solid bar there) only when it
// scrolls: Home's or Vocabulary's state stayed on the next page till then (2026-12-01, the user: "if I
// scroll down the list pages … and back up the fading is gone. It stays gone until I browse to home
// page or Vocabulary"). So a new page is scrolled 1px and back, which makes it look again, where the
// page is long enough to scroll. html.scrolled isn't touched meanwhile (markScrolled).
let nudgingTop = false;
function nudgeTopEdge() {
  if (!TOUCH_SCREEN || !PHONE_LAYOUT.matches) return;
  requestAnimationFrame(() => {
    if (window.scrollY !== 0 || document.documentElement.scrollHeight <= window.innerHeight) return;
    nudgingTop = true;
    window.scrollTo(0, 1);
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      requestAnimationFrame(() => { nudgingTop = false; });
    });
  });
}

// Which tab's page is showing: List, Cards and Read are their section's; the Alphabet's Cards page is the Alphabet's.
const pageNow = () => (ownSection() ? state.section : STUDY_VIEWS.has(state.view) ? state.kind : state.view);

// Each section's choice as the app opens: its saved one (prefs.scopes), or before 2026-11-22 the one
// choice the sections shared (prefs.currentDeckId) if it's of that kind, or the first topic of its
// kind (Stories': your first story list, or Words' topic). A topic that was split or regrouped lists
// its old ids in `formerIds` (decks.json), so a saved one still resolves. Stories can show a word
// topic (its stories), not a phrase one.
function startScopes(prefs) {
  const ofKind = (id, kind) => {
    if (!id || isPassage(id)) return null;
    const scope = resolveScope(id) || resolveScope(state.decks.find((d) => d.formerIds?.includes(id))?.id);
    if (!scope || scope.kind === 'all') return null;
    const k = scope.kind === 'stories' ? 'stories' : scopeKind(scope);
    return k === kind || (kind === 'stories' && k === 'words') ? scope.id : null;
  };
  const saved = prefs.scopes || {};
  const old = prefs.currentDeckId;
  const first = (phrases) => state.decks.find((d) => !d.passage && !!d.phrases === phrases)?.id || null;
  const words = ofKind(saved.words, 'words') || ofKind(old, 'words') || first(false);
  const storyList = getStoryLists()[0];
  return {
    words,
    phrases: ofKind(saved.phrases, 'phrases') || ofKind(old, 'phrases') || first(true),
    stories: ofKind(saved.stories, 'stories') || (old?.startsWith('stories:') && ofKind(old, 'stories'))
      || (storyList ? storiesScopeId(storyList.id) : words),
  };
}

// Another section's choice in: the one showing keeps its own (and its Add words) for its return.
function switchKind(kind) {
  if (kind === state.kind) return;
  if (state.reading.active) stopReadAloud();
  if (storyRunOn()) stopReadStories();
  state.kindAdding[state.kind] = state.addingTo;
  state.kind = kind;
  state.currentDeckId = state.kindScopes[kind] || null;
  state.addingTo = state.kindAdding[kind] || null;
}

// ---------- view switching ----------

// `section`: a kind, Words, Phrases or Stories, for its List, Cards or Read (the one showing, or last
// shown, if not given); or on Cards, the Alphabet's (its Cards page). Anywhere else the engine holds
// the last kind's (useSection).
function setView(view, { section = state.kind } = {}) {
  if (setupPending() && view !== 'home') view = 'home'; // the setup first: nowhere else till it's done (2026-12-03)
  const leaving = state.view;
  const leavingSection = state.section;
  const leavingKind = state.kind;
  const leavingPage = pageNow();
  // Quiet from the start, as switchKind and useSection below can draw a card that says itself; kept only
  // if the tab changes (below).
  const quietBefore = [arriveQuietUntil, arriveQuietAt];
  arriveQuietAt = performance.now();
  arriveQuietUntil = arriveQuietAt + 4000;
  if (view !== 'flashcards' && ownSection(section)) section = state.kind;
  if (!ownSection(section)) switchKind(section); // before useSection, whose first visit loads the kind's choice
  // Stories is one view, 'reading', its Read | Listen | Build within it (storyPage, 2026-12-01); Words and
  // Phrases have no Read.
  if (section === 'stories' && STUDY_VIEWS.has(view)) view = 'reading';
  else if (!ownSection(section) && view === 'reading') view = 'wordlist';
  const kindChanged = state.kind !== leavingKind;
  const wasCards = leaving === 'flashcards';
  // Leaving a Cards page (Flashcards, or the Alphabet's): Recall's audio stops, and a Recognition
  // card's pending move waits for the return (below).
  if (wasCards && (view !== 'flashcards' || section !== leavingSection)) {
    if (state.review) stopAudio();
    state.answerSeq += 1;
    if (document.activeElement === els.typeBox) els.typeBox.blur(); // and a phone's keyboard goes
  }
  useSection(section);
  toggleAlphaSets(false);
  const entering = view === 'flashcards' && (!wasCards || section !== leavingSection);
  state.view = view;
  if (view !== 'home') tryShown = TRY_ROWS; // Try next's Show more folds on leaving Home
  if (view !== 'home') state.leftHome = true; // Home lights More from now on (markMore)
  els.stage.dataset.view = view;
  els.stage.dataset.kind = state.kind;
  const page = pageNow();
  if (page === leavingPage) [arriveQuietUntil, arriveQuietAt] = quietBefore; // the same tab: as it was
  els.tabs.forEach((t) => {
    t.setAttribute('aria-selected', t.dataset.view === page ? 'true' : 'false');
  });
  markMore();
  els.alphaSection.hidden = view !== 'alphabet';
  if (view === 'alphabet') renderAlphabet();
  els.studyPageButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.studyPage === view ? 'true' : 'false'));
  const alphaPage = view === 'alphabet' ? (getPreferences().alphaPage === 'write' ? 'write' : 'letters') : 'cards';
  els.alphaPageButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.alphaPage === alphaPage ? 'true' : 'false'));
  els.wordlistSection.hidden = view !== 'wordlist';
  if (view === 'wordlist' && (leaving !== 'wordlist' || kindChanged)) { // a list's words may have changed meanwhile
    freshListCards();
    state.takenOut.clear();
    state.addedHere.clear();
    renderWordlist();
  }
  if (view === 'wordlist') sizeLetterTiles(); // a board drawn while Topics was hidden had nothing to measure
  els.readingSection.hidden = view !== 'reading';
  els.dictSection.hidden = view !== 'dictionary';
  if (view === 'dictionary') renderDictionary();
  els.timeSection.hidden = view !== 'time';
  if (view === 'time') renderTimeSection();
  els.typingSection.hidden = view !== 'typing';
  if (view === 'typing') renderTyping();
  else if (document.activeElement === els.tyBox) els.tyBox.blur(); // a phone's keyboard goes with the page
  els.tonesSection.hidden = view !== 'tones';
  paintToneSwitch();
  if (view === 'tones') renderTones();
  els.clfSection.hidden = view !== 'classifiers';
  if (clfData) paintClfSwitch();
  if (view === 'classifiers') renderClf();
  else stopReadAllClf();
  els.vocabSection.hidden = view !== 'vocab';
  if (view !== 'vocab' && state.vocabRun?.dialog) { // Check new words' dialog doesn't outlast its page
    state.vocabRun = null;
    closeVocabCheck();
  }
  if (view === 'vocab') renderVocab();
  if (view === 'home') renderSetup(); // the first-time setup, or Progress
  if (view === 'reading') renderReading();
  else hideWordPop();
  if (view !== 'wordlist' && state.reading.active) stopReadAloud();
  if (view !== 'reading' && storyRunOn()) stopReadStories();
  renderDeckButton(); // Flashcards' button can say Everything
  if (view === 'flashcards') fitCardText(); // laid out only now if the card was hidden
  // Words added to or taken out of Review elsewhere (Wordlists, Review) apply on coming back.
  if (entering && state.flashScopeId && reviewOnlySignature() !== state.reviewOnlySig) {
    rebuildCurrentQueue();
    renderReviewOnly();
  }
  // Flashcards reopens in the mode you left, where you left it (the user's request, 2026-10-08;
  // that morning it always opened on Browse and leaving ended the streams). Direction is kept too
  // (prefs, like the mode).
  if (entering) {
    if (state.orderMode === 'review') enterReview(); // Recall's stream: its card, or a new stream
    if (answeringMode()) {
      const c = currentCard();
      if (c && state.learnAnswers.has(c.key)) advance(); // answered (and saved) just before leaving
    }
    if (state.orderMode === 'type' && !TOUCH_SCREEN) els.typeBox.focus({ preventScroll: true }); // a phone's keyboard waits for a tap
  }
  setPreferences({ view, section, kind: state.kind, ...(STUDY_VIEWS.has(view) && !ownSection(section) ? { pages: { ...getPreferences().pages, [state.kind]: view } } : {}) });
}

// ---------- settings UI ----------

// Text size steps -> multiplier for the --fs CSS variable, which scales content text
// (cards, wordlist, deck picker, settings) but not the app chrome.
const TEXT_SCALES = { '-2': 0.8, '-1': 0.9, 0: 1, 1: 1.15, 2: 1.3 };

function applyTextSize() {
  document.documentElement.style.setProperty('--fs', TEXT_SCALES[getSettings().textSize] ?? 1);
  if (els.thai) fitCardText();
  if (els.wordlistLetterGrid) sizeLetterTiles();
}

// The colour theme: data-theme on <html> picks a palette in styles.css (dark is the default, with
// no attribute). The status-bar colour (meta theme-color) follows the page. index.html applies the
// saved theme before first paint. Anything else saved (Dim, Sepia and "Match device" were removed)
// shows as Dark.
const THEMES = ['dark', 'charcoal', 'light', 'night', 'black', 'eink'];
function applyTheme() {
  let theme = getSettings().theme;
  if (!THEMES.includes(theme)) theme = 'dark';
  if (theme === 'dark') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  els.themeColorMeta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
}

// Mute (Settings → Audio, 2026-10-17, the user's request: somewhere quiet, or music playing on the
// phone): no sound at all. playSample and ttsAndWait, which every sound goes through, keep quiet;
// data-muted on <html> crosses out every speaker (styles.css). index.html applies it before first paint.
const isMuted = () => getSettings().muted === true;
function applyMute() {
  document.documentElement.toggleAttribute('data-muted', isMuted());
}

// Read, Read all and the spell buttons would only light their lines in silence: muted, they say
// so instead. True if muted.
function mutedNotice() {
  if (!isMuted()) return false;
  toast('Muted: Settings → Mute'); // at the top of Settings since 2026-12-03
  return true;
}

// The Thai font: data-thai-font on <html> switches --thai-font in styles.css (looped is the default,
// with no attribute). index.html applies the saved one before first paint.
// Dev features (Settings → App, 2026-10-21 to 2026-12-03; Settings → Update since 2026-12-15, the user's
// call, for Speaking's mock-up): html.dev shows what's marked .dev-only (styles.css).
function applyDevFeatures() {
  document.documentElement.classList.toggle('dev', getSettings().devFeatures === true);
}

function applyThaiFont() {
  if (getSettings().thaiFont === 'loopless') document.documentElement.dataset.thaiFont = 'loopless';
  else delete document.documentElement.dataset.thaiFont;
}

// The layout (Settings → Display → Layout): index.html's setLayout rewrites the stylesheets' width
// tests, applied there before first paint too; PHONE_LAYOUT follows, and a 'change' lets what differs
// between the two (More's rows, Stories' buttons, the cards' height) redo itself.
function applyLayout() {
  const mode = ['mobile', 'desktop'].includes(getSettings().layout) ? getSettings().layout : 'auto';
  const was = PHONE_LAYOUT.matches;
  layoutPref = mode;
  window.setLayout?.(mode);
  if (PHONE_LAYOUT.matches !== was) {
    PHONE_LAYOUT.dispatchEvent(new Event('change'));
    window.dispatchEvent(new Event('resize'));
  }
}

function renderSettings() {
  renderSyncRow();
  renderTopicBoxes();
  renderBackupRow();
  els.aboutVersion.textContent = `Version ${APP_VERSION}`; // About's head
  const s = getSettings();
  els.setWaitAgain.value = s.waitAgainMin;
  els.setWaitHard.value = s.waitHardDays;
  els.setWaitEasy.value = s.waitEasyDays;
  els.setRetention.value = String(s.retention);

  els.setMuted.checked = s.muted === true;
  els.setAudioSource.value = s.audioSource;
  els.setWriteCheck.value = WRITE_CHECK[s.writeCheck] ? s.writeCheck : 'normal';
  els.writeCheckHelp.textContent = WRITE_CHECK[els.setWriteCheck.value].help;
  els.audioSourceHelp.textContent = audioSourceHelpText(s.audioSource);
  els.aboutRecordings.textContent = recordingsText();
  els.setThaiSpeed.value = String(s.thaiSpeed);
  els.setSpelling.value = s.spellingStyle;
  els.setTheme.value = THEMES.includes(s.theme) ? s.theme : 'dark';
  els.setThaiFont.value = s.thaiFont === 'loopless' ? 'loopless' : 'looped';
  els.setLayout.value = ['mobile', 'desktop'].includes(s.layout) ? s.layout : 'auto';
  els.setTextSize.value = String(s.textSize);
  els.setWordlistFirst.value = s.wordlistFirst;
  els.setListOrder.value = s.listOrder === 'oldest' ? 'oldest' : 'newest';
  els.setVocabPhraseOrder.value = s.vocabPhraseOrder === 'shortest' ? 'shortest' : 'topic';
  els.setTopicWordGaps.checked = !!s.topicWordGaps;
  els.setDevFeatures.checked = s.devFeatures === true;
  applyDevFeatures(); // as a restored backup's settings have it
  els.setReadStoryTitles.checked = s.readStoryTitles !== false;
  els.setReadStoriesLoop.checked = s.readStoriesLoop !== false;
  renderInstall();
  renderOffline();
  els.setReadRepeats.value = s.readRepeats;
  els.setReadPause.value = s.readPauseSec;
  els.setReadEnglish.checked = s.readSpeakEnglish;
  els.setLearnPause.value = s.learnPauseMs / 1000; // shown in seconds, saved in ms
  els.setWrongPause.value = s.wrongPauseMs / 1000;
  els.setTestOrder.value = s.testOrder;

}

function bindSettings() {
  // The Again / Hard / Easy waits: whole numbers in range, or the box goes back to the saved value.
  for (const [input, key, lo, hi] of [[els.setWaitAgain, 'waitAgainMin', 1, 1440], [els.setWaitHard, 'waitHardDays', 1, 60], [els.setWaitEasy, 'waitEasyDays', 1, 60]]) {
    input.addEventListener('change', () => {
      const n = parseInt(input.value, 10);
      if (n >= lo && n <= hi) setSettings({ [key]: n });
      input.value = getSettings()[key];
    });
  }
  els.setRetention.addEventListener('change', () => {
    const r = parseFloat(els.setRetention.value);
    if (r >= 0.7 && r <= 0.97) setSettings({ retention: r });
  });

  els.setWriteCheck.addEventListener('change', () => {
    setSettings({ writeCheck: els.setWriteCheck.value });
    els.writeCheckHelp.textContent = WRITE_CHECK[els.setWriteCheck.value].help;
  });
  // Muting stops what's playing, and a Read or Read all, which would only light their lines in silence.
  els.setMuted.addEventListener('change', () => {
    setSettings({ muted: els.setMuted.checked });
    applyMute();
    if (!els.setMuted.checked) return;
    if (state.reading.active) stopReadAloud();
    if (storyRunOn()) stopReadStories();
    stopAudio();
  });
  els.setAudioSource.addEventListener('change', () => {
    setSettings({ audioSource: els.setAudioSource.value });
    const deck = currentScope();
    if (deck) preloadDeckAudio(deck); // starts (samples) or cancels (browser) preloading
    renderSettings();
  });
  els.installBtn.addEventListener('click', async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    installPrompt = null;
    renderInstall();
  });
  // Opening Settings → Audio reads the saved clips for the count (renderOffline).
  els.offlineHelp.closest('details').addEventListener('toggle', (e) => {
    if (e.target.open) renderOffline();
  });
  els.backupExport.addEventListener('click', exportBackup);
  els.backupLoad.addEventListener('click', () => els.backupFile.click());
  els.backupUndo.addEventListener('click', undoLastLoad);
  els.syncJoin.addEventListener('click', () => openSync('join'));
  els.syncShow.addEventListener('click', showSyncCode);
  els.syncNow.addEventListener('click', () => syncNow({ manual: true }));
  els.syncModal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSync));
  els.syncScan.addEventListener('click', startScan);
  // The words field (checkTypedKey): looked at again as the caret moves, and as it's left (a word
  // left half-typed is underlined then). Enter takes the first word offered, or links; never a new line.
  els.syncInput.addEventListener('input', checkTypedKey);
  for (const ev of ['keyup', 'pointerup', 'focus', 'blur']) els.syncInput.addEventListener(ev, checkTypedKey);
  els.syncInput.addEventListener('scroll', () => { els.syncMirror.scrollTop = els.syncInput.scrollTop; });
  els.syncInput.addEventListener('beforeinput', (e) => { if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') e.preventDefault(); });
  els.syncInput.addEventListener('keydown', (e) => {
    const first = els.syncSuggest.hidden ? null : els.syncSuggest.firstElementChild;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (first) takeSuggestion(first.textContent);
      else if (!els.syncUse.disabled) useTypedKey();
    } else if (e.key === 'Tab' && !e.shiftKey && first) {
      e.preventDefault();
      takeSuggestion(first.textContent);
    }
  });
  // A word offered: tapped without taking the keyboard away (no focus moves on press).
  els.syncSuggest.addEventListener('pointerdown', (e) => e.preventDefault());
  els.syncSuggest.addEventListener('mousedown', (e) => e.preventDefault());
  els.syncSuggest.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) takeSuggestion(b.textContent);
  });
  els.syncUse.addEventListener('click', useTypedKey);
  // The camera off when the app goes to the background (a phone keeps it on otherwise): Scan again.
  document.addEventListener('visibilitychange', () => { if (document.hidden && syncOpen?.stream) stopScan('The camera stopped: try again.'); });
  // Sync on leaving (what was just studied goes up) and on coming back after a minute or more.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (!syncLinked()) return;
    if (document.hidden) {
      hiddenAt = Date.now();
      syncNow();
    } else if (Date.now() - hiddenAt > MINUTE) syncNow();
  });
  els.backupFile.addEventListener('change', () => {
    const file = els.backupFile.files?.[0];
    els.backupFile.value = ''; // so picking the same file again still fires
    if (file) loadBackup(file);
  });
  els.offlineDownload.addEventListener('click', () => {
    if (offline.running) {
      setSettings({ offlineAudio: false }); // an explicit Stop also stops auto-download on load
      stopDownloadAll();
      return;
    }
    setSettings({ offlineAudio: true });
    navigator.storage?.persist?.(); // ask the browser not to evict the clips under storage pressure
    downloadAllAudio();
  });
  els.offlineDelete.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Delete downloaded audio?',
      message: 'Clips will download again as you play them.',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    setSettings({ offlineAudio: false });
    setPreferences({ audioComplete: null });
    await offline.reading; // so a read under way can't bring the old names back
    await ClipStore.clear();
    offline.have = new Set();
    offline.used = null;
    rememberSavedCount();
    renderOffline();
    toast('Downloaded audio deleted');
  });
  els.setReadStoryTitles.addEventListener('change', () => setSettings({ readStoryTitles: els.setReadStoryTitles.checked }));
  els.setReadStoriesLoop.addEventListener('change', () => setSettings({ readStoriesLoop: els.setReadStoriesLoop.checked }));
  els.setDevFeatures.addEventListener('change', () => {
    setSettings({ devFeatures: els.setDevFeatures.checked });
    applyDevFeatures();
  });
  els.setTopicWordGaps.addEventListener('change', () => {
    setSettings({ topicWordGaps: els.setTopicWordGaps.checked });
    els.wordtable.classList.toggle('show-spaces', els.setTopicWordGaps.checked);
  });
  els.setWordlistFirst.addEventListener('change', () => {
    setSettings({ wordlistFirst: els.setWordlistFirst.value === 'english' ? 'english' : 'thai' });
    renderWordlist();
  });
  els.setVocabPhraseOrder.addEventListener('change', () => {
    setSettings({ vocabPhraseOrder: els.setVocabPhraseOrder.value === 'shortest' ? 'shortest' : 'topic' });
    if (state.vocabPhrases) renderVocabPhrases();
  });
  els.setListOrder.addEventListener('change', () => {
    setSettings({ listOrder: els.setListOrder.value === 'oldest' ? 'oldest' : 'newest' });
    listOrderChanged();
  });
  els.setTextSize.addEventListener('change', () => {
    setSettings({ textSize: parseInt(els.setTextSize.value, 10) || 0 });
    applyTextSize();
  });
  els.setThaiFont.addEventListener('change', () => {
    setSettings({ thaiFont: els.setThaiFont.value });
    applyThaiFont();
  });
  els.setLayout.addEventListener('change', () => {
    setSettings({ layout: els.setLayout.value });
    applyLayout();
  });
  els.setTheme.addEventListener('change', () => {
    setSettings({ theme: els.setTheme.value });
    applyTheme();
  });
  els.setSpelling.addEventListener('change', () => {
    setSettings({ spellingStyle: ['school', 'letters'].includes(els.setSpelling.value) ? els.setSpelling.value : 'vowels' });
    renderSpelling();
  });
  els.setThaiSpeed.addEventListener('change', () => {
    const n = parseFloat(els.setThaiSpeed.value);
    if (n >= 0.5 && n <= 1) setSettings({ thaiSpeed: n });
    // Preview the new speed on the current card.
    const c = currentCard();
    if (c) speak(cardSay(c));
  });
  els.setReadRepeats.addEventListener('change', () => {
    const n = parseInt(els.setReadRepeats.value, 10);
    if (n >= 1 && n <= 10) setSettings({ readRepeats: n });
  });
  els.setReadPause.addEventListener('change', () => {
    const n = parseFloat(els.setReadPause.value);
    if (n >= 0 && n <= 20) setSettings({ readPauseSec: n });
  });
  els.setReadEnglish.addEventListener('change', () => {
    setSettings({ readSpeakEnglish: els.setReadEnglish.checked });
  });
  els.setLearnPause.addEventListener('change', () => {
    const sec = parseFloat(els.setLearnPause.value);
    if (sec >= 0 && sec <= 5) setSettings({ learnPauseMs: Math.round(sec * 1000) });
  });
  els.setWrongPause.addEventListener('change', () => {
    const sec = parseFloat(els.setWrongPause.value);
    if (sec >= 0 && sec <= 10) setSettings({ wrongPauseMs: Math.round(sec * 1000) });
  });
  els.setTestOrder.addEventListener('change', () => {
    setSettings({ testOrder: els.setTestOrder.value });
    if (answeringMode()) rebuildCurrentQueue();
  });

  els.settingsSearch.addEventListener('input', (e) => filterSettings(e.target.value));

  // A section's row opens it as a page of its own (openSettingsCat); while searching, the sections
  // with a match are open in the list, their names headings, not rows.
  for (const cat of els.settingsSection.querySelectorAll('.settings-cat')) {
    cat.querySelector('summary').addEventListener('click', (e) => {
      e.preventDefault();
      if (!els.settingsSearch.value.trim() && !els.settingsModal.classList.contains('in-cat')) openSettingsCat(cat);
    });
  }
  els.settingsBack.addEventListener('click', () => closeSettingsCat());
}

// Settings like an iPhone's (2026-12-03, the user: "When you open a settings section like 'List' or
// 'Audio', rather than scrolling to it, it should popup in a fullscreen dialog with a back button at top
// left... search should be hidden to make space, but the bottom global menu should stay"). The top is
// the search and a row a section; a section opens over it, filling Settings (on a phone, down to the tab
// bar), with ‹ and its name at the top. ‹ or Escape goes back to the list, where it was scrolled to;
// another tab, or ✕ and the backdrop on a wider screen, close Settings. It opens on the list again.
// Until then a section opened in place, in an accordion, scrolled to the top (2026-12-03).
let settingsListTop = 0;
function openSettingsCat(cat) {
  settingsListTop = els.settingsSection.scrollTop;
  for (const c of els.settingsSection.querySelectorAll('.settings-cat')) c.open = c === cat; // Audio's toggle counts the saved clips
  els.settingsModal.classList.add('in-cat');
  els.settingsBack.hidden = false;
  els.settingsTitle.textContent = cat.querySelector('summary').textContent.trim();
  els.settingsSection.scrollTop = 0;
  markSettingsScrolled();
  els.settingsBack.focus({ preventScroll: true });
}

function closeSettingsCat({ focus = true } = {}) {
  if (!els.settingsModal.classList.contains('in-cat')) return;
  const cat = els.settingsSection.querySelector('.settings-cat[open]');
  if (cat) cat.open = false;
  els.settingsModal.classList.remove('in-cat');
  els.settingsBack.hidden = true;
  els.settingsTitle.textContent = 'Settings';
  els.settingsSection.scrollTop = settingsListTop;
  markSettingsScrolled();
  if (focus && cat) cat.querySelector('summary').focus({ preventScroll: true });
}

function filterSettings(q) {
  const query = q.trim().toLowerCase();
  els.settingsModal.classList.toggle('searching', !!query); // the sections' names as headings, not rows
  const groups = els.settingsSection.querySelectorAll('.setting-group[data-search]');
  const cats = els.settingsSection.querySelectorAll('.settings-cat');
  let anyVisible = false;

  // About is never a search result (2026-12-03, the user's call): its credits and notes name voices,
  // recordings, fonts and sync, so it came up under searches meant for the settings themselves.
  for (const g of groups) {
    const haystack = (g.dataset.search + ' ' + g.textContent).toLowerCase();
    const match = !query || (!g.closest('.settings-cat[data-cat="about"]') && haystack.includes(query));
    g.classList.toggle('search-hidden', !match);
    if (match) anyVisible = true;
  }

  // A list with none left goes, and its heading.
  for (const list of els.settingsSection.querySelectorAll('.setting-list')) {
    const empty = !list.querySelector('.setting-group:not(.search-hidden)');
    list.classList.toggle('search-hidden', empty);
    const head = list.previousElementSibling;
    if (head?.classList.contains('setting-list-head')) head.classList.toggle('search-hidden', empty);
  }
  // A part's heading (Lists & Flashcards': Lists, Flashcards; 2026-12-03) and the note under it go when
  // none of the lists after it, up to the next part, is left.
  for (const head of els.settingsSection.querySelectorAll('.setting-part-head')) {
    let any = false;
    for (let el = head.nextElementSibling; el && !el.classList.contains('setting-part-head'); el = el.nextElementSibling) {
      if (el.matches('.setting-list:not(.search-hidden)')) any = true;
    }
    head.classList.toggle('search-hidden', !any);
    const note = head.nextElementSibling;
    if (note?.classList.contains('setting-cat-note')) note.classList.toggle('search-hidden', !any);
  }

  // Hide categories whose groups are all filtered out; open any with matches while searching,
  // and close those again when the search is cleared.
  for (const cat of cats) {
    const visibleGroups = cat.querySelectorAll('.setting-group:not(.search-hidden)');
    const hide = visibleGroups.length === 0;
    cat.classList.toggle('search-hidden', hide);
    if (query && !hide && !cat.open) {
      cat.open = true;
      cat.dataset.searchOpened = '1';
    } else if (!query && cat.dataset.searchOpened) {
      cat.open = false;
      delete cat.dataset.searchOpened;
    }
  }

  els.settingsEmpty.hidden = anyVisible;
}

function rebuildCurrentQueue() {
  if (!state.flashScopeId) return;
  if (reviewOnlySignature() !== state.reviewOnlySig) loadCards(); // the list shown changed meanwhile
  // A rebuilt queue is a new round, and a fresh Recognition stream (answers are saved as given).
  resetRecognition();
  state.learnAnswers = new Map();
  state.queue = buildFlashcardQueue();
  state.pos = 0;
  renderCard();
}

function setOrderMode(mode) {
  if (!ORDER_MODES.includes(mode) || mode === state.orderMode || !sectionHasMode(state.section, mode)) return;
  const leaving = state.orderMode;
  if (leaving !== 'review') state.modeSnap[leaving] = snapMode();
  state.orderMode = mode;
  els.stage.dataset.order = mode;
  els.orderButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.order === mode ? 'true' : 'false');
  });
  state.answerSeq += 1; // cancels a pending move to the next card
  setPreferences({ [SECTION_PREFS[state.section]?.[0] || 'orderMode']: mode });
  if (leaving === 'review') stopAudio(); // Recall's stream itself stays in state.review
  if (mode === 'review') {
    enterReview();
  } else {
    if (leaving === 'review') loadCards(); // Recall's grades, for the cards' progress
    restoreMode(mode);
  }
  fitCardText(); // the card's height: each mode has its own buttons under it
  if (mode === 'type') els.typeBox.focus({ preventScroll: true }); // in the tap, so a phone's keyboard opens
}

// Each mode keeps its own place (the user's call, 2026-10-08, after trying one shared word): Browse
// its position, Recognition its stream (words waiting to come back included), Recall its stream
// (state.review). Changing direction or topic, or leaving Flashcards, starts them all afresh
// (discardModes).
function snapMode() {
  const c = currentCard();
  return {
    queue: state.queue, pos: state.pos, relearn: state.relearn, carry: state.carry, sig: state.reviewOnlySig,
    answered: !!(c && state.learnAnswers.has(c.key)), // Recognition or Type left mid-pause
  };
}

function restoreMode(mode) {
  const snap = state.modeSnap[mode];
  state.modeSnap[mode] = null;
  // Never been here, or words have gone into or out of Flashcards since: start afresh.
  if (!snap || snap.sig !== reviewOnlySignature()) {
    rebuildCurrentQueue();
    return;
  }
  state.learnAnswers = new Map();
  Object.assign(state, { queue: snap.queue, pos: snap.pos, relearn: snap.relearn, carry: snap.carry, reviewOnlySig: snap.sig, trail: [], ahead: [] });
  // An answered Recognition card was saved when answered: carry on to the next one.
  if ((mode === 'test' || mode === 'type') && snap.answered) advance();
  else renderCard();
}

function discardModes() {
  state.modeSnap = { practice: null, test: null, type: null };
  if (state.review) {
    state.review = null;
    renderToday();
  }
}

function setDirection(direction) {
  if (!['en-th', 'th-en', 'listen'].includes(direction) || !sectionHasDirection(state.section, direction)) return;
  state.direction = direction;
  els.directionButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.direction === direction ? 'true' : 'false');
  });
  setPreferences({ [SECTION_PREFS[state.section]?.[1] || 'direction']: direction });
  // Each direction has its own progress, so re-read it; every mode starts afresh.
  loadCards();
  if (state.review) stopAudio();
  discardModes();
  rebuildCurrentQueue();
  enterReview();
  if (state.orderMode === 'type') els.typeBox.focus({ preventScroll: true }); // in the tap, so a phone's keyboard opens
}

// ---------- wordlist ----------

// A topic's tiles to tap and hear, under its text (2026-10-12, the user's requests): its `board` in
// decks.json, with a `hint` line over them and either
// - `tiles`: square tiles in a grid, as on the Words page (Alphabet in Order), or
// - `groups`: tiles in groups, a group kept on one line: short/long vowel pairs, sound and tone
//   pairs, tone chants, letters that sound or look alike. `letters`: the tiles are single letters,
//   square and large.
// A tile plays its Thai's sound (gen_audio records any that isn't a card's): a letter says its name,
// as its card does (ก: กอ ไก่). It's lit while it plays (markSpeakers), so Read all lights them too.
function renderLetterBoard(deck) {
  const topic = deck.kind === 'topic' && deck.decks[0].board ? deck.decks[0] : null;
  els.wordlistLetters.hidden = !topic;
  if (topic && els.wordlistLetterGrid.dataset.topic === topic.id) sizeLetterTiles();
  if (!topic || els.wordlistLetterGrid.dataset.topic === topic.id) return;
  const { hint, tiles, groups, letters } = topic.board;
  els.wordlistLetterGrid.dataset.topic = topic.id;
  els.wordlistLettersHint.textContent = hint || '';
  els.wordlistLetterGrid.className = groups ? 'letter-groups' + (letters ? ' letters' : '') : 'dict-grid';
  const tile = (thai) => {
    const card = topic.cards.find((c) => c.thai === thai);
    const say = card ? cardSay(card) : thai;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dict-letter letter-tile' + (sayingNow(say) ? ' playing' : '');
    b.lang = 'th';
    b.textContent = thai;
    b.dataset.say = say;
    if (card) b.title = `${card.translit}: ${card.english}`;
    b.setAttribute('aria-label', card ? `${thai}, ${card.translit}` : thai);
    b.addEventListener('click', () => speakerPress(b, say));
    return b;
  };
  els.wordlistLetterGrid.replaceChildren(...(groups
    ? groups.map((group) => {
      const g = document.createElement('div');
      g.className = 'letter-group';
      g.append(...group.map(tile));
      return g;
    })
    : tiles.map(tile)));
  sizeLetterTiles();
}

// Grouped tiles all take the widest one's width (เออะ is wider than อะ), so the columns line up
// when the rows are centred (2026-10-13, the user's call). Measured with the tiles at their own
// width, again when the fonts arrive, the window resizes or the text size changes.
function sizeLetterTiles() {
  sizeTiles(els.wordlistLetterGrid);
  if (els.alphaVowels) sizeVowelTiles();
}

function sizeTiles(grid) {
  if (!grid.classList.contains('letter-groups') || grid.classList.contains('letters') || !grid.offsetParent) return;
  grid.style.removeProperty('--tile-w');
  grid.classList.remove('tight');
  const widest = Math.ceil(Math.max(...[...grid.querySelectorAll('.letter-tile')].map((t) => t.getBoundingClientRect().width)));
  if (!(widest > 0)) return;
  // No wider than lets the biggest group fit the width (Final Sound Families' five, with เกอว, on a
  // phone); then the tiles' side padding shrinks (.tight) so the widest word still fits.
  const most = Math.max(...[...grid.children].map((g) => g.childElementCount));
  const gap = parseFloat(getComputedStyle(grid.firstElementChild).columnGap) || 0;
  const room = Math.floor((grid.clientWidth - (most - 1) * gap) / most);
  grid.style.setProperty('--tile-w', `${Math.min(widest, room)}px`);
  grid.classList.toggle('tight', room < widest);
}

// The word tables' columns (the Topics page, the Dictionary): the chosen first (Settings → List →
// Show first), then the other two in fixed order.
const COL_META = {
  thai:     { label: 'Thai',           cls: 'col-thai' },
  translit: { label: 'Transliteration', cls: 'col-translit' },
  english:  { label: 'English',        cls: 'col-english' },
};
function wordlistColumns() {
  const first = getSettings().wordlistFirst === 'english' ? 'english' : 'thai';
  return [first, ...['thai', 'translit', 'english'].filter((k) => k !== first)];
}

function renderWordlist() {
  if (!state.currentDeckId) return;
  const deck = currentScope();
  if (!deck) return;
  // A phrase's words get gaps if Settings → Topics → "Word gaps in phrases" is on (off by default,
  // since Thai is written without them; the user's call, 2026-10-10). The reader has its own button.
  els.wordtable.classList.toggle('show-spaces', !!getSettings().topicWordGaps);
  // Several topics, in list order: a heading row before each topic's words (a story list's: before each
  // story's, groupOf).
  const topicHeadings = deck.decks.length > 1;
  const headingOf = deck.groupOf || deck.deckOf;
  let lastTopic = null;

  // The name in bold, the description under it in normal weight (until 2026-10-08 both were one
  // bold line, "Name — description", five bold lines for some topics on a phone).
  const title = Object.assign(document.createElement('span'), { className: 'wordlist-title', textContent: deck.name });
  // A list's "N words" isn't shown here (the user's call, 2026-10-20); the picker's row has it.
  const desc = deck.description && deck.kind !== 'list' ? [textWithArrows(Object.assign(document.createElement('span'), { className: 'wordlist-desc' }), deck.description)] : [];
  els.wordlistDeckName.replaceChildren(title, ...desc);
  // A topic's optional `about` (decks.json), e.g. the consonant classes' memory scenes: text under
  // the heading. A blank line (\n\n) starts a new paragraph, so what Thai schools teach stands
  // apart from our own tricks (the user's request, 2026-10-08).
  const about = deck.kind === 'topic' ? deck.decks[0].about || '' : '';
  els.wordlistAbout.hidden = !about;
  // Keep each bracketed pair, e.g. "(ฮ นกฮูก)", on one line: a line can otherwise break at the space,
  // or inside a Thai word (นก|ฮูก).
  els.wordlistAbout.replaceChildren(...about.split(/\n\n+/).map((para) => {
    const el = document.createElement('p');
    for (const part of para.split(/(\([^()]*\))/)) {
      if (!part.startsWith('(')) appendNoteText(el, part);
      else {
        const span = document.createElement('span');
        span.className = 'nowrap';
        appendNoteText(span, part);
        el.append(span);
      }
    }
    return el;
  }));
  renderLetterBoard(deck);
  const kind = scopeKind(deck); // a choice of phrases adds to your phrase list (2026-11-22)
  const words = targetWords(kind);
  const target = targetList(kind);
  const isList = deck.kind === 'list';
  const own = isList && deck.id === listScopeId(target?.id); // the list 🔁 adds to
  // Adding words to a list from another topic or list (Add words): a bar over the page says where
  // they go, with Done to go back to it.
  const adding = state.addingTo && deck.id !== listScopeId(state.addingTo) ? listById(state.addingTo) : null;
  els.addingBar.hidden = !adding;
  if (adding) {
    els.addingName.textContent = adding.name;
    document.getElementById('adding-noun').textContent = kindNoun(listKind(adding)); // "Adding phrases to" (2026-11-22)
  }
  // One of your lists: its buttons under its name (2026-11-27): Add words always; Read all, Move items
  // and Remove items with something in it. The bar's Add all and Read all are a topic's.
  els.listActions.hidden = !isList;
  const has = isList && deck.cards.length > 0;
  for (const b of [els.listReadAll, els.listMove, els.listRemove]) b.hidden = !has;
  els.listActions.classList.toggle('only-add', !has);
  if (isList) els.listAdd.querySelector('.list-add-label').textContent = `Add ${kindNoun(scopeKind(deck))}`;

  // In list order (the headings sorted the table until 2026-10-12), a search's matches, a page at a time.
  wordsFor(deck.id);
  const q = state.wordQuery.trim();
  const paged = deck.kind !== 'topic'; // a topic shows whole (the 44 consonants are one)
  els.wordlistSearch.hidden = !paged || (state.listCards.length <= WORD_PAGE && !q);
  const rows = paged ? pagedWords(listedWords()) : state.listCards;
  if (!paged) els.wordlistMore.hidden = true;

  const cols = wordlistColumns();

  // Render header
  els.wordtableHead.innerHTML = '';
  const headRow = document.createElement('tr');
  for (const key of cols) {
    const th = document.createElement('th');
    th.textContent = COL_META[key].label;
    headRow.appendChild(th);
  }
  const audioTh = document.createElement('th');
  audioTh.setAttribute('aria-label', 'Audio');
  headRow.appendChild(audioTh);
  els.wordtableHead.appendChild(headRow);

  // Render rows
  els.wordtableBody.innerHTML = '';
  if (rows.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="empty" colspan="4"></td>';
    tr.firstChild.textContent = q ? `No ${kindNoun(kind)} match "${q}".` : isList ? `No ${kindNoun(kind)} yet. Add ${kindNoun(kind)} chooses some from a topic or another list.`
      : 'No matches.';
    els.wordtableBody.appendChild(tr);
  } else {
    // A list's words taken out of it since the page opened: faded, but still usable, 🔁 putting one
    // back (the user's call, 2026-10-20: a sign it won't be there next time).
    // So is a word taken out of the list being added to, from Add words' topic (the same day).
    const inList = isList ? new Set(listById(deck.id.slice(5))?.words || []) : null;
    const frag = document.createDocumentFragment();
    for (const c of rows) {
      const topic = topicHeadings && headingOf.get(c.key);
      if (topic && topic !== lastTopic) {
        lastTopic = topic;
        const th = document.createElement('tr');
        th.className = 'wl-topic';
        th.innerHTML = '<td colspan="4"></td>';
        th.firstChild.textContent = topic.name;
        frag.appendChild(th);
      }
      const tr = wordRow(c, cols, words);
      if ((inList && !inList.has(c.key)) || (adding && state.takenOut.has(c.key) && !words.has(c.key))) tr.classList.add('row-removed');
      frag.appendChild(tr);
    }
    els.wordtableBody.appendChild(frag);
  }

  // The list 🔁 adds to: Add words. Anything else: Add all to it, or with the whole lot in, "✓ All
  // in …", which takes them all out.
  const allIn = !own && state.listCards.length > 0 && state.listCards.every((c) => words.has(c.key));
  els.wordlistAddAll.classList.toggle('all-in', allIn);
  els.wordlistAddAll.hidden = isList || state.listCards.length === 0; // a list's is under its name (els.listAdd)
  els.readAloud.hidden = isList;
  if (own) {
    els.wordlistAddAll.replaceChildren(`＋ Add ${kindNoun(kind)}`);
  } else if (allIn) {
    // Both labels share one grid cell, so hovering ("− Remove all") doesn't change the width.
    const idle = Object.assign(document.createElement('span'), { className: 'label-idle' });
    idle.append(reviewIcon(true), 'All in list'); // the list's name in the tooltip (2026-11-27, as Add all's)
    const hover = Object.assign(document.createElement('span'), { className: 'label-hover', textContent: '− Remove all' });
    els.wordlistAddAll.replaceChildren(idle, hover);
  } else {
    // "Add all to list", the name in its tooltip (2026-11-27, the user's call, so Select into fits beside
    // it); "Add all to Food words" till then, "…to Cards" until 2026-10-20.
    els.wordlistAddAll.replaceChildren(reviewIcon(), 'Add all to list');
  }
  els.wordlistAddAll.title = own ? `Add ${kindNoun(kind)} to '${targetName(kind)}'` : allIn ? `Remove all from '${targetName(kind)}'` : `Add all to '${targetName(kind)}'`;
  // A topic's Select into (2026-11-27): while some of its words aren't in your list.
  els.wordlistSelect.hidden = isList || allIn || state.listCards.length === 0;
  if (!els.wordlistSelect.hidden) {
    els.wordlistSelect.replaceChildren(lineIcon('page-icon list-action-icon', '0 0 24 24', PAGE_ICONS.mylist), 'Select into list'); // the bookmark, as Add all's (2026-11-27)
    els.wordlistSelect.title = `Go through them one by one, adding the ones you want to '${targetName(kind)}'`;
  }
}

// A long list in pages (the user's call, 2026-10-20: your lists can grow without end), as Reading's
// stories are, 25 at a time rather than 10, with a search when there's more than a page. Groups and
// categories too; a topic shows whole. Read all reads every match, showing the next page as it
// reaches it.
const WORD_PAGE = 25;
function listedWords() {
  const q = state.wordQuery.trim();
  if (!q) return state.listCards;
  const found = state.listCards.filter((c) => wordMatches(c, q));
  return found.length ? found : state.listCards.filter((c) => wordMatches(c, q, true));
}

function pagedWords(rows) {
  const at = state.reading.currentKey ? rows.findIndex((c) => c.key === state.reading.currentKey) : -1;
  if (at >= state.wordShown) state.wordShown = (Math.floor(at / WORD_PAGE) + 1) * WORD_PAGE;
  const left = rows.length - state.wordShown;
  els.wordlistMore.hidden = left <= 0;
  if (left > 0) els.wordlistMore.textContent = `Show ${Math.min(left, WORD_PAGE)} more · ${left} left`;
  return rows.slice(0, state.wordShown);
}

// A new topic or list starts at the top: the first page, and no search.
function wordsFor(key) {
  if (key === state.wordFor) return;
  state.wordFor = key;
  state.takenOut.clear();
  state.addedHere.clear();
  state.wordShown = WORD_PAGE;
  state.wordQuery = '';
  els.wordlistSearch.value = '';
}

// The List page's search, kept in list order: a Thai query finds the Thai, anything else the
// English, or the transliteration; both by sound (looseThai, soundTranslit), as wordSearch's, and the
// transliteration as popular romanisation reads it too. `near`: near misses only (startDistance),
// which listedWords tries when nothing matches, since here they'd be mixed in, not ranked last.
function wordMatches(c, q, near = false) {
  if (/[\u0E00-\u0E7F]/.test(q)) return !near && looseThai(c.thai).includes(looseThai(q));
  const { keys, edits } = translitKeys(q);
  const sound = soundTranslit(looseTranslit(c.translit || ''));
  if (near) return !!edits && keys.some((k) => startDistance(k, sound, edits) <= edits);
  if (c.english.toLowerCase().includes(q.toLowerCase())) return true;
  return keys[0].length >= 2 && keys.some((k) => sound.includes(k));
}

// The List page's rows for a list, afresh (they're kept while it's open: listsChanged).
function freshListCards() {
  const scope = currentScope();
  if (scope?.kind === 'list' || scope?.kind === 'stories') state.listCards = mergeProgressIntoCards(scope.cards);
}

// A word's row, as on the Topics page and in the Dictionary: its Thai (opening the word dialog; a
// phrase's words each open their own), transliteration and English (opening it too), the note under
// the English, and the add to a list (🔁), spell and play buttons. `cols` is the column order
// (wordlistColumns); `words`, the target list's (a Set).
function wordRow(c, cols, words) {
  const tr = document.createElement('tr');
  tr.dataset.key = c.key;
  if (state.reading.active && state.reading.currentKey === c.key) {
    tr.classList.add('now-playing');
  }
  for (const key of cols) {
    const td = document.createElement('td');
    td.className = COL_META[key].cls;
    td.textContent = c[key];
    // The Thai opens the word pop-up, as a word in the reader does (2026-10-09, the user's request).
    // A card of several words is split into its words, each opening its own pop-up (2026-10-10, the
    // user's request; phraseWords); the row's buttons still add, spell and play the whole of it.
    // A phrase's Thai opens the phrase dialog instead, as its transliteration and English do
    // (2026-11-22, the user's call); its words are a tap away in there. Word gaps still show.
    const parts = key === 'thai' && phraseWords(c);
    const phrase = key === 'thai' && isPhraseCard(c);
    if (parts && phrase) {
      td.textContent = '';
      appendPhraseParts(td, c.thai, parts, (w, text) => text);
    }
    if (parts && !phrase) {
      td.textContent = '';
      td.classList.add('col-phrase');
      // Between words (Thai writes none): a space that Settings → Topics → Word gaps shows.
      appendPhraseParts(td, c.thai, parts, (w, text) => {
        const span = Object.assign(document.createElement('span'), { className: 'tw', textContent: text });
        span.tabIndex = 0;
        span.setAttribute('role', 'button');
        span.title = `Show ${w.thai}`;
        const open = (e) => {
          e.preventDefault();
          showWordPop(span, w);
        };
        span.addEventListener('click', open);
        span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
        return span;
      });
    } else if (key === 'thai') {
      td.tabIndex = 0;
      td.setAttribute('role', 'button');
      td.title = phrase ? 'Show the phrase' : 'Show the word';
      const open = (e) => {
        e.preventDefault();
        showWordPop(td, c);
      };
      td.addEventListener('click', open);
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
    }
    // The transliteration and English open the word dialog too, for the whole card (a phrase's
    // too; 2026-10-11, the user's request). Not tab stops: the Thai is the row's.
    if (key === 'translit' || key === 'english') {
      td.classList.add('opens-word');
      td.addEventListener('click', () => showWordPop(td, c));
    }
    // English column gets the note appended below.
    if (key === 'english' && c.note) {
      const span = document.createElement('span');
      span.className = 'col-note';
      td.appendChild(noteText(span, c.note));
    }
    tr.appendChild(td);
  }
  const audioTd = document.createElement('td');
  audioTd.className = 'col-audio';
  // Add to / remove from the target list, left of the speaker (reviewButton).
  const rv = reviewButton(c.key, c.thai, words);
  audioTd.append(rv);
  if (isSpellable(c.thai)) {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'row-spell';
    sp.append(spellIcon());
    sp.title = `Spell ${c.thai} aloud`;
    sp.setAttribute('aria-label', sp.title);
    sp.addEventListener('click', () => speakSpelling(c, [sp]));
    audioTd.append(sp);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-speak' + (sayingNow(cardSay(c)) ? ' playing' : '');
  btn.dataset.say = cardSay(c);
  btn.setAttribute('aria-label', 'Play audio');
  btn.append(speakerIcon());
  btn.addEventListener('click', () => speakerPress(btn, cardSay(c)));
  audioTd.appendChild(btn);
  tr.appendChild(audioTd);
  return tr;
}

// ---------- Dictionary (2026-10-12, the user's idea; an experiment) ----------

// Every word and phrase in the topics (not Thai Script's spelling examples, the stories' copies, or
// classifiers that count themselves; phrases since 2026-11-27), one row per card key, in Thai dictionary order (Intl.Collator
// 'th' files เ แ โ ใ ไ words under their
// consonant: เกิด under ก). The way in is a ก–ฮ grid with a search box above: a letter lists its
// words, and the search (wordSearch, as the topic picker's) lists its matches, both in a table like
// the Topics page's (wordRow), with its word dialog and buttons.
const DICT_LETTERS = 'กขฃคฅฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ';
const DICT_SHOWN = 200; // search matches listed
let dictEntries = null;  // [card + { key, first }], sorted
let dictKeys = null;     // their keys, for wordSearch's filter

// The letter a word files under: its first consonant, past a leading vowel; ฤ and ฦ under ร and ล.
function dictLetterOf(thai) {
  const ch = thai.replace(/^[เแโใไ]/, '')[0];
  return ch === 'ฤ' ? 'ร' : ch === 'ฦ' ? 'ล' : ch;
}

// A guess at a phrase: a card that lists its words (`words`, from the story builder), or is written
// with a space (ขอ … หน่อย, เร็ว ๆ นี้); a doubled word (จริง ๆ) stays a word, and compounds
// (ข้าวเหนียว, ห้องน้ำ) have no `words`. Vocabulary goes by it. The Dictionary did too (words only,
// the user's call, 2026-10-12) till 2026-11-27, when it took phrases in, by the app's own rule
// (isPhraseCard: a card in a topic of phrases).
function isPhrase(c) {
  return c.words?.length > 1 || /\s/.test(c.thai.replace(/\s+ๆ/g, 'ๆ'));
}

// Classifiers that count the word itself are left out (the user's call, 2026-10-27): ชาม's
// "(classifier) bowls" sat under "bowl" and added little. Those counting other things (คัน: cars,
// ตัว: animals) stay. A list, not a rule on the glosses, which would also catch ใบ, ต้น and รูป.
const DICT_SELF_CLASSIFIERS = new Set(('กระป๋อง กล่อง ขบวน คน จาน ชั่วโมง ชาม ชุด ตอน ถุง บท ปี ผล วง วัน '
  + 'ห้อง เครื่อง เพลง แห่ง').split(' '));
function isSelfClassifier(c) {
  return DICT_SELF_CLASSIFIERS.has(c.thai) && c.english.startsWith('(classifier)');
}

function buildDictionary() {
  if (dictEntries) return;
  const seen = new Map();
  for (const d of state.decks) {
    if (d.passage || d.category === 'Thai Script') continue;
    for (const c of d.cards) {
      const key = cardKey(c);
      // Phrases too, mixed in (2026-11-27, the user's call: "all of them, mixed in. use the app's
      // definition"): a topic of phrases' cards, and the word topics' cards of several words (สีแดง,
      // สวัสดีครับ) the old rule had left out. A phrase's row opens the phrase dialog (wordRow).
      if (!seen.has(key) && /^[ก-ฮเ-ไฤฦ]/.test(c.thai) && !isSelfClassifier(c)) seen.set(key, { ...c, key, first: dictLetterOf(c.thai) });
    }
  }
  const thaiOrder = new Intl.Collator('th');
  dictEntries = [...seen.values()].sort((a, b) => thaiOrder.compare(a.thai, b.thai) || a.english.localeCompare(b.english));
  dictKeys = new Set(seen.keys());
}

// The English way in (2026-10-14, the user's design): A–Z, each letter's words English first. A word
// files under each of its meanings' headwords: "to have / there is" under H (have) and T (there is),
// "(classifier) leaves…" under L; "1,000 — thousand" under T.
let dictEnglish = null; // 'A'…'Z' -> [{ e: entry, head }], by headword
function englishHeads(english) {
  return english.split(/\s+\/\s+|;\s+/).map((alt) => {
    let h = alt.replace(/^\s*(\([^)]*\)\s*)+/, '').replace(/^[\s"'“‘…]+/, '');
    if (/^[\d,.]+\s+—\s+/.test(h)) h = h.replace(/^[\d,.]+\s+—\s+/, '');
    return h.replace(/^(to|a|an|the)\s+/i, '').trim();
  }).filter((h) => /^[a-z]/i.test(h.normalize('NFD')));
}
function buildEnglishIndex() {
  if (dictEnglish) return;
  buildDictionary();
  dictEnglish = new Map();
  for (const e of dictEntries) {
    const filed = new Set();
    for (const head of englishHeads(e.english)) {
      const letter = head.normalize('NFD')[0].toUpperCase();
      if (filed.has(letter)) continue; // once a letter, under its first meaning there
      filed.add(letter);
      if (!dictEnglish.has(letter)) dictEnglish.set(letter, []);
      dictEnglish.get(letter).push({ e, head });
    }
  }
  const order = new Intl.Collator('en', { sensitivity: 'base' });
  for (const list of dictEnglish.values()) list.sort((a, b) => order.compare(a.head, b.head) || order.compare(a.e.english, b.e.english));
}
const LATIN_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// "312 words · 20 phrases", or one of them alone: a letter's count, in its tooltip.
function dictCount(rows) {
  const p = rows.filter(isPhraseCard).length;
  const w = rows.length - p;
  const part = (n, noun) => `${fmtCount(n)} ${noun}${n === 1 ? '' : 's'}`;
  return !p ? part(w, 'word') : !w ? part(p, 'phrase') : `${part(w, 'word')} · ${part(p, 'phrase')}`;
}

function renderDictionary() {
  buildDictionary();
  els.dictLangButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.dictLang === state.dictLang ? 'true' : 'false'));
  const q = state.dictQuery.trim();
  let rows = null;
  let heading = '';
  if (q) {
    const { hits, total } = wordSearch(q, { limit: DICT_SHOWN, keep: (w) => dictKeys.has(w.key) });
    const byKey = new Map(dictEntries.map((e) => [e.key, e]));
    rows = hits.map((h) => byKey.get(h.key));
    heading = total > hits.length ? `The first ${hits.length} of ${total} matches` : `${total} match${total === 1 ? '' : 'es'}`;
    els.dictBack.textContent = '✕ Clear search';
  } else if (state.dictLetter && state.dictLang === 'en') {
    buildEnglishIndex();
    rows = (dictEnglish.get(state.dictLetter) || []).map((x) => x.e);
    // No heading on a letter (2026-11-27, the user's call): "L · 457 words · 15 phrases" went; the
    // count's in the letter's tooltip. A search keeps its "12 matches".
    els.dictBack.textContent = '‹ All letters';
  } else if (state.dictLetter) {
    rows = dictEntries.filter((e) => e.first === state.dictLetter);
    els.dictBack.textContent = '‹ All letters';
  }
  els.dictGrid.hidden = !!rows;
  els.dictHead.hidden = !rows;
  els.dictHeading.textContent = heading;
  els.dictEmpty.hidden = !(rows && !rows.length);
  els.dictEmpty.textContent = q ? `Nothing matches "${q}".` : 'No words yet.';
  els.dictTable.hidden = !rows?.length;
  if (!rows) {
    renderDictGrid();
    return;
  }
  els.dictTable.classList.toggle('show-spaces', !!getSettings().topicWordGaps);
  const cols = state.dictLang === 'en' ? ['english', 'thai', 'translit'] : wordlistColumns(); // English first, then Thai
  const head = document.createElement('tr');
  for (const key of cols) head.append(Object.assign(document.createElement('th'), { textContent: COL_META[key].label }));
  const audioTh = document.createElement('th');
  audioTh.setAttribute('aria-label', 'Audio');
  head.append(audioTh);
  els.dictTableHead.replaceChildren(head);
  const words = targetWords();
  const frag = document.createDocumentFragment();
  for (const c of rows) frag.append(wordRow(c, cols, words));
  els.dictTableBody.replaceChildren(frag);
}

// The 44 letters, just the letter on each (its name word and count went on 2026-10-12, the user's
// call; they're in its tooltip). A letter with no words is greyed out.
function renderDictGrid() {
  if (els.dictGrid.childElementCount && els.dictGrid.dataset.lang === state.dictLang) return; // drawn once a language: the words don't change while the app's open
  els.dictGrid.dataset.lang = state.dictLang;
  els.dictGrid.classList.toggle('latin', state.dictLang === 'en');
  if (state.dictLang === 'en') {
    buildEnglishIndex();
    els.dictGrid.replaceChildren(...[...LATIN_LETTERS].map((ch) => {
      const rows = (dictEnglish.get(ch) || []).map((x) => x.e);
      const n = rows.length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dict-letter';
      b.disabled = !n;
      b.textContent = ch;
      b.title = `${ch}: ${dictCount(rows)}`;
      b.addEventListener('click', () => {
        state.dictLetter = ch;
        renderDictionary();
        window.scrollTo(0, 0);
      });
      return b;
    }));
    return;
  }
  const counts = new Map();
  for (const e of dictEntries) counts.set(e.first, (counts.get(e.first) || 0) + 1);
  const ofLetter = (ch) => dictEntries.filter((e) => e.first === ch);
  els.dictGrid.replaceChildren(...[...DICT_LETTERS].map((ch) => {
    const n = counts.get(ch) || 0;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dict-letter';
    b.disabled = !n;
    const name = (letterStep(ch)?.show || '').split(' ')[1] || '';
    b.lang = 'th';
    b.textContent = ch;
    b.title = n ? `${ch} ${name}: ${dictCount(ofLetter(ch))}` : `${ch} ${name}: no words (obsolete)`;
    b.addEventListener('click', () => {
      state.dictLetter = ch;
      renderDictionary();
      window.scrollTo(0, 0);
    });
    return b;
  }));
}

// The Dictionary's Thai | English: its own grid and order, starting from the grid.
function setDictLang(lang) {
  if (lang === state.dictLang || !['th', 'en'].includes(lang)) return;
  state.dictLang = lang;
  state.dictLetter = null;
  setPreferences({ dictLang: lang });
  renderDictionary();
  window.scrollTo(0, 0);
}

// ---------- Learn mode ----------

// Deterministic 32-bit hash (FNV-1a variant).
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Mulberry32 — seeded PRNG.
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// For card c in the current deck, deterministically pick:
//  - which side to test ('en' = English shown on pills, 'th' = Thai shown on pills)
//  - two distractors from the same deck (different from c)
//  - the order of the three pills
// Result is stable per (card.key, deck.id, seen-count).
// On odd `seen` counts, flip the side so each card is shown both ways.
// Where Recognition's wrong answers come from: the scope's words; a list of fewer than 3 words,
// every topic's.
function distractorPool(card) {
  if (state.section === 'alphabet' || state.section === 'tones') return state.cards;
  if (state.section === 'classifiers') return state.cards.length >= 4 ? state.cards : mergeProgressIntoCards(clfFlashScope('all').cards); // a short list: every classifier's
  return state.cards.length >= 3 ? state.cards : mergeProgressIntoCards(resolveScope('all').cards);
}

// Tone and Sound Pairs words list their partners (decks.json `partners`: card keys of the same set,
// in that topic), and the colours (2026-12-02). Recognition offers them as the wrong answers (the
// user's request, 2026-10-08). The card's own topic in scope comes first; on Everything or a category,
// where the card may come from another topic, every topic's partners for it.
let partnerIndex = null;
function allPartners() {
  if (!partnerIndex) {
    partnerIndex = new Map();
    for (const d of state.decks) {
      for (const c of d.cards) {
        if (!c.partners) continue;
        const k = cardKey(c);
        partnerIndex.set(k, [...new Set([...(partnerIndex.get(k) || []), ...c.partners])]);
      }
    }
  }
  return partnerIndex;
}
function partnersOf(card) {
  const deck = flashScope()?.deckOf.get(card.key);
  const own = deck?.cards.find((c) => c.partners && cardKey(c) === card.key)?.partners;
  return own || allPartners().get(card.key) || [];
}

// What a Recognition answer says: the Thai, or the English; a Read the Tone syllable's, its tone.
const TONE_ANSWERS = { mid: 'mid tone', low: 'low tone', falling: 'falling tone', high: 'high tone', rising: 'rising tone' };
const TONE_MARKS_TL = { '\u0300': 'low', '\u0302': 'falling', '\u0301': 'high', '\u030c': 'rising' };
const toneOfTranslit = (tl) => TONE_MARKS_TL[(tl || '').normalize('NFD').match(/[\u0300\u0302\u0301\u030c]/)?.[0]] || 'mid';
const answerText = (c, side) => (side === 'th' ? c.thai : c.alphaSet === 'tones' ? TONE_ANSWERS[toneOfTranslit(c.translit)] : c.english);

// What sort of thing a card is, when it's a piece of the script rather than a word (2026-12-06, the
// user: "when displaying a vowel in multiple choice, only other vowels should be options. likewise when a
// Thai numeral is displayed, only numbers": อื beside "fingernail" and "uppercut" in Fading words was too
// easy). A Thai digit (๓, ๒๕), a vowel (the Alphabet's, the vowel topics', เ◌), a consonant, a tone mark;
// null for a word. Recognition's wrong answers are of the card's sort, and a word's aren't any of these.
const GLYPH_TOPICS = {
  vowel: ['script-vowels', 'script-diphthongs', 'script-closed-vowels', 'script-vowel-names'],
  letter: ['script-consonants-all', 'script-mid', 'script-high', 'script-low-paired', 'script-low-sonorant', 'script-lookalikes'],
  mark: ['script-marks'],
};
let glyphKinds = null; // card key -> sort
function glyphKind(card) {
  if (/^[๐-๙][๐-๙\s,.]*$/.test(card.thai || '')) return 'digit';
  if (card.alpha) return { vowels: 'vowel', consonants: 'letter', symbols: 'mark' }[card.alphaSet] || null;
  if (!glyphKinds) {
    glyphKinds = new Map();
    for (const [kind, ids] of Object.entries(GLYPH_TOPICS)) {
      for (const d of state.decks) if (ids.includes(d.id)) for (const c of d.cards) glyphKinds.set(cardKey(c), kind);
    }
  }
  return glyphKinds.get(card.key || cardKey(card)) || null;
}
// Every card of a sort, for when the cards in play have too few (one vowel among words): the topics'.
function glyphPool(kind) {
  const seen = new Set(), out = [];
  for (const d of state.decks) {
    if (d.passage) continue;
    for (const c of d.cards) {
      const key = cardKey(c);
      if (seen.has(key) || glyphKind({ ...c, key }) !== kind) continue;
      seen.add(key); out.push({ ...c, key });
    }
  }
  return out;
}

function buildLearnTrial(card, deckCards, seenOverride) {
  const seen = seenOverride != null ? seenOverride : (card.seen || 0);
  const seed = hashStr(`${state.flashScopeId}::${card.key}::${seen}::${state.direction}`);
  const rng = makeRng(seed);

  // Side = which language appears on the answer pills.
  // en-th: question is English (front), pills are Thai answers.
  // th-en: question is Thai (front), pills are English answers.
  const side = state.direction === 'en-th' ? 'th' : 'en';

  // Pick 2 distinct distractors deterministically: a Tone or Sound Pairs word's partners first (the
  // near-identical words are the point), or a consonant's look-alikes, then any others from the pool.
  const pick = (from, count) => {
    const pool = from.slice();
    // Fisher-Yates with seeded rng, take the last `count`.
    for (let i = pool.length - 1; i > 0 && i > pool.length - 1 - count; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(-count);
  };
  // Listening: never a word that sounds the same (ย่า and หญ้า, ไม่ and ไหม้), which no ear could tell
  // apart. The same transliteration means the same sound.
  const sound = (c) => (c.translit || '').toLowerCase().replace(/[\s-]/g, '');
  const audible = (c) => state.direction !== 'listen' || sound(c) !== sound(card);
  // The Alphabet's consonants (keyed abc:ด, not in the topics' partners): its look-alikes, from the
  // cards in play, so Common doesn't bring back the rare ones.
  const partners = (card.alphaSet === 'consonants'
    ? deckCards.filter((d) => lookalikesOf(card.thai).includes(d.thai))
    : partnersOf(card).map((key) => state.cardIndex.get(key)?.card).filter(Boolean).map((c) => ({ ...c, key: cardKey(c) })))
    .filter(audible);
  const kind = glyphKind(card);
  const sameKind = (d) => glyphKind(d) === kind;
  const distractors = partners.length ? pick(partners.filter(sameKind), Math.min(2, partners.filter(sameKind).length)) : [];
  if (distractors.length < 2) {
    const fresh = (d) => d.key !== card.key && audible(d) && !distractors.some((x) => x.key === d.key)
      && answerText(d, side) !== answerText(card, side);
    let others = deckCards.filter((d) => fresh(d) && sameKind(d));
    // Too few of its sort in play: a vowel or digit gets others from the topics; a word, any card.
    if (others.length < 2 - distractors.length) {
      others = kind ? [...others, ...glyphPool(kind).filter((d) => fresh(d) && !others.some((x) => x.key === d.key))]
        : deckCards.filter(fresh);
    }
    // Not a stray from a set whose cards always show two of each other (a colour's options are three
    // colours): one beside other words couldn't be the answer (2026-12-02, found with the colours:
    // "slippery" with "white" and "yellow"). Unless that leaves too few. Not the Alphabet's letters,
    // whose look-alike groups take in most of them.
    const loose = card.alpha ? others : others.filter((d) => (allPartners().get(d.key) || []).length < 2);
    const need = 2 - distractors.length;
    distractors.push(...pick(loose.length >= need ? loose : others, need));
  }

  // Compose 3 options and shuffle deterministically. Tones' Read (Read the Tone's
  // syllables) answer with a tone: the right one and two others.
  // A Tones fact card with a fixed set of answers (a class, a tone, live or dead): the right one and up to two more.
  // Every one of them, in their own order (2026-12-14; the right one and two more, shuffled, till then: three
  // of the five tones made a guess right one time in three, and the answers moved about card to card).
  if (side === 'en' && card.answers) return { side, fixed: true, options: card.answers.map((text) => ({ text, isCorrect: text === card.english })) };
  const opts = side === 'en' && card.alphaSet === 'tones'
    ? [answerText(card, side), ...pick(Object.values(TONE_ANSWERS).filter((t) => t !== answerText(card, side)), 2)]
      .map((text, i) => ({ text, isCorrect: i === 0 }))
    : [card, ...distractors].map((c) => ({
      text: answerText(c, side),
      isCorrect: c.key === card.key,
    }));
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }

  return { side, options: opts };
}

function renderLearnPills() {
  els.learnPills.innerHTML = '';
  els.learnPills.classList.remove('locked');
  els.card.classList.remove('answered');
  const c = currentCard();
  if (state.orderMode !== 'test' || !c) {
    els.learnPills.hidden = true;
    return;
  }
  els.learnPills.hidden = false;
  els.learnPills.classList.toggle('fact-pills', state.section === 'tones'); // one height in every Tones deck

  // If we've already answered this card in this session, reproduce that exact trial.
  const prior = state.learnAnswers.get(c.key);
  const trial = buildLearnTrial(c, distractorPool(c), prior?.seedSeen);

  // renderCard already set the front face based on state.direction.
  for (const opt of trial.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'learn-pill' + (trial.side === 'th' ? ' thai-pill' : '');
    btn.textContent = opt.text;
    // A tone, drawn over its name as Read's answers are; a class in its colour.
    const tone = trial.fixed && opt.text.match(/^(\w+) tone$/)?.[1].toLowerCase();
    if (tone && TONE_ORDER.includes(tone)) { btn.replaceChildren(toneCurve(tone, { staff: false }), Object.assign(document.createElement('span'), { textContent: cap(tone) })); btn.classList.add('tone-pill', `tone-${tone}`); btn.dataset.answer = opt.text; }
    btn.addEventListener('click', () => handleLearnPick(btn, opt.isCorrect));
    els.learnPills.appendChild(btn);
  }

  if (prior) {
    // Card was answered earlier — lock pills into the answered state.
    els.learnPills.classList.add('locked');
    els.card.classList.add('answered');
    setFlipped(true); // show the back face (English/translit/note)
    const correctText = answerText(c, trial.side);
    for (const p of els.learnPills.querySelectorAll('.learn-pill')) {
      if ((p.dataset.answer || p.textContent) === correctText) {
        p.classList.add('correct');
      } else if ((p.dataset.answer || p.textContent) === prior.pickedText && !prior.isCorrect) {
        p.classList.add('wrong');
      } else if (!prior.isCorrect) {
        p.classList.add('dimmed');
      }
    }
  }
}

function handleLearnPick(btn, isCorrect) {
  if (els.learnPills.classList.contains('locked')) return;
  els.learnPills.classList.add('locked');

  const c = currentCard();

  // Highlight pills: clicked one as correct/wrong; if wrong, also reveal which was right.
  if (isCorrect) {
    btn.classList.add('correct');
  } else {
    btn.classList.add('wrong');
    for (const p of els.learnPills.querySelectorAll('.learn-pill')) {
      if (p !== btn) p.classList.add('dimmed');
    }
    // Mark the correct pill green.
    const trial = buildLearnTrial(c, distractorPool(c));
    const correctText = answerText(c, trial.side);
    for (const p of els.learnPills.querySelectorAll('.learn-pill')) {
      if ((p.dataset.answer || p.textContent) === correctText) {
        p.classList.remove('dimmed');
        p.classList.add('correct');
      }
    }
  }

  // The answer, so a re-render (Settings opened over it, say) shows the card still answered.
  state.learnAnswers.set(c.key, {
    pickedText: btn.dataset.answer || btn.textContent,
    isCorrect,
    seedSeen: c.seen || 0, // remember the seen-count used to build this trial
  });
  els.card.classList.add('answered');

  // Flip the card to reveal the back face; in English → Thai that's the Thai, so say it now.
  setFlipped(true);
  if ((state.direction === 'en-th' || c.front) && autoPlayOn()) speak(cardSay(c));

  // Saved now, so leaving during the pause loses nothing; then on to the next card, after Settings →
  // Flashcards' pause for a right answer, or the longer one for a wrong answer (to take in the right
  // one). Changing mode, direction or topic cancels it.
  saveDeckRating(c, isCorrect ? 'good' : 'again');
  requeueRecognition(c, isCorrect);
  if (state.pickerOpen) renderDeckPicker();
  const s = getSettings();
  const seq = ++state.answerSeq;
  setTimeout(() => {
    if (seq === state.answerSeq && state.orderMode === 'test' && state.view === 'flashcards') advance();
  }, isCorrect ? s.learnPauseMs : s.wrongPauseMs);
}

// ---------- Type: Recognition with the answer typed (2026-10-19) ----------
// The user's idea: a fourth mode, Recognition with a box in place of its three answers, and the
// answer typed in Thai in every direction (the user's call): English → Thai from memory, Listen →
// what you hear, Thai → English by copying the Thai shown, which is practice at finding the keys.
// The checker is typing.js. Each card:
// - right as soon as the box matches, once tidied (ํ + า for ำ, spaces and the like; a note says
//   when it's worth knowing); so is a word in scope that sounds the same (Listen) or means the same
//   (English → Thai), and a vowel without the อ that holds its place;
// - Check (or the return key) marks it wrong, from the first letter that differs; Show, with the
//   box empty, is a miss; Next, once answered, moves on without the pause;
// - then on as Recognition goes: its pauses (a right answer with a note gets the longer one, to
//   read it), and a miss back a few cards later (requeueRecognition).
// Progress (the user's call): English → Thai is a recall (right is Easy, wrong Hard: FSRS 3 and 1), Listen
// as Recognition counts it (spelling what you hear isn't knowing its meaning; right was Hard, Good
// since 2026-12-02 as Recognition's),
// Thai → English nothing, since copying a word says nothing of what it means.
const TYPE_PLACEHOLDER = { 'th-en': 'Type the Thai', 'en-th': 'Type it in Thai', listen: 'Type what you hear' };

function renderTypeBar() {
  const c = currentCard();
  const on = state.orderMode === 'type' && !!c;
  els.typeBar.hidden = !on;
  els.typeHint.hidden = true;
  if (!on) {
    if (document.activeElement === els.typeBox) els.typeBox.blur();
    return;
  }
  els.typeBox.placeholder = TYPE_PLACEHOLDER[state.direction];
  const prior = state.learnAnswers.get(c.key);
  els.typeCheck.textContent = prior ? 'Next' : 'Show';
  if (prior) {
    els.typeBox.value = prior.typed;
    showTyped(prior);
    els.card.classList.add('answered');
    setFlipped(true);
  } else {
    els.typeBox.value = '';
    els.typeField.classList.remove('answered', 'right', 'wrong');
    els.typeResult.hidden = true;
  }
}

// What a typed answer counts as: right (with a note, when there's something to say) or not, and
// then where it goes wrong.
function typedAnswer(c, typed) {
  if (sameThai(typed, c.thai)) return { right: true, note: tidiedNote(typed) };
  if (c.alpha && c.alphaSet === 'vowels' && sameThai(typed, c.thai.replace('อ', ''))) return { right: true, note: '' };
  const sound = (x) => (x.translit || '').toLowerCase().replace(/[\s-]/g, '');
  const meaning = (x) => x.english.trim().toLowerCase();
  const twin = state.direction === 'listen' ? (x) => sound(x) !== '' && sound(x) === sound(c)
    : state.direction === 'en-th' ? (x) => meaning(x) === meaning(c) : null;
  const other = twin && distractorPool(c).find((x) => x.key !== c.key && twin(x) && sameThai(typed, x.thai));
  if (other) return { right: true, note: `${state.direction === 'listen' ? 'Same sound' : `Also “${c.english}”`}: this card is ${c.thai}` };
  return { right: false, ...firstWrong(typed, c.thai) };
}

function answerTyped(typed, a = null) {
  const c = currentCard();
  if (!c || state.learnAnswers.has(c.key)) return;
  const empty = tidy(typed) === '';
  a ||= empty ? { right: false, note: '', at: 0 } : typedAnswer(c, typed);
  const answer = { typed, empty, ...a };
  // As Recognition's: a re-render (Settings opened over it, say) shows the card still answered.
  state.learnAnswers.set(c.key, answer);
  showTyped(answer);
  els.typeCheck.textContent = 'Next';
  els.typeHint.hidden = true;
  els.card.classList.add('answered');
  setFlipped(true);
  if (state.direction === 'en-th' && autoPlayOn()) speak(cardSay(c));
  saveTypedAnswer(c, a.right);
  if (!empty) noteTypedKeys(typed, c.thai, a); // Typing's keys (2026-12-09)
  requeueRecognition(c, a.right);
  if (state.pickerOpen) renderDeckPicker();
  const s = getSettings();
  const seq = ++state.answerSeq;
  setTimeout(() => {
    if (seq === state.answerSeq && state.orderMode === 'type' && state.view === 'flashcards') advance();
  }, a.right && !a.note ? s.learnPauseMs : s.wrongPauseMs);
}

function saveTypedAnswer(c, right) {
  if (state.direction === 'th-en') return;
  const deckId = flashScope()?.deckOf.get(c.key)?.id || state.currentDeckId; // the card's own topic
  const it = gradeItem(c.key, state.direction, right ? 3 : 1, { mode: state.direction === 'listen' ? 'mc' : 'recall', deckId });
  c.dueAt = it.due;
  c.seen = it.reps;
}

// The box once answered, over what was typed: ✓ and the answer, or ✗ and it with the rest in red
// from the letter (and its marks) where it went wrong; a note under it.
function showTyped(a) {
  els.typeField.classList.add('answered');
  els.typeField.classList.toggle('right', a.right);
  els.typeField.classList.toggle('wrong', !a.right);
  const said = document.createElement('span');
  said.className = 'type-said';
  if (a.empty) {
    said.classList.add('type-shown');
    said.textContent = 'Shown: it comes back in a few cards';
  } else if (a.right) {
    said.lang = 'th';
    said.textContent = `✓ ${a.typed.trim()}`;
  } else {
    said.lang = 'th';
    said.append('✗ ', ...slipParts(a.typed, a.at));
  }
  const note = document.createElement('span');
  note.className = 'type-note';
  note.textContent = a.note || '';
  els.typeResult.replaceChildren(said, ...(a.note ? [note] : []));
  els.typeResult.hidden = false;
}

// A wrong answer, tidied, the rest in red from the letter (and its marks) where it went wrong: a
// long one from a little before the slip; '…' in red when it was right as far as it went.
function slipParts(typed, at) {
  const parts = clusters(tidy(typed));
  let k = 0;
  for (let n = 0; k < parts.length && n + [...parts[k]].length <= at; k++) n += [...parts[k]].length;
  const from = Math.max(0, k - 8);
  const bad = document.createElement('span');
  bad.className = 'type-bad';
  bad.textContent = k < parts.length ? parts.slice(k).join('') : '…';
  return [`${from ? '…' : ''}${parts.slice(from, k).join('')}`, bad];
}
// Stories' box once answered wrong: what was typed, as a box, with the slip marked (2026-12-09).
function typedSlip(typed, at, cls) {
  const box = popEl('div', `${cls} sp-type-said`);
  box.lang = 'th';
  box.append(...slipParts(typed, at));
  return box;
}

// After every change: right, it's answered; the wrong keyboard (Latin letters), said at once.
function onTypeInput() {
  const c = currentCard();
  if (!c || state.orderMode !== 'type') return;
  const prior = state.learnAnswers.get(c.key);
  if (prior) {
    els.typeBox.value = prior.typed; // typed in the pause: the answer stands
    return;
  }
  const typed = els.typeBox.value;
  els.typeCheck.textContent = typed.trim() ? 'Check' : 'Show';
  const latin = /[A-Za-z]/.test(typed) && !/[A-Za-z]/.test(c.thai);
  els.typeHint.textContent = latin ? 'That’s not Thai: switch keyboards with 🌐' : '';
  els.typeHint.hidden = !latin;
  if (!tidy(typed)) return;
  const a = typedAnswer(c, typed);
  if (a.right) answerTyped(typed, a);
}

// Check, Show or Next: the button or the return key.
function onTypeSubmit(e) {
  e.preventDefault();
  const c = currentCard();
  if (c && state.learnAnswers.has(c.key)) {
    state.answerSeq += 1; // the pause's move, now
    advance();
  } else {
    answerTyped(els.typeBox.value);
  }
  els.typeBox.focus({ preventScroll: true }); // a phone's keyboard stays up
}

// A computer's keys typed as Thai by where they are (Kedmanee), whatever its layout, so one without
// Thai set up types it too. A Thai layout, already typing Thai, is left alone, as are Ctrl, Alt and
// ⌘. Not on a phone, whose keyboard is its own.
function onTypeKey(e) {
  if (typeThaiKey(e, els.typeBox)) onTypeInput();
}
// The key as Thai into `box`, if it's one to map: true when it was. Flashcards' Type and Stories'
// Listen → Type share it (2026-12-09; Stories' had its own copy).
function typeThaiKey(e, box) {
  if (TOUCH_SCREEN || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
  const pair = KEDMANEE[e.code];
  if (!pair || e.key.length !== 1 || /[\u0E00-\u0E7F]/.test(e.key)) return false;
  e.preventDefault();
  box.setRangeText(pair[e.shiftKey ? 1 : 0], box.selectionStart, box.selectionEnd, 'end');
  return true;
}

// A phone's keyboard covers the page's foot (it left 390 × 357 of Safari's 664: the keyboard probe,
// 2026-10-19), so while it's up for the box the page is the card and the box alone, the card down
// to the keyboard (html.type-kb, sizeCards). The top row, the switches and the tab bar come back
// when it goes (Done, over the keyboard). The page is scrolled back to its top, where iOS scrolled
// it to show the box.
const typingOnPhone = () => TOUCH_SCREEN && PHONE_LAYOUT.matches;
function fitTypeKeyboard() {
  window.scrollTo(0, 0);
  fitCardText();
}

// With the keyboard up iOS lets the page be dragged, by as much as the keyboard covers though it
// all fits over it, and scrolls it itself, after an answer too (the user's screenshot, 2026-10-19:
// the card's top under the clock, a gap over the keyboard). So it's held at its top: a drag is
// stopped (not in the box, or on a back long enough to scroll), and a scroll put back.
// The same for a dialog's box (html.dialog-kb, fitDialogKeyboard), but held where the page behind
// it was (heldY): held at the top, a list's page scrolled down came back at its top when the dialog
// closed (2026-10-21).
let heldY = 0;
function holdStill(e) {
  if (e.target === els.typeBox || e.target === els.confirmInput || e.target === els.tyBox) return;
  const back = e.target.closest?.('.face-body');
  if (back && back.scrollHeight > back.clientHeight) return;
  e.preventDefault();
}
function holdTop() {
  const html = document.documentElement.classList;
  if (!html.contains('type-kb') && !html.contains('dialog-kb')) return;
  if (Math.abs(window.scrollY - heldY) > 1 || window.visualViewport?.offsetTop) window.scrollTo(0, heldY);
}

// A dialog's text box (a list's name) with a touch screen's keyboard up: iOS let the page be dragged
// by as much as the keyboard covers, the dialog off the top, and its buttons were under the
// keyboard's bar (the user's screenshots, 2026-10-21). So the page is held still, as Type's is, and
// the dialog sits in what the keyboard leaves: --kb-h, what it covers of the page. iOS keeps the
// page's height with the keyboard up; a browser that shrinks the page instead gets 0, as it needs.
function fitDialogKeyboard() {
  const vv = window.visualViewport;
  const kb = vv ? Math.max(0, document.documentElement.clientHeight - vv.height) : 0;
  document.documentElement.style.setProperty('--kb-h', `${Math.round(kb)}px`);
  holdTop();
}

// ---------- Typing (2026-12-09) ----------
// The user's call, of the mock-up "Typing section mock-up": "looks cool, please implement. add a card to
// the progress/home page too". More → Typing: a path of stages in the user's order (typing.js
// TYPING_STAGES): the 10 most used words, the number row with each other row, the whole base layer, then
// the shifted layer's rows by the words they add. A round is ten words from the stage's, the most used
// first and those with weak keys more often. Each letter is checked as it's typed: a wrong one is taken
// back out, so the box only ever holds what's right, and counted against the key that was wanted
// (once a letter); ํ + า, and เ + เ, are let through on their way to ำ and แ. A stage is done with a round
// of TYPING_PASS right first time. Every key's answers are kept (store.typing.keys, backup.js's `typing`
// section), from Flashcards' Type and Stories' too (noteTypedKeys), and tint the keys here and on Home.
const TYPING_ROUND = 10;
const TYPING_PASS = 0.9;
const TYPING_ROUNDS_KEPT = 100; // as backup.js
const TY_STRENGTH = ['Not yet', 'Learning', 'Young', 'Solid'];

// The keys' answers, [[letter, right]], into store.typing.keys: { n, ok, r (the recent share right,
// each answer a fifth of it), at }.
function saveKeyAnswers(list) {
  const these = list.filter(([ch]) => keyPlace(ch));
  if (!these.length) return;
  const store = loadStore();
  const t = (store.typing ||= {});
  const keys = (t.keys ||= {});
  const now = Date.now();
  for (const [ch, ok] of these) {
    const k = (keys[ch] ||= { n: 0, ok: 0 });
    k.n += 1;
    if (ok) k.ok += 1;
    k.r = Math.round((k.r == null ? +ok : k.r + 0.2 * (+ok - k.r)) * 1000) / 1000;
    k.at = now;
  }
  saveStore(store);
}
// A typed answer elsewhere (Flashcards' Type, Stories' Listen → Type): right, its letters; wrong, those
// before the slip, and the one wanted there missed.
function noteTypedKeys(typed, thai, a) {
  if (a.right) return saveKeyAnswers([...tidy(typed)].map((ch) => [ch, true]));
  const want = [...tidy(thai)];
  saveKeyAnswers([...want.slice(0, a.at).map((ch) => [ch, true]), ...(want[a.at] ? [[want[a.at], false]] : [])]);
}

// A stage's words, the most used first (frequency.json's, with a card, not slang alone).
let tyPools = {};
function typingPool(stage) {
  if (stage.words) return stage.words;
  if (tyPools[stage.id]) return tyPools[stage.id];
  const keys = stageKeys(stage);
  const idx = vocabIndex();
  const words = (vocabFreq?.words || []).filter((w) => {
    const e = idx.get(w);
    return e && !e.cards.every(vocabSlangOnly) && stageFits(stage, w, keys);
  });
  if (vocabFreq) tyPools[stage.id] = words;
  return words;
}
// The stage to do next: the first not done.
function typingNextStage(t = loadStore().typing) {
  return TYPING_STAGES.find((s) => !t?.stages?.[s.id]?.done) || TYPING_STAGES.at(-1);
}

// A round's words: a stage of words, each (twice, for the top 5) shuffled; else ten of its 60 most used,
// a word with a weak or new key more likely. `focus`: the keys to practise, words with one of them.
function typingRoundWords(stage, focus = null) {
  const has = (w) => !focus || [...w].some((ch) => focus.has(ch));
  const keys = loadStore().typing?.keys || {};
  const weak = (w) => Math.max(...[...w].filter((ch) => ch !== ' ').map((ch) => (keys[ch]?.n ? 1 - keys[ch].r : 0.5)));
  // A topic's or list's (typingScopeStage): its words in any order, those with weak keys more likely;
  // ten, or fewer once they come to about 90 letters, so a round of long phrases doesn't drag.
  if (stage.cardOf) {
    let pool = [...stage.cardOf.keys()].filter(has);
    if (!pool.length) pool = [...stage.cardOf.keys()];
    const bag = shuffled(pool).map((w) => ({ w, wt: 1 + 3 * weak(w) }));
    const out = [];
    let letters = 0;
    while (out.length < TYPING_ROUND && bag.length && (out.length < 3 || letters < 90)) {
      let x = Math.random() * bag.reduce((a, b) => a + b.wt, 0);
      let j = 0;
      while (j < bag.length - 1 && (x -= bag[j].wt) > 0) j++;
      const { w } = bag.splice(j, 1)[0];
      out.push(w);
      letters += [...w].length;
    }
    return out;
  }
  if (stage.words) {
    let ws = stage.words.filter(has);
    if (!ws.length) ws = stage.words;
    const out = [];
    while (out.length < TYPING_ROUND) out.push(...shuffled(ws));
    return out.slice(0, TYPING_ROUND);
  }
  const bag = typingPool(stage).filter(has).slice(0, 60).map((w, i) => ({ w, wt: (1 + 3 * weak(w)) / Math.sqrt(1 + i / 10) }));
  const out = [];
  while (out.length < TYPING_ROUND && bag.length) {
    let x = Math.random() * bag.reduce((a, b) => a + b.wt, 0);
    let j = 0;
    while (j < bag.length - 1 && (x -= bag[j].wt) > 0) j++;
    out.push(bag.splice(j, 1)[0].w);
  }
  return out;
}

// A topic or list as a stage of its own (Typing's "From a topic or list", the picker's typing mode): the
// cards that can be typed here (typeable), one a Thai spelling. Its rounds count toward the keys, not
// the path.
function typingScopeStage(id) {
  const scope = resolveScope(id);
  if (!scope) return null;
  const cardOf = new Map();
  for (const c of scope.cards) if (!cardOf.has(c.thai) && typeable(c.thai)) cardOf.set(c.thai, c);
  return { id: 'own', own: true, scope: id, name: scope.name, cardOf, skipped: scope.cards.length - cardOf.size };
}
function startTypingScope(id) {
  const stage = typingScopeStage(id);
  if (!stage?.cardOf.size) return toast('Nothing there can be typed here');
  chooseTyping(stage);
}
// A round. `tap`: started in a tap (or on a computer), so the box can take the focus: a phone's
// keyboard opens only in one, and focused outside one the page went to its keyboard-up layout
// (html.type-kb) with no keyboard.
function startTyping(stage, focus = null, { tap = true } = {}) {
  const words = typingRoundWords(stage, focus);
  if (!words.length) return toast('No words for that yet');
  state.typingRun = { stage, focus, words, i: 0, letters: 0, ms: 0, hits: 0, misses: 0, slipped: new Map(), wordSlip: new Set(), done: false, seq: 0 };
  tyNewWord();
  renderTyping();
  if (tap || !TOUCH_SCREEN) els.tyBox.focus({ preventScroll: true });
}
function tyNewWord() {
  const run = state.typingRun;
  run.w = { start: 0, best: 0, missed: new Set(), finished: false };
  els.tyBox.value = '';
}

// What's typed (prefs.typingChoice, the bar's button; 2026-12-10, the user's call: Typing as a section
// like the others): a stage of the path or of Messaging by its id, or a topic or list ("scope:" + its
// scope id). None yet: the path's next stage.
const TY_SETS = () => [...TYPING_STAGES, ...MESSAGING_SETS];
function typingChoice() {
  const id = getPreferences().typingChoice;
  if (id?.startsWith('scope:')) {
    const st = typingScopeStage(id.slice(6));
    if (st?.cardOf.size) return st;
  }
  return TY_SETS().find((s) => s.id === id) || typingNextStage();
}
const typingChoiceId = (stage) => (stage.own ? `scope:${stage.scope}` : stage.id);
// A new choice: a round of it at once.
function chooseTyping(stage, opts) {
  setPreferences({ typingChoice: typingChoiceId(stage), typingPage: 'type' });
  renderDeckButton();
  paintTypingSwitch();
  startTyping(stage, null, opts);
}
function paintTypingSwitch() {
  const page = getPreferences().typingPage === 'keys' ? 'keys' : 'type';
  els.typingPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.typingPage === page)));
}
function setTypingPage(page) {
  setPreferences({ typingPage: page });
  paintTypingSwitch();
  if (page === 'keys' && document.activeElement === els.tyBox) els.tyBox.blur();
  renderTyping();
  if (page === 'type' && state.typingRun && !state.typingRun.done) els.tyBox.focus({ preventScroll: true }); // in the tap
  window.scrollTo(0, 0);
}

async function renderTyping() {
  if (!vocabFreq) await loadVocabFreq();
  if (state.view !== 'typing') return;
  renderDeckButton();
  paintTypingSwitch();
  const keys = getPreferences().typingPage === 'keys';
  // Type opens on a round of the choice: there's no menu before it (the path is in the picker).
  if (!keys && !state.typingRun) {
    const stage = typingChoice();
    // The choice kept from the first round: otherwise the button, following "the next stage", moved on
    // to Top 10 words at Top 5's end, over Top 5's results.
    if (!getPreferences().typingChoice) setPreferences({ typingChoice: typingChoiceId(stage) });
    const words = typingRoundWords(stage);
    if (words.length) {
      state.typingRun = { stage, focus: null, words, i: 0, letters: 0, ms: 0, hits: 0, misses: 0, slipped: new Map(), wordSlip: new Set(), done: false, seq: 0 };
      tyNewWord();
      if (!TOUCH_SCREEN) setTimeout(() => state.view === 'typing' && els.tyBox.focus({ preventScroll: true }), 0);
    }
  }
  const run = keys ? null : state.typingRun;
  els.tyKeysPage.hidden = !keys;
  els.tyLesson.hidden = !run || run.done;
  els.tyDone.hidden = !run?.done;
  if (keys) renderTypingKeys();
  else if (run?.done) renderTypingDone();
  else if (run) renderTypingLesson();
}

// The keys of one layer as the iPhone has them, tinted by strength. `pick`: Keys' (tiles you tap, the
// choice's keys outlined, `chosen` marked); Home's card has plain tiles.
function tyKeyTiles(shift, { pick = null, outline = null, chosen = null } = {}) {
  const keys = loadStore().typing?.keys || {};
  const box = pEl('div', `ty-keys${pick ? ' ty-keys-big' : ''}`);
  box.lang = 'th';
  for (const row of PHONE_ROWS) {
    const r = pEl('div', 'ty-krow');
    for (const code of row) {
      const ch = KEDMANEE[code][shift ? 1 : 0];
      const k = keys[ch];
      const s = keyStrength(k);
      const t = pEl(pick ? 'button' : 'span', `pg-s${s}${outline?.has(ch) ? ' ty-in' : ''}${ch === chosen ? ' ty-chosen' : ''}`, onCircle(ch));
      t.title = `${onCircle(ch)}: ${TY_STRENGTH[s].toLowerCase()}${k?.n ? `, ${plural(k.n, 'time')} typed` : ''}`;
      if (pick) {
        t.type = 'button';
        t.setAttribute('aria-label', t.title);
        t.setAttribute('aria-pressed', String(ch === chosen));
        t.addEventListener('click', () => pick(ch));
      }
      r.append(t);
    }
    box.append(r);
  }
  return box;
}
function tyKeyLegend(inLabel = null) {
  const keys = pEl('div', 'pg-keys');
  TY_STRENGTH.forEach((label, i) => { const k = pEl('span', '', label); k.prepend(pEl('i', `pg-s${i}`)); keys.append(k); });
  if (inLabel) { const k = pEl('span', '', inLabel); k.prepend(pEl('i', 'ty-in-key')); keys.append(k); }
  return keys;
}
// The last round's speed and the rounds' share right in the last 4 weeks.
function typingFacts(t) {
  const rounds = t?.rounds || [];
  const last = rounds.at(-1);
  const month = rounds.filter((r) => r.at >= Date.now() - RATE_DAYS * DAY);
  const acc = month.length ? month.reduce((a, r) => a + r.acc * (r.words || 1), 0) / month.reduce((a, r) => a + (r.words || 1), 0) : null;
  return { last, prev: rounds.at(-2), acc };
}

// Keys (2026-12-10, the user's call): the keyboard itself, as the Alphabet's letters are a grid, each
// key tinted by how well it's known and the choice's keys outlined; a key tapped says where it is and
// how it's going, with a round of words that use it.
function renderTypingKeys() {
  const shift = getPreferences().typingLayer === 'shifted';
  const choice = typingChoice();
  const t = loadStore().typing;
  const chosen = state.typingKey && keyPlace(state.typingKey)?.shift === shift ? state.typingKey : null;
  const seg = pEl('div', 'segmented ty-layer');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', 'Keyboard layer');
  for (const [val, label] of [['base', 'Base layer'], ['shifted', 'Shifted layer']]) {
    const sb = pEl('button', 'seg-btn', label);
    sb.type = 'button';
    sb.setAttribute('role', 'radio');
    sb.setAttribute('aria-checked', String((val === 'shifted') === shift));
    sb.addEventListener('click', () => { setPreferences({ typingLayer: val }); renderTypingKeys(); });
    seg.append(sb);
  }
  const outline = choice.own ? null : stageKeys(choice);
  const tiles = tyKeyTiles(shift, { pick: (ch) => { state.typingKey = ch; renderTypingKeys(); }, outline, chosen });
  const parts = [seg, tiles, tyKeyLegend(outline ? choice.name : null)];
  if (chosen) {
    const k = t?.keys?.[chosen];
    const s = keyStrength(k);
    const d = pEl('section', 'ty-key-detail');
    const big = pEl('span', 'ty-key-big', onCircle(chosen));
    big.lang = 'th';
    const txt = pEl('div', 'ty-key-text');
    txt.append(pEl('b', '', keyHint(chosen)), pEl('span', '', k?.n ? `${TY_STRENGTH[s]}: typed ${plural(k.n, 'time')}, ${Math.round(k.r * 100)}% right lately` : 'Not typed yet'));
    const go = pEl('button', 'ty-go', `Practise ${onCircle(chosen)}`);
    go.type = 'button';
    go.addEventListener('click', () => {
      setPreferences({ typingPage: 'type' });
      paintTypingSwitch();
      startTyping(TYPING_ALL, new Set([chosen]));
      window.scrollTo(0, 0);
    });
    d.append(big, txt, go);
    parts.push(d);
  } else {
    const f = typingFacts(t);
    parts.push(pEl('p', 'pg-note', `Tap a key for where it is and how it's going.${f.acc == null ? '' : ` ${Math.round(f.acc * 100)}% right first time in the last 4 weeks.`} Every word typed counts: here, on Cards' Type and in Stories.`));
  }
  els.tyKeysPage.replaceChildren(...parts);
}

// The picker's Typing tab: the path, then Messaging; a row each, its words or a few of them, its best.
function renderTypingPickerPane() {
  const t = loadStore().typing;
  const next = typingNextStage(t);
  const nowId = getPreferences().typingChoice || next.id;
  const q = state.pickerFilter.trim().toLowerCase();
  const row = (s, label = s.name) => {
    const st = t?.stages?.[s.id];
    const b = pEl('button', `deck-row ty-pick${s.id === nowId ? ' current' : ''}`);
    b.type = 'button';
    const main = pEl('span', 'deck-row-main');
    const desc = pEl('span', 'deck-row-desc ty-pick-words');
    desc.lang = 'th';
    (s.words || typingPool(s).slice(0, 6)).forEach((w, i) => desc.append(...(i ? [' '] : []), pEl('span', 'ty-nowrap', w)));
    main.append(pEl('span', 'deck-row-name', label), desc);
    const end = pEl('span', `deck-row-count ty-pick-end${st?.done ? ' done' : s === next && !st?.rounds ? ' now' : ''}`, st?.done ? `✓ ${Math.round(st.best * 100)}%` : st?.rounds ? `${Math.round(st.best * 100)}%` : s === next ? 'Next' : '');
    b.append(main, end);
    b.addEventListener('click', () => { closeDeckPicker(); chooseTyping(s); });
    return b;
  };
  const group = (title, sets, label) => {
    const shown = sets.filter((s) => !q || [s.name, title, ...(s.words || [])].some((x) => x.toLowerCase().includes(q)));
    if (!shown.length) return [];
    return [pEl('h3', 'ty-pick-head', title), ...shown.map((s) => row(s, label(s)))];
  };
  const rows = [...group('The path', TYPING_STAGES, (s) => s.name), ...group('Messaging', MESSAGING_SETS, (s) => s.short)];
  if (!rows.length) rows.push(Object.assign(pEl('div', 'modal-empty'), { textContent: `Nothing matches "${state.pickerFilter.trim()}".` }));
  else rows.push(pEl('p', 'ty-pick-note', `A stage is done with a round of ${Math.round(TYPING_PASS * 100)}% right first time; any can be tried. Topics and My Lists: a round of their words, for the keys only.`));
  els.deckPickerTree.replaceChildren(...rows);
}

function renderTypingLesson() {
  const run = state.typingRun;
  const word = run.words[run.i];
  const shown = tyShown(run, word);
  els.tyLname.textContent = run.focus ? `Practise: ${[...run.focus].map(onCircle).join(' ')}` : ''; // the stage is on the bar's button
  els.tyLcount.textContent = `${run.i + 1} of ${run.words.length}`;
  els.tyBarfill.style.width = `${(run.i / run.words.length) * 100}%`;
  els.tyWord.textContent = word;
  const len = [...word].length; // a phrase smaller, a saying smaller still, so it fits
  els.tyWord.classList.toggle('ty-long', len > 12 && len <= 22);
  els.tyWord.classList.toggle('ty-longer', len > 22);
  els.tyWord.setAttribute('aria-label', `${word}: ${shown ? 'open it' : 'say it'}`);
  els.tyWord.title = shown ? 'Open it' : 'Say it';
  els.tyTr.textContent = shown?.card.translit || '';
  els.tyEn.textContent = shown?.meanings[0] || ''; // the first meaning: two ran long (ที่)
  els.tyCard.classList.remove('ty-right', 'ty-slip');
  // The keys: a computer's drawn whole, its next key lit; a phone's own keyboard can't be lit, so its row
  // is drawn as a strip over it, the key lit there (the mock-up's).
  els.tyKbd.hidden = TOUCH_SCREEN;
  els.tyStrip.hidden = !TOUCH_SCREEN;
  if (!TOUCH_SCREEN && !els.tyKbd.childElementCount) drawTypingKeyboard();
  tyShowNext();
}
// What a round shows for a word: a topic's or list's own card, else the word's (vocabWordCard).
function tyShown(run, word) {
  const own = run.stage.cardOf?.get(word);
  return own ? { card: own, meanings: [own.english] } : vocabWordCard(word);
}
// The round's word tapped: its dialog (a phrase's its own), which says it (2026-12-12, the user's call;
// until then a tap only said it). The round waits: the time in the dialog isn't counted in the speed. A
// computer's box gets the focus back on the close; a phone's keyboard goes first, so the dialog has the
// whole page and sits under the bar (showWordModal), and the box waits for a tap, as when Type opens.
function openTypingWord() {
  const run = state.typingRun;
  if (!run || run.done) return;
  const word = run.words[run.i];
  const shown = tyShown(run, word);
  if (!shown || run.w.finished) return speak(word); // no card, or just typed: the next is about to show
  if (run.w.start) {
    run.ms += performance.now() - run.w.start;
    run.w.start = 0; // from the next letter (onTyInput)
  }
  if (typingOnPhone()) els.tyBox.blur();
  showWordPop(null, shown.card);
}
function drawTypingKeyboard() {
  const side = (label, cls, code = '') => { const k = pEl('span', `ty-k ty-k-side ${cls}`, label); if (code) k.dataset.code = code; return k; };
  const lead = [side('tab', 'w15'), side('caps', 'w18'), side('⇧ shift', 'w23', 'ShiftLeft')];
  const tail = [side('⌫', 'w15'), null, side('return', 'w18'), side('⇧ shift', 'w23', 'ShiftRight')];
  els.tyKbd.replaceChildren(...COMPUTER_ROWS.map((row, i) => {
    const r = pEl('div', 'ty-krow');
    if (i > 0) r.append(lead[i - 1]);
    for (const code of row) {
      const k = pEl('span', `ty-k${code === 'KeyF' || code === 'KeyJ' ? ' ty-bump' : ''}`);
      k.dataset.code = code;
      k.append(pEl('sup', '', onCircle(KEDMANEE[code][1])), onCircle(KEDMANEE[code][0]));
      r.append(k);
    }
    if (tail[i]) r.append(tail[i]);
    return r;
  }), Object.assign(pEl('div', 'ty-krow'), { innerHTML: '<span class="ty-k ty-k-side ty-space" data-code="Space">space</span>' }));
}
// Where the next letter is: in words (keyHint), lit on the drawn keys or the phone's strip.
function tyShowNext() {
  const run = state.typingRun;
  const want = [...run.words[run.i]][run.w.best];
  const p = want === ' ' ? { code: 'Space', row: 0, shift: false } : want && keyPlace(want);
  els.tyHint.textContent = want === ' ' ? 'a space: the space bar' : p ? `${onCircle(want)}: ${keyHint(want)}` : '';
  if (!TOUCH_SCREEN) {
    els.tyKbd.querySelectorAll('.ty-lit, .ty-shift').forEach((k) => k.classList.remove('ty-lit', 'ty-shift'));
    if (p) {
      els.tyKbd.querySelector(`[data-code="${p.code}"]`)?.classList.add('ty-lit');
      if (p.shift) els.tyKbd.querySelectorAll('[data-code^="Shift"]').forEach((k) => k.classList.add('ty-shift'));
    }
    return;
  }
  if (!p) return els.tyStrip.replaceChildren();
  if (p.code === 'Space') return els.tyStrip.replaceChildren(pEl('span', 'ty-lit ty-strip-space', 'space'));
  els.tyStrip.replaceChildren(...PHONE_ROWS[p.row - 1].map((code) => {
    const k = pEl('span', code === p.code ? 'ty-lit' : '', onCircle(KEDMANEE[code][p.shift ? 1 : 0]));
    return k;
  }));
  if (p.shift) els.tyStrip.prepend(pEl('span', 'ty-lit ty-strip-shift', '⇧'));
}

// Each change in the box: what's right stays; a wrong letter is taken out and counted against the key
// wanted (once a letter); a word typed is done.
function onTyInput() {
  const run = state.typingRun;
  if (!run || run.done) return;
  const box = els.tyBox;
  const target = [...run.words[run.i]];
  if (run.w.finished) { // typed in the pause after a word: kept for nothing
    box.value = run.words[run.i];
    return;
  }
  const v = [...box.value.replace(/ํา/g, 'ำ').replace(/เเ/g, 'แ')];
  let p = 0;
  while (p < v.length && p < target.length && v[p] === target[p]) p++;
  const rest = v.slice(p).join('');
  const want = target[p];
  const onItsWay = (rest === 'ํ' && want === 'ำ') || (rest === 'เ' && want === 'แ'); // half of ำ or แ
  if (!run.w.start && v.length) run.w.start = performance.now();
  const answers = [];
  for (let q = run.w.best; q < p; q++) {
    run.letters += 1;
    if (!run.w.missed.has(q)) {
      run.hits += 1;
      answers.push([target[q], true]);
    }
  }
  run.w.best = Math.max(run.w.best, p);
  let value = v.join('');
  if (rest && !onItsWay) {
    if (want && !run.w.missed.has(p)) {
      run.w.missed.add(p);
      run.misses += 1;
      answers.push([want, false]);
      run.slipped.set(want, (run.slipped.get(want) || 0) + 1);
      run.wordSlip.add(run.i);
    }
    value = target.slice(0, p).join('');
    tyFlash();
  }
  if (box.value !== value) box.value = value;
  saveKeyAnswers(answers);
  if (p === target.length && !rest) tyWordDone();
  else tyShowNext();
}
function tyFlash() {
  const c = els.tyCard;
  c.classList.remove('ty-slip');
  void c.offsetWidth; // so it plays again
  c.classList.add('ty-slip');
}
function tyWordDone() {
  const run = state.typingRun;
  run.w.finished = true;
  run.ms += performance.now() - (run.w.start || performance.now());
  bumpDay('ty', !run.w.missed.size);
  els.tyCard.classList.add('ty-right');
  els.tyHint.textContent = '✓';
  const seq = ++run.seq;
  setTimeout(() => {
    if (state.typingRun !== run || run.seq !== seq) return;
    run.i += 1;
    if (run.i >= run.words.length) return finishTyping();
    tyNewWord();
    renderTypingLesson();
  }, 350);
}

// The round's end: its speed and share right saved; the stage's best, and done at TYPING_PASS.
function finishTyping() {
  const run = state.typingRun;
  run.done = true;
  run.cpm = run.ms > 0 ? Math.round(run.letters / (run.ms / 60000)) : 0;
  run.acc = run.hits + run.misses ? run.hits / (run.hits + run.misses) : 1;
  const store = loadStore();
  const t = (store.typing ||= {});
  run.prev = t.rounds?.at(-1)?.cpm ?? null;
  const now = Date.now();
  t.rounds = [...(t.rounds || []), { at: now, stage: run.focus ? 'keys' : run.stage.id, cpm: run.cpm, acc: Math.round(run.acc * 1000) / 1000, words: run.words.length }].slice(-TYPING_ROUNDS_KEPT);
  if (!run.focus && !run.stage.own) {
    const st = ((t.stages ||= {})[run.stage.id] ||= {});
    st.rounds = (st.rounds || 0) + 1;
    st.best = Math.max(st.best || 0, Math.round(run.acc * 1000) / 1000);
    st.at = now;
    run.passed = run.acc >= TYPING_PASS;
    if (run.passed && !st.done) st.done = now;
  }
  saveStore(store);
  if (document.activeElement === els.tyBox) els.tyBox.blur(); // the phone's keyboard goes, so the end shows
  renderTyping();
  window.scrollTo(0, 0);
}

function renderTypingDone() {
  const run = state.typingRun;
  const box = els.tyDone;
  const head = pEl('div', 'ty-lhead'); // the stage is on the bar's button; a key's practice says so
  if (run.focus) head.append(pEl('span', 'ty-lname', `Practised: ${[...run.focus].map(onCircle).join(' ')}`));
  const facts = pEl('div', 'ty-facts');
  const up = run.prev != null && run.prev !== run.cpm ? `, ${run.cpm > run.prev ? 'up' : 'down'} from ${run.prev}` : '';
  facts.append(pgFact(String(run.cpm), `letters a minute${up}`), pgFact(`${Math.round(run.acc * 100)}%`, 'keys right first time'));
  // The words, those that slipped marked.
  const wp = pEl('section', 'pg-panel');
  const phrases = run.stage.cardOf && [...run.stage.cardOf.values()].some(isPhraseCard); // a topic's or list's
  wp.append(pEl('h2', 'pg-title', `The ${run.words.length} ${phrases ? 'phrases' : 'words'}`));
  if (run.wordSlip.size) wp.firstChild.append(pEl('span', 'ty-h-note', `${run.wordSlip.size} slipped`));
  const grid = pEl('div', 'ty-words');
  run.words.forEach((w, i) => {
    const b = pEl('button', run.wordSlip.has(i) ? 'ty-wslip' : '', w);
    b.type = 'button';
    b.lang = 'th';
    if (run.wordSlip.has(i)) b.setAttribute('aria-label', `${w}, slipped`);
    const shown = tyShown(run, w);
    if (shown) b.addEventListener('click', () => showWordPop(b, shown.card));
    grid.append(b);
  });
  wp.append(grid);
  // The keys behind the slips, and where they are.
  let kp = null;
  const slipped = [...run.slipped.keys()];
  if (slipped.length) {
    kp = pEl('section', 'pg-panel');
    kp.append(pEl('h2', 'pg-title', 'Keys that slipped'));
    const chips = pEl('div', 'ty-chips');
    for (const ch of slipped) {
      const c = pEl('span', 'ty-chip', onCircle(ch));
      c.lang = 'th';
      c.append(pEl('small', '', keyHint(ch)));
      chips.append(c);
    }
    kp.append(chips);
  }
  // What next. A slip's button names its keys: they're listed below it, maybe out of sight.
  const acts = pEl('div', 'ty-acts');
  const btn = (label, cls, go) => { const b = pEl('button', cls, label); b.type = 'button'; b.addEventListener('click', go); acts.append(b); return b; };
  // The stage after: the path's next, or Messaging's; none after a topic or list.
  const seq = TYPING_STAGES.includes(run.stage) ? TYPING_STAGES : MESSAGING_SETS.includes(run.stage) ? MESSAGING_SETS : [];
  const after = seq[seq.indexOf(run.stage) + 1];
  if (slipped.length) btn(`Practise ${slipped.length <= 4 ? slipped.map(onCircle).join(' ') : `${slipped.length} slipped keys`}`, 'ty-go', () => startTyping(run.stage, new Set(slipped)));
  if (run.passed && after) btn(`Next: ${after.name}`, slipped.length ? 'ty-btn2' : 'ty-go', () => chooseTyping(after));
  // Again, or after a key's practice the choice again (Keys' is of every key). Typing (to the menu) went
  // with the menu (2026-12-10): another stage is the bar's button.
  const back = run.focus ? typingChoice() : run.stage;
  btn(run.focus ? `Back to ${back.name}` : run.stage.own ? 'Another round' : 'Again', slipped.length || (run.passed && after) ? 'ty-btn2' : 'ty-go', () => startTyping(back));
  const note = run.focus || run.stage.own ? '' : run.passed ? '✓ Stage done' : `${Math.round(TYPING_PASS * 100)}% right first time finishes the stage`;
  // The summary, what next, then the details to scroll to (2026-12-12, the user's call: the buttons came
  // last, under the fold). What slipped first, then every word.
  box.replaceChildren(...(run.focus ? [head] : []), facts, ...(note ? [pEl('p', `ty-verdict${run.passed ? ' done' : ''}`, note)] : []), acts, ...(kp ? [kp] : []), wp);
  // A computer's Enter goes on; on a phone the focus only drew a ring round the button.
  if (!TOUCH_SCREEN) acts.querySelector('button')?.focus({ preventScroll: true });
}

// Home's card: the speed, the share right, the stage, the weakest keys, the base layer's keys tinted.
function progressTyping() {
  const t = loadStore().typing;
  const f = typingFacts(t);
  if (!f.last) return null;
  const p = progressPanel(f.last ? `Typing: ${f.last.cpm} letters a minute` : 'Typing', 'pg-wide');
  pgLink(p.firstChild, () => goTo('typing'), 'Typing');
  const next = typingNextStage(t);
  const done = TYPING_STAGES.filter((s) => t?.stages?.[s.id]?.done).length;
  const facts = pEl('div', 'pg-week');
  facts.append(
    pgFact(f.last ? String(f.last.cpm) : '–', f.prev ? `letters a minute, ${f.last.cpm >= f.prev.cpm ? 'up' : 'down'} from ${f.prev.cpm}` : 'letters a minute'),
    pgFact(f.acc == null ? '–' : `${Math.round(f.acc * 100)}%`, 'right first time, last 4 weeks'),
    pgFact(`${done} of ${TYPING_STAGES.length}`, `stages; next: ${next.name}`),
  );
  const keys = t?.keys || {};
  const weakest = Object.entries(keys).filter(([, k]) => k.n >= 5 && keyStrength(k) < 3).sort((a, b) => a[1].r - b[1].r).slice(0, 4);
  // Both layers, each under a line as the Alphabet's sets are, its count solid and Open for Typing's
  // Keys on that layer (2026-12-15, the user's call: in place of a Base layer | Shifted layer switch;
  // briefly a "Show shifted layer ▾" too, but opening the panel is choosing to see it, so both show).
  // prefs.typingLayer is the Keys page's own.
  const layerKeys = (shift) => [1, 2, 3, 4].flatMap((r) => rowKeys(r, shift));
  const layer = (shift) => {
    const name = shift ? 'Shifted layer' : 'Base layer';
    const all = layerKeys(shift);
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', name), ` \u00b7 ${fmtCount(all.filter((ch) => keyStrength(keys[ch]) === 3).length)} of ${all.length} solid`);
    const box = pEl('div', 'ty-layer-box');
    box.append(h, tyKeyTiles(shift));
    pgLink(h, () => { setPreferences({ typingPage: 'keys', typingLayer: shift ? 'shifted' : 'base' }); goTo('typing'); }, `Typing’s keys, ${name.toLowerCase()}`);
    return box;
  };
  p.append(facts, layer(false), layer(true), tyKeyLegend());
  if (weakest.length) {
    const w = pEl('p', 'pg-note');
    w.append('Weakest: ');
    const th = pEl('span', '', weakest.map(([ch]) => onCircle(ch)).join(' '));
    th.lang = 'th';
    w.append(th);
    p.append(w);
  }
  const base = [1, 2, 3, 4].flatMap((r) => rowKeys(r));
  return pgFold(p, 'typing', { name: 'Typing', what: 'keys', line: `${f.last.cpm} letters a minute, ${done} of ${TYPING_STAGES.length} stages done`, n: strengthCounts(base, (ch) => keyStrength(keys[ch])) });
}

// Typing's keys away from its box: Escape ends a round (at its end, Enter presses the first button, which has the focus).
function handleTypingKey(e) {
  // Away from the box, in a round: a letter key goes back to it (on a computer), so typing carries on.
  const run = state.typingRun;
  if (!run || run.done || TOUCH_SCREEN || getPreferences().typingPage === 'keys') return;
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== els.tyBox && !(e.key === ' ' && e.target.closest?.('button'))) {
    els.tyBox.focus({ preventScroll: true });
    if (typeThaiKey(e, els.tyBox)) onTyInput();
  }
}

// ---------- Review mode: a continuous stream ----------
// Since 2026-10-08 (the user's request) Review has no start or end: a stream of cards from the
// words in Cards' scope (until 2026-10-20 the ones you'd added), in its direction, ordered to help recall. Every card is
// recall and self-grading (multiple choice is Test mode's). Every grade goes to FSRS, which decides
// what's due on later visits. Within a visit (pickReviewEntry):
// 1. A card you missed (Again) comes back REVIEW_RETURN[1] cards later, a Hard one REVIEW_RETURN[2]
//    later, until you mark it Easy. An Easy card drops out of the rotation.
// 2. Due cards, weakest (lowest recall probability) first, with a new word every NEW_EVERY cards.
// 3. New words, in the scope's order (a list's: the order you added them). They aren't labelled as new.
// 4. When nothing's due, the cards you're most likely to have forgotten, so the stream never runs
//    dry. (FSRS's same-day rule, tweaked so repeats never lengthen a gap, keeps a long sitting
//    from pushing words out.)
// A card isn't shown again within RECENT cards (fewer in a small pool). See docs/review-design.md.

const REVIEW_RETURN = { 1: [2, 4], 2: [6, 9] }; // cards later: Again, Hard
const NEW_EVERY = 4;
const RECENT = 5;

// Recall's words: every word in Cards' scope, in its order (a list's: the order you added them),
// with its progress in one direction (it: null for a word not started in it). Until the lists spike
// (2026-10-20) it was the words you'd added with 🔁, in that scope.
function reviewPool(dir = state.direction) {
  const items = loadStore().items || {};
  // The Alphabet's Recall: every card of its set, in order.
  if (ownSection()) { // the Alphabet's and Classifiers' Recall: every card of the set, in order
    const { id, cards } = flashScope();
    return cards.map((c) => ({ key: cardKey(c), dir, deckId: id, it: items[itemKeyOf(cardKey(c), dir)] || null }));
  }
  const scope = flashScope();
  if (!scope) return [];
  return scope.cards.map((c) => {
    const key = cardKey(c);
    return { key, dir, deckId: scope.deckOf.get(key)?.id || null, it: items[itemKeyOf(key, dir)] || null };
  });
}

// The next card in the stream (see the top of this section), or null with no words to review.
function pickReviewEntry(r, now = Date.now()) {
  const pool = reviewPool();
  if (!pool.length) return null;
  const ik = (e) => itemKeyOf(e.key, e.dir);
  const gap = Math.min(RECENT, pool.length - 1);
  const recent = (e) => r.shownAt.has(ik(e)) && r.count - r.shownAt.get(ik(e)) < gap;
  const R = (e) => fsrsR(Math.max(0, (now - e.it.last) / DAY), e.it.s);
  // 1. Missed and hard cards whose turn has come, the longest waiting first.
  const back = pool.filter((e) => r.returnAt.has(ik(e)) && r.returnAt.get(ik(e)) <= r.count && ik(e) !== r.lastKey)
    .sort((x, y) => r.returnAt.get(ik(x)) - r.returnAt.get(ik(y)));
  if (back.length) return back[0];
  const free = pool.filter((e) => !recent(e) && !r.returnAt.has(ik(e)));
  const due = free.filter((e) => e.it && e.it.due <= now).sort((x, y) => R(x) - R(y));
  const news = free.filter((e) => !e.it);
  // 2 and 3. Due cards, with a new word every NEW_EVERY cards; new words when nothing's due.
  if (news.length && (!due.length || r.sinceNew >= NEW_EVERY)) return news[0];
  if (due.length) return due[0];
  // 4. Nothing due: the cards most likely forgotten.
  const ahead = free.filter((e) => e.it).sort((x, y) => R(x) - R(y));
  if (ahead.length) return ahead[0];
  // A small pool, everything recent or waiting to come back: the card shown longest ago.
  const rest = pool.filter((e) => ik(e) !== r.lastKey);
  return (rest.length ? rest : pool).sort((x, y) => (r.shownAt.get(ik(x)) ?? -1) - (r.shownAt.get(ik(y)) ?? -1))[0];
}

// ---------- your lists (2026-10-20, a spike: branch 2026-10-20-spike-custom-topics) ----------
// The user's idea: List, Cards and Reading show a topic, Everything (Cards and Reading only), or a
// list of your own, picked in the topic picker's My lists tab. Until then Cards held only the words
// you'd added with 🔁 (store.reviewWords) and Reading the topic's stories, which they found "a bit
// weird". A list is words you choose, in the order added: store.lists, [{ id, name, words: [cardKey…] }].
// The old 🔁 words became the list "My words" (migrateLists). store.reviewWords is left as it was,
// so master still has it if the spike is dropped.
// 🔁 (a topic's rows, the Dictionary, word search, the word dialog) adds to one list, the target
// (prefs.targetListId): the list last picked, made, or opened with Add words.

const listScopeId = (id) => `list:${id}`;
const getLists = () => loadStore().lists || [];
const listById = (id) => getLists().find((l) => l.id === id) || null;
const newListId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function migrateLists() {
  const store = loadStore();
  if (store.lists) return;
  const old = store.reviewWords || {};
  const words = Object.keys(old).sort((a, b) => old[a] - old[b]);
  store.lists = words.length ? [{ id: newListId(), name: 'My words', words }] : [];
  saveStore(store);
}

// Word lists and phrase lists (2026-11-22, the user's call: the picker's Words | Phrases | Stories,
// "so that phrases and word lists get separated out"): one store, a phrase list marked kind
// 'phrases'. A card's kind is a phrase's (isPhraseCard) or a word's; its bookmark adds to its own
// kind's target, so each kind has one (prefs.targetListId, prefs.phraseTargetId).
const listKind = (l) => (l?.kind === 'phrases' ? 'phrases' : 'words');
const listsOfKind = (kind) => getLists().filter((l) => listKind(l) === kind);
function keyKind(key) {
  const card = state.cardIndex.get(key)?.card;
  return card && isPhraseCard(card) ? 'phrases' : 'words';
}
const TARGET_PREF = { words: 'targetListId', phrases: 'phraseTargetId' };
const DEFAULT_LIST = { words: 'My words', phrases: 'My phrases' };
const kindNoun = (kind, n = 2) => (kind === 'phrases' ? (n === 1 ? 'phrase' : 'phrases') : (n === 1 ? 'word' : 'words'));

// Where a bookmark adds: its kind's target list, or the first of that kind; null with none yet (the
// first bookmark makes My words, or My phrases).
function targetList(kind = 'words') {
  const lists = listsOfKind(kind);
  return lists.find((l) => l.id === getPreferences()[TARGET_PREF[kind]]) || lists[0] || null;
}
const targetName = (kind = 'words') => targetList(kind)?.name || DEFAULT_LIST[kind];
const targetWords = (kind = 'words') => new Set(targetList(kind)?.words || []);
const setTarget = (id) => setPreferences({ [TARGET_PREF[listKind(listById(id))]]: id });

// Phrases out of word lists, into My phrases (the user's call, the same day), once, when phrase lists
// began; their order kept, progress untouched (it's per card).
function migratePhraseLists() {
  const store = loadStore();
  if (store.phraseListsMoved) return;
  store.phraseListsMoved = 1;
  const moved = [];
  for (const l of store.lists || []) {
    if (listKind(l) === 'phrases') continue;
    const keep = [];
    for (const k of l.words) (keyKind(k) === 'phrases' ? moved : keep).push(k);
    l.words = keep;
  }
  if (moved.length) {
    let list = store.lists.find((l) => listKind(l) === 'phrases' && l.name === DEFAULT_LIST.phrases);
    if (!list) store.lists.push(list = { id: newListId(), name: DEFAULT_LIST.phrases, words: [], kind: 'phrases' });
    for (const k of moved) if (!list.words.includes(k)) list.words.push(k);
  }
  saveStore(store);
}

// After a list changes: its scope is rebuilt, and whatever shows it is redrawn. The List page keeps
// its rows (state.listCards) until it's opened afresh, so a word taken out of the list it shows stays
// on screen with 🔁, to put back with a tap.
// Vocabulary's Phrases or Stories from your words redrawn: one put in your list there (its bookmark)
// counts as dealt with (phraseDone), so it leaves the list and its count (2026-11-30, the user's call).
function vocabListsChanged() {
  if (state.view === 'vocab' && (!state.vocabRun || state.vocabRun.dialog) && (state.vocabPhrases || state.vocabStories)) renderVocab();
}

function listsChanged(id) {
  scopeCache.delete(listScopeId(id));
  if (state.view === 'wordlist') renderWordlist();
  if (state.view === 'dictionary') renderDictionary();
  vocabListsChanged();
  renderDeckButton();
  syncReviewOnly();
  document.querySelectorAll('.row-review').forEach((b) => b.paint?.()); // the word dialog's, word search's
}

// Settings' order for your lists: every list's words again, and the page and Cards in the new order
// (syncReviewOnly rebuilds Cards' queue around the card shown; away from Cards, coming back does).
function listOrderChanged() {
  for (const id of scopeCache.keys()) if (id.startsWith('list:')) scopeCache.delete(id);
  if (currentScope()?.kind !== 'list') return;
  freshListCards();
  if (state.view === 'wordlist') renderWordlist();
  syncReviewOnly();
}

// When each entry went in or out of a list, and when it was renamed (2026-12-03, docs/backup.md): so
// merging two devices' copies keeps a word taken out on one, and the later name. `at` and `gone` are
// times by entry; `named` the last rename; `changed` the last change of any kind, against which a
// deletion elsewhere (store.listsGone) is weighed. Every change goes through changeList,
// changeStoryList or changeClfList, which call this.
function stampList(list, field, before, name) {
  const now = Date.now();
  const was = new Set(before);
  const is = new Set(list[field] || []);
  let changed = list.name !== name;
  for (const k of is) {
    if (was.has(k)) continue;
    (list.at ||= {})[k] = now;
    if (list.gone) delete list.gone[k];
    changed = true;
  }
  for (const k of was) {
    if (is.has(k)) continue;
    (list.gone ||= {})[k] = now;
    changed = true;
  }
  if (list.name !== name) list.named = now;
  if (changed) list.changed = now;
}
const listGone = (store, id) => { (store.listsGone ||= {})[id] = Date.now(); }; // a deleted list, for merging

function changeList(id, change) {
  const store = loadStore();
  const list = (store.lists ||= []).find((l) => l.id === id);
  if (!list) return null;
  const before = [...(list.words || [])];
  const name = list.name;
  change(list);
  stampList(list, 'words', before, name);
  saveStore(store);
  listsChanged(id);
  return list;
}

function createList(name, { target = true, kind = 'words' } = {}) {
  const store = loadStore();
  const list = { id: newListId(), name, words: [], ...(kind === 'phrases' ? { kind } : {}), changed: Date.now() };
  (store.lists ||= []).push(list);
  saveStore(store);
  if (target) setTarget(list.id);
  return list;
}

// Adds words to (on) or takes them out of their kind's target list, making My words (or My phrases)
// if there's no list yet. A list holds one kind: keys of the other are left out. Taking out keeps
// their progress. Returns the list's name, for the toast.
function setInTarget(keys, on, kind = keys.length ? keyKind(keys[0]) : 'words') {
  keys = keys.filter((k) => keyKind(k) === kind);
  const list = targetList(kind) || createList(DEFAULT_LIST[kind], { kind });
  // Adding words from a topic, a word taken out of the list is faded (renderWordlist), but not one
  // put in on this visit: in and out again, it's as it was (the user's call, 2026-10-21).
  if (addingFrom()) {
    const have = new Set(list.words);
    keys.forEach((k) => {
      if (on && !have.has(k) && !state.takenOut.has(k)) state.addedHere.add(k);
      if (!on && have.has(k) && !state.addedHere.has(k)) state.takenOut.add(k);
    });
  }
  changeList(list.id, (l) => {
    const have = new Set(l.words);
    if (on) l.words.push(...keys.filter((k) => !have.has(k)));
    else {
      const out = new Set(keys);
      l.words = l.words.filter((k) => !out.has(k));
    }
  });
  return list.name;
}

// 🔁 pressed: in or out of the target list, and the toast saying so.
// A word put back on its own list's page (its faded row, or its dialog over the page) says
// "Re-added", without Change (the user's call, 2026-10-20): it's going back where it was.
function toggleInTarget(key, thai, on) {
  const back = on && state.view === 'wordlist' && ((currentScope()?.id === listScopeId(targetList(keyKind(key))?.id)
    && state.listCards.some((c) => c.key === key)) || (addingFrom() && state.takenOut.has(key)));
  const name = setInTarget([key], on);
  if (back) toast(`✓ Re-added ${thai} to '${name}'`, { tone: 'good' });
  else if (on) toastAdded([key], thai);
  else toastRemoved([key], thai, name);
}

// A word's 🔁 (its rows, word search, the word dialog), in three states (the user's pick, 2026-10-20):
// ✓ in the target list; 🔁 with a dot in another of your lists; 🔁 in none. Its look comes from the
// lists each time it's painted, and listsChanged repaints those their page doesn't redraw (b.paint),
// so it's right after Change moves the word.
function reviewButton(key, thai, words = null) {
  const rv = document.createElement('button');
  rv.type = 'button';
  const kind = keyKind(key); // a phrase's goes to your phrase list (2026-11-22)
  rv.paint = (inList = targetWords(kind)) => {
    const added = inList.has(key);
    const others = added ? [] : listsOf(key);
    rv.className = 'row-review' + (added ? ' added' : others.length ? ' elsewhere' : '');
    rv.replaceChildren(reviewIcon(added));
    rv.title = added ? `Remove ${thai} from '${targetName(kind)}'`
      : `Add ${thai} to '${targetName(kind)}'` + (others.length ? ` (it's in ${listNames(others)})` : '');
    rv.setAttribute('aria-label', rv.title);
  };
  rv.paint(words || undefined);
  rv.addEventListener('click', () => toggleInTarget(key, thai, !targetWords(kind).has(key)));
  return rv;
}

// The toast after an add (🔁 or Add all), with Change (the user's request, 2026-10-20): it stays
// longer, and Change puts the words in another list instead (openMoveWords).
// While adding words to a list (Add words: its bar over a topic), they're going where you chose, so
// no Change (the user's call, 2026-10-20).
function toastAdded(keys, what) {
  const kind = keys.length ? keyKind(keys[0]) : 'words';
  const list = targetList(kind);
  // A word already in other lists says so (the same day), as its 🔁's dot did.
  const also = keys.length === 1 ? listsOf(keys[0]).filter((l) => l.id !== list.id) : [];
  toast(`✓ Added ${what} to '${list.name}'` + (also.length ? ` · also in ${listNames(also)}` : ''), { tone: 'good', action: addingFrom() ? null : { label: 'Change', fn: () => openMoveWords(keys, what, list.id, LIST_KINDS[kind]) } });
}

// The toast after taking words out (🔁's ✓, or Remove all), with Move (the user's request, 2026-11-01:
// a word meant for another list). Move opens Change's dialog with no list ticked (they're in none of
// them now), and a tap puts them in that one. While adding words to a list, no Move, as toastAdded.
function toastRemoved(keys, what, name) {
  const kind = keys.length ? keyKind(keys[0]) : 'words';
  toast(`Removed ${what} from '${name}'`, { action: addingFrom() ? null : { label: 'Move', fn: () => openMoveWords(keys, what, null, LIST_KINDS[kind]) } });
}

// Whether the List page shows a topic (or list) that words are being added from (Add words).
const addingFrom = () => !!state.addingTo && state.view === 'wordlist' && state.currentDeckId !== listScopeId(state.addingTo);

// The lists a word is in, in the order made.
function listsOf(key) {
  if (!listsOfCache) {
    listsOfCache = new Map();
    for (const l of getLists()) {
      for (const k of l.words) {
        if (!listsOfCache.has(k)) listsOfCache.set(k, []);
        listsOfCache.get(k).push(l);
      }
    }
  }
  return listsOfCache.get(key) || [];
}

// 'Food words', 'Food words' and 'Verbs', or "3 other lists".
function listNames(lists) {
  const q = lists.map((l) => `'${l.name}'`);
  return q.length <= 2 ? q.join(' and ') : `${q.length} other lists`;
}

// Change's dialog, "Put กิน in": your lists, the one they're in ticked, then ＋ New list. A tap on a
// list moves them and closes it (the user's pick, 2026-10-20: one tap for the usual one-off, rather
// than choosing then Done). "Add new words there too", above, makes that list the target too.
// fromId is null for words just taken out (toastRemoved's Move): nothing to take them out of.
// `kind`: word lists, or story lists (STORY_LISTS, 2026-11-22: a saved story's Change and Move).
const WORD_LISTS = {
  lists: () => listsOfKind('words'), change: (id, fn) => changeList(id, fn), create: (name, o) => createList(name, o),
  setTarget: (id) => setTarget(id), key: 'words', one: 'word', many: 'words', also: 'Add new words there too',
};
const PHRASE_LISTS = {
  lists: () => listsOfKind('phrases'), change: (id, fn) => changeList(id, fn), create: (name, o) => createList(name, { ...o, kind: 'phrases' }),
  setTarget: (id) => setTarget(id), key: 'words', one: 'phrase', many: 'phrases', also: 'Add new phrases there too',
};
const LIST_KINDS = { words: WORD_LISTS, phrases: PHRASE_LISTS };
function openMoveWords(keys, what, fromId, kind = WORD_LISTS) {
  state.moving = { lastFocus: document.activeElement };
  els.moveTitle.textContent = `Put ${what} in`;
  els.moveDefault.checked = false;
  els.moveDefault.closest('label').hidden = false; // openListChooser hides it
  els.moveDefaultLabel.textContent = kind.also;
  const rows = kind.lists().map((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'move-row';
    b.innerHTML = '<span class="move-name"></span><span class="move-tick" aria-hidden="true"></span><span class="move-count"></span>';
    b.querySelector('.move-name').textContent = l.name;
    if (l.id === fromId) {
      b.querySelector('.move-tick').textContent = '✓';
      b.setAttribute('aria-current', 'true');
    }
    const n = l[kind.key].length;
    b.querySelector('.move-count').textContent = `${n} ${n === 1 ? kind.one : kind.many}`;
    b.addEventListener('click', () => moveWordsTo(keys, what, fromId, l.id, kind));
    return b;
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'move-row move-new';
  add.textContent = '＋ New list';
  add.addEventListener('click', async () => {
    const always = els.moveDefault.checked;
    closeMoveWords();
    const name = await askListName('New list', '', 'Make list');
    if (!name) return;
    els.moveDefault.checked = always;
    moveWordsTo(keys, what, fromId, kind.create(name, { target: false }).id, kind);
  });
  els.moveLists.replaceChildren(...rows, add);
  els.moveModal.hidden = false;
  setModalOpen(true);
  (els.moveLists.querySelector('[aria-current]') || els.moveLists.firstChild).focus();
}

// The same dialog to choose a list, not move anything (2026-11-26, One by one's Change): `title`
// ("Add phrases to"), your lists of `kind` with `current` ticked, ＋ New list; a tap closes it and
// calls `pick(id)`. Without "Add new … there too": choosing is the point. `newName`, if given, asks a
// new list's name in its place (the confirm dialog's Change, whose own dialog askListName reuses).
function openListChooser({ title, kind, current, pick, newName = null, exclude = null }) {
  state.moving = { lastFocus: document.activeElement };
  els.moveTitle.textContent = title;
  els.moveDefault.checked = false;
  els.moveDefault.closest('label').hidden = true;
  const choose = (id) => {
    closeMoveWords();
    pick(id);
  };
  const rows = kind.lists().filter((l) => l.id !== exclude).map((l) => { // exclude: Move items' own list
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'move-row';
    b.innerHTML = '<span class="move-name"></span><span class="move-tick" aria-hidden="true"></span><span class="move-count"></span>';
    b.querySelector('.move-name').textContent = l.name;
    if (l.id === current) {
      b.querySelector('.move-tick').textContent = '✓';
      b.setAttribute('aria-current', 'true');
    }
    const n = l[kind.key].length;
    b.querySelector('.move-count').textContent = `${n} ${n === 1 ? kind.one : kind.many}`;
    b.addEventListener('click', () => choose(l.id));
    return b;
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'move-row move-new';
  add.textContent = '＋ New list';
  add.addEventListener('click', async () => {
    closeMoveWords();
    const name = await (newName || (() => askListName('New list', '', 'Make list')))();
    if (name) pick(kind.create(name, { target: false }).id);
  });
  els.moveLists.replaceChildren(...rows, add);
  els.moveModal.hidden = false;
  setModalOpen(true);
  (els.moveLists.querySelector('[aria-current]') || els.moveLists.firstChild).focus();
}

function closeMoveWords() {
  const m = state.moving;
  if (!m) return;
  state.moving = null;
  els.moveModal.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])')); // the word dialog or picker may be under it
  m.lastFocus?.focus?.();
}

function moveWordsTo(keys, what, fromId, toId, kind = WORD_LISTS) {
  const always = els.moveDefault.checked;
  closeMoveWords();
  if (always) {
    kind.setTarget(toId);
    if (kind !== STORY_LISTS && state.addingTo) state.addingTo = toId; // adding from a topic: its bar names the new list
  }
  if (toId === fromId) {
    if (always) kind.change(toId, () => {}); // repainted for the new target
    return;
  }
  const out = new Set(keys);
  if (fromId) kind.change(fromId, (l) => { l[kind.key] = l[kind.key].filter((k) => !out.has(k)); });
  const to = kind.change(toId, (l) => {
    const have = new Set(l[kind.key]);
    l[kind.key].push(...keys.filter((k) => !have.has(k)));
  });
  toast(`✓ Moved ${what} to '${to.name}'`, { tone: 'good', action: { label: 'Change', fn: () => openMoveWords(keys, what, toId, kind) } });
}

// A list's name, asked in the confirm dialog's text box. Resolves the trimmed name, or null.
async function askListName(title, value = '', confirmLabel = 'Save') {
  const ok = await confirmDialog({ title, confirmLabel, input: { value, placeholder: 'Name, e.g. Food words' } });
  const name = els.confirmInput.value.trim();
  return ok && name ? name.slice(0, 60) : null;
}

async function renameList(id) {
  const list = listById(id);
  if (!list) return;
  const name = await askListName('Rename list', list.name);
  if (!name || name === list.name) return;
  changeList(id, (l) => { l.name = name; });
}

async function deleteList(id) {
  const list = listById(id);
  if (!list) return;
  const kind = listKind(list);
  const n = list.words.length;
  const ok = await confirmDialog({
    title: `Delete '${list.name}'?`,
    message: `${n ? `Its ${n} ${kindNoun(kind, n)} stay in their topics, and your progress on them is kept.` : `It has no ${kindNoun(kind)}.`}`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  store.lists = (store.lists || []).filter((l) => l.id !== id);
  listGone(store, id);
  saveStore(store);
  scopeCache.delete(listScopeId(id));
  const next = store.lists.find((l) => listKind(l) === kind) || null; // the next of its kind
  if (getPreferences()[TARGET_PREF[kind]] === id) setPreferences({ [TARGET_PREF[kind]]: next?.id || null });
  if (state.addingTo === id) state.addingTo = null;
  // Showing it: the next list of its kind, or the first topic of its kind.
  if (state.currentDeckId === listScopeId(id)) {
    selectDeck(next ? listScopeId(next.id) : state.decks.find((d) => !d.passage && !!d.phrases === (kind === 'phrases')).id);
    window.scrollTo(0, 0); // the new choice at its top, as the picker's (pickScope; the user's call, 2026-10-26)
  }
  toast(`Deleted '${list.name}'`);
}

// The List page's Add words: the picker, to choose a topic or another list to add from, then One by
// one over this list (sortIntoList). Till 2026-11-27 the choice showed on the List page, its words'
// 🔁 adding to this list, with a bar over the page saying so and Done to come back (renderWordlist;
// doneAdding and the bar stay for a word search's hit, showWordInTopic).
function openAddWords(id) {
  setTarget(id);
  if (state.view !== 'wordlist') setView('wordlist');
  openDeckPicker({ addTo: id });
}

function doneAdding() {
  const id = state.addingTo;
  state.addingTo = null;
  if (id && listById(id)) {
    selectDeck(listScopeId(id));
    window.scrollTo(0, 0); // back to the list at its top, not where the topic was scrolled to (2026-10-26)
  } else renderWordlist();
}

// ---------- your story lists (2026-11-22) ----------
// The user's request: stories saved to lists of your own ("several, like word lists"). At first on
// Read only, with a Topic | My Stories switch; the same day, the user's call, in the topic picker
// instead (Topics | My Words | My Stories), a choice for List, Cards and Read as a word list is
// (resolveStoriesScope). As word lists are: store.storyLists, [{ id, name, stories: [story id…] }] in
// the order saved (shown newest first); a story's bookmark (storySaveButton) saves to one, the target
// (prefs.storyTargetId: the list last picked, made, or chosen with Change's "Save new stories there
// too"), its toast offering Change or Move (openMoveWords with STORY_LISTS). A story gone from the
// data is left out quietly.

const getStoryLists = () => loadStore().storyLists || [];
const storyListById = (id) => getStoryLists().find((l) => l.id === id) || null;
function storyTarget() {
  const lists = getStoryLists();
  return lists.find((l) => l.id === getPreferences().storyTargetId) || lists[0] || null;
}
const setStoryTarget = (id) => setPreferences({ storyTargetId: id });
const storyById = (id) => state.decks.find((d) => d.id === id && d.passage) || null;

function createStoryList(name, { target = true } = {}) {
  const store = loadStore();
  const list = { id: newListId(), name, stories: [], changed: Date.now() };
  (store.storyLists ||= []).push(list);
  saveStore(store);
  if (target) setStoryTarget(list.id);
  return list;
}

function changeStoryList(id, change) {
  const store = loadStore();
  const list = (store.storyLists ||= []).find((l) => l.id === id);
  if (!list) return null;
  const before = [...(list.stories || [])];
  const name = list.name;
  change(list);
  stampList(list, 'stories', before, name);
  saveStore(store);
  storyListsChanged();
  return list;
}

const STORY_LISTS = {
  lists: getStoryLists, change: changeStoryList, create: createStoryList, setTarget: setStoryTarget,
  key: 'stories', one: 'story', many: 'stories', also: 'Save new stories there too',
};

// After a change: the lists' scopes rebuilt, the bookmarks repainted, the topic button. Read isn't redrawn, so a story read aloud carries on, and one taken out
// of the list shown stays there, faded, to save again with a tap (as a word taken out of its list's
// page does); it's gone the next time the list is drawn.
function storyListsChanged() {
  for (const id of scopeCache.keys()) if (id.startsWith('stories:')) scopeCache.delete(id);
  document.querySelectorAll('.story-save').forEach((b) => b.paint?.());
  vocabListsChanged();
  const scope = currentScope();
  renderDeckButton();
  if (scope?.kind !== 'stories') return;
  const list = storyListById(scope.id.slice(8));
  const shown = [...els.readingList.querySelectorAll('.reading-entry')];
  // One saved to the list on show (from the picker's search, or a story opened from elsewhere) is drawn
  // in at once (2026-12-02, the user: bookmarked into My Stories, "when I closed the story dialog it was
  // not in my stories"); a redraw drops the faded ones too, which is fine then.
  if (list && state.view === 'reading' && list.stories.some((id) => !shown.some((e) => e.dataset.id === id))) {
    renderReadingList();
    return;
  }
  shown.forEach((e) => e.classList.toggle('unsaved', !!list && !list.stories.includes(e.dataset.id)));
}

// A list's stories, newest saved first, those still in the data.
const savedStories = (l) => [...l.stories].reverse().map(storyById).filter(Boolean);

// The story lists a story is in.
const storyListsOf = (id) => getStoryLists().filter((l) => l.stories.includes(id));

// A story's bookmark, in three states as a word's 🔁 is: filled in the target list; an outline with a
// dot in another of your lists; an outline in none.
function storySaveButton(d) {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(lineIcon('bookmark-icon', '0 0 24 24', PAGE_ICONS.mylist));
  b.paint = () => {
    const target = storyTarget();
    const saved = !!target?.stories.includes(d.id);
    const others = saved ? [] : storyListsOf(d.id);
    b.className = 'story-save' + (saved ? ' saved' : others.length ? ' elsewhere' : '');
    b.title = saved ? `Remove "${d.name}" from '${target.name}'`
      : `Save "${d.name}" to '${target?.name || 'My stories'}'` + (others.length ? ` (it's in ${listNames(others)})` : '');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(saved));
  };
  b.paint();
  b.addEventListener('click', () => toggleStorySaved(d, !storyTarget()?.stories.includes(d.id)));
  return b;
}

// Saved to the target list (making My stories with none yet), or taken out of it, and a toast saying
// so: Change to put it in another list instead, Move to put it back in one. One put back in the list
// on show (its faded row) says "Re-added", without Change, as a word's does.
function toggleStorySaved(d, on) {
  const list = storyTarget() || createStoryList('My stories');
  changeStoryList(list.id, (l) => {
    if (on && !l.stories.includes(d.id)) l.stories.push(d.id);
    if (!on) l.stories = l.stories.filter((x) => x !== d.id);
  });
  const what = `"${d.name}"`;
  if (on && state.view === 'reading' && state.currentDeckId === storiesScopeId(list.id)) toast(`✓ Re-added ${what} to '${list.name}'`, { tone: 'good' });
  else if (on) toast(`✓ Saved ${what} to '${list.name}'`, { tone: 'good', action: { label: 'Change', fn: () => openMoveWords([d.id], what, list.id, STORY_LISTS) } });
  else toast(`Removed ${what} from '${list.name}'`, { action: { label: 'Move', fn: () => openMoveWords([d.id], what, null, STORY_LISTS) } });
}

async function renameStoryList(id) {
  const list = storyListById(id);
  if (!list) return;
  const name = await askListName('Rename list', list.name);
  if (!name || name === list.name) return;
  changeStoryList(id, (l) => { l.name = name; });
  if (state.view === 'reading') renderReadingList(); // its name on Read's actions and empty line
}

async function deleteStoryList(id) {
  const list = storyListById(id);
  if (!list) return;
  const n = savedStories(list).length;
  const ok = await confirmDialog({
    title: `Delete '${list.name}'?`,
    message: n ? `Its ${n} ${n === 1 ? 'story stays' : 'stories stay'} on Read, under their topics, and your progress on the words is kept.` : 'It has no stories.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  store.storyLists = (store.storyLists || []).filter((l) => l.id !== id);
  listGone(store, id);
  saveStore(store);
  if (getPreferences().storyTargetId === id) setStoryTarget(store.storyLists[0]?.id || null);
  for (const k of [...scopeCache.keys()]) if (k.startsWith('stories:')) scopeCache.delete(k);
  // Showing it: the next story list, or the first topic, as a word list's Delete does.
  if (state.currentDeckId === storiesScopeId(id)) {
    if (storyRunOn()) stopReadStories();
    selectDeck(store.storyLists[0] ? storiesScopeId(store.storyLists[0].id) : state.kindScopes.words || state.decks.find((d) => !d.passage && !d.phrases).id);
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.story-save').forEach((b) => b.paint?.());
  toast(`Deleted '${list.name}'`);
}

// Sets el's text, drawing each → as the SVG arrow (.arrow-icon), since the → glyph sits low in
// some fonts. `caps` centres the arrow on capitals (EN→TH) rather than lowercase letters.
function textWithArrows(el, text, { caps = false } = {}) {
  el.replaceChildren();
  appendWithArrows(el, text, caps);
  return el;
}

function appendWithArrows(el, text, caps = false) {
  text.split(/\s*→\s*/).forEach((part, i) => {
    if (i) el.append(lineIcon('arrow-icon' + (caps ? ' caps' : ''), '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4', 'to'));
    el.append(part);
  });
}

// Thai in notes and topic paragraphs is tap-to-play (2026-10-08): the 576 notes with an example
// like ยิ่งเร็วยิ่งดี = the sooner the better could be read but not heard. A run of Thai words is
// playable if it has a consonant, doesn't start with a vowel or tone mark (a spelling note's –ือ),
// and isn't a list of letters (ด ต ถ ท ธ …). tools/gen_audio.py records the same runs, keyed
// under 'th' like a card's Thai; keep playableThai() and its playable_thai() in step.
const THAI_RUN = /([\u0E01-\u0E5B]+(?:[ \u00A0]+[\u0E01-\u0E5B]+)*)/;

function playableThai(run) {
  if (!/[\u0E01-\u0E2E]/.test(run) || /^[\u0E30-\u0E3A\u0E45-\u0E4E]/.test(run)) return false;
  const words = run.split(/[ \u00A0]+/);
  return !(words.length >= 3 && words.every((w) => w.length <= 2));
}

// Fills el with text whose playable Thai runs are tap targets (.say); → is drawn as the arrow.
// A card's note on its back; a classifier's on Classifiers' Flashcards is its first three examples
// (ครูสามคน three teachers · …), as the Alphabet's letter has its picture.
function cardNote(c) {
  if (state.section === 'classifiers' && clfData) {
    const k = clfData.classifiers.find((x) => x.card === cardKey(c));
    if (k) return k.nouns.slice(0, 3).map((n) => `${n.phrase} ${n.phraseEnglish}`).join(' · ');
  }
  return c.note || '';
}

function noteText(el, text) {
  el.replaceChildren();
  appendNoteText(el, text);
  return el;
}

function appendNoteText(el, text) {
  text.split(THAI_RUN).forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 0 || !playableThai(part)) {
      appendWithArrows(el, part);
      return;
    }
    const say = document.createElement('span');
    say.className = 'say';
    say.textContent = part;
    say.tabIndex = 0;
    say.setAttribute('role', 'button');
    say.title = `Play ${part}`;
    const play = (e) => {
      e.stopPropagation(); // not a card flip
      e.preventDefault();
      stopAudio();
      say.classList.add('playing');
      speakAndWait(part, 'th').finally(() => say.classList.remove('playing'));
    };
    say.addEventListener('click', play);
    say.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') play(e); });
    el.append(say);
  });
}

// A line icon: an SVG path stroked in the text colour (styled by `cls`). With a `label` screen
// readers read it; without, they skip it.
function lineIcon(cls, viewBox, d, label = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('viewBox', viewBox);
  if (label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
  } else {
    svg.setAttribute('aria-hidden', 'true');
  }
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

// The "spell it aloud" icon: ก with sound waves (the card back has the same markup in index.html).
function spellIcon() {
  const icon = document.createElement('span');
  icon.className = 'spell-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.append('ก', lineIcon('spell-waves', '0 0 10 24', 'M2 9.5a3.5 3.5 0 0 1 0 5M5 6.5a7.5 7.5 0 0 1 0 11'));
  return icon;
}

// The "add to Review" icon: Home's 🔁 as a line icon, so it matches the muted controls around it.
// The play-sound icon: a speaker in the text colour, like the app's other line icons (the 🔊 emoji
// it replaced, 2026-10-08, came in each device's own colours: blue on some). Its two sound waves
// are separate paths, so they can pulse while the word plays (markSpeakers); a cross takes their
// place when muted (applyMute). index.html has the same SVG inline.
const SPEAKER_PATHS = ['M11 5 6 9H3v6h3l5 4z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M18.5 5.5a9.5 9.5 0 0 1 0 13', 'M16 9l6 6M22 9l-6 6'];

// Read all's icon in a list's or a Stories topic's buttons: the speaker the bar's Read all has (two
// waves; it had one, drawn apart, till the user spotted it, 2026-11-27), sized as its neighbours'.
function readAllIcon() {
  const svg = speakerIcon();
  svg.classList.add('list-action-icon');
  return svg;
}

function speakerIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'speaker-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  SPEAKER_PATHS.forEach((d, i) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    if (i) path.setAttribute('class', i < 3 ? `wave wave${i}` : 'mute-x');
    svg.append(path);
  });
  return svg;
}
// The pages' line icons: the phone's tab bar, the home cards and the topic button (a topic: Topics'
// list; a category or Everything: a folder; one of your lists: a bookmark). index.html has the same paths inline.
const PAGE_ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  topics: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  flashcards: 'M5 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM7 3h12a2 2 0 0 1 2 2v12',
  reading: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  dictionary: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  group: 'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z',
  alphabet: 'M7 20V10a5 5 0 0 1 10 0v10M7 11.5c-1.4-.2-2.3-1.2-2-2.6',
  tones: 'M3 20h18M4 15c4 2.5 7 1.5 9-2s4-7 7-8', // a rising pitch curve on a line: More's Tones row (2026-12-14)
  mylist: 'M6 3h12v18l-6-4.5L6 21z', // a bookmark: one of your lists (2026-10-20)
  phrases: 'M20.5 11.5a8.5 8.5 0 0 1-12.75 7.36L3.5 20.5l.5-6.1A8.5 8.5 0 1 1 20.5 11.5zM8.5 10h7M8.5 13.5h4.5', // a speech bubble: Phrases (2026-11-22)
  classifiers: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6M14 17h6',
  typing: 'M4.5 6h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 14h.01M18 14h.01M9 14h6', // More's Typing row (2026-12-10) // three boxes and a +, as More's row (2026-11-29)
};
// Adding to a list: a bookmark (2026-11-22, the user's call: the story bookmark "for letter/words/
// phrases too, everything instead of the (=) icon which looks more like reload"; it was Home's 🔁 as
// two arrows). `filled` when the word's in the list (it was a ✓), as a saved story's is.
// The vocabulary panel's buttons each have an icon (2026-11-28, the user's call: "all buttons should have
// icons here too"): go through again (an arrow round, with a cross for the ones you didn't know),
// Select into list and Add all to list the bookmark, as those buttons have elsewhere in the app (the
// user's call, the same day: a card stack and a bookmark-plus at first), take off the page (a circled
// minus), stop (a square), and the row's Start / Continue (play) or See (an eye).
const VOCAB_ICONS = {
  unknown: 'M3 12a9 9 0 1 0 2.64-6.36L3 8.3M3 3v5.3h5.3M9.8 9.8l4.4 4.4M14.2 9.8l-4.4 4.4',
  all: 'M3 12a9 9 0 1 0 2.64-6.36L3 8.3M3 3v5.3h5.3',
  sort: PAGE_ICONS.mylist,
  addAll: PAGE_ICONS.mylist,
  remove: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8',
  stop: 'M7 7h10v10H7z',
  play: 'M8 5v14l11-7z',
  see: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
};
const vocabIcon = (name) => lineIcon(`review-icon vocab-icon${name === 'play' ? ' filled' : ''}`, '0 0 24 24', VOCAB_ICONS[name]); // play solid, as a media control's
const reviewIcon = (filled = false) => lineIcon('review-icon' + (filled ? ' filled' : ''), '0 0 24 24', PAGE_ICONS.mylist);

// A toast: a short message at the bottom of the screen that fades out after `ms`. A new one
// replaces any still showing.
let toastTimer = null;
// With `action` ({ label, fn }), a button at its end (Change, 2026-10-20): it then stays at least
// TOAST_ACTION_MS, and while a finger, the mouse or focus is on it.
const TOAST_ACTION_MS = 5000;
let toastMs = 0;
function toast(message, { ms = 2000, tone = '', action = null } = {}) {
  const el = els.toast;
  // A leading ✓ stands apart, centred beside the message, which can wrap to two lines (the user's
  // call, 2026-10-20: it sat at the start of the first line).
  const [, tick, text] = message.match(/^(✓\s+)?([\s\S]*)$/);
  const parts = [Object.assign(document.createElement('span'), { className: 'toast-msg', textContent: text })];
  if (tick) parts.unshift(Object.assign(document.createElement('span'), { className: 'toast-tick', textContent: '✓' }));
  if (action) {
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'toast-action', textContent: action.label });
    btn.addEventListener('click', () => {
      hideToast();
      action.fn();
    });
    parts.push(btn);
  }
  el.replaceChildren(...parts);
  el.className = 'toast' + (tone ? ` ${tone}` : '') + (action ? ' has-action' : '');
  el.hidden = false;
  void el.offsetWidth; // restart the fade-in
  el.classList.add('show');
  toastMs = action ? Math.max(ms, TOAST_ACTION_MS) : ms;
  timeToast();
}

function timeToast() {
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, toastMs);
}

function hideToast() {
  clearTimeout(toastTimer);
  els.toast.classList.remove('show');
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 250); // after the fade-out
}

// Held: a toast with a button waits while it's touched, hovered or focused, then has its time again.
function holdToast(held) {
  if (!els.toast.classList.contains('has-action') || !els.toast.classList.contains('show')) return;
  if (held) clearTimeout(toastTimer);
  else timeToast();
}

// A confirm dialog. Resolves true for the confirm button, false for Cancel, the backdrop or
// Escape. `message` can hold \n line breaks. `danger` (for what can't be undone) makes the
// confirm button red and starts focus on Cancel, so Enter doesn't confirm. With `setting` (a boolean setting, true = ask; listed under Settings →
// Wordlists, beside the buttons they confirm), it offers "Don't ask again", which turns the setting off when confirming; while
// it's off, it resolves true straight away without showing anything.
// With `input` ({ value, placeholder }), a text box under the message (a list's name, 2026-10-20),
// focused, Enter confirming; the caller reads els.confirmInput.
// With `change` ({ kind, text }), an add to your word or phrase list: Change beside the title opens the
// lists dialog (openListChooser) to pick another, which becomes your list of that kind (setTarget), and
// the dialog's title, message and button are made again by text() (the user's call, 2026-11-26: Add
// all's "Add to 'xxx'?" "should have the 'change' button to allow selecting a different list"). The
// caller works out what to add once confirmed, from the list then chosen. With ＋ New list too (the
// user's call, 2026-11-28: "I should have the option in the list selecter to create a new list"; it
// was left out till then): its name is asked in this same dialog (askListName), so this one steps
// aside (its promise kept, Don't ask again's tick too), then comes back with the new list chosen.
// alt: { label }, a second way on, beside OK (it resolves 'alt'); check: { label, checked }, a tick
// box of the dialog's own. With either, it resolves { choice: true | 'alt' | false, checked } (Load a
// backup, 2026-12-03); without, true or false as ever.
function confirmDialog({ title, message = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, input = null, change = null, alt = null, check = null }) {
  if (state.confirm) closeConfirm(false);
  const paint = (t) => {
    els.confirmTitle.textContent = t.title;
    els.confirmMessage.textContent = t.message || '';
    els.confirmMessage.hidden = !t.message;
    els.confirmOk.textContent = t.confirmLabel || 'OK';
  };
  const show = () => {
    els.confirmInput.hidden = !input;
    els.confirmInput.value = input?.value || '';
    els.confirmInput.placeholder = input?.placeholder || '';
    paint(change ? change.text() : { title, message, confirmLabel });
    els.confirmChange.hidden = !change;
    els.confirmChange.onclick = change && openChange;
    els.confirmOk.classList.toggle('danger', danger);
    els.confirmCancel.textContent = cancelLabel;
    els.confirmAlt.hidden = !alt;
    els.confirmAlt.textContent = alt?.label || '';
    els.confirmCheckRow.hidden = !check;
    els.confirmCheckLabel.textContent = check?.label || '';
    els.confirmModal.hidden = false;
    setModalOpen(true);
  };
  const newName = async () => { // this dialog aside while askListName has it
    const held = state.confirm;
    state.confirm = null;
    const name = await askListName('New list', '', 'Make list');
    state.confirm = held;
    show();
    if (!name) els.confirmChange.focus({ preventScroll: true });
    return name;
  };
  const openChange = () => openListChooser({
    title: `Add ${change.kind === 'stories' || change.kind === 'clf' ? listKindsOf(change.kind).many : kindNoun(change.kind)} to`, kind: listKindsOf(change.kind), current: ofTarget(change.kind)?.id, newName,
    pick: (id) => {
      ofSetTarget(change.kind, id);
      paint(change.text());
      if (state.view === 'wordlist') renderWordlist(); // the buttons under it name the list (Add all to …)
      else if (state.view === 'vocab') renderVocab();
      else if (state.view === 'reading') renderReadingList(); // Stories' Add all (2026-11-27)
      els.confirmChange.focus({ preventScroll: true });
    },
  });
  show();
  els.confirmCheck.checked = !!check?.checked;
  return new Promise((resolve) => {
    state.confirm = { resolve, rich: !!(alt || check), lastFocus: document.activeElement };
    (input ? els.confirmInput : danger ? els.confirmCancel : els.confirmOk).focus();
    if (input) els.confirmInput.select();
  });
}

function closeConfirm(ok) {
  const c = state.confirm;
  if (!c) return;
  state.confirm = null;
  els.confirmModal.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])')); // another dialog may be under it
  c.lastFocus?.focus?.();
  c.resolve(c.rich ? { choice: ok, checked: els.confirmCheck.checked } : ok);
}


// Review mode (Flashcards → Review, since 2026-10-08; it was the Review tab): the card, while the
// stream runs. With none of the scope's words in Review, Flashcards' empty message shows instead
// (renderReviewOnly).
function renderToday() {
  if (!state.cardIndex.size) return; // decks not loaded yet
  const was = els.review.hidden;
  els.review.hidden = !state.review;
  // Shown only now (a stream started on coming to Cards in Recall: enterReview's presentEntry fitted
  // it while hidden): sized now (2026-10-16, the user's report: after a reload, or once a stream had
  // ended, the card kept the stylesheet's height, its foot too low, until a mode switch).
  if (was && !els.review.hidden && state.view === 'flashcards') fitCardText();
}

// The next card in the stream. With no words left (all taken out of Review), the stream stops and
// Flashcards' empty message shows.
function nextEntry() {
  const r = state.review;
  const e = r && pickReviewEntry(r);
  if (!e) {
    leaveReviewSession();
    renderToday();
    return;
  }
  const key = itemKeyOf(e.key, e.dir);
  r.count += 1;
  r.shownAt.set(key, r.count);
  r.lastKey = key;
  r.sinceNew = e.it ? r.sinceNew + 1 : 0;
  r.current = e;
  presentEntry();
}

function presentEntry() {
  const r = state.review;
  const e = r.current;
  const { card } = state.cardIndex.get(e.key);
  const thaiFirst = e.dir !== 'en-th'; // Thai → English, or Listen → English
  const listen = e.dir === 'listen';
  r.revealed = false;
  r.answered = false;
  // Back to the front before the new card's text goes in, without the turn (it would show the new
  // answer for half of it).
  setReviewFlipped(false, { instant: true });

  // Listen → English: the sound only, the word's waveform, as on Flashcards' card. (Until
  // 2026-10-08 Settings → Recall → Show Thai script made Thai → English audio only, with an eye
  // button to show the script; Listen replaced both.)
  if (listen) els.reviewPrompt.replaceChildren(listenButton(cardSay(card)));
  else els.reviewPrompt.textContent = thaiFirst ? card.thai : card.english;
  els.reviewPrompt.className = 'review-prompt thai' + (thaiFirst ? '' : ' front-en');
  // The back, as Flashcards' (renderCard): Thai → English repeats the Thai at the English's size,
  // then the transliteration, the answer, the note and the spelling.
  els.reviewBackThai.textContent = thaiFirst ? card.thai : '';
  els.reviewBackThai.hidden = !thaiFirst;
  els.reviewMain.textContent = thaiFirst ? card.english : card.thai;
  els.reviewMain.className = 'english' + (thaiFirst ? '' : ' back-th');
  els.reviewTranslit.textContent = card.translit;
  noteText(els.reviewNote, cardNote(card));
  showPic(els.reviewPic, card);
  // The spelling is only spoken (its written line on the back went on 2026-10-09, the user's call).
  const groups = spellingFor(card);
  // Spell it aloud: on the front only when it shows the Thai (as on Flashcards' card).
  els.reviewSpell.hidden = !thaiFirst || !groups;
  els.reviewSpellBack.hidden = !groups;
  els.reviewGrades.hidden = true;
  // Every item is recall, new ones too (the user's call, 2026-10-07): recognition is Flashcards' job.
  // The ⟳ is yellow until the card's turned: the next thing to do (Show's job until 2026-10-08).
  els.reviewFlip.classList.add('reveal');
  // English → Thai: no audio until the answer is shown, or it would give the answer away.
  els.reviewSpeak.hidden = !thaiFirst;
  renderAutoBadges();
  fitCardText(); // sizes the card too
  if (thaiFirst && autoPlayOn()) speak(cardSay(card));
}

// Review's card turns like Flashcards' (.card.flipped). Before Show it only turns to the answer
// (revealAnswer); after, a tap turns it either way.
function setReviewFlipped(flipped, { instant = false } = {}) {
  const r = state.review;
  stopSpellingOnTurn(!!r && r.flipped !== flipped);
  if (r) r.flipped = flipped;
  if (instant) els.reviewCard.classList.add('no-anim');
  els.reviewCard.classList.toggle('flipped', flipped);
  if (instant) {
    void els.reviewCard.offsetWidth; // apply the new side before the transition comes back
    els.reviewCard.classList.remove('no-anim');
  }
}

// Listen → English's front: the word's waveform, drawn from its recording (the user's idea,
// 2026-10-08; a big 🔊 before). It lights up as the word plays, and a tap plays it again (it plays
// by itself as the card appears). It's a button, so a tap on it never turns the card. Until the
// clip is decoded, or for a word with no recording, it shows a soft generic shape.
const WAVE_BARS = 30;
const WAVE_PLACEHOLDER = Array.from({ length: WAVE_BARS }, (_, i) => 0.18 + 0.22 * Math.sin((Math.PI * (i + 0.5)) / WAVE_BARS));

function listenButton(thai, { play = () => speak(thai), plain = false } = {}) { // plain: no shape, and it doesn't light by its clip
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'listen-btn listen-wave';
  b.title = 'Play it again';
  b.setAttribute('aria-label', b.title);
  for (const h of WAVE_PLACEHOLDER) {
    const bar = document.createElement('i');
    bar.style.setProperty('--h', h.toFixed(3));
    b.append(bar);
  }
  const url = plain ? null : sampleUrl(thai, 'th');
  if (url) {
    b.dataset.url = url;
    waveformOf(url).then((wave) => {
      if (!wave) return;
      b.wave = wave;
      wave.peaks.forEach((h, i) => b.children[i].style.setProperty('--h', h.toFixed(3)));
    });
  }
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    play();
  });
  return b;
}

// A clip's shape: WAVE_BARS loudness levels (0–1) across the speech, with the silence edge-tts pads
// every clip with trimmed off, and where the speech starts and ends (seconds), so the bars light up
// in step. `tail` is when the voice has really stopped (a gentler threshold, so a soft ending counts,
// plus a little): the clip's last second or so is silence, and from `tail` it no longer looks like
// it's playing (tickPlayback). Cached per clip (waveInfo once decoded); null if it can't be fetched
// or decoded.
const waveforms = new Map();
const waveInfo = new Map();
const TAIL_MARGIN = 0.12;

function waveformOf(url) {
  if (!waveforms.has(url)) {
    waveforms.set(url, (async () => {
      const res = await fetch(sampleCache.get(url) || url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const audio = await new Promise((resolve, reject) => new Ctx(1, 1, 44100).decodeAudioData(buf, resolve, reject));
      const data = audio.getChannelData(0);
      let max = 0;
      for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
      if (!max) return null;
      const quiet = max * 0.04;
      let a = 0;
      let z = data.length - 1;
      while (a < z && Math.abs(data[a]) < quiet) a++;
      while (z > a && Math.abs(data[z]) < quiet) z--;
      let y = data.length - 1;
      while (y > z && Math.abs(data[y]) < max * 0.01) y--;
      const levels = [];
      const step = (z - a + 1) / WAVE_BARS;
      for (let k = 0; k < WAVE_BARS; k++) {
        let sum = 0;
        let n = 0;
        for (let i = Math.floor(a + k * step); i < Math.floor(a + (k + 1) * step); i++, n++) sum += data[i] * data[i];
        levels.push(Math.sqrt(sum / Math.max(1, n)));
      }
      const top = Math.max(...levels) || 1;
      return {
        peaks: levels.map((v) => 0.08 + 0.92 * (v / top) ** 0.7),
        start: a / audio.sampleRate,
        end: (z + 1) / audio.sampleRate,
        tail: (y + 1) / audio.sampleRate + TAIL_MARGIN,
      };
    })().catch(() => null).then((wave) => {
      waveInfo.set(url, wave);
      return wave;
    }));
  }
  return waveforms.get(url);
}

// While a clip plays, any waveform of it on screen lights up to where the voice has got to. Once
// the voice has stopped (its `tail`), the rest of the clip is silence, so the speakers and waveform
// go back to rest as if it had ended (2026-10-08: the user saw them stay lit about a second after
// สวัสดีครับ). The audio itself still runs to the end, so Read all's pacing is unchanged.
let playingUrl = null;
let speechOver = false;

function tickPlayback() {
  const playing = !!playingUrl && !sampleAudio.paused;
  const t = sampleAudio.currentTime;
  const over = playing && t >= (waveInfo.get(playingUrl)?.tail ?? Infinity);
  lightSpokenWord(playing && !over, t);
  if (over && speakingText !== null && !speechOver) {
    speechOver = true;
    markSpeakers();
  }
  for (const w of document.querySelectorAll('.listen-wave')) {
    let lit = 0;
    if (playing && !over && w.dataset.url === playingUrl) {
      const { start = 0, end = sampleAudio.duration || 1 } = w.wave || {};
      lit = Math.round(clamp((t - start) / Math.max(0.05, end - start), 0, 1) * WAVE_BARS);
    }
    [...w.children].forEach((bar, i) => bar.classList.toggle('on', i < lit));
  }
  if (playing && !over) requestAnimationFrame(tickPlayback);
}

// Reading: the word being said lights up in its line as a sentence plays, from its own speaker,
// a story's Read (2026-10-12, the user's request; Read all too, till 2026-11-22). The timings are the voice's own
// (data/audio/timings.json, made by tools/word_timings.py): its words are finer than the passage's
// (ผู้ก่อการร้าย comes as ผู้ ก่อ การ ร้าย), and each lights the passage word it falls in, from the
// moment it starts until the next one does. A sentence without timings plays unlit.
let wordTimings = null;  // sentence -> [c, start ms, end ms, …], once loaded (loadWordTimings)
let litWord = null;

async function loadWordTimings() {
  if (wordTimings) return;
  wordTimings = {};
  try {
    const res = await fetch('data/audio/timings.json', { cache: 'no-cache' });
    if (res.ok) wordTimings = (await res.json()).words || {};
  } catch {
    // offline and never cached: sentences play unlit
  }
}

function lightSpokenWord(playing, t) {
  let span = null;
  const times = playing && speakingText !== null && wordTimings?.[speakingText];
  if (times?.length) {
    const ms = t * 1000;
    let c = -1;
    for (let i = 0; i < times.length && times[i + 1] <= ms; i += 3) c = times[i];
    if (c >= 0) {
      // Read's lines, or the word dialog's (contextSection).
      const row = [...els.readerLines.children, ...els.wordModalBody.querySelectorAll('.ctx-line')].find((r) => r.dataset.say === speakingText);
      span = row ? [...row.querySelectorAll('[data-c0]')].find((x) => +x.dataset.c0 <= c && c < +x.dataset.c1) ?? null : null;
    }
  }
  if (span === litWord) return;
  litWord?.classList.remove('speaking');
  span?.classList.add('speaking');
  litWord = span;
}

function revealAnswer() {
  const r = state.review;
  if (!r || r.revealed) return;
  const e = r.current;
  r.revealed = true;
  setReviewFlipped(true);
  els.reviewFlip.classList.remove('reveal');
  els.reviewSpeak.hidden = false;
  els.reviewSpell.hidden = !spellingFor(state.cardIndex.get(e.key).card);
  renderAutoBadges(); // the front's speaker (and its A) shows now
  if (speakingSide(e.dir, true) && autoPlayOn()) speak(cardSay(state.cardIndex.get(e.key).card));
  els.reviewGrades.hidden = false;
}

// After the answer's been shown, ⟳ or a tap turns the card either way, saying the Thai when it
// turns to the side that speaks (speakingSide), as Flashcards' card does.
function turnReviewCard() {
  const r = state.review;
  setReviewFlipped(!r.flipped);
  if (speakingSide(r.current.dir, r.flipped) && autoPlayOn()) speak(cardSay(state.cardIndex.get(r.current.key).card));
}

// Save the grade, and set when the card comes back in this visit: Again and Hard a few cards later
// (REVIEW_RETURN), Easy not until its turn comes round again.
function recordGrade(g) {
  const r = state.review;
  const e = r.current;
  const key = itemKeyOf(e.key, e.dir);
  gradeItem(e.key, e.dir, g, { mode: 'recall', deckId: e.deckId });
  const back = REVIEW_RETURN[g];
  if (back) r.returnAt.set(key, r.count + back[0] + Math.floor(Math.random() * (back[1] - back[0] + 1)));
  else r.returnAt.delete(key);
}

function gradeCurrent(g) {
  const r = state.review;
  if (!r || !r.revealed || r.answered) return;
  r.answered = true;
  // A swiped card (bindYesNoSwipe) back in place at once, not eased back from off the side.
  const card = els.reviewCard;
  if (card.style.transform) {
    card.classList.add('swiping');
    card.classList.remove('ps-yes', 'ps-no', 'ps-going');
    card.style.transform = '';
    void card.offsetWidth;
    card.classList.remove('swiping');
  }
  recordGrade(g);
  nextEntry();
}

function handleReviewKey(e) {
  const r = state.review;
  const enter = e.key === 'Enter' || e.key === ' ';
  if (!r) return;
  if (!r.revealed) {
    if (enter) {
      e.preventDefault();
      revealAnswer();
    }
  } else if (e.key === '1' || e.key === 'ArrowLeft') { // Forgot (FSRS Again), as a swipe left
    gradeCurrent(1);
  } else if (e.key === '2' || e.key === 'ArrowRight') { // Remembered (FSRS Good), as a swipe right
    gradeCurrent(3);
  } else if (enter) {
    e.preventDefault();
    gradeCurrent(3); // Remembered (FSRS Good)
  }
}

// ---------- reading practice ----------
// Added 2026-10-08 (kept; to be reshaped and tidied): passages as topics in a Reading
// category. A topic's `passage` is lines of { th, en }. In th, | marks a word break, a space is a
// real space, _ is a space inside a word (จริง_ๆ), and "ลูกค้า: " is a speaker's label. Every Thai word is a card in the topic (the audit
// checks), which gives the tap look-up its transliteration and meaning, and the word list under the
// passage its words. Each sentence is recorded whole too (gen_audio's sentence_text).

// A passage line as it's said: the word breaks joined up, a speaker's label left off. Keep in step
// with sentence_text() in tools/gen_audio.py.
function sentenceText(th) {
  return th.replace(/^[^ ]+: /, '').replace(/\|/g, '').replace(/_/g, ' ');
}

// The Reading page: the current topic's stories (renderReadingList). A story opens in its own dialog
// (showStoryPop, 2026-11-22, the user's call), as a word does. From 2026-10-12 it opened in place
// under its title, an accordion; before that on a page of its own, with a Back to Stories button.
// Adding its words to Flashcards is left to the Topics page (the user's call, 2026-10-08). A row is
// the story's title and description: its level and a ✓ once read went on 2026-10-12 (the user's
// call). state.readingId is the story the dialog shows, or null.
const isPassage = (id) => !!state.decks.find((d) => d.id === id)?.passage;

function renderReading() {
  hideWordPop();
  loadWordTimings();
  // Read | Listen | Build (2026-12-01): Read is the list; Listen and Build their run (renderStoryPractice).
  paintStorySwitch();
  const read = storyPage() === 'read';
  els.readingLibrary.hidden = !read;
  els.storyPractice.hidden = read;
  if (read) renderReadingList();
  else {
    els.readingBarRight.replaceChildren();
    renderStoryPractice();
  }
}

// The list: the stories that use the words of the topic (Stories' choice: a topic, a group or a
// category), best matches first; a story list's own stories, newest saved first. There's no
// list of every story, as there'd be too many (the user's call, 2026-10-08; Everything had one, a level
// at a time, for a day in the lists spike), but a search covers them all.
function renderReadingList() {
  if (storyPage() !== 'read') { // on Listen or Build, a list change redraws their run (a new topic, a new one)
    if (state.view === 'reading') renderStoryPractice();
    return;
  }
  const scope = currentScope();
  readingFor(scope?.id);
  const stories = listedStories(scope);
  const mine = scope?.kind === 'stories';
  if (!stories.length) {
    const empty = document.createElement('div');
    empty.className = 'reading-empty';
    empty.append(!scope ? '' : mine ? `Nothing in '${scope.name}' yet. Add stories from a topic, or save one with its bookmark.`
      : `No stories for ${scope.name} yet.`);
    // A narrower choice can try its whole category, whose words are pooled.
    const cat = scope && scope.kind !== 'category' && !mine ? scope.decks[0]?.category : null;
    if (cat) {
      const wider = document.createElement('button');
      wider.type = 'button';
      wider.className = 'ghost';
      wider.textContent = `Try all of ${cat}`;
      wider.addEventListener('click', () => {
        selectDeck(catScopeId(cat));
        window.scrollTo(0, 0); // the category's stories from the top (2026-10-26)
      });
      empty.append(wider);
    }
    els.readingList.replaceChildren(...(mine ? storyListHead(scope, []) : []), empty);
    els.readingBarRight.replaceChildren();
    return;
  }
  // A topic's buttons: in the bar, right of the topic button, as Words' are, on a wider screen; at
  // the head of the list on a phone (2026-11-28).
  const actions = mine ? [] : [storyTopicActions(stories)];
  const inBar = !PHONE_LAYOUT.matches;
  els.readingBarRight.replaceChildren(...(inBar ? actions : []));
  // The topic's name under its buttons, as Words' topics (2026-11-28, the user's call: "stories does
  // not list the topic title - I think it should, although it doesn't need the tagline").
  els.readingList.replaceChildren(...(mine ? storyListHead(scope, stories) : [...(inBar ? [] : actions), storyTitle(scope)]), ...pagedStories(stories));
}

// A topic's stories (2026-11-27, the user's call: "Stories section should have the Add all to list,
// Select into list and Read all buttons when browsing a topic"), as Words' and Phrases' topics have:
// Add all to list (your story list: storyTarget; asks first, with Change), or with all of them in it
// "All in list", which takes them out (asks first); Select into list (One by one, openSort's
// intoTarget, while some aren't in); Read all (each in turn, as a story list's). On a phone the two
// adds share a row and Read all goes across under them (mobile.css), as on Words.
function storyTopicActions(stories) {
  const box = popEl('div', 'list-actions topic-actions');
  const ids = stories.map((d) => d.id);
  const target = storyTarget();
  const have = new Set(target?.stories || []);
  const out = ids.filter((id) => !have.has(id));
  const button = (label, icon, title, fn, cls = '') => {
    const b = popEl('button', `ghost ${cls}`.trim());
    b.append(icon, label);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  const mark = (filled = false) => lineIcon('page-icon list-action-icon' + (filled ? ' filled' : ''), '0 0 24 24', PAGE_ICONS.mylist);
  if (!out.length) {
    box.append(button('All in list', mark(true), `Remove them all from '${target.name}'`, () => removeTopicStories(ids), 'story-add-all'));
  } else {
    // Select into first, then Add all (2026-11-28, the user's call), as everywhere in the app.
    box.append(button('Select into list', mark(), `Go through them one by one, adding the ones you want to '${ofTargetName('stories')}'`, () => {
      const now = new Set(storyTarget()?.stories || []);
      openSort('stories', stories.filter((d) => !now.has(d.id)).map((story) => ({ story })), { intoTarget: true });
    }, 'story-select'), button('Add all to list', mark(), `Add all to '${ofTargetName('stories')}'`, () => addTopicStories(ids), 'story-add-all'));
  }
  const all = button('Read all', readAllIcon(), 'Read every story here, one after another', () => {
    if (storyRunOn() && state.storyReading.all) stopReadStories();
    else readStories(all, { ids, idx: 0, line: -1, all: true });
  }, 'story-read-all');
  box.append(all);
  paintStoryReadAll(box);
  return box;
}

async function addTopicStories(ids) {
  const outOf = () => { const have = new Set(storyTarget()?.stories || []); return ids.filter((id) => !have.has(id)); };
  const ok = await confirmDialog({
    change: { kind: 'stories', text: () => {
      const to = ofTargetName('stories');
      const n = outOf().length;
      return n ? { title: `Add all to '${to}'?`, message: `Add ${n === 1 ? 'this story' : `these ${fmtCount(n)} stories`} to '${to}'?`, confirmLabel: `Add ${fmtCount(n)}` }
        : { title: `Add all to '${to}'?`, message: `They're all in '${to}' already.`, confirmLabel: 'OK' };
    } },
  });
  if (!ok) return;
  const out = outOf();
  if (!out.length) return;
  const list = storyTarget() || createStoryList('My stories');
  changeStoryList(list.id, (l) => { l.stories.push(...out.filter((id) => !l.stories.includes(id))); });
  toast(`✓ ${ofCount('stories', out.length)} added to '${list.name}'`, { tone: 'good' });
  renderReadingList();
}

async function removeTopicStories(ids) {
  const list = storyTarget();
  if (!list) return;
  const ok = await confirmDialog({
    title: `Remove all from '${list.name}'?`,
    message: `Remove ${ids.length === 1 ? 'this story' : `these ${fmtCount(ids.length)} stories`} from '${list.name}'?`,
    confirmLabel: `Remove ${fmtCount(ids.length)}`,
  });
  if (!ok) return;
  const out = new Set(ids);
  changeStoryList(list.id, (l) => { l.stories = l.stories.filter((id) => !out.has(id)); });
  toast(`Removed ${ofCount('stories', ids.length)} from '${list.name}'`);
  renderReadingList();
}

// A story list's top, laid out as a word list's List page (2026-11-27, the user's call: "the same on
// Stories as Words and Phrases"): Add stories and Read all, the list's name, then Rename and Delete
// list (which till then sat under its stories).
// The name first, then its buttons in one grid, as a word list's (the user's call, the same evening:
// "the buttons are messy and the title should come first").
// The buttons first, then the name, since 2026-11-28 (the user's call: "the list title should come after
// the add/move/remove/read all buttons - this is more similar to how topics are displayed").
function storyListHead(scope, stories) {
  return [storyListActions(scope, stories), storyTitle(scope)];
}
function storyTitle(scope) {
  const name = popEl('div', 'wordlist-deck-name');
  name.append(popEl('span', 'wordlist-title', scope.name));
  return name;
}

function paintStoryReadAll(root = document) {
  const on = storyRunOn() && state.storyReading.all;
  root.querySelectorAll('.story-read-all').forEach((b) => {
    b.classList.toggle('playing', on);
    if (on) b.textContent = '■ Stop';
    else b.replaceChildren(readAllIcon(), 'Read all');
  });
}


// A story list's buttons under its name (storyListHead), as a word list's (.list-actions): Add stories,
// then with stories in it Read all, Move items and Remove items. Its Rename and Delete went into the
// picker's My Stories rows (listRowTools, 2026-11-27).
function storyListActions(scope, stories) {
  const id = scope.id.slice(8);
  const box = popEl('div', 'list-actions');
  const button = (label, icon, fn, cls = '') => {
    const b = popEl('button', `ghost ${cls}`.trim());
    b.append(typeof icon === 'string' ? lineIcon('page-icon list-action-icon', '0 0 24 24', icon) : icon, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  box.append(button('Add stories', PAGE_ICONS.mylist, () => { // the bookmark (2026-11-27, the user's call)
    setStoryTarget(id);
    openDeckPicker({ addTo: id, stories: true });
  }, 'story-add'));
  if (stories.length) {
    const all = button('Read all', readAllIcon(), () => {
      if (storyRunOn() && state.storyReading.all) stopReadStories();
      else readStories(all, { ids: stories.map((d) => d.id), idx: 0, line: -1, all: true });
    }, 'story-read-all');
    all.title = 'Read every story in the list, one after another';
    box.append(all, button('Move items', ICON_MOVE, () => openMoveItems('stories', id)), button('Remove items', ICON_REMOVE, () => openRemoveItems('stories', id)));
  } else box.classList.add('only-add');
  paintStoryReadAll(box);
  return box;
}

// The list's stories in order, past the page shown: a topic's, or a story list's. A search went with
// Read all on 2026-11-22 (the user's call: "remove the search and read all from the Stories section";
// from the same day it covered every story, the choice's first).
function listedStories(scope) {
  return !scope ? [] : scope.kind === 'stories' ? scope.decks : storiesFor(scope).map(({ d }) => d);
}

// A long list in pages (the user's call, 2026-10-20: a list's or Everything's stories ran to hundreds):
// the first READING_PAGE, then Show more for the next (showing them all looked worse: the user, the
// same day).
const READING_PAGE = 10;
function pagedStories(stories) {
  const shown = stories.slice(0, state.readingShown).map(storyEntry);
  const left = stories.length - state.readingShown;
  if (left > 0) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'ghost reading-more';
    more.textContent = `Show ${Math.min(left, READING_PAGE)} more · ${left} left`;
    more.addEventListener('click', () => {
      state.readingShown += READING_PAGE;
      renderReadingList();
    });
    shown.push(more);
  }
  return shown;
}

// A new topic or list starts at the top: the first page.
function readingFor(key) {
  if (key === state.readingFor) return;
  state.readingFor = key;
  state.readingShown = READING_PAGE;
}

// A story's row: its title button opens the story's dialog (showStoryPop); beside it, its bookmark
// (storySaveButton).
function storyEntry(d) {
  const entry = document.createElement('div');
  entry.className = 'reading-entry';
  entry.dataset.id = d.id;
  const head = document.createElement('div');
  head.className = 'reading-head';
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'reading-item';
  item.setAttribute('aria-haspopup', 'dialog');
  item.innerHTML = '<span class="reading-item-main"><span class="reading-item-name"><span class="reading-item-title"></span></span><span class="reading-item-desc"></span></span><span class="reading-item-chevron" aria-hidden="true">›</span>';
  item.querySelector('.reading-item-title').textContent = d.name;
  item.querySelector('.reading-item-desc').textContent = d.description;
  item.addEventListener('click', () => showStoryPop(item, d));
  head.append(item, storySaveButton(d)); // its bookmark (2026-11-22), left of the › as Read is
  entry.append(head);
  return entry;
}

// Which stories go with a topic (or a group or category, their words pooled): those using at least
// READING_MIN_MATCH of its words, not counting very common ones, which would tie every story to
// every topic (READING_COMMON). Most matched words first, then by title (the user's call, 2026-10-08;
// it was the easier level). Automatic for now;
// stories could be tagged by hand later if this picks oddly.
const READING_MIN_MATCH = 2;
const READING_COMMON = new Set(('ไป มา มี เป็น อยู่ ได้ ให้ ทำ ของ ที่ ไม่ ใน กับ และ แต่ แล้ว จะ ก็ นะ ครับ ค่ะ คะ จ้ะ '
  + 'ฉัน ผม เรา เขา คุณ นี่ นี้ คือ ว่า มาก ดี ไหม เลย ยัง ด้วย กัน ตอน').split(' '));

// Only Stories' choices come here (2026-11-22): a word topic, group or category, or a story list (whose
// stories are its own). One of your word lists had a stricter rule (READING_LIST_SHARE, 2026-10-20: a
// quarter of a story's words in the list) and a phrase list its own (a story with any of its phrases),
// while Words' and Phrases' Read showed them; they went with it.
function storiesFor(scope) {
  const words = new Set(scope.cards.map((c) => c.thai).filter((w) => !READING_COMMON.has(w)));
  const found = [];
  for (const d of state.decks) {
    if (!d.passage) continue;
    const own = [...new Set(d.cards.map((c) => c.thai))].filter((w) => !READING_COMMON.has(w));
    const hits = own.filter((w) => words.has(w));
    if (hits.length >= READING_MIN_MATCH) found.push({ d, hits });
  }
  return found.sort((a, b) => b.hits.length - a.hits.length || a.d.name.localeCompare(b.d.name));
}

// A story opened from elsewhere: a word's In stories (its name), or a word search's hit only in a
// story; `word` is lit in it. Over the page you're on, in the dialog (‹ back to the word).
function openReading(id, word = null) {
  const d = storyById(id);
  if (d) showStoryPop(null, d, { word });
}

// A story's own dialog (2026-11-22, the user's call: "stories should have a popup modal / page, like
// words, phrases - rather than expanding in-place. it should have a back icon"): in the word dialog's
// frame, so a word tapped in it opens over it, with ‹ back to the story (scrolled where it was; a
// Read paused by the word lit where it stopped). Its title in the head; then its description, Read
// and its bookmark, the Show toggles, and its lines (renderReader). Closing it ends a Read, as closing
// a story in the list did; opening another by hand ends one too. (Read all, till 2026-11-22, opened
// each story in turn in it, in place of the last.)
// markNew (2026-11-29, from Stories from your words): its words you haven't said you know are lit, worked
// out each time it's drawn, so after a word's "I know this word" and ‹ back, that word isn't.
function showStoryPop(anchor, d, { word = null, markNew = false } = {}) {
  if (!popReturning && storyRunOn() && runStoryId() !== d.id) stopReadStories();
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  anchor?.classList.add('on');
  els.wordModalTr.textContent = '';
  els.wordModalEn.textContent = d.name;
  popEnter(() => showStoryPop(anchor, d, { markNew }), { home: true });
  state.readingId = d.id;
  loadWordTimings();
  renderReader(d);
  watchStoryEnd(d.id);
  const actions = popEl('div', 'story-actions');
  els.readingRead.hidden = false;
  actions.append(els.readingRead, storySaveButton(d));
  // Listen and Build on just this story (2026-12-01), under Read: practiseStory.
  const practise = popEl('div', 'story-practise');
  for (const [kind, label, icon] of [['listen', 'Listen', STORY_ICONS.listen], ['build', 'Build', STORY_ICONS.build]]) {
    if (!practiceLines(kind, d).length) continue;
    const b = popEl('button', 'ghost story-practise-btn');
    b.type = 'button';
    b.title = kind === 'listen' ? 'Hear each line and show you understood it' : 'Put each line back together';
    b.append(lineIcon('page-icon', '0 0 24 24', icon), label);
    b.addEventListener('click', () => practiseStory(kind, d));
    practise.append(b);
  }
  els.reader.hidden = false;
  els.wordModalBody.replaceChildren(...(d.description ? [popEl('p', 'story-desc', d.description)] : []), actions, ...(practise.children.length ? [practise] : []), els.reader);
  els.wordModal.classList.add('story');
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  markStoryButtons();
  const run = state.storyReading;
  if (run.paused && runStoryId() === d.id) {
    if (run.paused.line >= 0) els.readerLines.querySelectorAll('.reader-line')[run.paused.line]?.classList.add('now-playing');
    else els.wordModalEn.classList.add('now-playing');
  }
  if (markNew) {
    const known = knownMap();
    els.readerLines.querySelectorAll('.rw').forEach((w) => w.classList.toggle('rw-new', known[w.textContent] !== 1));
  }
  if (word) {
    const spans = [...els.readerLines.querySelectorAll('.rw')].filter((w) => w.textContent === word);
    spans[0]?.scrollIntoView({ block: 'center' });
    spans.forEach((w) => w.classList.add('found'));
    setTimeout(() => spans.forEach((w) => w.classList.remove('found')), 2500);
  }
  els.wordModalClose.focus({ preventScroll: true });
}

// Whether the dialog shows a story (its reader), and the story a Read is on.
const storyShown = () => !!wordPop && els.wordModalBody.contains(els.reader);
function runStoryId() {
  const run = state.storyReading;
  const at = run.active ? run.at : run.paused;
  return at ? at.ids[at.idx] : null;
}

function renderReader(topic) {
  const own = new Map(topic.cards.map((c) => [c.thai, c]));
  els.readerLines.replaceChildren(...topic.passage.map((line) => {
    const row = document.createElement('div');
    row.className = 'reader-line';
    // ▶ the whole sentence: a speaker like the rows' (lit while it plays; pressed again, it stops).
    const sentence = sentenceText(line.th);
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'row-speak reader-play';
    play.dataset.say = sentence;
    play.title = 'Play the sentence';
    play.setAttribute('aria-label', play.title);
    play.append(speakerIcon());
    play.addEventListener('click', () => {
      if (state.storyReading.active) { // a line's speaker during Read stops it
        stopReadStories();
        return;
      }
      speakerPress(play, sentence);
    });
    const th = document.createElement('p');
    th.className = 'reader-th';
    row.dataset.say = sentence;
    const tr = [];
    let at = 0; // how far through the sentence as said: each word's place in it (c0–c1, lightSpokenWord)
    line.th.split(' ').forEach((chunk, i) => {
      if (i) th.append(' ');
      chunk.split('|').forEach((tok, j) => {
        // Between the words of a run (Thai writes none): a space that "Spaces between words" shows.
        if (j) th.append(Object.assign(document.createElement('span'), { className: 'rw-gap', textContent: ' ' }));
        const label = tok.endsWith(':');
        const w = (label ? tok.slice(0, -1) : tok).replace(/_/g, ' '); // _ is a space inside a word (จริง_ๆ)
        const card = own.get(w);
        const c = label ? -1 : sentence.indexOf(w, at);
        if (c >= 0) at = c + w.length;
        if (card) {
          const span = document.createElement('span');
          span.className = 'rw' + (label ? ' rw-label' : '');
          span.textContent = w;
          if (c >= 0) Object.assign(span.dataset, { c0: c, c1: c + w.length });
          span.tabIndex = 0;
          span.setAttribute('role', 'button');
          const pick = (e) => {
            e.stopPropagation();
            e.preventDefault();
            showWordPop(span, card);
          };
          span.addEventListener('click', pick);
          span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') pick(e); });
          th.append(span);
          // A ๆ on its own (มาก ๆ, in 15 lines; most write มาก_ๆ, one word) says the word before it
          // again, not its own name (mái yá-mók) (2026-10-21).
          tr.push((w === 'ๆ' && tr.length ? tr[tr.length - 1] : card.translit) + (label ? ':' : ''));
        } else {
          th.append(w);
          if (w) tr.push(w + (label ? ':' : ''));
        }
        if (label) th.append(':');
      });
    });
    const body = document.createElement('div');
    body.className = 'reader-body';
    const trEl = Object.assign(document.createElement('p'), { className: 'reader-tr', textContent: tr.join(' ') });
    const enEl = Object.assign(document.createElement('p'), { className: 'reader-en', textContent: line.en });
    body.append(th, trEl, enEl);
    row.append(play, body);
    return row;
  }));
  applyReaderToggles();
}

// A story's Read (2026-10-12, the user's request), in its dialog: its English title said, then read
// line by line, the line being read lit and kept in view. It shows ❚❚ Pause; pressed again, or when a
// word's dialog opens, it pauses (the user's requests, same day): it shows ▶ Paused, the line stays
// lit, and pressing it carries on from that line (or the title). Leaving the page, changing topic,
// opening or closing a story by hand, or pressing a line's speaker stops it. Read all (the same day,
// on the bar: each story in the list in turn) went on 2026-11-22 (the user's call, with the search),
// so a run is one story (`ids` keeps its shape).
const STORY_LINE_PAUSE = 600;  // ms between lines
const STORY_PAUSE = 1500;      // and before it starts again (Loop)

const storyRunOn = () => state.storyReading.active || !!state.storyReading.paused;

// Starts a run from `btn`, or carries on a paused one (`from`: { ids, idx, line }; line -1 is the title).
async function readStories(btn, from = null) {
  if (mutedNotice()) return;
  const ids = from?.ids ?? (state.readingId ? [state.readingId] : []);
  if (!ids.length) return;
  const run = state.storyReading;
  run.all = from ? (from.all ?? run.all) : false; // a story list's Read all (storyListActions)
  run.paused = null;
  run.active = true;
  run.btn = btn;
  run.at = { ids, idx: from ? from.idx : Math.max(0, ids.indexOf(state.readingId)), line: from ? from.line : -1 };
  const token = ++run.token;
  markStoryButtons();
  try {
    let idx = from ? from.idx : Math.max(0, ids.indexOf(state.readingId));
    let line = from ? from.line : -1;
    for (;;) {
      for (; idx < ids.length; idx++, line = -1) {
        if (token !== run.token) return;
        const id = ids[idx];
        run.at = { ids, idx, line };
        // The story in the dialog, in place of the one before (no ‹ to it), or the dialog opened on it.
        if (state.readingId !== id || !storyShown()) {
          popReturning = true;
          try {
            showStoryPop(null, storyById(id));
          } finally {
            popReturning = false;
          }
        }
        // Its title first, in English (the user's request, 2026-10-12), the title lit meanwhile.
        // Settings → Stories → Say the title turns it off.
        if (line < 0 && getSettings().readStoryTitles !== false) {
          run.at = { ids, idx, line: -1 };
          els.wordModalEn.classList.add('now-playing');
          await speakAndWait(storyById(id).name, 'en');
          if (token !== run.token) return; // paused, it stays lit
          els.wordModalEn.classList.remove('now-playing');
          await wait(STORY_LINE_PAUSE);
        }
        const rows = [...els.readerLines.querySelectorAll('.reader-line')];
        for (let i = Math.max(0, line); i < rows.length; i++) {
          if (token !== run.token) return;
          run.at = { ids, idx, line: i };
          els.readerLines.querySelectorAll('.now-playing').forEach((r) => r.classList.remove('now-playing'));
          rows[i].classList.add('now-playing');
          rows[i].scrollIntoView({ block: 'nearest', behavior: SCROLL_BEHAVIOR() });
          await speakAndWait(rows[i].querySelector('.reader-play').dataset.say, 'th');
          if (token !== run.token) return;
          if (i === rows.length - 1) markStoryRead(id); // read to its end (Progress)
          await wait(STORY_LINE_PAUSE);
        }
      }
      // Settings → Stories → Loop (the user's request, 2026-10-12): the story from the start again.
      if (token !== run.token || getSettings().readStoriesLoop === false) break;
      await wait(STORY_PAUSE);
      idx = 0;
      line = -1;
    }
  } finally {
    if (token === run.token) stopReadStories();
  }
}

// Pausing (its button, or a word's dialog): the run stops where it is, its line (or title) stays lit,
// and its button carries on from there.
function pauseReadStories() {
  const run = state.storyReading;
  if (!run.active) return;
  run.paused = { btn: run.btn, all: run.all, ...run.at };
  run.active = false;
  run.token++; // the run waiting on the sentence bails out
  stopAudio();
  markStoryButtons();
}

function stopReadStories() {
  const run = state.storyReading;
  run.active = false;
  run.paused = null;
  run.token++; // a run still waiting bails out
  stopAudio();
  els.readerLines.querySelectorAll('.now-playing').forEach((r) => r.classList.remove('now-playing'));
  els.wordModalEn.classList.remove('now-playing');
  run.btn = null;
  run.at = null;
  run.all = false;
  markStoryButtons();
}

// Read: ❚❚ Pause while it runs on the story shown, ▶ Paused while paused there, else Read.
function markStoryButtons() {
  const run = state.storyReading;
  const here = !!state.readingId && runStoryId() === state.readingId;
  const [b, playing, paused] = [els.readingRead, run.active && here, !!run.paused && here];
  b.classList.toggle('playing', playing);
  b.classList.toggle('paused', paused);
  if (playing) b.textContent = '❚❚ Pause';
  else if (paused) b.textContent = '▶ Paused';
  else b.replaceChildren(speakerIcon(), 'Read');
  b.title = paused ? 'Paused: press to carry on' : playing ? 'Pause' : 'Play the story, line by line';
  paintStoryReadAll();
}

// Transliteration and English under each line, and spaces between the Thai words: off to start (the
// point is to read the script as written), and remembered (prefs).
function applyReaderToggles() {
  const prefs = getPreferences();
  const tr = !!prefs.readerTranslit;
  const en = !!prefs.readerEnglish;
  const sp = !!prefs.readerSpaces;
  els.reader.classList.toggle('show-tr', tr);
  els.reader.classList.toggle('show-en', en);
  els.reader.classList.toggle('show-spaces', sp);
  els.readerTranslit.setAttribute('aria-pressed', String(tr));
  els.readerEnglish.setAttribute('aria-pressed', String(en));
  els.readerSpaces.setAttribute('aria-pressed', String(sp));
}

// ---------- Stories: Listen and Build (2026-12-01) ----------
// The user's call: "Listening to sentences and building sentences would be good to do next. It could be
// separate areas in the Stories section, with icons in the same place as 'List | Flashcards' in
// Words/Phrases. It could be 'Read | Listen | Build'", then of the mock-up: "love it, please implement".
// Read is the stories' list, as before. Listen and Build go through the same stories (the picker's topic
// or story list), a story at a time and its lines in order, so each line has the ones before it:
// - Listen: a line plays with no text; you pick its meaning from three (Meaning), the word missing from
//   it from four (Gap), or type it (Type). Then it shows in full, its words tappable.
// - Build: the line's words as shuffled tiles, put back in order from its English, with ▶ to hear it
//   (From English | From sound till 2026-12-02, the user's call: one way, a speaker in place of Hear it).
// The end of a story lists its lines, ✓ or ↻, then Next story. Each line's first try is kept
// (store.storyPractice), and a story with a miss comes first next time. No timers, scores out of ten or
// hearts: a wrong answer shows the right one and you move on (the mock-up, signed off).
const STORY_PAGES = ['read', 'listen', 'build'];
const storyPage = () => (STORY_PAGES.includes(getPreferences().storyPage) ? getPreferences().storyPage : 'read');
const BUILD_MIN = 3;  // a line of fewer words is no puzzle: skipped
const BUILD_MAX = 12; // nor one of more, which fills a phone with tiles (6% of lines)
const SLOWER = 0.75;  // Listen's Slower: this much of the Thai speed (Settings), at least 0.5
// The switch's icons (index.html has them too): headphones, and three blocks.
const STORY_ICONS = {
  listen: 'M3 15v-3a9 9 0 0 1 18 0v3M3 15h3v6H4a1 1 0 0 1-1-1zM21 15h-3v6h2a1 1 0 0 0 1-1z',
  build: 'M3 14h8v7H3zM13 14h8v7h-8zM8 3h8v7H8z',
};

function paintStorySwitch() {
  const page = storyPage();
  els.storyPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.storyPage === page)));
  els.stage.dataset.storyPage = page;
}

function goStoryPage(page) {
  if (storyRunOn()) stopReadStories();
  stopAudio();
  setPreferences({ storyPage: page });
  if (state.view !== 'reading') goTo('stories');
  else renderReading();
  window.scrollTo(0, 0);
}

// A line's words: { w, label } in order; a speaker's label ("ลุง:") is one, marked.
function lineTokens(th) {
  const out = [];
  for (const chunk of th.split(' ')) {
    chunk.split('|').forEach((tok, j) => {
      if (!tok) return;
      const label = tok.endsWith(':');
      out.push({ w: (label ? tok.slice(0, -1) : tok).replace(/_/g, ' '), label, space: j === 0 && out.length > 0 });
    });
  }
  return out;
}

// The lines a kind uses: Listen every line, Build those of BUILD_MIN–BUILD_MAX words.
function practiceLines(kind, d) {
  const idx = d.passage.map((_, i) => i).filter((i) => sentenceText(d.passage[i].th).trim());
  if (kind !== 'build') return idx;
  return idx.filter((i) => {
    const n = lineTokens(d.passage[i].th).filter((t) => !t.label).length;
    return n >= BUILD_MIN && n <= BUILD_MAX;
  });
}

// A line's Thai, its words tappable for their dialog as in Read; `gap` (a word's index) shown as a blank,
// or filled with `fill`.
function practiceThai(d, line, { gap = -1, fill = null } = {}) {
  const own = new Map(d.cards.map((c) => [c.thai, c]));
  const p = popEl('p', 'sp-th');
  p.lang = 'th';
  lineTokens(line.th).forEach((t, i) => {
    if (t.space) p.append(' ');
    if (i === gap) {
      p.append(popEl('span', 'sp-gap' + (fill ? ' filled' : ''), fill || '?'));
      return;
    }
    const card = own.get(t.w);
    if (card && !t.label) {
      const s = popEl('span', 'rw', t.w);
      s.tabIndex = 0;
      s.setAttribute('role', 'button');
      const pick = (e) => { e.stopPropagation(); e.preventDefault(); showWordPop(s, card); };
      s.addEventListener('click', pick);
      s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') pick(e); });
      p.append(s);
    } else p.append(t.w);
    if (t.label) p.append(':');
  });
  return p;
}

// A line's transliteration from its words' cards (as Read's).
function practiceTranslit(d, line) {
  const own = new Map(d.cards.map((c) => [c.thai, c]));
  const tr = [];
  for (const t of lineTokens(line.th)) {
    const card = own.get(t.w);
    tr.push((t.w === 'ๆ' && tr.length ? tr[tr.length - 1] : card?.translit || t.w) + (t.label ? ':' : ''));
  }
  return tr.join(' ');
}

const practiceRecord = (kind) => loadStore().storyPractice?.[kind] || {};

// The run for the page showing: kept while its scope and kind stay (so a word's dialog, or another
// page and back, finds it where it was), else started afresh: the first story with a missed line, else
// the first not yet done, else the first.
function practiceRun(kind) {
  const scope = currentScope();
  const run = state.storyPractice;
  if (run && run.kind === kind && run.scopeId === (scope?.id || null)) return run;
  const ids = listedStories(scope).map((d) => d.id).filter((id) => practiceLines(kind, storyById(id)).length);
  const rec = practiceRecord(kind);
  const start = ids.find((id) => rec[id]?.r?.includes(0)) ?? ids.find((id) => !rec[id]) ?? ids[0];
  state.storyPractice = { kind, scopeId: scope?.id || null, ids, idx: Math.max(0, ids.indexOf(start)) };
  beginStory(state.storyPractice);
  return state.storyPractice;
}

function beginStory(run) {
  const d = storyById(run.ids[run.idx]);
  Object.assign(run, { lines: d ? practiceLines(run.kind, d) : [], pos: 0, results: [], saved: [], ended: false });
  if (d) beginLine(run);
}

// A story opened from its dialog's Listen or Build: the run is the page's stories with it current, or
// just it when it isn't one of them.
function practiseStory(kind, d) {
  hideWordPop();
  setPreferences({ storyPage: kind });
  const scope = state.kindScopes.stories ? resolveScope(state.kindScopes.stories) : null;
  const listed = listedStories(scope).map((x) => x.id).filter((id) => practiceLines(kind, storyById(id)).length);
  const ids = listed.includes(d.id) ? listed : [d.id];
  state.storyPractice = { kind, scopeId: scope?.id || null, ids, idx: ids.indexOf(d.id) };
  beginStory(state.storyPractice);
  if (state.view === 'reading' && state.kind === 'stories') renderReading();
  else goTo('stories');
  window.scrollTo(0, 0);
}

// A line's question, made once (so a redraw doesn't change it).
function beginLine(run) {
  const d = storyById(run.ids[run.idx]);
  const line = d.passage[run.lines[run.pos]];
  Object.assign(run, { picked: null, done: false, ok: null, typed: '', typedA: null, placed: [], marks: null, msg: '', tries: 0 });
  if (run.kind === 'listen') {
    run.q = { meaning: meaningOptions(run, d, line), gap: gapQuestion(run, d, line) };
  } else {
    const words = lineTokens(line.th).filter((t) => !t.label).map((t) => t.w);
    let order = shuffled(words.map((_, i) => i));
    for (let n = 0; n < 5 && order.every((x, i) => words[x] === words[i]); n++) order = shuffled(order);
    run.q = { words, tiles: order.map((i) => words[i]) };
  }
  run.autoPlay = true;
}

// Meaning: the line's English and two others, from the run's other stories (else any), about as long,
// a speaker's line against speakers' lines, so its shape doesn't give it away. Too few of those in the
// run's stories, any story's; still too few (a speaker's line, the rest narration), others' lines with
// this line's speaker put in front. Till 2026-12-06 it stopped at the run's stories: in My stories, The
// Nosy Auntie's "Auntie: What's your name?" had no others to show (the user's screenshot).
// A story word's sound with no tone or vowel length (soundTranslit of its card's transliteration), so
// หมา maa and ม้า máa meet; words with no card, their Thai with no tone mark.
let storyWordSounds = null;
function storyWordSound(w) {
  if (!storyWordSounds) {
    storyWordSounds = new Map();
    for (const x of state.decks) if (x.passage) for (const c of x.cards) {
      if (c.translit && !storyWordSounds.has(c.thai)) storyWordSounds.set(c.thai, soundTranslit(looseTranslit(c.translit)));
    }
  }
  return storyWordSounds.get(w) || w.replace(/[\u0E48-\u0E4B]/g, '');
}
const storyLineWords = new WeakMap(); // a passage line → its words (no speakers' labels)
const passageWords = (l) => {
  if (!storyLineWords.has(l)) storyLineWords.set(l, lineTokens(l.th).filter((t) => !t.label && t.w !== 'ๆ').map((t) => t.w));
  return storyLineWords.get(l);
};
const EN_SMALL = new Set(['the', 'and', 'are', 'was', 'you', 'not', 'for', 'with', 'this', 'that', 'his', 'her', 'its']);
// A line's English with no speaker or quotes: "Auntie: What's your name?" and Him: "What's your name?"
// are the one answer to the ear, so never each other's wrong answer.
const bareEn = (en) => en.replace(/^[^":]{1,24}: /, '').replace(/[^A-Za-z' ]/g, '').trim().toLowerCase();
const enWords = (en) => new Set(en.toLowerCase().replace(/^[^":]{1,24}: /, '').match(/[a-z']{3,}/g)?.filter((w) => !EN_SMALL.has(w)) || []);
// Other lines, by how alike they sound to `line`: a word in both 1, a soundalike (same sound, another
// word) 2, as it's the harder to tell apart; an English word in both ½; less ½ for each other word, so
// ม้า|มา comes before หมา|กับ|ม้า|มา|หา|ฉัน for หมา|มา. [{ en, score }], best first.
function soundalikeLines(d, line, stories) {
  const words = passageWords(line);
  const own = new Set(words);
  const sounds = new Set(words.map(storyWordSound));
  const en = enWords(line.en);
  const text = sentenceText(line.th).replace(/\s/g, '');
  const bare = bareEn(line.en);
  const out = [];
  const met = new Set();
  for (const x of stories) {
    if (met.has(x)) continue;
    met.add(x);
    for (const l of x.passage) {
      if (l === line || !l.en || bareEn(l.en) === bare) continue;
      let score = 0;
      const ws = new Set(passageWords(l));
      for (const w of ws) score += own.has(w) ? 1 : sounds.has(storyWordSound(w)) ? 2 : 0;
      if (!score) continue;
      score -= 0.5 * [...ws].filter((w) => !own.has(w) && !sounds.has(storyWordSound(w))).length; // words it has besides
      for (const w of enWords(l.en)) if (en.has(w)) score += 0.5;
      if (sentenceText(l.th).replace(/\s/g, '') === text) continue; // the same Thai: as right as the answer
      out.push({ en: l.en, score: score - Math.abs(l.en.length - line.en.length) / 100 + (x === d ? 0.75 : 0) + Math.random() / 10 });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

function meaningOptions(run, d, line) {
  const speaker = (en) => /^[^":]{1,24}: /.test(en);
  const same = (en) => en.toLowerCase() === line.en.toLowerCase();
  const others = run.ids.filter((id) => id !== d.id).map(storyById);
  const everyStory = state.decks.filter((x) => x.passage && x.id !== d.id);
  const near = (pool) => shuffled([...new Set(pool)]).slice(0, 60)
    .sort((a, b) => Math.abs(a.length - line.en.length) - Math.abs(b.length - line.en.length));
  const linesOf = (srcs) => srcs.flatMap((src) => src.passage.map((l) => l.en).filter((en) => en && !same(en)));
  // The closest-sounding lines first (2026-12-07, the user on The Dog and the Horse: "'The dog comes' is
  // the obvious answer since there is nothing about a horse or other ma soundalike… story answers should
  // be more related so they are harder"). Lines sharing the line's words, or words that differ only in
  // tone or vowel length (หมา and ม้า), from this story, the run's and every story: the best of them
  // and one more of the next few. Only short of two such lines, the old way: lines of about its length.
  const close = soundalikeLines(d, line, [d, ...others, ...everyStory])
    .filter((c) => !same(c.en) && speaker(c.en) === speaker(line.en));
  let wrong = [];
  const seen = new Set();
  const top = close.filter((c) => !seen.has(bareEn(c.en)) && seen.add(bareEn(c.en)));
  if (top.length >= 2) return shuffled([line.en, top[0].en, shuffled(top.slice(1, 4))[0].en]);
  if (top.length) wrong.push(top[0].en);
  for (const srcs of [others.length >= 2 ? others : everyStory, everyStory]) {
    wrong = [...wrong.slice(0, top.length ? 1 : 0), ...near(linesOf(srcs).filter((en) => speaker(en) === speaker(line.en) && !wrong.includes(en)))].slice(0, 2);
    if (wrong.length === 2) break;
  }
  if (wrong.length < 2) {
    const who = line.en.match(/^[^":]{1,24}: /)?.[0] || '';
    const rest = linesOf(everyStory).map((en) => who + en.replace(/^[^":]{1,24}: /, '')).filter((en) => !same(en) && !wrong.includes(en));
    wrong.push(...near(rest).slice(0, 2 - wrong.length));
  }
  return shuffled([line.en, ...wrong]);
}

// Gap: a word of the line (not a label; a less common one if there is one), and three others to pick
// from, of about its length, those starting with its letter first.
function gapQuestion(run, d, line) {
  const toks = lineTokens(line.th);
  const own = new Set(d.cards.map((c) => c.thai));
  const can = toks.map((t, i) => ({ t, i })).filter(({ t }) => !t.label && own.has(t.w) && t.w.length > 1);
  const pick = shuffled(can.filter(({ t }) => !READING_COMMON.has(t.w)))[0] || shuffled(can)[0] || toks.map((t, i) => ({ t, i })).find(({ t }) => !t.label);
  if (!pick) return null;
  const answer = pick.t.w;
  const inLine = new Set(toks.map((t) => t.w));
  const words = new Set();
  for (const id of [d.id, ...run.ids.filter((x) => x !== d.id).slice(0, 12)]) for (const c of storyById(id).cards) words.add(c.thai);
  const others = shuffled([...words].filter((w) => !inLine.has(w) && !w.includes(' ')))
    .sort((a, b) => (Math.abs(a.length - answer.length) - (a[0] === answer[0])) - (Math.abs(b.length - answer.length) - (b[0] === answer[0])))
    .slice(0, 3);
  return { at: pick.i, answer, options: shuffled([answer, ...others]) };
}

function playPracticeLine(btn = null) {
  const run = state.storyPractice;
  if (!run || run.ended) return;
  const d = storyById(run.ids[run.idx]);
  const text = sentenceText(d.passage[run.lines[run.pos]].th);
  const slow = run.kind === 'listen' && getPreferences().listenSlow;
  stopAudio();
  btn?.classList.add('playing');
  speakAndWait(text, 'th', slow ? Math.max(0.5, getSettings().thaiSpeed * SLOWER) / getSettings().thaiSpeed : 1)
    .finally(() => btn?.classList.remove('playing'));
}

// A line answered: its first try kept, and the day's count (Progress).
function practiceAnswered(run, ok) {
  run.done = true;
  // A tap's stray click on what the answer puts under the finger is swallowed for a moment (2026-12-02,
  // the user: picking the right answer on an iPhone opened a word of the line shown in its place, the
  // finger not yet up). The same guard as a long press's (swallowClickUntil, onLongPress).
  swallowClickUntil = performance.now() + 500;
  if (pointerIsDown) longPressHeld = true; // still down: until it lifts, then 400 ms more
  if (run.ok === null) run.ok = ok;
  run.results[run.pos] = run.ok ? 1 : 0;
  bumpDay(run.kind === 'listen' ? 'sl' : 'sb', run.ok);
}

// The clips you're likely to hear next, fetched and held ahead (2026-12-02, the user: "when I navigate
// right on stories, there is a pause - is this audio loading holding up the page?"; drawing took 2–3 ms,
// the first line's clip was fetched only once it was asked to play): the line on show and the rest of
// this story's, then the first line of the next story and the one before.
function practicePreload(run) {
  if (getSettings().audioSource !== 'samples' || !run.ids.length) return;
  const said = (id, from, upTo) => {
    const d = storyById(id);
    return d ? practiceLines(run.kind, d).slice(from, upTo).map((i) => sentenceText(d.passage[i].th)) : [];
  };
  const n = run.ids.length;
  const texts = [
    ...said(run.ids[run.idx], run.ended ? 0 : run.pos),
    ...(n > 1 ? said(run.ids[(run.idx + 1) % n], 0, 2) : []),
    ...(n > 2 ? said(run.ids[(run.idx - 1 + n) % n], 0, 1) : []),
  ];
  queuePageAudio(texts.map((t) => ({ url: sampleUrl(t, 'th'), keep: true })).filter((e) => e.url));
}

// Lines by their place in the bar (2026-12-02, the user: the bar under the story's ‹ › "is a bit
// confusing - I feel like I want to navigate the sentences with it"): each line keeps what was done on it
// (its question, your pick or tiles, whether it's answered) when you leave it, so going back shows it as
// it was, answered or not, and only a first answer counts (results, bumpDay). A line not yet seen is
// asked afresh. Taps on the bar, a swipe on the card, ← →.
const LINE_STATE = ['q', 'picked', 'done', 'ok', 'typed', 'placed', 'marks', 'msg', 'tries'];
function practiceLine(i) {
  const run = state.storyPractice;
  if (!run || i < 0 || i >= run.lines.length || (i === run.pos && !run.ended)) return;
  stopAudio();
  if (!run.ended) run.saved[run.pos] = Object.fromEntries(LINE_STATE.map((k) => [k, run[k]]));
  run.ended = false;
  run.pos = i;
  if (run.saved[i]) Object.assign(run, structuredClone(run.saved[i]), { autoPlay: !run.saved[i].done && run.kind === 'listen' });
  else beginLine(run);
  renderStoryPractice();
}

function practiceNext() {
  const run = state.storyPractice;
  if (!run) return;
  stopAudio();
  if (run.pos + 1 < run.lines.length) {
    practiceLine(run.pos + 1);
    window.scrollTo(0, 0);
    return;
  } else {
    run.ended = true;
    const store = loadStore();
    ((store.storyPractice ||= {})[run.kind] ||= {})[run.ids[run.idx]] = { at: Date.now(), r: run.results.slice() };
    saveStore(store);
  }
  renderStoryPractice();
  window.scrollTo(0, 0);
}

function practiceStory(step) {
  const run = state.storyPractice;
  if (!run?.ids.length) return;
  stopAudio();
  // A story opened on its own (practiseStory) goes back to the page's stories after it.
  if (run.ids.length === 1 && step > 0) {
    const scope = currentScope();
    const ids = listedStories(scope).map((d) => d.id).filter((id) => practiceLines(run.kind, storyById(id)).length);
    const at = ids.indexOf(run.ids[0]);
    if (ids.length > 1) Object.assign(run, { ids, idx: at });
  }
  run.idx = (run.idx + step + run.ids.length) % run.ids.length;
  beginStory(run);
  renderStoryPractice();
  window.scrollTo(0, 0);
}

function renderStoryPractice() {
  const kind = storyPage();
  const run = practiceRun(kind);
  const box = els.storyPractice;
  const scope = currentScope();
  if (!run.ids.length) {
    const empty = popEl('div', 'reading-empty', !scope ? 'Choose a topic or a story list to start.'
      : kind === 'build' ? `No stories with lines to build for ${scope.name} yet.` : `No stories for ${scope.name} yet.`);
    box.replaceChildren(empty);
    return;
  }
  const d = storyById(run.ids[run.idx]);
  const head = popEl('div', 'sp-head');
  const nav = (label, step, path) => {
    const b = popEl('button', 'sp-nav');
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(lineIcon('page-icon sp-nav-icon', '0 0 24 24', path));
    b.addEventListener('click', () => practiceStory(step));
    b.disabled = run.ids.length < 2;
    return b;
  };
  // The title row is the stories' (‹ › and "Story 3 of 10"; the title opens their list), the bar under it
  // the lines' (a segment a line, "Line 3 of 6" under it): each control by what it moves (2026-12-02).
  const title = popEl('button', 'sp-title', d.name);
  title.type = 'button';
  title.title = 'Choose a story';
  title.setAttribute('aria-haspopup', 'dialog');
  title.addEventListener('click', () => showPracticeStories(title));
  const where = popEl('span', 'sp-where', run.ids.length > 1 ? `Story ${fmtCount(run.idx + 1)} of ${fmtCount(run.ids.length)}` : 'Story');
  head.append(nav('Previous story', -1, 'M15 5l-7 7 7 7'), popEl('div', 'sp-head-main'), nav('Next story', 1, 'M9 5l7 7-7 7'));
  head.children[1].append(title, where);
  const dots = popEl('div', 'sp-dots');
  dots.setAttribute('role', 'group');
  dots.setAttribute('aria-label', 'Lines');
  run.lines.forEach((_, i) => {
    const seen = run.results[i] !== undefined || (i === run.pos && run.done);
    const b = popEl('button', 'sp-dot' + (seen ? ' done' : '') + (run.results[i] === 0 ? ' missed' : '') + (i === run.pos && !run.ended ? ' now' : ''));
    b.type = 'button';
    b.title = `Line ${i + 1}`;
    b.setAttribute('aria-label', `Line ${i + 1}${seen ? ', answered' : ''}`);
    if (i === run.pos && !run.ended) b.setAttribute('aria-current', 'step');
    b.addEventListener('click', () => practiceLine(i));
    dots.append(b);
  });
  const lineWhere = popEl('div', 'sp-line-where', run.ended ? 'How it went' : `Line ${fmtCount(run.pos + 1)} of ${fmtCount(run.lines.length)}`);
  const parts = [head, dots, lineWhere];
  if (run.ended) parts.push(...practiceEnd(run, d));
  else {
    if (kind === 'listen') parts.push(practiceModes(kind), ...listenCard(run, d)); // Build has one way (2026-12-02)
    else parts.push(buildCard(run, d));
  }
  // The middle (.sp-mid: Gap's line, Type's box, Build's line; Meaning's play row is at the top) stays at one
  // height, its offset into the card kept from the last time it was drawn, for as long as you're on
  // Listen or Build asked the same way (2026-12-02, the user: on an iPhone 12 the question, speaker and
  // Slower "should not jump"; then "Build was the same"; then, as lines and stories change, answers on
  // two lines or one "jump around vertically"). A phone centres it in the room over the foot (mobile.css),
  // which moved with the foot's height; a top margin puts it back, as far as the card has room.
  const key = `${kind}:${kind === 'listen' ? getPreferences().listenMode || '' : ''}`;
  box.replaceChildren(...parts);
  if (!box.dataset.swipe) { // a swipe across the card: the next line, or the one before (2026-12-02)
    box.dataset.swipe = '1';
    let from = null;
    box.addEventListener('touchstart', (e) => { from = e.target.closest('.sp-card') && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (!from) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - from[0];
      const dy = t.clientY - from[1];
      from = null;
      const run = state.storyPractice;
      if (!run || run.ended || Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
      practiceLine(run.pos + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }
  const card = box.querySelector('.sp-card');
  const mid = card?.querySelector(':scope > .sp-mid');
  if (mid) {
    const kept = state.storyPracticeMid?.key === key ? state.storyPracticeMid.off : null;
    if (kept !== null) {
      const room = card.getBoundingClientRect().bottom; // centred, the card fills the screen
      const margin = parseFloat(getComputedStyle(mid).marginTop) + card.getBoundingClientRect().top + kept - mid.getBoundingClientRect().top;
      mid.style.marginBottom = 'auto';
      mid.style.marginTop = `${Math.max(0, margin)}px`;
      const over = card.getBoundingClientRect().bottom - room; // more than the room: the card grew
      if (over > 0) mid.style.marginTop = `${Math.max(0, margin - over)}px`;
    }
    state.storyPracticeMid = { key, off: mid.getBoundingClientRect().top - card.getBoundingClientRect().top };
  }
  // Answered, Next line in view if the card runs under the tab bar (a long line, a large text size).
  // Worked out here, as iOS's scrollIntoView left it under the tab bar (scroll-padding not counted).
  const next = run.done && !run.ended ? box.querySelector('.sp-card .sp-next') : null;
  if (next) requestAnimationFrame(() => {
    const bar = document.querySelector('.tabs');
    const floor = (bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : window.innerHeight) - 12;
    const over = next.getBoundingClientRect().bottom - floor;
    if (over > 0) window.scrollBy({ top: over, behavior: SCROLL_BEHAVIOR() });
  });
  practicePreload(run);
  if (!run.ended && run.autoPlay && kind === 'listen' && !arrivingQuiet()) { // Build starts from the English: its ▶ when you want it
    run.autoPlay = false;
    playPracticeLine(box.querySelector('.sp-play'));
  }
  run.autoPlay = false;
}

// The run's stories, a row each, from the title (2026-12-02): ✓ once listened to (or built) to the end,
// the one on show marked; a row goes to that story, its Read opens it. A dialog of its own (home), so
// the story opened from it closes back to the list.
function showPracticeStories(anchor) {
  const run = state.storyPractice;
  if (!run) return;
  const rec = practiceRecord(run.kind);
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  els.wordModalTr.textContent = '';
  els.wordModalEn.textContent = run.kind === 'listen' ? 'Stories to listen to' : 'Stories to build';
  const list = popEl('div', 'sp-list');
  run.ids.forEach((id, i) => {
    const d = storyById(id);
    if (!d) return;
    const row = popEl('div', 'sp-list-row' + (i === run.idx ? ' on' : ''));
    const go = popEl('button', 'sp-list-go');
    go.type = 'button';
    go.append(popEl('span', 'sp-list-mark', rec[id] ? '✓' : ''), popEl('span', 'sp-list-name', d.name), popEl('span', 'sp-list-desc', [d.group, d.description].filter(Boolean).join(' · ')));
    go.title = `${run.kind === 'listen' ? 'Listen to' : 'Build'} "${d.name}"`;
    if (i === run.idx) go.setAttribute('aria-current', 'true');
    go.addEventListener('click', () => {
      hideWordPop();
      if (i !== run.idx) practiceStory(i - run.idx);
    });
    const read = popEl('button', 'ghost sp-list-read', 'Read');
    read.type = 'button';
    read.title = `Read "${d.name}"`;
    read.addEventListener('click', () => showStoryPop(read, d));
    row.append(go, read);
    list.append(row);
  });
  popEnter(() => showPracticeStories(anchor), { home: true });
  els.wordModalBody.replaceChildren(list);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  list.querySelector('.sp-list-row.on')?.scrollIntoView({ block: 'center' });
  els.wordModalClose.focus({ preventScroll: true });
}

// Listen's Meaning | Gap | Type (prefs, as Flashcards' modes). Build's From English | From sound went
// (2026-12-02, the user: "Build does not need separate From sound and English - just put a speaker
// button instead of 'hear it'").
function practiceModes(kind) {
  const [key, modes] = ['listenMode', [['meaning', 'Meaning'], ['gap', 'Gap'], ['type', 'Type']]];
  const now = getPreferences()[key] || modes[0][0];
  const seg = popEl('div', 'segmented sp-modes');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', kind === 'listen' ? 'How to answer' : 'Build from');
  for (const [k, label] of modes) {
    const b = popEl('button', 'seg-btn', label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(k === now));
    b.addEventListener('click', () => {
      if (k === now) return;
      setPreferences({ [key]: k });
      const run = state.storyPractice;
      if (run && !run.done) { // the line asked again the new way
        beginLine(run);
        run.autoPlay = true;
      }
      renderStoryPractice();
    });
    seg.append(b);
  }
  return seg;
}

function practicePlayButton() {
  // The app's speaker, as everywhere a line or word plays (2026-12-01, the user: "usually we have a speaker
  // icon rather than (>)"), large as Time's Quiz's; it was a ▶ in an accent circle.
  const b = popEl('button', 'row-speak reader-play sp-play');
  b.type = 'button';
  b.title = 'Play the line (P)';
  b.setAttribute('aria-label', 'Play the line');
  b.append(speakerIcon());
  b.addEventListener('click', () => playPracticeLine(b));
  return b;
}

// The line in full once answered: its Thai (words tappable), transliteration and English, and Next.
// `thai` off where the line's Thai is on the card already (Gap's, filled in); `english` off where it is
// (Meaning's right answer, Build's prompt): once on a phone's screen is enough (2026-12-01).
// A › in the button that goes on (2026-12-02, the user: "'how it went' or 'next line' aren't the obvious
// next step... add a > icon of some sort to the inside"; then Build's Check too), as the app's other ways
// on (Try next's, the lists' rows).
function nextChev() {
  const chev = popEl('span', 'sp-next-chev', '›');
  chev.setAttribute('aria-hidden', 'true');
  return chev;
}

function practiceReveal(run, d, line, { english = true, thai = true } = {}) {
  const box = popEl('div', 'sp-reveal');
  if (thai) box.append(practiceThai(d, line));
  box.append(popEl('p', 'sp-tr', practiceTranslit(d, line)));
  if (english) box.append(popEl('p', 'sp-en', line.en));
  const next = popEl('button', 'sp-next', run.pos + 1 < run.lines.length ? 'Next line' : 'How it went');
  next.append(nextChev());
  next.type = 'button';
  next.addEventListener('click', practiceNext);
  return [box, next];
}

function listenCard(run, d) {
  const line = d.passage[run.lines[run.pos]];
  const mode = getPreferences().listenMode || 'meaning';
  // No line before it (2026-12-02, the user: "we do not need to have the previous line displayed"; it
  // was one, as said, for the conversation's thread, two till 2026-12-01).
  const card = popEl('div', 'sp-card sp-listen');
  const top = popEl('div', 'sp-play-row');
  const slow = popEl('button', 'sp-chip', 'Slower');
  slow.type = 'button';
  slow.setAttribute('aria-pressed', String(!!getPreferences().listenSlow));
  slow.addEventListener('click', () => {
    setPreferences({ listenSlow: !getPreferences().listenSlow });
    slow.setAttribute('aria-pressed', String(!!getPreferences().listenSlow));
    playPracticeLine(card.querySelector('.sp-play'));
  });
  // Play, the question and Slower on one row (2026-12-01, the user: "the what did they say and slower
  // button are poorly aligned"; the question was under the two, centred, it at the left), which saves
  // the question's row too.
  const gap = run.q.gap;
  const asked = mode === 'meaning' || (mode === 'gap' && !gap) ? 'What did they say?' : mode === 'gap' ? 'Which word did you hear?' : 'Type what you hear';
  top.append(practicePlayButton(), popEl('p', 'sp-q', asked), slow);
  card.append(top);
  // On a phone the card fills the screen (mobile.css): .sp-mid takes the middle of it, the answers below
  // at its foot. Gap's middle is the line; Type's the box (2026-12-01). Meaning's play row stays at the
  // card's top, its answers at the foot (.sp-foot), so nothing moves as answers wrap or don't (2026-12-02,
  // the user's pick: "pin to top of card sounds good"; it was the middle, kept at one height).
  if (mode === 'meaning' || (mode === 'gap' && !gap)) {
    const opts = popEl('div', 'learn-pills sp-options sp-foot' + (run.done ? ' locked' : ''));
    run.q.meaning.forEach((en, i) => {
      if (run.done && en !== line.en && i !== run.picked) return; // answered: only yours and the right one
      const b = popEl('button', 'learn-pill', en);
      b.type = 'button';
      b.title = `${en} (${i + 1})`;
      if (run.done) b.classList.add(en === line.en ? 'correct' : i === run.picked ? 'wrong' : 'dimmed');
      b.addEventListener('click', () => listenPick(i));
      opts.append(b);
    });
    card.append(opts);
  } else if (mode === 'gap') {
    card.append(practiceThai(d, line, { gap: gap.at, fill: run.done ? gap.answer : null }));
    card.lastChild.classList.add('sp-mid');
    const opts = popEl('div', 'learn-pills sp-options sp-gap-options' + (run.done ? ' locked' : ''));
    gap.options.forEach((w, i) => {
      if (run.done && w !== gap.answer && i !== run.picked) return;
      const b = popEl('button', 'learn-pill thai-pill', w);
      b.type = 'button';
      b.lang = 'th';
      if (run.done) b.classList.add(w === gap.answer ? 'correct' : i === run.picked ? 'wrong' : 'dimmed');
      b.addEventListener('click', () => listenPick(i));
      opts.append(b);
    });
    card.append(opts);
  } else {
    const row = popEl('div', 'sp-type sp-mid');
    const input = popEl('input', 'sp-type-box' + (run.done ? (run.ok ? ' right' : ' wrong') : ''));
    Object.assign(input, { type: 'text', lang: 'th', value: run.typed, autocomplete: 'off', spellcheck: false, readOnly: run.done });
    // As Flashcards' box, which kept the iPhone's suggestions and corrections away (2026-12-09: this
    // one had only autocapitalize).
    for (const [k, v] of [['autocapitalize', 'off'], ['autocorrect', 'off'], ['writingsuggestions', 'false'], ['enterkeyhint', 'go']]) input.setAttribute(k, v);
    input.setAttribute('aria-label', 'What you heard, in Thai');
    input.placeholder = 'พิมพ์ที่นี่';
    const go = popEl('button', 'sp-type-go', 'Check');
    go.type = 'button';
    const check = () => {
      if (run.done) return;
      run.typed = input.value;
      if (/[A-Za-z]/.test(run.typed)) { // as Flashcards' Type: a phone's keyboard not on Thai
        toast('That’s not Thai: switch keyboards with 🌐');
        return;
      }
      if (!run.typed.trim()) { // empty: shows the answer, as a miss
        practiceAnswered(run, false);
      } else {
        // Where it went wrong, or why a right one needed tidying, as Flashcards' Type says (2026-12-09).
        const thai = sentenceText(line.th);
        const right = sameThai(run.typed, thai);
        run.typedA = right ? { right, note: tidiedNote(run.typed) } : { right, ...firstWrong(run.typed, thai) };
        noteTypedKeys(run.typed, thai, run.typedA); // Typing's keys (2026-12-09)
        practiceAnswered(run, right);
      }
      renderStoryPractice();
      if (!run.ok) playPracticeLine(); // as a picked answer: again only after a miss (2026-12-02)
    };
    go.addEventListener('click', check);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
        return;
      }
      // A computer's keys as Thai by where they are (Kedmanee), as Flashcards' Type.
      if (typeThaiKey(e, input)) run.typed = input.value;
    });
    input.addEventListener('input', () => { run.typed = input.value; });
    if (!run.done) row.append(input, go);
    else row.append(run.typedA && !run.typedA.right ? typedSlip(run.typed, run.typedA.at, input.className) : input,
      popEl('span', 'sp-type-mark ' + (run.ok ? 'right' : 'wrong'), run.ok ? '✓' : '✗'));
    if (run.done && run.typedA?.note) row.append(popEl('p', 'sp-type-note', run.typedA.note)); // under the box
    card.append(row);
  }
  if (run.done) card.append(...practiceReveal(run, d, line, { english: !(mode === 'meaning' || (mode === 'gap' && !gap)), thai: !(mode === 'gap' && gap) }));
  return [card];
}

function listenPick(i) {
  const run = state.storyPractice;
  if (!run || run.done || run.ended) return;
  const d = storyById(run.ids[run.idx]);
  const line = d.passage[run.lines[run.pos]];
  const mode = getPreferences().listenMode || 'meaning';
  const options = mode === 'gap' && run.q.gap ? run.q.gap.options : run.q.meaning;
  if (i >= options.length) return;
  run.picked = i;
  const ok = mode === 'gap' && run.q.gap ? options[i] === run.q.gap.answer : options[i] === line.en;
  practiceAnswered(run, ok);
  renderStoryPractice();
  // Again, now with its words in front of you: only after a miss (2026-12-02, the user: "when I select
  // the right answer it should not play the sound again").
  if (!ok) playPracticeLine();
}

function buildCard(run, d) {
  const line = d.passage[run.lines[run.pos]];
  const card = popEl('div', 'sp-card');
  card.append(popEl('p', 'sp-q sp-prompt', line.en)); // the English to build, and ▶ by Check to hear the Thai
  const slots = popEl('div', 'sp-slots sp-mid'); // the line in the middle, the tiles at the foot (mobile.css)
  const label = lineTokens(line.th).find((t) => t.label);
  if (label) slots.append(Object.assign(popEl('span', 'sp-tile fixed', `${label.w}:`), { lang: 'th' }));
  run.placed.forEach((t, k) => {
    const b = popEl('button', 'sp-tile' + (run.marks ? (run.marks[k] ? ' ok' : ' bad') : run.done ? ' ok' : ''), run.q.tiles[t]);
    b.type = 'button';
    b.lang = 'th';
    b.disabled = run.done;
    b.addEventListener('click', () => buildTap('placed', k));
    slots.append(b);
  });
  card.append(slots);
  if (run.done) {
    const [reveal, next] = practiceReveal(run, d, line, { english: false });
    const row = popEl('div', 'sp-btns sp-btns-play');
    row.append(practicePlayButton(), next);
    card.append(reveal, row);
    return card;
  }
  const pool = popEl('div', 'sp-pool');
  run.q.tiles.forEach((w, t) => {
    if (run.placed.includes(t)) return;
    const b = popEl('button', 'sp-tile', w);
    b.type = 'button';
    b.lang = 'th';
    b.addEventListener('click', () => buildTap('pool', t));
    pool.append(b);
  });
  const msg = popEl('p', 'sp-msg', run.msg);
  msg.setAttribute('role', 'status');
  const btns = popEl('div', 'sp-btns sp-btns-play'); // the app's speaker, where "Hear it" was (2026-12-02)
  btns.append(practicePlayButton());
  const check = popEl('button', 'sp-next sp-check', 'Check');
  check.append(nextChev());
  check.type = 'button';
  check.disabled = run.placed.length < run.q.tiles.length;
  check.addEventListener('click', buildCheck);
  btns.append(check);
  card.append(pool, msg, btns);
  return card;
}

// A tile tapped: from the pool onto the end of the line, or from the line back. After a Check, the next
// tap first sends the wrong ones back, so you fix the order rather than start again.
function buildTap(from, i) {
  const run = state.storyPractice;
  if (!run || run.done) return;
  if (run.marks) {
    const moving = from === 'placed' ? run.placed[i] : null;
    run.placed = run.placed.filter((_, k) => run.marks[k]);
    run.marks = null;
    run.msg = '';
    if (from === 'placed') {
      if (run.placed.includes(moving)) run.placed.splice(run.placed.indexOf(moving), 1);
      renderStoryPractice();
      return;
    }
  }
  if (from === 'pool') run.placed.push(i);
  else run.placed.splice(i, 1);
  run.msg = '';
  renderStoryPractice();
}

function buildCheck() {
  const run = state.storyPractice;
  if (!run || run.done || run.placed.length < run.q.tiles.length) return;
  // By the word, so two the same can go either way round.
  const marks = run.placed.map((t, k) => run.q.tiles[t] === run.q.words[k]);
  const wrong = marks.filter((m) => !m).length;
  if (!wrong) {
    run.marks = null;
    practiceAnswered(run, run.ok ?? true);
    renderStoryPractice();
    playPracticeLine();
    return;
  }
  run.ok = false;
  run.marks = marks;
  run.msg = `${wrong === 1 ? 'One word is' : `${fmtCount(wrong)} words are`} out of place. Tap a tile to fix it.`;
  renderStoryPractice();
}

// The end of a story: how each line went, then Next story and Read it.
function practiceEnd(run, d) {
  const n = run.results.filter(Boolean).length;
  const card = popEl('div', 'sp-card sp-end');
  card.append(popEl('div', 'sp-end-n', `${fmtCount(n)} of ${fmtCount(run.lines.length)}`),
    popEl('div', 'sp-end-what', run.kind === 'listen' ? 'lines understood first time' : 'lines built first time'));
  const list = popEl('div', 'sp-end-lines');
  run.lines.forEach((li, k) => {
    const ok = run.results[k] === 1;
    const skipped = run.results[k] === undefined; // jumped past (practiceLine): blank, not a miss
    const row = popEl('div', 'sp-end-line');
    const mark = popEl('span', 'sp-mark ' + (skipped ? 'skipped' : ok ? 'ok' : 'again'), skipped ? '–' : ok ? '✓' : '↻');
    mark.setAttribute('aria-label', skipped ? 'not answered' : ok ? 'first time' : 'missed');
    const text = popEl('span', 'sp-end-text');
    const th = popEl('span', 'sp-end-th', sentenceText(d.passage[li].th));
    th.lang = 'th';
    text.append(th, ' ', popEl('span', 'sp-end-en', d.passage[li].en));
    row.append(mark, text);
    list.append(row);
  });
  const missed = run.results.filter((r) => r === 0).length;
  const nextD = run.ids.length > 1 ? storyById(run.ids[(run.idx + 1) % run.ids.length]) : null;
  const next = popEl('button', 'sp-next', nextD ? `Next story: ${nextD.name}` : 'Again');
  next.type = 'button';
  next.addEventListener('click', () => (nextD ? practiceStory(1) : (beginStory(run), renderStoryPractice())));
  const read = popEl('button', 'ghost sp-read', 'Read it');
  read.type = 'button';
  read.addEventListener('click', () => showStoryPop(read, d));
  // Next story and Read it under the score, the lines under them, so a long story's list never puts
  // them out of reach (2026-12-02, the user: "so scrolling is never required to press them"; they were
  // under the card).
  const btns = popEl('div', 'sp-end-btns');
  btns.append(next, read);
  card.append(btns, list, popEl('p', 'sp-end-note', missed ? `The ${missed === 1 ? 'line' : 'lines'} with ↻ ${missed === 1 ? 'comes' : 'come'} back: this story is first next time.` : 'Every line first time.'));
  return [card];
}

// Keys on Listen and Build: 1–4 pick an answer, P plays the line, Enter goes on (Next line, Check).
function handleStoryPracticeKey(e) {
  const run = state.storyPractice;
  if (storyPage() === 'read' || !run || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.tagName === 'INPUT') return;
  const key = e.key.toLowerCase();
  if (key === 'p') playPracticeLine(els.storyPractice.querySelector('.sp-play'));
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') practiceLine(run.ended ? (e.key === 'ArrowLeft' ? run.lines.length - 1 : -1) : run.pos + (e.key === 'ArrowLeft' ? -1 : 1));
  else if (/^[1-4]$/.test(key) && run.kind === 'listen' && !run.done && getPreferences().listenMode !== 'type') listenPick(+key - 1);
  else if (key === 'enter') {
    e.preventDefault();
    if (run.ended) els.storyPractice.querySelector('.sp-next')?.click();
    else if (run.done) practiceNext();
    else if (run.kind === 'build') buildCheck();
  }
}

// A tapped word (a story's, a Topics row's Thai, or a card back's Thai): say it, light it (`anchor`:
// the story's word or the row's cell; none for a card), and show it in a dialog
// (#word-modal): its transliteration and meaning, the word large, the Topics rows' buttons, and its
// tones. Until 2026-10-11 it was a pop-up under the word; the user wanted more room, for the tones
// above all. Tapping outside it, ✕ or Escape closes it.
let popAnchor = null; // the word or cell it's for (lit: .on)
let vocabPopId = null; // the list a Vocabulary dialog shows (showVocabPop)
let wordPop = null;   // while it's open: { lastFocus, here, back } (popEnter)

// The dialog's ‹ (2026-11-22, the user's call: a phrase opens its words, a word its letters, and each
// took the last one's place with no way back; "the back button will come in handy in other places").
// Each view that fills the frame says how to show itself again (`open`). Going on to another keeps
// the one left, with how far down it was, and ‹ (or Backspace) goes back to it; closing forgets them.
let popReturning = false; // while ‹ shows the one before again: it isn't said again (popSay)

// `home`: a page a close comes back to (closeWordPop): a story, a phrase, a letter, a vowel, a tone
// mark, the tone table; a word isn't one.
function popEnter(open, { home = false } = {}) {
  window.CSS?.highlights?.delete(HOVER_HIGHLIGHT); // a phrase's lit word (showPhrasePop)
  els.wordModal.classList.remove('story'); // a story's dialog (showStoryPop) sets it again
  vocabPopId = null; // a list's (showVocabPop) sets it again
  els.wordModalEn.classList.remove('now-playing'); // its title, while Read says it
  if (!wordPop) wordPop = { lastFocus: document.activeElement, here: null, hereHome: false, back: [] };
  else if (!popReturning && wordPop.here) wordPop.back.push({ open: wordPop.here, scroll: els.wordModalBody.scrollTop, home: wordPop.hereHome });
  wordPop.here = open;
  wordPop.hereHome = home;
  els.wordModalBack.hidden = !wordPop.back.length;
}

function popBack() {
  const prev = wordPop?.back.pop();
  if (!prev) return;
  popReturning = true;
  try {
    prev.open();
  } finally {
    popReturning = false;
  }
  els.wordModalBody.scrollTop = prev.scroll;
  (els.wordModalBack.hidden ? els.wordModalClose : els.wordModalBack).focus({ preventScroll: true });
}

// The word dialog (a word's, a phrase's, a story's, a Vocabulary list's) swipes on a touch screen
// (2026-11-28, the user's pick): down to close, when it's scrolled to its top (else it scrolls); right
// to go back, while ‹ shows. It follows the finger, then closes or goes back past DIALOG_SWIPE px, or
// springs back short of it. Not from the screen's left edge: Safari's own back swipe starts there.
// Touch events, not pointer ones: the body scrolls (pan-y), so a pointer's drag down is cancelled.
const DIALOG_SWIPE = 80;
function bindDialogSwipe() {
  const panel = els.wordModal.querySelector('.modal-panel');
  let g = null;
  panel.addEventListener('touchstart', (e) => {
    g = null;
    if (e.touches.length !== 1 || !wordPop) return;
    const t = e.touches[0];
    if (t.clientX < 24) return;
    g = { x: t.clientX, y: t.clientY, mode: null, d: 0, top: els.wordModalBody.scrollTop <= 0 };
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (!g.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx)) g.mode = dy > 0 && g.top ? 'down' : 'none';
      else g.mode = dx > 0 && wordPop?.back.length ? 'back' : 'none';
      if (g.mode !== 'none') panel.classList.add('dragging');
    }
    if (g.mode === 'none') return;
    e.preventDefault();
    g.d = Math.max(0, g.mode === 'down' ? dy : dx);
    panel.style.transform = g.mode === 'down' ? `translateY(${g.d}px)` : `translateX(${g.d}px)`;
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const { mode, d } = g;
    g = null;
    if (!mode || mode === 'none') return;
    swallowClickUntil = performance.now() + 300; // not a tap on what was under the finger
    const go = d >= DIALOG_SWIPE;
    if (go) panel.style.transform = ''; // closed or the one before shown, in place
    panel.classList.remove('dragging');
    if (!go) {
      panel.style.transform = ''; // eases back (.modal-panel's transition)
      return;
    }
    if (mode === 'down') closeWordPop();
    else popBack();
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
}

// Settings' section pages swipe back on a touch screen (2026-12-03, the user: "add the left swipe to go
// back"), as an iPhone's Settings do and as the word dialog's ‹ swipe (bindDialogSwipe): a drag to the
// right on a section's page moves it with the finger, goes back to the list past DIALOG_SWIPE px and
// springs back short of it. From anywhere on the page. From the screen's left edge too when installed;
// in a Safari tab Safari's own back swipe starts there, so not from there.
function bindSettingsSwipe() {
  const panel = els.settingsModal.querySelector('.modal-panel');
  const moving = [els.settingsSection, els.settingsModal.querySelector('.settings-head')];
  const move = (d) => { for (const el of moving) el.style.transform = d ? `translateX(${d}px)` : ''; };
  let g = null;
  panel.addEventListener('touchstart', (e) => {
    g = null;
    if (e.touches.length !== 1 || !els.settingsModal.classList.contains('in-cat')) return;
    const t = e.touches[0];
    if (t.clientX < 24 && !isInstalled()) return;
    g = { x: t.clientX, y: t.clientY, mode: null, d: 0 };
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (!g.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      g.mode = dx > 0 && Math.abs(dx) > Math.abs(dy) ? 'back' : 'none'; // up or down scrolls the page
      if (g.mode === 'back') els.settingsModal.classList.add('swiping');
    }
    if (g.mode !== 'back') return;
    e.preventDefault();
    g.d = Math.max(0, dx);
    move(g.d);
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const { mode, d } = g;
    g = null;
    if (mode !== 'back') return;
    swallowClickUntil = performance.now() + 300; // not a tap on what was under the finger
    const go = d >= DIALOG_SWIPE;
    if (go) move(0); // the list shown, in place
    els.settingsModal.classList.remove('swiping');
    if (go) closeSettingsCat();
    else move(0); // eases back
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
}

// A dialog says what it opens on, but not when ‹ comes back to it.
function popSay(say) {
  if (!popReturning) speak(say);
}

function showWordPop(anchor, card) {
  if (isPhraseCard(card)) return showPhrasePop(anchor, card); // a phrase has its own (2026-11-22)
  if (state.storyReading.active) pauseReadStories(); // its word takes over the sound, until Read carries on
  popSay(cardSay(card));
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  anchor?.classList.add('on');
  els.wordModalTr.textContent = card.translit;
  els.wordModalEn.textContent = card.english;
  // The word again, large: tapping a part of it (a letter, a vowel, a tone mark) says that part's
  // name, as in the spelling (ค → คอ ควาย), and lights it briefly (partAt, 2026-10-09). Spelling it
  // aloud lights up each part as it's read (lightParts).
  const wordBox = document.createElement('div');
  wordBox.className = 'word-box'; // holds the highlights (lightParts, flashPart)
  const big = document.createElement('div');
  big.className = 'pop-word';
  big.lang = 'th';
  big.textContent = card.thai;
  wordBox.append(big);
  big.addEventListener('click', (e) => {
    const hit = tappedPart(big, card, e.clientX, e.clientY);
    if (!hit) return;
    wordBox.querySelectorAll('.pop-reading').forEach((x) => x.remove()); // speaking stops any spelling
    speak(hit.say, 'sp');
    flashPart(wordBox, hit.boxes);
  });
  // Under the big word, the Topics rows' three buttons (2026-10-09, the user's request): add to or
  // remove from Flashcards, spell it aloud (lighting each part as it's read), and play it.
  const actions = document.createElement('div');
  actions.className = 'pop-actions';
  const key = cardKey(card);
  const rv = reviewButton(key, card.thai);
  if (!card.alpha && !card.time) actions.append(rv); // the Alphabet's Cards hold every letter, and a time (Time's) isn't a card: nothing to add
  if (spellingFor(card)) {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'pop-spell';
    sp.append(spellIcon());
    sp.title = `Spell ${card.thai} aloud`;
    sp.setAttribute('aria-label', sp.title);
    sp.addEventListener('click', () => speakSpelling(card, [sp], { onStep: (step) => lightParts(big, step?.at) }));
    actions.append(sp);
  }
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak' + (sayingNow(cardSay(card)) ? ' playing' : ''); // lit while it plays (markSpeakers)
  play.dataset.say = cardSay(card);
  play.title = `Play ${card.thai}`;
  play.setAttribute('aria-label', play.title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, cardSay(card)));
  actions.append(play);
  // Vocabulary's answer (2026-11-22), on a row of its own under the round buttons (2026-12-01, the
  // user's call: at 390 it sat beside them, and jumped under them once known, "✓" making it wider).
  if (!card.alpha && !card.time) actions.append(Object.assign(document.createElement('div'), { className: 'know-row' }).appendChild(knowButton(card.thai)).parentNode);
  // Under them, the word's tones (tones.js), closed to a row until tapped; then the word in the
  // stories (contextSection); then its topics (topicsSection, 2026-11-22).
  const tones = toneSection(card, big);
  const context = contextSection(card);
  const topics = topicsSection(card, key);
  // A Symbols card (◌็ ◌ั ◌์ ๆ ฯ ฯลฯ): the words with it, as a letter's dialog has (2026-12-07); it's a
  // dialog in its own right then, so a word opened from it closes back to it.
  const symbol = card.alphaSet === 'symbols' ? card.thai.replace('◌', '') : null;
  const symbolWords = symbol && glyphWordsSection(`symbol:${symbol}`, `Words with ${card.thai}`, glyphMatchers.text(symbol));
  popEnter(() => showWordPop(anchor, card), { home: !!symbol });
  const clf = clfData && clfSection(card);
  els.wordModalBody.replaceChildren(wordBox, actions, ...[clf, tones?.el, context, topics, symbolWords].filter(Boolean));
  if (!clfData && !card.alpha && !card.time) loadClf().then(() => { // fetched the first time a word opens
    const sec = clfData && wordModalShows(card) && clfSection(card);
    if (sec) actions.after(sec);
  });
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  fitPopWord(big);
  tones?.shown();
  els.wordModalClose.focus({ preventScroll: true });
}

// A noun's classifier, under its buttons, a line each (2026-12-02, the user: "add classifiers to the word
// page for nouns", then "make it a one liner with a link and speaker"; it was a block as the classifier
// dialog's examples, what it counts, the phrase's transliteration and English, any note): "Classifier",
// the classifier, which opens its dialog (‹ back here), what it counts in English ("trees, posts"; the
// user: "I don't care about the long thai text like ต้นไม้สามต้น"; it was the counted phrase), and ▶,
// which says the counted phrase. A few nouns have two (ต้นไม้: ต้น and กระถาง), a line each. By the noun's
// `cards` (tools/classifiers.py), not its Thai alone: หนัง "leather" isn't counted in films (เรื่อง),
// nor a classifier's own card by itself; 203 word cards.
function clfSection(card) {
  const key = cardKey(card);
  // A classifier once, though the noun is among its examples and its `more` both (ร้านดอกไม้).
  const hits = clfData.classifiers.map((c) => [...c.nouns, ...(c.more || [])].find((n) => n.cards?.includes(key))).filter(Boolean);
  // A noun counted by itself (สามประเทศ; the data's `self`): "itself", a link when it's a classifier too.
  const self = (clfData.self || []).find((n) => n.cards.includes(key));
  // A classifier the section doesn't have (ร้าน, แอป; งาน for events): its Thai, plain, and what it counts.
  const plain = (clfData.plain || []).filter((n) => n.cards.includes(key));
  if (!hits.length && !self && !plain.length) return null;
  const label = hits.length + plain.length + (self ? 1 : 0) > 1 ? 'Classifiers' : 'Classifier';
  const box = popEl('div', 'pop-clf');
  hits.forEach((n, i) => {
    // What it counts opens the classifier too (the user: "that part should be clickable too"); the
    // classifier is the one tab stop.
    const link = clfLink(n.clf, 'pop-clf-link');
    const counts = popEl('span', 'pop-clf-counts', n.clf.counts.replace(/; /g, ', '));
    counts.title = `Open ${n.clf.thai}`;
    counts.addEventListener('click', () => showClfPop(link, n.clf));
    box.append(popEl('span', 'pop-clf-label', i ? '' : label), link, counts, clfPlay(n.phrase, `Play ${n.phrase}: ${n.phraseEnglish}`));
  });
  for (const n of plain) {
    box.append(popEl('span', 'pop-clf-label', box.childElementCount ? '' : label), clfThai('span', 'pop-clf-link pop-clf-self', n.clf),
      popEl('span', 'pop-clf-counts plain', n.counts), clfPlay(n.phrase, `Play ${n.phrase}: ${n.phraseEnglish}`));
  }
  if (self) {
    const as = self.link ? clfData.classifiers.find((c) => c.thai === self.thai) : null;
    // The word in the classifier's place: a link in the accent when it's a classifier too (คน).
    const it = as ? clfLink(as, 'pop-clf-link') : clfThai('span', 'pop-clf-link pop-clf-self', self.thai);
    const said = popEl('span', 'pop-clf-counts', `itself: ${self.phraseEnglish}`);
    if (as) {
      said.title = `Open ${as.thai}`;
      said.addEventListener('click', () => showClfPop(it, as));
    } else said.classList.add('plain');
    box.append(popEl('span', 'pop-clf-label', box.childElementCount ? '' : label), it, said, clfPlay(self.phrase, `Play ${self.phrase}: ${self.phraseEnglish}`));
  }
  preloadClf([...hits, ...plain, ...(self ? [self] : [])].map((n) => n.phrase));
  return box;
}
// The word dialog still on this card (an async addition's check).
const wordModalShows = (card) => !els.wordModal.hidden && els.wordModalBody.querySelector('.pop-word')?.textContent === card.thai && !els.wordModalBody.querySelector('.pop-clf');

// On a phone the word (and letter) dialog sits between the pinned top row and the tab bar (mobile.css),
// leaving both in sight and in reach (the user's call, 2026-10-14): it starts where the row ends.
function showWordModal() {
  const rows = PHONE_LAYOUT.matches ? [...document.querySelectorAll('.section-bar, .dict-top, .time-top, .vocab-top')].map((e) => e.getBoundingClientRect()).filter((r) => r.height) : [];
  els.wordModal.style.setProperty('--modal-top', `${Math.round(Math.max(0, ...rows.map((r) => r.bottom)))}px`);
  els.wordModal.hidden = false;
  setModalOpen(true);
}

// The user closing the dialog (✕, the backdrop, Escape, a swipe down): a word or phrase opened from
// a story goes back to the story, not out to the stories list under it (2026-11-28, the user's call:
// "When you close the word dialog, the app should drop you back in the story"); then a close shuts it.
// The same day (the user's call) a phrase's, a letter's, a vowel's, a mark's and the tone table's too:
// the latest such page in the stack (popEnter's `home`), however deep.
function closeWordPop() {
  const at = wordPop ? wordPop.back.findLastIndex((b) => b.home) : -1;
  if (at < 0) {
    hideWordPop();
    return;
  }
  wordPop.back.length = at + 1;
  popBack();
}

function hideWordPop() {
  window.CSS?.highlights?.delete(HOVER_HIGHLIGHT);
  popAnchor?.classList.remove('on');
  popAnchor = null;
  if (!wordPop) return;
  if (storyRunOn()) stopReadStories(); // a story's Read ends with its dialog (2026-11-22)
  state.readingId = null;
  els.wordModal.classList.remove('story');
  vocabPopId = null;
  const { lastFocus } = wordPop;
  wordPop = null;
  els.wordModal.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])'));
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}

// ---------- the phrase dialog (showPhrasePop) ----------
// A phrase's own dialog (2026-11-22, the user's call: phrases a part of the app as words and letters
// are, starting with this). Phrases had the word dialog, which left out what a phrase needs: its note
// (an idiom's literal meaning, a pattern's rule) wasn't shown, its words weren't told apart, and the
// Tones gave every syllable's rule and the whole table. Top to bottom: the phrase large, a tap on a
// word opening that word, which says it ("open sounds cool, let's try it and see how it feels");
// Add to Cards and Play (no Spell: a sentence spelt aloud isn't something you'd use); the note; its
// words one by one, each opening its own; the Tones as just the strip of syllables ("strip only. user
// can get the details from the word pages"); the stories' lines with it; and its topics.
// A phrase is a card in a topic of phrases (`phrases: true`; since 2026-11-14 a topic is all words or
// all phrases), not isPhrase's guess, which takes สีแดง for one.
function isPhraseCard(card) {
  if (card.alpha || card.time) return false;
  return !!state.cardIndex.get(cardKey(card))?.deckIds.some((id) => deckOfId(id)?.phrases);
}

const popEl = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
const HOVER_HIGHLIGHT = 'pop-word-hover';

function showPhrasePop(anchor, card) {
  if (state.storyReading.active) pauseReadStories();
  popSay(cardSay(card));
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  anchor?.classList.add('on');
  els.wordModalTr.textContent = card.translit;
  els.wordModalEn.textContent = card.english;
  const key = cardKey(card);
  // Where each word is in the Thai (phraseSpans), so a tapped letter (partAt) finds its word. The Thai
  // stays one piece of text, as the word dialog's, for the Tones to light a syllable's letters
  // (lightParts).
  const words = phraseWords(card) || [];
  const spans = (words.length && phraseSpans(card.thai, words)) || [];
  const wordBox = popEl('div', 'word-box');
  const big = popEl('div', 'pop-word pop-phrase', card.thai);
  big.lang = 'th';
  big.title = spans.length ? 'Tap a word to open it' : `Play ${card.thai}`;
  big.addEventListener('click', (e) => {
    if (!spans.length) return speak(cardSay(card)); // a saying with no words listed (ช้าๆ ได้พร้าเล่มงาม)
    const n = wordAt(e.clientX, e.clientY);
    if (n >= 0) showWordPop(null, words[n]);
  });
  // A mouse over a word lights it, as a word on a Topics row does (2026-11-22, the user's call). In
  // the accent by the CSS Custom Highlight API (::highlight(pop-word-hover)), so the phrase stays one
  // piece of text; a browser without it just doesn't light. Not on touch, which has no hover.
  const wordAt = (x, y, reach) => {
    const hit = partAt(big, x, y, reach);
    return hit ? spans.findIndex(([a, b]) => hit.i >= a && hit.i < b) : -1;
  };
  if (spans.length && window.CSS?.highlights) {
    let lit = -1;
    let frame = 0;
    const light = (n) => {
      if (n === lit) return;
      lit = n;
      big.style.cursor = n < 0 ? 'default' : '';
      if (n < 0) return CSS.highlights.delete(HOVER_HIGHLIGHT);
      const range = document.createRange();
      range.setStart(big.firstChild, spans[n][0]);
      range.setEnd(big.firstChild, spans[n][1]);
      CSS.highlights.set(HOVER_HIGHLIGHT, new Highlight(range));
    };
    big.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (big.isConnected) light(wordAt(e.clientX, e.clientY, 6));
      });
    });
    big.addEventListener('pointerleave', () => light(-1));
  }
  wordBox.append(big);
  const actions = playButton(cardSay(card), `Play ${card.thai}`);
  actions.prepend(reviewButton(key, card.thai));
  const know = popEl('div', 'know-row');
  know.append(knowButton(card.thai, 'phrase'));
  actions.append(know);
  const parts = [wordBox, actions];
  if (card.note) parts.push(noteText(popEl('p', 'letter-note'), card.note));
  if (spans.length) parts.push(phraseWordList(words));
  const tones = toneSection(card, big, { stripOnly: true });
  if (tones) parts.push(tones.el);
  const context = contextSection(card);
  if (context) parts.push(context);
  const topics = topicsSection(card, key);
  if (topics) parts.push(topics);
  popEnter(() => showPhrasePop(anchor, card), { home: true });
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  fitPopPhrase(big);
  els.wordModalClose.focus({ preventScroll: true });
}

// The phrase large: it wraps, and shrinks only past two lines (to 28 px at the least, when a long
// saying takes more).
function fitPopPhrase(el) {
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize);
  const lines = () => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
  while (lines() > 2 && size > 28) {
    size = Math.max(28, size - 2);
    el.style.fontSize = `${size}px`;
  }
}

// Its words in order, a repeated one again (read down, they're the saying's literal sense), each
// with its transliteration and meaning, which open the word's dialog (‹ comes back); then Add to Cards,
// Play and › (the same), as a Topics row has them (2026-11-22, the user's request).
function phraseWordList(words) {
  const box = popEl('div', 'pop-words');
  const list = popEl('div', 'pw-list');
  for (const w of words) {
    const row = popEl('div', 'pw-row');
    const open = popEl('button', 'pw-open');
    open.type = 'button';
    open.title = `Open ${w.thai}`;
    const head = popEl('span', 'pw-head');
    const th = popEl('span', 'pw-th', w.thai);
    th.lang = 'th';
    head.append(th, popEl('span', 'pw-tr', w.translit));
    open.append(head, popEl('span', 'pw-en', w.english));
    open.addEventListener('click', () => showWordPop(null, w));
    const say = cardSay(w);
    const play = popEl('button', 'row-speak' + (sayingNow(say) ? ' playing' : '')); // lit while it plays (markSpeakers)
    play.type = 'button';
    play.dataset.say = say;
    play.title = `Play ${w.thai}`;
    play.setAttribute('aria-label', play.title);
    play.append(speakerIcon());
    play.addEventListener('click', () => speakerPress(play, say));
    const go = popEl('button', 'pw-go');
    go.type = 'button';
    go.title = `Open ${w.thai}`;
    go.setAttribute('aria-label', go.title);
    go.append(lineIcon('go-icon', '0 0 24 24', 'M9 5l7 7-7 7'));
    go.addEventListener('click', () => showWordPop(null, w));
    const actions = popEl('span', 'pw-actions');
    actions.append(reviewButton(cardKey(w), w.thai), play, go);
    row.append(open, actions);
    list.append(row);
  }
  box.append(popEl('div', 'tones-head', 'Word by word'), list);
  return box;
}

// The topics it's in (a word's, 2026-11-22, the user's request, "similar to phrases": at most six, มา's),
// each opening on the Words page's List with it lit (showWordInTopic). Not the stories, which In stories
// has; none for a letter or a time (in no topic).
function topicsSection(card, key = cardKey(card)) {
  const ids = (state.cardIndex.get(key)?.deckIds || []).filter((id) => deckOfId(id) && !isPassage(id));
  if (!ids.length) return null;
  const box = popEl('div', 'pop-topics');
  box.append(popEl('div', 'tones-head', ids.length > 1 ? 'Topics' : 'Topic'));
  for (const id of ids) {
    const name = deckOfId(id).name;
    const b = popEl('button', 'ctx-from');
    b.type = 'button';
    b.title = `Open "${name}" at ${card.thai}`;
    b.append(name, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
    b.addEventListener('click', () => {
      hideWordPop();
      showWordInTopic(key, id);
    });
    box.append(b);
  }
  return box;
}

// ---------- the word in the stories (contextSection) ----------
// At the foot of the word dialog, the lines of the stories that use it (2026-10-21, the user's pick
// from a list of ideas: a word sticks better in a sentence). Each is the story's line as Read shows
// it, the word picked out, with its ▶ (the words lit as it plays, as on Read) and the story's name,
// which opens it there with the word lit (openReading). Three to start, five more a press.
// Which lines: whole sentences (not the end of one carried over from the line before, whose English
// starts in lower case or the line's ends in a comma), easiest stories first, then shortest, one a
// story before a second from any. Not a speaker's label ("คนขับ:"). The Southern, Isan and Northern
// stories only for their own words, so a standard word isn't shown among dialect ones.
// A phrase (พูดช้า ๆ ได้ไหม) is a run of a line's words; a word is a whole one (ไป, not in ไปรษณีย์).
const CONTEXT_FIRST = 3;
const CONTEXT_MORE = 5;
const DIALECT_CATEGORIES = new Set(['Southern Thai', 'Isan Thai', 'Northern Thai']);
const STORY_GROUP_RANK = { Easy: 0, 'Little Stories': 1, Medium: 2, Harder: 3 };

// A line's words in order: `space` before one a real space, `label` a speaker's.
function lineWords(th) {
  const words = [];
  th.split(' ').forEach((chunk, i) => chunk.split('|').forEach((tok, j) => {
    const label = tok.endsWith(':');
    words.push({ w: (label ? tok.slice(0, -1) : tok).replace(/_/g, ' '), label, space: i > 0 && j === 0 });
  }));
  return words;
}

// A word only in the Southern, Isan or Northern topics.
function dialectOnly(card) {
  const topics = (state.cardIndex.get(cardKey(card))?.deckIds || []).map(deckOfId).filter((d) => d && !d.passage);
  return topics.length > 0 && topics.every((d) => DIALECT_CATEGORIES.has(d.category));
}

// Every whole-sentence line of the stories, once, when first wanted.
let storyLines = null;
function allStoryLines() {
  if (storyLines) return storyLines;
  storyLines = [];
  for (const d of state.decks) {
    if (!d.passage) continue;
    const dialect = d.cards.some(dialectOnly);
    const rank = STORY_GROUP_RANK[d.group] ?? 4;
    for (const line of d.passage) {
      const en = line.en.trim();
      if (/^[a-z]/.test(en) || /[,;]$/.test(en)) continue;
      const say = sentenceText(line.th);
      storyLines.push({ d, line, say, dialect, rank, words: lineWords(line.th) });
    }
  }
  return storyLines;
}

// The lines with the word (or phrase), in the order to show them, each with where it is in the line.
function storyExamples(card) {
  const target = card.thai.replace(/ /g, '');
  const dialectOk = dialectOnly(card);
  const found = [];
  const seen = new Set();
  for (const l of allStoryLines()) {
    if ((l.dialect && !dialectOk) || seen.has(l.say) || !l.say.replace(/ /g, '').includes(target)) continue;
    const hits = new Set();
    l.words.forEach((x, i) => {
      if (x.label) return;
      let run = '';
      for (let j = i; j < l.words.length && !l.words[j].label && run.length < target.length; j++) {
        run += l.words[j].w.replace(/ /g, '');
        if (run === target) for (let k = i; k <= j; k++) hits.add(k);
      }
    });
    if (!hits.size) continue;
    seen.add(l.say);
    found.push({ ...l, hits });
  }
  found.sort((a, b) => a.rank - b.rank || a.say.length - b.say.length);
  const first = new Set();
  const lead = found.filter((x) => !first.has(x.d.id) && first.add(x.d.id));
  return [...lead, ...found.filter((x) => !lead.includes(x))];
}

function contextSection(card) {
  if (card.alpha) return null; // a letter (the Alphabet's)
  const found = storyExamples(card);
  if (!found.length) return null;
  loadWordTimings();
  const box = document.createElement('div');
  box.className = 'pop-context';
  const lines = document.createElement('div');
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'ghost ctx-more';
  let shown = 0;
  const show = (n) => {
    lines.append(...found.slice(shown, shown + n).map((x) => contextLine(x, card)));
    shown = Math.min(found.length, shown + n);
    more.hidden = shown >= found.length;
    more.textContent = `Show ${Math.min(CONTEXT_MORE, found.length - shown)} more`;
  };
  more.addEventListener('click', () => show(CONTEXT_MORE));
  show(CONTEXT_FIRST);
  box.append(Object.assign(document.createElement('div'), { className: 'tones-head', textContent: 'In stories' }), lines, more);
  return box;
}

function contextLine(x, card) {
  const row = document.createElement('div');
  row.className = 'ctx-line';
  row.dataset.say = x.say; // lightSpokenWord finds the line by it
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak reader-play';
  play.dataset.say = x.say;
  play.title = 'Play the sentence';
  play.setAttribute('aria-label', play.title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, x.say));
  // The Thai, the transliteration from the story's own cards, as Read builds them (renderReader).
  const own = new Map(x.d.cards.map((c) => [c.thai, c]));
  const th = Object.assign(document.createElement('p'), { className: 'ctx-th', lang: 'th' });
  const tr = [];
  let at = 0;
  x.words.forEach((word, i) => {
    if (word.space) th.append(' ');
    const c = word.label ? -1 : x.say.indexOf(word.w, at);
    if (c >= 0) at = c + word.w.length;
    const span = Object.assign(document.createElement('span'), { className: 'ctx-w' + (x.hits.has(i) ? ' hit' : ''), textContent: word.w });
    if (c >= 0) Object.assign(span.dataset, { c0: c, c1: c + word.w.length });
    th.append(span);
    if (word.label) th.append(':');
    const tl = word.w === 'ๆ' && tr.length ? tr[tr.length - 1] : own.get(word.w)?.translit; // as Read's (renderReader)
    if (tl || word.w) tr.push((tl || word.w) + (word.label ? ':' : ''));
  });
  const from = document.createElement('button');
  from.type = 'button';
  from.className = 'ctx-from';
  from.append(x.d.name, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
  from.title = `Open "${x.d.name}" on Read`;
  from.addEventListener('click', () => openReading(x.d.id, card.thai));
  const body = document.createElement('div');
  body.className = 'ctx-body';
  body.append(th,
    Object.assign(document.createElement('p'), { className: 'ctx-tr', textContent: tr.join(' ') }),
    Object.assign(document.createElement('p'), { className: 'ctx-en', textContent: x.line.en }),
    from);
  row.append(play, body);
  return row;
}

// ---------- tones (tones.js) ----------

// The word dialog's Tones (2026-10-11, the user's request): a strip with each syllable's tone drawn,
// its transliteration and the tone's name; the rule for the syllable picked (the first, to start),
// row by row (toneRule); and its cell in the tone table (toneTable). Picking a syllable lights its
// letters in the big word and says it. Always open since 2026-10-14 (the user's call); it was a
// row of small curves that opened, open or closed remembered in prefs.popTones.
// { el, shown } (call shown() once the dialog is showing, to light the picked syllable), or null for
// a word whose Thai can't be matched to its transliteration.
// `stripOnly` (a phrase's, 2026-11-22, the user's call): just the strip, the syllables smaller and kept
// together by word, so a line breaks between words; a tap says the syllable and lights it, and
// nothing's picked to start. The rules are in each word's dialog.
function toneSection(card, big, { stripOnly = false } = {}) {
  const syls = toneBreakdown(card.thai, card.translit);
  if (!syls?.length) return null;
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const newWord = (n) => n > 0 && syls[n].word !== syls[n - 1].word;
  const box = el('div', 'pop-tones');

  const panel = el('div', 'tones-panel');
  const strip = el('div', 'tones-strip' + (stripOnly ? ' phrase' : ''));
  const detail = el('div', 'tones-detail');
  const table = el('div', 'tones-table-box');
  let picked = 0;
  const pick = (n, { say = false } = {}) => {
    picked = n;
    const syl = syls[n];
    strip.querySelectorAll('.tone-syl').forEach((b, k) => b.setAttribute('aria-pressed', String(k === n)));
    if (!stripOnly) {
      detail.replaceChildren(...toneRule(syl));
      table.replaceChildren(...toneTable(syl));
    }
    if (say) speak(syl.said, sampleUrl(syl.said, 'sp') ? 'sp' : 'th');
    lightParts(big, syl.at);
  };
  let group = strip;
  syls.forEach((syl, n) => {
    if (stripOnly && (n === 0 || newWord(n))) strip.append(group = el('span', 'tone-word'));
    const b = el('button', `tone-syl tone-${syl.tone}` + (syl.exception ? ' exception' : '') + (newWord(n) && !stripOnly ? ' word-start' : ''));
    b.type = 'button';
    b.append(toneCurve(syl.tone), el('span', 'tone-tl', syl.tl), el('span', 'tone-name', syl.tone));
    b.title = `${syl.said} ${syl.tl}: ${syl.tone} tone`;
    b.addEventListener('click', () => pick(n, { say: true }));
    group.append(b);
  });
  if (stripOnly) panel.append(strip, el('p', 'tones-hint', 'Tap a syllable to hear it.'));
  else panel.append(strip, ...(syls.length > 1 ? [el('p', 'tones-hint', 'Tap a syllable to see its rule.')] : []), detail, table);

  box.append(el('div', 'tones-head', 'Tones'), panel);
  return { el: box, shown: () => { if (!stripOnly) pick(picked); } };
}

// Why a vowel isn't written (tones.js hiddenVowel), under the Vowel row (2026-10-12, the user's
// question about กก).
const HIDDEN_WHY = {
  o: 'Two consonants with no vowel between them are read with a short o (สระโอะลดรูป: โ-ะ drops its form before a final), as in คน, นก, รถ.',
  a: 'A consonant with no vowel of its own, before the next syllable, is read with a short a, as in สบาย (สะ-บาย).',
  aw: 'Read with ɔɔ, as in บริษัท (บอ-ริ-สัด): mostly in words from Pali and Sanskrit.',
  awR: 'A final ร, said -n, with ɔɔ before it, as in อักษร and ละคร.',
};

// One syllable's rule, as rows: the consonant's class, the tone mark, then what makes the syllable
// live or dead (its vowel's length and its final) and which it is, and the tone. With a tone mark,
// the mark decides on its own, which the Syllable row says (the middle three rows were dimmed for
// it at first, which read as a glitch). For an exception: the rules' tone and the one said. Then any
// note.
function toneRule(s) {
  const rows = document.createElement('dl');
  rows.className = 'tone-rows';
  const row = (label, ...content) => {
    const dt = Object.assign(document.createElement('dt'), { textContent: label });
    const dd = document.createElement('dd');
    dd.append(...content);
    rows.append(dt, dd);
    return [dt, dd];
  };
  const thai = (text) => Object.assign(document.createElement('span'), { className: 'tone-th', textContent: text, lang: 'th' });
  const why = (text) => Object.assign(document.createElement('span'), { className: 'tone-why', textContent: text });
  const toneName = (tone) => {
    const out = Object.assign(document.createElement('span'), { className: `tone-${tone}`, textContent: `${tone} · ` });
    out.append(thai(TONE_THAI[tone]));
    return out;
  };
  row('Class', thai(s.clsLetter), ` ${CLASS_NAMES[s.cls]}`, ...(s.clsWhy ? [why(s.clsWhy)] : []));
  row('Mark', s.mark ? thai(`◌${s.mark} ${MARK_NAMES[s.mark]}`) : 'none');
  const vowelNote = s.writtenLong !== s.long ? [why(`written ${s.writtenLong ? 'long' : 'short'}, said ${s.long ? 'long' : 'short'}`)] : [];
  const f = s.final;
  row('Vowel', `${s.long ? 'long' : 'short'} `, thai(s.vowelName), ...(s.vowelHidden ? [' unwritten', why(HIDDEN_WHY[s.vowelHidden])] : []), ...vowelNote);
  row('Final', ...(f ? [`-${f.sound} `, ...(f.letter ? [thai(f.letter)] : [' in ', thai(f.part)]), why(f.stop ? 'stops the sound' : 'can be held')] : ['none']));
  // Why, unless the final row has said it.
  row('Syllable', `${s.live ? 'live' : 'dead'} `, thai(s.live ? 'คำเป็น' : 'คำตาย'),
    ...(s.mark ? [why("With a tone mark this doesn't matter: the mark decides.")]
      : f ? [] : [why(s.long ? 'a long vowel can be held' : 'a short vowel stops short')]));
  if (s.exception) {
    row('Rules give', toneName(s.rule));
    row('Said', toneName(s.tone))[1].classList.add('tone-said');
  } else {
    row('Tone', toneName(s.tone))[1].classList.add('tone-said');
  }
  const out = [rows];
  if (s.note) out.push(Object.assign(document.createElement('p'), { className: 'tone-note', textContent: s.note }));
  return out;
}

// The whole tone table, every class against live, dead and the four marks, each cell a tone's curve,
// with the cell the syllable's rule uses picked out (for an exception, the tone the rules give).
// Then the five tones as a key.
const TABLE_HEADS = { live: 'live', deadShort: 'dead, short', deadLong: 'dead, long' };
function toneTable(s) {
  const table = document.createElement('table');
  table.className = 'tone-table';
  const th = (text, attrs = {}) => Object.assign(document.createElement('th'), { textContent: text, ...attrs });
  const head1 = document.createElement('tr');
  head1.append(th(''), th('no mark', { colSpan: 3 }), th('tone mark', { colSpan: 4 }));
  const head2 = document.createElement('tr');
  head2.append(th(''), ...TABLE_COLUMNS.map((c) => {
    const cell = th(TABLE_HEADS[c] || `◌${c}`);
    if (!TABLE_HEADS[c]) cell.lang = 'th';
    return cell;
  }));
  const thead = document.createElement('thead');
  thead.append(head1, head2);
  const tbody = document.createElement('tbody');
  for (const cls of ['M', 'H', 'L']) {
    const tr = document.createElement('tr');
    tr.append(th(CLASS_NAMES[cls], { scope: 'row' }));
    for (const col of TABLE_COLUMNS) {
      const td = document.createElement('td');
      const tone = tableTone(cls, col);
      if (tone) {
        td.className = `tone-${tone}`;
        td.title = tone;
        td.append(toneCurve(tone, { staff: false }));
        if (cls === s.cls && col === s.column) td.classList.add('on');
      }
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(thead, tbody);
  const key = document.createElement('div');
  key.className = 'tone-key';
  for (const tone of ['mid', 'low', 'falling', 'high', 'rising']) {
    const k = Object.assign(document.createElement('span'), { className: `tone-${tone}` });
    k.append(toneCurve(tone, { staff: false }), tone);
    key.append(k);
  }
  return [Object.assign(document.createElement('h3'), { className: 'tones-table-title', textContent: 'The tone table' }), table, key];
}

// A tone's pitch, drawn: a curve on a faint three-line staff (the top, middle and bottom of the
// voice), in the tone's colour (--tone-*). Without the staff, small, for the closed Tones row.
const TONE_PATHS = {
  mid: 'M3 10.5H33',
  low: 'M3 14.5C13 15 23 16.5 33 17.5',
  falling: 'M3 6.5C12 3 20 5 33 17.5',
  high: 'M3 7C14 7 24 6 33 2.5',
  rising: 'M3 13C11 18 21 18 33 4',
};
function toneCurve(tone, { staff = true } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', `tone-curve tone-${tone}`);
  svg.setAttribute('viewBox', '0 0 36 20');
  svg.setAttribute('aria-hidden', 'true');
  if (staff) {
    for (const y of [2.5, 10.5, 18]) {
      const line = document.createElementNS(NS, 'path');
      line.setAttribute('d', `M1 ${y}H35`);
      line.setAttribute('class', 'tone-staff');
      svg.append(line);
    }
  }
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', TONE_PATHS[tone]);
  path.setAttribute('class', 'tone-line');
  svg.append(path);
  return svg;
}

// The big word fits the pop-up: a long word or phrase gets smaller rather than overflowing.
function fitPopWord(el) {
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 1 && size > 22) {
    size -= 4;
    el.style.fontSize = `${size}px`;
  }
}

// The parts of the big word and where each is: [{ i (its index in the word), step (letterStep's
// { show, say }), box }]. Thai stacks vowels and tone marks above and below a letter, and a mark in an
// element of its own isn't drawn on its letter in every browser, so the word stays one piece of text
// and this works from its geometry. Each letter cluster (a letter with the marks above and below
// it) is measured with a Range; then heights split it: under the baseline, a vowel below (ุ ู); above
// the letter's own top, a mark above (with two, ที่, the tone mark on top of the vowel); the letter in
// between. ำ is half beside its letter, so it takes the cluster's right part.
const MARK_ABOVE = /[ัิีึื็่้๊๋์ํ]/;
const MARK_BELOW = /[ฺุู]/;
let glyphCanvas = null;

function partBoxes(el) {
  const node = el.firstChild;
  if (node?.nodeType !== Node.TEXT_NODE) return []; // e.g. Listen's sound button in place of the Thai
  const text = node.data;
  const clusters = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const joins = MARK_ABOVE.test(ch) || MARK_BELOW.test(ch) || ch === 'ำ';
    if (joins && clusters.length) clusters[clusters.length - 1].push(i);
    else clusters.push([i]);
  }
  const range = document.createRange();
  const rects = clusters.map((c) => {
    range.setStart(node, c[0]);
    range.setEnd(node, c[c.length - 1] + 1);
    return range.getBoundingClientRect();
  });
  if (!rects.length) return [];
  // The baseline: an empty inline-block put after the text sits on it (on the last line). Every line's
  // box is the same height, so each cluster's baseline is the same distance below its line's top: a
  // phrase that wraps on a card works too.
  const marker = Object.assign(document.createElement('span'), { style: 'display:inline-block;width:0;height:0' });
  el.append(marker);
  const below0 = marker.getBoundingClientRect().bottom - rects[rects.length - 1].top;
  marker.remove();
  const ascent = (t) => measureGlyphs(el, t).actualBoundingBoxAscent;
  const parts = [];
  clusters.forEach((c, n) => {
    const r = rects[n];
    const baseline = r.top + below0;
    const [base, ...marks] = c;
    const above = marks.filter((i) => MARK_ABOVE.test(text[i]));
    const below = marks.filter((i) => MARK_BELOW.test(text[i]));
    const am = marks.find((i) => text[i] === 'ำ');
    const top = baseline - ascent(text[base]); // the top of the letter itself
    const right = am === undefined ? r.right : r.left + r.width * 0.55;
    const add = (i, top, bottom, left = r.left, rgt = right) => {
      const step = letterStep(text[i]);
      if (step) parts.push({ i, step, box: { left, right: rgt, top, bottom } });
    };
    add(base, above.length ? top : r.top, below.length ? baseline : r.bottom);
    if (above.length === 1) add(above[0], r.top, top);
    if (above.length > 1) {
      const split = baseline - ascent(text[base] + text[above[0]]); // the top of the lower mark
      add(above[0], split, top);
      add(above[above.length - 1], r.top, split);
    }
    if (below.length) add(below[0], baseline, r.bottom);
    if (am !== undefined) add(am, r.top, r.bottom, right, r.right);
  });
  return parts;
}

// The part of the big word at (x, y), or the nearest within `reach` of it; null if none. (On a card,
// where a tap anywhere else turns it, the reach is short.)
// The part of `card`'s Thai, shown as the text of `el`, at (x, y): { say, boxes }, or null. A tap on
// any part of a vowel written in several parts (เ-ีย, เ-า) says the whole vowel and lights all its
// parts, as its spelling does (2026-10-10, the user's request), unless spelling is set to letter names
// as written; elsewhere, the part's own name.
function tappedPart(el, card, x, y, reach) {
  const hit = partAt(el, x, y, reach);
  if (!hit) return null;
  const vowel = getSettings().spellingStyle !== 'letters' && card && el.firstChild?.data === card.thai
    && vowelSpelling(card.thai, card.translit)?.[0].find((step) => step.vowel && step.at.includes(hit.i));
  if (!vowel) return { say: hit.step.say, boxes: [hit.box] };
  return { say: vowel.say, boxes: partBoxes(el).filter((p) => vowel.at.includes(p.i)).map((p) => p.box) };
}

function partAt(el, x, y, reach = 30) {
  let best = null;
  let bestDist = Infinity;
  for (const p of partBoxes(el)) {
    const b = p.box;
    const dx = x < b.left ? b.left - x : x > b.right ? x - b.right : 0;
    const dy = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0;
    if (dx * 3 + dy < bestDist) {
      bestDist = dx * 3 + dy;
      best = p;
    }
  }
  return bestDist <= reach ? best : null;
}

// A tap on the large Thai of a Thai → English front (2026-10-09, the user's request), instead of turning
// the card: a letter, vowel or tone mark says its name and lights up, as in the word dialog. `el` is the
// Thai showing (cardThaiShown, recallThaiShown) or null. True if the tap was on the Thai. (A back's Thai
// opens the dialog: tapCardBack.)
const CARD_TAP_REACH = 8;

// A tap on a card back's words (`els`: its Thai, transliteration and English) opens the dialog for `card`
// (2026-10-11, the user's request). Not only on the letters (2026-12-12, the user: "sometimes it does,
// sometimes it flips the card"): the tap had to land on the line itself, as small as 30 x 20 for a short
// word's transliteration, and a few px off it turned the card. Each line now reaches BACK_TAP_X and
// BACK_TAP_Y round its text, at least 44 tall (style guide) and with no gap between the lines. The rest
// of the card still turns it. True if it opened.
const BACK_TAP_X = 24;
const BACK_TAP_Y = 14;
function tapCardBack(els, e, card) {
  if (!card) return false;
  const on = els.some((el) => {
    if (!el || el.hidden || !el.textContent) return false;
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].some((b) => e.clientX >= b.left - BACK_TAP_X && e.clientX <= b.right + BACK_TAP_X
      && e.clientY >= b.top - BACK_TAP_Y && e.clientY <= b.bottom + BACK_TAP_Y);
  });
  if (on) showCardDialog(card);
  return on;
}

// A card back's dialog: the word dialog, or for the Alphabet's cards their own (2026-10-16, the
// user's call: the word dialog's Add to Cards did nothing for them, as the Alphabet's Cards hold
// every letter, and Spell only said a letter's name again): a consonant's letter dialog, a vowel's
// vowel dialog; a Tones card's syllable keeps the word dialog, without Add to Cards (showWordPop).
function showCardDialog(card) {
  if (card.alpha && card.alphaSet === 'consonants') return showLetterPop(null, alphaCards.find((a) => a.thai === card.thai) || card);
  if (card.alphaSet === 'tf-class') return showLetterPop(null, alphaCards.find((a) => a.thai === card.thai) || card); // Tones' Cards: a letter, a tone
  if (card.alphaSet === 'tf-tone') return showTonePop(null, card.fact);
  if (card.of) return showWordPop(null, card.of); // an example word (Live or dead's, ห and อ's): its own card's dialog
  if (card.alpha && card.alphaSet === 'vowels') return showVowelPop(null, alphaSets.vowels.cards.find((v) => v.thai === card.thai) || card);
  return showWordPop(null, card);
}

function tapCardThai(el, e, card) {
  if (!el || !el.contains(e.target)) return false;
  const hit = tappedPart(el, card, e.clientX, e.clientY, CARD_TAP_REACH);
  if (!hit) return false;
  speak(hit.say, 'sp');
  flashPart(el.closest('.face'), hit.boxes);
  return true;
}


// While the word is spelt aloud, the part being read stays lit (a letter name: its letter; a whole
// vowel: each of its parts; the school method: its syllable, or its tone mark; at the end, the whole
// word). `at` lists the characters' indexes (the spelling steps' `at`); none clears it. `el` holds the
// word: the pop-up's big word, or the Thai on a Flashcards or Recall card (the light goes on the
// card's face). A run of characters (a syllable, the word) gets one box round it all. A vowel written
// round its consonant (เ-ีย in เรียน) gets a box on each of its parts, so the consonant between them
// isn't lit: ี sits above ร, and one box round ีย would cover ร too.
function lightParts(el, at) {
  const pop = el.closest('.word-box, .face');
  pop?.querySelectorAll('.pop-reading').forEach((x) => x.remove());
  if (!pop || !at?.length || !el.isConnected) return;
  const parts = partBoxes(el);
  const sorted = [...at].sort((a, b) => a - b);
  const together = sorted.every((i, n) => !n || i === sorted[n - 1] + 1);
  for (const run of together ? [sorted] : sorted.map((i) => [i])) {
    const boxes = parts.filter((p) => run.includes(p.i)).map((p) => p.box);
    if (!boxes.length) continue;
    const b = {
      left: Math.min(...boxes.map((x) => x.left)), right: Math.max(...boxes.map((x) => x.right)),
      top: Math.min(...boxes.map((x) => x.top)), bottom: Math.max(...boxes.map((x) => x.bottom)),
    };
    pop.append(partHighlight(pop, b, 'pop-reading'));
  }
}

// The element showing the card's Thai as text right now, for lighting it up as it's spelt (null when
// that side has none: English → Thai's front, Listen's sound button). Flashcards and Recall alike:
// Thai → English shows it on the front and again on the back; the other two on the back only.
function cardThaiShown() {
  if (!state.showingBack) return state.direction === 'th-en' ? els.thai : null;
  return state.direction === 'en-th' ? els.english : els.backThai;
}
function recallThaiShown() {
  const r = state.review;
  if (!r?.current) return null;
  if (!r.flipped) return r.current.dir === 'th-en' ? els.reviewPrompt : null;
  return r.current.dir === 'en-th' ? els.reviewMain : els.reviewBackThai;
}
// speakSpelling's onStep for a card: light each part on the side showing when the spelling began.
function lightOnCard(el) {
  return el ? (step) => lightParts(el, step?.at) : undefined;
}

// Text metrics in the big word's own font (canvas), for the height of a letter or a letter + mark.
function measureGlyphs(el, text) {
  glyphCanvas ||= document.createElement('canvas').getContext('2d');
  const cs = getComputedStyle(el);
  glyphCanvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return glyphCanvas.measureText(text);
}

// A brief highlight over the part that was tapped (boxes: each of a whole vowel's parts), so it's
// clear what the tap found.
function flashPart(pop, boxes) {
  pop.querySelectorAll('.pop-hit').forEach((x) => x.remove());
  for (const b of boxes) {
    const hl = partHighlight(pop, b, 'pop-hit');
    pop.append(hl);
    setTimeout(() => hl.remove(), 900);
  }
}

// A highlight over box b (page coordinates), placed in the pop-up.
function partHighlight(pop, b, className) {
  const p = pop.getBoundingClientRect();
  const hl = Object.assign(document.createElement('span'), { className });
  Object.assign(hl.style, { left: `${b.left - p.left - pop.clientLeft}px`, top: `${b.top - p.top - pop.clientTop}px`, width: `${b.right - b.left}px`, height: `${b.bottom - b.top}px` });
  return hl;
}

// A phrase card's words (its `words`: card keys, from the story builder), or null for a single word.
function phraseWords(card) {
  if (!(card.words?.length > 1)) return null;
  const words = card.words.map((k) => state.cardIndex.get(k)?.card);
  return words.every(Boolean) ? words : null;
}

// Where each word is in the phrase's Thai, [start, end), spaces not counting: a word list leaves out the
// space between a saying's halves (รักวัวให้ผูก รักลูกให้ตี), and ช้าๆ's card stands for ช้า ๆ (2026-11-22,
// when the idioms got theirs). Null if they don't spell it.
function phraseSpans(thai, words) {
  const spans = [];
  let i = 0;
  for (const w of words) {
    const want = w.thai.replace(/ /g, '');
    while (thai[i] === ' ') i++;
    const start = i;
    for (let k = 0; k < want.length; i++) {
      if (i >= thai.length) return null;
      if (thai[i] === ' ' && k > 0) continue;
      if (thai[i] !== want[k]) return null;
      k++;
    }
    spans.push([start, i]);
  }
  return thai.slice(i).trim() ? null : spans;
}

// A phrase's Thai in a row, word by word: each word as the phrase writes it (`part` makes it), and
// between two a real space where the phrase has one, else the Word gaps space (shown only with
// Settings → List → Word gaps).
function appendPhraseParts(td, thai, words, part) {
  const spans = phraseSpans(thai, words);
  if (!spans) {
    td.append(thai);
    return;
  }
  spans.forEach(([a, b], i) => {
    if (i) td.append(/ /.test(thai.slice(spans[i - 1][1], a)) ? ' ' : Object.assign(document.createElement('span'), { className: 'tw-gap', textContent: ' ' }));
    td.append(part(words[i], thai.slice(a, b)));
  });
}

// ---------- wordlist read-aloud ----------

async function startReadAloud() {
  if (state.reading.active || mutedNotice()) return;
  const rows = listedWords(); // a search's matches, every page (pagedWords shows the next as it gets there)
  if (rows.length === 0) return;

  state.reading.active = true;
  const token = ++state.reading.token; // invalidates earlier runs
  paintReadAloud(true);

  try {
    for (const card of rows) {
      if (token !== state.reading.token) return;
      state.reading.currentKey = card.key;
      renderWordlist();
      // Scroll the row into view if needed.
      const rowEl = els.wordtableBody.querySelector('tr.now-playing');
      if (rowEl) rowEl.scrollIntoView({ block: 'nearest', behavior: SCROLL_BEHAVIOR() });

      const s = getSettings();
      for (let i = 0; i < s.readRepeats; i++) {
        if (token !== state.reading.token) return;
        await speakAndWait(cardSay(card), 'th');
        if (token !== state.reading.token) return;
        if (s.readSpeakEnglish) {
          await speakAndWait(card.english, 'en');
          if (token !== state.reading.token) return;
        }
        // Short gap between repeats of the same word (half of inter-word pause).
        if (i < s.readRepeats - 1) {
          await wait((s.readPauseSec * 1000) / 2);
        }
      }

      // Inter-word pause.
      if (token !== state.reading.token) return;
      await wait(s.readPauseSec * 1000);
    }
  } finally {
    stopReadAloud();
  }
}

function stopReadAloud() {
  state.reading.active = false;
  state.reading.token++; // any awaiting iteration will bail
  state.reading.currentKey = null;
  stopAudio();
  paintReadAloud(false);
  renderWordlist();
}

// The bar's Read all (a topic's) and a list's (under its name, 2026-11-27): ■ Stop while it reads.
function paintReadAloud(on) {
  for (const btn of [els.readAloud, els.listReadAll]) {
    btn.classList.toggle('playing', on);
    if (on) btn.textContent = '■ Stop';
    else btn.replaceChildren(btn === els.listReadAll ? readAllIcon() : speakerIcon(), 'Read all');
  }
}

function toggleReadAloud() {
  if (state.reading.active) stopReadAloud();
  else startReadAloud();
}

async function resetAllProgress() {
  const ok = await confirmDialog({
    title: 'Reset all progress?',
    message: `This wipes your study history on all ${state.decks.length} topics, and Home's record of the days you studied and the stories you read. Your settings, lists and Vocabulary answers are kept.\nThis can't be undone.`,
    confirmLabel: 'Reset all progress',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  store.items = {};
  store.daily = {};
  delete store.dailyOthers; // other devices' days, merged in from a backup (2026-12-03)
  delete store.storiesRead; // Home's stories read (Progress, 2026-12-01)
  delete store.storyPractice; // Stories' Listen and Build: each line's first try (2026-12-01)
  state.storyPractice = null;
  delete store.reviewExcluded;      // from automatic adding, gone since 2026-10-07
  delete store.reviewExcludedCards;
  saveStore(store);
  studyPending = {}; // and the minutes not yet written
  if (state.view === 'home' && !setupPending()) renderProgress();
  if (state.currentDeckId) {
    reloadFlashcards();
    renderWordlist();
  }
  renderToday();
  toast('All progress reset');
}

// Settings → Reset → Clear Cards went with the lists spike (2026-10-20): a list is deleted from
// its List page.

// Every setting back to its default (getSettings merges DEFAULT_SETTINGS over what's saved).
// Progress and the Review list aren't settings, and nor is "Download all audio" being on: the
// audio stays downloaded and kept up to date.
async function resetSettings() {
  const ok = await confirmDialog({
    title: 'Reset all settings?',
    message: 'Every setting goes back to its default. Your progress and your lists are kept.',
    confirmLabel: 'Reset settings',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  store.settings = store.settings?.offlineAudio ? { offlineAudio: true } : {};
  saveStore(store);
  applyTextSize();
  applyTheme();
  applyThaiFont();
  applyDevFeatures();
  applyLayout();
  applyMute();
  renderSettings();
  renderSpelling();
  syncReviewOnly();
  renderToday();
  renderWordlist();
  toast('Settings reset to defaults');
}

// Start over (2026-11-26, the user's call: "clear everything except cached audio"): the store
// emptied, as on a new install, then the app reloaded so nothing in memory outlives it, as loading a
// backup does. Downloaded audio is in IndexedDB, not the store, so it stays; so do the notes that
// keep it in step (the prefs below), and "Download all audio" being on, as Reset settings keeps it.
const AUDIO_PREFS = ['audioComplete', 'audioPruned', 'offlineSaved', 'oldAudioCacheGone'];

async function startOver() {
  const ok = await confirmDialog({
    title: 'Start over?',
    message: "This deletes your progress, lists, known words and settings on this device, as on a new install. Downloaded audio stays.\nTo keep a copy, export a backup first (under Sync & Backup). This can't be undone.",
    confirmLabel: 'Start over',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  const prefs = store.prefs || {};
  const fresh = { prefs: Object.fromEntries(AUDIO_PREFS.filter((k) => k in prefs).map((k) => [k, prefs[k]])) };
  if (store.settings?.offlineAudio) fresh.settings = { offlineAudio: true };
  saveStore(fresh);
  try { sessionStorage.setItem('learnthai:toast', 'Started over'); } catch { /* no toast then */ }
  location.reload();
}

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
const SETUP_STEPS = ['textSize', 'theme', 'voice', 'topics'];
const SETUP_NAMES = { textSize: 'Text', theme: 'Theme', voice: 'Voice', topics: 'Slang' };
const SETUP_SAY = 'สวัสดีครับ';
const setupPending = () => getPreferences().setupDone === false;

function noteFirstRun() {
  const store = loadStore();
  const prefs = store.prefs || {};
  if ('setupDone' in prefs) return;
  const has = (x) => (Array.isArray(x) ? x.length : x && typeof x === 'object' ? Object.keys(x).length : !!x);
  const used = Object.keys(prefs).some((k) => !AUDIO_PREFS.includes(k))
    || Object.keys(store.settings || {}).some((k) => k !== 'offlineAudio')
    || Object.entries(store).some(([k, v]) => !['prefs', 'settings'].includes(k) && has(v));
  setPreferences({ setupDone: used });
}

function renderSetup() {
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
  // No line under each step's title (2026-12-03, the user's call: the steps speak for themselves).
  els.setupHelp.hidden = true;
  const s = getSettings();
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  // The steps as tabs, numbered, the one shown lit; any can be gone to (each has a choice already).
  els.setupTabs.replaceChildren(...SETUP_STEPS.map((name, k) => {
    const b = el('button', 'seg-btn setup-tab');
    b.type = 'button';
    b.append(el('span', 'setup-tab-n', String(k + 1)), SETUP_NAMES[name]);
    b.setAttribute('aria-checked', String(k === i)); // lit as a switch's choice (.seg-btn)
    if (k === i) b.setAttribute('aria-current', 'step');
    b.setAttribute('aria-label', `Step ${k + 1} of ${SETUP_STEPS.length}: ${SETUP_NAMES[name]}`);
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
  els.setupNext.textContent = i === SETUP_STEPS.length - 1 ? 'Start' : 'Next';
}

// Every clip's size, as Settings → Audio's Download all estimates it, to the 50 MB.
function setupAllMb() {
  const clips = ['th', 'en', 'sp'].reduce((n, lang) => n + Object.keys(sampleFiles[lang] || {}).length, 0);
  return Math.round((clips * AVG_CLIP_KB) / 1000 / 50) * 50;
}

// One clip of the voice picked, whatever's set: the recording (fetched alone) or the browser's Thai.
function previewVoice(source) {
  stopAudio();
  const file = sampleFiles.th[SETUP_SAY];
  if (source === 'samples' && file) playSample(`data/audio/${file}`, speedFor('th'));
  else ttsAndWait(SETUP_SAY, 'th');
}

function stepSetup(by) {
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

// ---------- TTS ----------

let thaiVoice = null;
let englishVoice = null;
let sampleFiles = { th: {}, en: {}, sp: {} };  // lang -> text -> MP3 in data/audio/ (see loadAudioManifest)
let sayText = new Map();  // card thai -> what to say instead, from the optional `say` field (e.g. ก -> กอ ไก่)
const sampleAudio = new Audio();
// Waveforms on screen light up as it plays, and speakers rest once the voice stops (tickPlayback).
sampleAudio.addEventListener('playing', () => requestAnimationFrame(tickPlayback));
let finishSample = null;    // settles the in-flight playSample() promise

// The current deck's clips are fetched in the background when it's selected and held as blob
// URLs, so playback never waits on the network. LRU-capped so browsing decks doesn't grow
// memory without bound (a 50-card deck is ~100 clips, ~1.2 MB).
const SAMPLE_CACHE_MAX = 600;
const sampleCache = new Map();  // clip URL -> blob URL; Map order doubles as LRU order

// Blob URL for a cached clip (marking it recently used), else the network URL.
function cachedSampleUrl(url) {
  const blobUrl = sampleCache.get(url);
  if (!blobUrl) return url;
  sampleCache.delete(url);
  sampleCache.set(url, blobUrl);
  return blobUrl;
}

function cacheSample(url, blobUrl) {
  sampleCache.set(url, blobUrl);
  for (const [oldUrl, oldBlobUrl] of sampleCache) {
    if (sampleCache.size <= SAMPLE_CACHE_MAX) break;
    if (oldBlobUrl === sampleAudio.src) continue; // never pull a clip out from under the player
    sampleCache.delete(oldUrl);
    URL.revokeObjectURL(oldBlobUrl);
  }
}

// The clips for what's on screen (a topic, or a Review session) go to the front of the audio
// queue: its Thai words, the parts their spellings are read with (in the current style), then the
// English. The Thai and English are kept in memory too, for instant playback. A newer call
// replaces the last one's clips that haven't been fetched yet.
// At most PRELOAD_MAX words: a group or category can hold hundreds, and fetching all of them at
// launch kept a phone busy for seconds (2026-10-07: 1,216 clips for a 593-word category). Then
// it's the words likely to play soon, the top of the list (Cards goes through it in order since the
// lists spike, 2026-10-20; before, the words in Cards came first). Anything else is fetched when it's played.
const PRELOAD_MAX = 80;
function preloadDeckAudio(deck) {
  if (setupPending()) return; // not while the first run's steps show: one clip to hear, no more (finishSetup preloads)
  if (getSettings().audioSource !== 'samples') {
    queuePageAudio([]);
    return;
  }
  const cards = deck.cards.slice(0, PRELOAD_MAX);
  const entries = [];
  const add = (url, keep) => url && entries.push({ url, keep });
  for (const c of cards) add(sampleUrl(cardSay(c), 'th'), true);
  for (const c of cards) {
    for (const step of (spellingFor(c) || []).flat()) if (!step.gap && !step.word) add(sampleUrl(step.say, 'sp'), false);
  }
  for (const c of cards) add(sampleUrl(c.english, 'en'), true);
  queuePageAudio(entries);
}

// ---------- the audio queue ----------
// One queue fetches clips ahead of playback, AUDIO_JOBS at a time: the page's clips at the front
// (preloadDeckAudio), "Download all audio" behind them. A clip that's already loaded isn't queued.
// Items: { file, url, keep, page, bulk }. keep = hold it in memory (sampleCache) too; page = for
// what's on screen; bulk = for "Download all audio". `items` holds the ones not taken yet, by file;
// `order` is the fetch order (an item no longer in `items` is skipped).
const AUDIO_JOBS = 6;
const audioQueue = { order: [], items: new Map(), workers: 0 };

function queuePageAudio(entries) {
  // The last page's clips not fetched yet are dropped, unless "Download all audio" wants them.
  for (const item of audioQueue.items.values()) {
    if (!item.page) continue;
    item.page = false;
    item.keep = false;
    if (!item.bulk) audioQueue.items.delete(item.file);
  }
  const front = [];
  for (const { url, keep } of entries) {
    const file = url.split('/').pop();
    if (keep ? sampleCache.has(url) : offline.have?.has(file)) continue; // already loaded
    let item = audioQueue.items.get(file);
    if (item?.page) continue; // listed twice
    if (!item) {
      item = { file, url, keep: false, page: false, bulk: false };
      audioQueue.items.set(file, item);
    }
    item.page = true;
    item.keep = keep;
    front.push(item);
  }
  const first = new Set(front);
  audioQueue.order = front.concat(audioQueue.order.filter((i) => !first.has(i) && audioQueue.items.get(i.file) === i));
  pumpAudio();
}

function queueBulkAudio(files) {
  for (const file of files) {
    const item = audioQueue.items.get(file);
    if (item) {
      item.bulk = true;
      continue;
    }
    const added = { file, url: `data/audio/${file}`, keep: false, page: false, bulk: true };
    audioQueue.items.set(file, added);
    audioQueue.order.push(added);
  }
  pumpAudio();
}

function dropBulkAudio() {
  for (const item of audioQueue.items.values()) {
    if (!item.bulk) continue;
    item.bulk = false;
    if (!item.page) audioQueue.items.delete(item.file);
  }
}

// Start workers, once the app has finished opening. When the last one finds the queue empty, a
// "Download all audio" run is over.
function pumpAudio() {
  launched.then(() => {
    while (audioQueue.workers < AUDIO_JOBS && audioQueue.order.length) {
      audioQueue.workers += 1;
      audioWorker().finally(() => {
        audioQueue.workers -= 1;
        if (!audioQueue.workers && offline.running && offline.done != null) finishDownloadAll();
      });
    }
  });
}

async function audioWorker() {
  while (audioQueue.order.length) {
    const item = audioQueue.order.shift();
    if (audioQueue.items.get(item.file) !== item) continue; // dropped, or fetched already
    audioQueue.items.delete(item.file);
    await fetchQueuedAudio(item);
  }
}

let offlineRenderedAt = 0;
async function fetchQueuedAudio(item) {
  const { file, url } = item;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // With the service worker in control it saves each clip on the way through. Before it takes
    // control (the very first visit), "Download all audio" saves them here.
    let saved = !!navigator.serviceWorker?.controller;
    if (!saved && item.bulk) {
      await ClipStore.put(file, await res.clone().arrayBuffer());
      saved = true;
    }
    const blob = await res.blob();
    if (saved) offline.have?.add(file);
    if (item.keep) cacheSample(url, URL.createObjectURL(blob));
    if (item.bulk) offline.done += 1;
  } catch {
    // Offline, say: playback fetches the clip when it's needed.
    if (item.bulk) offline.failed += 1;
  }
  if (item.bulk && offline.running && performance.now() - offlineRenderedAt > 300) {
    offlineRenderedAt = performance.now();
    renderOffline();
  }
}

function pickVoices() {
  const voices = window.speechSynthesis?.getVoices() || [];
  thaiVoice =
    voices.find((v) => v.lang === 'th-TH') ||
    voices.find((v) => v.lang?.startsWith('th')) ||
    voices.find((v) => /thai/i.test(v.name)) ||
    null;
  englishVoice =
    voices.find((v) => v.lang === 'en-GB') ||
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang?.startsWith('en')) ||
    null;
}

function sampleUrl(text, lang) {
  if (getSettings().audioSource !== 'samples') return null;
  const file = sampleFiles[lang]?.[text];
  return file ? `data/audio/${file}` : null;
}

function audioSourceHelpText(source) {
  if (source === 'browser') return "Your browser's own voices. Thai is usually poor.";
  return "Neural voices, recorded. Anything missing uses the browser's voice.";
}

// Settings → About: how many of the cards' Thai and English have a recording (it was under
// Voice until the settings became a list, 2026-10-12).
function recordingsText() {
  const coverage = (lang, field) => {
    const texts = new Set(state.decks.flatMap((d) => d.cards.map((c) => c[field])));
    const have = [...texts].filter((t) => sampleFiles[lang][t]).length;
    return `${have.toLocaleString()} of ${texts.size.toLocaleString()}`;
  };
  return `Thai ${coverage('th', 'thai')}, English ${coverage('en', 'english')}.`;
}

// Stop whatever is playing, sample or TTS. Pending speakAndWait() calls resolve.
function stopAudio() {
  spellRun += 1; // ends a spelling being read out
  partsRun += 1; // and a counted phrase being said from its parts (speakAndWait)
  if (spelling) {
    markSpelling(spelling.buttons, false);
    spelling = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  sampleAudio.pause();
  if (finishSample) finishSample(true);
}

// ---------- spelling (spell.js) ----------

// A card's spelling in the chosen style. The school method and whole vowels both need the word's
// syllables worked out, and fall back to letter names as written where they can't be. null for text
// with nothing to name.
function spellingFor(card) {
  if (!card || !isSpellable(card.thai)) return null;
  const style = getSettings().spellingStyle;
  const read = style === 'school' ? schoolSpelling(card.thai, card.translit)
    : style === 'vowels' ? vowelSpelling(card.thai, card.translit) : null;
  return read || letterSpelling(card.thai);
}

// The current card's spell-aloud buttons. The spelling is only spoken, lighting each part of the Thai
// as it's read; its written line on the back went on 2026-10-09 (the user's call).
function renderSpelling() {
  const groups = spellingFor(currentCard());
  els.cardSpell.hidden = !groups;
  // On the front only when it shows the Thai: in English → Thai it would give the answer away.
  els.cardSpellFront.hidden = !groups || state.direction === 'en-th'; // Thai → English and Listen
}

// Read a spelling aloud step by step: each part's recording (manifest section sp), the card's own
// recording for the whole word, and a short pause between syllables. Any other audio stops it.
let spellRun = 0;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let spelling = null; // the spelling being read out: { key, run, buttons }
// The pace of a spelling. The parts are recorded with their silence trimmed off
// (tools/gen_audio.py), so these pauses alone set it: a beat between letters (or sounds), a
// longer one between syllables.
const SPELL_STEP_PAUSE = 180;
const SPELL_SYLLABLE_PAUSE = 450;

// The buttons of the spelling being read out light up (and their waves pulse): pressing one
// again stops it.
function markSpelling(buttons, on) {
  for (const b of buttons) {
    b.classList.toggle('playing', on);
    b.setAttribute('aria-pressed', String(on));
  }
}

// Read a card's spelling out, lighting up `buttons` meanwhile. Pressing a button for the word
// already being spelled stops it instead. Any other sound (stopAudio) stops it too.
async function speakSpelling(card, buttons = [], { onStep } = {}) {
  if (!card) return;
  const key = cardKey(card);
  if (spelling?.key === key) {
    stopAudio();
    return;
  }
  const groups = spellingFor(card);
  if (!groups || mutedNotice()) return;
  stopAudio();
  const run = spellRun;
  spelling = { key, run, buttons };
  markSpelling(buttons, true);
  const parts = fetchSpellingParts(groups);
  try {
    let wait = 0; // the pause before the next spoken part
    for (const steps of groups) {
      for (const step of steps) {
        if (step.gap) {
          wait = SPELL_SYLLABLE_PAUSE;
          continue;
        }
        if (wait) await pause(wait);
        const part = step.word ? null : await parts.get(sampleUrl(step.say, 'sp'));
        if (run !== spellRun) return;
        onStep?.(step); // e.g. the reader's pop-up lights up the part being read
        if (step.word) await speakAndWait(cardSay(card), 'th');
        else if (!part || !(await playSample(part, speedFor('sp')))) await speakAndWait(step.say, 'sp');
        wait = SPELL_STEP_PAUSE;
      }
      wait = SPELL_SYLLABLE_PAUSE; // groups are syllables (school method) or words
    }
  } finally {
    onStep?.(null);
    if (spelling?.run === run) {
      markSpelling(buttons, false);
      spelling = null;
    }
    // The player has stopped or moved on by now, so the parts can go.
    for (const blobUrl of parts.values()) blobUrl.then((u) => u && URL.revokeObjectURL(u));
  }
}

// Fetch every part of a spelling at once, in parallel, into memory: each then plays the moment
// the one before ends, rather than waiting its turn for the service worker (or the network).
// url -> Promise of a blob URL, or null if it couldn't be fetched (speakAndWait then tries).
function fetchSpellingParts(groups) {
  const parts = new Map();
  for (const step of groups.flat()) {
    const url = !step.gap && !step.word && sampleUrl(step.say, 'sp');
    if (!url || parts.has(url)) continue;
    parts.set(url, fetch(url)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => blob && URL.createObjectURL(blob))
      .catch(() => null));
  }
  return parts;
}

function speak(text, lang = 'th') {
  stopAudio();
  speakAndWait(text, lang);
}

function speedFor(lang) {
  return lang === 'en' ? 1 : getSettings().thaiSpeed; // th, and sp (Thai spelling parts)
}

// Resolves true once the sample has played (or been stopped), false if it couldn't load. Muted, at
// once, without touching the player.
function playSample(url, speed) {
  if (isMuted()) return Promise.resolve(true);
  if (finishSample) finishSample(true);
  return new Promise((resolve) => {
    const finish = (ok) => {
      if (finishSample !== finish) return;
      finishSample = null;
      playingUrl = null;
      requestAnimationFrame(tickPlayback); // a waveform goes dark again
      resolve(ok);
    };
    finishSample = finish;
    playingUrl = url;
    waveformOf(url); // for where the voice stops (tickPlayback); decoded once, then cached
    sampleAudio.onended = () => finish(true);
    sampleAudio.onerror = () => finish(false);
    // The player emptied first (2026-12-07): the user heard a stray "tuk" landing on Stories' Listen from
    // Phrases, likely a scrap of the last clip, which iOS Safari can play as one player changes source.
    // Paused, its source removed and load() run, it holds nothing old when the new one starts.
    sampleAudio.pause();
    sampleAudio.removeAttribute('src');
    sampleAudio.load();
    // Loading a new src resets playbackRate to defaultPlaybackRate, so set both.
    // Browsers preserve pitch by default when the rate changes.
    sampleAudio.defaultPlaybackRate = speed;
    sampleAudio.src = cachedSampleUrl(url);
    sampleAudio.playbackRate = speed;
    // NotAllowedError = autoplay blocked before any user gesture; TTS would be blocked too.
    sampleAudio.play().catch((e) => finish(e.name === 'NotAllowedError'));
  });
}

function makeUtterance(text, lang) {
  const u = new SpeechSynthesisUtterance(text);
  if (lang === 'en') {
    u.lang = 'en-GB';
    if (englishVoice) u.voice = englishVoice;
    u.rate = 1.0;
  } else {
    u.lang = 'th-TH';
    if (thaiVoice) u.voice = thaiVoice;
    u.rate = 0.9 * speedFor('th'); // browser Thai voices are fast; 0.9 is the "normal" baseline
  }
  return u;
}

// Speak text and wait for it to finish (or fail, or be stopped).
// `scale`: a slower or faster play than the Thai speed set (Listen's Slower, 2026-12-01); a clip only.
async function speakAndWait(text, lang, scale = 1) {
  // While a word's Thai is being said, its speaker buttons animate (markSpeakers). A newer call
  // takes over; only the latest clears it when it finishes.
  const seq = ++speakSeq;
  speakingText = lang === 'th' ? text : null;
  speechOver = false;
  markSpeakers();
  try {
    const url = sampleUrl(text, lang);
    if (url && await playSample(url, speedFor(lang) * scale)) return;
    // A counted phrase (รถสามคัน) from its words' own clips, one after another: the noun, the number,
    // the classifier (2026-12-02, the user: "recordings waste bandwidth and space for users - this app
    // is already heavy… They should all use phrases constructed from multiple samples"). The speakers
    // for the phrase stay lit throughout (speakingText); a stop or another word ends it.
    // A note's phrase can be tapped before a word dialog has loaded the classifiers: load them first.
    if (lang === 'th' && !url && !clfData && /^[\u0E00-\u0E7F]+$/.test(text)) await loadClf();
    const parts = lang === 'th' && !url && phraseParts.get(text);
    if (parts) {
      const run = partsRun;
      for (const part of parts) {
        if (run !== partsRun || seq !== speakSeq) return;
        const u = sampleUrl(part, 'th');
        if (!(u && await playSample(u, speedFor('th') * scale))) await ttsAndWait(sayText.get(part) ?? part, 'th');
      }
      return;
    }
    // No sample for this text, or it failed to load: fall back to browser TTS.
    if (lang === 'sp') return await ttsAndWait(text, 'th');
    return await ttsAndWait(lang === 'th' ? sayText.get(text) ?? text : text, lang);
  } finally {
    if (seq === speakSeq) {
      speakingText = null;
      markSpeakers();
    }
  }
}

// A speaker button plays its word, or, pressed while that word is playing (the button's lit), stops
// it, as the spell button does (the user's request, 2026-10-08). Pressed during Read all, the lit
// row's speaker stops the reading.
// A press held LONG_PRESS_MS without moving calls fn, and the click its release would make is
// swallowed wherever it lands (the dialog fn opens may be under the finger by then). Right-click,
// and Android's long-press menu, call it too.
const LONG_PRESS_MS = 450;
let longPressHeld = false;   // fired, the finger not yet up
let swallowClickUntil = 0;
document.addEventListener('click', (e) => {
  if (longPressHeld || performance.now() < swallowClickUntil) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);
let pointerIsDown = false; // a finger (or button) down anywhere: practiceAnswered's guard
document.addEventListener('pointerdown', () => { pointerIsDown = true; }, true);
for (const type of ['pointerup', 'pointercancel']) {
  document.addEventListener(type, () => {
    pointerIsDown = false;
    if (!longPressHeld) return;
    longPressHeld = false;
    swallowClickUntil = performance.now() + 400;
  }, true);
}
function onLongPress(el, fn) {
  let timer = null;
  let start = null;
  const stop = () => { clearTimeout(timer); timer = null; };
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    start = [e.clientX, e.clientY];
    timer = setTimeout(() => { timer = null; longPressHeld = true; fn(); }, LONG_PRESS_MS);
  });
  el.addEventListener('pointermove', (e) => {
    if (timer && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) stop();
  });
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!longPressHeld && !timer) fn();
  });
}

function speakerPress(btn, thai) {
  if (!btn.classList.contains('playing')) {
    speak(thai);
    return;
  }
  if (state.reading.active) stopReadAloud();
  else stopAudio();
}

// The Thai being said now (speakAndWait), or null.
let speakingText = null;
let partsRun = 0; // stopAudio's count, to end a phrase said from its parts
// A counted phrase -> its words, said one after another (loadClf; speakAndWait): every classifier
// phrase, the Classifiers section's and the word dialog's, has no clip of its own.
const phraseParts = new Map();
let speakSeq = 0;

// Whether this Thai is being said: its clip is playing and the voice hasn't stopped yet (tickPlayback).
const sayingNow = (thai) => speakingText !== null && !speechOver && thai === speakingText;

// Every speaker button for the word being said lights up and its waves pulse (2026-10-08, the
// user's request): the Flashcards and Recall cards' corners when it's their word (a tap, the card
// appearing, a turn to the script), and the Topics list's and search results' rows (a tap, or Read
// all reaching the row).
function markSpeakers() {
  const on = sayingNow;
  const flash = currentCard() && cardSay(currentCard());
  const recall = state.review?.current && cardSay(state.cardIndex.get(state.review.current.key).card);
  els.speakButtons.forEach((b) => b.classList.toggle('playing', on(flash)));
  document.querySelectorAll('.review-speak').forEach((b) => b.classList.toggle('playing', on(recall)));
  document.querySelectorAll('.row-speak, .letter-tile').forEach((b) => b.classList.toggle('playing', on(b.dataset.say)));
}

function ttsAndWait(text, lang) {
  return new Promise((resolve) => {
    if (isMuted() || !('speechSynthesis' in window)) { resolve(); return; }
    try {
      const u = makeUtterance(text, lang);
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    } catch (e) {
      console.warn('TTS failed:', e);
      resolve();
    }
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------- Time (time.js; a spike, 2026-10-21: branch 2026-10-21-spike-time) ----------
// Explore: a clock, set by ‹ › (5 minutes) or by the band (on the hour), and the Thai for its time
// under it, the everyday way (an Everyday | Official switch went 2026-10-23, the user's call). The
// clock only shows the time: dragging its hands went 2026-10-25 (the user's call: only the band and
// ‹ › set it); a drag across it steps the time since 2026-11-28 (bindTimeSwipe, the user's pick). The band is the day's 24 hours in the six-hour clock's four quarters, the day's hours
// grey and the night's blue, with the count its Thai uses (บ่าย 1–3, เย็น 4–6, ทุ่ม 1–5); the
// clock's rim shows day and night for the half of the day it's in. A change says the time, whatever
// Cards' auto-play (its A): the user set it, so wants to hear it (the user's call, 2026-10-22; a tap
// on an hour was silent with auto-play off). Mute still silences it. It opens on the time now, to the
// 5 minutes.
const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const timeSaysOnChange = () => getPreferences().autoPlay !== false && !arrivingQuiet(); // Quiz's questions; Explore always says its time
let clockParts = null; // Explore's clock's hands and rim, once drawn (drawClock)

// A point on the clock: `deg` clockwise from 12, `r` from the middle (the face is 0 0 200 200).
const clockPoint = (deg, r) => [100 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)];

// A clock in `svg` (Explore's, or a Quiz question's): its hands and rim, to set (setClock).
function drawClock(svg) {
  svg.replaceChildren(svgEl('circle', { class: 'clock-face', cx: 100, cy: 100, r: 91 }));
  // The rim: an hour's arc each, coloured as day or night, the time's hour lit (setClock).
  const rim = [];
  for (let k = 0; k < 12; k++) {
    const [x0, y0] = clockPoint(k * 30 + 1, 96);
    const [x1, y1] = clockPoint(k * 30 + 29, 96);
    const arc = svgEl('path', { class: 'clock-rim', d: `M${x0.toFixed(2)} ${y0.toFixed(2)}A96 96 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}` });
    rim.push(arc);
    svg.append(arc);
  }
  for (let i = 0; i < 60; i++) {
    const five = i % 5 === 0;
    const [x0, y0] = clockPoint(i * 6, five ? 80 : 84);
    const [x1, y1] = clockPoint(i * 6, 88);
    svg.append(svgEl('line', { class: five ? 'clock-tick five' : 'clock-tick', x1: x0, y1: y0, x2: x1, y2: y1 }));
  }
  for (let n = 1; n <= 12; n++) {
    const [x, y] = clockPoint(n * 30, 67);
    const t = svgEl('text', { class: 'clock-num', x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    t.textContent = n;
    svg.append(t);
  }
  const hour = svgEl('line', { class: 'clock-hand hour', x1: 100, y1: 100, x2: 100, y2: 52 });
  const minute = svgEl('line', { class: 'clock-hand minute', x1: 100, y1: 100, x2: 100, y2: 26 });
  svg.append(hour, minute, svgEl('circle', { class: 'clock-pin', cx: 100, cy: 100, r: 5 }));
  return { hour, minute, rim };
}

// The hands at h:m, and the rim the half of the day it's in, the hour's arc lit.
function setClock(parts, h, m) {
  parts.hour.setAttribute('transform', `rotate(${(h % 12) * 30 + m / 2} 100 100)`);
  parts.minute.setAttribute('transform', `rotate(${m * 6} 100 100)`);
  const half = h < 12 ? 0 : 12;
  parts.rim.forEach((arc, k) => arc.setAttribute('class', `clock-rim period-${periodOf(half + k).id}` + (half + k === h ? ' on' : '')));
}

function setTime(h, m, { say = false } = {}) {
  state.time = { h: ((h % 24) + 24) % 24, m: ((m % 60) + 60) % 60 };
  renderTime();
  if (say) speak(timePhrase(state.time.h, state.time.m).th);
}

function stepTime(minutes) {
  const at = (state.time.h * 60 + state.time.m + minutes + 1440) % 1440;
  setTime(Math.floor(at / 60), at % 60, { say: true });
}

// Explore's clock swipes (2026-11-28, the user's pick): a drag across moves the time 5 minutes for
// each TIME_SWIPE px, left later and right earlier (as Cards' left is next), the hands following as it
// goes; the time's said once, on letting go. A drag up or down scrolls, as on the cards.
const TIME_SWIPE = 30;
function bindTimeSwipe() {
  const clock = els.timeClock;
  let from = null;
  clock.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, across: false, steps: 0 };
  });
  clock.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x;
    if (!from.across) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - from.y) > Math.abs(dx)) { from = null; return; } // a scroll
      from.across = true;
      clock.setPointerCapture(e.pointerId);
    }
    const steps = Math.trunc(-dx / TIME_SWIPE);
    if (steps === from.steps) return;
    const at = (state.time.h * 60 + state.time.m + (steps - from.steps) * 5 + 1440) % 1440;
    from.steps = steps;
    setTime(Math.floor(at / 60), at % 60);
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const { across, steps } = from;
    from = null;
    if (!across) return;
    swallowClickUntil = performance.now() + 300;
    if (steps) speak(timePhrase(state.time.h, state.time.m).th);
  };
  clock.addEventListener('pointerup', end);
  clock.addEventListener('pointercancel', end);
}

function renderTime() {
  if (!clockParts) clockParts = drawClock(els.timeClock);
  const { h, m } = state.time;
  setClock(clockParts, h, m);
  renderTimeBand();
  const said = timeCard();
  els.timeTh.textContent = said.thai;
  els.timeTr.textContent = said.translit;
  fitTimeSay();
  els.timeEn.textContent = said.english;
  els.timeClock.setAttribute('aria-label', `Clock at ${timeEnglish(h, m)}`);
  els.timePlay.dataset.say = said.thai;
  els.timePlay.classList.toggle('playing', sayingNow(said.thai));
  // The time's words as buttons, and a caption with what one meant or a note on the time ("could be
  // 6 am or 6 pm…"), went 2026-10-21 (the user's call: too busy). time.js still has them (parts, note).
  preloadTimeAudio(); // the times around this one
}

// What Explore's three lines say, as a card: the time's phrase. A tap on any of them
// opens it in the word dialog (showWordPop), the whole phrase with each syllable's tone, as a Topics
// phrase row's transliteration and English do (the user's call, 2026-10-22). `time`: not a topic's
// card, so no adding it to a list.
function timeCard() {
  const p = timePhrase(state.time.h, state.time.m);
  return { thai: p.th, translit: p.tl, english: p.en, time: true };
}

// The time's Thai on one line beside its ▶, smaller for a long one (บ่ายสองโมงสามสิบห้านาที wrapped
// mid-phrase on a phone), as Cards' text fits its card; at the least 18 px, past that it wraps.
// Quiz's question too (fitTimeText(els.timeQPrompt, els.timeQPlay)), so its card keeps its height.
function fitTimeText(el = els.timeTh, play = els.timePlay, min = 18) {
  el.style.fontSize = '';
  el.classList.remove('wraps');
  if (els.timeSection.hidden || !el.offsetParent) return;
  const room = el.parentElement.clientWidth - (play && !play.hidden ? play.offsetWidth : 0) - 4;
  if (el.scrollWidth <= room) return;
  const px = Math.floor((parseFloat(getComputedStyle(el).fontSize) * room) / el.scrollWidth);
  el.style.fontSize = `${Math.max(min, px)}px`;
  if (px < min) el.classList.add('wraps');
}

// Explore's Thai and its transliteration, each on one line: the time's lines keep one height, so with
// the page's room shared out around them (mobile.css) the clock and band don't move as it changes
// (a long transliteration wrapped at text size 2, 2026-10-21).
function fitTimeSay() {
  fitTimeText();
  fitTimeText(els.timeTr, null, 13);
}

// The band: the six-hour clock's four quarters, a row each (2026-10-21, the user's call; am and pm
// rows of twelve before), each counting one to six and ending on the day's markers: 1–6 am (ตี, then
// six in the morning), 7 am–noon, 1–6 pm (บ่าย, เย็น), 7 pm–midnight (ทุ่ม one to five, then
// midnight, once หกทุ่ม). The parts' names under their hours, each said and picked when tapped,
// went 2026-10-25 (the user's call: "redundant"; the hour's Thai says them).
const TIME_QUARTERS = [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12], [13, 14, 15, 16, 17, 18], [19, 20, 21, 22, 23, 0]];
function renderTimeBand() {
  const rows = TIME_QUARTERS.map((hours) => {
    const row = document.createElement('div');
    row.className = 'time-band-row';
    for (const h of hours) {
      const period = periodOf(h);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `time-cell period-${period.id}` + (h === state.time.h ? ' on' : '');
      cell.textContent = period.count(h);
      cell.setAttribute('aria-label', `${timeEnglish(h, 0)}: ${timePhrase(h, 0).th}`);
      cell.addEventListener('click', () => setTime(h, 0, { say: true })); // on the hour (the user's call, 2026-10-21; it kept the minutes)
      row.append(cell);
    }
    return row;
  });
  els.timeBand.replaceChildren(...rows);
}

// ---------- Time's Quiz (2026-10-21, the same spike) ----------
// Recognition for times: a time in Thai (or heard) and four in English to pick from, or a clock and
// four in Thai. The wrong answers are the mistakes learners make: the same number in the day's other
// parts (บ่ายสองโมง's are ตีสอง and สองทุ่ม, 2 am and 8 pm), and the hour twelve away (2 am).
// The minutes are the question's in all four. Half are on the hour, a quarter half past, the rest
// any 5 minutes. As in Recognition: right is green, wrong red and the right one green, then the
// next after Settings' pauses (Cards → Pause after a right / wrong answer), and a time got wrong
// comes back three questions later.
const TIME_DIRS = ['th', 'time', 'listen'];
const timePage = () => (getPreferences().timePage === 'quiz' ? 'quiz' : 'explore');
const timeQuizDir = () => (TIME_DIRS.includes(getPreferences().timeQuizDir) ? getPreferences().timeQuizDir : 'th');
let qClockParts = null; // the question's clock, once drawn

// Explore or Quiz, by the page switch.
function renderTimeSection() {
  const page = timePage();
  els.timePageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.timePage === page)));
  els.timeExplore.hidden = page !== 'explore';
  els.timeQuiz.hidden = page !== 'quiz';
  if (page === 'explore') renderTime();
  else if (!state.timeQuiz?.q || state.timeQuiz.picked !== null) nextTimeQuestion(); // an answered one left behind: the next
  else {
    renderTimeQuiz();
    preloadTimeAudio();
  }
}

// Time's clips, fetched ahead of playback as a topic's are (preloadDeckAudio; the user's call,
// 2026-10-21: each was fetched the first time it played, unless Download all audio had them).
// Explore: the clock's time and those within half an hour of it, nearest first, then the 24 hours
// on the hour (about 40 clips, ~400 KB), again as the clock moves (those loaded are skipped). Quiz: the question's and the next one's (nextTimeQuestion
// picks it a question ahead). Held in memory, as a topic's Thai is, so they play at once.
function preloadTimeAudio() {
  if (getSettings().audioSource !== 'samples') {
    queuePageAudio([]);
    return;
  }
  const say = new Set();
  const at = (h, m) => say.add(timePhrase(h, m).th);
  if (timePage() === 'quiz') {
    const { q, ahead } = state.timeQuiz || {};
    if (q) at(q.h, q.m);
    if (ahead) at(ahead.h, ahead.m);
  } else {
    const now = state.time.h * 60 + state.time.m;
    for (let d = 0; d <= 30; d += 5) {
      for (const t of [now + d, now - d]) {
        const x = (t + 1440) % 1440;
        at(Math.floor(x / 60), x % 60);
      }
    }
    for (let h = 0; h < 24; h++) at(h, 0);
  }
  queuePageAudio([...say].map((th) => ({ url: sampleUrl(th, 'th'), keep: true })).filter((e) => e.url));
}

function quizTime() {
  const r = Math.random();
  const others = [5, 10, 15, 20, 25, 35, 40, 45, 50, 55];
  return { h: Math.floor(Math.random() * 24), m: r < 0.5 ? 0 : r < 0.75 ? 30 : others[Math.floor(Math.random() * others.length)] };
}

// The hours to offer beside h, likeliest mistakes first.
function timeDecoys(h) {
  const hours = [...Array(24).keys()].filter((x) => x !== h);
  const count = periodOf(h).count(h);
  const same = shuffled(hours.filter((x) => periodOf(x).count(x) === count));
  return [...same, (h + 12) % 24, ...shuffled(same.map((x) => (x + 12) % 24)), ...shuffled(hours)];
}

// What an answer says: the time in English, or (asked from a clock) its Thai.
const timeAnswerText = (t, dir) => (dir === 'time' ? timePhrase(t.h, t.m).th : timeEnglish(t.h, t.m));

function nextTimeQuestion() {
  const quiz = (state.timeQuiz ||= { comebacks: [], seq: 0 });
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const due = quiz.comebacks.findIndex((c) => c.in <= 0);
  // A new time is the one picked a question ago (quiz.ahead), its clip loading since (preloadTimeAudio).
  const q = due >= 0 ? quiz.comebacks.splice(due, 1)[0] : quiz.ahead || quizTime();
  if (due < 0) quiz.ahead = null;
  const dir = timeQuizDir();
  const options = [{ h: q.h, m: q.m }];
  const seen = new Set([timeAnswerText(q, dir)]);
  for (const h of timeDecoys(q.h)) {
    const t = { h, m: q.m };
    const text = timeAnswerText(t, dir);
    if (seen.has(text) || h === q.h) continue;
    seen.add(text);
    options.push(t);
    if (options.length === 4) break;
  }
  Object.assign(quiz, { q: { h: q.h, m: q.m }, options: shuffled(options), picked: null, dir });
  quiz.ahead ||= quizTime();
  renderTimeQuiz();
  const th = timePhrase(q.h, q.m).th;
  if (dir === 'listen' || (dir === 'th' && timeSaysOnChange())) speak(th);
  preloadTimeAudio();
}

function renderTimeQuiz() {
  const quiz = state.timeQuiz;
  const { q, options, picked, dir } = quiz;
  els.timeDirButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.timeDir === timeQuizDir())));
  const answered = picked !== null;
  const p = timePhrase(q.h, q.m);
  if (!qClockParts) qClockParts = drawClock(els.timeQClock);
  setClock(qClockParts, q.h, q.m);
  // The clock is the question asked from a clock; for the others it's blank, no hands, till answered
  // (so nothing moves when they come: the card keeps its height).
  els.timeQClock.classList.toggle('blank', dir !== 'time' && !answered);
  els.timeQPrompt.lang = dir === 'th' || (answered && dir === 'listen') ? 'th' : 'en';
  els.timeQPrompt.className = 'time-q-prompt' + (els.timeQPrompt.lang === 'th' ? ' th' : '');
  els.timeQPrompt.textContent = dir === 'time' ? timeEnglish(q.h, q.m) : dir === 'th' || answered ? p.th : '';
  // The speaker: Thai and Listen have it from the start; from a clock, once answered (it'd say it).
  els.timeQPlay.hidden = dir === 'time' && !answered;
  els.timeQPlay.dataset.say = p.th;
  els.timeQPlay.classList.toggle('big', dir === 'listen'); // Listen's question, and still once answered
  els.timeQReveal.textContent = !answered ? (dir === 'listen' ? 'What time do you hear?' : '')
    : dir === 'time' ? `${p.th} · ${p.tl}` : `${p.tl} · ${p.en}`;
  els.timeQReveal.classList.toggle('hint', !answered);
  els.timeAnswers.classList.toggle('locked', answered);
  els.timeAnswers.replaceChildren(...options.map((t, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'learn-pill' + (dir === 'time' ? ' thai-pill' : '');
    if (dir === 'time') b.lang = 'th';
    b.textContent = timeAnswerText(t, dir);
    const right = t.h === q.h;
    if (answered) b.classList.add(right ? 'correct' : i === picked ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerTime(i));
    return b;
  }));
  fitTimeQuiz();
}

// Quiz's parts keep their heights (styles.css, .time-q-say): the question's Thai shrinks to its line,
// and the answer line and the answers to their boxes, down to 12 px, the style guide's least.
function fitTimeQuiz() {
  if (els.timeQuiz.hidden || els.timeSection.hidden) return;
  fitTimeText(els.timeQPrompt, els.timeQPlay);
  for (const el of [els.timeQReveal, ...els.timeAnswers.children]) {
    el.style.fontSize = '';
    let px = parseFloat(getComputedStyle(el).fontSize);
    while (px > 12 && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      px -= 1;
      el.style.fontSize = `${px}px`;
    }
  }
}

function answerTime(i) {
  const quiz = state.timeQuiz;
  if (!quiz || quiz.picked !== null) return;
  quiz.picked = i;
  const right = quiz.options[i].h === quiz.q.h;
  bumpDay('qt', right); // Progress
  if (!right && !quiz.comebacks.some((c) => c.h === quiz.q.h && c.m === quiz.q.m)) quiz.comebacks.push({ ...quiz.q, in: 3 });
  renderTimeQuiz();
  if (quiz.dir !== 'listen' && timeSaysOnChange()) speak(timePhrase(quiz.q.h, quiz.q.m).th);
  const seq = quiz.seq;
  const s = getSettings();
  setTimeout(() => {
    if (state.timeQuiz?.seq !== seq || state.view !== 'time' || timePage() !== 'quiz') return; // moved on meanwhile
    nextTimeQuestion();
  }, (right ? s.learnPauseMs : s.wrongPauseMs) + (quiz.dir === 'listen' || timeSaysOnChange() ? 600 : 0));
}

// ---------- Classifiers (2026-11-29) ----------
// The user's calls, 2026-11-29: a classifier section "of its own, not something bolted on top of
// existing sections", with flashcards ("flashcards would be a good way to learn these too"), the
// everyday set first. List | Flashcards | Quiz (prefs.clfPage), beside the topic button, which picks
// the set: Everyday (tier 1) or More classifiers (tier 2) (prefs.clfSet; the user's call, the same day:
// "a category picker… with small List | Flashcards | Quiz next to it, more like the Words/Phrases/
// Stories/Alphabet sections"; it was Explore | Cards | Quiz over Everyday | All). Its data is data/classifiers.json
// (tools/classifiers.py, from tools/specs/classifiers-*.json): each classifier, what it counts, its
// tier (1 everyday, 2 the next), and its nouns, each with a counted phrase (รถสามคัน, recorded) and any
// alternative (ช้อน: คัน, casually อัน). All three pages show the set chosen; List's search finds any noun.
// - Flashcards: the Flashcards page with the set's classifiers as cards (OWN_SECTIONS, clfFlashScope):
//   Words' Grammar → Classifiers cards, their progress shared; every mode and direction; a card's back
//   has its first three examples (cardNote). It had a page of its own for its first hours (a noun a
//   card, graded Again / Hard / Easy, store.clfCards), gone with the user's call: "the same layout and
//   features as Alphabet/Words/Phrases".
// - Quiz: "three cars", รถสาม…, four classifiers (the right one, three others from the scope, never the
//   noun's alternative); the phrase said and shown, then the next, as Time's Quiz. A miss comes back 3
//   questions later.
let clfData = null;  // { classifiers } once fetched (loadClf)
let clfLoad = null;
const clfPage = () => (['flashcards', 'quiz'].includes(getPreferences().clfPage) ? getPreferences().clfPage : 'list'); // flashcards: the Flashcards page (goClfPage)
// The set: 'everyday' (tier 1), 'more' (tier 2), or one of your lists, 'list:' + its id. For an hour it
// could be one classifier ('clf:' + its Thai), each a row under its set in the picker; the user's call,
// the same day: "People should not be a subsection in the picker as teacher etc. is not a different
// classifier… When we add more classifiers later, maybe we can have subsections then".
// The sets (2026-11-29, the user's call, with the list grown to 80: "organise into categories for the
// picker"): Everyday (tier 1, the 16 most used, across the categories), then a category each ('cat:' +
// its id; data/classifiers.json's `categories`, every classifier in one). 'more' (tier 2) went with them.
const CLF_EVERYDAY = 'everyday';
const clfCategory = (set) => clfData?.categories.find((k) => `cat:${k.id}` === set) || null;
const clfSet = () => {
  const set = getPreferences().clfSet;
  if (set === CLF_EVERYDAY) return set;
  if (set?.startsWith('cat:') && (!clfData || clfCategory(set))) return set;
  if (set?.startsWith('list:') && clfListById(set.slice(5))) return set; // one of your lists
  return CLF_EVERYDAY;
};
const clfSetLabel = (set) => {
  if (set === CLF_EVERYDAY) return 'Everyday';
  if (set.startsWith('cat:')) return clfCategory(set)?.label || 'Classifiers';
  return clfListById(set.slice(5))?.name || CLF_DEFAULT_LIST;
};

function loadClf() {
  clfLoad ||= fetch('data/classifiers.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`classifiers.json: ${res.status}`))))
    .then((data) => {
      clfData = data;
      for (const c of data.classifiers) for (const n of [...c.nouns, ...(c.more || [])]) n.clf = c; // each noun's classifier; `more`: the word dialog's (2026-12-02)
      // Each counted phrase's words, for saying it from their clips (speakAndWait, 2026-12-02).
      const between = (n, head, tail) => n.phrase.slice(head.length, n.phrase.length - tail.length);
      for (const c of data.classifiers) for (const n of [...c.nouns, ...(c.more || [])]) phraseParts.set(n.phrase, [n.thai, between(n, n.thai, c.thai), c.thai]);
      for (const n of data.plain || []) phraseParts.set(n.phrase, [n.thai, between(n, n.thai, n.clf), n.clf]);
      for (const n of data.self || []) phraseParts.set(n.phrase, [between(n, '', n.thai), n.thai]);
    })
    .catch(() => { clfLoad = null; });
  return clfLoad;
}

// A set's classifiers (a list's newest added first), and their nouns, which Flashcards and Quiz go over.
const clfOfSet = (set = clfSet()) => (set.startsWith('list:') ? clfListClfs(clfListById(set.slice(5)))
  : clfData.classifiers.filter((c) => set === 'all' || (set === CLF_EVERYDAY ? c.tier === 1 : `cat:${c.category}` === set)));
const clfNouns = (set = clfSet()) => clfOfSet(set).flatMap((c) => c.nouns);

// Flashcards' scope on Classifiers (flashScope): the set's classifiers as their cards in Words' Grammar →
// Classifiers topics (each classifier's `card`, tools/classifiers.py), so progress is theirs, shared.
function clfFlashScope(set = clfSet()) {
  const cards = clfData ? clfOfSet(set).map((c) => state.cardIndex.get(c.card)?.card).filter(Boolean) : [];
  return { id: `clf:${set}`, kind: 'clf', label: clfData ? clfSetLabel(set) : 'Classifiers', cards, deckOf: new Map() };
}

// Its switch, List | Flashcards | Quiz: Flashcards is the Flashcards page with Classifiers' cards
// (setView('flashcards', { section: 'classifiers' })), as the Alphabet's is; List and Quiz are its page.
const clfOnCards = () => state.view === 'flashcards' && state.section === 'classifiers';
function paintClfSwitch() {
  const page = clfOnCards() ? 'flashcards' : clfPage() === 'flashcards' ? 'list' : clfPage();
  els.clfPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.clfPage === page)));
}
async function goClfPage(page) {
  setPreferences({ clfPage: page });
  stopReadAllClf();
  if (page === 'flashcards') {
    if (!clfData) await loadClf();
    if (!clfOnCards()) setView('flashcards', { section: 'classifiers' });
  } else if (state.view !== 'classifiers') setView('classifiers');
  else {
    stopAudio();
    renderClf();
  }
  paintClfSwitch();
}

// A Thai word's card, for its dialog (every classifier and noun has one: tools/classifiers.py).
const clfCard = (thai) => vocabIndex().get(thai)?.cards[0]?.card || null;

function renderClf() {
  if (!clfData) {
    els.clfList.replaceChildren(Object.assign(document.createElement('p'), { className: 'clf-empty', textContent: 'Loading…' }));
    loadClf().then(() => {
      if (state.view !== 'classifiers' || !clfData) return;
      renderDeckButton(); // a list's name, now its classifiers can be read
      renderClf();
    });
    return;
  }
  const page = clfPage();
  if (page === 'flashcards') { // its Flashcards are the Flashcards page's (from Home or More, the page last on)
    goClfPage('flashcards');
    return;
  }
  paintClfSwitch();
  els.clfExplore.hidden = page !== 'list';
  els.clfQuiz.hidden = page !== 'quiz';
  if (page === 'list') renderClfExplore();
  else if (!state.clfQuiz || state.clfQuiz.scope !== clfSet() || state.clfQuiz.picked !== null) nextClfQuestion();
  else renderClfQuiz();
}

const clfEl = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
const clfThai = (tag, className, text) => Object.assign(clfEl(tag, className, text), { lang: 'th' });

// A word that opens its dialog (its tones, its stories…).
function clfWord(thai, className) {
  const w = clfThai('span', `${className} clf-tap`, thai);
  const card = clfCard(thai);
  if (!card) return w;
  w.tabIndex = 0;
  w.setAttribute('role', 'button');
  w.title = `Open ${thai}`;
  const open = (e) => {
    e.preventDefault();
    e.stopPropagation();
    showWordPop(w, card);
  };
  w.addEventListener('click', open);
  w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
  return w;
}

function clfPlay(text, label) {
  const b = clfEl('button', 'row-speak reader-play clf-play');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.dataset.say = text;
  b.append(speakerIcon());
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    speakerPress(b, text);
  });
  return b;
}

// A noun's row: its Thai (opens it) and English, then the counted phrase with ▶ and its
// transliteration; an alternative or note under it.
function clfNounRow(n) {
  const row = clfEl('div', 'clf-noun');
  const head = clfEl('div', 'clf-noun-head');
  head.append(clfWord(n.thai, 'clf-noun-th'), clfEl('span', 'clf-noun-en', n.english));
  const say = clfEl('div', 'clf-noun-say');
  const ph = clfEl('div', 'clf-phrase');
  ph.append(clfThai('span', 'clf-phrase-th', n.phrase), clfEl('span', 'clf-phrase-tr', n.phraseTranslit));
  say.append(ph, clfPlay(n.phrase, `Play ${n.phrase}`)); // no bookmark: a list holds classifiers (the user's call, 2026-11-29)
  row.append(head, say);
  const extra = clfExtra(n);
  if (extra) row.append(extra);
  return row;
}

// A classifier's row on List, a table row as Words' (wordRow; 2026-11-29, the user's call: "make the
// list page a table more like the words/phrases/stories sections, rather than separate items"; it was a
// card a classifier): its Thai, translit and what it counts, in Settings' "Show first" order, each
// opening its dialog (showClfPop; the Thai a tab stop); then its bookmark (only a classifier has one,
// not its nouns: the user's call, the same day) and ▶.
function clfRow(c, cols) {
  const tr = document.createElement('tr');
  tr.dataset.thai = c.thai; // a list's: faded when taken out (clfListsChanged)
  if (state.clfReading.thai === c.thai) tr.classList.add('now-playing');
  const text = { thai: c.thai, translit: c.translit, english: c.counts };
  for (const key of cols) {
    const td = clfEl('td', COL_META[key].cls, text[key]);
    if (key === 'thai') {
      td.lang = 'th';
      td.tabIndex = 0;
      td.setAttribute('role', 'button');
      td.title = 'Show the classifier';
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showClfPop(td, c); } });
    } else td.classList.add('opens-word');
    td.addEventListener('click', () => showClfPop(td, c));
    tr.append(td);
  }
  const audio = clfEl('td', 'col-audio');
  const play = clfPlay(c.thai, `Play ${c.thai}`);
  play.className = 'row-speak' + (sayingNow(c.thai) ? ' playing' : '');
  audio.append(clfSaveButton(c), play);
  tr.append(audio);
  return tr;
}

// A classifier's dialog, in the word dialog's frame (as a story's is): its translit and what it
// counts in the head; the classifier large, its bookmark, ▶ and a link to the word itself (คน, a
// person); then its examples, each noun's row (the noun opens its word, ‹ back here) with its
// counted phrase, ▶, alternative and note.
function showClfPop(anchor, c) {
  popSay(c.thai);
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  anchor?.classList.add('on');
  els.wordModalTr.textContent = c.translit;
  els.wordModalEn.textContent = `classifier: ${c.counts}`;
  const big = popEl('div', 'pop-word', c.thai);
  big.lang = 'th';
  const box = popEl('div', 'word-box');
  box.append(big);
  const actions = popEl('div', 'pop-actions');
  const play = clfPlay(c.thai, `Play ${c.thai}`);
  play.className = 'row-speak' + (sayingNow(c.thai) ? ' playing' : '');
  actions.append(clfSaveButton(c), play);
  const card = clfCard(c.thai);
  const parts = [box, actions];
  if (card) { // the word itself (คน "person"), in its own dialog, ‹ back here
    const word = popEl('div', 'pop-topics');
    word.append(popEl('div', 'tones-head', 'The word'));
    const b = popEl('button', 'ctx-from');
    b.type = 'button';
    b.append(`${c.thai}: ${card.english}`, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
    b.addEventListener('click', () => showWordPop(b, card));
    word.append(b);
    parts.push(word);
  }
  const ex = popEl('div', 'pop-topics clf-pop-examples');
  ex.append(popEl('div', 'tones-head', c.nouns.length === 1 ? 'Example' : 'Examples'), ...c.nouns.map((n) => clfNounRow(n)));
  parts.push(ex);
  popEnter(() => showClfPop(anchor, c), { home: true }); // a word opened from it closes back to it (2026-11-29)
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  fitPopWord(big);
  preloadClf(c.nouns.map((n) => n.phrase));
}

// Clips fetched ahead (a page's audio, queuePageAudio): List's classifiers, a dialog's examples, a question.
function preloadClf(texts) {
  if (getSettings().audioSource !== 'samples') return;
  const words = [...new Set(texts.flatMap((t) => phraseParts.get(t) || [t]))]; // a phrase is said from its words' clips
  queuePageAudio(words.map((t) => ({ url: sampleUrl(t, 'th'), keep: true })).filter((e) => e.url));
}

// A classifier named on a card or in the Quiz: it opens its dialog.
function clfLink(c, className) {
  const w = clfThai('span', `${className} clf-tap`, c.thai);
  w.tabIndex = 0;
  w.setAttribute('role', 'button');
  w.title = `Open ${c.thai}`;
  const open = (e) => {
    e.preventDefault();
    e.stopPropagation();
    showClfPop(w, c);
  };
  w.addEventListener('click', open);
  w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
  return w;
}

// "Also อัน: common in casual speech." and/or a note.
function clfExtra(n) {
  if (!n.alt && !n.note) return null;
  const p = clfEl('p', 'clf-extra');
  if (n.alt) {
    p.append('Also ', clfWord(n.alt, 'clf-alt'));
    if (!n.note) p.append('.');
  }
  if (n.note) p.append(n.alt ? `: ${n.note.replace(/^./, (c) => c.toLowerCase())}` : n.note);
  return p;
}

// List: the set's (or list's) classifiers, a row each (clfRow), under its name; over it, the set's or
// list's buttons (clfActions). Its search went (2026-11-29, the user's call: "keep it in the picker only").
function renderClfExplore() {
  const set = clfSet();
  els.clfTitle.textContent = clfSetLabel(set); // "Everyday", a list's name (2026-11-29, the user's call)
  const cs = clfOfSet(set);
  els.clfActions.replaceChildren(clfActions(set, cs));
  // A table as Words' List (wordtable): its head, then a row a classifier.
  const cols = wordlistColumns();
  const table = clfEl('table', 'wordtable clf-table');
  const head = document.createElement('tr');
  for (const key of cols) head.append(clfEl('th', '', key === 'english' ? 'Counts' : COL_META[key].label));
  const audioTh = document.createElement('th');
  audioTh.setAttribute('aria-label', 'Audio');
  head.append(audioTh);
  table.createTHead().append(head);
  const body = table.createTBody();
  if (cs.length) body.append(...cs.map((c) => clfRow(c, cols)));
  else {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="empty" colspan="4"></td>';
    tr.firstChild.textContent = `Nothing in '${clfSetLabel(set)}' yet. Add classifiers from a set, or with a classifier's bookmark.`;
    body.append(tr);
  }
  els.clfList.replaceChildren(table);
  preloadClf(cs.map((c) => c.thai));
}

// ---- Your classifier lists (2026-11-29) ----
// The user's call: "a My Classifiers part in the classifiers picker - it should behave like Words/
// Phrases/Stories, with add all, select into functionality etc." As story lists are:
// store.clfLists, [{ id, name, clfs: [classifier Thai…] }], in the order added (shown newest first); a
// classifier's bookmark adds to the target (prefs.clfTargetId: the list last picked or made, or chosen
// with "Add new classifiers there too"), My classifiers made with none yet. A list is a set: 'list:' +
// its id. It held nouns for an hour (the user's call, the same day: "only the classifier item itself…
// should be bookmarkable, not teacher etc.").
const CLF_DEFAULT_LIST = 'My classifiers';
const getClfLists = () => (loadStore().clfLists || []).map((l) => Object.assign(l, { clfs: l.clfs || [] })); // the noun lists of an hour before: empty
const clfListById = (id) => getClfLists().find((l) => l.id === id) || null;
function clfTarget() {
  const lists = getClfLists();
  return lists.find((l) => l.id === getPreferences().clfTargetId) || lists[0] || null;
}
const setClfTarget = (id) => setPreferences({ clfTargetId: id });

function createClfList(name, { target = true } = {}) {
  const store = loadStore();
  const list = { id: newListId(), name, clfs: [], changed: Date.now() };
  (store.clfLists ||= []).push(list);
  saveStore(store);
  if (target) setClfTarget(list.id);
  return list;
}

function changeClfList(id, change) {
  const store = loadStore();
  const list = (store.clfLists ||= []).find((l) => l.id === id);
  if (!list) return null;
  list.clfs ||= [];
  const before = [...list.clfs];
  const name = list.name;
  change(list);
  stampList(list, 'clfs', before, name);
  saveStore(store);
  clfListsChanged();
  return list;
}

const CLF_LISTS = {
  lists: getClfLists, change: changeClfList, create: createClfList, setTarget: setClfTarget,
  key: 'clfs', one: 'classifier', many: 'classifiers', also: 'Add new classifiers there too',
};

// A list's classifiers, newest added first, those still in the data.
const clfByThai = (thai) => clfData.classifiers.find((c) => c.thai === thai) || null;
const clfListClfs = (l) => (l ? [...l.clfs].reverse().map(clfByThai).filter(Boolean) : []);

// After a change: the bookmarks repainted, the button's name; on the list shown, a classifier taken out
// stays, faded, to add again (as a story's does on Read).
function clfListsChanged() {
  document.querySelectorAll('.clf-save').forEach((b) => b.paint?.());
  if (clfSet().startsWith('list:') && state.section !== 'classifiers') delete sectionEngines.classifiers; // its cards, again
  if (state.view !== 'classifiers') return;
  renderDeckButton();
  const set = clfSet();
  if (!set.startsWith('list:')) return;
  const list = clfListById(set.slice(5));
  els.clfList.querySelectorAll('tr[data-thai]').forEach((r) => r.classList.toggle('row-removed', !!list && !list.clfs.includes(r.dataset.thai))); // as Words' (.row-removed)
}

// A classifier's bookmark, as a story's (storySaveButton): filled in the target list; a dot in another.
function clfSaveButton(c) {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(lineIcon('bookmark-icon', '0 0 24 24', PAGE_ICONS.mylist));
  b.paint = () => {
    const target = clfTarget();
    const saved = !!target?.clfs.includes(c.thai);
    const others = saved ? [] : getClfLists().filter((l) => l.clfs.includes(c.thai));
    b.className = 'story-save clf-save' + (saved ? ' saved' : others.length ? ' elsewhere' : '');
    b.title = saved ? `Remove ${c.thai} from '${target.name}'`
      : `Add ${c.thai} to '${target?.name || CLF_DEFAULT_LIST}'` + (others.length ? ` (it's in ${listNames(others)})` : '');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(saved));
  };
  b.paint();
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleClfSaved(c, !clfTarget()?.clfs.includes(c.thai));
  });
  return b;
}

function toggleClfSaved(c, on) {
  const list = clfTarget() || createClfList(CLF_DEFAULT_LIST);
  changeClfList(list.id, (l) => {
    if (on && !l.clfs.includes(c.thai)) l.clfs.push(c.thai);
    if (!on) l.clfs = l.clfs.filter((x) => x !== c.thai);
  });
  if (on && clfSet() === `list:${list.id}`) toast(`✓ Re-added ${c.thai} to '${list.name}'`, { tone: 'good' });
  else if (on) toast(`✓ Added ${c.thai} to '${list.name}'`, { tone: 'good', action: { label: 'Change', fn: () => openMoveWords([c.thai], c.thai, list.id, CLF_LISTS) } });
  else toast(`Removed ${c.thai} from '${list.name}'`, { action: { label: 'Move', fn: () => openMoveWords([c.thai], c.thai, null, CLF_LISTS) } });
}

async function renameClfList(id) {
  const list = clfListById(id);
  if (!list) return;
  const name = await askListName('Rename list', list.name);
  if (!name || name === list.name) return;
  changeClfList(id, (l) => { l.name = name; });
  if (state.view === 'classifiers') renderClf();
}

async function deleteClfList(id) {
  const list = clfListById(id);
  if (!list) return;
  const n = list.clfs.length;
  const ok = await confirmDialog({
    title: `Delete '${list.name}'?`,
    message: n ? `Its ${plural(n, 'classifier')} stay in their sets, and your progress on them is kept.` : 'It has no classifiers.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  store.clfLists = (store.clfLists || []).filter((l) => l.id !== id);
  listGone(store, id);
  saveStore(store);
  if (getPreferences().clfTargetId === id) setClfTarget(store.clfLists[0]?.id || null);
  if (getPreferences().clfSet === `list:${id}`) applyClfSet('everyday'); // showing it: Everyday
  clfListsChanged();
  if (state.view === 'classifiers') renderClf();
  toast(`Deleted '${list.name}'`);
}

// The picker's My Classifiers (renderDeckPicker, pane 'mine'): your lists, a row each with Rename and
// Delete; ＋ New list. Adding to a list (state.addTo) leaves it out, without tools.
function renderClfListsPane() {
  const q = state.pickerFilter.trim().toLowerCase();
  const adding = !!state.addTo;
  const lists = [...getClfLists()].reverse().filter((l) => (!adding || l.id !== state.addTo)
    && (!q || l.name.toLowerCase().includes(q) || clfListClfs(l).some((c) => clfMatches(c, q))));
  const set = clfSet();
  const rows = lists.map((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'deck-row list-row' + (!adding && set === `list:${l.id}` ? ' current' : '');
    b.innerHTML = '<span class="deck-row-main"><span class="deck-row-name"></span></span>'; // no count, as Words' lists (2026-11-27)
    b.querySelector('.deck-row-name').textContent = l.name;
    b.addEventListener('click', () => pickClfSet(`list:${l.id}`));
    return adding ? b : listRowTools(b, l.name, () => renameClfList(l.id), () => deleteClfList(l.id));
  });
  if (!lists.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = q ? `No list matches "${state.pickerFilter.trim()}".` : adding ? 'No other lists yet.'
      : 'No lists yet. Make one, then add classifiers to it from a set, or with a classifier\'s bookmark.';
    rows.push(empty);
  }
  if (!adding) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'ghost new-list';
    add.textContent = '＋ New list';
    add.addEventListener('click', async () => {
      const name = await askListName('New list', '', 'Make list');
      if (!name) return;
      pickClfSet(`list:${createClfList(name).id}`);
      if (clfPage() !== 'list') { // on its List, to add classifiers to it
        setPreferences({ clfPage: 'list' });
        renderClf();
      }
    });
    rows.push(add);
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A set's buttons over its List, as a Stories topic's (storyTopicActions): Select into list and Add
// all to list, or with all of them in your list "All in list", which takes them out. A list's: Add
// classifiers (the picker, to choose a set or another list, then One by one into it), then with
// classifiers in it Move items and Remove items.
function clfActions(set, nouns) {
  // A set's buttons as a topic's (Read all across under the two adds on a phone); a list's as a story
  // list's (Add classifiers, Read all, Move items, Remove items: two by two).
  const box = popEl('div', set.startsWith('list:') ? 'list-actions clf-actions' : 'list-actions topic-actions clf-actions');
  const button = (label, icon, title, fn, cls = '') => {
    const b = popEl('button', `ghost ${cls}`.trim());
    if (icon) b.append(typeof icon === 'string' ? lineIcon('page-icon list-action-icon', '0 0 24 24', icon) : icon);
    b.append(label);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  const mark = (filled = false) => lineIcon('page-icon list-action-icon' + (filled ? ' filled' : ''), '0 0 24 24', PAGE_ICONS.mylist);
  // Read all (2026-11-29, the user's request), last, as on a word list: each classifier in turn.
  const readAll = () => {
    const b = button(state.clfReading.active ? '■ Stop' : 'Read all', state.clfReading.active ? null : readAllIcon(),
      'Read every classifier here, with its examples, one after another', () => (state.clfReading.active ? stopReadAllClf() : readAllClf(nouns)), 'clf-read-all');
    b.classList.toggle('playing', state.clfReading.active);
    return b;
  };
  if (set.startsWith('list:')) {
    const id = set.slice(5);
    box.append(button('Add classifiers', mark(), 'Choose a set or list, then add its classifiers one by one', () => {
      setClfTarget(id);
      openDeckPicker({ clf: true, addTo: id });
    }));
    if (nouns.length) box.append(readAll(), button('Move items', ICON_MOVE, 'Move classifiers to another list, one by one', () => openMoveItems('clf', id)),
      button('Remove items', ICON_REMOVE, 'Take classifiers out of the list, one by one', () => openRemoveItems('clf', id)));
    else box.classList.add('only-add');
    return box;
  }
  const target = clfTarget();
  const have = new Set(target?.clfs || []);
  const out = nouns.filter((n) => !have.has(n.thai));
  if (target && !out.length) {
    box.append(button('All in list', mark(true), `Remove them all from '${target.name}'`, () => removeAllClf(nouns)), readAll());
    return box;
  }
  box.append(button('Select into list', mark(), `Go through them one by one, adding the ones you want to '${ofTargetName('clf')}'`, () => {
    const now = new Set(clfTarget()?.clfs || []);
    openSort('clf', nouns.filter((n) => !now.has(n.thai)).map((n) => ({ clf: n })), { intoTarget: true });
  }), button('Add all to list', mark(), `Add all to '${ofTargetName('clf')}'`, () => addAllClf(nouns)), readAll());
  return box;
}

// Read all, as a word list's (startReadAloud): each classifier lit and said (Settings → List's
// repeats, its English after if that's on, its pause after), then its examples' counted phrases.
// The button is ■ Stop meanwhile; leaving the page, its List or the set stops it.
async function readAllClf(clfs) {
  if (state.clfReading.active || mutedNotice() || !clfs.length) return;
  const r = state.clfReading;
  r.active = true;
  const token = ++r.token;
  const live = () => token === r.token;
  try {
    for (const c of clfs) {
      if (!live()) return;
      r.thai = c.thai;
      renderClfExplore();
      els.clfList.querySelector('tr.now-playing')?.scrollIntoView({ block: 'nearest', behavior: SCROLL_BEHAVIOR() });
      const s = getSettings();
      for (let i = 0; i < s.readRepeats; i++) {
        await speakAndWait(c.thai, 'th');
        if (!live()) return;
        if (s.readSpeakEnglish) {
          await speakAndWait(c.counts, 'en');
          if (!live()) return;
        }
        if (i < s.readRepeats - 1) await wait((s.readPauseSec * 1000) / 2);
      }
      for (const n of c.nouns) {
        if (!live()) return;
        await wait((s.readPauseSec * 1000) / 2);
        if (!live()) return;
        await speakAndWait(n.phrase, 'th');
      }
      if (!live()) return;
      await wait(s.readPauseSec * 1000);
    }
  } finally {
    if (live()) stopReadAllClf();
  }
}

function stopReadAllClf() {
  const r = state.clfReading;
  if (!r.active) return;
  r.active = false;
  r.token += 1;
  r.thai = null;
  stopAudio();
  if (state.view === 'classifiers' && clfPage() === 'list') renderClfExplore();
}

async function addAllClf(nouns) {
  const outOf = () => { const have = new Set(clfTarget()?.clfs || []); return nouns.filter((n) => !have.has(n.thai)); };
  const ok = await confirmDialog({
    change: { kind: 'clf', text: () => {
      const to = ofTargetName('clf');
      const n = outOf().length;
      return { title: `Add all to '${to}'?`, message: n ? `Add ${n === 1 ? 'this classifier' : `these ${fmtCount(n)} classifiers`} to '${to}'?` : `They're all in '${to}' already.`, confirmLabel: n ? `Add ${fmtCount(n)}` : 'OK' };
    } },
  });
  if (!ok) return;
  const out = outOf();
  if (!out.length) return;
  const list = clfTarget() || createClfList(CLF_DEFAULT_LIST);
  changeClfList(list.id, (l) => { l.clfs.push(...out.map((c) => c.thai).filter((t) => !l.clfs.includes(t))); });
  toast(`✓ ${ofCount('clf', out.length)} added to '${list.name}'`, { tone: 'good' });
  renderClf();
}

async function removeAllClf(nouns) {
  const list = clfTarget();
  if (!list) return;
  const ok = await confirmDialog({
    title: `Remove all from '${list.name}'?`,
    message: `Remove ${nouns.length === 1 ? 'this classifier' : `these ${fmtCount(nouns.length)} classifiers`} from '${list.name}'?`,
    confirmLabel: `Remove ${fmtCount(nouns.length)}`,
  });
  if (!ok) return;
  const out = new Set(nouns.map((n) => n.thai));
  changeClfList(list.id, (l) => { l.clfs = l.clfs.filter((t) => !out.has(t)); });
  toast(`Removed ${ofCount('clf', nouns.length)} from '${list.name}'`);
  renderClf();
}

// ---- Quiz ----
function nextClfQuestion() {
  const scope = clfSet();
  const quiz = state.clfQuiz?.scope === scope ? state.clfQuiz : { scope, seq: 0, comebacks: [], right: 0, asked: 0, last: null };
  state.clfQuiz = quiz;
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const back = quiz.comebacks.findIndex((c) => c.in <= 0);
  const nouns = clfNouns(scope);
  let q;
  if (back >= 0) q = quiz.comebacks.splice(back, 1)[0].n;
  else {
    const pool = nouns.filter((n) => n.thai !== quiz.last);
    q = pool[Math.floor(Math.random() * pool.length)];
  }
  // Wrong answers that make you think: the question's category first (a drink's other containers,
  // แก้ว ถ้วย ขวด…; "three pairs of socks" once offered ชาม, จาน and แก้ว), then the everyday ones, then
  // any; never the noun's alternative, nor a classifier that counts it too elsewhere in the data
  // (กาแฟ is สองแก้ว and สองถ้วย, ไข่ สามฟอง and สองโหล).
  const right = new Set([q.clf.thai, q.alt, ...clfData.classifiers.filter((c) => c.nouns.some((n) => n.thai === q.thai)).map((c) => c.thai)]);
  // A specialist one (royal, formal, farming…: a category marked `special`) is never a wrong answer to
  // an ordinary question (2026-11-29: "user does not need to use them if he/she doesn't want to").
  const special = (c) => !!clfData.categories.find((k) => k.id === c.category)?.special;
  const any = special(q.clf) ? clfData.classifiers : clfData.classifiers.filter((c) => !special(c));
  const others = [...new Set([
    ...shuffled(clfData.classifiers.filter((c) => c.category === q.clf.category)),
    ...shuffled(clfData.classifiers.filter((c) => c.tier === 1)),
    ...shuffled(any),
  ].map((c) => c.thai))].filter((t) => !right.has(t)).slice(0, 3);
  Object.assign(quiz, { q, options: shuffled([q.clf.thai, ...others]), picked: null, last: q.thai });
  renderClfQuiz();
  preloadClf([q.phrase]);
}

function renderClfQuiz() {
  const quiz = state.clfQuiz;
  const { q, options, picked } = quiz;
  const answered = picked !== null;
  els.clfScore.textContent = quiz.asked ? `${fmtCount(quiz.right)} of ${fmtCount(quiz.asked)} right` : 'Which classifier?';
  els.clfQEn.textContent = q.phraseEnglish;
  const num = q.phrase.slice(q.thai.length, q.phrase.length - q.clf.thai.length);
  els.clfQTh.replaceChildren(q.thai, num, Object.assign(clfEl('span', 'clf-q-blank' + (answered ? ' filled' : ''), answered ? q.clf.thai : '___'), { lang: 'th' }));
  els.clfQPlay.hidden = !answered;
  els.clfQPlay.dataset.say = q.phrase;
  els.clfQReveal.textContent = answered ? q.phraseTranslit : '';
  els.clfQReveal.replaceChildren(...(answered ? [q.phraseTranslit, ...(q.alt ? [' · also ', Object.assign(clfEl('span', 'clf-alt', q.alt), { lang: 'th' })] : [])] : []));
  els.clfAnswers.classList.toggle('locked', answered);
  els.clfAnswers.replaceChildren(...options.map((t, i) => {
    const b = clfEl('button', 'learn-pill thai-pill', t);
    b.type = 'button';
    b.lang = 'th';
    b.title = `${t} (${i + 1})`;
    if (answered) b.classList.add(t === q.clf.thai ? 'correct' : i === picked ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerClf(i));
    return b;
  }));
}

function answerClf(i) {
  const quiz = state.clfQuiz;
  if (!quiz || quiz.picked !== null) return;
  quiz.picked = i;
  const right = quiz.options[i] === quiz.q.clf.thai;
  bumpDay('qc', right); // Progress
  quiz.asked += 1;
  if (right) quiz.right += 1;
  else if (!quiz.comebacks.some((c) => c.n === quiz.q)) quiz.comebacks.push({ n: quiz.q, in: 3 });
  renderClfQuiz();
  speak(quiz.q.phrase);
  const seq = quiz.seq;
  const s = getSettings();
  setTimeout(() => {
    if (state.clfQuiz?.seq !== seq || state.view !== 'classifiers' || clfPage() !== 'quiz') return; // moved on meanwhile
    nextClfQuestion();
  }, (right ? s.learnPauseMs : s.wrongPauseMs) + 900);
}

function handleClfKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT') return;
  const page = clfPage();
  const key = e.key.toLowerCase();
  if (page === 'quiz' && state.clfQuiz) {
    if (/^[1-4]$/.test(key)) answerClf(+key - 1);
    else if (key === 'p' && state.clfQuiz.picked !== null) speak(state.clfQuiz.q.phrase);
  }
}

// The set, chosen in the topic dialog as Words' topics are (openClfPicker, 2026-11-29): Classifiers |
// My Classifiers. Classifiers is its sets, a row each, no classifiers under them (the user's call, the
// same day: "People should not be a subsection… When we add more classifiers later, maybe we can have
// subsections then"; for an hour each set was a heading with All and a row a classifier). Its search
// keeps the sets with a classifier that matches: its Thai, translit, what it counts, or a noun.
async function openClfPicker() {
  if (!clfData) await loadClf();
  if (!clfData) return;
  openDeckPicker({ clf: true });
}

const clfMatches = (c, q) => c.thai.includes(q) || c.translit.toLowerCase().includes(q) || c.counts.toLowerCase().includes(q)
  || c.nouns.some((n) => n.thai.includes(q) || n.english.toLowerCase().includes(q));

function renderClfPicker() {
  const q = state.pickerFilter.trim().toLowerCase();
  const set = clfSet();
  const rows = [];
  // The specialist categories (royal, religious, formal, farming and crafts; `special` in the data)
  // last, under a heading of their own (2026-11-29, the user's call: "they can be separated out in
  // categories. user does not need to use them if he/she doesn't want to").
  const sets = [[CLF_EVERYDAY, 'Everyday'], ...clfData.categories.map((k) => [`cat:${k.id}`, k.label, k.special])];
  let headed = false;
  for (const [key, label, special] of sets) {
    const all = clfOfSet(key);
    const hits = all.filter((c) => !q || clfMatches(c, q));
    if (!hits.length) continue;
    if (special && !headed) {
      headed = true;
      const head = document.createElement('div');
      head.className = 'clf-picker-head';
      head.append(Object.assign(document.createElement('span'), { className: 'clf-picker-head-name', textContent: 'Formal & specialist' }),
        Object.assign(document.createElement('span'), { className: 'clf-picker-head-line', textContent: 'For reading, ceremonies and trades: there if you want them.' }));
      rows.push(head);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'deck-row clf-set-row' + (!state.addTo && set === key ? ' current' : '');
    b.innerHTML = '<span class="deck-row-main"><span class="deck-row-name"></span><span class="deck-row-desc"></span></span><span class="deck-row-count"></span>';
    b.querySelector('.deck-row-name').textContent = label;
    const shown = q ? hits : all;
    // A noun of each of its first classifiers ("teachers, guests, soldiers, patients…"): what a set's
    // descriptions began with read as "people, people (polite, …".
    b.querySelector('.deck-row-desc').textContent = `${shown.slice(0, 4).map((c) => c.nouns[0].english).join(', ')}${shown.length > 4 ? '…' : ''}`;
    b.querySelector('.deck-row-count').textContent = q ? `${hits.length} of ${all.length}` : `${all.length}`;
    b.addEventListener('click', () => pickClfSet(key));
    rows.push(b);
  }
  if (!rows.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = `Nothing matches "${state.pickerFilter.trim()}".`;
    rows.push(empty);
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A new set: each page shows it, Flashcards and Quiz starting afresh (renderClf sees the set change).
// applyClfSet does it without the dialog (a list deleted from it: Everyday, the dialog still open).
function applyClfSet(set) {
  if (set.startsWith('list:')) setClfTarget(set.slice(5)); // where a classifier's bookmark adds
  if (set === clfSet()) return;
  stopReadAllClf();
  setPreferences({ clfSet: set });
  // Flashcards' cards are the set's: on them, afresh; else the next visit builds them (useSection).
  if (state.section === 'classifiers') {
    renderDeckButton();
    reloadFlashcards();
    fitCardText();
    return;
  }
  delete sectionEngines.classifiers;
  setPreferences({ clfSet: set });
  renderDeckButton();
  stopAudio();
  renderClf();
}

function pickClfSet(set) {
  const addTo = state.pickerFor === 'clf' ? state.addTo : null;
  closeDeckPicker();
  if (addTo) { // a list's Add classifiers: One by one over the set's classifiers not in it yet
    const list = clfListById(addTo);
    const have = new Set(list?.clfs || []);
    const queue = clfOfSet(set).filter((c) => !have.has(c.thai)).map((c) => ({ clf: c }));
    if (!queue.length) toast(`All of '${clfSetLabel(set)}' is in '${list?.name}' already`);
    else openSort('clf', queue, { listId: addTo });
    return;
  }
  applyClfSet(set);
}

function bindClf() {
  els.clfPageButtons.forEach((b) => b.addEventListener('click', () => {
    closeMore();
    if (state.settingsOpen) closeSettings();
    goClfPage(b.dataset.clfPage);
  }));
  els.clfQPlay.append(speakerIcon());
  els.clfQPlay.addEventListener('click', () => speakerPress(els.clfQPlay, els.clfQPlay.dataset.say));
}

// ---------- Vocabulary (2026-11-14) ----------
// The user's request: a count of the words you know. You go through a list a word at a time, most used
// first (or a topic, a group or a list of yours), its sound playing, and answer "do you know this
// word?" with No or Yes. The English shows too (the user's call: "we can trust our users").
// - An answer is kept per Thai word, not per card (store.known: Thai -> 1 known, 0 not; store.knownAt
//   when, for going through again), so ไป counts
//   once however many topics have it, and a list skips the words answered in another. A word with two
//   meanings (ผม "I" and "hair") is one answer.
// - "Most used" is data/frequency.json (tools/frequency.py): the words with a card, in the subtitle
//   list's order, but not slang or swearing (vocabSlangOnly). Slang & Swearing was a list of its own
//   on the page till 2026-11-26; now it's a category like any other, from ＋ Another topic or list.
// - The count is of words; phrases (isPhrase) are counted apart.
const VOCAB_MOST_USED = 'most-used';
const VOCAB_BANDS = [100, 500, 1000, 2000];
const VOCAB_PRELOAD = 8; // the next words' clips fetched ahead
// The topics and lists gone through, on the page after Most used, in a tree by category: all of them
// since 2026-11-30 (the last 6 till then, older ones falling off; vocabTree).

let vocabFreq = null;    // { words, ranks } once fetched (loadVocabFreq), on the first visit
let vocabFreqLoad = null;
let vocabByThai = null;  // Thai -> { cards: [{ card, decks }], phrase }, built once (vocabIndex)

const knownMap = () => loadStore().known || {};
const fmtCount = (n) => n.toLocaleString('en');
const plural = (n, word) => `${fmtCount(n)} ${word}${n === 1 ? '' : 's'}`;

function loadVocabFreq() {
  vocabFreqLoad ||= fetch('data/frequency.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`frequency.json: ${res.status}`))))
    .then((data) => { vocabFreq = data; })
    .catch(() => { vocabFreqLoad = null; }); // tried again on the next visit
  return vocabFreqLoad;
}

function vocabIndex() {
  if (vocabByThai) return vocabByThai;
  vocabByThai = new Map();
  const seen = new Map(); // cardKey -> its entry: one a card, with every topic it's in
  for (const d of state.decks) {
    if (d.passage) continue;
    for (const c of d.cards) {
      if (c.alpha) continue;
      const key = cardKey(c);
      if (seen.has(key)) {
        seen.get(key).decks.push(d);
        continue;
      }
      let e = vocabByThai.get(c.thai);
      if (!e) vocabByThai.set(c.thai, (e = { cards: [], phrase: isPhrase(c) }));
      const entry = { card: c, decks: [d] };
      seen.set(key, entry);
      e.cards.push(entry);
    }
  }
  // Only in topics of phrases is a phrase too (13 isPhrase misses, as พูดช้าๆ): its dialog can mark it known
  // since 2026-12-14, and it isn't to count as a word.
  for (const e of vocabByThai.values()) if (!e.phrase && e.cards.every((x) => x.decks.every((d) => d.phrases))) e.phrase = true;
  return vocabByThai;
}

// A word as Most used shows it: Top 500 Spoken Words' card first (its gloss gives the word's main
// senses), else the card in the most topics; then its other meanings, three at most, one that adds
// nothing left out (ที่'s "at"). A card is ranked by every topic it's in: by its first alone, มี showed
// Music's "mi (E)", as its "to have" was first in a Thai Script topic (the user's report, 2026-11-14).
// A card only in Thai Script glosses a spelling rule ("said high, though spelt rising"), and one only in
// a dialect's topics isn't the standard word the list counts (Southern ยัง "to have"): a last resort.
const VOCAB_ASIDE = new Set(['Thai Script', 'Southern Thai', 'Isan Thai', 'Northern Thai']);
const scriptOnly = ({ decks }) => decks.every((d) => VOCAB_ASIDE.has(d.category));
// Slang and swearing aren't in Most used (the user's call, 2026-11-26: "slang and swearing should not
// be in the vocabulary section by default… Users can still add it"): a word whose cards are all in
// Slang & Swearing is left out (172 of 5,131: แม่ง at 976, เหี้ย at 2,269), and a slang card's meaning
// isn't shown beside a word's others. A card in another topic too is a standard word's.
const vocabSlangOnly = ({ decks }) => decks.every((d) => d.category === 'Slang & Swearing');
// A gloss's senses, to tell one that adds nothing: นาย's "Mr" is in "you… / boss / Mr.", and ของ's
// "of / belonging to" in "of, belonging to / thing".
const glossParts = (english) => english.toLowerCase().split(/\s*[\/,;]\s*/).map((m) => m.replace(/[.:]+$/, '').trim()).filter(Boolean);
function vocabWordCard(thai) {
  const e = vocabIndex().get(thai);
  if (!e) return null;
  const top = ({ decks }) => decks.some((d) => d.group === 'Top 500 Spoken Words');
  // frequency.json's `lead`: the everyday sense's card, added beside a rarer one that was all Most used
  // had to show (2026-12-03, the review of the first 5,000: ประธาน "president", not "subject (grammar)").
  const lead = vocabFreq?.lead?.[thai];
  const first = ({ card }) => card.english === lead;
  const cards = e.cards.filter((x) => !vocabSlangOnly(x));
  const sorted = [...(cards.length ? cards : e.cards)].sort((a, b) => first(b) - first(a) || top(b) - top(a) || scriptOnly(a) - scriptOnly(b) || b.decks.length - a.decks.length);
  const meanings = [];
  const parts = new Set();
  for (const entry of sorted) {
    const { card } = entry;
    if (meanings.length === 3 || (scriptOnly(entry) && meanings.length)) break;
    const its = glossParts(card.english);
    if (its.every((m) => parts.has(m))) continue;
    its.forEach((m) => parts.add(m));
    meanings.push(card.english);
  }
  return { card: sorted[0].card, meanings };
}

// What a run goes through: its name, its words in order, and how each is shown. A topic's words show
// that topic's card (ฉัน in Monks is "to eat (of a monk)"); Most used's every meaning (vocabWordCard).
// Topics of phrases (`phrases: true` in decks.json: Small Talk, Sentence Patterns, Idioms…) are left
// out, a group's or category's too (the user's call, 2026-11-14): they're sayings, not vocabulary.
function vocabSource(id) {
  if (id === VOCAB_CHECK_KNOWN) return knownCheckSrc; // Try next's Check words you know: its own 20
  if (id === VOCAB_STORY_WORDS) return storyCheckSrc; // Check new words (checkStoryWords): its words fixed when it began
  if (id === VOCAB_MOST_USED) {
    if (!vocabFreq) return null;
    const index = vocabIndex();
    return { id, name: 'Most used words', words: vocabFreq.words.filter((w) => index.has(w) && !index.get(w).cards.every(vocabSlangOnly)), shown: vocabWordCard };
  }
  const scope = resolveScope(id);
  if (!scope || scope.kind === 'all') return null;
  const cards = scope.kind === 'list' ? scope.cards : scope.decks.filter((d) => !d.phrases).flatMap((d) => d.cards); // a list has no topics
  const byThai = new Map();
  for (const c of cards) if (!c.alpha && !byThai.has(c.thai)) byThai.set(c.thai, c);
  return { id, name: scope.name, words: [...byThai.keys()], shown: (thai) => ({ card: byThai.get(thai), meanings: [byThai.get(thai).english] }) };
}

function vocabProgress(words, known = knownMap()) {
  let yes = 0;
  let answered = 0;
  for (const w of words) {
    const k = known[w];
    if (k === undefined) continue;
    answered += 1;
    if (k === 1) yes += 1;
  }
  return { yes, answered, total: words.length };
}

// Every answer, wherever it was given: the words and phrases known.
function vocabTotals() {
  const index = vocabIndex();
  let words = 0;
  let phrases = 0;
  let answered = 0;
  for (const [thai, k] of Object.entries(knownMap())) {
    answered += 1;
    if (k !== 1) continue;
    if (index.get(thai)?.phrase) phrases += 1;
    else words += 1;
  }
  return { words, phrases, answered };
}

// ---------- Progress (2026-12-01) ----------
// The user's call: "A progress page in More... before Settings", then, of the mock-up (the Progress
// page mock-up artifact), "That looks insanely good. please implement as-is, as best you can". One page
// of panels from what the app keeps: how much everyday Thai your words cover (the headline), the habit
// (streak, 12 weeks of days, this week against last, where the time went), words known over time,
// flashcards by how well they're held, the words that keep slipping, the Alphabet's letters, the
// tones, stories and classifiers. What it needed and the app didn't keep (store.daily's own counters,
// an item's last answers and when it became solid, stories read) is kept from 2026-12-01.

const PROGRESS_SOLID = 21; // days of stability: "remembered for 3 weeks or more"
const PROGRESS_YOUNG = 7;
const PROGRESS_DAYS = 84;  // the calendar's and the chart's 12 weeks
// Where the time went: the parts of the app, by what's on screen (progressPart).
const PROGRESS_PARTS = [
  ['cards', 'Cards', 'var(--accent)'], ['vocab', 'Vocabulary', 'var(--good)'], ['stories', 'Stories', 'var(--easy)'],
  ['quiz', 'Quizzes', 'var(--tone-high)'], ['write', 'Write and Typing', 'var(--again)'], ['other', 'Lists and browsing', 'var(--muted)'],
];

// A counter in today's log, and its right ones (store.daily: dayLog).
function bumpDay(field, ok = null) {
  const store = loadStore();
  const day = dayLog(store);
  day[field] = (day[field] || 0) + 1;
  if (ok) day[`${field}ok`] = (day[`${field}ok`] || 0) + 1;
  saveStore(store);
}

// A story read: aloud to its last line (readStories), or open half a minute with its last line seen
// (watchStoryEnd). Each story once a day in the log; store.storiesRead keeps when each was last read.
function markStoryRead(id) {
  const store = loadStore();
  const last = store.storiesRead?.[id];
  (store.storiesRead ||= {})[id] = Date.now();
  if (!last || dayKey(last) !== dayKey()) {
    const day = dayLog(store);
    day.sr = (day.sr || 0) + 1;
  }
  saveStore(store);
}
let storyWatch = null; // { id, at, seen, io }
function watchStoryEnd(id) {
  storyWatch?.io.disconnect();
  const rows = els.readerLines.querySelectorAll('.reader-line');
  const lastRow = rows[rows.length - 1];
  if (!lastRow) return void (storyWatch = null);
  const w = { id, at: Date.now(), seen: false, io: null };
  w.io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) w.seen = true; });
  w.io.observe(lastRow);
  storyWatch = w;
}
function checkStoryWatch() {
  const w = storyWatch;
  if (!w || !w.seen || Date.now() - w.at < 30 * 1000) return;
  if (storyShown() && state.readingId === w.id) markStoryRead(w.id);
  w.io.disconnect();
  storyWatch = null;
}

// Time spent, by part: every 15 seconds the page is in view and was touched in the last 90 (or a story
// is being read aloud), 15 seconds to what's on screen. Kept in memory and written once a minute, and
// when the page is hidden.
const PROGRESS_TICK = 15;
let lastTouch = 0;
let studyPending = {};
function progressPart() {
  if (storyShown() || state.storyReading.active) return 'stories';
  if (state.vocabRun || state.view === 'vocab') return 'vocab';
  if (state.view === 'flashcards') return 'cards';
  if (state.view === 'alphabet' && getPreferences().alphaPage === 'write') return 'write';
  if (state.view === 'typing') return 'write'; // the script by hand, as Write (2026-12-09)
  if ((state.view === 'time' && timePage() === 'quiz') || (state.view === 'classifiers' && clfPage() === 'quiz') || (state.view === 'tones' && ['read', 'listen'].includes(tonePage()))) return 'quiz';
  if (state.view === 'reading') return 'stories';
  return 'other';
}
function noteStudyTime() {
  checkStoryWatch();
  if (document.visibilityState !== 'visible') return;
  if (Date.now() - lastTouch > 90 * 1000 && !state.storyReading.active) return;
  if (state.view === 'home' || state.settingsOpen) return; // looking at the numbers isn't studying
  const part = progressPart();
  studyPending[part] = (studyPending[part] || 0) + PROGRESS_TICK;
}
function flushStudyTime() {
  if (!Object.keys(studyPending).length) return;
  const store = loadStore();
  const day = dayLog(store);
  day.t ||= {};
  for (const [part, sec] of Object.entries(studyPending)) day.t[part] = (day.t[part] || 0) + sec;
  studyPending = {};
  saveStore(store);
}
function bindProgress() {
  const touch = () => { lastTouch = Date.now(); };
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchmove']) document.addEventListener(type, touch, { capture: true, passive: true });
  setInterval(noteStudyTime, PROGRESS_TICK * 1000);
  setInterval(flushStudyTime, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushStudyTime(); });
  window.addEventListener('pagehide', flushStudyTime);
}

// ----- the numbers -----

// The days of the log from `n - 1` days ago to today, oldest first: { key, ts, d } (d the counters, or {}).
function progressDays(n, daily = Backup.combinedDaily(loadStore())) { // this device's days and others' merged in (backup.js)
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const ts = Date.now() - i * DAY;
    const key = dayKey(ts);
    out.push({ key, ts, d: daily[key] || {} });
  }
  return out;
}
// Stories' lines heard (sl) and built (sb) count too (2026-12-01).
// `ty`/`tyok`: words typed in Typing, and those with no slip (2026-12-09).
// Gradings a week or more after the last, and Write's checks: [how many, how many right]. Till 2026-12-13
// both kept their right ones as `wok` (wa's, and bumpDay('w')'s), so each had the other's. A day with only
// one of them is still right; one with both can't be told apart, so it's left out of the shares.
const dayAway = (d) => [(d.aw || 0) + (d.w ? 0 : d.wa || 0), (d.awok || 0) + (d.w ? 0 : d.wa ? d.wok || 0 : 0)];
const dayWrite = (d) => [(d.wr || 0) + (d.wa ? 0 : d.w || 0), (d.wrok || 0) + (d.wa ? 0 : d.w ? d.wok || 0 : 0)];
const dayAnswers = (d) => (d.g || 0) + (d.v || 0) + (d.qt || 0) + (d.qc || 0) + (d.w || 0) + (d.wr || 0) + (d.sl || 0) + (d.sb || 0) + (d.ty || 0);
const dayRight = (d) => [(d.ok || 0) + (d.qtok || 0) + (d.qcok || 0) + dayWrite(d)[1] + (d.slok || 0) + (d.sbok || 0) + (d.tyok || 0), (d.g || 0) + (d.qt || 0) + (d.qc || 0) + dayWrite(d)[0] + (d.sl || 0) + (d.sb || 0) + (d.ty || 0)];
const daySeconds = (d, parts = null) => Object.entries(d.t || {}).reduce((a, [p, s]) => a + (!parts || parts.includes(p) ? s : 0), 0);
// A day studied: an answer, a story read, or two minutes on anything but browsing.
const dayStudied = (d) => dayAnswers(d) > 0 || (d.sr || 0) > 0 || daySeconds(d) - (d.t?.other || 0) >= 120;
// How much: answers, with a story read worth 10 and a minute of study 3.
const dayScore = (d) => dayAnswers(d) + 10 * (d.sr || 0) + Math.round((daySeconds(d) - (d.t?.other || 0)) / 20);

function progressStreaks() {
  const days = progressDays(400);
  let best = 0;
  let run = 0;
  for (const { d } of days) {
    run = dayStudied(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // Now: up to today, or up to yesterday while today has nothing yet.
  let now = 0;
  for (let i = days.length - (dayStudied(days[days.length - 1].d) ? 1 : 2); i >= 0 && dayStudied(days[i].d); i--) now += 1;
  return { now, best };
}

// The words you know: marked known in Vocabulary, or a word's card solid on Flashcards (its meaning
// remembered for PROGRESS_SOLID days or more). Thai -> when (knownSince or knownAt, or when it became solid).
function progressKnown() {
  const store = loadStore();
  const index = vocabIndex();
  const out = new Map();
  for (const [thai, k] of Object.entries(store.known || {})) {
    if (k === 1 && !index.get(thai)?.phrase) out.set(thai, store.knownSince?.[thai] || store.knownAt?.[thai] || 0); // when first known, not when last asked (markKnown)
  }
  for (const [ik, it] of Object.entries(store.items || {})) {
    if (!ik.endsWith('##th-en') || (it.s || 0) < PROGRESS_SOLID || ik.startsWith('abc:')) continue;
    const key = ik.slice(0, -7);
    const card = state.cardIndex.get(key)?.card;
    if (!card || isPhraseCard(card) || out.has(card.thai)) continue;
    out.set(card.thai, it.solidAt || it.last || 0);
  }
  return out;
}

// A card's strength by its meaning's item: 0 not yet, 1 learning, 2 young, 3 solid.
const strengthOf = (it) => (!it ? 0 : (it.s || 0) >= PROGRESS_SOLID ? 3 : (it.s || 0) >= PROGRESS_YOUNG ? 2 : 1);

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
// "Carry on with" it (2026-12-13: a set started here used to hide that suggestion).
function openTrySet(name, label, keys, kind = 'words') {
  const from = state.kindScopes[kind];
  if (from && !from.startsWith('try:')) setPreferences({ tryFrom: { ...getPreferences().tryFrom, [kind]: from } });
  const store = loadStore();
  (store.trySets ||= {})[name] = { label, keys: [...keys], kind };
  saveStore(store);
  setView('flashcards', { section: kind });
  state.flashScopeId = null; // the same set again, with new words: started afresh
  selectDeck(`try:${name}`);
  window.scrollTo(0, 0);
}

// How well a letter is known, 0–3: its best card, on the Alphabet's Cards or in a Thai Script topic, either
// direction. The Alphabet panel's tiles and Try next both go by it, so their counts agree (2026-12-13).
const letterStrength = (c, items) => Math.max(...[cardKey(c), `${c.thai}::${c.english}`]
  .flatMap((k) => ['th-en', 'en-th'].map((dir) => strengthOf(items[itemKeyOf(k, dir)]))));
const commonConsonants = () => (alphaSets.consonants?.cards || []).filter((c) => !RARE_CONSONANTS.has(c.thai));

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
  const nine = ALPHA_PARTS.vowels.find((p) => p.id === 'nine');
  const held = (cards) => cards.filter(held1).length;
  const heldCons = new Set(cons.filter(held1).map((c) => c.thai));
  const built = Object.values(Backup.combinedDaily(store)).reduce((a, d) => a + (d.sbok || 0), 0);
  const typed = (store.typing?.rounds || []).length;
  return {
    strength, cons, vowels, heldCons, heldVowels: held(vowels),
    nine: vowels.filter(nine.has), heldNine: held(vowels.filter(nine.has)),
    reads: (heldCons.size >= cons.length * 0.7 && held(vowels) >= vowels.length * 0.4) || built >= 20 || typed >= 5,
  };
}

// The topic of a kind to start after `d`: the next in its group not begun, then in its category, then
// any (not Thai Script's, which the Alphabet has, nor a dialect's or slang's).
function tryNextTopic(d, begun) {
  const aside = (x) => VOCAB_ASIDE.has(x.category) || x.category === 'Slang & Swearing';
  const all = state.decks.filter((x) => !x.passage && !!x.phrases === !!d.phrases && x.cards.length);
  const after = all.slice(all.indexOf(d) + 1).filter((x) => !begun(x));
  return after.find((x) => x.category === d.category && x.group === d.group)
    || after.find((x) => x.category === d.category) || after.find((x) => !aside(x)) || null;
}

// The suggestions there are now, best first: { kind, area, title, why, go, label, score }. `area` is the
// part of the app: each one already listed from an area puts its others down, so the first few differ.
function trySuggestions(known) {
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
  const faded = Object.entries(items).filter(([ik, it]) => ik.endsWith(`##${dir}`) && !ik.startsWith('abc:') && it.s && it.last)
    .map(([ik, it]) => ({ key: ik.slice(0, -(dir.length + 2)), r: fsrsR((now - it.last) / DAY, it.s) }))
    .filter((e) => e.r < 0.9 && state.cardIndex.has(e.key)).sort((a, b) => a.r - b.r);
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
  const fresh = (vocabFreq?.words || []).filter((w) => store.known?.[w] === 0 && !known.has(w)).map(cardOfWord)
    .filter((c) => c && !isPhraseCard(c) && state.cardIndex.has(cardKey(c)) && !started(cardKey(c))).slice(0, 10);
  if (fresh.length >= 5) add('new-words', 'cards', 62 - cardsToday, {
    title: `Learn ${fresh.length} new words`, why: `Common ones you’ve said you don’t know: ${names(fresh)}…`,
    label: 'Learn them', go: () => openTrySet('new-words', 'New words', fresh.map(cardKey)),
  });

  // Phrases made only of words you know, not turned down in Vocabulary nor started: the shortest first.
  const knownMapNow = Object.fromEntries([...known.keys()].map((t) => [t, 1]));
  const phrases = vocabPhraseSets(knownMapNow).known.filter((p) => store.phraseChoices?.[cardKey(p.card)] !== 0 && store.known?.[p.card.thai] !== 1 && !started(cardKey(p.card)))
    .sort((a, b) => a.words.length - b.words.length || a.card.thai.length - b.card.thai.length).slice(0, 10);
  if (phrases.length >= 5) add('ready-phrases', 'cards', 61 - cardsToday, {
    title: `Learn ${phrases.length} phrases from your words`, why: `You know every word in them: ${phrases[0].card.thai}, “${phrases[0].card.english}”.`,
    label: 'Learn them', go: () => openTrySet('ready-phrases', 'Phrases from your words', phrases.map((p) => cardKey(p.card)), 'phrases'),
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
  const sets = vocabStorySets(knownMapNow);
  sets.ready.filter((x) => !readIds[x.story.id] && wanted(x.story)).slice(0, 3).forEach((x, i) => add('story', 'stories', 70 - i * 15 - ((today.sr || 0) ? 30 : 0), {
    title: `Read “${x.story.name}”`, why: x.missing.length ? `You know all its words but ${x.missing[0]}.` : 'You know every word in it now.',
    label: 'Read it', go: () => showStoryPop(null, x.story),
  }));
  // One a few words short: those words first.
  const almost = sets.almost.find((x) => !readIds[x.story.id] && wanted(x.story) && x.missing.every(cardOfWord));
  if (almost) add('story-words', 'stories', 52, {
    title: `Learn ${plural(almost.missing.length, 'word')} for “${almost.story.name}”`, why: `${names(almost.missing.map(cardOfWord))}: then you’ll know all its words.`,
    label: 'Learn them', go: () => openTrySet('story-words', `Words for “${almost.story.name}”`, almost.missing.map((w) => cardKey(cardOfWord(w)))),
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
    let gain = 0;
    let n = 0;
    for (let i = 0; i < f.words.length && n < 25; i++) if (!known.has(f.words[i]) && store.known?.[f.words[i]] !== 0) { gain += f.counts[i]; n += 1; }
    if (n >= 5) add('mark', 'vocab', 60 - ((today.v || 0) >= 25 ? 30 : 0), {
      title: known.size ? `Mark ${n} more common words` : 'Mark the words you know already',
      why: known.size ? `Together they make up about ${(gain / f.total * 100).toFixed(1)}% of everyday Thai.` // "Those you know add about…" till the user asked (2026-12-01)
        : 'Then stories, phrases and what’s suggested here can fit them.',
      label: 'Go through them', go: () => { goTo('vocab'); loadVocabFreq().then(() => startVocabRun(VOCAB_MOST_USED)); },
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
    label: 'Consonants flashcards', go: () => openAlphaCards('consonants', 'common'),
  });
  // The vowels, once some consonants are held: the nine first, then all of them.
  const vowelsBegun = letters.vowels.some((c) => letters.strength(c) > 0);
  const vowelsLeft = letters.vowels.filter((c) => letters.strength(c) < 3).length;
  const nineDone = letters.heldNine >= letters.nine.length * 0.8;
  if (vowelsLeft && (letters.heldCons.size >= 12 || vowelsBegun)) add('vowels', 'alphabet', (letters.reads ? 48 : 64) - wrote, {
    title: vowelsBegun ? `Learn ${vowelsLeft} more vowels` : 'Start the vowels',
    why: vowelsBegun ? `${fmtCount(letters.vowels.length - vowelsLeft)} of the ${letters.vowels.length} are solid.` : `You know ${letters.heldCons.size} consonants. With the nine main vowels you can read words.`,
    label: 'Vowels flashcards', go: () => openAlphaCards('vowels', nineDone ? 'all' : 'nine'),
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
    label: 'Listen', go: () => openTonePage('listen'),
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
        setAlphaSet('consonants', 'common');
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
    const type = (st, focus = null) => () => {
      setPreferences({ typingPage: 'type' });
      goTo('typing');
      if (focus) startTyping(st, focus);
      else chooseTyping(st);
      window.scrollTo(0, 0);
    };
    if (!allDone) add('typing', 'typing', 56 - typedToday, {
      title: ty?.rounds?.length ? `Type: ${stage.name}` : 'Start typing in Thai',
      why: !ty?.rounds?.length ? `You know the letters. Find their keys with the ${stage.name.toLowerCase()}.` : prev ? `Next in Typing, after ${prev.name}.` : 'The first step in Typing.',
      label: 'Type', go: type(stage),
    });
    else if (weak.length) add('typing', 'typing', 50 - typedToday, {
      title: `Practise ${weak.length === 1 ? 'your weakest key' : `your ${weak.length} weakest keys`}`, why: `${weak.map(onCircle).join(' ')} slip most often.`,
      label: 'Type', go: type(TYPING_ALL, new Set(weak)),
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
    const asked = Object.values(Backup.combinedDaily(store)).reduce((a, d) => a + (d.qt || 0), 0);
    const quiz = asked > 0 || !!store.tryDone?.time;
    add(quiz ? 'time-quiz' : 'time', 'time', 46 - ((today.qt || 0) >= 10 ? 25 : 0), {
      title: quiz ? 'Quiz yourself on the time' : 'Learn to tell the time', why: quiz ? 'Read it, say it or hear it, and pick the right clock.' : 'You know the numbers. See how Thai splits up the day.',
      label: quiz ? 'Start the quiz' : 'Open Time', go: () => { setPreferences({ timePage: quiz ? 'quiz' : 'explore' }); goTo('time'); },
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
function openTonePage(page, mode = null) { // mode: a Read or Listen kind to open on
  setPreferences({ tonePage: page, ...(mode ? { toneQuizModes: { ...getPreferences().toneQuizModes, [page]: mode } } : {}) });
  goTo('tones');
}
// Tones' Cards on one of its decks of facts.
function openToneDeck(set) {
  setPreferences({ tonePage: 'cards', toneDeck: set });
  delete sectionEngines.tones;
  goTo('tones');
}
// Tones' decks of facts, as Home shows and suggests them: [{ set, label, n, begun, solid }] (a card is begun
// once answered, solid when remembered three weeks or more).
function toneDeckProgress(items = loadStore().items || {}) {
  return Object.values(toneFactDecks()).filter((s) => !s.mixed).map((s) => {
    const tints = s.cards.map((c) => letterStrength(c, items));
    return { set: s.set, label: s.label, n: s.cards.length, begun: tints.filter((t) => t > 0).length, solid: tints.filter((t) => t === 3).length };
  });
}

function openAlphaCards(set, part = null) {
  setAlphaSet(set, part);
  setPreferences({ alphaPage: 'cards' });
  goTo('alphabet');
}

const TRY_ROWS = 2; // the suggestions under the main one, before Show more
const TRY_MORE = 3; // and how many each Show more adds
let tryShown = TRY_ROWS; // kept while on Home (a redraw doesn't fold it); setView starts it again
function progressTryNext(known) {
  const list = trySuggestions(known);
  if (!list.length) return null;
  const p = pEl('section', 'pg-panel pg-wide pg-try');
  const start = (s) => () => {
    const store = loadStore();
    (store.tryDone ||= {})[s.kind] = Date.now();
    saveStore(store);
    s.go();
  };
  const [main, ...rest] = list;
  const go = pEl('button', 'pg-btn pg-fill', main.label);
  go.type = 'button';
  go.addEventListener('click', start(main));
  p.append(pEl('span', 'pg-try-head', 'Try next'), pEl('h2', 'pg-try-title', main.title), pEl('p', 'pg-try-why', main.why), go);
  if (rest.length) {
    const or = pEl('div', 'pg-try-or');
    // No "Or" over them (2026-12-02, the user: "we don't need it"); the rule over each says enough.
    const row = (s) => {
      const b = pEl('button', 'pg-try-alt');
      b.type = 'button';
      b.append(pEl('span', 'pg-try-alt-title', s.title), pEl('span', 'pg-try-alt-why', s.why), pgOpen());
      b.addEventListener('click', start(s));
      return b;
    };
    or.append(...rest.slice(0, tryShown).map(row));
    // Show more (2026-12-13, the user's idea): the next ones under those there, till there are no more.
    if (rest.length > tryShown) {
      const more = pgShow('Show more', 'pg-try-more');
      more.addEventListener('click', () => {
        const rows = rest.slice(tryShown, tryShown + TRY_MORE).map(row);
        tryShown += TRY_MORE;
        more.before(...rows);
        if (!TOUCH_SCREEN) rows[0].focus({ preventScroll: true }); // a keyboard goes on from the first new one
        if (tryShown >= rest.length) more.remove();
      });
      or.append(more);
    }
    p.append(or);
  }
  return p;
}

// ----- the page -----

const pEl = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const svgEsc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const progressObservers = [];
// A chart drawn at its box's size, again when that changes.
function progressFig(cls, label, draw) {
  const fig = pEl('div', `pg-fig ${cls}`);
  fig.setAttribute('role', 'img');
  fig.setAttribute('aria-label', label);
  const ro = new ResizeObserver(() => { if (fig.clientWidth) fig.innerHTML = draw(fig.clientWidth, fig.clientHeight); });
  ro.observe(fig);
  progressObservers.push(ro);
  return fig;
}
// The way into the app's pages, one look all over Home (2026-12-13, the user: "sometimes there is a button,
// sometimes an arrow. the arrow looks like the expand arrow, so I never know what is going to happen"):
// an outlined Open at the right, on a heading (pgLink) or a row (pgOpen, the whole row tappable). What
// unfolds in place is amber words and a ▾ (pgShow). It was a › on both, from 2026-12-02.
const RATE_DAYS = 28; // how often you're right, all over Home and Typing: the last 4 weeks
const pgOpen = () => pEl('span', 'pg-open', 'Open');
function pgLink(h, go, what = h.querySelector('b')?.textContent || h.textContent) {
  const row = pEl('div', `pg-head${h.matches('.pg-sub') ? ' pg-head-sub' : ''}`);
  h.parentNode?.replaceChild(row, h);
  const b = pEl('button', 'pg-open', 'Open');
  b.type = 'button';
  b.setAttribute('aria-label', `Open ${what}`);
  b.addEventListener('click', () => pgGo(go)); // from the top of that page
  row.append(h, b);
  return row;
}
// More of the page, here: "Show more ▾".
function pgShow(text, cls = '') {
  const b = pEl('button', `pg-show ${cls}`.trim());
  b.type = 'button';
  const caret = pEl('span', 'pg-show-caret', '▾');
  caret.setAttribute('aria-hidden', 'true');
  b.append(pEl('span', '', text), caret);
  return b;
}
function pgGo(go) {
  Promise.resolve(go()).then(() => {
    window.scrollTo(0, 0);
    nudgeTopEdge();
  });
}
function progressPanel(title, cls = '') {
  const p = pEl('section', `pg-panel ${cls}`.trim());
  p.append(pEl('h2', 'pg-title', title));
  return p;
}
const pgFact = (big, small, extra = null) => {
  const f = pEl('div', 'pg-fact');
  f.append(pEl('b', '', big), pEl('span', '', small));
  if (extra) f.append(extra);
  return f;
};
// Home's periods (2026-12-13, the user: "the times are inconsistent - sometimes 3 weeks, sometimes 30 days"),
// all in weeks: what you did, this week; how often you're right, the last 4 weeks; the calendar and the
// chart, 12 weeks. Solid's 3 weeks is how long a word's held, not a period: said once, under Cards' key.
// A change against last week: ↑ 38 in green, ↓ 5 in the muted grey.
const pgChange = (n, unit = '') => (n ? pEl('span', n > 0 ? 'pg-up' : 'pg-down', `${n > 0 ? '↑' : '↓'} ${fmtCount(Math.abs(n))}${unit}`) : null);

async function renderProgress() {
  progressObservers.splice(0).forEach((ro) => ro.disconnect());
  flushStudyTime();
  const box = els.progressBody;
  if (!vocabFreq) await loadVocabFreq();
  if (!clfData) await loadClf();
  if (state.view !== 'home' || setupPending()) return; // moved on while the files came
  const known = progressKnown();
  // Paired by height for a wide screen's two columns: the habit with the chart (which grows to fit),
  // the flashcards with the tones, the slipping words with the Alphabet; the classifiers full width.
  // A panel with nothing to show yet is left out (2026-12-13: a new learner had a page of noughts), one
  // line at the foot saying there's more to come.
  const habit = progressHabit();
  const panels = [progressTryNext(known), progressHeadline(known), habit, progressGrowth(known), progressCards(), progressTones(), progressPractice(), progressSlips(), progressAlphabet(), progressClassifiers(), progressTyping(), progressMore(known)].filter(Boolean);
  if (!habit) panels.push(pEl('p', 'pg-wide pg-to-come', 'Your weeks, words, cards, letters and stories show here as you go.'));
  // Half-width panels go in twos on a wide screen: one left without its pair takes the row.
  let half = null;
  for (const el of panels) {
    if (!el.classList.contains('pg-wide')) half = half ? null : el;
    else if (half) { half.classList.add('pg-wide'); half = null; }
  }
  if (half) half.classList.add('pg-wide');
  box.replaceChildren(...panels);
}

// A long panel that folds on a phone (2026-12-13, offered to the user, who wasn't sure: "I'd like to see
// how it looks"): its name and Open, a line of how it's going and a thin bar, then "Show letters ▾" for the
// rest. Open ones are kept (prefs.homeOpen). A wide screen has the room, so there it's whole, under its
// longer heading (mobile.css does the folding). `n`: how many at each strength, for the bar; `what`: what it shows.
function pgFold(p, id, { name, line, n, what }) {
  const body = pEl('div', 'pg-fold-body');
  body.id = `pg-fold-${id}`;
  const [head, ...rest] = p.children;
  body.append(...rest);
  const h = head.querySelector('h2');
  const full = pEl('span', 'pg-fold-full');
  full.append(...h.childNodes);
  h.append(full, pEl('span', 'pg-fold-only', name));
  const bar = pEl('div', 'pg-fold-bar pg-fold-only');
  const all = n.reduce((a, x) => a + x, 0) || 1;
  [3, 2, 1].forEach((s) => { const i = pEl('i', `pg-s${s}`); i.style.width = `${(n[s] / all) * 100}%`; bar.append(i); });
  const b = pgShow('', 'pg-fold-btn pg-fold-only');
  b.setAttribute('aria-controls', body.id);
  const paint = (open) => {
    p.classList.toggle('open', open);
    b.firstChild.textContent = `${open ? 'Hide' : 'Show'} ${what}`;
    b.setAttribute('aria-expanded', String(open));
  };
  b.addEventListener('click', () => {
    const open = !p.classList.contains('open');
    setPreferences({ homeOpen: { ...getPreferences().homeOpen, [id]: open } });
    paint(open);
  });
  p.classList.add('pg-fold');
  p.append(pEl('p', 'pg-fold-line pg-fold-only', line), bar, b, body);
  paint(!!getPreferences().homeOpen?.[id]);
  return p;
}
// How many of the cards at each strength: [not yet, learning, young, solid].
const strengthCounts = (cards, of) => cards.reduce((n, c) => { n[of(c)] += 1; return n; }, [0, 0, 0, 0]);

// How much everyday Thai your words make up: each word's share of the words in the subtitles
// (frequency.json's counts), summed over those you know.
function progressHeadline(known) {
  const p = pEl('section', 'pg-panel pg-wide pg-hero');
  const f = vocabFreq;
  const text = pEl('div', 'pg-hero-text');
  const n = known.size;
  const weekAgo = Date.now() - 7 * DAY;
  const thisWeek = [...known.values()].filter((t) => t >= weekAgo).length;
  if (!f?.counts) { // no counts (an old copy of the file): the count alone
    text.append(pEl('div', 'pg-big', fmtCount(n)), pEl('p', 'pg-lead', `${n === 1 ? 'word' : 'words'} you know`));
    p.append(text);
    return p;
  }
  let mine = 0;
  f.words.forEach((w, i) => { if (known.has(w)) mine += f.counts[i]; });
  const cover = mine / f.total;
  if (!n) { // none yet: what it's for, not a big 0% (2026-12-13)
    let first = 0;
    for (let i = 0; i < Math.min(25, f.words.length); i++) first += f.counts[i];
    const b = pEl('button', 'pg-btn pg-fill', 'Mark words you know');
    b.type = 'button';
    b.addEventListener('click', () => goTo('vocab'));
    text.append(pEl('h2', 'pg-title', 'How much everyday Thai do you know?'),
      pEl('p', 'pg-lead', `Just 25 words make up ${Math.round(first / f.total * 100)} of every 100 said in Thai films and TV. Mark the ones you know, and your share shows here.`), b);
    p.append(text, progressHundred(0, first / f.total));
    return p;
  }
  const big = pEl('div', 'pg-big', `${Math.round(cover * 100)}%`);
  big.append(pEl('small', '', 'of everyday Thai'));
  const lead = `Your ${plural(n, 'word')} make up ${Math.round(cover * 100)} of every 100 words said in Thai films and TV.`;
  // The third fact is what this week added (2026-12-02); it was "77% at 500 words", the most used words'
  // share, and the chart under it their curve with you on it, which the user found confusing: "who
  // cares what 499 of the best words to know would mean". Words known over time is the Words known panel.
  let before = 0;
  f.words.forEach((w, i) => { if (known.has(w) && known.get(w) < weekAgo) before += f.counts[i]; });
  const gained = Math.round(cover * 100) - Math.round(before / f.total * 100);
  const facts = pEl('div', 'pg-facts');
  facts.append(pgFact(fmtCount(n), n === 1 ? 'word you know' : 'words you know'), pgFact(`+${fmtCount(thisWeek)}`, 'this week'),
    pgFact(`+${gained}%`, 'of Thai this week'));
  const go = pEl('button', 'pg-btn pg-fill', 'Mark more in Vocabulary');
  go.type = 'button';
  go.addEventListener('click', () => goTo('vocab'));
  // The next 25 of the most used you don't know yet: what they'd add.
  let add = 0;
  let taken = 0;
  for (let i = 0; i < f.words.length && taken < 25; i++) if (!known.has(f.words[i])) { add += f.counts[i]; taken += 1; }
  const next = progressMilestone(known, mine);
  text.append(big, pEl('p', 'pg-lead', lead), facts, ...(next ? [pEl('p', 'pg-note pg-milestone', next)] : []), go);
  p.append(text, progressHundred(cover, add / f.total));
  return p;
}

// What's next (2026-12-13): how many more of the most used words take you to the next 5%, or the next 1%
// where that's over 100 words away. Where it is, with no date on it: no pressure (the user's call on Try next).
function progressMilestone(known, mine) {
  const f = vocabFreq;
  const now = Math.round(mine / f.total * 100);
  const wordsTo = (pct) => {
    let sum = mine;
    let n = 0;
    for (let i = 0; i < f.words.length && sum / f.total * 100 < pct; i++) if (!known.has(f.words[i])) { sum += f.counts[i]; n += 1; }
    return sum / f.total * 100 >= pct ? n : Infinity;
  };
  for (const pct of [Math.floor(now / 5) * 5 + 5, now + 1]) {
    const n = wordsTo(pct);
    if (n <= 100 || (pct === now + 1 && n < Infinity)) return `The next ${n === 1 ? 'common word takes' : `${fmtCount(n)} common words take`} you to ${pct}%.`;
  }
  return '';
}

// Every 100 words said in Thai films and TV as 100 squares (2026-12-02, in place of the most used words'
// curve, the user: "the chart itself is confusing... it needs to show it differently"): yours filled,
// what the next 25 most used you don't know would add lighter, the rest empty. 20 a row on a phone,
// 10 beside the words on a wider screen (styles.css).
function progressHundred(cover, add) {
  const mine = Math.min(100, Math.round(cover * 100));
  const more = Math.min(100 - mine, Math.round((cover + add) * 100) - mine);
  const box = pEl('div', 'pg-hundred-box');
  const grid = pEl('div', 'pg-hundred');
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', `Of every 100 words said: ${mine} you know; the next 25 most used words would add ${more}; ${100 - mine - more} are other words.`);
  for (let i = 0; i < 100; i++) grid.append(pEl('i', i < mine ? 'mine' : i < mine + more ? 'more' : ''));
  const key = pEl('div', 'pg-hundred-key');
  const item = (cls, n, what) => {
    const k = pEl('span', 'pg-key');
    k.append(pEl('i', cls), pEl('b', '', fmtCount(n)), ` ${what}`);
    return k;
  };
  key.append(item('mine', mine, 'you know'), item('more', more, 'more with the next 25 most used words'), item('', 100 - mine - more, 'other words'));
  box.append(pEl('p', 'pg-hundred-head', 'Of every 100 words said'), grid, key);
  return box;
}

// The habit: the streak, 12 weeks of days, this week against last, where the time went.
function progressHabit() {
  if (!progressDays(400).some(({ d }) => dayScore(d) > 0)) return null; // nothing studied yet
  // The week first, the streak a quiet line under it (2026-12-01, the user's call with Try next: no
  // pressure to keep a run going; it was the heading, "18 days in a row", and a big 18).
  const { now, best } = progressStreaks();
  const p = progressPanel('This week');
  const streak = pEl('p', 'pg-note pg-streak-line', now > 1 ? `${plural(now, 'day')} in a row \u00b7 your best is ${fmtCount(best)}` : best > 1 ? `Your best run: ${plural(best, 'day')}` : '');
  // The calendar: 12 weeks, Monday at the top, a column a week, today outlined.
  const days = progressDays(PROGRESS_DAYS + 6);
  const todayDow = (new Date(Date.now() - DAY_ROLLOVER_HOURS * HOUR).getDay() + 6) % 7; // Monday 0
  const cells = days.slice(days.length - (PROGRESS_DAYS - 7 + todayDow + 1)); // whole weeks up to today's
  const scores = cells.map(({ d }) => dayScore(d)).filter((v) => v > 0).sort((a, b) => a - b);
  const q = (f) => scores[Math.floor(f * (scores.length - 1))] || 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (v) => (v <= 0 ? 0 : v <= cuts[0] ? 1 : v <= cuts[1] ? 2 : v <= cuts[2] ? 3 : 4);
  const cal = pEl('div', 'pg-cal');
  const dows = pEl('div', 'pg-cal-days');
  for (const t of ['M', '', 'W', '', 'F', '', 'S']) dows.append(pEl('span', '', t));
  const grid = pEl('div', 'pg-cal-grid');
  // A day's own figures on a line under the calendar, today's till another is tapped (2026-12-13: they
  // were only each square's title, which a phone never shows). ← → ↑ ↓ move through them too.
  const dayLine = pEl('p', 'pg-cal-day');
  dayLine.setAttribute('aria-live', 'polite');
  const dayText = (i) => {
    const { ts, d } = cells[i];
    const a = dayAnswers(d);
    const mins = Math.round(daySeconds(d) / 60);
    const when = new Date(ts - DAY_ROLLOVER_HOURS * HOUR).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    const what = [a && plural(a, 'answer'), mins && `${fmtCount(mins)} min`, d.sr && plural(d.sr, 'story')].filter(Boolean).join(', ') || (i === cells.length - 1 ? 'nothing yet' : 'nothing');
    return [i === cells.length - 1 ? 'Today' : when, what];
  };
  let picked = cells.length - 1;
  const pickDay = (i) => {
    grid.children[picked]?.classList.remove('picked');
    picked = Math.min(Math.max(i, 0), cells.length - 1);
    if (picked !== cells.length - 1) grid.children[picked].classList.add('picked'); // today has its outline
    const [when, what] = dayText(picked);
    dayLine.replaceChildren(pEl('b', '', when), ` ${what}`);
  };
  cells.forEach(({ d }, i) => {
    const c = pEl('i', `pg-l${level(dayScore(d))}${i === cells.length - 1 ? ' today' : ''}`);
    c.title = dayText(i).join(': ');
    grid.append(c);
  });
  grid.tabIndex = 0;
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'The last 12 weeks, a square a day. Arrow keys show each day.');
  grid.addEventListener('click', (e) => { const c = e.target.closest('i'); if (c) pickDay([...grid.children].indexOf(c)); });
  grid.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    pickDay(picked + by);
  });
  pickDay(picked);
  cal.append(dows, grid);
  const legend = pEl('div', 'pg-legend');
  legend.append(dayLine, 'Less', ...[0, 1, 2, 3, 4].map((l) => pEl('i', `pg-l${l}`)), 'More');
  // This week (the last 7 days) against the 7 before.
  const two = progressDays(14);
  const sum = (arr, fn) => arr.reduce((a, { d }) => a + fn(d), 0);
  const [prev, cur] = [two.slice(0, 7), two.slice(7)];
  const answers = sum(cur, dayAnswers);
  const rightOf = (arr) => { const r = arr.map(({ d }) => dayRight(d)).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); return r[1] ? pctOf(r[0], r[1]) : null; };
  const [rNow, rPrev] = [rightOf(cur), rightOf(prev)];
  const daysNow = cur.filter(({ d }) => dayStudied(d)).length;
  p.querySelector('h2').textContent = daysNow ? `This week: ${plural(daysNow, 'day')}, ${plural(answers, 'answer')}` : 'This week';
  const mins = Math.round(sum(cur, daySeconds) / 60);
  const week = pEl('div', 'pg-week');
  week.append(pgFact(fmtCount(answers), 'answers', pgChange(answers - sum(prev, dayAnswers))),
    pgFact(rNow == null ? '–' : `${rNow}%`, 'right', rNow != null && rPrev != null ? pgChange(rNow - rPrev, '%') : null),
    pgFact(mins ? `${fmtCount(mins)} min` : '–', 'studied'));
  // Where the time went this week.
  const secs = PROGRESS_PARTS.map(([k]) => sum(cur, (d) => d.t?.[k] || 0));
  const all = secs.reduce((a, b) => a + b, 0);
  const mixNodes = [];
  if (all >= 60) {
    const mix = pEl('div', 'pg-mix');
    const keys = pEl('div', 'pg-keys');
    PROGRESS_PARTS.forEach(([, label, colour], i) => {
      if (!secs[i]) return;
      const seg = pEl('i');
      seg.style.width = `${(secs[i] / all) * 100}%`;
      seg.style.background = colour;
      mix.append(seg);
      const k = pEl('span', '', `${label} ${Math.max(1, Math.round(secs[i] / 60))} min`);
      const dot = pEl('i');
      dot.style.background = colour;
      k.prepend(dot);
      keys.append(k);
    });
    mixNodes.push(mix, keys);
  } else mixNodes.push(pEl('p', 'pg-note', 'Where your time goes is counted from 1 December 2026: it shows here once there are a few minutes.'));
  p.append(...(streak.textContent ? [streak] : []), cal, legend, week, ...mixNodes);
  return p;
}

// Words known over time: the last 12 weeks (or since the first), each word on the day it became known.
function progressGrowth(known) {
  const times = [...known.values()].filter(Boolean).sort((a, b) => a - b);
  if (!known.size) return null;
  const p = progressPanel('Words known');
  const start = Math.max(Date.now() - (PROGRESS_DAYS - 1) * DAY, Math.min(times[0] || Date.now(), Date.now() - 13 * DAY));
  const days = Math.round((Date.now() - start) / DAY) + 1;
  const counts = [];
  let at = 0;
  const undated = known.size - times.length;
  for (let i = 0; i < days; i++) {
    const end = endOfStudyDay(start + i * DAY);
    while (at < times.length && times[at] < end) at += 1;
    counts.push(undated + at);
  }
  const gain = counts[counts.length - 1] - counts[0];
  p.querySelector('h2').textContent = gain > 0 ? `Words known: up ${fmtCount(gain)} in ${days >= PROGRESS_DAYS ? '12 weeks' : plural(Math.ceil(days / 7), 'week')}` : 'Words known';
  let jump = 0;
  for (let i = 1; i < counts.length; i++) if (counts[i] - counts[i - 1] > counts[jump] - (counts[jump - 1] ?? counts[jump])) jump = i;
  const jumpBy = jump ? counts[jump] - counts[jump - 1] : 0;
  const dayName = (i) => new Date(start + i * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const top = Math.max(10, counts[counts.length - 1]);
  const step = [10, 25, 50, 100, 250, 500, 1000, 2500].find((s) => top / s <= 5) || 5000;
  p.append(progressFig('pg-growth', `Words known, from ${fmtCount(counts[0])} on ${dayName(0)} to ${fmtCount(counts[counts.length - 1])} today.`, (W, H) => {
    const m = { l: 42, r: 46, t: 22, b: 26 };
    const x = (i) => m.l + (i / Math.max(1, days - 1)) * (W - m.l - m.r);
    const y = (v) => H - m.b - (v / (top * 1.1)) * (H - m.t - m.b);
    const line = counts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const grid = [];
    for (let v = step; v <= top * 1.1; v += step) grid.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="pg-gl"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${fmtCount(v)}</text>`);
    const mid = Math.round((days - 1) / 2);
    const xs = [[0, dayName(0), 'start'], [mid, dayName(mid), 'middle'], [days - 1, 'Today', 'end']].map(([i, t, a]) => `<text x="${x(i)}" y="${H - 6}" text-anchor="${a}">${t}</text>`).join('');
    const last = counts[counts.length - 1];
    const note = jumpBy >= 15 && jump < days - 2 ? `<text x="${x(jump) - 6}" y="${y(counts[jump]) - 10}" text-anchor="end" class="pg-ink">+${fmtCount(jumpBy)} on ${dayName(jump)}</text>` : '';
    return `<svg aria-hidden="true">${grid.join('')}<path d="${line}L${x(days - 1)},${y(0)}L${x(0)},${y(0)}Z" class="pg-area pg-good"/><path d="${line}" class="pg-line pg-good"/>
      <circle cx="${x(days - 1)}" cy="${y(last)}" r="5" class="pg-dot-good"/><text x="${x(days - 1) + 8}" y="${y(last) + 4}" class="pg-strong">${fmtCount(last)}</text>
      ${note}<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" class="pg-axis"/>${xs}</svg>`;
  }), pEl('p', 'pg-note', 'Words you’ve marked known in Vocabulary, and flashcards that are solid.'));
  return p;
}

// Flashcards by how well they're held (the meaning's item): new (in your lists, not started), learning
// (under a week), young (1–3 weeks), solid (3 weeks or more); and how they've gone. Words and phrases a
// bar each, and not the Alphabet's cards, which the total had in it (its letters and tone syllables have
// panels of their own); then both directions: those you understand (Thai → English solid) and those you
// could say (English → Thai solid), which nothing here showed (all 2026-12-13, the user: "love all of it").
function progressCards() {
  const store = loadStore();
  const items = store.items || {};
  const phrase = (key) => isPhraseCard(state.cardIndex.get(key).card);
  const n = { words: [0, 0, 0, 0], phrases: [0, 0, 0, 0] };
  const both = { 'th-en': 0, 'en-th': 0 };
  const seen = new Set();
  for (const [ik, it] of Object.entries(items)) {
    const [key, dir] = ik.split('##');
    if (key.startsWith('abc:') || !state.cardIndex.has(key)) continue;
    if (strengthOf(it) === 3 && dir in both) both[dir] += 1;
    if (dir !== 'th-en') continue;
    seen.add(key);
    n[phrase(key) ? 'phrases' : 'words'][strengthOf(it)] += 1;
  }
  const listed = new Set((store.lists || []).flatMap((l) => l.words || []));
  for (const k of listed) if (!seen.has(k) && state.cardIndex.has(k)) n[phrase(k) ? 'phrases' : 'words'][0] += 1;
  const sumOf = (arr) => arr.reduce((a, b) => a + b, 0);
  const total = sumOf(n.words) + sumOf(n.phrases);
  if (!total && !both['en-th']) return null;
  const p = progressPanel(`Cards: ${fmtCount(n.words[3] + n.phrases[3])} solid of ${fmtCount(total)}`);
  const names = [['New', 'pg-s0'], ['Learning', 'pg-s1'], ['Young', 'pg-s2'], ['Solid', 'pg-s3']];
  for (const [kind, label] of [['words', 'Words'], ['phrases', 'Phrases']]) {
    const of = sumOf(n[kind]);
    if (!of) continue;
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', label), ` \u00b7 ${fmtCount(n[kind][3])} of ${fmtCount(of)} solid`);
    const head = pgLink(h, () => setView('flashcards', { section: kind }), `${label}’ cards`); // on the list or topic last on
    const bar = pEl('div', 'pg-stack');
    names.forEach(([name, cls], i) => {
      if (!n[kind][i]) return;
      const seg = pEl('div', cls, n[kind][i] / of > 0.07 ? fmtCount(n[kind][i]) : '');
      seg.style.width = `${(n[kind][i] / of) * 100}%`;
      seg.title = `${name}: ${fmtCount(n[kind][i])}`;
      bar.append(seg);
    });
    p.append(head, bar);
  }
  const keys = pEl('div', 'pg-keys');
  names.forEach(([label, cls], i) => {
    if (!n.words[i] && !n.phrases[i]) return;
    const k = pEl('span', '', label);
    k.prepend(pEl('i', cls));
    keys.append(k);
  });
  // Both ways, on one scale.
  const ways = pEl('div', 'pg-ways');
  ways.append(pEl('h3', 'pg-sub', ''));
  ways.firstChild.append(pEl('b', '', 'Both ways'), ' \u00b7 how many are solid');
  const most = Math.max(both['th-en'], both['en-th'], 1);
  for (const [dir, name, way] of [['th-en', 'Understand', 'Thai → English'], ['en-th', 'Say', 'English → Thai']]) {
    const row = pEl('div', 'pg-way');
    const label = pEl('span', 'pg-way-name', name);
    label.append(pEl('small', '', way));
    const track = pEl('span', 'pg-bar');
    const fill = pEl('i', 'pg-s3');
    fill.style.width = `${(both[dir] / most) * 100}%`;
    track.append(fill);
    row.append(label, track, pEl('b', '', fmtCount(both[dir])));
    ways.append(row);
  }
  const month = progressDays(RATE_DAYS);
  const s = (f) => month.reduce((a, { d }) => a + (d[f] || 0), 0);
  const away = month.map(({ d }) => dayAway(d)).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
  const studied = month.filter(({ d }) => daySeconds(d)).length;
  const mins = studied ? Math.round(month.reduce((a, { d }) => a + daySeconds(d), 0) / 60 / studied) : null;
  const weeksHead = pEl('h3', 'pg-sub pg-sub-gap'); // the three figures' period, once
  weeksHead.append(pEl('b', '', 'Last 4 weeks'));
  const week = pEl('div', 'pg-week');
  week.append(pgFact(s('g') ? `${pctOf(s('ok'), s('g'))}%` : '–', 'right'),
    pgFact(away[0] >= 5 ? `${pctOf(away[1], away[0])}%` : '–', 'remembered after a week away'),
    pgFact(mins == null ? '–' : `${mins} min`, 'a day, on average'));
  p.append(keys, pEl('p', 'pg-note', 'Solid: you’ll most likely still know it in 3 weeks.'), ways, weeksHead, week);
  return p;
}

// The words you've missed most (both directions' lapses), those still slipping first; their last 8
// answers as dots. Practise these: them in a list of their own, on Flashcards.
const SLIP_LIST = 'Slipping words';
// The words you've missed most: { key, card, lapses, h, last }, 6 at most (Progress's panel, Try next).
function slipList() {
  const items = loadStore().items || {};
  const byKey = new Map();
  for (const [ik, it] of Object.entries(items)) {
    const [key, dir] = ik.split('##');
    if (key.startsWith('abc:') || !(it.lapses > 0)) continue;
    const card = state.cardIndex.get(key)?.card;
    if (!card || isPhraseCard(card)) continue;
    const e = byKey.get(key) || { key, card, lapses: 0, h: '', last: 0 };
    e.lapses += it.lapses;
    if ((it.last || 0) > e.last || dir === 'th-en') { e.h = it.h || e.h; e.last = Math.max(e.last, it.last || 0); }
    byKey.set(key, e);
  }
  const slipping = (e) => (e.h ? (e.h.slice(-4).match(/0/g) || []).length : 1);
  // One got right in all its last 4 answers isn't slipping any more (2026-12-13).
  return [...byKey.values()].filter((e) => e.lapses >= 2 && slipping(e))
    .sort((a, b) => slipping(b) - slipping(a) || b.lapses - a.lapses || b.last - a.last).slice(0, 6);
}
function progressSlips() {
  const list = slipList();
  if (!list.length) return null;
  const p = progressPanel('Words that keep slipping');
  for (const e of list) {
    const row = pEl('button', 'pg-slip');
    row.type = 'button';
    const th = pEl('span', 'pg-slip-th', e.card.thai);
    th.lang = 'th';
    const en = pEl('span', 'pg-slip-en'); // its transliteration over its meaning
    en.append(pEl('em', '', e.card.translit || ''), pEl('span', '', e.card.english));
    const dots = pEl('span', 'pg-dots');
    if (e.h) for (const ch of e.h) dots.append(pEl('i', ch === '1' ? '' : 'x'));
    else dots.append(pEl('span', 'pg-missed', `missed ${e.lapses}×`));
    row.append(th, en, dots);
    row.title = `${e.card.thai}: missed ${plural(e.lapses, 'time')}`;
    row.addEventListener('click', () => showWordPop(row, e.card));
    p.append(row);
  }
  const go = pEl('button', 'pg-btn', `Practise these ${list.length}`);
  go.type = 'button';
  go.addEventListener('click', () => practiseSlips(list.map((e) => e.key)));
  p.append(pEl('p', 'pg-note', list.some((e) => e.h) ? (EINK() ? 'The last answers for each, oldest first: filled right, hollow missed.' : 'The last answers for each, oldest first: green right, red missed.') : 'How often each was missed on Cards.'), go);
  return p;
}
// Them on Flashcards, as a set of their own (try:slipping), as Try next's are.
function practiseSlips(keys) {
  openTrySet('slipping', SLIP_LIST, keys);
}

// The Alphabet's letters, each tinted by how well it's held (its meaning's item).
function progressAlphabet() {
  const items = loadStore().items || {};
  const tint = (c) => letterStrength(c, items);
  const cons = alphaSets.consonants?.cards || [];
  const vowels = alphaSets.vowels?.cards || [];
  if (![...cons, ...vowels].some(tint)) return null;
  const common = commonConsonants(); // counted without the 9 rare and obsolete, as Try next does (2026-12-13)
  const solidOf = (cards) => cards.filter((c) => tint(c) === 3).length;
  // One card, a line over each grid with its count (2026-12-01, the user: the vowels had "no summary
  // text"; one card still, so it keeps its place beside the slipping words on a wide screen).
  const p = progressPanel('Alphabet');
  pgLink(p.firstChild, () => goTo('alphabet')); // folded on a phone too
  const sub = (name, cards, what = '') => {
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', name), ` \u00b7 ${fmtCount(solidOf(cards))} of ${cards.length}${what} solid`);
    // The Alphabet on that set, on whichever of its pages you were last on.
    return pgLink(h, () => { setAlphaSet(name.toLowerCase()); goTo('alphabet'); });
  };
  const tile = (c, cls) => {
    const t = pEl('button', `pg-s${tint(c)}`, c.thai);
    t.type = 'button';
    t.lang = 'th';
    t.title = `${c.thai}: ${['not started', 'learning', 'young', 'solid'][tint(c)]}`;
    t.addEventListener('click', () => (cls === 'pg-vowels' ? showVowelPop(t, c) : showLetterPop(t, c)));
    return t;
  };
  const grid = (cards, cls) => {
    const g = pEl('div', `pg-tiles ${cls}`);
    g.append(...cards.map((c) => tile(c, cls)));
    return g;
  };
  // The vowels in the Alphabet's shape (the user's call, 2026-12-15: it was as many as fit a row, 6 on
  // a phone, 18 on a laptop): its sections in order, a short/long pair to a group, the groups packed six
  // tiles to a row (three pairs; the extras' 4 + 2; Before a final's two fours), a gap between sections.
  const vowelGrid = () => {
    const byThai = new Map(vowels.map((c) => [c.thai, c]));
    const placed = new Set(VOWEL_GROUPS.flat());
    const rest = vowels.filter((c) => !placed.has(c.thai)).map((c) => c.thai);
    const g = pEl('div', 'pg-tiles pg-vowels');
    for (const groups of [...VOWEL_SECTIONS.map((x) => x.groups), ...(rest.length ? [[rest]] : [])]) {
      const section = pEl('div', 'pg-vsection');
      let row = null, n = 0;
      for (const group of groups) {
        const cards = group.map((v) => byThai.get(v)).filter(Boolean);
        if (!cards.length) continue;
        if (!row || n + cards.length > 6) { row = pEl('div', 'pg-vrow'); section.append(row); n = 0; }
        const gr = pEl('div', 'pg-vgroup');
        gr.append(...cards.map((c) => tile(c, 'pg-vowels')));
        row.append(gr);
        n += cards.length;
      }
      if (section.childElementCount) g.append(section);
    }
    return g;
  };
  const keys = pEl('div', 'pg-keys');
  ['Not yet', 'Learning', 'Young', 'Solid'].forEach((label, i) => { const k = pEl('span', '', label); k.prepend(pEl('i', `pg-s${i}`)); keys.append(k); });
  p.append(sub('Consonants', common, ' common'), grid(cons, 'pg-cons'), sub('Vowels', vowels), vowelGrid(), keys);
  return pgFold(p, 'alphabet', { name: 'Alphabet', what: 'letters', line: `${fmtCount(solidOf(common))} of ${common.length} consonants and ${fmtCount(solidOf(vowels))} of ${vowels.length} vowels solid`,
    n: strengthCounts([...common, ...vowels], tint) });
}

// Each tone: how often it was named right on the Tones flashcards (its cards' answers, both ways;
// every wrong answer, not just lapses, since 2026-12-07).
// Each tone's answers on Tones' Cards and its Read quiz: [{ tone, label, reps, miss, rate, ever, recent }] (rates null
// with none). `rate` is the last 4 weeks' once there's enough of them (kept by day from 2026-12-13: dayLog's
// tn), so getting better shows; till then, and always in `ever`, every answer's. `recent`: which it is, the
// same for all five, so they can be compared.
const TONE_LABELS = [['mid', 'Mid'], ['low', 'Low'], ['falling', 'Falling'], ['high', 'High'], ['rising', 'Rising']];
const TONE_RECENT = 8; // a tone's answers in those weeks, for its share to mean something
function toneRates(items = loadStore().items || {}) {
  addToneDrill();
  const by = Object.fromEntries(TONE_LABELS.map(([t]) => [t, { reps: 0, miss: 0 }]));
  for (const c of alphaSets.tones?.cards || []) {
    const t = by[toneOfTranslit(c.translit)];
    if (!t) continue;
    for (const dir of ['th-en', 'en-th']) {
      const it = items[itemKeyOf(cardKey(c), dir)];
      if (!it) continue;
      t.reps += it.reps || 0;
      t.miss += itemMisses(it);
    }
  }
  // Tones' Read quiz too (2026-12-14: dayLog's tq, beside the cards' tn): every day kept, into reps and miss.
  for (const { d } of progressDays(400)) {
    for (const [tone] of TONE_LABELS) {
      by[tone].reps += d.tq?.[tone] || 0;
      by[tone].miss += (d.tq?.[tone] || 0) - (d.tq?.[`${tone}ok`] || 0);
    }
  }
  const month = progressDays(RATE_DAYS);
  const sum = (f) => month.reduce((a, { d }) => a + (d.tn?.[f] || 0) + (d.tq?.[f] || 0), 0);
  const recent = TONE_LABELS.every(([t]) => sum(t) >= TONE_RECENT);
  return TONE_LABELS.map(([tone, label]) => {
    const ever = by[tone].reps ? Math.max(0, 1 - by[tone].miss / by[tone].reps) : null;
    return { tone, label, ...by[tone], ever, recent, rate: recent ? sum(`${tone}ok`) / sum(tone) : ever };
  });
}
function progressTones() {
  const TONES = TONE_LABELS;
  const rates = toneRates();
  const by = Object.fromEntries(rates.map((r) => [r.tone, r]));
  const rate = (t) => t.rate;
  const rated = TONES.filter(([t]) => by[t].reps >= 10);
  const weakest = rated.sort((a, b) => rate(by[a[0]]) - rate(by[b[0]]))[0];
  const gap = weakest && rated.length > 1 ? rate(by[rated[1][0]]) - rate(by[weakest[0]]) : 0;
  // By ear (Tones' Listen, 2026-12-14): each tone's answers there in the last 4 weeks (dayLog's tl).
  const month = progressDays(RATE_DAYS);
  const heard = (f) => month.reduce((a, { d }) => a + (d.tl?.[f] || 0), 0);
  const ear = Object.fromEntries(TONES.map(([t]) => [t, heard(t) ? heard(`${t}ok`) / heard(t) : null]));
  const read = TONES.some(([t]) => by[t].reps);
  const listened = TONES.some(([t]) => ear[t] != null) || heard('sd') > 0;
  const decks = toneDeckProgress();
  const carded = decks.some((d) => d.begun);
  if (!read && !listened && !carded) return null;
  const recent = rates[0].recent;
  // The title says how much there's been; each part's heading its share right, so no sentences under the
  // bars, and the rows close together (2026-12-14, the user: the panel "looks bulky and the Tones title is
  // very bare - most cards have useful info here", "lots of dead space between elements").
  const p = progressPanel('Tones');
  const readSum = (f) => month.reduce((a, { d }) => a + (d.tn?.[f] || 0) + (d.tq?.[f] || 0), 0);
  const all = (f) => TONES.reduce((a, [t]) => a + f(t), 0);
  const lately = all(readSum) + all(heard) + heard('sd');
  if (lately) p.firstChild.append(pEl('span', 'ty-h-note', `${fmtCount(lately)} answers in 4 weeks`));
  const share = (ok, n) => (n ? `${Math.round(ok / n * 100)}% right` : '');
  // No Open on the title: each part under it has its own (2026-12-14, the user: "get rid of the Open next to
  // Tones - just keep Read Open and Listen Open").
  const bars = (rateOf, everOf) => {
    const rows = pEl('div', 'pg-tones');
    for (const [t, label] of TONES) {
      const r = rateOf(t);
      const row = pEl('div', 'pg-tone');
      const name = pEl('span', 'pg-tone-name', label);
      name.style.color = `var(--tone-${t})`;
      const bar = pEl('span', 'pg-bar');
      const fill = pEl('i');
      fill.style.width = `${r == null ? 0 : Math.round(r * 100)}%`;
      fill.style.background = `var(--tone-${t})`;
      bar.append(fill);
      if (everOf?.(t) != null) { // a line where it stands over every answer
        const mark = pEl('i', 'pg-bar-mark');
        mark.style.left = `${Math.round(everOf(t) * 100)}%`;
        bar.append(mark);
      }
      row.append(name, bar, pEl('b', '', r == null ? '–' : `${Math.round(r * 100)}%`));
      rows.append(row);
    }
    return rows;
  };
  // Reading a word's tone, hearing it, and the facts by heart: a heading each, which opens that page of
  // Tones (2026-12-14: Home had nothing of Cards' decks or Same?, and only the panel's title was a link).
  const sub = (name, go, gap, what = '') => { const h = pEl('h3', 'pg-sub'); h.append(pEl('b', '', name), what ? ` \u00b7 ${what}` : ''); p.append(h); pgLink(h, go, `Tones’ ${name}`); if (gap) h.parentNode.classList.add('pg-sub-gap'); };
  if (read) {
    const got = recent ? share(all((t) => readSum(`${t}ok`)), all(readSum)) : share(all((t) => by[t].reps - by[t].miss), all((t) => by[t].reps));
    sub('Read', () => openTonePage('read'), false, [got, weakest && gap >= 0.05 ? `${weakest[1].toLowerCase()} weakest` : ''].filter(Boolean).join(', '));
    // By the chart's cells, once Read has logged some (tq.r, from 2026-12-14): the chart itself, each cell
    // its share right, as what's missed reading is a rule. The five tones' bars till then.
    const rules = toneRules();
    if (Object.keys(rules.n).length) {
      const grid = pEl('div', 'pg-rules');
      // Columns in the tone table's order (live, dead short, dead long, then the marks), as the rest of
      // the app has them (the user's report, 2026-12-15: this grid alone went live, the marks, dead).
      const chart = TABLE_COLUMNS.map((col) => TONE_CHART.find(([c]) => c === col));
      grid.append(pEl('span', ''), ...chart.map(([col, label]) => Object.assign(pEl('span', 'pg-rules-head', TONE_RULE_ID[col] ? `◌${col}` : label.replace('Dead, ', '').replace('No mark', 'live')), { lang: TONE_RULE_ID[col] ? 'th' : '', title: label })));
      const cells = [];
      CHART_CLASSES.forEach((cls, i) => {
        grid.append(pEl('span', `pg-rules-cls cls-${CLASS_NAMES[cls]}`, cap(CLASS_NAMES[cls])));
        for (const [col, label, syls] of chart) {
          const id = `${cls}-${TONE_RULE_ID[col] || col}`, n = rules.n[id] || 0, r = n ? (rules.ok[id] || 0) / n : null;
          const cell = pEl('span', `pg-rule${!syls[i] ? ' pg-rule-none' : n < 3 ? '' : r < 0.6 ? ' pg-s1' : r < 0.85 ? ' pg-s2' : ' pg-s3'}`, !syls[i] ? '' : n ? `${Math.round(r * 100)}` : '·');
          if (syls[i]) cell.title = `${cap(CLASS_NAMES[cls])} class, ${label}: ${n ? `${Math.round(r * 100)}% of ${n} right` : 'not asked yet'}`;
          if (syls[i] && n >= 5) cells.push({ r, n, name: `${CLASS_NAMES[cls]} class, ${TONE_RULE_ID[col] ? label : label.toLowerCase()}`, th: !!TONE_RULE_ID[col] });
          grid.append(cell);
        }
      });
      p.append(grid);
      const worst = cells.sort((a, b) => a.r - b.r)[0];
      p.append(pEl('p', 'pg-note', worst && worst.r < 0.85 ? `Each rule’s % right in 4 weeks. Weakest: ${worst.name} (${Math.round(worst.r * 100)}% of ${worst.n}).` : 'Each rule’s % right on Read in the last 4 weeks.'));
    } else {
      p.append(bars((t) => rate(by[t]), recent ? (t) => by[t].ever : null));
      if (recent) p.append(pEl('p', 'pg-note', 'The last 4 weeks; the line marks all time.'));
    }
  }
  if (listened) {
    sub('Listen', () => openTonePage('listen'), read, [share(all((t) => heard(`${t}ok`)), all(heard)), heard('sd') ? `Same? ${Math.round(heard('sdok') / heard('sd') * 100)}%` : ''].filter(Boolean).join(', '));
    // What's mixed up most by ear (tl.x), once it's happened a few times.
    const [mix, times] = Object.entries(toneEar().x).sort((a, b) => b[1] - a[1])[0] || [];
    p.append(bars((t) => ear[t]));
    if (times >= 3) p.append(pEl('p', 'pg-note', `Mixed up most: ${mix.replace('+', ' and ')} (${fmtCount(times)} times).`));
  }
  if (carded) { // Cards' decks, two to a row: how far through each (the darker part solid); one opens its deck
    const sum = (f) => decks.reduce((a, d) => a + d[f], 0);
    sub('Cards', () => openTonePage('cards'), read || listened, `${fmtCount(sum('begun'))} of ${sum('n')} answered${sum('solid') ? `, ${fmtCount(sum('solid'))} solid` : ''}`);
    const rows = pEl('div', 'pg-decks');
    for (const d of decks) {
      const row = pEl('button', 'pg-deck');
      row.type = 'button';
      row.title = `${d.label}: ${d.begun} of ${d.n} answered, ${d.solid} solid`;
      const bar = pEl('span', 'pg-bar');
      const begun = pEl('i', 'pg-bar-begun');
      begun.style.width = `${Math.round(d.begun / d.n * 100)}%`;
      const solid = pEl('i', 'pg-bar-solid');
      solid.style.width = `${Math.round(d.solid / d.n * 100)}%`;
      bar.append(begun, solid);
      const name = pEl('span', 'pg-deck-name', d.label.replace(/^Consonant c/, 'C')); // "Consonant classes" was cut short in half a phone's width
      name.lang = /[\u0e00-\u0e7f]/.test(d.label) ? 'th' : '';
      row.append(name, pEl('b', '', `${d.begun}/${d.n}`), bar);
      row.addEventListener('click', () => pgGo(() => openToneDeck(d.set)));
      rows.append(row);
    }
    p.append(rows);
  }
  return p;
}

// Stories you could read now (every word known, or all but one: Vocabulary's Ready), stories read, and
// classifiers solid on Flashcards.

// Listening to and building stories' lines, the time, and writing: how often each went right in the last 4
// weeks, and the change from the 4 before (2026-12-13: the answers were kept but shown nowhere; Classifiers'
// Quiz and Typing have it on their own panels). Only those practised; a row opens its page.
const PRACTICE_MIN = 5; // answers for a share, and 20 each side for a change
function progressPractice() {
  const days = progressDays(RATE_DAYS * 2);
  const write1 = { wr: 0, wrok: 1 };
  const sum = (arr, f) => arr.reduce((a, { d }) => a + (f in write1 ? dayWrite(d)[write1[f]] : d[f] || 0), 0);
  const [prev, cur] = [days.slice(0, RATE_DAYS), days.slice(RATE_DAYS)];
  const quizTime = () => { setPreferences({ timePage: 'quiz' }); goTo('time'); };
  const write = () => { setPreferences({ alphaPage: 'write' }); goTo('alphabet'); };
  const rows = [['sl', 'Listen', 'line', () => goStoryPage('listen')], ['sb', 'Build', 'line', () => goStoryPage('build')],
    ['qt', 'Time', 'answer', quizTime], ['wr', 'Write', 'letter', write]]
    .map(([f, name, unit, go]) => ({ f, name, unit, go, n: sum(cur, f), ok: sum(cur, `${f}ok`), n0: sum(prev, f), ok0: sum(prev, `${f}ok`) })).filter((r) => r.n);
  if (!rows.length) return null;
  const p = progressPanel('Practice, last 4 weeks', 'pg-wide');
  const list = pEl('div', 'pg-prac-rows');
  for (const r of rows) {
    const b = pEl('button', 'pg-prac');
    b.type = 'button';
    const name = pEl('span', 'pg-way-name', r.name);
    name.append(pEl('small', '', plural(r.n, r.unit)));
    const enough = r.n >= PRACTICE_MIN;
    const bar = pEl('span', 'pg-bar');
    const fill = pEl('i', 'pg-s3');
    fill.style.width = enough ? `${pctOf(r.ok, r.n)}%` : '0';
    bar.append(fill);
    const val = pEl('span', 'pg-prac-val');
    val.append(pEl('b', '', enough ? `${pctOf(r.ok, r.n)}%` : '–'));
    const change = r.n >= 20 && r.n0 >= 20 && pgChange(pctOf(r.ok, r.n) - pctOf(r.ok0, r.n0), '%');
    if (change) val.append(change);
    b.append(name, bar, val, pgOpen());
    b.addEventListener('click', () => pgGo(r.go));
    list.append(b);
  }
  p.append(list, pEl('p', 'pg-note', rows.some((r) => r.n >= 20 && r.n0 >= 20) ? 'How often you got each right, and the change from the 4 weeks before.' : 'How often you got each right.'));
  return p;
}

// Classifiers, a card of their own (2026-12-07, the user: "the classifiers section is important enough
// to warrant its own card"; it was a column of the stories' card). The everyday 16 as tiles tinted by
// how well each is known, as the Alphabet's letters are; the rest as a bar by strength; Quiz's rate.
function progressClassifiers() {
  const clfs = clfData?.classifiers || [];
  if (!clfs.length) return null;
  const items = loadStore().items || {};
  const tint = (c) => strengthOf(items[itemKeyOf(c.card, 'th-en')]);
  const solid = (cs) => cs.filter((c) => tint(c) === 3).length;
  if (!clfs.some(tint) && !progressDays(400).some(({ d }) => d.qc)) return null;
  const everyday = clfs.filter((c) => c.tier === 1);
  const rest = clfs.filter((c) => c.tier !== 1);
  const p = progressPanel(`Classifiers: ${fmtCount(solid(clfs))} solid of ${fmtCount(clfs.length)}`, 'pg-wide');
  pgLink(p.firstChild, () => goTo('classifiers'), 'Classifiers');
  const sub = (name, cs) => { // no Open of their own: both were the list, the panel's own
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', name), ` \u00b7 ${fmtCount(solid(cs))} of ${fmtCount(cs.length)} solid`);
    return h;
  };
  const g = pEl('div', 'pg-tiles pg-clfs');
  for (const c of everyday) {
    const t = pEl('button', `pg-s${tint(c)}`, c.thai);
    t.type = 'button';
    t.lang = 'th';
    t.title = `${c.thai} (${c.counts}): ${['not started', 'learning', 'young', 'solid'][tint(c)]}`;
    t.addEventListener('click', () => showClfPop(t, c));
    g.append(t);
  }
  const n = [0, 0, 0, 0];
  for (const c of rest) n[tint(c)] += 1;
  const bar = pEl('div', 'pg-stack');
  ['Not yet', 'Learning', 'Young', 'Solid'].forEach((label, i) => {
    if (!n[i]) return;
    const seg = pEl('div', `pg-s${i}`, n[i] / rest.length > 0.07 ? fmtCount(n[i]) : '');
    seg.style.width = `${(n[i] / rest.length) * 100}%`;
    seg.title = `${label}: ${fmtCount(n[i])}`;
    bar.append(seg);
  });
  const keys = pEl('div', 'pg-keys');
  ['Not yet', 'Learning', 'Young', 'Solid'].forEach((label, i) => { const k = pEl('span', '', label); k.prepend(pEl('i', `pg-s${i}`)); keys.append(k); });
  const month = progressDays(RATE_DAYS);
  const qc = month.reduce((a, { d }) => a + (d.qc || 0), 0);
  const qcok = month.reduce((a, { d }) => a + (d.qcok || 0), 0);
  const started = clfs.filter((c) => items[itemKeyOf(c.card, 'th-en')]).length;
  const facts = pEl('div', 'pg-week');
  facts.append(pgFact(fmtCount(started), 'started on Cards'),
    pgFact(qc ? `${pctOf(qcok, qc)}%` : '–', qc ? 'right on Quiz, last 4 weeks' : 'Quiz: not tried yet'));
  p.append(sub('Everyday', everyday), g, sub('The rest', rest), bar, keys, facts);
  return pgFold(p, 'classifiers', { name: 'Classifiers', what: 'classifiers', line: `${fmtCount(solid(everyday))} of the ${everyday.length} everyday ones solid, ${fmtCount(solid(clfs))} of all ${fmtCount(clfs.length)}`, n: strengthCounts(everyday, tint) });
}

function progressMore(known) {
  const p = pEl('section', 'pg-panel pg-wide pg-three');
  const col = (title, big, sub, rows, go) => {
    const c = pEl('div', 'pg-mini');
    const b = pEl('b', '', big);
    const h = pEl('h2', 'pg-title', title);
    c.append(go ? pgLink(h, go) : h, b, pEl('span', 'pg-note', sub));
    if (rows.length) {
      const ul = pEl('ul');
      for (const [a, z, onClick] of rows) {
        const li = pEl('li');
        const btn = pEl('button', '', a);
        btn.type = 'button';
        if (onClick) btn.addEventListener('click', () => onClick(btn));
        li.append(btn, pEl('span', '', z));
        ul.append(li);
      }
      c.append(ul);
    }
    return c;
  };
  const knownMapNow = Object.fromEntries([...known.keys()].map((t) => [t, 1]));
  // Not those read already, nor turned down in Vocabulary (2026-12-13), as Try next's.
  const { storiesRead = {}, storyChoices: choices = {} } = loadStore();
  const ready = vocabStorySets(knownMapNow).ready.filter((x) => !storiesRead[x.story.id] && choices[x.story.id] !== 0);
  const openStory = (d) => (btn) => showStoryPop(btn, d);
  const read = Object.entries(loadStore().storiesRead || {}).map(([id, ts]) => ({ d: storyById(id), ts })).filter((r) => r.d).sort((a, b) => b.ts - a.ts);
  if (!ready.length && !read.length) return null;
  const weekAgo = Date.now() - 7 * DAY;
  const when = (ts) => {
    const days = Math.round((endOfStudyDay() - endOfStudyDay(ts)) / DAY);
    return days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? new Date(ts).toLocaleDateString('en-GB', { weekday: 'short' }) : new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };
  p.append(
    col('Stories you can read next', fmtCount(ready.length), 'not read yet; every word known, or all but one',
      ready.slice(0, 3).map((s) => [s.story.name, s.story.group || '', openStory(s.story)]),
      () => { goTo('vocab'); openVocabStories('ready'); }), // Vocabulary's list of them
    col('Stories read', fmtCount(read.length), read.length ? `to the end, ${fmtCount(read.filter((r) => r.ts >= weekAgo).length)} this week` : 'read one to its end, aloud or by eye',
      read.slice(0, 3).map((r) => [r.d.name, when(r.ts), openStory(r.d)]), () => goStoryPage('read')),
  );
  return p;
}


function renderVocab() {
  const run = state.vocabRun;
  const page = run && !run.dialog; // Check new words' run is in its dialog, over the stories' list
  const phrases = !page && !!state.vocabPhrases;
  const stories = !page && !phrases && !!state.vocabStories;
  els.vocabHome.hidden = !!page || phrases || stories;
  els.vocabRun.hidden = !run;
  els.vocabPhrases.hidden = !phrases;
  els.vocabStories.hidden = !stories;
  if (run) renderVocabRun({ say: false }); // coming back to a run: the word, not its sound again
  if (page) return;
  if (phrases) {
    renderVocabPhrases();
    return;
  }
  if (stories) {
    renderVocabStories();
    return;
  }
  renderVocabHome();
  if (!vocabFreq) loadVocabFreq().then(() => { if (state.view === 'vocab' && !state.vocabRun) renderVocabHome(); });
}

// The page (tidied 2026-11-22, the user's call: "it is unwieldy"; each list was a card with its bars,
// Start or Continue and an Again row, the phrases' panel and a paragraph of help at the foot): the
// count; Phrases from your words, a row; then one panel of rows, Most used and the topics and lists
// gone through lately (vocabSourceRow), with ＋ Another topic or list at its foot. Slang & Swearing had
// a row of its own after Most used till 2026-11-26 (the user's call; vocabSlangOnly).
const vocabRecent = () => (getPreferences().vocabRecent || []).filter((id) => id !== VOCAB_MOST_USED);
function renderVocabHome() {
  const known = knownMap();
  const t = vocabTotals();
  // One line (the user's call, 2026-11-26: "this massive title is not needed… 'you know 18 words'").
  els.vocabTotal.textContent = `You know ${plural(t.words, 'word')}`; // words only, not phrases (the user's call, the same day)
  const at = knownAtMap();
  els.vocabSources.replaceChildren(...[vocabSourceRow(VOCAB_MOST_USED, known, at), ...vocabTree(known, at)].filter(Boolean));
  renderPhrasePanel(known);
  renderStoryPanel(known);
  if (vocabPopId && wordPop) showVocabPop(vocabPopId, els.vocabSources.querySelector(`.vocab-row[data-id="${CSS.escape(vocabPopId)}"] .vocab-row-main`), { refresh: true });
}

// The rest of the page in a tree (2026-11-30, the user's call: "the vocabulary page gets unwieldy when
// you have lots of topics added… keep the 'Top xxx words' row but make the rest some kind of expanding
// tree"): a header a category (▸ or ▾, its name, a bar of their words together), its
// topics' rows (vocabSourceRow) under it when open; your word lists under "Your lists", last. A whole
// category or group gone through is a row in its category, first. Categories and topics in the app's
// order, not by when, so each stays where it was; which are open is kept (vocabOpen), and going
// through a topic opens its category.
const VOCAB_LISTS_CAT = 'Your lists';
function vocabTreeCat(id) {
  if (id.startsWith('list:')) return VOCAB_LISTS_CAT;
  const m = /^p?(cat|group):(.*)$/.exec(id);
  if (m) return m[1] === 'cat' ? m[2] : m[2].split('::')[0];
  return state.decks.find((d) => d.id === id)?.category || 'Uncategorized';
}

function vocabTree(known, at) {
  const order = new Map(); // category -> its place; a topic -> its place
  state.decks.forEach((d, i) => {
    const cat = d.category || 'Uncategorized';
    if (!order.has(`c:${cat}`)) order.set(`c:${cat}`, order.size);
    order.set(d.id, i);
  });
  const place = (id) => (/^p?(cat|group):/.test(id) ? -1 : order.get(id) ?? Infinity); // a whole category or group first
  const cats = new Map();
  for (const id of vocabRecent()) {
    const cat = vocabTreeCat(id);
    if (!cats.has(cat)) cats.set(cat, []);
    cats.get(cat).push(id);
  }
  const catPlace = (cat) => (cat === VOCAB_LISTS_CAT ? Infinity : order.get(`c:${cat}`) ?? Infinity - 1);
  const open = new Set(getPreferences().vocabOpen || []);
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  return [...cats].sort((a, b) => catPlace(a[0]) - catPlace(b[0])).map(([cat, ids]) => {
    ids.sort((a, b) => place(a) - place(b) || a.localeCompare(b));
    const srcs = ids.map((id) => vocabSource(id)).filter((src) => src?.words.length);
    if (!srcs.length) return null; // a list since deleted or emptied
    const isOpen = open.has(cat);
    const box = el('div', 'vocab-cat' + (isOpen ? ' open' : ''));
    const head = el('button', 'vocab-cat-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(isOpen));
    const top = el('span', 'vocab-row-top');
    // No count of its topics (2026-11-30, the user's call: "not needed").
    top.append(el('span', 'vp-caret', isOpen ? '▾' : '▸'), el('span', 'vocab-row-name', cat));
    top.firstChild.setAttribute('aria-hidden', 'true');
    head.append(top, vocabBar(vocabProgress([...new Set(srcs.flatMap((src) => src.words))], known)));
    head.addEventListener('click', () => {
      const now = new Set(getPreferences().vocabOpen || []);
      if (now.has(cat)) now.delete(cat);
      else now.add(cat);
      setPreferences({ vocabOpen: [...now] });
      renderVocabHome();
    });
    box.append(head);
    if (isOpen) box.append(el('div', 'vocab-cat-rows'));
    if (isOpen) box.lastChild.append(...ids.map((id) => vocabSourceRow(id, known, at)).filter(Boolean));
    return box;
  }).filter(Boolean);
}

// ---------- Phrases from your words (2026-11-22) ----------
// The user's request: "a way to find phrases composed solely of words we know… see them in a list and
// add them to My Words". A phrase (a card in a topic of phrases) whose words (its `words`) are all ones
// you've said you know, in any run or with the word dialog's "I know this word" (knowButton); and,
// the user's pick, those one word short, the word to learn lit. A phrase with no word list (59: the
// Tone Chants, a template with a gap, an idiom not yet given one) can't be told, so isn't listed. A
// word you haven't answered counts as one you don't know. The lists open in place of the page, a
// table of List's rows (bookmark, spell, play), by topic or shortest first (Settings → Vocabulary).
const VOCAB_PHRASE_PAGE = 50;
let phraseCandidates = null; // [{ card, deck, words, thai: its words' Thai, each once }], built once
// Not suggested (2026-11-28, the user's call: "1 o'clock, 2 o'clock… not really useful in the same way
// as 'happy new year' or an idiom"): a drill's fill-ins, a pattern with one slot filled (6 am, the
// 21st, two hours, this book), marked in decks.json `suggest: false` on the card, or on the topic with
// `suggest: true` on its cards that are phrases in their own right (at what time?). Still in their
// topics everywhere else. A card in another topic too is suggested from there.
const phraseSuggested = (d, c) => (c.suggest ?? d.suggest) !== false;

function vocabPhraseSets(known = knownMap()) {
  if (!phraseCandidates) {
    phraseCandidates = [];
    const seen = new Set();
    for (const d of state.decks) {
      if (!d.phrases) continue;
      for (const c of d.cards) {
        if (!phraseSuggested(d, c)) continue;
        const key = cardKey(c);
        const words = !seen.has(key) && phraseWords(c);
        seen.add(key);
        if (words) phraseCandidates.push({ card: c, deck: d, words, thai: [...new Set(words.map((w) => w.thai))] });
      }
    }
  }
  // Two words short too (2026-11-29, the user's call, at about 250 words known: yesterday's 69 idioms
  // gave 1 ready and 1 one short, but 21 two short). `missing`: the words not known, lit in the row.
  const all = [];
  const short = [];
  const short2 = [];
  for (const p of phraseCandidates) {
    const missing = p.thai.filter((t) => known[t] !== 1);
    if (!missing.length) all.push(p);
    else if (missing.length === 1) short.push({ ...p, missing });
    else if (missing.length === 2) short2.push({ ...p, missing });
  }
  return { known: all, short, short2 };
}

// The page's row, under the count (2026-11-22; a panel at the foot, a See for each, till then): how
// many of each, opening the list with phrases in it. Not shown until there's a phrase in one.
function renderPhrasePanel(known) {
  const sets = vocabPhraseSets(known);
  els.vocabPhrasePanel.hidden = !sets.known.length && !sets.short.length; // gone through or not: the page can show them
  if (els.vocabPhrasePanel.hidden) return;
  const n = (k) => vocabPhraseList(k, sets).length; // not gone through one by one
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const text = el('span', 'vocab-phrase-text');
  // "Phrases from your words", "16 ready · 107 one word short" (the user's pick, 2026-11-28: two lines
  // on a phone, not four). "Phrases from your known vocabulary", "16 with all words known · 107 with
  // one word short" from 2026-11-26 (the user's wording; "Phrases from your words", "all known" before).
  text.append(el('span', 'vocab-phrase-title', 'Phrases from your words'),
    // "129 ready · 379 almost", almost being one or two words short, as Stories' row (2026-11-29, the user's
    // pick: with Two words short, "…220 one word short · 159 two words short" wrapped on a phone).
    el('span', 'vocab-phrase-sub', `${fmtCount(n('known'))} ready · ${fmtCount(n('short') + n('short2'))} almost`));
  // With none in either (all sorted), it says so but doesn't open: no ›, disabled (the user's call,
  // 2026-11-26: "if there are 0 then this should not even be clickable").
  const none = !n('known') && !n('short') && !n('short2');
  els.vocabPhrasePanel.disabled = none;
  els.vocabPhrasePanel.replaceChildren(text, ...(none ? [] : [el('span', 'vocab-phrase-chevron', '›')]));
  els.vocabPhrasePanel.onclick = () => openVocabPhrases('known'); // always All words known, even empty (the user's call, 2026-11-26)
}

const PHRASE_KIND_NAMES = { known: 'All words known', short: 'One word short', short2: 'Two words short' };

function openVocabPhrases(kind) {
  state.vocabPhrases = kind;
  state.vocabPhraseShown = VOCAB_PHRASE_PAGE;
  renderVocab();
  window.scrollTo(0, 0);
}

function leaveVocabPhrases() {
  state.vocabPhrases = null;
  renderVocab();
  window.scrollTo(0, 0);
}

// A list: Every word known | One word short (with their counts), what it is, Add all to your list, and
// the phrases as List's rows, in a tree of topics (vocabPhraseTree) or shortest first; a one-word-short phrase's Thai has
// its missing word lit, a tap on it opening that word (its "I know this word" then moves the phrase
// over). A page at a time.
// Gone through one by one (2026-11-26; openPhraseSort): store.phraseChoices, card key -> 1 added, 0 not.
const phraseChoices = () => loadStore().phraseChoices || {};

// A list as the page shows it: by default without the phrases gone through one by one (`done` keeps
// them); shortest first, or by topic in the tree's order (vocabPhraseTree: a category's topics
// together, as decks.json's order can come back to a category), which One by one goes in too.
// Dealt with: sorted (Added or Not added), or already in your phrase list, which there's nothing to
// add or sort (2026-11-30, the user's call: "it shouldn't be in the count if I can't add it or sort
// it"; a phrase already bookmarked was counted, with Add all shown but no Select into).
function phraseDone(choices = phraseChoices(), target = targetWords('phrases')) {
  return (p) => cardKey(p.card) in choices || target.has(cardKey(p.card));
}

function vocabPhraseList(kind, sets = vocabPhraseSets(), { done = false } = {}) {
  const isDone = phraseDone();
  const list = sets[kind].filter((p) => done || !isDone(p));
  if (getSettings().vocabPhraseOrder === 'shortest') return list.sort((a, b) => a.words.length - b.words.length || a.card.thai.length - b.card.thai.length);
  const catAt = new Map();
  for (const p of list) if (!catAt.has(p.deck.category)) catAt.set(p.deck.category, catAt.size);
  return list.sort((a, b) => catAt.get(a.deck.category) - catAt.get(b.deck.category)); // stable: topics keep their order
}

function renderVocabPhrases() {
  const kind = state.vocabPhrases;
  const sets = vocabPhraseSets();
  els.vocabPhraseKinds.forEach((b) => {
    const k = b.dataset.phraseKind;
    b.setAttribute('aria-checked', String(k === kind));
    // Three halves (2026-11-29): the full wording kept, wrapping on a phone (the user's call: "if the text
    // wraps on the buttons, fine").
    // The count on a line of its own (2026-12-04, the user: "make the 'All words known' text bigger"):
    // "All words known · 281" broke over three lines anywhere at Largest.
    b.replaceChildren(popEl('span', 'seg-kind-name', PHRASE_KIND_NAMES[k]), popEl('span', 'seg-kind-count', fmtCount(vocabPhraseList(k, sets).length)));
  });
  els.vocabPhraseHelp.textContent = kind === 'known'
    ? 'Phrases made only of words you know. Tap one for its words, tones and stories.'
    : kind === 'short' ? "Phrases you're one word from: the word you don't know yet is highlighted. Tap it, and if you know it, say so there."
    : "Phrases you're two words from: the words you don't know yet are highlighted. Tap one, and if you know it, say so there.";
  const list = vocabPhraseList(kind, sets, { done: state.vocabPhraseShowDone });
  const byTopic = getSettings().vocabPhraseOrder !== 'shortest';
  const choices = phraseChoices();
  // Add all (2026-11-26, the user's calls: "needs a confirmation dialog"; "after they have all been
  // added they should no longer appear… They should count as sorted… no need for a green button that
  // says 'All in My phrases'"): asks first (as List's Add all), then adds those not in
  // your phrase list and counts every one not sorted yet as sorted (Added), so they leave the list,
  // which then says "None left: you've sorted all 16." Those already in the list (a bookmark) are
  // counted too. Till then it added them and stayed, turning into a green "All in My phrases".
  const cards = mergeProgressIntoCards(list.map((p) => p.card));
  const isDone = phraseDone(choices);
  const unsorted = list.filter((p) => !isDone(p)); // not those shown as sorted or in your list
  els.vocabPhraseAdd.hidden = !unsorted.length;
  els.vocabPhraseAdd.replaceChildren(reviewIcon(), 'Add all to list'); // the list's name in the tooltip (2026-11-27, as the words')
  els.vocabPhraseAdd.title = `Add them all to ${targetName('phrases')}`;
  els.vocabPhraseAdd.onclick = () => addAllVocabPhrases(unsorted.map((p) => cardKey(p.card)));
  // One by one: those not in your list, nor gone through (openPhraseSort).
  const toSort = phraseSortQueue(list).length;
  els.vocabPhraseSort.hidden = !toSort;
  // "Sort into My phrases · 64", with the bookmark, as Add all's (the user's calls, 2026-11-26; it was "One by one").
  els.vocabPhraseSort.replaceChildren(reviewIcon(), 'Select into list'); // "Sort into My phrases" till 2026-11-27 (the user's call)
  els.vocabPhraseSort.title = `Go through the ${plural(toSort, 'phrase')} not in ${targetName('phrases')} one at a time, adding the ones you want`;
  // The ones gone through: hidden, unless shown (they're then marked Added or Not added).
  const done = sets[kind].filter(isDone).length; // sorted, or in your list already
  els.vocabPhraseDoneToggle.hidden = !done;
  els.vocabPhraseDoneToggle.textContent = `${state.vocabPhraseShowDone ? 'Hide' : 'Show'} ${fmtCount(done)} already sorted`; // the user's pick, 2026-11-26 (was "Show the 3 gone through")
  const cols = wordlistColumns();
  const words = targetWords('phrases');
  const rows = [];
  const phraseRow = (p, i) => {
    const tr = wordRow(cards[i], cols, words);
    const choice = choices[cardKey(p.card)];
    if (isDone(p)) { // shown with the ones gone through; one in your list without being sorted: In list
      tr.classList.add('vp-chosen');
      tr.cells[tr.cells.length - 2]?.append(Object.assign(document.createElement('span'), { className: 'vp-chosen-tag', textContent: choice === undefined ? 'In list' : choice ? 'Added' : 'Not added' }));
    }
    if (p.missing?.length) {
      // Its Thai word by word, the ones not known yet lit; each opens its own dialog.
      const td = tr.querySelector('td.col-thai');
      td.textContent = '';
      appendPhraseParts(td, p.card.thai, p.words, (w, text) => {
        if (!p.missing.includes(w.thai)) return text;
        const span = Object.assign(document.createElement('span'), { className: 'vp-missing', textContent: text, tabIndex: 0 });
        span.setAttribute('role', 'button');
        span.title = `${w.thai}: ${w.english}`;
        const open = (e) => {
          e.preventDefault();
          e.stopPropagation(); // not the phrase's
          showWordPop(span, w);
        };
        span.addEventListener('click', open);
        span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
        return span;
      });
    }
    return tr;
  };
  let left = 0; // phrases not shown yet: Show 50 more
  if (byTopic) {
    const tree = vocabPhraseTree(list, phraseRow, state.vocabPhraseShown);
    rows.push(...tree.rows);
    left = tree.left;
  } else list.slice(0, state.vocabPhraseShown).forEach((p, i) => rows.push(phraseRow(p, i)));
  // Expand all / Collapse all (2026-11-28, the user's call): every category and topic in the tree
  // open, or none; Collapse all once they all are. Only by topic, with something to open.
  const treeKeys = byTopic ? vocabPhraseTreeKeys(list) : [];
  const allOpen = treeKeys.length > 0 && treeKeys.every((k) => state.vocabPhraseOpen.has(k));
  els.vocabPhraseExpand.hidden = !treeKeys.length;
  els.vocabPhraseExpand.replaceChildren(lineIcon('review-icon vocab-icon', '0 0 24 24', allOpen ? 'M7 11l5-5 5 5M7 18l5-5 5 5' : 'M7 6l5 5 5-5M7 13l5 5 5-5'), allOpen ? 'Collapse all' : 'Expand all');
  els.vocabPhraseExpand.setAttribute('aria-label', `${allOpen ? 'Collapse' : 'Expand'} all topics`);
  els.vocabPhraseExpand.onclick = () => {
    for (const k of treeKeys) state.vocabPhraseOpen[allOpen ? 'delete' : 'add'](k);
    state.vocabPhraseShown = VOCAB_PHRASE_PAGE; // the first 50 again
    renderVocabPhrases();
  };
  // Empty: a line, unless what's left is sorted (the user's call, 2026-11-26: "None left: you've
  // sorted all 3" was a box not needed); Show 3 already sorted is then all there is.
  if (!list.length && !done) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="empty" colspan="4"></td>';
    tr.firstChild.textContent = kind === 'known' ? 'None yet: say which words you know, and the phrases made of them come here.' : `None ${kind === 'short' ? 'one word' : 'two words'} short.`;
    rows.push(tr);
  }
  els.vocabPhraseRows.replaceChildren(...rows);
  els.vocabPhraseRows.closest('table').hidden = !rows.length; // no empty box
  els.vocabPhraseRows.closest('table').classList.toggle('show-spaces', !!getSettings().topicWordGaps); // Word gaps, as on List
  if (!byTopic) left = list.length - state.vocabPhraseShown;
  els.vocabPhraseMore.hidden = left <= 0;
  els.vocabPhraseMore.textContent = `Show ${Math.min(left, VOCAB_PHRASE_PAGE)} more · ${fmtCount(left)} left`;
}

// By topic, a tree (2026-11-26, the user's call: the list "can get very long… probably needs to be
// tree menu by topics"; till then every phrase, under its topic's heading, 50 at a time): the
// categories, each opening to its topics, each opening to its phrases, as the topic picker's are
// (without its groups: a category here has five topics at most). All closed at first; what's open
// stays so while Vocabulary's open (state.vocabPhraseOpen), across All known | One word short, so a
// phrase moving over on I know this word doesn't close anything. `row(p, i)` is a phrase's row.
// At most `limit` phrases (2026-11-28, the user's call: "only load the first 50 then have a button that
// loads 50 more at the bottom", as Stories' has; an open topic showed whole till then): past it nothing
// more, heads included, so Show 50 more follows on where the tree stops. `left`: the open phrases not shown.
function vocabPhraseTree(list, row, limit = Infinity) {
  const cats = new Map(); // category -> Map(deck -> [[p, i]])
  list.forEach((p, i) => {
    const cat = p.deck.category || 'Uncategorized';
    if (!cats.has(cat)) cats.set(cat, new Map());
    const decks = cats.get(cat);
    if (!decks.has(p.deck)) decks.set(p.deck, []);
    decks.get(p.deck).push([p, i]);
  });
  const open = state.vocabPhraseOpen;
  const head = (key, name, n, level) => {
    const tr = document.createElement('tr');
    tr.className = `vp-head vp-${level}`;
    const td = document.createElement('td');
    td.colSpan = 4;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'vp-head-btn';
    b.setAttribute('aria-expanded', String(open.has(key)));
    b.append(Object.assign(document.createElement('span'), { className: 'vp-caret', textContent: open.has(key) ? '▾' : '▸', ariaHidden: 'true' }),
      Object.assign(document.createElement('span'), { className: 'vp-head-name', textContent: name }),
      Object.assign(document.createElement('span'), { className: 'vp-head-count', textContent: fmtCount(n) }));
    b.addEventListener('click', () => {
      if (open.has(key)) open.delete(key);
      else open.add(key);
      renderVocabPhrases();
    });
    td.append(b);
    tr.append(td);
    return tr;
  };
  const out = [];
  let shown = 0;
  let left = 0;
  let cut = -1; // where the first phrase not shown would have gone
  for (const [cat, decks] of cats) {
    const n = [...decks.values()].reduce((sum, ps) => sum + ps.length, 0);
    const catAt = out.length;
    out.push(head(`c:${cat}`, cat, n, 'cat'));
    if (!open.has(`c:${cat}`)) continue;
    let catShown = 0;
    for (const [deck, ps] of decks) {
      const topicAt = out.length;
      out.push(head(`t:${deck.id}`, deck.name, ps.length, 'topic'));
      if (!open.has(`t:${deck.id}`)) continue;
      let topicShown = 0;
      for (const [p, i] of ps) {
        if (shown < limit) {
          out.push(row(p, i));
          shown += 1;
          topicShown += 1;
          catShown += 1;
        } else {
          if (cut < 0) cut = catShown ? (topicShown ? out.length : topicAt) : catAt; // no head left with nothing under it
          left += 1;
        }
      }
    }
  }
  // With phrases past the limit, the tree stops there (the heads after it too); with none, every
  // closed head after the last phrase stays.
  return { rows: left ? out.slice(0, cut) : out, left };
}

// The tree's keys, as vocabPhraseTree makes them: each category's and each topic's.
function vocabPhraseTreeKeys(list) {
  const keys = new Set();
  for (const p of list) keys.add(`c:${p.deck.category || 'Uncategorized'}`).add(`t:${p.deck.id}`);
  return [...keys];
}

async function addAllVocabPhrases(keys) {
  const n = keys.length;
  const outOf = () => { const target = targetWords('phrases'); return keys.filter((k) => !target.has(k)); };
  const ok = await confirmDialog({
    change: { kind: 'phrases', text: () => { // again after Change: another list
      const name = targetName('phrases');
      const out = outOf();
      return {
        title: `Add all to '${name}'?`,
        message: !out.length ? `They're all in '${name}' already. Count the ${plural(n, 'phrase')} as sorted, so they leave this list?`
          : out.length === n ? `Add ${n === 1 ? 'this phrase' : `these ${fmtCount(n)} phrases`} to '${name}'? They then count as sorted, so they leave this list.`
          : `Add the ${plural(out.length, 'phrase')} not in '${name}' yet? All ${fmtCount(n)} then count as sorted, so they leave this list.`,
        confirmLabel: out.length ? `Add ${fmtCount(out.length)}` : 'Count as sorted',
      };
    } },
  });
  if (!ok) return;
  const out = outOf(); // into the list chosen
  const store = loadStore();
  const choices = (store.phraseChoices ||= {});
  for (const k of keys) choices[k] = 1;
  saveStore(store);
  if (out.length) {
    setInTarget(out, true, 'phrases');
    toastAdded(out, plural(out.length, 'phrase'));
  } else {
    toast(`✓ ${plural(n, 'phrase')} counted as sorted`, { tone: 'good' });
  }
  if (state.view === 'vocab') renderVocab(); // the list, its counts, Vocabulary's row
}

// ---------- Stories from your words (2026-11-29) ----------
// The user's request, after "stories ranked by what you know" was suggested: "'Stories from your words'
// in vocabulary - a bit like the 'Phrases from your words' feature". A story has a median of 29 words
// against a phrase's two to five, so all known or one short would find almost nothing (knowing the
// most-used 1,500: 5 with every word known). The lists are by how few new words instead (the user's
// calls, 2026-11-29): **Ready**, 0 or 1 new word, and **Almost**, 2 or 3. Known is a Yes in Vocabulary
// only (Recall's progress may count later); a word not answered is new. Each different word once,
// however often it comes (KISS, the user's call). A story's words are the ones its reader lets you tap:
// each token of its passage with a card of the story's own (a compound card such as ต่อมา, whose parts
// the passage splits, isn't one). Knowing the most-used 1,500: 41 ready and 111 almost.
// Sorted as the phrases are (store.storyChoices, story id -> 1 added, 0 not), into your story list.
const VOCAB_STORY_PAGE = 20;
const VOCAB_STORY_READY = 1;  // new words at most, for Ready
const VOCAB_STORY_ALMOST = 3; // and for Almost
let storyWordCache = null; // story id -> its words' Thai, each once, in the order they come
let storyWordCard = null;  // Thai -> a story's card for it, for a word with no topic card shown (vocabWordCard)

function storyWordsOf(d) {
  if (!storyWordCache) { // every story's at once, so storyWordCard has every word
    storyWordCache = new Map();
    storyWordCard = new Map();
    for (const x of state.decks) if (x.passage) storyWordsOf(x);
  }
  if (!storyWordCache.has(d.id)) {
    const own = new Map(d.cards.map((c) => [c.thai, c]));
    const out = new Set();
    for (const line of d.passage) {
      for (const chunk of line.th.split(' ')) {
        for (const tok of chunk.split('|')) { // as renderReader reads them: a label's colon off, _ a space
          const w = (tok.endsWith(':') ? tok.slice(0, -1) : tok).replace(/_/g, ' ');
          if (!own.has(w)) continue;
          out.add(w);
          if (!storyWordCard.has(w)) storyWordCard.set(w, own.get(w));
        }
      }
    }
    storyWordCache.set(d.id, [...out]);
  }
  return storyWordCache.get(d.id);
}

// Every story with its new words (those not answered Yes), Ready's and Almost's, fewest new first,
// then fewest words, then by title.
function vocabStorySets(known = knownMap()) {
  const ready = [];
  const almost = [];
  for (const d of state.decks) {
    if (!d.passage) continue;
    const words = storyWordsOf(d);
    const missing = words.filter((t) => known[t] !== 1);
    if (missing.length > VOCAB_STORY_ALMOST) continue;
    (missing.length <= VOCAB_STORY_READY ? ready : almost).push({ story: d, words, missing });
  }
  const order = (a, b) => a.missing.length - b.missing.length || a.words.length - b.words.length || a.story.name.localeCompare(b.story.name);
  return { ready: ready.sort(order), almost: almost.sort(order) };
}

const storyChoices = () => loadStore().storyChoices || {};
// Dealt with, as the phrases' (phraseDone): sorted, or in your story list already (2026-11-30).
function storyDone(choices = storyChoices(), have = new Set(storyTarget()?.stories || [])) {
  return (s) => s.story.id in choices || have.has(s.story.id);
}

function vocabStoryList(kind, sets = vocabStorySets(), { done = false } = {}) {
  const isDone = storyDone();
  return sets[kind].filter((s) => done || !isDone(s));
}

// The page's row, under the phrases': as theirs, hidden till a story is in either list.
function renderStoryPanel(known) {
  const sets = vocabStorySets(known);
  // Always shown (2026-11-29, the user couldn't find it: hidden till a story was within 3 new words,
  // which takes about 500 words known); with none yet, it says what fills it, and doesn't open.
  els.vocabStoryPanel.hidden = false;
  const n = (k) => vocabStoryList(k, sets).length; // not sorted yet
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const text = el('span', 'vocab-phrase-text');
  const empty = !sets.ready.length && !sets.almost.length;
  text.append(el('span', 'vocab-phrase-title', 'Stories from your words'),
    el('span', 'vocab-phrase-sub', empty ? 'None yet: mark more words you know' : `${fmtCount(n('ready'))} ready · ${fmtCount(n('almost'))} almost`));
  const none = !n('ready') && !n('almost');
  els.vocabStoryPanel.disabled = none;
  els.vocabStoryPanel.replaceChildren(text, ...(none ? [] : [el('span', 'vocab-phrase-chevron', '›')]));
  els.vocabStoryPanel.onclick = () => openVocabStories('ready');
}

function openVocabStories(kind) {
  state.vocabStories = kind;
  state.vocabStoryShown = VOCAB_STORY_PAGE;
  renderVocab();
  window.scrollTo(0, 0);
}

function leaveVocabStories() {
  state.vocabStories = null;
  renderVocab();
  window.scrollTo(0, 0);
}

// A list: Ready | Almost with their counts, what it is, Check new words, Select into list and Add all
// to list, then the stories as Read's rows, each with its new words under it (a tap opens the word,
// whose "I know this word" moves the story up), 20 at a time.
function renderVocabStories() {
  const kind = state.vocabStories;
  const sets = vocabStorySets();
  els.vocabStoryKinds.forEach((b) => {
    const k = b.dataset.storyKind;
    b.setAttribute('aria-checked', String(k === kind));
    b.replaceChildren(popEl('span', 'seg-kind-name', k === 'ready' ? 'Ready' : 'Almost'), popEl('span', 'seg-kind-count', fmtCount(vocabStoryList(k, sets).length))); // as Phrases' (2026-12-04)
  });
  els.vocabStoryHelp.textContent = kind === 'ready'
    ? 'Stories where you know every word, or all but one. Tap a new word to see it, and if you know it, say so there.'
    : 'Stories with two or three words you don\'t know yet. Learn those, and they\'re ready to read.';
  const list = vocabStoryList(kind, sets, { done: state.vocabStoryShowDone });
  const choices = storyChoices();
  const isDone = storyDone(choices);
  const unsorted = list.filter((s) => !isDone(s)); // not sorted, nor in your list
  // Check new words: a Vocabulary run over the new words here you haven't answered, which count as new
  // till you do. Most of a story's new words are these, so a minute of Yes and No moves stories up.
  const known = knownMap();
  const unanswered = storyUnanswered(list, known);
  els.vocabStoryCheck.hidden = !unanswered.length;
  els.vocabStoryCheck.textContent = `Check new words · ${fmtCount(unanswered.length)}`;
  els.vocabStoryCheck.title = `Say whether you know the ${plural(unanswered.length, 'word')} in these stories you haven't answered yet`;
  els.vocabStoryCheck.onclick = () => checkStoryWords(storyUnanswered(vocabStoryList(state.vocabStories), knownMap()));
  // Select into list and Add all to list, as the phrases' (a bookmark, the list's name in the title).
  const toSort = storySortQueue(list);
  els.vocabStorySort.hidden = !toSort.length;
  els.vocabStorySort.replaceChildren(reviewIcon(), 'Select into list');
  els.vocabStorySort.title = `Go through the ${ofCount('stories', toSort.length)} not in '${ofTargetName('stories')}' one at a time, adding the ones you want`;
  els.vocabStorySort.onclick = () => openSort('stories', storySortQueue(vocabStoryList(state.vocabStories)));
  els.vocabStoryAdd.hidden = !unsorted.length;
  els.vocabStoryAdd.replaceChildren(reviewIcon(), 'Add all to list');
  els.vocabStoryAdd.title = `Add them all to '${ofTargetName('stories')}'`;
  els.vocabStoryAdd.onclick = () => addAllVocabStories(unsorted.map((s) => s.story.id));
  const done = sets[kind].filter(isDone).length; // sorted, or in your list already
  els.vocabStoryDoneToggle.hidden = !done;
  els.vocabStoryDoneToggle.textContent = `${state.vocabStoryShowDone ? 'Hide' : 'Show'} ${fmtCount(done)} already sorted`;
  const rows = list.slice(0, state.vocabStoryShown).map((s) => vocabStoryEntry(s, choices, isDone));
  if (!list.length && !done) {
    rows.push(Object.assign(document.createElement('div'), { className: 'reading-empty',
      textContent: kind === 'ready' ? 'None yet: say which words you know, and the stories you can read come here.' : 'None two or three words short.' }));
  }
  els.vocabStoryRows.replaceChildren(...rows);
  const left = list.length - state.vocabStoryShown;
  els.vocabStoryMore.hidden = left <= 0;
  els.vocabStoryMore.textContent = `Show ${Math.min(left, VOCAB_STORY_PAGE)} more · ${fmtCount(left)} left`;
}

// A story's row: Read's (its title, what it's about, the bookmark, ›), its new words under it in the
// same card, each tappable. Opened, its new words are highlighted in it (showStoryPop's markNew).
function vocabStoryEntry(s, choices, isDone) {
  const d = s.story;
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const entry = el('div', 'reading-entry vs-entry');
  entry.dataset.id = d.id;
  const head = el('div', 'reading-head');
  const item = el('button', 'reading-item');
  item.type = 'button';
  item.setAttribute('aria-haspopup', 'dialog');
  const main = el('span', 'reading-item-main');
  const name = el('span', 'reading-item-name');
  name.append(el('span', 'reading-item-title', d.name));
  main.append(name, el('span', 'reading-item-desc', d.description || ''));
  item.append(main, el('span', 'reading-item-chevron', '›'));
  item.lastChild.setAttribute('aria-hidden', 'true');
  item.addEventListener('click', () => showStoryPop(item, d, { markNew: true }));
  head.append(item, storySaveButton(d));
  const line = el('p', 'vs-new');
  if (!s.missing.length) line.textContent = `No new words · ${plural(s.words.length, 'word')}`;
  else {
    line.append(s.missing.length === 1 ? 'New word: ' : 'New words: ');
    s.missing.forEach((t, i) => {
      if (i) line.append(' · ');
      const card = storyWordShown(t).card;
      const w = el('span', 'vp-missing', t);
      w.lang = 'th';
      w.tabIndex = 0;
      w.setAttribute('role', 'button');
      w.title = `${t}: ${card.english}`;
      const open = (e) => {
        e.preventDefault();
        showWordPop(w, card);
      };
      w.addEventListener('click', open);
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
      line.append(w, ` ${card.english}`);
    });
  }
  const choice = choices[d.id];
  if (isDone(s)) { // one in your list without being sorted: In list
    entry.classList.add('vp-chosen');
    line.append(el('span', 'vp-chosen-tag', choice === undefined ? 'In list' : choice ? 'Added' : 'Not added'));
  }
  entry.append(head, line);
  return entry;
}

// A word as Check new words shows it: Most used's way (vocabWordCard), else the story's own card.
function storyWordShown(thai) {
  const shown = vocabWordCard(thai);
  if (shown) return shown;
  if (!storyWordCard) { const d = state.decks.find((x) => x.passage); if (d) storyWordsOf(d); }
  const card = storyWordCard.get(thai);
  return { card, meanings: [card.english] };
}

// The new words of these stories not answered yet, each once, in the stories' order.
function storyUnanswered(list, known) {
  const seen = new Set();
  for (const s of list) for (const t of s.missing) if (known[t] === undefined) seen.add(t);
  return [...seen];
}

// Check new words: a run of its own, its words fixed as it begins (so the count holds as stories move
// between the lists), not added to the page's recent lists. Done goes back to the stories.
const VOCAB_STORY_WORDS = 'story-words';
let storyCheckSrc = null;
function checkStoryWords(words) {
  if (!words.length) return;
  storyCheckSrc = { id: VOCAB_STORY_WORDS, name: 'New words in these stories', words, shown: storyWordShown };
  setVocabPass(VOCAB_STORY_WORDS, null); // a pass left from an earlier one is for other words
  startVocabRun(VOCAB_STORY_WORDS);
}

// Check new words in a dialog (2026-11-30, the user's call: it opened as a page under the stories'
// list, at its foot, scrolled to and hard to scroll): the run's own parts moved into the dialog's
// body, from under the pinned row to the tab bar on a phone, as One by one's. ✕, the backdrop and
// Escape close it back to the list (closeVocabCheck), its counts and new words brought up to date;
// a word opened from its card closes back to it; Select into from its end opens over it.
function openVocabCheck() {
  const rows = PHONE_LAYOUT.matches ? [...document.querySelectorAll('.vocab-top')].map((e) => e.getBoundingClientRect()).filter((r) => r.height) : [];
  els.vocabCheck.style.setProperty('--modal-top', `${Math.round(Math.max(0, ...rows.map((r) => r.bottom)))}px`);
  els.vocabCheckBody.append(els.vocabRun);
  els.vocabCheck.hidden = false;
  setModalOpen(true);
}

function closeVocabCheck() {
  if (els.vocabCheck.hidden) return;
  els.vocabCheck.hidden = true;
  els.vocabRun.hidden = true;
  els.vocabStories.after(els.vocabRun); // back where it was, for a run of its own
  setModalOpen(!!document.querySelector('.modal:not([hidden])'));
}

function storySortQueue(list) {
  const isDone = storyDone();
  return list.filter((s) => !isDone(s)).map((s) => ({ story: s.story, newWords: s.missing }));
}

// Add all, as the phrases' (addAllVocabPhrases): asks first, then puts in your story list those not in
// it, and counts every one as sorted, so they leave the list.
async function addAllVocabStories(ids) {
  const n = ids.length;
  const outOf = () => { const have = new Set(storyTarget()?.stories || []); return ids.filter((id) => !have.has(id)); };
  const ok = await confirmDialog({
    change: { kind: 'stories', text: () => {
      const name = ofTargetName('stories');
      const out = outOf();
      return {
        title: `Add all to '${name}'?`,
        message: !out.length ? `They're all in '${name}' already. Count the ${ofCount('stories', n)} as sorted, so they leave this list?`
          : out.length === n ? `Add ${n === 1 ? 'this story' : `these ${fmtCount(n)} stories`} to '${name}'? They then count as sorted, so they leave this list.`
          : `Add the ${ofCount('stories', out.length)} not in '${name}' yet? All ${fmtCount(n)} then count as sorted, so they leave this list.`,
        confirmLabel: out.length ? `Add ${fmtCount(out.length)}` : 'Count as sorted',
      };
    } },
  });
  if (!ok) return;
  const out = outOf();
  const store = loadStore();
  const choices = (store.storyChoices ||= {});
  for (const id of ids) choices[id] = 1;
  saveStore(store);
  if (out.length) {
    const list = storyTarget() || createStoryList('My stories');
    changeStoryList(list.id, (l) => { l.stories.push(...out.filter((id) => !l.stories.includes(id))); });
    toast(`✓ ${ofCount('stories', out.length)} added to '${list.name}'`, { tone: 'good' });
  } else {
    toast(`✓ ${ofCount('stories', n)} counted as sorted`, { tone: 'good' });
  }
  if (state.view === 'vocab') renderVocab();
}

// One by one (2026-11-26, the user's request: "the option to go through a wizard to add phrases to a
// phrase list. It should pop up like the phrase dialog, but simplified and with a yes / no button +
// swipe left/right… The app should remember the user has chosen and not show them again on the
// phrases 'all known' and one word short lists… by default they are hidden"). A dialog laid out as
// the phrase dialog: a phrase at a time (its topic, Thai, transliteration, meaning, and in One word
// short the word to learn lit), said as it shows; No or Add, or a swipe left or right on it (a
// shortcut: the buttons are the way, style guide §2); Undo. Each answer is kept (phraseChoices), and
// Add puts it in your phrase list (the target, as Add all). It goes through the list the page shows,
// in its order, leaving out what's in your list already. Keys: ← N No, → Y Add, Backspace U Undo,
// P play, Esc close.
const PS_SWIPE = 80; // px across that decides a swipe
let phraseSort = null; // { of, queue, i, added, history: [{ p, prev, wasIn, listId }] }
// Sort into for words too (2026-11-26, the user's request: a "'sort into xxxx' option as well" beside
// Add the 4 you didn't know to My words): `of` 'words' goes into your word list, remembered in
// store.wordChoices (only so Sort into doesn't ask again: it hides nothing else); 'phrases' as above.
const SORT_CHOICES = { phrases: 'phraseChoices', words: 'wordChoices', stories: 'storyChoices' }; // stories: Stories from your words (2026-11-29)
const sortChoices = (of) => loadStore()[SORT_CHOICES[of]] || {};

function phraseSortQueue(list) {
  const isDone = phraseDone();
  return list.filter((p) => !isDone(p));
}

function openPhraseSort() {
  openSort('phrases', phraseSortQueue(vocabPhraseList(state.vocabPhrases)));
}

// The words of a Vocabulary list you said No to, not in your word list nor sorted yet: { card, deck }
// (the card the list shows, its first topic).
function wordSortQueue(src, known = knownMap()) {
  const choices = sortChoices('words');
  const target = targetWords('words');
  const seen = new Set();
  const queue = [];
  for (const w of src.words) {
    if (known[w] !== 0) continue;
    const card = src.shown(w)?.card;
    const key = card && cardKey(card);
    if (!key || seen.has(key) || keyKind(key) !== 'words' || key in choices || target.has(key)) continue;
    seen.add(key);
    const decks = vocabIndex().get(w)?.cards.find((e) => e.card === card)?.decks || [];
    const deck = decks.find((d) => !VOCAB_ASIDE.has(d.category)) || decks[0]; // not a Thai Script topic's name (ให้: The 20 ใ Words)
    queue.push({ card, deck });
  }
  return queue;
}

// A list's Add words (2026-11-27, the user's request: "after you select a topic or my phrases/words
// list you should have the same 'select' wizard used by the vocabulary section… you can't change the
// list the words are being selected into. Once the wizard is closed, the user is dropped back at
// their list"): One by one over the topic's or list's cards not in the list yet, in its order, each
// Add putting it in this list (`listId`: no Change). The list stays on the page under it. Its answers
// aren't Vocabulary's sorted choices (wordChoices, phraseChoices), so they hide nothing there.
function sortIntoList(listId, scopeId) {
  const list = listById(listId);
  const scope = resolveScope(scopeId);
  if (!list || !scope) return;
  const kind = listKind(list);
  const have = new Set(list.words);
  const queue = scope.cards.filter((c) => keyKind(cardKey(c)) === kind && !have.has(cardKey(c)))
    .map((card) => ({ card, deck: scope.deckOf.get(cardKey(card)) }));
  if (!queue.length) {
    toast(`All of '${scope.name}' is in '${list.name}' already`);
    return;
  }
  openSort(kind, queue, { listId });
}

// A story list's Add stories (2026-11-27, the user's request: an empty story list was "a lot more bare
// then Phrases or Words. There is no 'Add stories' button… for consistency we should have an add
// stories wizard"): as a word list's (sortIntoList), over the topic's stories (best matches first, as
// Read lists them) or another list's, not in this one yet.
function sortStoriesIntoList(listId, scopeId) {
  const list = storyListById(listId);
  const scope = resolveScope(scopeId);
  if (!list || !scope) return;
  const queue = listedStories(scope).filter((d) => !list.stories.includes(d.id)).map((story) => ({ story }));
  if (!queue.length) {
    toast(listedStories(scope).length ? `All of '${scope.name}' is in '${list.name}' already` : `No stories for ${scope.name} yet`);
    return;
  }
  openSort('stories', queue, { listId });
}

// Move items (2026-11-27, the user's request: "a [Move items] button next to [Delete list] - it opens a
// wizard very similar to the selector wizard… for moving items in the list to another list… instead
// of 'add to...' at the top of the wizard it says 'Move to ...'. as well as adding to the other list,
// it removes from the current one. Done as you go"): One by one over a word, phrase or story list's
// items, in the order its page shows them. Move takes one out of this list and puts it in the other
// at once; Undo puts it back where it was. The other list: your list of the kind (the target) if it
// isn't this one, else your first other; Change picks another (not this one: `exclude`), for this
// dialog only; with no other list, a new one is named first. The last answer goes back to the list.
const listKindsOf = (of) => (of === 'stories' ? STORY_LISTS : of === 'clf' ? CLF_LISTS : LIST_KINDS[of]);
// Your list of a kind, words, phrases or stories (2026-11-27, for Stories' Add all and Select into):
// where its Add all, Select into and bookmarks go; its name ("My stories" before there's one); setting
// it; and "3 stories".
// 'clf': your classifier lists' (2026-11-29), of nouns.
const ofTarget = (of) => (of === 'stories' ? storyTarget() : of === 'clf' ? clfTarget() : targetList(of));
const ofTargetName = (of) => ofTarget(of)?.name || (of === 'stories' ? 'My stories' : of === 'clf' ? CLF_DEFAULT_LIST : DEFAULT_LIST[of]);
const ofSetTarget = (of, id) => (of === 'stories' ? setStoryTarget(id) : of === 'clf' ? setClfTarget(id) : setTarget(id));
const ofCount = (of, n) => `${fmtCount(n)} ${n === 1 ? listKindsOf(of).one : listKindsOf(of).many}`;
async function openMoveItems(of, fromId) {
  const kind = listKindsOf(of);
  const from = kind.lists().find((l) => l.id === fromId);
  if (!from) return;
  const queue = of === 'stories' ? savedStories(from).map((story) => ({ story }))
    : of === 'clf' ? clfListClfs(from).map((c) => ({ clf: c }))
    : (resolveScope(listScopeId(fromId))?.cards || []).map((card) => ({ card, deck: resolveScope(listScopeId(fromId)).deckOf.get(cardKey(card)) }));
  if (!queue.length) return;
  const others = kind.lists().filter((l) => l.id !== fromId);
  const target = ofTarget(of);
  let to = target && target.id !== fromId ? target.id : others[0]?.id;
  if (!to) { // nowhere to move to yet: a new list, named first
    const name = await askListName(`Move ${of} to a new list`, '', 'Make list');
    if (!name) return;
    to = kind.create(name, { target: false }).id;
  }
  openSort(of, queue, { move: { kind, from: fromId, to } });
}

// Remove items (2026-11-27, the user's request: "a [Remove items] button and wizard? buttons should say
// [Remove] [Keep]"): One by one over the list's items as Move items, each Remove taking it out at once
// (Undo puts it back where it was). Remove is the left, red button (←, a swipe left), Keep the right.
function openRemoveItems(of, fromId) {
  const kind = listKindsOf(of);
  const from = kind.lists().find((l) => l.id === fromId);
  if (!from) return;
  const scope = of === 'stories' || of === 'clf' ? null : resolveScope(listScopeId(fromId));
  const queue = of === 'stories' ? savedStories(from).map((story) => ({ story }))
    : of === 'clf' ? clfListClfs(from).map((c) => ({ clf: c }))
    : (scope?.cards || []).map((card) => ({ card, deck: scope.deckOf.get(cardKey(card)) }));
  openSort(of, queue, { remove: { kind, from: fromId } });
}

// A topic's Select into (2026-11-27, the user's request: "we have 'Add all to xxx' button. We should
// also have the 'Select into xxx' button which opens a dialog like in vocabulary section"): One by one
// over the topic's words (or phrases) not in your list of the kind, in the page's order, Add putting
// each in that list at once. As Vocabulary's, Change picks another list (making it your list of the
// kind, so Add all and the bookmarks follow); unlike it, no choices are kept, so nothing's hidden.
function openSelectInto() {
  const scope = currentScope();
  if (!scope) return;
  const of = scopeKind(scope);
  const have = targetWords(of);
  const queue = state.listCards.filter((c) => keyKind(c.key) === of && !have.has(c.key))
    .map((c) => ({ card: c, deck: scope.deckOf.get(c.key) }));
  openSort(of, queue, { intoTarget: true });
}

// What One by one says for an item: a card's Thai, or a story's first line.
const sortSay = (p) => (p.story ? sentenceText(p.story.passage[0].th) : p.clf ? p.clf.thai : cardSay(p.card));
// What an item's key is in its list: a story's id, a classifier's Thai, a card's key.
const sortKey = (p) => (p.story ? p.story.id : p.clf ? p.clf.thai : cardKey(p.card));

function openSort(of, queue, { listId = null, move = null, remove = null, intoTarget = false } = {}) {
  if (!queue.length) return;
  // A toast from just before (a bookmark's "✓ Added… Change") sat over No and Add on a phone, taking
  // the first taps (2026-11-29, the classifier lists' probe): it goes as the dialog opens.
  if (!els.toast.hidden) {
    hideToast();
    els.toast.hidden = true;
  }
  phraseSort = { of, queue, listId, move, remove, intoTarget, i: 0, added: 0, history: [], lastFocus: document.activeElement };
  els.psChange.hidden = !!listId || !!remove; // into that list, and no other; Remove items has none
  // The two buttons: [No] [Add]; Move items' [Keep] [Move] (2026-11-27, the user's call; it said No);
  // Remove items' [Remove] [Keep], Remove the red one on the left.
  const [no, yes] = remove ? ['Remove', 'Keep'] : move ? ['Keep', 'Move'] : ['No', 'Add'];
  els.psNo.textContent = no;
  els.psNo.title = `${no} (←)`;
  els.psYes.textContent = yes;
  els.psYes.title = `${yes} (→)`;
  renderPhraseSortTitle();
  const rows = PHONE_LAYOUT.matches ? [...document.querySelectorAll('.section-bar, .vocab-top')].map((e) => e.getBoundingClientRect()).filter((r) => r.height) : [];
  els.phraseSort.style.setProperty('--modal-top', `${Math.round(Math.max(0, ...rows.map((r) => r.bottom)))}px`);
  els.phraseSort.hidden = false;
  setModalOpen(true);
  renderPhraseSort();
  els.psYes.focus({ preventScroll: true });
}

function closePhraseSort() {
  if (!phraseSort) return;
  const { lastFocus } = phraseSort;
  const intoList = phraseSort.listId || phraseSort.move?.from || phraseSort.remove?.from || phraseSort.intoTarget;
  phraseSort = null;
  els.phraseSort.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])'));
  if (state.view === 'vocab') renderVocab(); // what was gone through leaves the list
  if (intoList && state.view === 'wordlist') { // back at the list, with what was added
    freshListCards();
    renderWordlist();
  }
  if (intoList && state.view === 'reading') renderReadingList();
  if (state.view === 'classifiers') renderClf(); // a classifier list's nouns, the bookmarks
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}

function renderPhraseSort(opts) {
  renderPhraseSortCard(opts);
  fitSortCard();
}

// Select into's card fits its words, as Flashcards' does (fitText, fitBack): a long phrase at 40 px
// wrapped over three lines, ran off the card's foot and took its swipe with it (2026-11-30, the user's
// screenshot: "the text is too large and it spills off the card… other cards shrink text"). The big
// Thai shrinks first, to 60%; then every line together, to 70%; past that the card scrolls, as before.
function fitSortCard() {
  const card = els.psCard;
  const lines = [...card.children].filter((e) => e.tagName === 'P'); // not ▶'s button
  lines.forEach((line) => { line.style.fontSize = ''; });
  if (!card.offsetParent || card.classList.contains('ps-end')) return;
  const over = () => card.scrollHeight > card.clientHeight + 1;
  const thai = card.querySelector(':scope > .ps-thai');
  if (thai) {
    const base = parseFloat(getComputedStyle(thai).fontSize);
    for (let k = 0.96; k > 0.59 && over(); k -= 0.04) thai.style.fontSize = `${base * k}px`;
  }
  const bases = lines.map((line) => parseFloat(getComputedStyle(line).fontSize));
  for (let k = 0.94; k > 0.69 && over(); k -= 0.06) lines.forEach((line, i) => { line.style.fontSize = `${bases[i] * k}px`; });
}

function renderPhraseSortCard({ say = true } = {}) {
  const ps = phraseSort;
  const p = ps.queue[ps.i];
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  els.phraseSortCount.textContent = p ? `${fmtCount(ps.i + 1)} of ${fmtCount(ps.queue.length)}` : '';
  const last = ps.history[ps.history.length - 1];
  const [yesText, noText] = ps.remove ? ['✓ Kept', '✗ Removed'] : ps.move ? ['✓ Moved', '✗ Kept'] : ['✓ Added', '✗ Not added'];
  els.psLastText.textContent = last ? `${last.p.story ? `“${last.p.story.name}”` : last.p.clf ? last.p.clf.thai : last.p.card.thai} ${last.yes ? yesText : noText}` : '';
  els.psUndo.classList.toggle('off', !last);
  els.psAnswers.classList.toggle('off', !p);
  els.psCard.style.transform = '';
  els.psCard.classList.remove('ps-going', 'ps-yes', 'ps-no');
  if (!p) { // the end
    const n = ps.history.length;
    els.psCard.classList.add('ps-end');
    const close = el('button', 'ghost vocab-go', 'Done');
    close.type = 'button';
    close.addEventListener('click', closePhraseSort);
    els.psCard.replaceChildren(el('p', 'ps-thai ps-done', `All ${fmtCount(n)} gone through`),
      el('p', 'ps-en', `${fmtCount(ps.added)} added`), close); // perhaps to more than one list
    close.focus({ preventScroll: true });
    return;
  }
  els.psCard.classList.remove('ps-end');
  // Its words open the word dialog over this one, closing back to it (2026-11-28, the user's call: "it
  // should be possible to click/tap words and have the word dialog open"): a phrase's each word, a
  // word's the whole of it, and One word short's new word in its line too.
  const tapWord = (w, text, cls = 'ps-word') => {
    const span = el('span', cls, text);
    span.lang = 'th';
    span.tabIndex = 0;
    span.setAttribute('role', 'button');
    span.title = `Open ${w.thai}`;
    const open = (e) => {
      e.preventDefault();
      e.stopPropagation(); // not the card's play
      showWordPop(span, w);
    };
    span.addEventListener('click', open);
    span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
    return span;
  };
  if (p.clf) { // a classifier (2026-11-29): its set, the classifier, its translit, what it counts, a few examples, said
    const c = p.clf;
    const th = el('p', 'ps-thai', c.thai);
    th.lang = 'th';
    const ex = el('p', 'ps-story-th', c.nouns.slice(0, 3).map((n) => n.phrase).join(' · '));
    ex.lang = 'th';
    els.psCard.replaceChildren(el('p', 'ps-topic', clfSetLabel(`cat:${c.category}`)), th, el('p', 'ps-tr', c.translit),
      el('p', 'ps-en', c.counts), ex, playButton(c.thai, `Play ${c.thai} (P)`));
    if (say) speak(c.thai);
    return;
  }
  if (p.story) { // its group, title, what it's about, and its first line, said
    const d = p.story;
    const line = d.passage[0];
    const first = sentenceText(line.th);
    const th = el('p', 'ps-story-th', first);
    th.lang = 'th';
    // From Stories from your words, its new words too (2026-11-29), each opening its word.
    const fresh = [];
    if (p.newWords) {
      const line2 = el('p', 'ps-missing', p.newWords.length ? (p.newWords.length === 1 ? 'New word: ' : 'New words: ') : 'No new words');
      p.newWords.forEach((t, i) => {
        const card = storyWordShown(t).card;
        line2.append(...(i ? [' · '] : []), tapWord(card, t, 'ps-word vp-missing'), ` ${card.english}`);
      });
      fresh.push(line2);
    }
    els.psCard.replaceChildren(el('p', 'ps-topic', d.group || ''), el('p', 'ps-story-title', d.name),
      ...(d.description ? [el('p', 'ps-story-desc', d.description)] : []), th, el('p', 'ps-en', line.en), ...fresh,
      playButton(first, 'Play the first line (P)'));
    if (say) speak(first);
    return;
  }
  const thai = el('p', 'ps-thai');
  thai.lang = 'th';
  const words = p.words || (isPhraseCard(p.card) ? phraseWords(p.card) : null);
  if (words?.length && phraseSpans(p.card.thai, words)) {
    appendPhraseParts(thai, p.card.thai, words, (w, text) => tapWord(w, text, p.missing?.includes(w.thai) ? 'ps-word vp-missing' : 'ps-word'));
  } else thai.append(tapWord(p.card, p.card.thai));
  const play = playButton(cardSay(p.card), `Play ${p.card.thai} (P)`);
  const parts = [el('p', 'ps-topic', p.deck?.name || ''), thai, el('p', 'ps-tr', p.card.translit), el('p', 'ps-en', p.card.english)];
  if (p.missing?.length) { // "New word: …", or two (Two words short)
    const line = el('p', 'ps-missing', p.missing.length === 1 ? 'New word: ' : 'New words: ');
    p.missing.forEach((t, i) => {
      const w = p.words.find((x) => x.thai === t);
      line.append(...(i ? [' · '] : []), tapWord(w, w.thai), ` ${w.english}`);
    });
    parts.push(line);
  }
  parts.push(play);
  els.psCard.replaceChildren(...parts);
  if (say) speak(cardSay(p.card));
  if (ps.i + 1 < ps.queue.length) preloadDeckAudio({ cards: ps.queue.slice(ps.i + 1, ps.i + 1 + VOCAB_PRELOAD).map((x) => x.card) });
}

function answerPhraseSort(yes) {
  const ps = phraseSort;
  const p = ps?.queue[ps.i];
  if (!p) return;
  const key = sortKey(p);
  if (ps.remove) { // Remove items: `yes` is Keep; a No takes it out now
    const { kind, from } = ps.remove;
    const fromList = kind.lists().find((l) => l.id === from);
    ps.history.push({ p, yes, at: fromList?.[kind.key].indexOf(key) ?? -1 });
    if (!yes) {
      kind.change(from, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
      ps.added += 1; // how many removed
    }
    ps.i += 1;
    if (ps.i >= ps.queue.length) { // the last one: back to the list
      const n = ps.added;
      const name = fromList?.name || '';
      closePhraseSort();
      toast(n ? `Removed ${fmtCount(n)} ${n === 1 ? kind.one : kind.many} from '${name}'` : 'Nothing removed');
      return;
    }
    renderPhraseSort();
    return;
  }
  if (ps.move) { // Move items: out of this list, into the other, now
    const { kind, from, to } = ps.move;
    const fromList = kind.lists().find((l) => l.id === from);
    const toList = kind.lists().find((l) => l.id === to);
    ps.history.push({ p, yes, to, at: fromList?.[kind.key].indexOf(key) ?? -1, wasInTo: !!toList?.[kind.key].includes(key) });
    if (yes) {
      kind.change(from, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
      kind.change(to, (l) => { if (!l[kind.key].includes(key)) l[kind.key].push(key); });
      ps.added += 1;
    }
    ps.i += 1;
    if (ps.i >= ps.queue.length) { // the last one: back to the list (as Add words)
      const { added } = ps;
      const into = kind.lists().find((l) => l.id === to)?.name || '';
      closePhraseSort();
      const what = `${fmtCount(added)} ${added === 1 ? kind.one : kind.many}`;
      toast(added ? `✓ ${what} moved to '${into}'` : `Nothing moved`, added ? { tone: 'good' } : {});
      return;
    }
    renderPhraseSort();
    return;
  }
  if (ps.intoTarget) { // a topic's Select into: your list of the kind, now; no choices kept
    ps.history.push({ p, yes, wasIn: false });
    if (yes) {
      if (p.clf) { // a classifier list: yours, or My classifiers made (2026-11-29)
        const list = clfTarget() || createClfList(CLF_DEFAULT_LIST);
        changeClfList(list.id, (l) => { if (!l.clfs.includes(key)) l.clfs.push(key); });
        ps.history[ps.history.length - 1].listId = list.id;
      } else if (p.story) { // a story list: yours, or My stories made (2026-11-27)
        const list = storyTarget() || createStoryList('My stories');
        changeStoryList(list.id, (l) => { if (!l.stories.includes(key)) l.stories.push(key); });
        ps.history[ps.history.length - 1].listId = list.id;
      } else {
        setInTarget([key], true, ps.of); // makes My words (or My phrases) if there's none
        ps.history[ps.history.length - 1].listId = targetList(ps.of).id;
      }
      ps.added += 1;
      renderPhraseSortTitle();
    }
    ps.i += 1;
    if (ps.i >= ps.queue.length) { // the last one: back to the topic (as Add words)
      const { added } = ps;
      closePhraseSort();
      toast(`${added ? '✓ ' : ''}${ofCount(ps.of, added)} added to '${ofTargetName(ps.of)}'`, added ? { tone: 'good' } : {});
      return;
    }
    renderPhraseSort();
    return;
  }
  if (ps.listId) { // a list's Add words: into it, no choices kept
    ps.history.push({ p, yes, wasIn: false, listId: ps.listId });
    if (yes) {
      if (p.clf) changeClfList(ps.listId, (l) => { if (!l.clfs.includes(key)) l.clfs.push(key); });
      else if (p.story) changeStoryList(ps.listId, (l) => { if (!l.stories.includes(key)) l.stories.push(key); });
      else changeList(ps.listId, (l) => { if (!l.words.includes(key)) l.words.push(key); });
      ps.added += 1;
    }
    ps.i += 1;
    // The last one answered: straight back to the list, without the end's "All 20 gone through" and
    // Done (2026-11-27, the user's call); a toast says how many went in.
    if (ps.i >= ps.queue.length) {
      const { added, listId } = ps;
      closePhraseSort();
      const what = ofCount(ps.of, added);
      const into = listKindsOf(ps.of).lists().find((l) => l.id === listId)?.name || '';
      toast(`${added ? '✓ ' : ''}${what} added to '${into}'`, added ? { tone: 'good' } : {});
      return;
    }
    renderPhraseSort();
    return;
  }
  const store = loadStore();
  const choices = (store[SORT_CHOICES[ps.of]] ||= {});
  const was = ofTarget(ps.of);
  ps.history.push({ p, yes, prev: choices[key], wasIn: !!(p.story ? was?.stories : was?.words)?.includes(key) });
  choices[key] = yes ? 1 : 0;
  saveStore(store);
  if (yes && p.story) { // Stories from your words: into your story list (My stories made if there's none)
    const list = storyTarget() || createStoryList('My stories');
    changeStoryList(list.id, (l) => { if (!l.stories.includes(key)) l.stories.push(key); });
    ps.history[ps.history.length - 1].listId = list.id;
    ps.added += 1;
    renderPhraseSortTitle();
  } else if (yes) { // in the list now, not at the end
    setInTarget([key], true, ps.of); // makes My phrases (or My words) if there's none
    ps.history[ps.history.length - 1].listId = targetList(ps.of).id;
    ps.added += 1;
    renderPhraseSortTitle(); // a first list made: its name
  }
  ps.i += 1;
  renderPhraseSort();
}

function undoPhraseSort() {
  const ps = phraseSort;
  const last = ps?.history.pop();
  if (!last) return;
  const key = sortKey(last.p);
  if (ps.remove) { // back where it was
    if (!last.yes) {
      const { kind, from } = ps.remove;
      kind.change(from, (l) => {
        if (l[kind.key].includes(key)) return;
        l[kind.key].splice(last.at < 0 ? l[kind.key].length : Math.min(last.at, l[kind.key].length), 0, key);
      });
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  if (ps.move) { // back where it was in this list; out of the other unless it was there before
    if (last.yes) {
      const { kind, from } = ps.move;
      if (!last.wasInTo) kind.change(last.to, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
      kind.change(from, (l) => {
        if (l[kind.key].includes(key)) return;
        l[kind.key].splice(last.at < 0 ? l[kind.key].length : Math.min(last.at, l[kind.key].length), 0, key);
      });
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  if (ps.intoTarget) {
    if (last.yes && last.p.clf) changeClfList(last.listId, (l) => { l.clfs = l.clfs.filter((k) => k !== key); });
    else if (last.yes && last.p.story) changeStoryList(last.listId, (l) => { l.stories = l.stories.filter((k) => k !== key); });
    else if (last.yes) changeList(last.listId, (l) => { l.words = l.words.filter((k) => k !== key); });
    if (last.yes) {
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  if (ps.listId) {
    if (last.yes && last.p.clf) changeClfList(last.listId, (l) => { l.clfs = l.clfs.filter((k) => k !== key); });
    else if (last.yes && last.p.story) changeStoryList(last.listId, (l) => { l.stories = l.stories.filter((k) => k !== key); });
    else if (last.yes) changeList(last.listId, (l) => { l.words = l.words.filter((k) => k !== key); });
    if (last.yes) {
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  const store = loadStore();
  const choices = (store[SORT_CHOICES[ps.of]] ||= {});
  if (choices[key] && !last.wasIn) { // out of the list it went into, though another's chosen since
    if (last.p.story) changeStoryList(last.listId, (l) => { l.stories = l.stories.filter((k) => k !== key); });
    else changeList(last.listId, (l) => { l.words = l.words.filter((k) => k !== key); });
    ps.added -= 1;
  }
  if (last.prev === undefined) delete choices[key];
  else choices[key] = last.prev;
  saveStore(store);
  ps.i -= 1;
  renderPhraseSort();
}

// A swipe: the card follows the finger across (a vertical drag scrolls, touch-action: pan-y), tinted
// green to the right, red to the left; let go past PS_SWIPE and it goes that way and answers, else it
// springs back. A tap that doesn't move is a tap (its play button, a lit word).
// Flashcards' swipe (2026-11-28, the user's request: "swiping on a card should work the same as left
// nav or right nav buttons"): a swipe left on the card is ›, right is ‹ (goNext, goPrev), only while
// they show and work (Browse and Recall, not Recognition or Type; not with one card). The card
// follows the finger across; let go past CARD_SWIPE and the next card slides in from that side,
// short of it springs back. A drag more up than across is left to scroll (touch-action: pan-y), and
// the click after a swipe is swallowed, so it doesn't also turn the card. A shortcut beside the
// buttons (style guide §2), as One by one's swipe.
const CARD_SWIPE = 60; // px across that decides it
function bindCardSwipe() {
  const card = els.card;
  let from = null;
  let dx = 0;
  // Recognition and Type swipe too (2026-11-28, the user's pick): left skips the card, unanswered,
  // to the next (advance, as an answer does; it comes round again in its pass); right goes back to the
  // card before as it was left (streamBack, the same day), or springs back at the stream's start.
  const canGo = () => state.queue.length > 1 && (answeringMode() || (!!els.nextBtn.getClientRects().length && !els.nextBtn.disabled));
  card.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || !canGo()) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, across: false };
    dx = 0;
  });
  card.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    dx = e.clientX - from.x;
    if (!from.across) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - from.y) > Math.abs(dx)) { from = null; return; } // a scroll
      from.across = true;
      card.setPointerCapture(e.pointerId);
      card.classList.add('swiping');
    }
    if (!EINK()) card.style.transform = `translateX(${dx}px)`; // E-ink: the card stays put, not redrawn at every step
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const across = from.across;
    from = null;
    if (!across) return;
    swallowClickUntil = performance.now() + 300; // not a turn of the card
    card.classList.remove('swiping');
    if (Math.abs(dx) < CARD_SWIPE || e.type === 'pointercancel' || !canGo()) {
      card.style.transform = ''; // springs back (.card's transition)
      return;
    }
    const next = dx < 0;
    if (answeringMode()) {
      if (!next && !state.trail.length) {
        card.style.transform = '';
        return;
      }
      state.answerSeq += 1; // cancels a pending move on after an answer
      if (next) advance();
      else streamBack();
    } else if (next) goNext();
    else goPrev();
    if (STILL()) {
      card.style.transform = '';
      return;
    }
    // The new card comes in from the side the finger left from.
    card.classList.add('swiping');
    card.style.transform = `translateX(${next ? 48 : -48}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      card.classList.remove('swiping');
      card.style.transform = '';
    }));
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

// A card swiped right for Yes, left for No: it follows the finger, tilting, lit green or red past
// PS_SWIPE, then flies off that way and `answer(yes)` (at once with reduced motion); short of it, it
// springs back. Only while `can()`; `alive()` once it's off (the dialog or run may have closed).
// One by one's first; Vocabulary's run's too (2026-11-28, the user's call: "we should allow swiping
// for yes / no actions"). Whoever draws the next card clears the transform and classes.
function bindYesNoSwipe(card, { can, answer, alive = can }) {
  let from = null;
  let dx = 0;
  card.addEventListener('pointerdown', (e) => {
    if (!can() || e.button !== 0) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, across: false };
    dx = 0;
  });
  card.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    dx = e.clientX - from.x;
    if (!from.across) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - from.y) > Math.abs(dx)) { from = null; return; } // a scroll
      from.across = true;
      card.setPointerCapture(e.pointerId);
      card.classList.add('swiping'); // no easing while it follows the finger (Cards' .card has one)
    }
    if (!EINK()) card.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; // E-ink: still; its edge says Yes or No
    card.classList.toggle('ps-yes', dx > PS_SWIPE);
    card.classList.toggle('ps-no', dx < -PS_SWIPE);
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const across = from.across;
    from = null;
    if (!across) return;
    swallowClickUntil = performance.now() + 300; // not a tap on what was under the finger
    card.classList.remove('swiping');
    if (Math.abs(dx) < PS_SWIPE || e.type === 'pointercancel' || !can()) {
      card.classList.remove('ps-yes', 'ps-no');
      card.style.transform = '';
      return;
    }
    const yes = dx > 0;
    if (STILL()) return answer(yes);
    card.classList.add('ps-going');
    card.style.transform = `translateX(${yes ? '120%' : '-120%'}) rotate(${yes ? 12 : -12}deg)`;
    setTimeout(() => { if (alive()) answer(yes); }, 180);
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

function bindPhraseSortSwipe() {
  const card = els.psCard;
  bindYesNoSwipe(card, { can: () => !!phraseSort?.queue[phraseSort.i], alive: () => !!phraseSort, answer: answerPhraseSort });
  card.addEventListener('click', (e) => {
    if (e.target.closest('button, .ps-word')) return; // a word opens its dialog
    const p = phraseSort?.queue[phraseSort.i];
    if (p) speak(sortSay(p)); // the card: play it
  });
  els.psNo.addEventListener('click', () => answerPhraseSort(false));
  els.psYes.addEventListener('click', () => answerPhraseSort(true));
  els.psUndo.addEventListener('click', undoPhraseSort);
  els.psChange.addEventListener('click', () => {
    const { move, of } = phraseSort;
    if (move) { // Move items: where the rest go, for this dialog only (no list of its own here)
      openListChooser({ title: `Move ${of} to`, kind: move.kind, current: move.to, exclude: move.from,
        pick: (id) => { move.to = id; renderPhraseSortTitle(); els.psChange.focus({ preventScroll: true }); } });
      return;
    }
    openListChooser({
      title: `Add ${of} to`, kind: listKindsOf(of), current: ofTarget(of)?.id,
      pick: (id) => { ofSetTarget(of, id); renderPhraseSortTitle(); els.psChange.focus({ preventScroll: true }); },
    });
  });
  els.phraseSort.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePhraseSort));
}

// "Add to 'My phrases'?" with Change beside it (the user's call, 2026-11-26: "keep the list name in
// title… add a change button… reuse that dialog"; for an hour it was an Add to [list] dropdown). The
// list is your phrase list (targetList): Change makes another that (setTarget), so Add all and a
// bookmark go there too. With none yet, My phrases, made by the first Add.
function renderPhraseSortTitle() {
  const remove = phraseSort?.remove;
  if (remove) {
    els.phraseSortTitle.textContent = `Remove from '${remove.kind.lists().find((l) => l.id === remove.from)?.name || ''}'?`;
    return;
  }
  const move = phraseSort?.move;
  if (move) {
    els.phraseSortTitle.textContent = `Move to '${move.kind.lists().find((l) => l.id === move.to)?.name || ''}'?`;
    return;
  }
  const into = phraseSort?.listId && listKindsOf(phraseSort.of).lists().find((l) => l.id === phraseSort.listId);
  els.phraseSortTitle.textContent = `Add to '${into ? into.name : ofTargetName(phraseSort?.of || 'phrases')}'?`;
}

function handlePhraseSortKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const p = phraseSort.queue[phraseSort.i];
  const act = { escape: closePhraseSort, backspace: undoPhraseSort, u: undoPhraseSort,
    ...(p ? { arrowright: () => answerPhraseSort(true), y: () => answerPhraseSort(true), arrowleft: () => answerPhraseSort(false),
      n: () => answerPhraseSort(false), p: () => speak(sortSay(p)) } : {}) }[e.key.toLowerCase()];
  if (!act) return;
  e.preventDefault();
  act();
}

// "I know this word" (2026-11-22, the user's request, "ideally not too cumbersome"): Vocabulary's
// answer for a word, from its dialog, one tap either way; a phrase one word short moves over when its
// word is known. It's the same answer a run gives (store.known, with its time).
// A phrase's too (2026-12-14): its dialog had none, so a phrase could hardly be marked known.
function knowButton(thai, noun = 'word') {
  const b = document.createElement('button');
  b.type = 'button';
  const paint = () => {
    const known = knownMap()[thai] === 1;
    b.className = 'know-btn' + (known ? ' known' : '');
    b.textContent = `${known ? '✓ ' : ''}I know this ${noun}`;
    b.setAttribute('aria-pressed', String(known));
    b.title = known ? `Counted as a ${noun} you know (Vocabulary). Tap if you don't.` : `Count ${thai} as a ${noun} you know (Vocabulary)`;
  };
  paint();
  b.addEventListener('click', () => {
    setKnown(thai, knownMap()[thai] !== 1);
    paint();
  });
  return b;
}

function setKnown(thai, yes) {
  const store = loadStore();
  markKnown(store, thai, yes);
  saveStore(store);
  if (state.view === 'vocab') renderVocab(); // a run's word, the counts, a phrase list
  if (state.view === 'home' && !setupPending()) renderProgress(); // Home is Progress: its counts
}

// Going through a list again (2026-11-14, the user's request): the words you said No to, or every one
// you've answered, without clearing anything. Each answer has a time (store.knownAt, ms). A pass
// (prefs.vocabPasses[id]: { mode, since, total }) is due the words answered before it began: mode
// 'unknown' those you said No to, 'all' every one. An answer anywhere counts, so a word met in another
// list meanwhile is done. A pass pauses as a run does, and is over when nothing's left (or Stop).
const knownAtMap = () => loadStore().knownAt || {};

// An answer kept: known or not, and when. knownAt is the last time of asking, which a pass goes by; a word
// still known keeps when it was first known in knownSince (2026-12-14: going through a list again gave every
// Yes today's date, so old words counted as this week's and jumped up the Words known chart).
function markKnown(store, thai, yes) {
  const at = store.knownAt?.[thai];
  const still = yes && store.known?.[thai] === 1;
  if (!still) delete store.knownSince?.[thai];
  else if (at && !store.knownSince?.[thai]) (store.knownSince ||= {})[thai] = at;
  (store.known ||= {})[thai] = yes ? 1 : 0;
  (store.knownAt ||= {})[thai] = Date.now();
}

// Check words you know, and phrases (Try next, 2026-12-14): the 20 to ask about again. Marked known at least
// 4 weeks ago, and each Yes since doubles the wait (as long again as it's been known); not one with a card
// answered either way, which Fading words sees to. The longest ago first, and of one day's the least
// common first: the commonest are marked first, and ไป needs no checking.
const VOCAB_CHECK_KNOWN = 'check-known';
const KNOWN_CHECK_AFTER = 28 * DAY;
const KNOWN_CHECK_MAX = 20;
const KNOWN_CHECK_MIN = 5;
let knownCheckSrc = null;
function knownToCheck(kind, store = loadStore()) {
  const index = vocabIndex();
  const items = store.items || {};
  const now = Date.now();
  const onCards = (e) => e.cards.some(({ card }) => ['th-en', 'en-th'].some((dir) => items[itemKeyOf(cardKey(card), dir)]));
  const due = [];
  for (const [thai, k] of Object.entries(store.known || {})) {
    const e = k === 1 && index.get(thai);
    if (!e || !!e.phrase !== (kind === 'phrases')) continue;
    const at = store.knownAt?.[thai] || 0;
    const since = store.knownSince?.[thai] || at;
    if (now - at < Math.max(KNOWN_CHECK_AFTER, at - since) || onCards(e)) continue;
    due.push({ thai, day: at ? endOfStudyDay(at) : 0 });
  }
  const rank = new Map((vocabFreq?.words || []).map((w, i) => [w, i]));
  const place = (x) => rank.get(x.thai) ?? rank.size;
  return due.sort((a, b) => a.day - b.day || place(b) - place(a)).slice(0, KNOWN_CHECK_MAX).map((x) => x.thai);
}
// A run of its own over them, "Do you still know it?", not a list to come back to.
function checkKnown(kind, words) {
  knownCheckSrc = { id: VOCAB_CHECK_KNOWN, name: kind === 'phrases' ? 'Phrases you know' : 'Words you know', words, shown: vocabWordCard };
  return startVocabRun(VOCAB_CHECK_KNOWN, 'all');
}
const vocabPasses = () => getPreferences().vocabPasses || {};

function vocabPassDue(pass, w, known, at) {
  const k = known[w];
  if (k === undefined || (at[w] || 0) >= pass.since) return false;
  return pass.mode === 'all' || k === 0;
}

function vocabPassLeft(words, pass, known, at) {
  let n = 0;
  for (const w of words) if (vocabPassDue(pass, w, known, at)) n += 1;
  return n;
}

function setVocabPass(id, pass) {
  const passes = { ...vocabPasses() };
  if (pass) passes[id] = pass;
  else delete passes[id];
  setPreferences({ vocabPasses: passes });
}

// A list's row, a card of its own as a story's is (2026-11-28, the user's call: "more like the stories
// section… each item in a separated list. when we click on one it pops up a dialog box with the full
// thing"; it was a row of one panel opening the rest under it, state.vocabOpen): its name (Most used's
// the band you're in, the first not all answered), known/total and a ›, a bar of it (known, not known,
// the rest to go), and Start, Continue or See, plain; going through it again, how many are left. A tap
// on the rest opens its dialog (showVocabPop).
function vocabRowInfo(id, known, at) {
  const src = vocabSource(id);
  if (!src || !src.words.length) return null; // Most used before its list has come, or a list since deleted or emptied
  const p = vocabProgress(src.words, known);
  let pass = vocabPasses()[id] || null;
  const left = pass ? vocabPassLeft(src.words, pass, known, at) : 0;
  if (pass && !left) { // gone through to its end: over
    setVocabPass(id, null);
    pass = null;
  }
  const sizes = id === VOCAB_MOST_USED ? [...VOCAB_BANDS.filter((n) => n < src.words.length), src.words.length] : [src.words.length];
  const n = sizes.find((m) => vocabProgress(src.words.slice(0, m), known).answered < m) ?? sizes[sizes.length - 1];
  const band = n === src.words.length ? p : vocabProgress(src.words.slice(0, n), known);
  // Most used by its band, "Top 500 words" ("Most used words · Top 500" wrapped on a phone).
  const title = sizes.length > 1 && n < src.words.length ? `Top ${fmtCount(n)} words` : src.name;
  const goText = pass ? 'Continue' : p.answered === p.total ? 'See' : p.answered ? 'Continue' : 'Start';
  return { src, p, pass, left, sizes, n, band, title, goText };
}

function vocabGoButton(id, { src, goText }) {
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost vocab-go' });
  go.append(vocabIcon(goText === 'See' ? 'see' : 'play'), goText);
  go.setAttribute('aria-label', `${goText}: ${src.name}`);
  go.addEventListener('click', () => startVocabRun(id));
  return go;
}

const vocabPassLine = ({ pass, left }) => Object.assign(document.createElement('span'), { className: 'vocab-row-sub', textContent: `Again: ${fmtCount(left)} of ${fmtCount(pass.total)} to go` }); // which (Didn't know or All) wrapped on a phone

function vocabSourceRow(id, known, at) {
  const info = vocabRowInfo(id, known, at);
  if (!info) return null;
  const { band, title } = info;
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const row = el('div', 'vocab-row');
  row.dataset.id = id;
  const main = el('button', 'vocab-row-main');
  main.type = 'button';
  main.setAttribute('aria-haspopup', 'dialog');
  const top = el('span', 'vocab-row-top');
  // No "21/100" beside the name (the user's call, 2026-11-28): the bar shows how far, and the name
  // gets the room. The dialog still has the counts.
  top.append(el('span', 'vocab-row-name', title), el('span', 'vocab-row-chevron', '›'));
  top.lastChild.setAttribute('aria-hidden', 'true');
  main.append(top, vocabBar(band));
  if (info.pass) main.append(vocabPassLine(info));
  main.addEventListener('click', () => showVocabPop(id, main));
  row.append(main, vocabGoButton(id, info));
  return row;
}

// A list's dialog (the story dialog's, popEnter): its name, every band (Most used's five, the one the
// row's named by lit; a topic's one, "All 44"), the pass's line, Start / Continue / See across it in
// the accent, then Again, the words you didn't know and Remove (vocabActions). Drawn again after each
// change while it's open (renderVocabHome); Start and the Again buttons close it (startVocabRun).
function showVocabPop(id, anchor, { refresh = false } = {}) {
  const known = knownMap();
  const info = vocabRowInfo(id, known, knownAtMap());
  if (!info) {
    hideWordPop();
    return;
  }
  const { src, p, pass, sizes, n } = info;
  if (!refresh) popEnter(() => showVocabPop(id, anchor), { home: true }); // a dialog of its own: anything opened over it closes back to it
  vocabPopId = id;
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  anchor?.classList.add('on');
  els.wordModalTr.textContent = '';
  els.wordModalEn.textContent = info.title;
  const box = Object.assign(document.createElement('div'), { className: 'vocab-pop' });
  const bandName = (m) => (m === src.words.length ? `All ${fmtCount(m)}` : `Top ${fmtCount(m)}`);
  // The band the row is named by stands out (ink, semibold), the rest muted (2026-11-28, the user's
  // call: "most words the same faded gray" looked untidy).
  box.append(...sizes.map((m) => vocabBand(bandName(m), vocabProgress(src.words.slice(0, m), known), m === n)));
  if (pass) box.append(vocabPassLine(info));
  box.append(vocabGoButton(id, info));
  const actions = vocabActions(id, src, p, known, { pass, removable: id !== VOCAB_MOST_USED });
  if (actions) box.append(actions);
  els.wordModalBody.replaceChildren(box);
  if (refresh) return;
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  els.wordModalClose.focus({ preventScroll: true });
}

// Off the page (it comes back when gone through again): its answers stay, as they're the words'. It
// asks first (the user's call, 2026-11-26), every time: no setting, as it's seldom used.
async function removeVocabSource(id, name) {
  const ok = await confirmDialog({
    title: `Remove '${name}' from vocabulary?`,
    message: 'Your answers are kept, and it comes back if you go through it again (＋ Add list).',
    confirmLabel: 'Remove',
  });
  if (!ok) return;
  setPreferences({ vocabRecent: (getPreferences().vocabRecent || []).filter((x) => x !== id) });
  setVocabPass(id, null);
  if (vocabPopId === id) hideWordPop();
  renderVocabHome();
  toast(`Removed '${name}' from vocabulary. Your answers are kept.`);
}

function vocabButton(text, label, onClick, icon = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ghost vocab-again';
  if (icon) b.append(vocabIcon(icon), text);
  else b.textContent = text;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}


// The words you didn't know into My words (2026-11-26, the user's request: "an option to add the words
// the user didn't know into 'My words'"): under Again, on a list's panel and at its end, "Add the 4
// you didn't know to My words" (your word list, the target, as a bookmark's), asking first as Add all
// does. Each word's card is the one the list shows (src.shown: Most used's main card,
// a topic's own). Those in the list already are left out; with all of them in, a line says so. A
// phrase among them isn't added (a word list holds words).
// What's under a list's bars, and at the end of a run: a grid of equal buttons, two to a row, each
// pair under a small heading (the user's call, 2026-11-26: the buttons "look messy"; they were rows
// of different widths, "Again:" pushing the first in, the list's name twice):
//   Go through again              [Didn't know · 4] [All · 23]   (Stop going through again, for a pass saved before)
//   Words you didn't know → My words  [Sort one by one] [Add all (4)]   (or "All 4 are in My words")
//   [Remove from vocabulary]        across both, a little apart (a topic or list you chose)
// The words' pair: Sort one by one goes through those not in your word list nor sorted (openSort);
// Add all asks first, with Change (confirmDialog's `change`). Each word's card is the one the list
// shows (src.shown); a phrase among them isn't added.
function vocabActions(id, src, p, known = knownMap(), { pass = null, removable = false } = {}) {
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const grid = el('div', 'vocab-actions');
  const head = (text) => grid.append(el('p', 'vocab-actions-head', text));
  if (pass) {
    head('Going through again');
    grid.append(vocabButton('Stop going through again', `Stop going through ${src.name} again`, () => {
      setVocabPass(id, null);
      renderVocab();
    }, 'stop'));
  } else if (p.answered) {
    head('Go through again');
    const no = p.answered - p.yes;
    if (no) grid.append(vocabButton(`Didn't know\u00a0·\u00a0${fmtCount(no)}`, `Go through the ${plural(no, 'word')} in ${src.name} you didn't know again`, () => startVocabRun(id, 'unknown'), 'unknown'));
    grid.append(vocabButton(`All\u00a0·\u00a0${fmtCount(p.answered)}`, `Go through all ${plural(p.answered, 'word')} you've answered in ${src.name} again`, () => startVocabRun(id, 'all'), 'all'));
  }
  const keys = [...new Set(src.words.filter((w) => known[w] === 0).map((w) => src.shown(w)?.card).filter(Boolean)
    .map(cardKey).filter((k) => keyKind(k) === 'words'))];
  if (keys.length && !pass) {
    const name = targetName('words');
    const have = targetWords('words');
    const n = keys.filter((k) => !have.has(k)).length;
    head(`${plural(n || keys.length, 'word')} you didn't know`); // the count Add all's label lost; the list's name dropped (2026-11-28, the user's call: the buttons say "list", the confirm names it)
    if (!n) {
      grid.append(el('p', 'vocab-actions-note', keys.length === 1 ? `It's in ${name}` : `All ${fmtCount(keys.length)} are in ${name}`));
    } else {
      if (wordSortQueue(src, known).length) {
        // "Sort one by one" till 2026-11-27 (the user's call), as a topic's
        const sort = vocabButton('Select into list', `Go through the words in ${src.name} you didn't know one at a time, adding the ones you want to ${name}`, () => openSort('words', wordSortQueue(src)), 'sort');
        grid.append(sort);
      }
      // "Add all (4)" till 2026-11-27; the count's in the heading, the tooltip and the confirm
      const add = vocabButton('Add all to list', `Add the ${plural(n, 'word')} you didn't know to ${name}`, () => addUnknownWords(src, keys), 'addAll');
      grid.append(add);
    }
  }
  if (removable) {
    const b = vocabButton('Remove from vocabulary', `Remove ${src.name} from vocabulary`, () => removeVocabSource(id, src.name), 'remove');
    b.classList.add('vocab-actions-wide');
    grid.append(b);
  }
  return grid.children.length ? grid : null;
}

async function addUnknownWords(src, keys) {
  const outOf = () => { const have = targetWords('words'); return keys.filter((k) => !have.has(k)); };
  const ok = await confirmDialog({
    change: { kind: 'words', text: () => { // again after Change: another list
      const to = targetName('words');
      const m = outOf().length;
      return !m ? { title: `Add to '${to}'?`, message: `The ${plural(keys.length, 'word')} in ${src.name} you didn't know ${keys.length === 1 ? 'is' : 'are'} in '${to}' already.`, confirmLabel: 'OK' }
        : { title: `Add to '${to}'?`, confirmLabel: `Add ${fmtCount(m)}`,
          message: `Add ${m === keys.length ? `the ${plural(m, 'word')}` : `the ${plural(m, 'word')} of ${fmtCount(keys.length)}`} in ${src.name} you didn't know to '${to}'${m === keys.length ? '' : ' (the others are in it already)'}?` };
    } },
  });
  if (!ok) return;
  const add = outOf(); // into the list chosen
  if (add.length) {
    setInTarget(add, true, 'words');
    toastAdded(add, plural(add.length, 'word'));
  }
  if (state.vocabRun) renderVocabRun({ say: false });
  else renderVocab();
}

// A row: its name, a bar (known green, not known red, the rest unanswered) and "known/total".
// A bar: known, then not known, then the rest to go.
function vocabBar({ yes, answered, total }) {
  const bar = document.createElement('span');
  bar.className = 'vocab-bar';
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `${fmtCount(yes)} known, ${fmtCount(answered - yes)} not, ${fmtCount(total - answered)} to go`);
  const fill = (cls, n) => {
    const f = document.createElement('span');
    f.className = cls;
    f.style.width = `${(100 * n) / total}%`;
    return f;
  };
  bar.append(fill('vocab-bar-yes', yes), fill('vocab-bar-no', answered - yes));
  return bar;
}

function vocabBand(label, { yes, answered, total }, current = false) {
  const row = document.createElement('div');
  row.className = `vocab-band${current ? ' current' : ''}`;
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${label}: ${fmtCount(yes)} known, ${fmtCount(answered - yes)} not, ${fmtCount(total - answered)} to go`);
  const name = document.createElement('span');
  name.className = 'vocab-band-name';
  name.textContent = label;
  const bar = vocabBar({ yes, answered, total });
  bar.removeAttribute('role');
  bar.removeAttribute('aria-label');
  const count = document.createElement('span');
  count.className = 'vocab-band-count';
  count.textContent = `${fmtCount(yes)}/${fmtCount(total)}`;
  row.append(name, bar, count);
  return row;
}

// mode: null carries on (a pass if one is under way, else new words); 'new' ends a pass for new words;
// 'unknown' or 'all' begins a pass.
async function startVocabRun(id, mode = null, { dialog = id === VOCAB_STORY_WORDS } = {}) { // Check new words' Again too
  if (vocabPopId) hideWordPop(); // from its dialog (showVocabPop)
  if (id === VOCAB_MOST_USED && !vocabFreq) await loadVocabFreq();
  const src = vocabSource(id);
  if (!src) {
    toast("Couldn't load that list");
    return;
  }
  if (mode === 'new') setVocabPass(id, null);
  else if (mode) {
    const pass = { mode, since: Date.now(), total: 0 };
    pass.total = vocabPassLeft(src.words, pass, knownMap(), knownAtMap());
    setVocabPass(id, pass);
  }
  if (!dialog) closeVocabCheck();
  state.vocabRun = { id, src, history: [], thai: null, card: null, dialog };
  if (![VOCAB_MOST_USED, VOCAB_STORY_WORDS, VOCAB_CHECK_KNOWN].includes(id)) { // Check new words isn't a list to come back to
    const recent = (getPreferences().vocabRecent || []).filter((x) => x !== id);
    setPreferences({ vocabRecent: [id, ...recent], vocabOpen: [...new Set([...(getPreferences().vocabOpen || []), vocabTreeCat(id)])] }); // its category open, to come back to
  }
  if (state.view !== 'vocab') setView('vocab'); // renders the run without its sound: say it here
  if (dialog) {
    openVocabCheck();
    els.vocabRun.hidden = false;
    renderVocabRun();
    els.vocabYes.focus({ preventScroll: true });
    return;
  }
  // The page's other parts hidden too: a run started over the phrases' or stories' list showed under it.
  els.vocabHome.hidden = els.vocabPhrases.hidden = els.vocabStories.hidden = true;
  els.vocabRun.hidden = false;
  window.scrollTo(0, 0);
  renderVocabRun();
}

// Done. Going through again (Didn't know · 4, All · 22) ends there too, its answers kept: the list's
// row then has Again's buttons, not a paused pass with Stop going through again (the user's call,
// 2026-11-26: "they have already stopped"). A plain run still carries on where it was (Continue).
function leaveVocabRun() {
  if (!state.vocabRun) return;
  if (vocabPasses()[state.vocabRun.id]) setVocabPass(state.vocabRun.id, null);
  const { dialog } = state.vocabRun;
  state.vocabRun = null;
  stopAudio();
  closeVocabCheck();
  renderVocab();
  if (dialog) (els.vocabStoryCheck.hidden ? els.vocabStoriesDone : els.vocabStoryCheck).focus({ preventScroll: true }); // the list where it was; Check new words gone once none are left
  else window.scrollTo(0, 0);
}

// The run's word: the first in its list not answered yet (anywhere), or in a pass the first due, so
// leaving and coming back, or an Undo, picks up in the right place.
function renderVocabRun({ say = true } = {}) {
  const run = state.vocabRun;
  const known = knownMap();
  const at = knownAtMap();
  const { words } = run.src;
  const pass = vocabPasses()[run.id] || null;
  const due = pass ? (w) => vocabPassDue(pass, w, known, at) : (w) => known[w] === undefined;
  const i = words.findIndex(due);
  const p = vocabProgress(words, known);
  run.thai = i < 0 ? null : words[i];
  const shown = run.thai ? run.src.shown(run.thai) : null;
  run.card = shown?.card || null;
  els.vocabRunName.textContent = run.src.name;
  const [done, total] = pass ? [pass.total - vocabPassLeft(words, pass, known, at), pass.total] : [p.answered, p.total];
  els.vocabRunCount.textContent = `${fmtCount(Math.min(done + 1, total))} / ${fmtCount(total)}`;
  els.vocabCheckCount.textContent = run.dialog ? `${fmtCount(Math.min(done + 1, total))} of ${fmtCount(total)}` : ''; // as One by one's "4 of 20"
  // The last answer, with Undo: the meaning was on screen, so this is for a slip of the thumb.
  const last = run.history[run.history.length - 1];
  els.vocabLastText.replaceChildren();
  if (last) {
    const th = document.createElement('span');
    th.lang = 'th';
    th.textContent = last.thai;
    els.vocabLastText.append(th, known[last.thai] === 1 ? ' ✓ Yes' : ' ✗ No');
  }
  els.vocabUndo.classList.toggle('off', !last);
  els.vocabUndo.disabled = !last;
  els.vocabAnswers.classList.toggle('off', !run.card);
  els.vocabNo.disabled = els.vocabYes.disabled = !run.card;
  els.vocabEnd.hidden = !!run.card;
  els.vocabCard.classList.toggle('done', !run.card);
  els.vocabCard.classList.remove('ps-yes', 'ps-no', 'ps-going'); // a swiped card back in place for the next (bindYesNoSwipe)
  els.vocabCard.style.transform = '';
  els.vocabActs.hidden = !run.card;
  if (!run.card) { // the end of the list, or of a pass
    if (pass) {
      const yesSince = words.filter((w) => known[w] === 1 && (at[w] || 0) >= pass.since).length;
      els.vocabQ.textContent = pass.mode === 'all' ? `Done: all ${fmtCount(pass.total)} again` : `Done: the ${fmtCount(pass.total)} you didn't know`;
      els.vocabTr.textContent = pass.mode === 'all' ? `You know ${fmtCount(p.yes)} of the ${fmtCount(p.answered)}.` : `You know ${fmtCount(yesSince)} of them now.`;
    } else {
      els.vocabQ.textContent = `All ${fmtCount(p.total)} answered`;
      els.vocabTr.textContent = `You know ${fmtCount(p.yes)} of them.`;
    }
    els.vocabTh.textContent = '';
    els.vocabTh.style.fontSize = '';
    els.vocabEn.replaceChildren();
    const fresh = p.total - p.answered;
    // Done, filled, under the rest (2026-12-01, the user's call: "‹ Done" up top was out of the way when
    // none of the actions was wanted): the way out where the eye is at the end.
    const done = Object.assign(document.createElement('button'), { type: 'button', className: 'vocab-finish', textContent: 'Done' });
    done.addEventListener('click', leaveVocabRun);
    els.vocabEnd.replaceChildren(
      ...(fresh ? [vocabButton(`New words · ${fmtCount(fresh)}`, `Carry on with the ${plural(fresh, 'word')} not answered yet`, () => startVocabRun(run.id, 'new'), 'play')] : []),
      ...[vocabActions(run.id, run.src, p, known)].filter(Boolean),
      done,
    );
    return;
  }
  els.vocabQ.textContent = pass ? (pass.mode === 'all' ? 'Do you still know it?' : 'Do you know it now?')
    : vocabIndex().get(run.thai)?.phrase ? 'Do you know this phrase?' : 'Do you know this word?';
  els.vocabTh.textContent = run.card.thai;
  els.vocabTr.textContent = run.card.translit || '';
  els.vocabEn.replaceChildren(...shown.meanings.map((m, j) => {
    const line = document.createElement('p');
    line.textContent = m;
    if (j) line.className = 'also'; // a second meaning (ผม's "hair"), under the main one and quieter
    return line;
  }));
  // The word dialog's bookmark and spell before ▶ (2026-11-30, the user's call), as its pop-actions;
  // a phrase's bookmark is for your phrase list, as its row's is. Spell where the word has a spelling.
  const extra = [reviewButton(cardKey(run.card), run.card.thai)];
  if (spellingFor(run.card)) {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'pop-spell';
    sp.append(spellIcon());
    sp.title = `Spell ${run.card.thai} aloud`;
    sp.setAttribute('aria-label', sp.title);
    sp.addEventListener('click', () => speakSpelling(run.card, [sp]));
    extra.push(sp);
  }
  els.vocabActs.replaceChildren(...extra, els.vocabPlay);
  els.vocabPlay.dataset.say = cardSay(run.card);
  els.vocabPlay.title = `Play ${run.card.thai} (P)`;
  els.vocabPlay.setAttribute('aria-label', `Play ${run.card.thai}`);
  fitPopWord(els.vocabTh);
  if (say) speak(cardSay(run.card));
  els.vocabPlay.classList.toggle('playing', sayingNow(cardSay(run.card)));
  preloadVocabAudio(run, words, i + 1, due);
}

function preloadVocabAudio(run, words, from, due) {
  if (setupPending() || getSettings().audioSource !== 'samples') return;
  const entries = [];
  for (let i = from; i < words.length && entries.length < VOCAB_PRELOAD; i++) {
    if (!due(words[i])) continue;
    const url = sampleUrl(cardSay(run.src.shown(words[i]).card), 'th');
    if (url) entries.push({ url, keep: true });
  }
  queuePageAudio(entries);
}

function answerVocab(yes) {
  const run = state.vocabRun;
  if (!run?.thai) return;
  const store = loadStore();
  run.history.push({ thai: run.thai, prev: store.known?.[run.thai], prevAt: store.knownAt?.[run.thai], prevSince: store.knownSince?.[run.thai] });
  markKnown(store, run.thai, yes);
  const day = dayLog(store); // for Progress
  day.v = (day.v || 0) + 1;
  saveStore(store);
  renderVocabRun();
}

// The last answer taken back, to what it was before (in a pass, the earlier answer): that word is the
// first left again, so it shows next.
function undoVocab() {
  const run = state.vocabRun;
  const last = run?.history.pop();
  if (!last) return;
  const store = loadStore();
  const put = (map, v) => {
    if (v === undefined) delete map[last.thai];
    else map[last.thai] = v;
  };
  put((store.known ||= {}), last.prev);
  put((store.knownAt ||= {}), last.prevAt);
  put((store.knownSince ||= {}), last.prevSince);
  saveStore(store);
  renderVocabRun();
}

function handleVocabKey(e) {
  if (state.vocabPhrases && !state.vocabRun && e.key === 'Escape') {
    e.preventDefault();
    leaveVocabPhrases();
    return;
  }
  if (state.vocabStories && !state.vocabRun && e.key === 'Escape') {
    e.preventDefault();
    leaveVocabStories();
    return;
  }
  if (!state.vocabRun || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  const act = { arrowright: () => answerVocab(true), y: () => answerVocab(true), arrowleft: () => answerVocab(false), n: () => answerVocab(false),
    backspace: undoVocab, u: undoVocab, p: () => state.vocabRun.card && speak(cardSay(state.vocabRun.card)), escape: leaveVocabRun }[key];
  if (!act) return;
  e.preventDefault();
  act();
}

async function resetVocab() {
  const n = Object.keys(knownMap()).length;
  const ok = await confirmDialog({
    title: 'Clear vocabulary?',
    message: `This forgets your ${plural(n, 'answer')} on the Vocabulary page.\nThis can't be undone.`,
    confirmLabel: 'Clear vocabulary',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  delete store.known;
  delete store.knownAt;
  delete store.knownSince;
  saveStore(store);
  setPreferences({ vocabPasses: {} });
  if (state.vocabRun) state.vocabRun.history = [];
  if (state.view === 'vocab') renderVocab();
  if (state.view === 'home' && !setupPending()) renderProgress(); // Home's words you know
  toast('Vocabulary cleared');
}

function bindVocab() {
  els.vocabChoose.addEventListener('click', () => openDeckPicker({ vocab: true }));
  els.vocabDone.addEventListener('click', leaveVocabRun);
  els.vocabCheck.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', leaveVocabRun));
  els.vocabPhrasesDone.addEventListener('click', leaveVocabPhrases);
  els.vocabPhraseKinds.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.phraseKind === state.vocabPhrases) return;
    state.vocabPhrases = b.dataset.phraseKind;
    state.vocabPhraseShown = VOCAB_PHRASE_PAGE;
    renderVocabPhrases();
  }));
  els.vocabPhraseSort.addEventListener('click', openPhraseSort);
  els.vocabPhraseDoneToggle.addEventListener('click', () => {
    state.vocabPhraseShowDone = !state.vocabPhraseShowDone;
    renderVocabPhrases();
  });
  bindPhraseSortSwipe();
  bindCardSwipe();
  els.vocabPhraseMore.addEventListener('click', () => {
    state.vocabPhraseShown += VOCAB_PHRASE_PAGE;
    renderVocabPhrases();
  });
  els.vocabStoriesDone.addEventListener('click', leaveVocabStories);
  els.vocabStoryKinds.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.storyKind === state.vocabStories) return;
    state.vocabStories = b.dataset.storyKind;
    state.vocabStoryShown = VOCAB_STORY_PAGE;
    renderVocabStories();
  }));
  els.vocabStoryDoneToggle.addEventListener('click', () => {
    state.vocabStoryShowDone = !state.vocabStoryShowDone;
    renderVocabStories();
  });
  els.vocabStoryMore.addEventListener('click', () => {
    state.vocabStoryShown += VOCAB_STORY_PAGE;
    renderVocabStories();
  });
  bindYesNoSwipe(els.vocabCard, { can: () => !!state.vocabRun?.card, answer: answerVocab });
  els.vocabNo.addEventListener('click', () => answerVocab(false));
  els.vocabYes.addEventListener('click', () => answerVocab(true));
  els.vocabUndo.addEventListener('click', undoVocab);
  els.vocabPlay.append(speakerIcon());
  els.vocabPlay.addEventListener('click', () => speakerPress(els.vocabPlay, els.vocabPlay.dataset.say));
  els.vocabTh.addEventListener('click', () => { if (state.vocabRun?.card) showWordPop(null, state.vocabRun.card); }); // its tones, stories…
}

// ---------- wiring ----------

function bindEvents() {
  bindVocab();
  bindClf();
  bindProgress();
  els.tabs.forEach((t) => {
    t.addEventListener('click', () => {
      closeMore();
      // From the phone's Settings page: leave it, for the page the tab is, the one under it or not.
      if (state.settingsOpen) {
        closeSettings();
        if (t.dataset.view === pageNow()) return;
      }
      if (t.dataset.view === pageNow()) return; // already there
      goTo(t.dataset.view);
    });
  });
  // Study's Topics | Cards | Reading.
  els.studyPageButtons.forEach((b) => b.addEventListener('click', () => {
    const page = b.dataset.studyPage;
    closeMore();
    if (state.settingsOpen) closeSettings();
    if (page !== state.view || ownSection()) setView(page);
  }));

  // Stories' Read | Listen | Build (2026-12-01).
  els.storyPageButtons.forEach((b) => b.addEventListener('click', () => {
    closeMore();
    if (state.settingsOpen) closeSettings();
    if (b.dataset.storyPage !== storyPage() || state.view !== 'reading') goStoryPage(b.dataset.storyPage);
  }));

  document.getElementById('read-aloud').addEventListener('click', toggleReadAloud);
  let dictTyping = null;
  els.dictSearch.addEventListener('input', () => {
    clearTimeout(dictTyping);
    dictTyping = setTimeout(() => {
      state.dictQuery = els.dictSearch.value;
      renderDictionary();
    }, 150);
  });
  els.dictLangButtons.forEach((b) => b.addEventListener('click', () => setDictLang(b.dataset.dictLang)));
  let wordTyping = null;
  els.wordlistSearch.addEventListener('input', () => {
    clearTimeout(wordTyping);
    wordTyping = setTimeout(() => {
      if (state.reading.active) stopReadAloud();
      state.wordQuery = els.wordlistSearch.value;
      state.wordShown = WORD_PAGE;
      renderWordlist();
    }, 150);
  });
  els.wordlistMore.addEventListener('click', () => {
    state.wordShown += WORD_PAGE;
    renderWordlist();
  });
  els.dictBack.addEventListener('click', () => {
    if (state.dictQuery.trim()) {
      state.dictQuery = '';
      els.dictSearch.value = '';
    } else {
      state.dictLetter = null;
    }
    renderDictionary();
    window.scrollTo(0, 0);
  });
  // The story dialog's Read: its run paused (the user's call, 2026-10-12; it stopped) or carried on;
  // else this story read.
  els.readingRead.addEventListener('click', () => {
    const run = state.storyReading;
    const here = runStoryId() === state.readingId;
    if (run.paused && here) {
      readStories(run.paused.btn, run.paused);
      return;
    }
    if (run.active && here) {
      pauseReadStories();
      return;
    }
    if (storyRunOn()) stopReadStories();
    readStories(els.readingRead);
  });

  // Deck picker
  // While adding words to a list (Add words), the topic button picks the next place to add from, so
  // the adding bar stays: a plain pick ended adding (the user's report, 2026-10-22). Done ends it.
  els.toneDeckButton.addEventListener('click', () => toggleToneDecks());
  els.deckButton.addEventListener('click', () => (onTones() ? null : state.view === 'typing' ? openDeckPicker({ typing: true }) : state.view === 'classifiers' || (state.view === 'flashcards' && state.section === 'classifiers') ? openClfPicker() : onAlphabet() ? toggleAlphaSets() : openDeckPicker({ addTo: addingFrom() ? state.addingTo : null })));
  els.alphaSetItems.forEach((b) => b.addEventListener('click', () => alphaSetRowTapped(b)));
  buildAlphaParts();
  document.addEventListener('click', (e) => {
    if (!els.alphaSetMenu.hidden && !e.target.closest('#alpha-set-menu, #deck-button')) toggleAlphaSets(false);
    if (!els.toneDeckMenu.hidden && !e.target.closest('#tone-deck-menu, #tone-deck-button')) toggleToneDecks(false);
  });
  els.addingDone.addEventListener('click', doneAdding);
  // A word or phrase list's (its id after "list:"); a story list's are on Read (storyListActions).
  els.listMove.addEventListener('click', () => {
    const scope = currentScope();
    if (scope?.kind === 'list') openMoveItems(scopeKind(scope), scope.id.slice(5));
  });
  els.listAdd.addEventListener('click', () => {
    const scope = currentScope();
    if (scope?.kind === 'list') openAddWords(scope.id.slice(5));
  });
  els.listReadAll.addEventListener('click', toggleReadAloud);
  els.wordlistSelect.addEventListener('click', openSelectInto);
  els.listRemove.addEventListener('click', () => {
    const scope = currentScope();
    if (scope?.kind === 'list') openRemoveItems(scopeKind(scope), scope.id.slice(5));
  });
  els.deckPicker.addEventListener('click', (e) => {
    if (e.target.dataset.close !== undefined) closeDeckPicker();
  });

  // Settings modal
  els.settingsButton.addEventListener('click', openSettings);
  els.tabSettings.addEventListener('click', () => {
    closeMore();
    if (!state.settingsOpen) openSettings();
  });
  // The phone's More: its tab opens and closes the list; a row picks its page.
  els.tabMore.addEventListener('click', () => (state.moreOpen ? closeMore() : openMore()));
  els.moreItems.forEach((b) => b.addEventListener('click', () => pickMore(b)));
  els.moreMenu.addEventListener('click', (e) => {
    if (e.target.dataset.close !== undefined) closeMore();
  });
  PHONE_LAYOUT.addEventListener('change', () => {
    closeMore();
    markMore(); // More's rows differ (moreRows)
    if (state.view === 'reading') renderReadingList(); // a topic's buttons move between the bar and the list
  });
  // On a phone the pinned top rows take the page's colour once it scrolls under them (mobile.css);
  // Settings scrolls in its own box, under its search.
  const markScrolled = () => { if (!nudgingTop) document.documentElement.classList.toggle('scrolled', window.scrollY > 0); };
  window.addEventListener('scroll', markScrolled, { passive: true });
  markScrolled();
  nudgeTopEdge(); // the page the app opens on (see goTo)
  els.settingsSection.addEventListener('scroll', markSettingsScrolled, { passive: true });
  // A tap on the tab bar or the pinned row, left uncovered by the word dialog on a phone, closes it and
  // then does what it does (on pointerdown, before a tapped search box takes the focus). Time's row
  // too (2026-10-25, the user's report: Quiz tapped with Explore's time in the dialog left it open).
  for (const bar of document.querySelectorAll('.tabs, .section-bar, .dict-top, .time-top, .vocab-top')) {
    bar.addEventListener('pointerdown', () => { if (wordPop) hideWordPop(); }, { capture: true });
    // Check new words' dialog likewise (2026-11-30): the tab bar or the stories' ‹ Done under it.
    bar.addEventListener('pointerdown', () => { if (state.vocabRun?.dialog) leaveVocabRun(); }, { capture: true });
  }

  bindWritePad();
  // Tones: Learn | Cards | Read | Listen, and the quizzes' buttons.
  els.tonePageButtons.forEach((b) => b.addEventListener('click', () => goTonePage(b.dataset.tonePage)));
  els.tlPlay.append(speakerIcon());
  els.tlPlay.addEventListener('click', toneSpeakerPress);
  els.tlNext.append(nextChev());
  els.tlNext.addEventListener('click', () => nextToneQuestion());
  // The Alphabet: Letters | Cards | Write, and the grid's class colours.
  els.alphaPageButtons.forEach((b) => b.addEventListener('click', () => {
    const page = b.dataset.alphaPage;
    setPreferences({ alphaPage: page });
    if (page === 'cards') setView('flashcards', { section: 'alphabet' });
    else setView('alphabet'); // Letters or Write (renderAlphabet)
  }));
  els.settingsModal.addEventListener('click', (e) => {
    if (e.target.dataset.close !== undefined) closeSettings();
  });
  [[els.readerTranslit, 'readerTranslit'], [els.readerEnglish, 'readerEnglish'], [els.readerSpaces, 'readerSpaces']].forEach(([btn, key]) => {
    btn.addEventListener('click', () => {
      setPreferences({ [key]: !getPreferences()[key] });
      applyReaderToggles(); // in the story's dialog (2026-11-22), which stays open; it closed the old word pop-up, as the lines moved
    });
  });

  els.pickerTabs.forEach((b) => b.addEventListener('click', () => pickPickerTab(b.dataset.pickerTab)));
  els.deckPickerSearch.addEventListener('input', (e) => {
    state.pickerFilter = e.target.value;
    renderDeckPicker();
  });
  els.deckPickerSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      // Pick the first visible deck row.
      const first = els.deckPickerTree.querySelector('.deck-row');
      if (first) first.click();
    }
  });

  els.resetAll.addEventListener('click', resetAllProgress);
  els.resetVocab.addEventListener('click', resetVocab);
  els.resetSettings.addEventListener('click', resetSettings);
  els.startOver.addEventListener('click', startOver);

  [els.cardSpell, els.cardSpellFront].forEach((btn) => btn.addEventListener('click', (e) => {
    e.stopPropagation(); // not a flip
    speakSpelling(currentCard(), [els.cardSpell, els.cardSpellFront], { onStep: lightOnCard(cardThaiShown()) });
  }));
  els.card.addEventListener('click', (e) => {
    // Don't flip if clicking the speak or flip button (flip-btn calls flipCard itself).
    if (e.target.closest('.speak-btn')) return;
    if (e.target.closest('.auto-badge')) return;
    if (e.target.closest('.spell-btn')) return;
    if (e.target.closest('.flip-btn')) return;
    if (e.target.closest('.listen-btn')) return;
    if (state.showingBack && tapCardBack([els.backThai, els.translit, els.english], e, currentCard())) return; // the word dialog: not a turn
    if (!state.showingBack && tapCardThai(cardThaiShown(), e, currentCard())) return; // the Thai: not a turn
    flipCard();
  });

  els.flipButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      flipCard();
    });
  });

  els.card.addEventListener('keydown', (e) => {
    if (e.target !== els.card) return; // a button on the card (speaker, A, flip) does its own thing
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      flipCard();
    }
  });

  els.speakButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const c = currentCard();
      if (c) speakerPress(btn, cardSay(c));
    });
  });
  els.autoBadges.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation(); // not a flip
      const on = getPreferences().autoPlay === false;
      setPreferences({ autoPlay: on });
      renderAutoBadges();
      toast(on ? 'Auto-play on' : 'Auto-play off: press the speaker to hear a word');
    });
  });

  // Time's clock (renderTime).
  bindTimeSwipe();
  els.timePrev.addEventListener('click', () => stepTime(-5));
  els.timeNext.addEventListener('click', () => stepTime(5));
  els.timePageButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.timePage === timePage()) return;
    setPreferences({ timePage: b.dataset.timePage });
    renderTimeSection();
  }));
  els.timeDirButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.timeDir === timeQuizDir()) return;
    setPreferences({ timeQuizDir: b.dataset.timeDir });
    nextTimeQuestion();
  }));
  els.timeQPlay.append(speakerIcon());
  els.timeQPlay.addEventListener('click', () => speakerPress(els.timeQPlay, els.timeQPlay.dataset.say));
  [els.timeTh, els.timeTr, els.timeEn].forEach((el) => el.addEventListener('click', () => showWordPop(null, timeCard())));
  els.timePlay.append(speakerIcon());
  els.timePlay.addEventListener('click', () => speakerPress(els.timePlay, els.timePlay.dataset.say));
  els.prevBtn.addEventListener('click', goPrev);
  els.nextBtn.addEventListener('click', goNext);
  els.randomBtn.addEventListener('click', goRandom);

  els.orderButtons.forEach((btn) => {
    btn.addEventListener('click', () => setOrderMode(btn.dataset.order));
  });

  // Type's box. A press on the card or the button doesn't take the focus from it, so a phone's
  // keyboard stays up (the card's taps still work).
  els.typeBar.addEventListener('submit', onTypeSubmit);
  els.typeBox.addEventListener('input', onTypeInput);
  els.typeBox.addEventListener('keydown', onTypeKey);
  els.typeCheck.addEventListener('mousedown', (e) => e.preventDefault());
  els.card.addEventListener('mousedown', (e) => {
    if (document.activeElement === els.typeBox) e.preventDefault();
  });
  els.typeBox.addEventListener('focus', () => {
    if (!typingOnPhone()) return;
    // The page's height without the keyboard: iOS keeps the layout viewport's when it opens.
    typingFrom = Math.max(window.visualViewport?.height ?? 0, document.documentElement.clientHeight);
    heldY = 0;
    document.documentElement.classList.add('type-kb');
    document.addEventListener('touchmove', holdStill, { passive: false }); // only while it's up
    fitTypeKeyboard();
  });
  els.typeBox.addEventListener('blur', () => {
    if (!document.documentElement.classList.contains('type-kb')) return;
    document.documentElement.classList.remove('type-kb');
    document.removeEventListener('touchmove', holdStill, { passive: false });
    fitCardText();
  });
  // Typing's box (2026-12-09): a computer's keys as Thai by where they are, Escape ends the round; with a
  // phone's keyboard up the page is the round alone, held still, as Type's is (html.type-kb).
  els.tyBox.addEventListener('input', onTyInput);
  els.tyBox.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { // the keys away from the box (the round stays: there's no menu to end it to)
      e.preventDefault();
      els.tyBox.blur();
      return;
    }
    if (e.key === 'Enter') e.preventDefault();
    if (typeThaiKey(e, els.tyBox)) onTyInput();
  });
  els.tyBox.addEventListener('focus', () => {
    if (!typingOnPhone()) return;
    heldY = 0;
    document.documentElement.classList.add('type-kb');
    document.addEventListener('touchmove', holdStill, { passive: false });
    window.scrollTo(0, 0);
  });
  els.tyBox.addEventListener('blur', () => {
    if (!document.documentElement.classList.contains('type-kb')) return;
    document.documentElement.classList.remove('type-kb');
    document.removeEventListener('touchmove', holdStill, { passive: false });
  });
  // A tap in the box can put the caret before the letters typed (coming back from a word's dialog, the tap is
  // on them), and the next right letter was then a slip (2026-12-12). What's typed only grows: always its end.
  // On the focus, once the tap has placed it: the page moving up then (html.type-kb) can leave the box with
  // no click. And on a click (the card's, below), for a tap with the focus already there.
  const tyCaretEnd = () => els.tyBox.setSelectionRange(els.tyBox.value.length, els.tyBox.value.length);
  els.tyBox.addEventListener('focus', () => setTimeout(tyCaretEnd, 0));
  els.typingPageButtons.forEach((b) => b.addEventListener('click', () => setTypingPage(b.dataset.typingPage)));
  els.tyWord.addEventListener('mousedown', (e) => e.preventDefault()); // the box keeps the focus, for the dialog's close to give back
  els.tyWord.addEventListener('click', openTypingWord);
  els.tyCard.addEventListener('click', (e) => {
    if (e.target === els.tyWord || !state.typingRun || state.typingRun.done) return;
    els.tyBox.focus({ preventScroll: true });
    tyCaretEnd();
  });
  // A dialog's box (fitDialogKeyboard): held while it has the keyboard.
  els.confirmInput.addEventListener('focus', () => {
    if (!TOUCH_SCREEN) return;
    heldY = window.scrollY;
    document.documentElement.classList.add('dialog-kb');
    document.addEventListener('touchmove', holdStill, { passive: false });
    fitDialogKeyboard();
  });
  els.confirmInput.addEventListener('blur', () => {
    if (!document.documentElement.classList.contains('dialog-kb')) return;
    document.documentElement.classList.remove('dialog-kb');
    document.removeEventListener('touchmove', holdStill, { passive: false });
  });
  window.visualViewport?.addEventListener('resize', () => {
    if (document.documentElement.classList.contains('type-kb')) fitTypeKeyboard();
    if (document.documentElement.classList.contains('dialog-kb')) fitDialogKeyboard();
  });
  window.addEventListener('scroll', holdTop);
  window.visualViewport?.addEventListener('scroll', holdTop);
  // Any field's keyboard: the tab bar hidden while it's up (syncKeyboardUp).
  document.addEventListener('focusin', (e) => syncKeyboardUp(e.target));
  document.addEventListener('focusout', (e) => syncKeyboardUp(e.relatedTarget));

  els.directionButtons.forEach((btn) => {
    btn.addEventListener('click', () => setDirection(btn.dataset.direction));
  });


  els.homeLink.addEventListener('click', () => setView('home'));
  els.setupBack.addEventListener('click', () => stepSetup(-1));
  els.setupNext.addEventListener('click', () => stepSetup(1));

  // The List page's Add all: every word shown into the target list, or, with all of them in, out of
  // it. On the target list's own page it's Add words instead (renderWordlist).
  els.wordlistAddAll.addEventListener('click', async () => {
    const deck = currentScope();
    const kind = scopeKind(deck); // one kind to a choice and a list (2026-11-22)
    const noun = (n) => kindNoun(kind, n);
    const target = targetList(kind);
    if (target && deck?.id === listScopeId(target.id)) {
      openAddWords(target.id);
      return;
    }
    const name = targetName(kind);
    const words = targetWords(kind);
    const keys = state.listCards.map((c) => c.key).filter((key) => !words.has(key));
    if (!keys.length) {
      // All in the list: take them all out (their progress is kept).
      const n = state.listCards.length;
      const ok = await confirmDialog({
        title: `Remove all from '${name}'?`,
        message: `Remove all ${n} ${noun(n)} in ${deck.name} from '${name}'? Your progress on them is kept.`,
        confirmLabel: `Remove ${n}`,
      });
      if (ok) {
        const keys = state.listCards.map((c) => c.key);
        setInTarget(keys, false, kind);
        toastRemoved(keys, `${n} ${noun(n)}`, name);
      }
      return;
    }
    const all = state.listCards.map((c) => c.key);
    const outOf = () => { const have = targetWords(kind); return all.filter((key) => !have.has(key)); };
    const ok = await confirmDialog({
      change: { kind, text: () => { // again after Change: another list (2026-11-26)
        const to = targetName(kind);
        const m = outOf().length;
        if (!m) return { title: `Add all to '${to}'?`, message: `They're all in '${to}' already.`, confirmLabel: 'OK' };
        return {
          title: `Add all to '${to}'?`,
          message: m === all.length ? `Add all ${m} ${noun(m)} in ${deck.name} to '${to}'?` : `Add the ${m} ${noun(m)} in ${deck.name} that aren't in '${to}' yet?`,
          confirmLabel: `Add ${m}`,
        };
      } },
    });
    const add = ok ? outOf() : []; // into the list chosen
    if (add.length) {
      setInTarget(add, true, kind);
      toastAdded(add, `${add.length} ${noun(add.length)}`);
    }
  });
  // Cards on an empty list: its Add words, on the List page.
  els.reviewOnlyAdd.addEventListener('click', () => {
    const id = currentScope()?.kind === 'list' ? currentScope().id.slice(5) : null;
    if (id) openAddWords(id);
  });
  els.confirmOk.addEventListener('click', () => closeConfirm(true));
  els.confirmCancel.addEventListener('click', () => closeConfirm(false));
  els.confirmAlt.addEventListener('click', () => closeConfirm('alt'));
  els.confirmInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      closeConfirm(true);
    }
  });
  els.confirmModal.querySelector('[data-close]').addEventListener('click', () => closeConfirm(false));
  els.moveModal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeMoveWords));
  els.toast.addEventListener('pointerenter', () => holdToast(true));
  els.toast.addEventListener('pointerleave', () => holdToast(false));
  els.toast.addEventListener('focusin', () => holdToast(true));
  els.toast.addEventListener('focusout', () => holdToast(false));
  els.wordModal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeWordPop));
  els.wordModalBack.addEventListener('click', popBack);
  bindDialogSwipe();
  bindSettingsSwipe();

  // Recall's card swipes once turned over (2026-11-28, the user's call): right Remembered, left Forgot (FSRS
  // Again), as Vocabulary's Yes and No, and the only two grades since the same day. Before the turn it doesn't move.
  bindYesNoSwipe(els.reviewCard, { can: () => !!state.review?.revealed && !state.review.answered, alive: () => !!state.review, answer: (yes) => gradeCurrent(yes ? 3 : 1) });
  // ⟳ turns the card: to the answer first, then either way (as a tap on the card does).
  els.reviewCard.querySelectorAll('.review-flip').forEach((btn) => btn.addEventListener('click', () => {
    const r = state.review;
    if (!r) return;
    if (!r.revealed) revealAnswer();
    else turnReviewCard();
  }));
  els.reviewGrades.addEventListener('click', (e) => {
    const btn = e.target.closest('.grade');
    if (btn) gradeCurrent(Number(btn.dataset.grade));
  });
  els.reviewCard.querySelectorAll('.review-speak').forEach((btn) => btn.addEventListener('click', () => {
    const entry = state.review?.current;
    if (entry) speakerPress(btn, cardSay(state.cardIndex.get(entry.key).card));
  }));
  [els.reviewSpell, els.reviewSpellBack].forEach((btn) => btn.addEventListener('click', (e) => {
    e.stopPropagation(); // not a tap on the card
    const entry = state.review?.current;
    if (entry) speakSpelling(state.cardIndex.get(entry.key).card, [els.reviewSpell, els.reviewSpellBack], { onStep: lightOnCard(recallThaiShown()) });
  }));
  // Tapping the card turns it, as on Flashcards: to the answer first (as Show does), then either way.
  els.reviewCard.addEventListener('click', (e) => {
    const r = state.review;
    if (!r || e.target.closest('button')) return;
    if (r.flipped && tapCardBack([els.reviewBackThai, els.reviewTranslit, els.reviewMain], e, state.cardIndex.get(r.current?.key)?.card)) return; // the word dialog
    if (!r.flipped && tapCardThai(recallThaiShown(), e, state.cardIndex.get(r.current?.key)?.card)) return; // the Thai: not a turn
    if (!r.revealed) revealAnswer();
    else turnReviewCard();
  });

  document.addEventListener('keydown', (e) => {
    if (state.moving && state.confirm) { // the lists dialog over the confirm (its Change): Esc closes it first
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMoveWords();
      }
      return;
    }
    if (state.confirm) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeConfirm(false);
      }
      return; // Enter / Space act on the focused button
    }
    if (syncOpen) { // the sync key's dialog, over Settings: Escape back to Settings
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSync();
      }
      return; // typing in its box, Enter on its buttons
    }
    if (state.moving) { // over One by one too (its Change)
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMoveWords();
      }
      return;
    }
    if (phraseSort && !wordPop) { // Vocabulary's One by one (a word opened over it: the word's keys)
      handlePhraseSortKey(e);
      return;
    }
    if (state.pickerOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDeckPicker();
      }
      return;
    }
    if (!els.toneDeckMenu.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        toggleToneDecks(false);
        els.toneDeckButton.focus();
      }
      return;
    }
    if (!els.alphaSetMenu.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        toggleAlphaSets(false);
        els.deckButton.focus();
      }
      return;
    }
    if (state.moreOpen) { // before Settings: the list can be open over it
      const items = moreRows();
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMore(true);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        items[(i + step + items.length) % items.length].focus();
      }
      return;
    }
    if (state.settingsOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (els.settingsModal.classList.contains('in-cat')) closeSettingsCat(); // a section: back to the list
        else closeSettings();
      }
      return;
    }
    if (wordPop) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWordPop();
      } else if (e.key === 'Backspace' && wordPop.back.length) {
        e.preventDefault();
        popBack();
      }
      return;
    }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (state.view === 'time') { // ← → move Explore's clock 5 minutes; 1–4 answer Quiz's question
      if (timePage() === 'quiz') {
        if (/^[1-4]$/.test(e.key)) answerTime(+e.key - 1);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepTime(e.key === 'ArrowLeft' ? -5 : 5);
      }
      return;
    }
    if (state.view === 'vocab') {
      handleVocabKey(e);
      return;
    }
    if (state.view === 'typing') {
      handleTypingKey(e);
      return;
    }
    if (state.view === 'classifiers') {
      handleClfKey(e);
      return;
    }
    if (state.view === 'tones') {
      handleToneKey(e);
      return;
    }
    if (state.view === 'reading') {
      handleStoryPracticeKey(e);
      return;
    }
    if (state.view === 'home' || state.view === 'dictionary' || state.view === 'alphabet') return; // Flashcards' and Topics' keys
    if (state.view === 'flashcards' && state.orderMode === 'review') {
      handleReviewKey(e);
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      flipCard();
    } else if (e.key === 'p' || e.key === 'P') {
      const c = currentCard();
      if (c) speak(cardSay(c));
    } else if (e.key === 'ArrowRight') {
      goNext();
    } else if (e.key === 'ArrowLeft') {
      goPrev();
    } else if (e.key === 'r' || e.key === 'R') {
      goRandom();
    }
  });

  if ('speechSynthesis' in window) {
    pickVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      pickVoices();
      if (state.view === 'home' && setupPending()) renderSetup(); // the voice step says whether there's a Thai voice
    };
  }

  bindSettings();
}

// ---------- install & offline ----------
// sw.js caches the app files, and saves each audio clip as it's fetched (audio-store.js,
// IndexedDB). Here: Settings → Update (install), Settings → Audio → Offline audio
// ("Download all audio"), and keeping the saved clips in step with the manifest.

const PUBLIC_URL = 'https://wjsrobertson.github.io/thai/';
const AVG_CLIP_KB = 9.8;               // for the size estimate; 156 MB / 16k clips on 2026-10-07
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPadOS reports as a Mac
let installPrompt = null; // Chrome/Android's deferred install prompt; Safari has none

// Resolves a second after the page's load event: work that can wait (the audio queue) stays out
// of the way while the app opens.
const launched = new Promise((resolve) => {
  const go = () => setTimeout(resolve, 1000);
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
});

// Settings → About → Launch time (when the page arrived, was first drawn and was ready, with
// performance.mark('app-ready') and index.html's first frame) went on 2026-12-03, the user's call.

// Offline audio. `have` is the saved clips' file names (ClipStore.keys()). They're read only when
// needed (Settings → Audio open, a sync after the clip list changed, "Download all audio") and then
// kept up to date as clips are saved and deleted here; `reading` is that read while it's under way.
// (That mattered more when the clips were in Cache Storage, where reading the names took seconds on
// an iPhone.) done/total/failed count a "Download all audio" run.
const offline = { running: false, done: 0, total: 0, failed: 0, have: null, reading: null, used: null, error: false };

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  renderInstall();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  renderInstall();
});

function registerServiceWorker() {
  renderUpdateRow(); // Settings → Update → Updates: its line, with or without a worker
  if (!('serviceWorker' in navigator)) return; // also absent over plain http on a LAN address
  // The app opens from the saved copy; sw.js checks for a new version in the background and
  // says so when it has stored one with new code or looks, and a reload then shows it. New cards
  // and stories alone come without a word, at the next launch.
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'update-ready') showUpdateBar(e.data.to);
  });
  // Back in the foreground, look again (2026-12-03, the user's request): a home-screen app on an iPhone
  // mostly resumes rather than relaunches, so the bar waited for iOS to close it. At most every 2 minutes
  // (a look revalidates the ~80 app files, mostly 304s), and not once a new version is waiting. A new
  // sw.js is looked for too, as a launch does.
  let lastUpdateLook = Date.now(); // the launch's own look (sw.js, on the page's load)
  document.addEventListener('visibilitychange', () => {
    const worker = navigator.serviceWorker.controller;
    if (document.visibilityState !== 'visible' || !worker || updateReady || !els.updateBar.hidden) return;
    if (Date.now() - lastUpdateLook < UPDATE_LOOK_MS) return;
    lastUpdateLook = Date.now();
    navigator.serviceWorker.getRegistration().then((reg) => reg?.update()).catch(() => {});
    worker.postMessage({ type: 'refresh' });
  });
  els.updateReload.addEventListener('click', () => location.reload());
  els.updateCheck.addEventListener('click', checkForUpdate);
  els.updateReset.addEventListener('click', resetAppFiles);
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker failed:', e));
}

// Settings → Update → Updates (in App till 2026-12-08; 2026-11-27, the user's request: a push could take a long time to reach the
// phone, even after restarting the app). The line says which version this is (the saved app.js's
// date: the server's Last-Modified, a deploy's time on GitHub Pages); Check for updates asks the
// server now. A new sw.js installs and takes over by itself (registration.update); otherwise the
// worker compares the files and stores a new set at once (sw.js 'check-update'). Either way the
// button then says Restart now, which reloads into it.
let updateReady = false;
const UPDATE_LOOK_MS = 2 * 60 * 1000;
// Which version is running (2026-11-29): asked of the worker in charge, its own cache's app.js. It read
// the first learnthai-shell- cache the browser listed, which could be an older one's, so the date could
// stay put while updates were reported. A failed install (sw.js notes it) is said too, with Reset.
const fmtStamp = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function askWorker(message, ms = 3000) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.resolve(null);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => resolve(e.data || null);
    worker.postMessage(message, [channel.port2]);
    setTimeout(() => resolve(null), ms);
  });
}
// The running version's date: the saved copy's app.js, as the worker first says it (at launch). Asked
// later it could be a newer copy's (2026-12-03): a version is stored while the old one runs, and every
// deploy restamps every file, cards-only ones too.
let runningStamp = null;
async function appVersionText() {
  const v = await askWorker({ type: 'version' });
  updateFailed = !!v?.failed;
  els.updateReset.hidden = !updateFailed;
  // The number is the running code's own (version.js, bumped by each commit: 2026-12-01, the user's
  // request), so it says what's on screen, whatever the worker holds; the date is the saved copy's.
  const parts = [];
  runningStamp ??= (v?.modified && Date.parse(v.modified)) || null;
  const stamp = runningStamp;
  parts.push(`This is version ${APP_VERSION}${stamp ? `, from ${fmtStamp(stamp)}` : ''}.`);
  if (v?.failed) parts.push(`The last update couldn't be saved on this device (${v.failed.error.split(':')[0]}). Reset app files fetches it afresh; your progress, lists and audio stay.`);
  return parts.join(' ');
}
let updateFailed = false;

// The new-version bar (2026-12-03, the user's request: "mention current version / date and new version /
// date"): New and Current, each its number and date; just "A new version is ready." if the worker didn't
// say which (an older sw.js).
function showUpdateBar(to) {
  const line = (version, stamp) => [version, stamp && fmtStamp(stamp)].filter(Boolean).join(' · ');
  const known = !!to?.version;
  if (known) {
    els.updateNew.textContent = line(to.version, to.modified && Date.parse(to.modified));
    els.updateCurrent.textContent = line(APP_VERSION, runningStamp);
  }
  els.updateVersions.hidden = !known; // the heading always, over them (2026-12-07)
  els.updateBar.hidden = false;
  // Its height, for the toast above it (styles.css): it grows with Text size.
  document.documentElement.style.setProperty('--update-h', `${els.updateBar.offsetHeight}px`);
}

// Reset app files (2026-11-29): the worker unregistered and its saved files deleted, then a reload from
// the network, which installs the latest afresh. Progress, lists and settings (localStorage) and the
// saved audio (IndexedDB) aren't touched.
async function resetAppFiles() {
  els.updateReset.disabled = els.updateCheck.disabled = true;
  els.updateHelp.textContent = 'Resetting…';
  try {
    for (const reg of await navigator.serviceWorker.getRegistrations()) await reg.unregister();
    for (const key of await caches.keys()) if (key.startsWith('learnthai-shell-') || key === 'learnthai-meta') await caches.delete(key);
  } catch { /* reload anyway */ }
  location.reload();
}

async function renderUpdateRow() {
  if (!('serviceWorker' in navigator)) {
    els.updateHelp.textContent = "Updates come when the page is loaded: there's no saved copy here.";
    els.updateCheck.hidden = true;
    return;
  }
  els.updateHelp.textContent = await appVersionText();
  buttonLabel(els.updateCheck, updateReady ? 'Restart now' : 'Check for updates', updateReady ? 'restart' : 'refresh');
}

async function checkForUpdate() {
  if (updateReady) {
    location.reload();
    return;
  }
  // Nothing in the row changes size (2026-12-03, the user's report: "the text disappears and the page
  // jumps"): Checking… is on the button (the row's width, so its size holds), the version line under it
  // stays, and how it went is a toast. It was the line's text: "Checking…", then the outcome before it.
  els.updateCheck.disabled = true;
  buttonLabel(els.updateCheck, 'Checking…');
  let status = 'offline';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const swBefore = reg?.active?.scriptURL && reg.active;
    await reg?.update(); // a new sw.js: it installs, stores the new files and takes over
    if (reg?.installing || reg?.waiting) {
      // "Updated" only once it has taken over (2026-11-29): it said so after 20 s whether or not, and an
      // install that failed every time left the iPhone on an old version, told it had a new one.
      const tookOver = await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true });
        setTimeout(() => resolve(false), 30000);
      });
      status = tookOver ? 'updated' : 'failed';
    } else if (navigator.serviceWorker.controller) {
      status = await new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = (e) => resolve(e.data?.status || 'offline');
        navigator.serviceWorker.controller.postMessage({ type: 'check-update' }, [channel.port2]);
        setTimeout(() => resolve('offline'), 30000);
      });
    }
    if (swBefore && reg.active && reg.active !== swBefore) status = 'updated';
  } catch {
    status = 'offline';
  }
  updateReady = status === 'updated';
  if (updateReady) els.updateBar.hidden = true; // the button says it
  els.updateCheck.disabled = false;
  await renderUpdateRow(); // the button: Restart now if one came
  toast({
    current: '✓ You have the latest version.',
    updated: '✓ A new version is downloaded: restart to use it.',
    // version.json is new but a file isn't yet (2026-12-03): GitHub Pages' CDN still switching over.
    publishing: 'A new version is on its way. Try again in a minute.',
    failed: "A new version is out, but it couldn't be installed on this device.",
    offline: "Couldn't reach the server. Check the connection and try again.",
  }[status], { ms: 3500, tone: status === 'current' || status === 'updated' ? 'good' : '' });
  if (status === 'failed') els.updateReset.hidden = false;
}

function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function renderInstall() {
  els.installActions.hidden = !installPrompt || IS_IOS;
  els.installHelp.textContent =
    isInstalled() ? 'Installed: running as an app.' :
    !window.isSecureContext ? `Installing needs HTTPS. Open ${PUBLIC_URL} instead.` :
    IS_IOS ? 'Tap Share (□↑), then "Add to Home Screen". It then opens full-screen, like an app.' :
    installPrompt ? 'Adds Learn Thai to your home screen or app list.' :
    "Use your browser's menu to install it, if your browser supports that.";
}

function allAudioFiles() {
  return [...new Set([...Object.values(sampleFiles.th), ...Object.values(sampleFiles.en), ...Object.values(sampleFiles.sp)])];
}

// Read the saved clips' file names afresh (one read at a time; callers share it), then redraw
// Settings → Offline audio and remember the count for next time.
function readSavedAudio() {
  offline.reading ??= (async () => {
    try {
      offline.have = new Set(await ClipStore.keys());
      offline.error = false;
    } catch (e) {
      console.warn('Reading the saved audio failed:', e);
      offline.error = true;
      offline.have ??= new Set();
    } finally {
      offline.reading = null;
    }
    rememberSavedCount();
    renderOffline();
    return offline.have;
  })();
  return offline.reading;
}

// The saved file names: as last read and kept up to date, or the read under way.
const savedAudio = () => offline.reading || (offline.have ? Promise.resolve(offline.have) : readSavedAudio());

const savedCount = () => allAudioFiles().filter((f) => offline.have.has(f)).length;

// The count is kept in prefs too, so after a restart Settings shows it straight away (marked
// "checking") instead of waiting for the read.
function rememberSavedCount() {
  if (!offline.have || offline.reading || !allAudioFiles().length) return;
  const n = savedCount();
  if (getPreferences().offlineSaved !== n) setPreferences({ offlineSaved: n });
}

const mb = (bytes) => Math.round(bytes / 1e6).toLocaleString();

// Settings → Audio → Offline audio. Draws at once from what's known, so it's never blank: "X of Y
// clips saved" leads in every state. Until this visit's read finishes, X is the last count,
// marked "checking".
function renderOffline() {
  if (!('serviceWorker' in navigator)) {
    els.offlineHelp.textContent = `Offline audio needs HTTPS. Open ${PUBLIC_URL} instead.`;
    els.offlineProgress.hidden = true;
    els.offlineDownload.parentElement.hidden = true;
    return;
  }
  // The count needs a read of the saved clips: only while it's on screen.
  if (!offline.have && !offline.reading && state.settingsOpen && els.offlineHelp.closest('details')?.open) readSavedAudio();
  const n = (x) => x.toLocaleString();
  const total = offline.running ? offline.total : allAudioFiles().length;
  const known = offline.running ? offline.done != null : offline.have && !offline.reading;
  const done = offline.running ? offline.done : known ? savedCount() : getPreferences().offlineSaved ?? null;
  const complete = total > 0 && done === total; // the buttons trust the remembered count too
  // The browser's storage figure is only asked for between downloads, and lags behind a delete.
  const used = done && !offline.running ? offline.used : null;
  if (!offline.running) {
    // The storage figure fills in when the browser answers.
    navigator.storage?.estimate?.().then((e) => {
      if (e?.usage && e.usage !== offline.used) {
        offline.used = e.usage;
        renderOffline();
      }
    }).catch(() => {});
  }

  let text;
  if (!total) text = 'Loading…';
  else if (done == null) text = offline.running ? `Checking which of the ${n(total)} clips are already saved…` : `Checking which of the ${n(total)} clips are saved…`;
  else {
    text = `${n(done)} of ${n(total)} clips saved${used ? ` (${mb(used)} MB)` : ''}${known ? '.' : ', checking…'}`;
    if (offline.running) text += ' Downloading: keep the app open until it finishes.';
    else if (known && complete) text += ` Everything is saved for offline use.${getSettings().offlineAudio ? ' Clips for new cards download automatically.' : ''}`;
    else if (known) text += ` Everything is about ${mb(total * AVG_CLIP_KB * 1000)} MB, best on Wi-Fi. Each topic's audio is saved anyway when you open it.`;
    if (offline.failed && !offline.running) text += ` ${n(offline.failed)} failed: check your connection and try again.`;
  }
  if (offline.error && !offline.running) text += " Couldn't read the saved audio.";
  els.offlineHelp.textContent = text;
  els.offlineProgress.hidden = !offline.running;
  els.offlineProgress.value = total && done ? done / total : 0;
  els.offlineDownload.hidden = complete && !offline.running;
  buttonLabel(els.offlineDownload, offline.running ? 'Stop' : done ? 'Download the rest' : 'Download all audio', offline.running ? 'stop' : 'download');
  els.offlineDelete.hidden = offline.running || !done;
}

// Queue every clip that isn't saved yet, behind the page's (see the audio queue). Resumable: saved
// clips are skipped, so a stopped or interrupted run picks up where it left off.
async function downloadAllAudio() {
  if (offline.running || !('serviceWorker' in navigator)) return;
  const files = allAudioFiles();
  // Show it's started straight away: finding what's already saved can take a few seconds.
  Object.assign(offline, { running: true, done: null, total: files.length, failed: 0 });
  renderOffline();
  const have = await savedAudio();
  if (!offline.running) return; // stopped while checking
  const todo = files.filter((f) => !have.has(f));
  offline.done = files.length - todo.length;
  renderOffline();
  if (todo.length) queueBulkAudio(todo);
  else finishDownloadAll();
}

function stopDownloadAll() {
  dropBulkAudio();
  offline.running = false;
  rememberSavedCount();
  renderOffline();
}

function finishDownloadAll() {
  offline.running = false;
  // Everything saved: later launches can skip checking, until the clip list changes.
  const files = allAudioFiles();
  if (offline.done === files.length) setPreferences({ audioComplete: audioListSignature(files) });
  rememberSavedCount();
  renderOffline();
}

// A fingerprint of the manifest's clip list (FNV-1a), so a launch can tell nothing has changed.
function audioListSignature(files) {
  let h = 0x811c9dc5;
  for (const f of files) for (let i = 0; i < f.length; i++) h = Math.imul(h ^ f.charCodeAt(i), 16777619);
  return `${files.length}:${(h >>> 0).toString(36)}`;
}

// A few seconds after launch: drop saved clips that no card uses any more (edited or removed
// cards), then, if the user chose to download everything, fetch clips for new cards. Both need a
// read of the saved clips, so they're skipped when the clip list hasn't changed since they last ran
// (prefs.audioPruned / audioComplete hold its signature).
async function syncOfflineAudio() {
  if (!('serviceWorker' in navigator)) return;
  // Clips used to be kept in Cache Storage. sw.js deletes that cache when it updates, but the old
  // service worker's last fetches can recreate it (seen in Chromium), so it's deleted here once.
  if (!getPreferences().oldAudioCacheGone && 'caches' in window) {
    try {
      await caches.delete('learnthai-audio');
      setPreferences({ oldAudioCacheGone: true });
    } catch (e) {
      console.warn('Deleting the old audio cache failed:', e);
    }
  }
  const files = allAudioFiles();
  if (!files.length) return; // the manifest didn't load: don't prune everything
  const sig = audioListSignature(files);
  const prefs = getPreferences();
  const download = getSettings().offlineAudio && prefs.audioComplete !== sig;
  if (prefs.audioPruned === sig && !download) return;
  const wanted = new Set(files);
  const have = await savedAudio();
  const stale = [...have].filter((f) => !wanted.has(f));
  if (stale.length) {
    await ClipStore.delete(stale); // one transaction
    for (const f of stale) have.delete(f);
  }
  setPreferences({ audioPruned: sig });
  rememberSavedCount();
  renderOffline();
  if (download) downloadAllAudio();
}

// ---------- backup (Settings → Sync & Backup) ----------
// Export and Load since 2026-10-07; since 2026-12-03 (docs/backup.md, the user: "forward and backwards
// compatible for any changes we make") the file is backup.js's: sections, each versioned, read by any
// version later or earlier, and a load merges into what's here (or replaces it) after a preview. What
// was here before a load is kept in IndexedDB for 30 days: Undo the last load.

// This device: an id made the first time it's needed, so each device's days stay apart when merged
// (backup.js combinedDaily), and a name for the file and the preview.
function deviceId() {
  const prefs = getPreferences();
  if (prefs.deviceId) return prefs.deviceId;
  const id = 'd-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
  setPreferences({ deviceId: id });
  return id;
}
function deviceName() {
  const ua = navigator.userAgent;
  return /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad'
    : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac'
      : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'browser';
}
// What other devices call this one, in the preview and Sync's row: the browser too off the iPhone and
// iPad, so two browsers on one computer (the user tests sync between them) can be told apart.
function deviceLabel() {
  const name = deviceName();
  if (name === 'iPhone' || name === 'iPad') return name;
  const ua = navigator.userAgent;
  const browser = /Firefox\//.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return browser ? `${browser} on ${name}` : name;
}
// The settings migrations' names (SETTINGS_MIGRATIONS): taking a file's settings brings its list of
// those with them, so the ones it hasn't had run on the next start; the store's own stay as they are.
function backupContext() {
  return Backup.makeContext({
    decks: state.decks, history: cardHistory, deviceId: deviceId(), deviceName: deviceLabel(), app: APP_VERSION,
    isPhrase: (key) => keyKind(key) === 'phrases', settingsMigrations: SETTINGS_MIGRATIONS.map(([name]) => name),
  });
}

async function exportBackup() {
  const ctx = backupContext();
  const backup = Backup.exportFrom(loadStore(), ctx);
  const day = backup.exported.slice(0, 10);
  const name = `learnthai-${day}-${deviceName().toLowerCase()}.json`;
  const file = new File([JSON.stringify(backup, null, 1)], name, { type: 'application/json' });
  const done = () => { setPreferences({ lastExport: Date.now() }); renderBackupRow(); };
  // iPhone: the share sheet ("Save to Files"); a download link can just open the file there.
  if (IS_IOS && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Learn Thai backup' });
      done();
    } catch (e) {
      if (e.name !== 'AbortError') toast("Couldn't share the backup");
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  done();
  toast(`Saved ${name}`);
}

// The preview: where the file's from, and what merging it would change here (a dry run).
function backupPreview(read, report) {
  const f = read.file;
  const when = f.exported ? new Date(f.exported).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'an unknown date';
  const lines = [`${f.device?.name ? `From ${f.device.name}, ${when}` : `A backup from ${when}`}${f.app ? ` (version ${f.app})` : ''}.`];
  const it = report.items;
  const cards = it.newer + it.older + it.added + it.same;
  if (cards) {
    const parts = [it.newer && `${fmtCount(it.newer)} newer than here`, it.added && `${fmtCount(it.added)} new here`, it.older && `${fmtCount(it.older)} older (kept as they are here)`].filter(Boolean);
    lines.push(`Progress on ${plural(cards, 'card')}${parts.length ? `: ${parts.join(', ')}` : ', the same as here'}.`);
  }
  const lists = report.words.added + report.stories.added + report.clfs.added;
  const changed = report.words.changed + report.stories.changed + report.clfs.changed;
  if (lists || changed) lines.push([lists && `${plural(lists, 'list')} new`, changed && `${plural(changed, 'list')} with changes`].filter(Boolean).join(', ') + '.');
  if (report.known.added + report.known.newer) lines.push(`Vocabulary: ${plural(report.known.added + report.known.newer, 'answer')} to add or update.`);
  if (it.held) lines.push(`${plural(it.held, 'card')} this version doesn't have: kept for later.`);
  if (report.held.length || read.notes.includes('newer')) lines.push('Parts from a newer version: kept for later, and saved again in your exports.');
  lines.push('Merge keeps everything here and adds what the file has. Replace makes this device a copy of the file.');
  return lines.join('\n');
}

async function loadBackup(file) {
  const read = Backup.readFile(await file.text());
  if (!read.ok) {
    toast("That file isn't a Learn Thai backup");
    return;
  }
  const ctx = backupContext();
  const store = loadStore();
  const { report } = Backup.mergeInto(store, read, ctx, { mode: 'merge' });
  const answer = await confirmDialog({
    title: 'Load this backup?',
    message: backupPreview(read, report),
    confirmLabel: 'Merge',
    alt: { label: 'Replace' },
    check: { label: 'Also take its settings', checked: false },
  });
  if (!answer.choice) return;
  const mode = answer.choice === 'alt' ? 'replace' : 'merge';
  if (mode === 'replace') {
    const ok = await confirmDialog({
      title: 'Replace this device?',
      message: `This device's progress, lists and Vocabulary answers (${backupSummary(store)}) give way to the file's. You can undo it for 30 days (Settings → Sync & Backup).`,
      confirmLabel: 'Replace',
      danger: true,
    });
    if (!ok) return;
  }
  const merged = Backup.mergeInto(store, read, ctx, { mode, takeSettings: answer.checked || mode === 'replace' });
  await safetyPut({ at: Date.now(), store });
  saveStore(merged.store);
  try { sessionStorage.setItem('learnthai:toast', mode === 'replace' ? 'Backup loaded in place of what was here' : 'Backup merged'); } catch { /* no toast then */ }
  location.reload();
}

// A line about a store, for the Replace confirm: lists and progress (from 2026-10-07).
function backupSummary(store) {
  const keys = new Set(Object.keys(store.items || {}).map((k) => splitItemKey(k)[0]));
  const alpha = [...keys].filter((k) => k.startsWith('abc:')).length;
  const studied = keys.size - alpha;
  const progress = `progress on ${studied}` + (alpha ? ` and ${alpha} from the Alphabet` : '');
  const n = (store.lists || []).filter((l) => l.kind !== 'phrases').length;
  const phrases = (store.lists || []).length - n;
  const known = Object.values(store.known || {}).filter((k) => k === 1).length;
  const stories = (store.storyLists || []).length;
  return `${plural(n, 'list')}` + (phrases ? `, ${plural(phrases, 'phrase list')}` : '')
    + (stories ? `, ${plural(stories, 'story list')}` : '') + `, ${progress}` + (known ? `, ${plural(known, 'word')} known` : '');
}

// What was here before the last load, in IndexedDB (a store can be megabytes; localStorage holds
// the live one), for 30 days.
const SAFETY_DAYS = 30;
function safetyDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('learnthai-safety', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copies');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function safetyCall(mode, fn) {
  try {
    const db = await safetyDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('copies', mode);
      const req = fn(tx.objectStore('copies'));
      tx.oncomplete = () => { db.close(); resolve(req?.result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  } catch (e) {
    console.warn('The safety copy failed:', e);
    return undefined;
  }
}
const safetyPut = (copy) => safetyCall('readwrite', (os) => os.put(copy, 'before-load'));
const safetyGet = () => safetyCall('readonly', (os) => os.get('before-load'));
const safetyClear = () => safetyCall('readwrite', (os) => os.delete('before-load'));

async function undoLastLoad() {
  const copy = await safetyGet();
  if (!copy?.store) return renderBackupRow();
  const when = new Date(copy.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const ok = await confirmDialog({
    title: 'Undo the last load?',
    message: `This device goes back to how it was before the backup was loaded on ${when}. Anything done since is lost.`,
    confirmLabel: 'Undo the load',
    danger: true,
  });
  if (!ok) return;
  saveStore(copy.store);
  await safetyClear();
  try { sessionStorage.setItem('learnthai:toast', 'Back to how it was before the load'); } catch { /* no toast then */ }
  location.reload();
}

// The Backup row: when this device last exported, and Undo while there's a copy to go back to.
async function renderBackupRow() {
  const last = getPreferences().lastExport;
  els.backupLast.hidden = !last;
  if (last) {
    const days = Math.floor((Date.now() - last) / DAY);
    els.backupLast.textContent = `Last exported ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}.`;
  }
  const copy = await safetyGet();
  const fresh = copy?.at && Date.now() - copy.at < SAFETY_DAYS * DAY;
  if (copy && !fresh) safetyClear();
  els.backupUndo.hidden = !fresh;
}

// ---------- the sync key (Settings → Sync, 2026-12-03; in App till the user's call the same day; docs/backup.md "The sync key") ----------
// Experimental: six words (sync.js) made on one device and given to another, by QR code or typed.
// Kept in prefs, which stay with the device: never in a backup file. Sync itself comes later; the
// check code shows two devices hold the same key. The camera (getUserMedia) only while scanning;
// BarcodeDetector reads the code where the browser has it, vendor/jsQR.js elsewhere (Safari, Firefox).
let syncOpen = null; // the dialog while open: { mode: 'show' | 'join', lastFocus, stream, timer }
const syncKey = () => getPreferences().syncKey || null; // { words, check, made }

// What's on screen is "our code" and linking (the user's calls the same day: keys and check codes kept
// out of sight, the words to a minimum). The check code stays in prefs, for tests. Once linked, the row
// says when it last synced and with what (prefs.syncSeen, by device), and has Sync now.
function renderSyncRow() {
  const p = getPreferences();
  els.syncStatus.hidden = !p.syncLinked;
  if (!p.syncLinked) return;
  // Each device by name, newest first; two of a name (two iPhones) as "iPhone ×2".
  const counts = new Map();
  for (const d of Object.values(p.syncSeen || {}).sort((a, b) => b.at - a.at)) counts.set(d.name, (counts.get(d.name) || 0) + 1);
  const names = [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name));
  const with_ = names.length ? ` with ${names.join(', ')}` : '';
  // The line keeps its last result while a sync runs, and only the button says so, at one width: the
  // line swapping to "Syncing…" and back made the row jump (2026-12-03, the user's report).
  els.syncStatusText.textContent = p.syncFailed ? "Couldn't reach the sync servers."
    : p.syncAt ? `Synced ${agoText(p.syncAt)}${with_}.` : 'Not synced yet.';
  buttonLabel(els.syncNow, syncState.busy ? 'Syncing…' : 'Sync now');
  els.syncNow.disabled = !!syncState.busy;
}
const agoText = (t) => {
  const m = Math.floor((Date.now() - t) / MINUTE);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 24 * 60 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / (24 * 60))} days ago`;
};

// Every device has a code of its own, made quietly once the app has opened (the user's call: "the app
// should generate one automatically … user should not need to generate one"); another's scanned in
// replaces it. One run at a time, as Show our code may ask while the first is still making it.
let syncKeyMaking = null;
function ensureSyncKey() {
  if (syncKey()) return Promise.resolve(syncKey());
  syncKeyMaking ||= (async () => {
    const words = Sync.makeWords(await Sync.loadWordlist());
    const check = await Sync.checkCode(words);
    if (!syncKey()) setPreferences({ syncKey: { words, check, made: Date.now() } }); // unless one was scanned in meanwhile
    return syncKey();
  })().finally(() => { syncKeyMaking = null; });
  return syncKeyMaking;
}

// Show our code: this device's (made now if the quiet run hasn't yet).
async function showSyncCode() {
  try {
    await ensureSyncKey();
  } catch (e) {
    console.error(e);
    toast("Couldn't make a code");
    return;
  }
  openSync('show');
}

function openSync(mode) {
  syncOpen = { mode, lastFocus: document.activeElement };
  const k = syncKey();
  els.syncShowPane.hidden = mode !== 'show';
  els.syncJoinPane.hidden = mode !== 'join';
  if (mode === 'show') {
    els.syncTitle.textContent = 'Link a device';
    els.syncWords.textContent = k.words.join(' ');
    // Watched while it's open: the other device, once it's scanned this, shows up within seconds. And
    // "here" posted, so the other can tell it has the right code before it sends anything.
    setPreferences({ syncShown: Date.now() });
    syncKeys().then(async (keys) => Nostr.publishAll([await Nostr.hereEvent(deviceId(), deviceLabel(), keys)])).catch((e) => console.warn('No "here" sent:', e));
    const seen = Object.keys(getPreferences().syncSeen || {}).length;
    syncOpen.poll = setInterval(async () => {
      await syncNow();
      const p = getPreferences();
      if (syncOpen?.mode !== 'show' || Object.keys(p.syncSeen || {}).length <= seen) return;
      const newest = Object.values(p.syncSeen).sort((a, b) => b.at - a.at)[0];
      closeSync();
      toast(`Linked with ${newest.name}`, { tone: 'good' });
    }, 4000);
    els.syncQr.replaceChildren();
    drawQr(Sync.keyText(k.words));
  } else {
    els.syncTitle.textContent = 'Scan another code';
    els.syncInput.value = '';
    els.syncInputNote.textContent = '';
    // iOS sets a field's text 3px further in from each side than its padding says, and that can't be
    // undone, so the layer that underlines a wrong word moves in the same (the known workaround).
    els.syncMirror.style.paddingInline = IS_IOS ? '15px' : '';
    checkTypedKey();
    els.syncScanNote.hidden = true;
    els.syncUse.disabled = true;
    els.syncCamera.hidden = true;
    els.syncScan.hidden = false;
  }
  els.syncModal.hidden = false;
  setModalOpen(true);
  (mode === 'join' ? els.syncScan : els.syncModal.querySelector('.modal-close')).focus({ preventScroll: true });
}

function closeSync() {
  const o = syncOpen;
  if (!o) return;
  stopScan();
  clearInterval(o.poll);
  syncOpen = null;
  els.syncModal.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])')); // Settings, under it
  o.lastFocus?.focus?.({ preventScroll: true });
}

// The QR code as SVG, its colours the theme's QR tokens (black on white in every theme).
async function drawQr(text) {
  const { default: qrcode } = await import('./vendor/qrcode.mjs');
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const q = 4; // the quiet zone round it, in modules, as the standard asks
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q},${r + q}h1v1h-1z`;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n + 2 * q} ${n + 2 * q}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'A code to scan on the other device');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const paper = document.createElementNS(ns, 'rect');
  paper.setAttribute('class', 'qr-paper');
  paper.setAttribute('width', '100%');
  paper.setAttribute('height', '100%');
  const ink = document.createElementNS(ns, 'path');
  ink.setAttribute('class', 'qr-ink');
  ink.setAttribute('d', d);
  svg.append(paper, ink);
  if (syncOpen?.mode === 'show') els.syncQr.replaceChildren(svg);
}

// What's typed (2026-12-03, the user: "no need to tell the user a is spelled wrong - they haven't even
// typed a word yet", autocomplete "rather than the annoying warning", a red squiggle "so long as nothing
// jumps"). The word at the caret, while it's being typed, is wrong only once no word in the list starts
// so; the rest, once they aren't whole words. A wrong one gets a wavy line (the layer over the field),
// and no note. The words the one at the caret could become are offered in the row under the field,
// in place of the note, as many as fit; tapping one puts it in, and a space after it.
function typedWord() {
  const input = els.syncInput;
  if (document.activeElement !== input || input.selectionStart !== input.selectionEnd) return null;
  const at = input.selectionEnd;
  return Sync.wordSpans(input.value).find((w) => w.start <= at && at <= w.end) || null;
}

async function checkTypedKey() {
  const list = await Sync.loadWordlist();
  const input = els.syncInput;
  if (/[\r\n]/.test(input.value)) { // pasted lines: one line of words
    const at = input.selectionEnd;
    input.value = input.value.replace(/\r\n?|\n/g, ' ');
    input.setSelectionRange(at, at);
  }
  const text = input.value;
  const { words, ok } = Sync.readWords(text, list);
  const typing = typedWord();
  const could = typing ? Sync.wordsStarting(typing.word, list) : [];
  const bad = Sync.wordSpans(text).filter((w) => !list.set.has(w.word) && !(typing && w.start === typing.start && could.length));
  const parts = [];
  let from = 0;
  for (const w of bad) {
    parts.push(text.slice(from, w.start), popEl('span', 'sync-bad', text.slice(w.start, w.end)));
    from = w.end;
  }
  els.syncMirror.replaceChildren(...parts, text.slice(from));
  els.syncMirror.scrollTop = input.scrollTop;

  // Offered: what the word could become, unless it's whole already (no word starts another).
  const offer = could.length && !(could.length === 1 && could[0] === typing.word) ? could.slice(0, 3) : [];
  els.syncSuggest.replaceChildren(...offer.map((w) => Object.assign(popEl('button', '', w), { type: 'button' })));
  els.syncSuggest.hidden = !offer.length;
  while (els.syncSuggest.children.length > 1 && els.syncSuggest.scrollWidth > els.syncSuggest.clientWidth) els.syncSuggest.lastElementChild.remove();
  els.syncInputNote.hidden = !!offer.length;
  els.syncUse.disabled = !ok;
  els.syncInputNote.textContent = words.length > Sync.KEY_WORDS ? 'Six words only.'
    : !ok && words.length && words.length < Sync.KEY_WORDS ? `${words.length} of six words.` : '';
}

// A word offered, in place of the one at the caret, then a space (none after the sixth), the caret
// after it and the keyboard still up.
function takeSuggestion(word) {
  const input = els.syncInput;
  const typing = typedWord();
  if (!typing) return;
  const before = input.value.slice(0, typing.start);
  const after = input.value.slice(typing.end);
  const last = Sync.wordSpans(before + word + after).length >= Sync.KEY_WORDS && !after.trim();
  const space = last || /^\s/.test(after) ? '' : ' ';
  input.value = before + word + space + after;
  const at = (before + word + space).length + (space ? 0 : after.match(/^\s*/)[0].length);
  input.focus({ preventScroll: true });
  input.setSelectionRange(at, at);
  checkTypedKey();
}

// Link: this device takes the code typed or scanned, once it's found another device under it: the
// "here" a device posts while showing its code, or a linked device's snapshot (2026-12-03, the user's
// call). So a slip that still makes six good words links to nothing and sends nothing. Which device's
// code two share doesn't matter (each sends all it has and merges the other's), so taking another's
// needs no asking.
async function useTypedKey() {
  const list = await Sync.loadWordlist();
  const { words, ok } = Sync.readWords(els.syncInput.value, list);
  if (!ok) return;
  els.syncUse.disabled = true;
  els.syncInputNote.textContent = 'Looking for the other device…';
  let found;
  try {
    const keys = await Nostr.keysFrom(words);
    const { events, reached } = await Nostr.fetchAll(keys);
    if (!reached) throw new Error('no relay answered');
    found = await Nostr.othersFrom(events, keys, await keys.tag(deviceId()));
  } catch (e) {
    console.warn('Linking failed:', e);
    if (syncOpen?.mode === 'join') {
      els.syncInputNote.textContent = "Couldn't reach the sync servers. Try again.";
      els.syncUse.disabled = false;
    }
    return;
  }
  if (syncOpen?.mode !== 'join') return; // closed while it looked
  if (!found.length) {
    els.syncInputNote.textContent = 'No device found. Is the other one showing its code?'; // two lines at most, in the row's height (2026-12-03)
    els.syncUse.disabled = false;
    return;
  }
  if (syncKey()?.words.join(' ') !== words.join(' ')) {
    // Linked under the old code: a note there for the others to follow, so the group moves as one.
    if (syncLinked() && syncKey()) {
      try {
        const old = await syncKeys();
        await Nostr.publishAll([await Nostr.movedEvent(deviceId(), deviceLabel(), words, old)]);
      } catch (e) {
        console.warn('No moved note left:', e);
      }
    }
    setPreferences({ syncKey: { words, check: await Sync.checkCode(words), made: Date.now() }, syncSeen: {}, syncPushed: null });
  }
  setPreferences({ syncLinked: true });
  closeSync();
  renderSyncRow();
  toast(`Linked with ${found[0].name}`, { tone: 'good' });
  syncNow({ manual: true });
  // The other device sends its own once it sees this one's (within seconds, while its code is shown):
  // look again shortly, rather than in a few minutes.
  for (const wait of [12, 30, 60]) setTimeout(() => syncNow(), wait * 1000);
}

function scanNote(text) {
  els.syncScanNote.hidden = !text;
  els.syncScanNote.textContent = text || '';
}

async function startScan() {
  const typeInstead = (why) => {
    scanNote(`${why} Type the six words instead.`);
    els.syncInput.focus();
  };
  if (!navigator.mediaDevices?.getUserMedia) return typeInstead('No camera here.');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch (e) {
    return typeInstead(e.name === 'NotAllowedError' ? 'No camera access.' : 'No camera found.');
  }
  if (!syncOpen || syncOpen.mode !== 'join') { // closed while the browser asked
    stream.getTracks().forEach((t) => t.stop());
    return;
  }
  syncOpen.stream = stream;
  els.syncVideo.srcObject = stream;
  els.syncCamera.hidden = false;
  els.syncScan.hidden = true;
  scanNote('Point it at the code on the other device.');
  await els.syncVideo.play().catch(() => {});
  let read;
  try {
    read = await qrReader();
  } catch {
    stopScan();
    return typeInstead("The camera didn't start.");
  }
  const list = await Sync.loadWordlist();
  const tick = async () => {
    if (!syncOpen?.stream) return;
    const text = await read(els.syncVideo).catch(() => null);
    if (!syncOpen?.stream) return;
    if (text) {
      const r = Sync.readWords(text, list);
      if (r.ok) {
        stopScan('Got it.');
        els.syncInput.value = r.words.join(' ');
        checkTypedKey();
        els.syncUse.focus();
        return;
      }
      scanNote("That's a different kind of code.");
    }
    syncOpen.timer = setTimeout(tick, 200);
  };
  tick();
}

// A function from a video frame to a QR code's text (or null): the browser's own reader, or jsQR.
async function qrReader() {
  if ('BarcodeDetector' in window) {
    try {
      if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        const detector = new BarcodeDetector({ formats: ['qr_code'] });
        return async (video) => (await detector.detect(video))[0]?.rawValue || null;
      }
    } catch { /* jsQR, then */ }
  }
  if (!window.jsQR) {
    await new Promise((resolve, reject) => {
      const tag = Object.assign(document.createElement('script'), { src: 'vendor/jsQR.js', onload: resolve, onerror: reject });
      document.head.append(tag);
    });
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    const scale = Math.min(1, 640 / Math.max(w, h)); // smaller frames read faster, and a key's code is coarse
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data || null;
  };
}

// The camera off, and the Scan button back. `note` says why, if anything.
function stopScan(note = '') {
  const o = syncOpen;
  if (!o) return;
  clearTimeout(o.timer);
  o.stream?.getTracks().forEach((t) => t.stop());
  o.stream = null;
  els.syncVideo.srcObject = null;
  els.syncCamera.hidden = true;
  els.syncScan.hidden = false;
  if (note) scanNote(note);
}

// ---------- sync (Settings → Sync, 2026-12-03; docs/backup.md "Sync"; nostr.js) ----------
// Each linked device publishes its whole state, encrypted, to a few public Nostr relays, and merges in
// the others' (backup.js: safe in any order and to repeat). No progress goes out until devices are
// linked: this one scanned another's code and found a device under it, or another's state turned up
// under ours (prefs.syncLinked). Till then a device that has shown its code (prefs.syncShown, when)
// only posts "here" while showing it, and looks for a day. Settings stay each device's own.
// prefs: syncAt (last sync), syncFailed, syncSeen (each other device: { name, at }), syncPushed (what
// was sent last, so an unchanged state isn't sent again).
const SYNC_EVERY = 3 * MINUTE;
const syncState = { busy: null, keys: null, keysFor: '' };
const syncLinked = () => !!getPreferences().syncLinked;

// On launch: sync if linked, or look if this device showed its code within the day (after that it
// stops looking: the user's call, 2026-12-03). The timer runs from launch, so a device linked later in
// the session syncs on it too.
const SYNC_LOOK_FOR = DAY;
function startSyncing() {
  setInterval(() => { if (!document.hidden && syncLinked()) syncNow(); }, SYNC_EVERY);
  const p = getPreferences();
  const looking = typeof p.syncShown === 'number' && Date.now() - p.syncShown < SYNC_LOOK_FOR;
  if (syncKey() && (p.syncLinked || looking)) syncNow();
}

async function syncKeys() {
  const k = syncKey();
  if (!k) return null;
  const id = k.words.join(' ');
  if (syncState.keysFor !== id) {
    syncState.keys = await Nostr.keysFrom(k.words);
    syncState.keysFor = id;
  }
  return syncState.keys;
}

// One sync: fetch and merge the others', then send this device's if linked and changed. One at a time;
// a second call waits on the first.
function syncNow({ manual = false } = {}) {
  if (syncState.busy) return syncState.busy;
  syncState.busy = (async () => {
    renderSyncRow();
    try {
      await runSync(manual);
    } catch (e) {
      console.warn('Sync failed:', e);
      setPreferences({ syncFailed: Date.now() });
      if (manual) toast("Couldn't sync");
    }
  })().finally(() => {
    syncState.busy = null;
    renderSyncRow();
  });
  return syncState.busy;
}

async function runSync(manual, moved = false) {
  const keys = await syncKeys();
  if (!keys) return;
  const ctx = backupContext();
  const mine = await keys.tag(ctx.deviceId);
  const { events, reached } = await Nostr.fetchAll(keys);
  if (!reached) {
    setPreferences({ syncFailed: Date.now() });
    if (manual) toast("Couldn't reach the sync servers");
    return;
  }
  // Another device moved the group to a new code since this one joined its code: follow it, and sync
  // there. Only a move after joining counts, so two moving at once can't send a third back and forth.
  const k = syncKey();
  const move = (await Nostr.movesFrom(events, keys, mine)).filter((m) => m.at > (k.made || 0)).sort((a, b) => b.at - a.at)[0];
  if (move && !moved && move.words.join(' ') !== k.words.join(' ') && Sync.readWords(move.words.join(' '), await Sync.loadWordlist()).ok) {
    setPreferences({ syncKey: { words: move.words, check: await Sync.checkCode(move.words), made: Date.now() }, syncSeen: {}, syncPushed: null });
    toast(`Sync moved to a new code with ${move.name}`, { tone: 'good' });
    return runSync(manual, true);
  }
  const snaps = await Nostr.snapshotsFrom(events, keys, mine);
  // Merged in one go, with no wait between reading the store and saving it, so nothing done meanwhile
  // is lost.
  const before = loadStore();
  let store = before;
  const seen = { ...(getPreferences().syncSeen || {}) };
  const names = [];
  for (const snap of snaps) {
    const read = Backup.readFile(snap.text);
    if (!read.ok || read.file.device?.id === ctx.deviceId) continue;
    store = Backup.mergeInto(store, read, ctx).store;
    const name = read.file.device?.name || 'another device';
    seen[snap.base] = { name, at: snap.at };
    names.push(name);
  }
  const changed = store !== before && JSON.stringify(store) !== JSON.stringify(before);
  if (changed) {
    store.prefs = loadStore().prefs; // prefs aren't merged: this device's, as they are
    saveStore(store);
    afterSyncMerge();
  }
  const linked = getPreferences().syncLinked || snaps.length > 0;
  setPreferences({ syncSeen: seen, syncLinked: linked });
  renderSyncRow();
  // This device's state, if linked and changed since it was last sent (or asked for).
  if (linked) {
    const file = Backup.exportFrom(loadStore(), ctx);
    const text = JSON.stringify(file);
    const sig = await sha256Hex(JSON.stringify(file.sections));
    if (manual || sig !== getPreferences().syncPushed) {
      const took = await Nostr.publishAll(await Nostr.snapshotEvents(text, ctx.deviceId, keys));
      if (took) setPreferences({ syncPushed: sig });
      else if (manual) toast("Couldn't send to the sync servers");
    }
  }
  setPreferences({ syncAt: Date.now(), syncFailed: null });
  if (changed && (manual || state.view === 'home')) toast(`Synced from ${[...new Set(names)].join(', ')}`, { tone: 'good' });
}

const sha256Hex = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

// What's on screen from the store, brought up to date after a merge: the lists' caches, Home's
// progress, the page's list. A card mid-question is left as it is (its next card sees the new state).
function afterSyncMerge() {
  scopeCache.clear();
  if (state.view === 'home' && !setupPending()) renderProgress();
  if (state.view === 'wordlist') renderWordlist();
  renderDeckButton();
  vocabListsChanged();
}

// ---------- boot ----------

async function init() {
  decorateButtons(); // Settings' buttons get their icons (data-icon) before anything sets a label
  noteFirstRun(); // first: before anything else writes to the store
  migrateSettings(); // first, so a moved default (the text size, 2026-10-18) shows on this load
  applyTextSize(); // before anything renders, so the text never jumps size
  applyTheme();
  applyThaiFont();
  applyDevFeatures();
  applyLayout();
  applyMute();
  try {
    [allDecks, sampleFiles] = await Promise.all([loadDecks(), loadAudioManifest(), loadCardHistory()]);
    sayText = new Map(allDecks.flatMap((d) => d.cards.filter((c) => c.say).map((c) => [c.thai, c.say])));
    topicsApplied = [...(getSettings().hiddenTopics || [])].sort().join(',');
    state.decks = shownDecks(allDecks, getSettings().hiddenTopics || []);
    buildAlphabet();
    buildCardIndex();
  } catch (e) {
    els.thai.textContent = '⚠';
    els.english.textContent = 'Could not load the topics (data/decks.json). Are you serving over http://?';
    console.error(e);
    return;
  }

  bindEvents();

  migrateLeitnerToItems();
  followCardHistory(); // every start: what's saved under a card's old key moves to its key now
  launched.then(() => ensureSyncKey().catch((e) => console.warn('No sync code made this time:', e))); // Settings → Sync's code, made quietly
  launched.then(startSyncing); // linked (or a code shown): sync now and every few minutes
  migrateLists(); // after the history, which fixes the old words in Cards it's made from
  migratePhraseLists(); // phrases out of word lists (2026-11-22)

  const prefs = getPreferences();
  // 2026-10-06: Wordlists' "Show first" moved from the page (prefs.primaryCol) to Settings.
  if (prefs.primaryCol === 'english' && !('wordlistFirst' in (loadStore().settings || {}))) {
    setSettings({ wordlistFirst: 'english' });
  }
  // Migrate legacy values: 'list' → 'practice', 'shuffle' → 'practice', 'learn' → 'test'.
  const legacy = { list: 'practice', shuffle: 'practice', learn: 'test' };
  const incoming = legacy[prefs.orderMode] || prefs.orderMode;
  if (ORDER_MODES.includes(incoming)) {
    state.orderMode = incoming;
  }
  els.orderButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.order === state.orderMode ? 'true' : 'false');
  });
  els.stage.dataset.order = state.orderMode;
  if (['en-th', 'th-en', 'listen'].includes(prefs.direction)) {
    state.direction = prefs.direction;
  }
  if (prefs.dictLang === 'en') state.dictLang = 'en';
  els.directionButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.direction === state.direction ? 'true' : 'false');
  });

  // Words, Phrases and Stories each start on their saved choice, in the one last shown.
  state.kindScopes = startScopes(prefs);
  state.kind = STUDY_KINDS.includes(prefs.kind) ? prefs.kind : 'words';
  state.section = state.kind;
  els.stage.dataset.section = state.kind;
  // The app opens on the home page. View first, so selectDeck's renderCard() knows the card isn't on screen.
  setView('home');
  const start = state.kindScopes[state.kind];
  if (start) {
    selectDeck(start);
  }
  renderToday(); // again, now the current deck is known

  registerServiceWorker();
  // A message carried over a reload (loading a backup reloads the app).
  try {
    const msg = sessionStorage.getItem('learnthai:toast');
    if (msg) {
      sessionStorage.removeItem('learnthai:toast');
      toast(msg, { tone: 'good' });
    }
  } catch { /* storage blocked */ }
  // Audio housekeeping waits until the app has opened (the topic's preload waits for `launched`).
  setTimeout(syncOfflineAudio, 3000);
}

init();
