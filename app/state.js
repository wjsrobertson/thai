// What's on the page (els), the settings' defaults and the app's state. Imports nothing of the app's, so any
// module can use it as it loads.

export const els = {
  stage: document.querySelector('.stage'),
  tabs: document.querySelectorAll('.tab[data-view]'), // not the phone's More (tabMore)
  deckButton: document.getElementById('deck-button'),
  deckButtonLabel: document.getElementById('deck-button-label'),
  pageTop: document.getElementById('page-top'), // Home's and Vocabulary's top row on a phone, for back and forward (app/back-forward.js)
  pageTopName: document.getElementById('page-top-name'),
  setDevFeatures: document.getElementById('setting-dev-features'),
  listBack: document.getElementById('list-back'), // a list for now's ‹ (leaveTrySet)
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
  studyLearnSection: document.getElementById('study-learn-section'),
  studyLearn: document.getElementById('study-learn'),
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
  alphaActions: document.getElementById('alpha-actions'),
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
  tlMid: document.getElementById('tl-mid'), // Listen's word between two mid tones (toneMidPress)
  tlWave: document.getElementById('tl-wave'),
  tlTh: document.getElementById('tl-th'),
  tlTr: document.getElementById('tl-tr'),
  tlEn: document.getElementById('tl-en'),
  tlWhy: document.getElementById('tl-why'),
  tlAnswers: document.getElementById('tl-answers'),
  tlNext: document.getElementById('tl-next'),
  alphaGlyphs: document.getElementById('alpha-glyphs'),
  alphaTop: document.querySelector('.alpha-top'),
  alphaPanel: document.getElementById('alpha-panel'),
  alphaList: document.getElementById('alpha-list'),
  alphaRows: document.getElementById('alpha-rows'),
  alphaLayout: document.getElementById('alpha-layout'),
  alphaLearn: document.getElementById('alpha-learn'),
  alphaQuiz: document.getElementById('alpha-quiz'), // Quiz (renderAlphaQuiz): Tones' Read's frame
  aqModes: document.getElementById('aq-modes'),
  aqScore: document.getElementById('aq-score'),
  aqPlay: document.getElementById('aq-play'),
  aqWave: document.getElementById('aq-wave'),
  aqTh: document.getElementById('aq-th'),
  aqTr: document.getElementById('aq-tr'),
  aqEn: document.getElementById('aq-en'),
  aqWhy: document.getElementById('aq-why'),
  aqNext: document.getElementById('aq-next'),
  aqAnswers: document.getElementById('aq-answers'),
  alphaWrite: document.getElementById('alpha-write'),
  writeModeSwitch: document.getElementById('write-mode'),
  writeActions: document.querySelector('.write-actions'),
  writeCanvas: document.getElementById('write-canvas'),
  writeName: document.getElementById('write-name'),
  writeFeedback: document.getElementById('write-feedback'),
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
  numbersSection: document.getElementById('numbers-section'),
  numbersLearn: document.getElementById('numbers-learn'),
  numbersExplore: document.getElementById('numbers-explore'),
  numbersQuiz: document.getElementById('numbers-quiz'),
  numberPageButtons: document.querySelectorAll('[data-number-page]'),
  numberDirButtons: document.querySelectorAll('[data-number-dir]'),
  numberSetButtons: document.querySelectorAll('[data-number-set]'),
  nuPlaces: document.getElementById('nu-places'),
  nuTh: document.getElementById('nu-th'),
  nuTr: document.getElementById('nu-tr'),
  nuEn: document.getElementById('nu-en'),
  nuPlay: document.getElementById('nu-play'),
  nuPad: document.getElementById('nu-pad'),
  nuQPrompt: document.getElementById('nu-q-prompt'),
  nuQPlay: document.getElementById('nu-q-play'),
  nuTyped: document.getElementById('nu-typed'),
  nuQReveal: document.getElementById('nu-q-reveal'),
  nuNext: document.getElementById('nu-next'),
  nuQPad: document.getElementById('nu-q-pad'),
  nuAnswers: document.getElementById('nu-answers'),
  // Grammar (2026-12-16): Learn, Explore and Quiz; its Cards are the Flashcards page.
  grammarSection: document.getElementById('grammar-section'),
  grammarLearn: document.getElementById('grammar-learn'),
  grammarExplore: document.getElementById('grammar-explore'),
  grammarQuiz: document.getElementById('grammar-quiz'),
  grammarMenu: document.getElementById('grammar-menu'),
  grammarPageButtons: [...document.querySelectorAll('[data-grammar-page]')],
  speakingSection: document.getElementById('tones-speak'), // Tones → Speak (2026-12-15; Speaking, its own page, till then)
  spWord: document.getElementById('sk-word'),
  spThai: document.getElementById('sk-thai'),
  spTr: document.getElementById('sk-tr'),
  spEn: document.getElementById('sk-en'),
  spTone: document.getElementById('sk-tone'),
  spListen: document.getElementById('sk-listen'),
  spCanvas: document.getElementById('sk-canvas'),
  spKey: document.getElementById('sk-key'),
  spHeard: document.getElementById('sk-heard'),
  spPrev: document.getElementById('sk-prev'),
  spMic: document.getElementById('sk-mic'),
  spNext: document.getElementById('sk-next'),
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
  vocabNow: document.getElementById('vocab-now'), // the list you're on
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
  timeLearn: document.getElementById('time-learn'),
  timeExplore: document.getElementById('time-explore'),
  timeQuiz: document.getElementById('time-quiz'),
  timeDirButtons: document.querySelectorAll('[data-time-dir]'),
  timeQClock: document.getElementById('time-q-clock'),
  timeQPrompt: document.getElementById('time-q-prompt'),
  timeQPlay: document.getElementById('time-q-play'),
  timeQReveal: document.getElementById('time-q-reveal'),
  timeAnswers: document.getElementById('time-answers'),
  timeKindButtons: document.querySelectorAll('[data-time-kind]'),
  dateExplore: document.getElementById('date-explore'),
  dateCal: document.getElementById('date-cal'),
  dateCalTh: document.getElementById('date-cal-th'),
  dateCalEn: document.getElementById('date-cal-en'),
  datePrev: document.getElementById('date-prev'),
  dateNext: document.getElementById('date-next'),
  dateGrid: document.getElementById('date-grid'),
  dateTh: document.getElementById('date-th'),
  dateTr: document.getElementById('date-tr'),
  dateEn: document.getElementById('date-en'),
  datePlay: document.getElementById('date-play'),
  dateMore: document.getElementById('date-more'),
  dateToday: document.getElementById('date-today'),
  dateQuiz: document.getElementById('date-quiz'),
  dateDirButtons: document.querySelectorAll('[data-date-dir]'),
  dateQContext: document.getElementById('date-q-context'),
  dateQPrompt: document.getElementById('date-q-prompt'),
  dateQPlay: document.getElementById('date-q-play'),
  dateQReveal: document.getElementById('date-q-reveal'),
  dateAnswers: document.getElementById('date-answers'),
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
  storyActions: document.getElementById('story-actions'), // a story's Read, new words and bookmark, over its lines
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
  vocabCompoundPanel: document.getElementById('vocab-compound-panel'), // Compound words from your words (2026-12-23), whose list is the phrases'
  vocabPhrases: document.getElementById('vocab-phrases'),
  vocabPhrasesName: document.getElementById('vocab-phrases-name'),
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
  clfLearn: document.getElementById('clf-learn'),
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
  vocabFamilyPanel: document.getElementById('vocab-family-panel'), // Word families (word-family.js, 2026-12-31): its row, then its page
  vocabFamilies: document.getElementById('vocab-families'),
  vocabFamiliesDone: document.getElementById('vocab-families-done'),
  vocabFamilySearch: document.getElementById('vocab-family-search'),
  vocabFamilyHelp: document.getElementById('vocab-family-help'),
  vocabFamilyRows: document.getElementById('vocab-family-rows'),
  vocabFamilyMore: document.getElementById('vocab-family-more'),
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
  setReadStoryTitles: document.getElementById('setting-read-story-titles'),
  setMenu: document.getElementById('setting-menu'),
  menuOpen: document.getElementById('setting-menu-open'),
  menuValue: document.getElementById('setting-menu-value'),
  menuCustom: document.getElementById('menu-custom'),
  menuNote: document.getElementById('menu-note'),
  menuList: document.getElementById('menu-list'),
  menuSaid: document.getElementById('menu-said'),
  setAutoNext: document.getElementById('setting-auto-next'),
  setReadStoriesLoop: document.getElementById('setting-read-stories-loop'),
  installHelp: document.getElementById('install-help'),
  installActions: document.getElementById('install-actions'),
  installBtn: document.getElementById('install-btn'),
  offlineHelp: document.getElementById('offline-help'),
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

export const STORAGE_KEY = 'learnthai:v1';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const DEFAULT_SETTINGS = {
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
  menu: 'experienced',            // Settings → Menu: 'beginner' | 'experienced' | 'custom' (index.html's MENU); a new install is put on 'beginner' (noteFirstRun)
  menuOrder: [],                  // Custom's sections in order, the first four on the bar; kept while another is chosen
  layout: 'auto',                 // Settings → Display → Layout: 'auto' (by width) | 'mobile' | 'desktop' (applyLayout)
  spellingStyle: 'vowels',        // the spell-aloud buttons: 'vowels' (names, vowels whole) | 'letters' (names, as written) | 'school' (sounds)
  textSize: 1,                    // -2..2 steps (see TEXT_SCALES); Larger by default (0 until 2026-10-18)
  offlineAudio: false,            // user chose "Download all audio": keep every clip cached
  readRepeats: 2,                 // times Read all says each word (Settings → List; 1 until 2026-10-08)
  readPauseSec: 1.5,              // seconds of silence between words
  readSpeakEnglish: true,         // whether to speak English after Thai
  learnPauseMs: 1500,             // Recognition: pause after a right answer before the next card
  autoNext: true,                 // a quiz's next question after a right answer, after learnPauseMs (Settings → Sections → Quizzes; autoNextOn). storyAutoNext and toneAutoNext till 2026-12-20, one each for Stories and Tones
  wrongPauseMs: 4000,             // Recognition: pause after a wrong one (its own setting since 2026-10-08; 3 s at first)
  testOrder: 'random',            // Test-mode card order: 'random' | 'deck' (the deck's own order)
  wordlistFirst: 'thai',          // the Topics page's first column: 'thai' | 'english' (Settings → List)
  listOrder: 'newest',            // your lists' words: 'newest' | 'oldest' added first (Settings → List; resolveListScope)
  vocabPhraseOrder: 'topic',      // Vocabulary's Phrases and Compound words from your words: 'topic' | 'shortest' (Settings → Vocabulary)
  topicWordGaps: false,           // the Topics page: spaces between a phrase's words (Settings → List)
  // devFeatures went 2026-12-03, 12-18 and 12-31, each time nothing was behind it, and came back 2027-01-02 (the user's call)
  // for back and forward. A store's old true turns it on again.
  devFeatures: false,             // Settings → Install & Update → Dev features: work in progress shows (app/back-forward.js)
  readStoryTitles: true,          // a story's Read says its English title first (Settings → Stories)
  readStoriesLoop: true,          // a story's Read starts again when it finishes (Settings → Stories)
  writeCheck: 'normal',           // Write → From memory: how sure the model must be, 'lenient' | 'normal' | 'strict' (WRITE_CHECK)
  hiddenTopics: [],               // TOPIC_GROUPS left out of the app (Settings → Display → Topics; the setup's Slang step)
};

export const state = {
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
  number: 250,        // Numbers' Explore
  numberFresh: true,  // its next digit typed starts a new number
  numberQuiz: null,   // Numbers' Quiz: { q, dir, set, typed, options, picked, done, ok, comebacks, seq }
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
  brought: null,            // Recognition and Type: { queue, pos, own }: the card brought from another mode (bringCard)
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
  vocabFromHome: false,     // that run, or the stories' list, was opened by a link on Home: Done goes back there (setView clears it)
  vocabPhrases: null,       // Phrases from your words while its list shows: 'known' | 'short' | 'short2' (renderVocabPhrases)
  vocabPhraseShown: 50,     // and how many of it show (VOCAB_PHRASE_PAGE more with each Show more), shortest first
  vocabPhraseOf: 'phrases', // what that list is of: 'phrases', or 'words' for Compound words from your words (FROM_WORDS)
  vocabPhraseOpen: { phrases: new Set(), words: new Set() }, // by topic: the categories ('c:' + name) and topics ('t:' + id) open
  vocabPhraseShowDone: { phrases: false, words: false }, // the ones gone through one by one shown too (store.phraseChoices, wordChoices)
  clfReading: { active: false, token: 0, thai: null }, // its List's Read all (readAllClf)
  clfQuiz: null,            // its Quiz (nextClfQuestion)
  grammarSay: { way: 'plain', mood: 'yes', who: 0, act: 0 }, // Grammar → Explore's sentence
  grammarQuiz: null,        // Grammar's Quiz, the kind and chapter last on (nextGrammarQuestion)
  toneQuiz: null,           // Tones' Read or Listen, the one last on (nextToneQuestion)
  vocabStories: null,       // Stories from your words while its list shows: 'ready' | 'almost' (renderVocabStories)
  vocabFamilies: 0,         // Word families while its page shows: how many of the full list (FAMILY_PAGE more with each Show more)
  vocabFamilyAll: false,    // and whether that list shows, under Good to explore now
  vocabStoryShown: 20,      // how many of it show (VOCAB_STORY_PAGE more with each Show more)
  vocabStoryShowDone: false, // the stories already sorted shown too (store.storyChoices)
};
