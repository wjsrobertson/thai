// Every button and key joined to what it does (bindEvents).
import { goAlphaPage } from './alphabet-learn.js';
import { alphaQuizTimer, handleAlphaQuizKey, nextAlphaQuestion, onAlphaQuiz, toggleAlphaQuizMenu } from './alphabet-quiz.js';
import { alphaListNow, onAlphabet, onTones, openAddLetters, ownSection, setAlphaLayout } from './alphabet.js';
import { pickVoices, speak, speakerPress, speakSpelling, stopAudio } from './audio.js';
import { bindBackForward } from './back-forward.js';
import {
  currentCard, fitCardText, flipCard, goNext, goPrev, goRandom, renderAutoBadges, setDirection, setOrderMode, setTypingFrom,
} from './cards.js';
import { bindClf, handleClfKey, openClfPicker } from './classifiers.js';
import { cardSay } from './data.js';
import { answerDate, bindDateSwipe, dateCard, dateQuizDir, nextDateQuestion, setDate, stepMonth, todayParts } from './date-page.js';
import { bindProgress } from './day-log.js';
import { renderDictionary, setDictLang } from './dictionary.js';
import { dragGrammarTile, goGrammarPage, handleGrammarKey, onGrammar, toggleGrammarMenu } from './grammar-page.js';
import { leaveLesson } from './lessons.js';
import {
  addingFrom, closeMoveWords, doneAdding, kindNoun, listScopeId, openAddWords, setInTarget, targetList, targetName, targetWords,
  toastAdded, toastRemoved,
} from './lists.js';
import { closeMore, goTo, markMore, moreRows, nudgeTopEdge, nudgingTop, openMore, pageNow, pickMore, setView } from './nav.js';
import {
  goNumberPage, handleNumberKey, nextNumberQuestion, numberCard, numberPage, numberQuizDir, numberQuizSet, numberTimer,
} from './numbers-page.js';
import { bindYesNoSwipe, closePhraseSort, handlePhraseSortKey, openMoveItems, openRemoveItems, openSelectInto, phraseSort } from './one-by-one.js';
import { closeDeckPicker, openDeckPicker, pickPickerTab, renderDeckPicker } from './picker.js';
import { gradeCurrent, handleReviewKey, revealAnswer, turnReviewCard } from './recall.js';
import { bindRowSwipes } from './row-swipe.js';
import { currentScope, scopeKind } from './scopes.js';
import {
  bindSettings, closeSettings, closeSettingsCat, markSettingsScrolled, openSettings, renderMenuSettings, resetAllProgress, resetSettings,
  startOver,
} from './settings.js';
import { renderSetup, setupPending, stepSetup } from './setup.js';
import { setupSpeaking } from './speaking.js';
import { els, state } from './state.js';
import { getPreferences, setPreferences } from './store.js';
import { applyReaderToggles, keepStoryPlace, pauseReadStories, readStories, renderReadingList, runStoryId, stopReadStories, storyRunOn } from './stories.js';
import { buildDrag, goStoryPage, handleStoryPracticeKey, holdPracticeNext, nextChev, storyPage } from './story-practice.js';
import { goStudyLearn } from './study-learn.js';
import { closeSync, syncOpen } from './sync-page.js';
import { bindListDrag } from './list-folders.js';
import { bindTileDrag } from './tile-drag.js';
import { leaveTrySet } from './try-next.js';
import {
  answerTime, bindTimeSwipe, goTimePage, nextTimeQuestion, renderTimeSection, stepTime, timeCard, timeKind, timePage, timeQuizDir,
} from './time-page.js';
import { cardThaiShown, lightOnCard, recallThaiShown, tapCardBack, tapCardThai } from './tone-view.js';
import {
  goTonePage, handleToneKey, nextToneQuestion, toggleToneDecks, toneMidIcon, toneMidPress, toneSpeakerPress, toneStepTimer,
} from './tones-page.js';
import {
  fitDialogKeyboard, fitTypeKeyboard, holdStill, holdTop, onTypeInput, onTypeKey, onTypeSubmit, setHeldY, typeThaiKey, typingOnPhone,
} from './type-mode.js';
import { handleTypingKey, onTyInput, openTypingWord, setTypingPage } from './typing-page.js';
import { closeConfirm, confirmDialog, holdToast, keyboardField, PHONE_LAYOUT, SCROLL_BEHAVIOR, speakerIcon, syncKeyboardUp, toast, TOUCH_SCREEN } from './ui.js';
import { bindVocab, handleVocabKey, leaveVocabRun, resetVocab } from './vocab.js';
import { bindDialogSwipe, bindPageSwipe, bindSettingsSwipe, bindSheetSwipe, closeWordPop, hideWordPop, popBack, showWordPop, wordPop } from './word-dialog.js';
import { renderWordlist, stopReadAloud, toggleReadAloud, WORD_PAGE } from './wordlist.js';
import { bindWritePad } from './write.js';

// ---------- wiring ----------

// The tab, or the pinned row's page, you're on tapped again goes to the page's top, as an iPhone's apps do (2026-12-28, the
// user's pick). Not when the tap is for closing something over the page (More, Settings, a dialog, which a tap on the
// bars closes on pointerdown): the page is left where it was.
function bindTapToTop() {
  let covered = false;
  document.addEventListener('pointerdown', () => {
    covered = state.moreOpen || !!document.querySelector('.modal:not([hidden])');
  }, true);
  document.addEventListener('click', (e) => {
    const over = covered || state.moreOpen || state.settingsOpen;
    covered = false;
    const b = e.target.closest?.('.tabs [data-view], .page-switch [role=radio]');
    if (!b || over) return;
    if (b.dataset.view ? b.dataset.view !== pageNow() : b.getAttribute('aria-checked') !== 'true') return;
    setTimeout(() => { if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: SCROLL_BEHAVIOR() }); }); // after its own handler
  }, true);
}

export function bindEvents() {
  bindTapToTop();
  bindBackForward();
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
      if (t.dataset.view === pageNow()) return; // already there: to its top (bindTapToTop)
      goTo(t.dataset.view);
    });
  });
  // Study's Topics | Cards | Reading.
  els.studyPageButtons.forEach((b) => b.addEventListener('click', () => {
    const page = b.dataset.studyPage;
    closeMore();
    if (state.settingsOpen) closeSettings();
    if (page === state.view && !ownSection()) return;
    // Learn is a long page of its own: to it where it was left, off it to the other's top (2026-12-20).
    const offLearn = state.view === 'learn';
    if (offLearn) leaveLesson();
    if (page === 'learn') goStudyLearn();
    else setView(page);
    if (offLearn) window.scrollTo(0, 0);
  }));

  // Stories' Read | Listen | Build (2026-12-01).
  els.storyPageButtons.forEach((b) => b.addEventListener('click', () => {
    closeMore();
    if (state.settingsOpen) closeSettings();
    if (b.dataset.storyPage !== storyPage() || state.view !== 'reading') goStoryPage(b.dataset.storyPage);
  }));

  document.getElementById('read-aloud').addEventListener('click', toggleReadAloud);
  // The ✕ in every search box (.search-clear; shown by styles.css once there's text): empties it as typing would. The
  // keyboard stays up if it was, and doesn't come up if it wasn't: clearing is often to see the list again.
  document.querySelectorAll('.search-clear').forEach((b) => {
    const input = b.previousElementSibling;
    b.addEventListener('mousedown', (e) => e.preventDefault()); // the box keeps its focus
    b.addEventListener('click', () => {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      if (!TOUCH_SCREEN) input.focus();
    });
  });
  let dictTyping = null;
  els.dictSearch.addEventListener('input', () => {
    clearTimeout(dictTyping);
    dictTyping = setTimeout(() => {
      state.dictQuery = els.dictSearch.value;
      renderDictionary();
      window.scrollTo(0, 0); // the box is pinned, so it can be typed in or cleared from far down the old results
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
    state.dictLetter = null;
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
  els.listBack.addEventListener('click', leaveTrySet);
  els.deckButton.addEventListener('click', () => (onTones() ? null : onGrammar() ? toggleGrammarMenu() : onAlphaQuiz() ? toggleAlphaQuizMenu() : state.view === 'typing' ? openDeckPicker({ typing: true }) : state.view === 'classifiers' || (state.view === 'flashcards' && state.section === 'classifiers') ? openClfPicker() : onAlphabet() ? openDeckPicker({ letters: true }) : openDeckPicker({ addTo: addingFrom() ? state.addingTo : null })));
  document.addEventListener('click', (e) => {
    if (!els.toneDeckMenu.hidden && !e.target.closest('#tone-deck-menu, #tone-deck-button')) toggleToneDecks(false);
    if (!els.grammarMenu.hidden && !e.target.closest('#grammar-menu, #deck-button')) toggleGrammarMenu(false);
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
    if (state.settingsOpen) renderMenuSettings(); // and Home's row in Custom's list
    if (state.view === 'reading') renderReadingList(); // a topic's buttons move between the bar and the list
  });
  // On a phone the pinned top rows take the page's colour once it scrolls under them (mobile.css);
  // Settings scrolls in its own box, under its search.
  const markScrolled = () => { if (!nudgingTop) document.documentElement.classList.toggle('scrolled', window.scrollY > 0); };
  window.addEventListener('scroll', markScrolled, { passive: true });
  markScrolled();
  nudgeTopEdge(); // the page the app opens on (see goTo)
  els.settingsSection.addEventListener('scroll', markSettingsScrolled, { passive: true });
  // A tap on the tab bar, left uncovered by the word dialog on a phone (the pinned row was too till 2027-01-01), closes it and
  // then does what it does (on pointerdown, before a tapped search box takes the focus). Time's row
  // too (2026-10-25, the user's report: Quiz tapped with Explore's time in the dialog left it open).
  for (const bar of document.querySelectorAll('.tabs, .section-bar, .dict-top, .time-top, .vocab-top, .page-top')) {
    bar.addEventListener('pointerdown', () => { if (wordPop) hideWordPop(); }, { capture: true });
    // Check new words' dialog likewise (2026-11-30): the tab bar or the stories' ‹ Done under it.
    bar.addEventListener('pointerdown', () => { if (state.vocabRun?.dialog) leaveVocabRun(); }, { capture: true });
    // One by one too, wherever it was opened (2026-12-24, the user's call): it stayed open over the next page. What was
    // answered is kept, as by ✕; a Vocabulary list's dialog doesn't come back, as the tap is for somewhere else.
    bar.addEventListener('pointerdown', () => {
      if (!phraseSort) return;
      phraseSort.vocabList = null;
      closePhraseSort();
    }, { capture: true });
    // The picker too, now the bars show round it (2026-12-24): nothing chosen, as by ✕.
    bar.addEventListener('pointerdown', () => { if (state.pickerOpen) closeDeckPicker(); }, { capture: true });
  }

  bindWritePad();
  // Tones: Learn | Cards | Read | Listen, and the quizzes' buttons.
  els.tonePageButtons.forEach((b) => b.addEventListener('click', () => goTonePage(b.dataset.tonePage)));
  els.grammarPageButtons.forEach((b) => b.addEventListener('click', () => goGrammarPage(b.dataset.grammarPage)));
  setupSpeaking();
  els.tlPlay.append(speakerIcon());
  els.tlPlay.addEventListener('click', toneSpeakerPress);
  els.tlMid.append(toneMidIcon());
  els.tlMid.addEventListener('click', toneMidPress);
  // A press in the card or on an answer, once answered, holds the move to the next word (answerTone).
  const holdToneNext = () => { if (state.toneQuiz?.picked != null) clearTimeout(toneStepTimer); };
  [els.tlPlay.closest('.tl-q'), els.tlAnswers].forEach((el) => el.addEventListener('pointerdown', holdToneNext));
  bindTileDrag(els.storyPractice, buildDrag);
  bindTileDrag(els.grammarQuiz, dragGrammarTile);
  els.storyPractice.addEventListener('pointerdown', (e) => { if (e.target.closest('.sp-card')) holdPracticeNext(); }); // practiceAutoNext
  els.tlNext.append(nextChev());
  els.tlNext.addEventListener('click', () => nextToneQuestion());
  // The Alphabet's Quiz, the same frame (2026-12-19).
  els.aqPlay.append(speakerIcon());
  els.aqPlay.addEventListener('click', () => speakerPress(els.aqPlay, els.aqPlay.dataset.say));
  const holdAlphaNext = () => { if (state.alphaQuiz?.picked != null) clearTimeout(alphaQuizTimer); };
  [els.aqPlay.closest('.tl-q'), els.aqAnswers].forEach((el) => el.addEventListener('pointerdown', holdAlphaNext));
  els.aqNext.append(nextChev());
  els.aqNext.addEventListener('click', () => nextAlphaQuestion());
  // The Alphabet: Learn | Letters | Cards | Write, and the grid's class colours.
  els.alphaPageButtons.forEach((b) => b.addEventListener('click', () => goAlphaPage(b.dataset.alphaPage)));
  for (const b of els.alphaLayout.children) b.addEventListener('click', () => setAlphaLayout(b.dataset.alphaLayout)); // Letters' Blocks | List
  els.settingsModal.addEventListener('click', (e) => {
    if (e.target.dataset.close !== undefined) closeSettings();
  });
  [[els.readerTranslit, 'readerTranslit'], [els.readerEnglish, 'readerEnglish'], [els.readerSpaces, 'readerSpaces']].forEach(([btn, key]) => {
    btn.addEventListener('click', () => {
      setPreferences({ [key]: !getPreferences()[key] });
      keepStoryPlace(applyReaderToggles); // in the story's dialog (2026-11-22), which stays open; it closed the old word pop-up, as the lines moved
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

  // Numbers (renderNumbers).
  els.numberPageButtons.forEach((b) => b.addEventListener('click', () => { if (b.dataset.numberPage !== numberPage()) goNumberPage(b.dataset.numberPage); }));
  els.numberDirButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.numberDir === numberQuizDir()) return;
    setPreferences({ numberQuizDir: b.dataset.numberDir });
    nextNumberQuestion();
  }));
  els.numberSetButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.numberSet === numberQuizSet()) return;
    setPreferences({ numberQuizSet: b.dataset.numberSet });
    nextNumberQuestion();
  }));
  for (const play of [els.nuPlay, els.nuQPlay]) {
    play.append(speakerIcon());
    play.addEventListener('click', () => { clearTimeout(numberTimer); speakerPress(play, play.dataset.say); });
  }
  [els.nuTh, els.nuTr, els.nuEn].forEach((el) => el.addEventListener('click', () => showWordPop(null, numberCard())));
  els.nuNext.addEventListener('click', nextNumberQuestion);
  // Time's clock (renderTime).
  bindTimeSwipe();
  els.timePrev.addEventListener('click', () => stepTime(-5));
  els.timeNext.addEventListener('click', () => stepTime(5));
  els.timePageButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.timePage !== timePage()) goTimePage(b.dataset.timePage);
  }));
  els.timeDirButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.timeDir === timeQuizDir()) return;
    setPreferences({ timeQuizDir: b.dataset.timeDir });
    nextTimeQuestion();
  }));
  els.timeKindButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.timeKind === timeKind()) return;
    stopAudio();
    setPreferences({ timeKind: b.dataset.timeKind });
    renderTimeSection();
  }));
  bindDateSwipe();
  els.datePrev.addEventListener('click', () => stepMonth(-1));
  els.dateToday.addEventListener('click', () => { const t = todayParts(); setDate(t.y, t.m, t.d, { say: true }); });
  els.dateNext.addEventListener('click', () => stepMonth(1));
  els.dateDirButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.dateDir === dateQuizDir()) return;
    setPreferences({ dateQuizDir: b.dataset.dateDir });
    nextDateQuestion();
  }));
  els.dateQPlay.append(speakerIcon());
  els.dateQPlay.addEventListener('click', () => speakerPress(els.dateQPlay, els.dateQPlay.dataset.say));
  [els.dateTh, els.dateTr, els.dateEn].forEach((el) => el.addEventListener('click', () => showWordPop(null, dateCard())));
  els.datePlay.append(speakerIcon());
  els.datePlay.addEventListener('click', () => speakerPress(els.datePlay, els.datePlay.dataset.say));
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
    setTypingFrom(Math.max(window.visualViewport?.height ?? 0, document.documentElement.clientHeight));
    setHeldY(0);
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
    setHeldY(0);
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
    setHeldY(window.scrollY);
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
    if (keyboardField) syncKeyboardUp(keyboardField);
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
    if (state.section === 'alphabet' && alphaListNow()) return openAddLetters(alphaListNow().id);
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
  bindPageSwipe();
  bindListDrag();
  bindSheetSwipe(els.deckPicker, closeDeckPicker);
  bindSheetSwipe(els.settingsModal, closeSettings);
  bindSheetSwipe(els.moveModal, closeMoveWords);
  bindRowSwipes();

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
    if ((e.altKey || e.metaKey) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return; // the browser's back and forward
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
    if (!els.grammarMenu.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        toggleGrammarMenu(false);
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
    if (state.view === 'time') { // ← → move Explore's clock 5 minutes (Date's: a day); 1–4 answer Quiz's question
      if (timePage() === 'learn') return;
      if (timeKind() === 'date') {
        if (timePage() === 'quiz') { if (/^[1-4]$/.test(e.key)) answerDate(+e.key - 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const { y, m, d } = state.date || todayParts();
          setDate(y, m, d + (e.key === 'ArrowLeft' ? -1 : 1), { say: true });
        }
        return;
      }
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
    if (state.view === 'numbers') {
      handleNumberKey(e);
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
    if (state.view === 'grammar') {
      handleGrammarKey(e);
      return;
    }
    if (state.view === 'tones') {
      handleToneKey(e);
      return;
    }
    if (onAlphaQuiz()) {
      handleAlphaQuizKey(e);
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
