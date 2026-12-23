"""Cards: the card on screen goes with you from Browse to Recognition, Recall and Type, each keeping its own stream
(2026-12-23). Clicks the real mode buttons in every section that has Cards, and a list of one and of two words.
Needs tools/debug_serve.py on :8770.
  python3 tools/probes/mode_card.py"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_head.py')).read()
head = src.split("    def fit(")[0].replace('9421', '9542').replace('learnthai-gr', 'learnthai-mc').replace('localhost:8765', 'localhost:8770')
sys.argv[1:] = ['390x664']
EXPR = r'''(async () => {
  const out = []; let bad = 0, n = 0;
  const ok = (what, pass, more = '') => { n++; if (!pass) { bad++; out.push('FAIL ' + what + ' ' + more); } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f) => { for (let i = 0; i < 60 && !f(); i++) await wait(50); return f(); };
  const key = () => (state.orderMode === 'review' ? state.review?.current?.key : currentCard()?.key);
  const btn = (m) => [...els.orderButtons].find((b) => b.dataset.order === m);
  const click = (m) => btn(m).click();
  const drawn = () => { // the card drawn is the one the mode is on (Thai → English: its front is the Thai)
    const c = state.orderMode === 'review' ? state.cardIndex.get(key()).card : currentCard();
    const el = state.orderMode === 'review' ? els.reviewPrompt : els.thai;
    return el.getClientRects().length > 0 && el.textContent.trim() === String(c.front || c.thai).trim();
  };
  const own = () => JSON.stringify([state.queue, state.pos]);
  setSettings({ muted: true });

  async function section(name, dirs) {
    setView('flashcards', { section: name });
    if (!await until(() => state.section === name && state.view === 'flashcards' && state.queue.length > 5)) { ok(name + ' opens', false, state.view + ' ' + state.queue.length); return; }
    for (const dir of dirs) {
      if (!sectionHasDirection(name, dir)) continue;
      setDirection(dir);
      const at = `${name} ${dir}`;
      const modes = ORDER_MODES.filter((m) => sectionHasMode(name, m));
      // Every way across, moving on in each first, so there's always another card to bring.
      for (let round = 0; round < 2; round++) for (const a of modes) for (const b of modes) {
        if (a === b) continue;
        click(a);
        if (a === 'practice') goNext(); else if (a === 'review') { revealAnswer(); gradeCurrent(3); } else advance();
        const was = key(); click(b);
        ok(`${at} ${a} → ${b}`, was && key() === was, `${was} / ${key()}`);
        if (dir === 'th-en') ok(`${at} ${a} → ${b} drawn`, drawn(), key());
      }
      // Browse goes to the card in its list: its number, and › the one after.
      click('test'); advance(); let k = key(); click('practice');
      const place = state.cards.findIndex((c) => c.key === k);
      ok(at + ' Browse number', els.posBadges[0].textContent === `${place + 1} / ${state.cards.length}`, els.posBadges[0].textContent);
      goNext(); ok(at + ' Browse goes on', state.pos === (place + 1) % state.cards.length);
      // The streams: as they were if the visitor isn't answered, on from there if it is or is skipped.
      for (const m of modes.filter((x) => x === 'test' || x === 'type')) {
        click(m); advance(); const stream = own(), mine = key();
        click('practice'); goNext(); const visitor = key();
        click(m); ok(`${at} ${m} visitor`, key() === visitor && visitor !== mine);
        click('practice'); ok(`${at} ${m} kept unanswered`, JSON.stringify([state.modeSnap[m].queue, state.modeSnap[m].pos]) === stream);
        click(m); advance(); ok(`${at} ${m} skipped → own`, key() === mine, `${key()} / ${mine}`);
        click('practice'); goNext(); goNext(); while (key() === mine) goNext(); const v2 = key();
        click(m);
        if (m === 'type') answerTyped(currentCard().thai); else els.learnPills.querySelector('.learn-pill').click();
        ok(`${at} ${m} answered`, state.learnAnswers.has(v2));
        const idx = state.queue[state.pos], step = state.relearn.get(v2);
        ok(`${at} ${m} its turn gone`, state.queue.slice(state.pos + 1).filter((i) => i === idx).length + state.carry.filter((c) => c.idx === idx).length === (step ? 1 : 0));
        state.answerSeq += 1; advance(); ok(`${at} ${m} answered → own`, key() === mine, `${key()} / ${mine}`);
      }
      if (modes.includes('review')) {
        click('review'); revealAnswer(); gradeCurrent(3); const mine = key();
        click('practice'); goNext(); while (key() === mine) goNext(); const visitor = key();
        click('review'); ok(at + ' Recall visitor', key() === visitor && state.review.kept?.key === mine);
        click('practice'); ok(at + ' Recall kept unanswered', state.review.current.key === mine && !state.review.kept);
        click('review'); revealAnswer(); gradeCurrent(1); ok(at + ' Recall graded → own', key() === mine, `${key()} / ${mine}`);
        revealAnswer(); gradeCurrent(3); ok(at + ' Recall goes on', key() !== mine && !state.review.kept);
      }
    }
  }
  for (const s of ['words', 'phrases', 'alphabet', 'classifiers', 'tones', 'grammar']) {
    try { await section(s, s === 'words' ? ['th-en', 'en-th', 'listen'] : ['th-en', 'listen']); out.push(s + ' done, ' + state.queue.length); } catch (e) { bad++; out.push('FAIL ' + s + ' threw ' + e.stack); }
  }

  // Answered, then across during the pause: the pause's move doesn't move the new mode's card on.
  setView('flashcards', { section: 'words' }); setDirection('th-en'); setSettings({ learnPauseMs: 200, wrongPauseMs: 200 });
  click('test'); const a = key(); els.learnPills.querySelector('.learn-pill').click(); click('review'); await wait(400);
  ok('mid-pause to Recall', key() === a); click('test'); ok('and back', key() === a && !state.learnAnswers.size); await wait(300); ok('stays', key() === a);
  // Off the page and back: still the visitor, its own card after it.
  click('practice'); goNext(); goNext(); const v = key(); click('review'); const kept = state.review.kept?.key;
  setView('home'); setView('flashcards', { section: 'words' }); ok('page left and back', key() === v && state.review.kept?.key === kept);
  revealAnswer(); gradeCurrent(3); ok('then its own', key() === kept);
  // Your own lists, of one word and of two.
  for (const size of [1, 2]) {
    const words = resolveScope('greetings').cards.slice(0, size).map(cardKey);
    const store = loadStore(); store.lists = [...(store.lists || []), { id: 'probe' + size, name: 'Probe ' + size, words }]; saveStore(store);
    selectDeck('list:probe' + size);
    for (const m of ['test', 'review', 'type', 'practice', 'review', 'test', 'practice', 'type']) {
      const was = key(); click(m); ok(`list of ${size} → ${m}`, was && key() === was && drawn(), `${was} / ${key()}`);
      if (size === 2) { if (m === 'practice') goNext(); else if (m === 'review') { revealAnswer(); gradeCurrent(3); } else advance(); }
    }
    ok(`list of ${size} cards`, state.cards.length === size);
  }
  out.push(`${n - bad} of ${n} right; errors: ${JSON.stringify(window.__errs)}`);
  return out.join('\n');
})()'''
exec(head + r'''
    time.sleep(1)
    print(js(ws, "(async () => { try { return await __eval(" + json.dumps(EXPR) + ") } catch (e) { return 'ERR ' + e.stack } })()"))
finally: proc.terminate()
''')
