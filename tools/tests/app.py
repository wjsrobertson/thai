"""What the app does, checked in a browser: tools/test.py runs these (2026-12-24). Each is a function given a way to open
the app (`open_app(size=…, theme=…, store=…)`), and runs beside the others. They check what must work whatever the page looks
like: pages open, answers are saved, dialogs close to where they were opened from. Where things sit is tools/check_layout.py's
and the probes' (tools/probes). A bug worth keeping out gets a check here, in the function it belongs to."""
import re
import json
import time

TESTS = {}


def test(f):
    TESTS[f.__name__.replace('_', '-')] = f
    return f


# A learner part-way: some cards answered, words marked known, a list of each kind.
USED = """(() => {
  const words = state.decks.filter((d) => listedTopic(d) && !d.phrases).slice(0, 4).flatMap((d) => d.cards);
  words.slice(0, 60).forEach((c, i) => gradeItem(cardKey(c), 'th-en', i % 5 ? 3 : 1, { mode: 'recall' }));
  setInTarget(words.slice(0, 12).map(cardKey), true, 'words');
  setInTarget(state.decks.find((d) => listedTopic(d) && d.phrases).cards.slice(0, 6).map(cardKey), true, 'phrases');
  const st = loadStore(); st.known ||= {}; st.knownAt ||= {};
  vocabFreq.words.slice(0, 300).forEach((w, i) => { st.known[w] = i % 6 ? 1 : 0; st.knownAt[w] = Date.now() - 1000; });
  saveStore(st); reconcileKnownNow(); return words.length; })()"""

# Every page, by how the app itself goes there.
PAGES = {
    'Home': "goTo('home')",
    **{f'{k}: {v}': f"setView('{v}', {{ section: '{k}' }})" for k in ('words', 'phrases') for v in ('wordlist', 'flashcards')},
    'Words: Learn': "goStudyLearn('words')", 'Phrases: Learn': "goStudyLearn('phrases')",
    **{f'Stories: {p}': f"goStoryPage('{p}')" for p in ('read', 'listen', 'build')},
    'Vocabulary': "goTo('vocab')", 'Dictionary': "goTo('dictionary')",
    **{f'Alphabet: {p}': f"goAlphaPage('{p}')" for p in ('learn', 'letters', 'write', 'quiz')},
    'Alphabet: cards': "setView('flashcards', { section: 'alphabet' })",
    **{f'Tones: {p}': f"goTonePage('{p}')" for p in ('learn', 'cards', 'read', 'listen', 'speak')},
    **{f'Typing: {p}': f"goTo('typing'); setTypingPage('{p}')" for p in ('keys', 'practice')},
    **{f'{k}: {p}': f"setPreferences({{ timeKind: '{k}' }}); goTimePage('{p}')" for k in ('time', 'date') for p in ('learn', 'explore', 'quiz')},
    **{f'Numbers: {p}': f"goNumberPage('{p}')" for p in ('learn', 'explore', 'quiz')},
    **{f'Classifiers: {p}': f"goClfPage('{p}')" for p in ('learn', 'explore', 'flashcards', 'quiz')},
    **{f'Grammar: {p}': f"goGrammarPage('{p}')" for p in ('learn', 'explore', 'cards', 'quiz')},
}


def every_page(a, who):
    for name, go in PAGES.items():
        a.ev(f'(async () => {{ {go}; }})()')
        a.until("!!document.querySelector('.stage').innerText.trim()", f'{name} to draw', raw=True)
        said = a.js("[...document.querySelectorAll('.stage > section, .stage > .section-bar')].filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' ')")
        a.ok(f'{name} ({who}): something on it', len(said.strip()) > 3, repr(said[:80]))
        a.ok(f'{name} ({who}): no undefined or NaN', not re.search(r'\bundefined\b|\bNaN\b|\[object', said), said[:200])
        a.clean(f'{name} ({who})')


@test
def pages_new_learner(open_app):
    with open_app() as a:
        every_page(a, 'new, phone')
        return a


@test
def pages_used(open_app):
    with open_app(theme='light') as a:
        a.ev(USED)
        every_page(a, 'used, phone')
        return a


@test
def pages_desktop(open_app):
    with open_app(size='1280x800', theme='charcoal') as a:
        a.ev(USED)
        every_page(a, 'used, desktop')
        return a


@test
def setup(open_app):
    """A first run: nowhere else till it's done, and then never again."""
    with open_app(store={'prefs': {'setupDone': False}}) as a:
        a.ok('the setup is up', a.shown('#setup-section') and not a.shown('#progress-section'))
        a.ev("goTo('words')")
        a.ok('nowhere else yet', a.ev('state.view') == 'home')
        for _ in range(12):
            if not a.ev('setupPending()'):
                break
            a.tap('#setup-next')
        a.ok('its steps end', not a.ev('setupPending()'))
        a.clean('setup')
        a.reload()
        a.ok('not again after a reload', not a.shown('#setup-section') and a.shown('#progress-section'))
        return a


@test
def cards(open_app):
    """Each mode in each direction: an answer is judged, saved under its direction, and the next card comes."""
    with open_app() as a:
        a.ev("setView('flashcards', { section: 'words' }); selectDeck('greetings')")
        item = lambda key, d: a.ev(f"getItem(itemKeyOf({key!r}, {d!r}))")
        for d in ('th-en', 'en-th', 'listen'):
            a.ev(f"setDirection('{d}')")
            # Browse: turns, and on; nothing saved.
            a.ev("setOrderMode('practice')")
            first = a.ev('currentCard().key')
            a.ev('flipCard()')
            a.ok(f'Browse {d}: it turns', a.ev('state.showingBack') and len(a.text('#card .back')) > 3)
            a.tap('#next-btn')
            a.ok(f'Browse {d}: next', a.ev('currentCard().key') != first)
            a.ok(f'Browse {d}: nothing saved', item(first, d) is None)
            # Recognition: a right answer, then a wrong one.
            a.ev("setOrderMode('test')")
            for right in (True, False):
                c = a.ev('({ key: currentCard().key, answer: answerText(currentCard(), state.direction === "en-th" ? "th" : "en") })')
                n = a.js("document.querySelectorAll('#learn-pills .learn-pill').length")
                a.ok(f'Recognition {d}: choices', n >= 2, n)
                a.js(f"[...document.querySelectorAll('#learn-pills .learn-pill')].find((b) => (b.textContent === {c['answer']!r}) === {str(right).lower()}).click()")
                a.ok(f'Recognition {d}: {"right" if right else "wrong"} is marked', a.shown('.learn-pill.correct') and a.shown('.learn-pill.wrong') != right)
                it = item(c['key'], d)
                a.ok(f'Recognition {d}: {"right" if right else "wrong"} is saved', it and it['reps'] == 1 and bool(it.get('miss')) != right, it)
                a.until(f"currentCard().key !== {c['key']!r}", 'the next card')
            # Recall: Remembered puts it days off, Forgot minutes.
            a.ev("setOrderMode('review')")
            gaps = []
            for sel in ('.grade-easy', '.grade-again'):
                key = a.until('state.review?.current?.key', 'a card to recall')
                a.ok(f'Recall {d}: no grades before it is turned', not a.shown('#review-grades'))
                a.tap('.review-flip')
                a.until("document.querySelector('#review-grades').getClientRects().length > 0", 'the grades', raw=True)
                a.tap(sel)
                it = item(key, d)
                gaps.append(it['due'] - it['last'])
                a.ok(f'Recall {d}: on to another', a.ev('state.review.current.key') != key)
            a.ok(f'Recall {d}: Remembered waits days, Forgot minutes', gaps[0] >= 864e5 > 36e5 >= gaps[1], gaps)
            # Type: in Thai → English the word is on the card, so typing it is copying, and saves nothing.
            a.ev("setOrderMode('type')")
            for right in (True, False):
                key, thai = a.ev('[currentCard().key, currentCard().thai]')
                was = item(key, d) or {}
                a.js(f"document.querySelector('#type-box').value = {(thai if right else 'ฮ')!r}; document.querySelector('#type-box').form.requestSubmit()")
                a.ok(f'Type {d}: {"right" if right else "wrong"} is marked', a.ev(f'state.learnAnswers.get({key!r})?.right') is right)
                now = item(key, d) or {}
                a.ok(f'Type {d}: {"not saved" if d == "th-en" else "saved as it was"}', [now.get(k, 0) - was.get(k, 0) for k in ('reps', 'miss')] == ([0, 0] if d == 'th-en' else [1, 0 if right else 1]), [was, now])
                a.until(f"currentCard().key !== {key!r}", 'the next card')
        a.clean('Cards')
        n = a.ev('Object.keys(loadStore().items).length')
        a.reload()
        a.ok('every answer there after a reload', n > 5 and a.ev('Object.keys(loadStore().items).length') == n, n)
        return a


@test
def notes(open_app):
    """A practice deck's note (Tone Pairs' "Falling tone. Compare …") isn't on the word anywhere else: the ordinary topic's is, if any."""
    with open_app() as a:
        # Words of your own list, their cards a practice deck's: half have an ordinary topic's note too.
        want = a.ev("""(() => { const all = [...state.cardIndex].filter(([, e]) => e.lessonNotes?.has(e.card.note) && e.card.note.includes('Compare') && !e.card.words);
          const both = all.filter(([, e]) => e.note && !e.lessonNotes.has(e.note)).slice(0, 5), bare = all.filter(([, e]) => !e.note).slice(0, 5);
          const l = createList('Mine'); setInTarget([...both, ...bare].map(([k]) => k), true);
          setView('flashcards', { section: 'words' }); selectDeck(listScopeId(l.id)); setOrderMode('practice');
          return Object.fromEntries([...both, ...bare].map(([k, e]) => [k, e.note || ''])); })()""")
        a.ok('words of both kinds', len(want) == 10 and len([n for n in want.values() if n]) == 5, want)
        said = {}
        for _ in want:
            said[a.ev('currentCard().key')] = a.js("document.querySelector('#card-note').textContent")
            a.tap('#next-btn')
        a.ok('Cards: the ordinary note or none', said == want, said)
        a.ev("setView('wordlist', { section: 'words' })")
        rows = a.js("[...document.querySelectorAll('#wordtable-body .col-note')].map((e) => e.textContent)")
        a.ok('the List: the same', sorted(rows) == sorted(n for n in want.values() if n), rows)
        # One about its topic's sounds (noteHere) is in that topic alone.
        kaan = a.ev("cardKey(state.decks.find((d) => d.id === 'script-rhyme').cards.find((c) => c.thai === 'การ'))")
        note = f"(() => {{ selectDeck(ID); return [...document.querySelectorAll('#wordtable-body tr')].find((r) => r.dataset.key === {json.dumps(kaan)})?.querySelector('.col-note')?.textContent; }})()"
        a.ok('a rhyme note in its topic', 'rhyme' in (a.ev(note.replace('ID', "'script-rhyme'")) or ''))
        mine = a.ev(f"(() => {{ const l = createList('Rhymes'); setInTarget([{json.dumps(kaan)}], true); return listScopeId(l.id); }})()")
        a.ok("and the word's own note in a list", a.ev(note.replace('ID', repr(mine))) == 'การ + verb = noun: การกิน = eating.', a.ev(note.replace('ID', repr(mine))))
        a.clean('notes')
        return a


@test
def spacing(open_app):
    """FSRS: gaps grow with each success, shrink after a miss, and never come out broken."""
    with open_app() as a:
        gaps = a.ev("""(() => { const c = cardKey(state.decks.find(listedTopic).cards[0]); const real = Date.now; let now = real(); Date.now = () => now; const out = [];
          try { for (const g of [3, 3, 3, 3, 1, 3]) { gradeItem(c, 'th-en', g, { mode: 'recall' }); const it = getItem(itemKeyOf(c, 'th-en')); out.push([(it.due - now) / DAY, it.s, it.d]); now = Math.max(it.due, now + DAY); } } finally { Date.now = real; } return out; })()""")
        days = [g[0] for g in gaps]
        a.ok('gaps grow while remembered', all(x < y for x, y in zip(days[:3], days[1:4])), days)
        a.ok('a miss brings it back within the day', days[4] < 1, days)
        a.ok('and the next gap is shorter than before it', days[5] < days[3], days)
        a.ok('stability and difficulty in range', all(s > 0 and 1 <= d <= 10 for _, s, d in gaps), gaps)
        return a


WAYS = {
    '✕': lambda a: a.tap('#word-modal-close'),
    'Escape': lambda a: a.key('Escape'),
    'the backdrop': lambda a: a.js("(() => { const m = document.querySelector('#word-modal .modal-backdrop'); for (const t of ['pointerdown', 'pointerup', 'click']) m.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true })); })()"),
}


# The word family web's words: any off its edge or over another, over some words of each kind.
# The same for the small web in a word's dialog, one word in STEP: drawn when it's first laid out, so a frame each.
SMALL_CLASHES = """(async () => {
  const all = [...new Set([...Object.entries(compoundParts), ...Object.entries(links)].flatMap(([k, p]) => [k, ...p]))].filter((k) => cardOf(k));
  const bad = [];
  showWordPop(null, cardOf(all[0]));
  for (let i = START; i < Math.min(END, all.length); i += STEP) {
    const sec = familySection(cardOf(all[i])); // the section alone: a whole dialog searches the stories each time
    if (!sec?.querySelector('.wf-small')) continue;
    els.wordModalBody.replaceChildren(sec);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    const web = sec.querySelector('.wf-small');
    const w = web.getBoundingClientRect();
    const b = [...web.querySelectorAll('.wf-word')].map((e) => e.getBoundingClientRect());
    if (b.length < 4 || b.some((x) => !x.width || x.left < w.left - 1 || x.right > w.right + 1 || x.top < w.top - 1 || x.bottom > w.bottom + 1)
      || b.some((x, m) => b.some((y, n) => n < m && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1))) bad.push(all[i]);
  }
  hideWordPop();
  return bad;
})()"""
small_clashes = lambda step, start=0, end=10 ** 6: SMALL_CLASHES.replace('START', str(start)).replace('END', str(end)).replace('STEP', str(step))
WEB_CLASHES = """(async () => { await loadFamilies(); const all = [...new Set([...Object.entries(compoundParts), ...Object.entries(links)].flatMap(([k, p]) => [k, ...p]))].filter((k) => state.cardIndex.has(k));
  const bad = []; for (let i = START; i < all.length; i += STEP) { showFamilyPop(all[i]); const w = document.querySelector('.wf-web').getBoundingClientRect();
    const b = [...document.querySelectorAll('.wf-word')].map((e) => e.getBoundingClientRect());
    if (!b.length || b.some((r, n) => r.left < w.left - 1 || r.right > w.right + 1 || r.top < w.top - 1 || r.bottom > w.bottom + 1 || b.some((q, m) => m > n && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1))) bad.push(all[i]);
    if (i % 25 === 0) hideWordPop(); }
  hideWordPop(); return bad; })()"""


@test
def word_families(open_app):
    """Word families from Vocabulary, and the small web in a word's dialog: what it shows, where it is, each way out."""
    with open_app() as a:
        up = lambda: a.shown('#word-modal')
        key = lambda w: a.ev(f"[...kids.keys(), ...Object.keys(compoundParts), ...Object.keys(links)].find((k) => k.startsWith('{w}::'))")
        page = lambda: a.shown('#vocab-families') and not a.shown('#vocab-home')
        a.ev("goTo('vocab')")
        a.until("document.querySelector('#vocab-family-panel').textContent.includes('None yet')", 'its row')
        a.ok('no words known: it says so, and does not open', a.js("document.querySelector('#vocab-family-panel').disabled"))
        a.ev(USED)
        a.ev('renderVocab()')
        for way, out in {'‹': lambda: a.tap('#vocab-families-done'), 'Escape': lambda: a.key('Escape')}.items():
            a.tap('#vocab-family-panel')
            a.ok('its row opens the page', page() and a.js("document.querySelectorAll('#vocab-family-rows .vocab-row').length") == 10)
            for shut, close in WAYS.items():
                a.tap('#vocab-family-rows .vocab-row:nth-child(4) .vocab-row-main')
                a.ok('a family opens its web, with no ‹', up() and a.shown('.wf-word.middle') and not a.shown('#word-modal-back'))
                close(a)
                a.ok(f'the web: {shut} goes back to the page', not up() and page())
            out()
            a.ok(f'the page: {way} goes back to Vocabulary', a.shown('#vocab-home') and not a.shown('#vocab-families'))
        a.tap('#vocab-family-panel')
        roots = lambda: a.js("[...document.querySelectorAll('.wf-row-th')].map((e) => e.textContent)")
        a.ok('picks: worth the most first, none a little word, only new words named', a.ev("""(() => { const look = knownLook(); const p = familyPicks(yourFamilies(look), look);
          return p.length === 10 && p.every((x, i) => (!i || x.worth <= p[i - 1].worth) && !LITTLE.has(cardOf(x.key).thai) && x.fresh.every((k) => look.card(cardOf(k)) !== 1)); })()"""))
        a.ok('only the words you know', a.ev("yourFamilies().length < allFamilies().length && yourFamilies().every((k) => partKnown(cardOf(k), knownLook()))"))
        gone = roots()[0]
        a.ev('setKnown(cardOf(familyPicks(yourFamilies(), knownLook())[0].key), false)')
        a.ok('one said not to be known leaves it', gone not in roots(), gone)
        a.tap('#vocab-family-more')
        a.ok('Show all: the picks, then the first 30 of all', len(roots()) == 40, len(roots()))
        a.ok('all, the biggest first', a.js("(() => { const n = [...document.querySelectorAll('.wf-row-count')].slice(10).map((e) => +e.textContent.split('/')[1]); return n.every((x, i) => !i || x <= n[i - 1]); })()"))
        a.ok('no word twice in a row', a.js("[...document.querySelectorAll('.wf-row-some')].every((e) => { const w = e.textContent.split(' · '); return new Set(w).size === w.length; })"))
        a.tap('#vocab-family-more')
        a.ok('Show more', len(roots()) == 70, len(roots()))

        def look_for(q):
            a.js(f"(() => {{ const e = document.querySelector('#vocab-family-search'); e.value = {q!r}; e.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()")
            time.sleep(.3)
            return roots()
        for q, want in {'ใจ': 'ใจ', 'heart': 'ใจ', 'jai': 'ใจ', 'สนใจ': 'ใจ', 'interested': 'ใจ', 'ไจ': 'ใจ', 'nam': 'น้ำ', 'rot fai': 'รถ', 'krueang': 'เครื่อง'}.items():
            got = look_for(q)
            a.ok(f'search {q}: finds {want}', want in got[:4], got[:8])
        six = look_for('six')
        a.ok('six: its family without sixty, which the Dictionary leaves out', 'หก' in six and 'หกสิบ' not in a.text('#vocab-family-rows'), [six, a.text('#vocab-family-rows')])
        left = a.ev("[...kids.values()].flat().filter((k) => !inDictionary(k))")
        a.ok('no family has a word the Dictionary leaves out', left == [], left)
        a.ev("showWordPop(null, state.cardIndex.get('หกสิบ::60 — sixty').card)")
        a.ok('sixty itself shows a family it came from, without it', a.shown('.pop-family') and 'หกสิบ' not in a.text('.pop-family'), a.text('.pop-family'))
        a.ev('hideWordPop()')
        a.ok('as near a match, the bigger family first (nam: น้ำ)', look_for('nam')[0] == 'น้ำ', roots()[:3])
        a.ok('body: ตัว, whose family is the biggest, before ร่างกาย, though its English is just that', look_for('body')[0] == 'ตัว', roots()[:4])
        a.ev("setKnown(cardOf([...kids.keys()].find((k) => k.startsWith('เนื้อ::'))), true)")
        a.ok('as near, one you know first', look_for('body')[0] == 'เนื้อ', roots()[:4])
        a.ok('go: ไป', look_for('go')[0] == 'ไป', roots()[:4])
        look_for('body')
        a.tap('#vocab-family-rows .vocab-row .row-speak')
        a.ok('a row has Play, which says it and opens nothing', not up() and a.js("document.querySelector('#vocab-family-rows .row-speak').dataset.say") == roots()[0]
             and a.js("document.querySelectorAll('#vocab-family-rows .row-speak').length") == len(roots()))
        a.ok('its word is named', look_for('interested') and 'สนใจ' in a.text('.wf-row-some'))
        root = a.ev("cardOf(allFamilies().find((k) => !partKnown(cardOf(k), knownLook()) && !yourFamilies().some((y) => cardOf(y).thai === cardOf(k).thai))).thai")
        a.ok('a root you do not know is found, marked new', root in look_for(root) and a.shown('.wf-row-new'), root)
        look_for('interested')
        a.tap('#vocab-family-rows .vocab-row-main')
        a.ok('the web covers the page\'s bar: one ‹, not two', a.js("(() => { const r = document.querySelector('#vocab-families-done').getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest('#word-modal'); })()"))
        a.key('Escape')
        a.ok('a web from a search closes back to it', page() and len(roots()) < 10 and a.ev('els.vocabFamilySearch.value') == 'interested')
        a.ok('nothing found says so', look_for('zzzzzz') == [] and 'No families' in a.text('#vocab-family-rows'))
        a.ok('cleared: the list again', len(look_for('')) == 70)
        a.tap('#vocab-families-done')
        a.tap('#vocab-family-panel')
        a.ok('opened again: just the picks, no search', len(roots()) == 10)
        a.ev('openVocabMarking()')
        a.ok('marking words from Home leaves it', a.shown('#vocab-home'))
        show = lambda w: a.ev(f'hideWordPop(); showWordPop(null, state.cardIndex.get({key(w)!r}).card)')
        words = lambda: a.js("[...document.querySelectorAll('.pop-family .wf-word:not(.middle) .wf-th')].map((e) => e.textContent)")
        show('ใจ')
        a.ok('under In stories', a.js("document.querySelector('.pop-context').nextElementSibling.classList.contains('pop-family')"))
        a.ok('a big family: a small web of six', len(words()) == 6 and a.text('.pop-family .wf-word.middle .wf-th') == 'ใจ', words())
        fills = lambda: a.js("['middle', 'lit'].map((c) => { const e = document.querySelector('.wf-small .' + c); return e && getComputedStyle(e).backgroundColor; })")
        accent = fills()[0]
        a.ok('its own word, in the middle, is the one filled', fills()[1] is None and not a.js("!!document.querySelector('.wf-small .from')"), fills())
        show('ใจดี')
        a.ok("a word that makes none: its part's family, itself lit", a.text('.pop-family .wf-word.middle .wf-th') == 'ใจ' and a.text('.pop-family .wf-word.lit .wf-th') == 'ใจดี', words())
        a.ok('and the one filled, not the word whose family it is', fills()[1] == accent != fills()[0], fills())
        a.tap('.pop-family .wf-open')
        a.ok('it opens that family', a.text('.wf-web:not(.wf-small) .middle .wf-th') == 'ใจ')
        show('รถเมล์')
        a.ok('a small family: chips', a.shown('.wf-chips') and 'ป้ายรถเมล์' in words(), words())
        a.tap('.wf-chips .wf-word')
        a.ok("a chip opens the family, as the web's words do", a.text('.pop-map .middle .wf-th') == 'รถเมล์' and not a.shown('.pop-word'), a.text('#word-modal-en'))
        a.tap('#word-modal-back')
        a.ok('and ‹ comes back', a.text('.pop-word') == 'รถเมล์')
        a.ev('hideWordPop()')
        bad = a.ev(small_clashes(90))
        a.ok('no word off a small web or over another', bad == [], bad)
        a.clean('word families')
        return a


@test
def word_family(open_app):
    """The word family web: the way in, ‹ along the words walked, each way out, and no word over another."""
    with open_app() as a:
        up = lambda: a.shown('#word-modal')
        mid = lambda: a.js("document.querySelector('.wf-word.middle .wf-th')?.textContent || ''")
        word = lambda: a.js("document.querySelector('#word-modal .pop-word')?.textContent || ''")
        a.ev('loadFamilies()')
        key = a.ev("Object.values(compoundParts).flat().find((k) => k.startsWith('ใจ::'))")
        go = f'showWordPop(null, state.cardIndex.get({key!r}).card)'
        a.ev(go)
        a.ev("hideWordPop(); goTo('dictionary')")
        a.ev(go)
        a.ok("over the Dictionary, its Thai | English and its search are covered", a.js("(() => { const at = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); }; return !!at('#dict-search').closest('#word-modal') && !!at('.dict-switch').closest('#word-modal'); })()"))
        a.ev("hideWordPop()")
        for way, out in WAYS.items():
            a.ev(go)
            a.tap('.pop-family .ctx-from')
            a.ok('the web opens on the word', mid() == 'ใจ', mid())
            first = a.js("document.querySelector('.wf-word:not(.middle) .wf-th').firstChild.textContent")
            a.tap('.wf-word:not(.middle)')
            a.ok('a word tapped is in the middle', mid() == first, [mid(), first])
            a.ok('its Add and Play are there', a.shown('.wf-foot .row-review') and a.shown('.wf-foot .row-speak'))
            a.tap('.wf-word.middle')
            a.ok('the middle opens its word', word() == first, [word(), first])
            out(a)
            a.ok(f'a word from the web: {way} goes back to it', mid() == first, [mid(), first])
            a.tap('#word-modal-back')
            a.ok('‹ goes back along the words', mid() == 'ใจ', mid())
            a.tap('.wf-word:not(.middle)')
            out(a)
            a.ok(f'the web: {way} closes it all', not up())
        bus = a.ev("(() => { const k = Object.keys(links).find((k) => k.startsWith('รถเมล์::')); return [partsOf(k).map((p) => p.split('::')[0]), kidsOf(links[k][0]).includes(k)]; })()")
        a.ok('a word linked by one part is in its family (รถเมล์, รถ)', bus == [['รถ'], True], bus)
        hill = a.ev("['เขา::hill / mountain', 'เขา::horn'].map((k) => kidsOf(k).map((x) => x.split('::')[0]))")
        a.ok('a word is in the family of the meaning it has (ภูเขา: the hill, not the horn)', 'ภูเขา' in hill[0] and 'ยอดเขา' in hill[0] and 'ภูเขา' not in hill[1], hill)
        a.ev("showStoryPop(null, state.decks.find((d) => d.passage))")
        a.ev(go)
        a.tap('.pop-family .ctx-from')
        a.key('Escape')
        a.ok('over a story, a close goes back to the story', up() and not mid() and not word())
        a.ev('hideWordPop()')
        a.ev("showFamilyPop([...kids.keys()].find((k) => k.startsWith('ลับ::')))")
        said = a.js("[...document.querySelectorAll('.wf-web .wf-en')].map((e) => e.textContent.replace('✓ ', ''))")
        a.ok('words with one short meaning say more: three were just "secret"', len(said) > 3 and len(set(said)) == len(said), said)
        same = a.ev("[...kids.keys()].filter(cardOf).flatMap((k) => { const by = new Map(); for (const [x, m] of meaningsOf([k, ...kidsOf(k)])) by.set(m.toLowerCase(), (by.get(m.toLowerCase()) || new Set()).add(cardOf(x).thai)); return [...by].filter(([, t]) => t.size > 1).map(([m, t]) => `${m}: ${[...t].join(', ')}`); })")
        a.ok('no family has two words with the same meaning shown: give a card a few words in brackets', same == [], same[:20])
        bad = a.ev(WEB_CLASHES.replace('START', '0').replace('STEP', '60'))
        a.ok('no word off the web or over another', bad == [], bad)
        a.clean('the word family web')
        return a


# The map: over one word in STEP that has dots, whether the web has every word of its family; at each zoom, whether a word is
# over a dot or another word; and, furthest in, whether every word is named.
MAP_CHECK = """(async () => { await loadFamilies(); const bad = []; let seen = 0; const all = [...kids.keys()].filter((k) => cardOf(k) && kidsOf(k).length > 8);
  const frames = () => new Promise((r) => setTimeout(r, 330));
  for (let i = START; i < all.length; i += STEP) { showFamilyPop(all[i]); seen++;
    const els = () => [...document.querySelectorAll('.pop-map .wf-word')];
    if (els().length < kidsOf(all[i]).length + 1) bad.push([all[i], 'missing']);
    const plus = document.querySelectorAll('.wf-zoom button')[1];
    for (let n = 0; n < 5; n++) {
      const b = els().map((e) => [e.getBoundingClientRect(), e.matches('.dot')]);
      if (b.some(([r, d], x) => !d && b.some(([q], y) => y !== x && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1))) bad.push([all[i], 'over', n]);
      if (plus.disabled) break;
      plus.click(); await frames();
    }
    if (!plus.disabled || els().some((e) => e.matches('.dot'))) bad.push([all[i], 'not named']);
    hideWordPop(); }
  return [seen, bad]; })()"""


@test
def family_map(open_app):
    """The word family web as a map (word-map.js): every word on it, dots opened by a tap, + or a pinch, a drag, and the dialog's own swipes."""
    with open_app() as a:
        up = lambda: a.shown('#word-modal')
        mid = lambda: a.js("document.querySelector('.wf-word.middle .wf-th')?.textContent || ''")
        dots = lambda: a.js("document.querySelectorAll('.wf-word.dot').length")
        where = lambda: a.js("(() => { const e = document.querySelector('.wf-word.middle'); return [parseFloat(e.style.left), parseFloat(e.style.top)].map(Math.round); })()")
        zoomed = lambda: a.js("document.querySelector('.pop-map').classList.contains('zoomed')")

        def touch(*steps):  # each a list of fingers, from the map's middle
            x, y = a.js("(() => { const r = document.querySelector('.pop-map').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
            for i, fingers in enumerate(steps):
                a.ws.call('Input.dispatchTouchEvent', type='touchMove' if i else 'touchStart', touchPoints=[{'x': x + dx, 'y': y + dy, 'id': n} for n, (dx, dy) in enumerate(fingers)])
                time.sleep(.03)
            a.ws.call('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
            time.sleep(.45)
        a.ws.call('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
        a.ev("loadFamilies()")
        root = a.ev("[...kids.keys()].find((k) => k.startsWith('ใจ::'))")
        go = f'showFamilyPop({root!r})'
        a.ev(go)
        a.ev(f'showWordPop(null, cardOf({root!r}))')
        small = a.js("""(() => { const w = document.querySelector('.wf-small'); const box = w.getBoundingClientRect(); const b = (e) => e.getBoundingClientRect();
          const dots = [...w.querySelectorAll('.dot')].map(b); const words = [...w.querySelectorAll('.wf-word:not(.dot)')].map(b); const over = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
          return [dots.length, dots.filter((d, i) => words.some((x) => over(d, x)) || dots.some((x, j) => j < i && over(d, x)) || d.left < box.left || d.right > box.right || d.top < box.top || d.bottom > box.bottom).length]; })()""")
        a.ok("the small web in the word's dialog has its dots, none over a word or another", small == [45, 0], small)
        a.ev(f'hideWordPop(); {go}')
        a.ok('every word is on it', a.js("document.querySelectorAll('.pop-map .wf-word').length") == a.ev(f'kidsOf({root!r}).length') + 1 and dots() > 50, dots())
        sides = a.ev("""(() => { const m = document.querySelector('.wf-word.middle'); const by = { '-1': [], 1: [] };
          for (const e of document.querySelectorAll('.wf-word.dot')) { const w = e.querySelector('.wf-th').firstChild.textContent; const s = w.startsWith('ใจ') - w.endsWith('ใจ'); if (s) by[s].push(parseFloat(e.style.left) - parseFloat(m.style.left)); }
          return Object.values(by).map((l) => l.reduce((x, y) => x + y, 0) / l.length); })()""")  # '1' comes before '-1'
        a.ok('dots of ใจ… to the right, …ใจ to the left', sides[0] > 60 and sides[1] < -20, sides)
        a.ok('the eight named are the most used, whatever their side', a.ev(f"(() => {{ const o = webPlaces({root!r}).out.map((x) => x.key); return o.length === 8 && kidsOf({root!r}).slice(0, 8).every((k) => o.includes(k)); }})()"))
        a.ok('a named word is on its own side while it has room (รถ)', a.ev("(() => { const k = [...kids.keys()].find((x) => x.startsWith('รถ::')); return webPlaces(k).out.filter((o) => sideOf(o.key, k) > 0 && o.x > 50).length === 3; })()"))
        a.ok('its title is the word, and what it makes', a.text('#word-modal-en').startswith('ใจ makes '), a.text('#word-modal-en'))
        gap = a.js("(() => { const b = document.querySelector('#word-modal-body').getBoundingClientRect(); return [b.bottom - document.querySelector('.wf-foot').getBoundingClientRect().bottom, b.bottom - document.querySelector('.pop-words').getBoundingClientRect().top]; })()")
        a.ok('on a phone the map and its buttons fill the dialog, the lists below the fold', 0 <= gap[0] <= 16 and gap[1] <= 0, gap)
        a.ok('the less used, the smaller and fainter', a.js("(() => { const d = [...document.querySelectorAll('.wf-word.dot:not(.known)')]; const [p, q] = [d[0], d.at(-1)].map((e) => getComputedStyle(e)); return parseFloat(p.width) > parseFloat(q.width) + 2 && p.backgroundColor !== q.backgroundColor; })()"))
        a.js("(() => { const e = document.querySelector('.wf-word.dot'); window.__dot = e; const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + 5, clientY: r.top + 5 })); })()")
        time.sleep(.5)
        a.ok('a tap on a dot goes in to it, named, and stays on the web', mid() == 'ใจ' and a.js("!__dot.matches('.dot, .thai')"))
        was = where()
        a.js('__dot.click()')
        a.ok('a tap on it now opens its family', mid() not in ('', 'ใจ'), mid())
        a.tap('#word-modal-back')
        a.ok('‹ comes back to the same place on the map', mid() == 'ใจ' and all(abs(x - y) < 3 for x, y in zip(where(), was)), [where(), was])
        still = lambda: a.shown('.pop-map') and mid() == 'ใจ' and up()  # the word's own page has a small web of it
        middle = f"(() => {{ const k = [...kids.keys()].find((x) => x.startsWith('ใจ::')); hideWordPop(); showWordPop(null, cardOf(k)); showFamilyPop(k); }})()"
        a.ev(middle)
        a.js("document.querySelectorAll('.wf-zoom button')[1].click()")
        time.sleep(.5)
        was = where()
        right = ([(-60, 0)], [(-20, 3)], [(40, 5)], [(90, 6)])
        touch(*right)
        a.ok('zoomed in, a drag right moves the map', still() and where()[0] > was[0] + 50, [where(), was])
        for _ in range(6):
            if still():
                touch(*right)
        a.ok('at its left end, a swipe right goes back', up() and a.shown('.pop-word') and not a.shown('.pop-map'), mid())
        a.ev(middle)
        a.js("document.querySelectorAll('.wf-zoom button')[1].click()")
        time.sleep(.5)
        on = lambda: a.js("(() => { const e = [...document.querySelectorAll('.pop-map .wf-word:not(.middle, .dot)')].find((x) => { const r = x.getBoundingClientRect(); return r.left > 20 && r.right < 370 && r.top > 140 && r.bottom < 600; }); e.click(); })()")
        on()
        time.sleep(.3)
        a.tap('#word-modal-back')
        was = where()
        touch([(0, -60)], [(5, -10)], [(8, 40)], [(10, 90)])
        a.ok('come back to: a drag down moves the map, and does not close it', still() and where()[1] > was[1] + 50, [where(), was])
        was = where()
        touch(*right)
        a.ok('and once moved, so does one right', still() and where()[0] > was[0] + 50, [where(), was])
        on()
        time.sleep(.3)
        a.tap('#word-modal-back')
        a.ok('come back to again, zoomed in', still() and zoomed())
        touch(*right)
        a.ok('a swipe right goes on back', up() and a.shown('.pop-word') and not a.shown('.pop-map'), mid())
        a.ev(f'hideWordPop(); {go}')
        a.js("document.querySelectorAll('.wf-zoom button')[1].click()")
        time.sleep(.5)
        was = where()
        touch([(0, 60)], [(40, 100)], [(80, 160)], [(100, 200)])
        a.ok('zoomed in, a finger moves the map and does not close it', up() and where() != was, [where(), was])
        for _ in range(4):
            a.js("document.querySelector('.wf-zoom button').click()")
            time.sleep(.35)
        a.ok('− ends at the whole', not zoomed() and a.js("document.querySelector('.wf-zoom button').disabled"))
        touch([(-20, 60), (20, 60)], [(-40, 60), (40, 60)], [(-70, 60), (70, 60)])
        a.ok('a pinch zooms in', up() and mid() == 'ใจ' and zoomed())
        touch([(-70, 60), (70, 60)], [(-40, 60), (40, 60)], [(-10, 60), (10, 60)])
        a.ok('and out', up() and not zoomed() and a.js("!document.querySelector('.word-panel').style.transform"))
        touch([(0, 60)], [(0, 90)], [(0, 130)], [(0, 200)])
        a.ok('the whole in view: a swipe down closes, as ever', not up())
        a.ev("showFamilyPop([...kids.keys()].find((k) => cardOf(k) && !partsOf(k).length && kidsOf(k).length === 5))")
        a.ok('a small family: no dots, no zoom', dots() == 0 and not a.shown('.wf-zoom'))
        a.ev('hideWordPop()')
        seen, bad = a.ev(MAP_CHECK.replace('START', '0').replace('STEP', '40'))
        a.ok('over some families: nothing hidden at any zoom, every word named furthest in', seen > 3 and bad == [], bad)
        a.clean('the family map')
        return a


@test
def origin_chinese(open_app):
    """An origin's Chinese and Khmer: Mandarin, Cantonese and today's Khmer play their recordings, and the living languages'; Teochew, Hokkien and Old Chinese stay text."""
    with open_app() as a:
        def says(thai):
            a.ev(f"loadOrigins().then(() => showWordPop(null, state.cardIndex.get(Object.keys(origins).find((k) => k.startsWith('{thai}::'))).card))")
            a.until("!!document.querySelector('.pop-origin')", f"{thai}'s origin")
            return a.js("[...document.querySelectorAll('.pop-origin .say[lang]')].map((e) => [e.textContent, e.lang])")
        for source in ('samples', 'browser'):  # the browser's Thai voice can't read it: the recording either way
            a.ev(f"setSettings({{ audioSource: '{source}' }})")
            a.ok(f'ม้า: 馬, in Mandarin ({source})', says('ม้า') == [['馬', 'zh-Hant']])
            a.tap('.pop-origin .say[lang]')
            a.ok(f'a tap plays its clip ({source})', a.ev("sampleUrl('馬', 'zh') && sampleAudio.src.length > 0 && (sampleAudio.src.startsWith('blob:') || sampleAudio.src.endsWith(sampleUrl('馬', 'zh')))"), a.ev('sampleAudio.src'))
        a.ok('ฮ่องกง: 香港, in Cantonese', says('ฮ่องกง') == [['香港', 'yue']])
        a.ok("คิด: today's Khmer, beside the Old Khmer it's from", says('คิด') == [['គិត', 'km']] and 'Old Khmer git' in a.text('.pop-origin'))
        a.tap('.pop-origin .say[lang]')
        a.ok('and it plays', a.ev("!!sampleUrl('គិត', 'km') && (sampleAudio.src.startsWith('blob:') || sampleAudio.src.endsWith(sampleUrl('គិត', 'km')))"))
        a.ok('วัด, its two words apart: a temple, to measure', a.ev("['temple', 'to measure'].map((e) => originSpoken(origins[`วัด::${e}`]).at(-1).word)") == ['វត្ត', 'វាស់'])
        for thai, want in {'กุญแจ': ['kunci', 'ms'], 'กาแฟ': ['café', 'fr'], 'กุหลาบ': ['gulāb', 'fa'], 'โตเกียว': ['東京', 'ja'], 'เมียนมา': ['mranma', 'my'], 'เจมส์': ['James', 'en'], 'รัฐมนตรี': ["Conseiller d'État", 'fr']}.items():
            got = says(thai)
            a.ok(f'{thai}: {want[0]} plays', want in got, got)
        a.ok('English "bass", in the app\'s English voice, not its gloss', says('เบสแน่น') == [['bass', 'en']])
        lost = a.ev("(() => { const used = {}; for (const l of Object.values(origins)) for (const x of originSpoken(l)) (used[x.lang] ||= new Set()).add(x.word); return Object.entries(sampleFiles).filter(([l]) => !['th', 'en', 'sp'].includes(l)).flatMap(([l, f]) => Object.keys(f).filter((w) => !used[l]?.has(w)).map((w) => `${l} ${w}`)); })()")
        a.ok('every word recorded is found in a line', lost == [], lost)
        quoted = a.ev("Object.values(origins).flatMap((l) => [...l.matchAll(/English (?:[a-z]+ )*\"([^\"]+)\"/g)].filter((m) => !originSpoken(l).some((x) => x.lang === 'en' && x.word === m[1] && sampleFiles.en[x.word])).map((m) => m[1]))")
        a.ok('and every English one', quoted == [], quoted)
        old = a.ev("[...new Set(Object.values(origins).flatMap((l) => originSpoken(l).filter((x) => x.lang === 'en' && !l.includes(`\"${x.word}\"`)).map((x) => x.word)))].sort()")
        a.ok('bare English: only names and letters', old == sorted(['Shopee', 'Lazada', 'Grab', 'Bolt', 'LINE MAN', 'James', 'McCartney', 'RoV', 'P', 'X', 'Y']), old)
        a.ok("ราชวงศ์: Sanskrit's word and its two parts", says('ราชวงศ์') == [['rājavaṃśa', 'sa'], ['rāja', 'sa'], ['vaṃśa', 'sa']], says('ราชวงศ์'))
        a.ok('เศรษฐกิจ: Sanskrit, then Pali', says('เศรษฐกิจ') == [['śreṣṭha', 'sa'], ['kicca', 'pi']], says('เศรษฐกิจ'))
        a.ok("ตัว: today's Cantonese beside the Old Chinese, which stays text", says('ตัว') == [['頭', 'yue']] and 'From Old Chinese 頭' in a.text('.pop-origin'), says('ตัว'))
        a.ok('เค็ม: both of its words', says('เค็ม') == [['鹹', 'yue'], ['鹽', 'yue']], says('เค็ม'))
        a.ok("ฝรั่ง: today's French, not the Old French", says('ฝรั่ง') == [['farang', 'fa'], ['Franc', 'fr']], says('ฝรั่ง'))
        for thai in ('ตู้', 'ซวย'):
            a.ok(f'{thai}: no voice for it, so not to tap', says(thai) == [])
        a.ok('every line reads the same as its data', a.ev("(() => { const el = document.createElement('div'); return Object.entries(origins).filter(([k]) => state.cardIndex.has(k)).every(([k, line]) => { el.replaceChildren(originSection(state.cardIndex.get(k).card)); return el.querySelector('p').textContent.replace(/\\s/g, '') === noteText(popEl('p'), line).textContent.replace(/\\s/g, ''); }); })()"))
        a.ok('each has its recording, but the two left out', a.ev("[...new Set(Object.values(origins).flatMap((l) => originSpoken(l).filter((x) => !sampleFiles[x.lang]?.[x.word]).map((x) => x.word)))].sort().join('')") == '正衰')
        a.clean('origins')
        return a


@test
def dialogs(open_app):
    """Where a close returns to (CLAUDE.md): a word closes to what it was opened over, ‹ goes back one."""
    with open_app() as a:
        up = lambda: a.shown('#word-modal')
        title = lambda: a.ev("[els.wordModalTr.textContent, els.wordModalEn.textContent].join(' | ')")
        story = "state.decks.find((d) => d.passage && d.cards.some((c) => clfOfWord(c)))"
        word = "state.cardIndex.get(state.decks.find((d) => listedTopic(d) && !d.phrases).cards[1] && cardKey(state.decks.find((d) => listedTopic(d) && !d.phrases).cards[1])).card"
        homes = {  # a dialog in its own right: what's opened over it closes back to it
            'a story': "showStoryPop(null, state.decks.find((d) => d.passage))",
            'a phrase': "showPhrasePop(null, state.decks.find((d) => listedTopic(d) && d.phrases).cards.find((c) => c.words?.length > 1))",
            'a letter': "showLetterPop(null, alphaSets.consonants.cards[3])",
            'a classifier': "loadClf().then(() => showClfPop(null, clfData.classifiers[0]))",
            'a Vocabulary list': "goTo('vocab'); showVocabPop(VOCAB_MOST_USED, null)",
        }
        a.ev("setView('wordlist', { section: 'words' }); selectDeck('greetings')")
        for way, out in WAYS.items():
            a.ev(f'showWordPop(null, {word})')
            a.ok('a word opens', up())
            out(a)
            a.ok(f'a word: {way} closes it, to the page', not up() and a.ev('state.view') == 'wordlist' and not a.js("document.documentElement.classList.contains('modal-open')"))
        for name, go in homes.items():
            for way, out in WAYS.items():
                a.ev(f'(async () => {{ {go.replace("goTo(", "await goTo(") if "goTo" in go else "await " + go}; }})()')
                a.ok(f'{name} opens', up())
                was = title()
                a.ev(f'showWordPop(null, {word})')
                a.ok(f'a word opens over {name}', title() != was)
                out(a)
                a.ok(f'a word over {name}: {way} goes back to it', up() and title() == was, [was, title()])
                out(a)
                a.ok(f'{name}: {way} closes it', not up())
        # ‹ walks back along a chain of words.
        chain = a.ev("state.decks.find((d) => listedTopic(d) && !d.phrases).cards.slice(0, 3).map(cardKey)")
        titles = []
        for k in chain:
            a.ev(f'showWordPop(null, state.cardIndex.get({k!r}).card)')
            titles.append(title())
        for want in reversed(titles[:-1]):
            a.tap('#word-modal-back')
            a.ok('‹ shows the word before', title() == want, [title(), want])
        a.ok('no ‹ on the first', not a.shown('#word-modal-back'))
        a.key('Escape')
        # Settings: a section's ‹, then out.
        a.ev('openSettings()')
        a.ev("openSettingsCat(els.settingsSection.querySelector('.settings-cat'))")
        a.tap('#settings-back')
        a.ok('Settings: ‹ to its list', a.shown('#settings-modal') and a.text('#settings-modal-title') == 'Settings')
        a.key('Escape')
        a.ok('Settings: Escape closes it', not a.shown('#settings-modal'))
        a.clean('dialogs')
        return a


@test
def lists(open_app):
    """Your lists: made, added to, studied, renamed, deleted; the cards' progress outlives them."""
    with open_app() as a:
        a.ev("setView('wordlist', { section: 'words' }); selectDeck('greetings')")
        a.tap('#wordtable-body .row-review')
        a.ok('the first bookmark makes My words', a.ev('getLists().map((l) => [l.name, l.words.length])') == [['My words', 1]], a.ev('getLists()'))
        a.tap('#wordlist-add-all')
        a.tap('#confirm-ok')
        n = a.ev('currentScope().cards.length')
        a.until(f"targetWords('words').size === {n}", 'every word to be added')
        lid = a.ev("(() => { const l = createList('Second'); setInTarget(currentScope().cards.slice(0, 3).map(cardKey), true); return l.id; })()")
        a.ev(f"selectDeck(listScopeId('{lid}'))")
        a.ok('a list shows its words, the newest first', a.js("document.querySelectorAll('#wordtable-body tr').length") == 3 and a.ev(f"[...listById('{lid}').words].reverse()") == a.ev('currentScope().cards.map(cardKey)'))
        key = a.ev('cardKey(currentScope().cards[0])')
        a.ev(f"gradeItem({key!r}, 'th-en', 3, {{ mode: 'recall' }})")
        a.reload()
        a.ok('both there after a reload', a.ev('getLists().map((l) => [l.name, l.words.length])') == [['My words', n], ['Second', 3]])
        a.ev(f"void deleteList('{lid}')")
        a.tap('#confirm-ok')
        a.until('getLists().length === 1', 'the list to go')
        a.ok("its words' progress stays", a.ev(f"getItem(itemKeyOf({key!r}, 'th-en'))") is not None)
        a.ok('and another choice is shown', a.ev('!!currentScope()'))
        # Stories have lists too.
        a.ev("(() => { const l = createStoryList('To read'); toggleStorySaved(state.decks.find((d) => d.passage), true); return l.id; })()")
        a.ok('a story saved', a.ev('getStoryLists().map((l) => l.stories.length)') == [1], a.ev('getStoryLists()'))
        a.clean('lists')
        return a


@test
def stories(open_app):
    """Every story draws, each Thai word in it with a card and each line with its recording; Read, Listen and Build run."""
    with open_app() as a:
        bad = a.ev("""(() => { const out = []; let n = 0;
          for (const d of state.decks) { if (!d.passage) continue; n += 1;
            renderReader(d);
            const own = new Set(d.cards.map((c) => c.thai));
            if (els.readerLines.children.length !== d.passage.length) out.push(d.id + ': lines');
            for (const l of d.passage) { if (!sampleUrl(sentenceText(l.th), 'th')) out.push(d.id + ': no recording of ' + l.th);
              for (const t of lineTokens(l.th)) if (/[ก-๛]/.test(t.w) && !own.has(t.w)) out.push(d.id + ': no card for ' + t.w); }
            for (const c of d.cards) if (!c.translit || !state.cardIndex.has(cardKey(c))) out.push(d.id + ': ' + c.thai);
          } return [n, out.slice(0, 8)]; })()""")
        a.ok('every story whole', bad[0] > 1600 and not bad[1], bad)
        a.ev("goStoryPage('read')")
        a.tap('.reading-item')
        a.until("storyShown()", 'the story')
        a.tap('#reader-lines .rw')
        a.ok('a word in it opens', not a.ev('storyShown()'))
        a.key('Escape')
        a.ok('and closes back to the story', a.ev('storyShown()'))
        a.tap('#reading-read')
        a.until('state.storyReading.active', 'Read to start')
        a.key('Escape')
        a.ok('closing it ends Read', not a.ev('storyShown() || state.storyReading.active'))
        for kind in ('listen', 'build'):
            a.ev(f"practiseStory('{kind}', state.decks.find((d) => d.passage && practiceLines('{kind}', d).length > 2))")
            run = 'state.storyPractice'
            a.until(f'!!{run}?.q', f'{kind} to start')
            if kind == 'listen':
                a.ev(f"(() => {{ const r = {run}; const line = storyById(r.ids[r.idx]).passage[r.lines[r.pos]]; listenPick(r.q.meaning.indexOf(line.en)); }})()")
            else:
                a.ev(f"(() => {{ const r = {run}; r.placed = r.q.tiles.map((_, i) => i); if (r.placed.every((t, k) => r.q.tiles[t] === r.q.words[k])) r.placed.reverse(); renderStoryPractice(); }})()")
                button = lambda: a.text('.sp-check').replace('›', '').strip()
                a.until('performance.now() > swallowClickUntil', "Listen's answer to stop swallowing clicks")
                a.tap('.sp-check')
                a.ok('a wrong line: Try again', button() == 'Try again' and a.ev(f'{run}.marks.includes(false)'), button())
                a.tap('.sp-check')
                a.ok('which sends the wrong ones back', button() == 'Check' and a.ev(f'!{run}.marks && {run}.placed.length < {run}.q.tiles.length'), button())
                a.ev(f"(() => {{ const r = {run}; r.ok = null; r.placed = []; }})()")
                a.ev(f"(() => {{ const r = {run}; const left = r.q.tiles.map((w, i) => [w, i]); for (const w of r.q.words) {{ const at = left.findIndex((x) => x[0] === w); buildTap('pool', left.splice(at, 1)[0][1]); }} buildCheck(); }})()")
            a.ok(f'{kind}: right is right', a.ev(f'[{run}.done, {run}.ok]') == [True, True], a.ev(f'({{ q: {run}.q, placed: {run}.placed, ok: {run}.ok }})'))
            a.until(f'{run}.pos === 1', f"{kind}'s next line")
        a.clean('stories')
        return a


@test
def story_buttons(open_app):
    """A story's dialog: no description, and its buttons stay put as its lines scroll, by hand or as Read goes down them; a word opened over it has none."""
    at = "JSON.stringify(['.story-top', '#reading-read', '#reader-translit', '#reader-spaces', '#word-modal .story-save'].map((s) => document.querySelector(s).getBoundingClientRect().top))"
    for size in ('390x664', '1280x800'):
        with open_app(size=size) as a:
            long = "state.decks.filter((d) => d.passage && d.description).sort((x, y) => y.passage.length - x.passage.length)[0]"
            a.ev(f"goTo('stories'); showStoryPop(null, {long})")
            a.until("document.getAnimations().every((x) => x.playState !== 'running')", 'the dialog to settle', raw=True)
            a.ok(f'{size}: no description', a.ev(f"!els.wordModal.textContent.includes({long}.description)"))
            was = a.js(at)
            body = a.js("(() => { const b = document.getElementById('word-modal-body'); b.scrollTop = 300; return [b.scrollTop, b.getBoundingClientRect().top]; })()")
            a.ok(f'{size}: the lines scroll, the buttons stay', body[0] > 100 and a.js(at) == was, [body, was, a.js(at)])
            a.ok(f'{size}: the lines start under them', abs(a.js("document.querySelector('.story-top').getBoundingClientRect().bottom") - body[1]) < 1)
            # English and the rest from there: the first whole line in view stays where it is.
            first = "(() => { const t = document.getElementById('word-modal-body').getBoundingClientRect().top; const rows = [...document.querySelectorAll('.reader-line')]; const i = ROW; return [i, Math.round(rows[i].getBoundingClientRect().top)]; })()"
            held = a.js(first.replace('ROW', 'rows.findIndex((r) => r.getBoundingClientRect().top >= t - 1)'))
            for b in ('#reader-english', '#reader-translit', '#reader-spaces'):
                a.tap(b)
                now = a.js(first.replace('ROW', str(held[0])))
                a.ok(f'{size}: {b} leaves your place', abs(now[1] - held[1]) <= 1, [held, now])
            a.ok(f'{size}: English shown from there', a.shown('.reader-en'))
            for b in ('#reader-english', '#reader-translit', '#reader-spaces'):
                a.tap(b)
            went = a.js("(() => { const b = document.getElementById('word-modal-body'); b.scrollTop = 1e5; return b.scrollTop; })()")  # its end, where a taller body would pull it up
            # A word over it: no buttons of the story's; ✕ back to the story, as far down as it was, with them.
            a.js("[...document.querySelectorAll('#reader-lines .rw')].find((e) => e.getBoundingClientRect().top > 300).click()")
            a.ok(f'{size}: a word opened from it has none', not a.ev('storyShown()') and not a.shown('.story-top'))
            a.tap('#word-modal-close')
            a.ok(f'{size}: back with them', a.ev('storyShown()') and a.js(at) == was and abs(a.js("document.getElementById('word-modal-body').scrollTop") - went) <= 1, [a.js(at), was, a.js("document.getElementById('word-modal-body').scrollTop"), went])
            # Read from the end back to the first line (Loop): the line it's on is never under the buttons.
            a.js("document.getElementById('word-modal-body').scrollTop = 1e5")
            a.js("document.querySelector('.reader-line').scrollIntoView({ block: 'nearest' })")
            a.ok(f'{size}: a line scrolled to is clear of them', a.js("document.querySelector('.reader-line').getBoundingClientRect().top - document.querySelector('.story-top').getBoundingClientRect().bottom") >= -1)
            a.key('Escape')
            a.ok(f'{size}: closed', not a.shown('#word-modal'))
            a.clean(f"a story's buttons {size}")
    return a


@test
def story_new_words(open_app):
    """A story's new words from its dialog, as a list for now: the ones not marked known, in its order, to add to a list."""
    with open_app() as a:
        a.ev("loadVocabFreq()")
        a.ev(USED)
        pick = "state.decks.find((d) => d.passage && storyWordsOf(d).filter((w) => !storyKnows(d, w, knownMap(), knownLook())).length > 6)"
        a.ev(f"goTo('stories'); showStoryPop(null, {pick})")
        fresh = a.ev(f"(() => {{ const d = {pick}; return storyWordsOf(d).filter((w) => !storyKnows(d, w, knownMap(), knownLook())); }})()")
        a.ok('it says how many', a.text('.story-new').strip() == f'{len(fresh)} new words', a.text('.story-new'))
        a.ev(f"(() => {{ const d = {pick}; showWordPop(null, storyNewCard(d, {fresh[0]!r})); }})()")
        a.js("[...document.querySelectorAll('#word-modal button')].find((b) => b.textContent.includes('I know this word')).click()")
        a.tap('#word-modal-close')
        a.ok('a word marked known from it is no longer one', a.text('.story-new').strip() == f'{len(fresh) - 1} new words', a.text('.story-new'))
        a.tap('.story-new')
        rows = a.js("[...document.querySelectorAll('#wordlist-section td.col-thai')].filter((e) => e.checkVisibility()).map((e) => e.textContent.trim())")
        a.ok('a list of them, the dialog closed', not a.shown('#word-modal') and a.ev("[state.view, state.kind]") == ['wordlist', 'words'] and rows == fresh[1:], [rows, fresh])
        a.ok("with a topic's buttons", a.shown('.wordlist-select') and a.shown('.wordlist-add-all'))
        n = a.ev("targetWords('words').size")
        a.js("[...document.querySelectorAll('.wordlist-add-all')].find((b) => b.checkVisibility()).click()")
        a.until("!els.confirmModal.hidden", 'it asks')
        a.ev('closeConfirm(true)')
        a.until(f"targetWords('words').size > {n}", 'Add all to list')
        a.reload()
        a.ev("goTo('words'); setView('wordlist', { section: 'words' })")
        a.ok('still there after a reload', a.ev('currentScope()?.id') == 'try:story-new' and a.js("[...document.querySelectorAll('#wordlist-section td.col-thai')].filter((e) => e.checkVisibility()).length") == len(rows))
        a.ev(f"(() => {{ const d = {pick}; const st = loadStore(); storyWordsOf(d).forEach((w) => {{ st.known[w] = 1; }}); st.knownCards = {{}}; saveStore(st); showStoryPop(null, d); }})()")
        a.ok('all known: no button', a.shown('#reading-read') and not a.shown('.story-new'))
        a.clean('a story\'s new words')
        return a


@test
def list_folders(open_app):
    """Folders of lists in the picker: made, closed, a list put in and out by its button, a finger and a mouse, deleted; each kind has them."""
    with open_app(size='390x763') as a:
        mid = lambda sel: a.js(f"(() => {{ const r = document.querySelector({sel!r}).getBoundingClientRect(); return [r.left + r.width / 3, r.top + r.height / 2]; }})()")
        def drag(frm, to, mouse=False, hold=.5, end=True):
            (x, y), (p, q) = mid(frm), to if isinstance(to, tuple) else mid(to)
            for k in range(8):
                px, py = x + (p - x) * k / 7, y + (q - y) * k / 7
                if mouse:
                    a.ws.call('Input.dispatchMouseEvent', type='mousePressed' if not k else 'mouseMoved', x=px, y=py, button='left', buttons=1, clickCount=1)
                else:
                    a.ws.call('Input.dispatchTouchEvent', type='touchStart' if not k else 'touchMove', touchPoints=[{'x': px, 'y': py}])
                    if not k:
                        time.sleep(hold)
            if not end:
                return
            if mouse:
                a.ws.call('Input.dispatchMouseEvent', type='mouseReleased', x=p, y=q, button='left', clickCount=1)
            else:
                a.ws.call('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
            a.until('performance.now() > swallowClickUntil', 'the drag to be over')
        def folder(name):
            a.tap('#deck-picker-tree .new-folder')
            a.js(f"document.getElementById('confirm-input').value = {name!r}")
            a.ev('closeConfirm(true)')
            a.until(f"[...document.querySelectorAll('.list-folder-name')].some((e) => e.textContent === {name!r})", 'the folder')
        ids = a.ev("['Food', 'Travel', 'Work'].map((n) => createList(n).id)")
        row = lambda i: f'.list-row-wrap[data-list="{ids[i]}"]'
        inside = lambda i: a.ev(f"(() => {{ const s = loadStore(); return s.folders.find((f) => f.id === s.lists.find((l) => l.id === {ids[i]!r}).folder)?.name ?? null; }})()")
        a.ev("(() => { goTo('words'); openDeckPicker({}); pickPickerTab('mine'); })()")
        a.ok('no folders: the rows as they were', not a.js("!!document.querySelector('.list-folder')"))
        drag(row(0), row(1))
        a.ok('nor anything to drag', a.ev('state.pickerOpen') and a.ev("!loadStore().lists.some((l) => l.folder)"))
        folder('Trip')
        box = '.list-folder'
        a.ok('made: a box over the lists, empty', a.js("document.querySelector('.new-list-row').nextElementSibling.matches('.list-folder') && !!document.querySelector('.list-folder-none')"))
        for mouse in (False, True):
            how = 'a mouse' if mouse else 'a finger'
            drag(row(0), box, mouse, end=False)
            a.ok(f'{how}: the folder outlined, nothing moved yet', a.js("!!document.querySelector('.list-folder.drop-in') && !!document.querySelector('.list-row-wrap.dragging')") and inside(0) is None)
            a.ws.call(*(['Input.dispatchMouseEvent'] if mouse else ['Input.dispatchTouchEvent']), **(dict(type='mouseReleased', x=mid(box)[0], y=mid(box)[1], button='left', clickCount=1) if mouse else dict(type='touchEnd', touchPoints=[])))
            a.until('performance.now() > swallowClickUntil', 'the drag to be over')
            a.ok(f'{how}: into it, the picker still open on the same list', inside(0) == 'Trip' and a.shown(f'{box} {row(0)}') and a.ev('state.pickerOpen'), inside(0))
            drag(f'{box} {row(0)}', row(1), mouse)
            a.ok(f'{how}: out of it', inside(0) is None and not a.js("!!document.querySelector('.dragging, .dragged, .drop-in, .drop-out')"), inside(0))
        drag(row(0), box, hold=0)
        a.ok('a finger that does not hold scrolls', inside(0) is None)
        if not a.ev('state.pickerOpen'):
            a.ev("(() => { openDeckPicker({}); pickPickerTab('mine'); })()")
        names = lambda: a.js("[...document.querySelectorAll('#move-lists .row-menu-name')].map((e) => e.textContent)")
        for out in ('Escape', '#move-modal .modal-close', '#move-modal .modal-backdrop'):
            a.tap(f'{row(1)} .list-more')
            a.ok('⋯: what can be done, named', names() == ['Move to folder', 'Rename', 'Delete list'] and a.text('#move-title') == 'Travel', names())
            a.key(out) if out == 'Escape' else a.tap(out)
            a.ok(f'{out}: back to the picker, on ⋯', a.ev('state.pickerOpen') and not a.shown('#move-modal') and a.js("document.activeElement.matches('.list-more')"))
        a.tap(f'{row(1)} .list-more')
        fit = a.js("""(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(), panel = box('#move-modal .modal-panel'), lists = box('#move-lists');
            return { heights: [...new Set([...document.querySelectorAll('#move-lists .row-menu-item')].map((e) => Math.round(e.getBoundingClientRect().height)))],
              edge: [lists.left - panel.left, panel.right - lists.right].map(Math.round), icon: Math.round(box('#move-lists .page-icon').left - box('#move-title').left) }; })()""")
        a.ok('its rows one height, icons under the title, the line edge to edge', len(fit['heights']) == 1 and fit['heights'][0] >= 56 and max(fit['edge']) <= 1 and abs(fit['icon']) <= 1, fit)
        a.tap('#move-lists .row-menu-item:nth-child(2)')
        a.js("document.getElementById('confirm-input').value = 'Travelling'")
        a.ev('closeConfirm(true)')
        a.until(f"document.querySelector({(row(1) + ' .deck-row-name')!r}).textContent === 'Travelling'", 'its new name')
        a.ok('Rename: done, the picker still open, back on ⋯', a.ev('state.pickerOpen') and a.js("document.activeElement.matches('.list-more')"))
        def choose(i):
            a.tap(f'{row(i)} .list-more')
            a.tap('#move-lists .row-menu-item')
        choose(1)
        a.ok('Move to folder: the folders, and none ticked', a.js("[...document.querySelectorAll('#move-lists .move-name')].map((e) => e.textContent)") == ['Trip', 'No folder'] and a.js("document.querySelector('#move-lists [aria-current] .move-name').textContent") == 'No folder')
        a.key('Escape')
        a.ok('Escape: back to the picker, on the button', a.ev('state.pickerOpen') and a.js("document.activeElement.matches('.list-more')"))
        choose(1)
        a.tap('#move-lists .move-row')
        a.ok('in by it', inside(1) == 'Trip' and a.ev('state.pickerOpen'))
        a.tap('.list-folder-head')
        a.ok('its chevron turned', a.js("getComputedStyle(document.querySelector('.list-folder-head .folder-caret')).transform !== 'none'"))
        a.ok('closed', not a.shown(row(1)) and a.js("document.querySelector('.list-folder-head').getAttribute('aria-expanded')") == 'false')
        a.ev("(() => { state.pickerFilter = 'trip'; renderDeckPicker(); })()")
        a.ok("a search for its name finds its lists", a.shown(row(1)) and not a.shown(row(0)))
        a.ev("(() => { state.pickerFilter = ''; renderDeckPicker(); })()")
        drag(row(0), box)
        a.ok('dropped on a closed one: in, and it opens', inside(0) == 'Trip' and a.shown(row(0)))
        a.ev("(() => { closeDeckPicker(); openDeckPicker({ vocab: true }); pickPickerTab('mine'); })()")
        a.ok("Vocabulary's picker: the folder, without buttons", a.shown('.list-folder') and not a.js("!!document.querySelector('#deck-picker-tree :is(.list-tool, .new-folder)')"))
        a.ev("(() => { closeDeckPicker(); openDeckPicker({}); pickPickerTab('mine'); })()")
        a.tap('.list-folder-top .list-more')
        a.ok("a folder's ⋯", names() == ['Rename', 'Delete folder'], names())
        a.tap('#move-lists .danger')
        a.ev('closeConfirm(true)')
        a.until("!document.querySelector('.list-folder')", 'it to go')
        a.ok('deleted: its lists kept, in none', a.ev('loadStore().lists.length') == 3 and a.ev("loadStore().lists.every((l) => !l.folder)") and a.shown(row(0)))
        a.ev('closeDeckPicker()')
        for name, make, page in (('phrases', "createList('P', { kind: 'phrases' })", 'phrases'), ('stories', "createStoryList('S')", 'stories'), ('letters', "createAlphaList('L')", 'alphabet'), ('clfs', "createClfList('C')", 'classifiers')):
            a.ev(f"(() => {{ {make}; goTo({page!r}); }})()")
            a.ev({'letters': "openDeckPicker({ letters: true })", 'clfs': "openDeckPicker({ clf: true })"}.get(name, 'openDeckPicker({})'))
            a.ev("pickPickerTab('mine')")
            a.js("document.documentElement.style.setProperty('--fs', '1.3')")
            new = a.js("""[...document.querySelectorAll('.new-list-row > button')].map((b) => { const r = document.createRange(); r.selectNodeContents(b);
                return [parseFloat(getComputedStyle(b).fontSize), parseFloat(getComputedStyle(document.getElementById('list-read-all')).fontSize), r.getClientRects().length, b.scrollWidth - b.clientWidth, Math.round(b.getBoundingClientRect().height)]; })""")
            a.js("document.documentElement.style.removeProperty('--fs')")
            a.ok(f"{name}: ＋ New list and ＋ New folder in Read all's size with Text size, on one line", len(new) == 2 and all(n[0] == n[1] > 16 and n[2] == 1 and n[3] <= 0 for n in new), new)
            folder('Box')
            a.tap('.list-row-wrap .list-more')
            a.tap('#move-lists .row-menu-item')
            a.tap('#move-lists .move-row')
            a.ok(f'{name}: into a folder of its own kind', a.shown('.list-folder .list-row-wrap') and a.ev(f"loadStore().folders.at(-1).of") == name)
            a.ev('closeDeckPicker()')
        a.clean('Folders of lists')
        return a


@test
def folders_in_dialogs(open_app):
    """The dialogs that ask which list show folders: closed but for the one the list it's about is in."""
    with open_app(size='390x664') as a:
        ids = a.ev("['Food', 'Travel', 'Work', 'Loose'].map((n) => createList(n).id)")
        a.ev(f"(() => {{ const s = loadStore(); s.folders = [{{ id: 'fa', name: 'Trip', of: 'words', changed: 1 }}, {{ id: 'fb', name: 'Home', of: 'words', changed: 2 }}, {{ id: 'fc', name: 'Empty', of: 'words', changed: 3 }}, {{ id: 'fp', name: 'Phrases only', of: 'phrases', changed: 3 }}]; for (const [i, f] of [[0, 'fa'], [1, 'fa'], [2, 'fb']]) s.lists.find((l) => l.id === {json.dumps(ids)}[i]).folder = f; saveStore(s); }})()")
        look = lambda: a.js("""[...document.querySelectorAll('#move-lists .move-folder')].map((f) => [f.querySelector('.list-folder-name').textContent, f.querySelector('.move-folder-head').getAttribute('aria-expanded') === 'true', f.querySelector('.move-folder-rows').checkVisibility()]).sort()""")
        names = lambda: sorted(a.js("[...document.querySelectorAll('#move-lists .move-row:not(.move-new) .move-name')].filter((e) => e.checkVisibility()).map((e) => e.textContent)"))
        key = a.ev("cardKey(state.decks.find((d) => listedTopic(d) && !d.phrases).cards[0])")
        a.ev(f"(() => {{ changeList({ids[0]!r}, (l) => {{ l.words.push({key!r}); }}); openMoveWords([{key!r}], 'x', {ids[0]!r}); }})()")
        a.ok("Put in: its list's folder open, the other closed, none empty", look() == [['Home', False, False], ['Trip', True, True]], look())
        a.ok('and the list ticked, in view, with the focus', a.js("document.activeElement.querySelector('.move-tick')?.textContent") == '✓' and names() == ['Food', 'Loose', 'Travel'], names())
        a.js("[...document.querySelectorAll('.move-folder-head')].find((e) => e.textContent.includes('Home')).click()")
        a.ok('a tap opens another, the dialog still there', look() == [['Home', True, True], ['Trip', True, True]] and a.shown('#move-modal') and 'Work' in names(), look())
        a.js("[...document.querySelectorAll('#move-lists .move-row')].find((e) => e.querySelector('.move-name')?.textContent === 'Work').click()")
        a.ok('a list in it picked: moved there', a.ev(f"listById({ids[2]!r}).words.length") == 1 and a.ev(f"listById({ids[0]!r}).words.length") == 0 and not a.shown('#move-modal'))
        pick = lambda **o: a.ev(f"openListChooser({{ title: 'Add words to', kind: listKindsOf('words'), pick() {{}}, current: {json.dumps(o.get('current'))}, exclude: {json.dumps(o.get('exclude'))} }})")
        pick(current=ids[2])
        a.ok("Add to: the current list's folder open", look() == [['Home', True, True], ['Trip', False, False]], look())
        a.ev('closeMoveWords()')
        pick(current=ids[3])
        a.ok('current in none: all closed', look() == [['Home', False, False], ['Trip', False, False]] and names() == ['Loose'], look())
        a.ev('closeMoveWords()')
        pick(exclude=ids[0])
        a.ok('Move from a list: its folder open, without it', look() == [['Home', False, False], ['Trip', True, True]] and names() == ['Loose', 'Travel'], names())
        a.ev('closeMoveWords()')
        pick(exclude=ids[2])
        a.ok('a folder with only the list left out: not shown', look() == [['Trip', False, False]], look())
        a.key('Escape')
        a.ok('Escape closes it', not a.shown('#move-modal'))
        a.clean('Folders in dialogs')
        return a


@test
def list_swipes(open_app):
    """The picker's lists and folders swiped: right, to a folder; left, Delete; each undone by its toast. Every kind's Delete undone."""
    with open_app(size='390x763') as a:
        a.ws.call('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
        installed, drag, gone = swiping(a)
        installed(True)
        ids = a.ev("['Food', 'Travel', 'Work'].map((n) => createList(n).id)")
        a.ev("(() => { const s = loadStore(); s.folders = [{ id: 'fa', name: 'Trip', of: 'words', changed: 1 }, { id: 'fb', name: 'Home', of: 'words', changed: 2 }]; saveStore(s); goTo('words'); selectDeck(listScopeId(getLists()[0].id)); openDeckPicker({}); pickPickerTab('mine'); })()")
        row = lambda i: f'.list-row-wrap[data-list="{ids[i]}"]'
        y = lambda sel: a.js(f"(() => {{ const e = document.querySelector({sel!r}); e.scrollIntoView({{ block: 'nearest' }}); const r = e.getBoundingClientRect(); return r.top + r.height / 2; }})()")
        def swipe(sel, dx, half=None):
            got = drag(70 if dx > 0 else 320, y(sel), dx, 3, half)
            time.sleep(.3)
            return got
        lists = lambda: a.ev("JSON.stringify([loadStore().lists, loadStore().folders, loadStore().listsGone || {}, loadStore().foldersGone || {}].map((x) => Array.isArray(x) ? x.map(({ foldered, ...l }) => l) : x))")
        labels = "[...document.querySelectorAll('.swipe-label')].map((e) => e.textContent)"
        inside = lambda i: a.ev(f"loadStore().lists.find((l) => l.id === {ids[i]!r})?.folder ?? null")
        undo = lambda: (a.ok('Undo offered', a.text('#toast .toast-action') == 'Undo'), a.tap('#toast .toast-action'), time.sleep(.1))
        was = lists()
        got = swipe(row(0), 90, labels)
        a.ok('a list, right: To folder…, left open, the picker where it was', got == ['To folder…'] and a.shown('.swipe-act') and a.js("document.querySelector('#deck-picker .modal-panel').style.transform") == '', got)
        a.ok('it fits its block', a.js("(() => { const b = document.querySelector('.swipe-act').getBoundingClientRect(), l = document.querySelector('.swipe-label').getBoundingClientRect(), i = document.querySelector('.swipe-act svg').getBoundingClientRect(); return i.top >= b.top && i.bottom <= l.top && l.bottom <= b.bottom && document.getElementById('deck-picker-tree').scrollLeft === 0; })()"))
        a.tap('.swipe-act')
        time.sleep(.3)
        a.ok('tapped: the folders', a.shown('#move-modal') and a.js("document.querySelector('#move-lists .move-name').textContent") == 'Trip')
        a.tap('#move-lists .move-row')
        a.ok('in it', inside(0) == 'fa')
        undo()
        a.ok('a move undone', inside(0) is None and lists() == was)
        got = swipe(row(1), 130, labels)
        a.ok('the next: that folder by name, and Other', got == ['Trip', 'Other'] and a.js("document.querySelectorAll('.swipe-act svg').length") == 2, got)
        a.tap('#deck-picker-search')
        time.sleep(.3)
        a.ok('a tap elsewhere closes it', not a.shown('.swipe-act') and a.ev('state.pickerOpen'))
        swipe(row(1), 290)
        a.ok('a long swipe right: straight in', inside(1) == 'fa' and a.ev('state.pickerOpen'), inside(1))
        undo()
        a.ok('undone', inside(1) is None)
        swipe(row(0), -290)
        a.ok('a long swipe left: deleted without asking, and the page off it', a.ev('loadStore().lists.length') == 2 and not a.shown('#confirm-modal') and not a.shown(row(0)) and a.ev('state.currentDeckId') != f'list:{ids[0]}')
        undo()
        a.ok('a delete undone: back as it was, and shown again', lists() == was and a.shown(row(0)) and a.ev('state.currentDeckId') == f'list:{ids[0]}', [lists(), was])
        a.ev(f"(() => {{ putInFolder({ids[0]!r}, 'words', 'fa'); putInFolder({ids[2]!r}, 'words', 'fa'); }})()")
        was = lists()
        top = '[data-folder="fa"] .list-folder-top'
        swipe(top, 150)
        a.ok('a folder, right: nothing, and the picker stays', a.ev('state.pickerOpen') and a.shown('#deck-picker') and gone() and lists() == was)
        got = swipe(top, -90, labels)
        a.ok('a folder, left: Delete', got == ['Delete'], got)
        a.tap('.swipe-act')
        time.sleep(.35)
        a.ok('tapped: the folder gone, its lists kept', a.ev('loadStore().folders.length') == 1 and a.ev('loadStore().lists.length') == 3 and inside(0) is None)
        undo()
        a.ok('undone: its lists in it again', lists() == was and a.shown(f'[data-folder="fa"] {row(2)}'), [lists(), was])
        a.js("document.querySelector('#deck-picker-tree').scrollTop = 0")
        drag(195, a.js("document.querySelector('.new-list-row').getBoundingClientRect().top - 90"), 200)
        a.ok('a swipe right off the rows still closes the picker', not a.ev('state.pickerOpen'))
        for name, make, page, opts, field in (('phrases', "createList('P', { kind: 'phrases' })", 'phrases', '{}', 'lists'), ('stories', "createStoryList('S')", 'stories', '{}', 'storyLists'), ('letters', "createAlphaList('L')", 'alphabet', '{ letters: true }', 'alphaLists'), ('clfs', "createClfList('C')", 'classifiers', '{ clf: true }', 'clfLists')):
            a.ev(f"(() => {{ {make}; goTo({page!r}); openDeckPicker({opts}); pickPickerTab('mine'); }})()")
            was = a.ev(f"JSON.stringify(loadStore().{field})")
            swipe('#deck-picker-tree .list-row-wrap', -290)
            less = a.ev(f"JSON.stringify(loadStore().{field})")
            undo()
            a.ok(f'{name}: deleted, and undone', less != was and a.ev(f"JSON.stringify(loadStore().{field})") == was and a.shown('#deck-picker-tree .list-row-wrap'), [less, was])
            a.ev('closeDeckPicker()')
        a.clean('Lists swiped')
        return a


@test
def tab_bar(open_app):
    """A phone's tab bar stays at the foot as the page scrolls, with nothing round it that iOS could move it by."""
    with open_app(size='390x664') as a:
        a.ev(USED)
        for view in ('home', 'words', 'stories', 'vocab', 'dictionary'):
            a.ev(f"goTo({view!r})")
            time.sleep(.2)
            at = a.js("[0, 40, 400, 99999].map((y) => { scrollTo(0, y); return Math.round(document.querySelector('.tabs').getBoundingClientRect().bottom - innerHeight); })")
            a.ok(f'{view}: at the foot however far down', at == [0, 0, 0, 0], at)
        round_it = a.js("""(() => { const bad = []; for (let e = document.querySelector('.tabs').parentElement; e; e = e.parentElement) { const c = getComputedStyle(e);
            if (['sticky', 'fixed'].includes(c.position) || [c.transform, c.filter, c.backdropFilter, c.perspective].some((x) => x && x !== 'none')) bad.push(e.className || e.tagName); } return bad; })()""")
        a.ok('in nothing sticky, moved or filtered (WebKit bug 198788)', round_it == [], round_it)
        a.clean('The tab bar')
        return a


@test
def vocabulary_page(open_app):
    """Vocabulary's page: the list you're on first, then the four tiles with their counts, then the rest."""
    with open_app(size='390x664') as a:
        now = lambda: a.js("document.querySelector('#vocab-now .vocab-row')?.dataset.id")
        below = lambda: a.js("[...document.querySelectorAll('#vocab-sources .vocab-row')].map((e) => e.dataset.id)")
        again = lambda: a.ev("goTo('home'); goTo('vocab')")
        a.ev("goTo('vocab')")
        a.until("!!document.querySelector('#vocab-now .vocab-row')", 'Most used')
        a.ok('new: what the page is for, and Most used first', a.shown('#vocab-intro') and now() == 'most-used' and below() == [], [now(), below()])
        a.ok('its button in view', a.js("document.querySelector('#vocab-now .vocab-go').getBoundingClientRect().bottom < 400"))
        a.ok('the four there, none open', a.js("[...document.querySelectorAll('.vocab-tile')].every((e) => e.disabled && e.textContent.includes('None yet'))"))
        a.ev('loadFamilies()')
        a.ev(USED)
        again()
        a.ok('what to do still said', a.text('#vocab-intro') == 'Mark which words you know, one list at a time.')
        tiles = a.js("Object.fromEntries([...document.querySelectorAll('.vocab-tile')].map((e) => [e.id, e.querySelector('.vocab-tile-sub').textContent]))")
        a.ok('ready and almost on the tiles', all(re.fullmatch(r'[\d,]+ ready · [\d,]+ almost', tiles[f'vocab-{k}-panel']) for k in ('phrase', 'compound')), tiles)
        topic = a.ev("state.decks.filter((d) => listedTopic(d) && !d.phrases).at(-1).id")
        a.ev(f"startVocabRun({topic!r}); leaveVocabRun(); setPreferences({{ vocabOpen: [] }})")
        again()
        a.ok('a topic gone through is first, Most used below', now() == topic and below() == ['most-used'], [now(), below()])
        a.tap('#vocab-now .vocab-row-main')
        a.ok('a tap opens it', a.shown('.vocab-pop'))
        a.key('Escape')
        a.ok('and closes back to the page', a.shown('#vocab-now') and not a.shown('#word-modal'))
        a.ev("startVocabRun(VOCAB_MOST_USED); leaveVocabRun()")
        again()
        a.ok('Most used gone through: it is', now() == 'most-used' and 'most-used' not in below(), [now(), below()])
        a.ev(f"startVocabRun({topic!r}); leaveVocabRun(); setPreferences({{ vocabRecent: [] }})")
        again()
        a.ok('a topic taken off the page: Most used', now() == 'most-used', now())
        a.tap('#vocab-now .vocab-go')
        a.ok('Continue goes on with it', a.shown('#vocab-run') and a.ev('state.vocabRun.id') == 'most-used')
        a.clean("Vocabulary's page")
        return a


@test
def tile_drag(open_app):
    """Build's and Put in order's tiles dragged, by a finger and a mouse: into the line, along it, after a miss, and off it."""
    with open_app(size='390x763') as a:
        def drag(frm, to, mouse=False, end=True):
            """From a tile's middle to `to`: [selector, 'before' | 'after' | 'mid']; `end` False leaves it held."""
            at = lambda sel, side: a.js(f"(() => {{ const r = [...document.querySelectorAll({json.dumps(sel[0])})][{sel[1]}].getBoundingClientRect(); return [{{ before: r.left + 2, after: r.right - 2, mid: r.left + r.width / 2 }}[{json.dumps(side)}], r.top + r.height / 2]; }})()")
            (x, y), (p, q) = at(frm, 'mid'), at(to[0], to[1])
            for k in range(8):
                px, py = x + (p - x) * k / 7, y + (q - y) * k / 7
                if mouse:
                    a.ws.call('Input.dispatchMouseEvent', type='mousePressed' if not k else 'mouseMoved', x=px, y=py, button='left', buttons=1, clickCount=1)
                else:
                    a.ws.call('Input.dispatchTouchEvent', type='touchStart' if not k else 'touchMove', touchPoints=[{'x': px, 'y': py}])
            if not end:
                return
            if mouse:
                a.ws.call('Input.dispatchMouseEvent', type='mouseReleased', x=p, y=q, button='left', clickCount=1)
            else:
                a.ws.call('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
            a.until('performance.now() > swallowClickUntil', 'the drag to be over')
        a.ev("practiseStory('build', state.decks.find((d) => d.passage && practiceLines('build', d).length > 2))")
        places = {
            'Build': ('#story-practice', 'state.storyPractice', 'run.q.tiles.length', 'renderStoryPractice()', 'buildCheck()'),
            'Put in order': ('#grammar-quiz', 'state.grammarQuiz', 'run.tiles.length', 'renderGrammarQuiz()', 'checkGrammarOrder()'),
        }
        for name, (box, run, count, draw, check) in places.items():
            if name == 'Put in order':
                a.ev("goTo('grammar'); setPreferences({ grammarQuizKind: 'order' }); goGrammarPage('quiz')")
                a.ev("document.querySelectorAll('#grammar-quiz [role=radio]')[1].click()")
            a.until(f'!!{run}?.q && !!document.querySelector("{box} .sp-pool .sp-tile")', name)
            pos = a.ev(f'{run}.pos ?? 0')
            for mouse in (False, True):
                how = f"{name}, {'a mouse' if mouse else 'a finger'}"
                placed = lambda: a.ev(f'{run}.placed')
                a.ev(f'(() => {{ const run = {run}; run.placed = []; run.marks = null; {draw}; }})()')
                pool, line = f'{box} .sp-pool .sp-tile', f'{box} .sp-slots .sp-tile[data-tile]'
                first, second = (a.js(f"+document.querySelectorAll({json.dumps(pool)})[{k}].dataset.tile") for k in (0, 1))
                drag((pool, 0), ((f'{box} .sp-slots', 0), 'mid'), mouse)
                a.ok(f'{how}: into an empty line', placed() == [first], placed())
                drag((pool, 0), ((line, 0), 'before'), mouse)
                a.ok(f'{how}: in front of another', placed() == [second, first], placed())
                drag((line, 0), ((line, 1), 'after'), mouse)
                a.ok(f'{how}: along the line', placed() == [first, second], placed())
                drag((line, 0), ((pool, 0), 'mid'), mouse)
                a.ok(f'{how}: off the line', placed() == [second], placed())
                a.ev(f'(() => {{ const run = {run}; const words = (t) => (run.q.tiles ? run.q.tiles[t] : run.q.words[t]); run.placed = Array.from({{ length: {count} }}, (_, i) => i); if (run.placed.every((t, k) => words(t) === run.q.words[k])) run.placed.reverse(); {draw}; {check}; }})()')
                was = placed()
                a.ok(f'{how}: a miss is marked', a.ev(f'!!{run}.marks'))
                drag((line, 0), ((line, 1), 'after'), mouse)
                a.ok(f'{how}: after a miss, only the one dragged moves', placed() == [was[1], was[0], *was[2:]] and a.ev(f'!{run}.marks'), [was, placed()])
                a.ok(f'{how}: nothing left behind', not a.shown('.sp-tile.dragging') and not a.shown('.sp-drop'))
                n = len(placed())
                a.tap(line)
                a.ok(f'{how}: a tap still takes one off', len(placed()) == n - 1)
            a.ok(f'{name}: still on the same line', a.ev(f'{run}.pos ?? 0') == pos)
        a.clean('dragging tiles')
        return a


@test
def vocabulary(open_app):
    """Going through the most used words: Yes and No saved, Undo, and Home's share follows."""
    with open_app() as a:
        a.ev("goTo('vocab')")
        a.ev('startVocabRun(VOCAB_MOST_USED)')
        a.until('!!state.vocabRun?.thai', 'the first word')
        words = []
        for yes in (True, True, False):
            words.append(a.ev('state.vocabRun.thai'))
            a.tap('#vocab-yes' if yes else '#vocab-no')
        a.ok('three different words', len(set(words)) == 3, words)
        a.ok('Yes, Yes, No saved', a.ev(f'{words!r}.map((w) => loadStore().known[w])') == [1, 1, 0], a.ev('loadStore().known'))
        a.tap('#vocab-undo')
        a.ok('Undo takes the last back', a.ev(f'loadStore().known[{words[2]!r}] ?? null') is None and a.ev('state.vocabRun.thai') == words[2])
        a.ev(USED)
        a.ev("goTo('home')")
        a.until("/^\\d+%/.test(document.querySelector('.pg-big')?.innerText ?? '')", "Home's share", raw=True)
        say, want = a.text('.pg-big'), a.ev("(() => { const k = knownMap(); let n = 0; vocabFreq.words.forEach((w, i) => { if (k[w]) n += vocabFreq.counts[i]; }); return Math.round(n / vocabFreq.total * 100); })()")
        a.ok("Home's share is the known words' own", say.startswith(f'{want}%'), [say, want])
        for kind, go in {'phrases': "openVocabPhrases('phrases', 'known')", 'stories': "openVocabStories('ready')"}.items():
            a.ev("goTo('vocab')")
            a.ev(go)
            a.clean(f'{kind} from your words')
        return a


@test
def newest_words(open_app):
    """Home's Refresh your 20 newest words: the last ones known, newest first, on Cards; by the meaning known."""
    with open_app() as a:
        a.ev("goTo('home')")
        a.ok('nothing known: no line', not a.shown('.pg-newest'))
        a.ev(USED)
        # 30 with dates of their own, the first the newest; the rest long ago, and one with none.
        a.ev("""(() => { const st = loadStore(); st.knownSince = {}; let i = 0; window.__want = [];
          for (const w of Object.keys(st.known)) { st.knownAt[w] = Date.now() - 90 * DAY;
            const c = vocabWordCard(w)?.card;
            if (st.known[w] === 1 && i < 30 && c && !isPhraseCard(c) && !vocabIndex().get(w).phrase) { st.knownAt[w] = Date.now() - 1000 * ++i; window.__want.push(w); } }
          saveStore(st); goTo('home'); renderProgress(); })()""")
        want = a.ev('window.__want')
        a.ok('its line', 'Refresh your 20 newest words.' in a.text('.pg-newest'), a.text('.pg-newest'))
        a.tap('.pg-newest')
        a.ok('on Cards, the 20 newest, in order', a.ev("[state.view, flashScope().name, flashScope().cards.map((c) => c.thai)]") == ['flashcards', 'Newest words', want[:20]], a.ev("[state.view, flashScope().name, flashScope().cards.map((c) => c.thai)]"))
        a.ok('at the top', a.js('scrollY') == 0)
        # Asked again and still known isn't new; a spelling known by another meaning than its main one is asked by that.
        a.ev("(() => { const st = loadStore(); const w = vocabFreq.words.slice(0, 300).find((x) => st.known[x] === 1 && !window.__want.includes(x) && !multiCard(x)); window.__old = w; markKnown(st, w, true); saveStore(st); })()")
        a.ok('a word asked again is not new', a.ev("!newestKnown(progressKnown()).some((k) => k.startsWith(window.__old + '::'))"))
        other = a.ev("""(() => { const st = loadStore(); const main = vocabWordCard('หลัง').card; const c = vocabIndex().get('หลัง').cards.map((x) => x.card).find((x) => isClfCard(x) && x !== main);
          delete st.known['หลัง']; delete st.knownSince['หลัง']; markCards(st, 'หลัง', [main], false); markCards(st, 'หลัง', [c], true, Date.now() + 1000); saveStore(st); return cardKey(c); })()""")
        a.ok('หลัง by the meaning known', a.ev('newestKnown(progressKnown())[0]') == other, [other, a.ev('newestKnown(progressKnown())[0]')])
        # Four known: too few for a line.
        a.ev("(() => { const st = loadStore(); st.items = {}; st.knownCards = {}; st.known = Object.fromEntries(window.__want.slice(0, 4).map((w) => [w, 1])); saveStore(st); goTo('home'); renderProgress(); })()")
        a.ok('four known: no line', not a.shown('.pg-newest'))


@test
def home_family(open_app):
    """Home's word family of the day: a newest word's with enough new to it; the same all day, another the next; opened over Home."""
    with open_app() as a:
        line = lambda: a.text('.pg-family') if a.shown('.pg-family') else ''
        pref = lambda: a.ev('getPreferences().homeFamily')
        home = lambda: a.ev("(async () => { goTo('home'); await renderProgress(); })()")
        next_day = lambda: a.ev("(() => { const f = getPreferences().homeFamily; for (const k in f.shown) f.shown[k] -= DAY; setPreferences({ homeFamily: { ...f, day: 'before' } }); })()")
        home()
        a.ok('nothing known: no line', not line())
        a.ev(USED)
        a.ev('setPreferences({ homeFamily: null })')
        # รถ and น้ำ the newest known, the rest long ago.
        a.ev("""(() => { const st = loadStore(); st.knownSince = {}; for (const w of Object.keys(st.known)) st.knownAt[w] = Date.now() - 90 * DAY;
          for (const w of ['รถ', 'น้ำ']) { st.known[w] = 1; st.knownAt[w] = Date.now(); } saveStore(st); })()""")
        home()
        first = pref()['key']
        newest = lambda: a.ev('newestKnown(progressKnown())')
        a.ok("of a newest word's", first in newest() and first.split('::')[0] in line() and 'new to you' in line(), [first, line()])
        home()
        a.ok('the same all day', pref()['key'] == first)
        for way, out in WAYS.items():
            a.js("document.querySelector('.pg-family').scrollIntoView({ block: 'center' })")
            y = a.js('scrollY')
            a.tap('.pg-family')
            a.ok(f'{way}: its family, over Home', a.shown('.wf-web') and first.split('::')[0] in a.text('#word-modal-en'), a.text('#word-modal-en'))
            out(a)
            a.until("els.wordModal.hidden", f'{way} closes it')
            a.ok(f'{way}: back on Home, where you were', a.ev('state.view') == 'home' and a.shown('.pg-family') and abs(a.js('scrollY') - y) < 2)
        next_day(); home()
        second = pref()['key']
        a.ok("the next day another newest word's", second != first and second in newest(), second)
        next_day()
        third = a.ev('familyOfDay([])')['key']
        a.ok('none of them with enough: one of your other words, not shown this week', third not in (first, second), third)
        a.ev("(() => { const f = getPreferences().homeFamily; setPreferences({ homeFamily: { ...f, day: 'before', shown: {} } }); })()")
        home()
        a.ok('one opened stays away', pref()['key'] == second, pref()['key'])
        a.ev("(() => { const st = loadStore(); const k = Object.keys(st.tryDone).find((x) => x.startsWith('family:')); st.tryDone[k] -= 15 * DAY; saveStore(st); const f = getPreferences().homeFamily; f.shown[f.key] = Date.now(); setPreferences({ homeFamily: { ...f, day: 'before' } }); })()")
        home()
        a.ok('for two weeks', pref()['key'] == first, pref()['key'])


@test
def from_home(open_app):
    """What a link on Home opens ends back at Home, redrawn, by every way out; the same opened on its own page ends there."""
    with open_app() as a:
        a.ev(USED)
        # Six words marked known long ago, never on Cards: Try next's Check words you know.
        a.ev("""(() => { const st = loadStore(); const old = Date.now() - 60 * DAY; let n = 0;
          for (const w of vocabFreq.words.slice(0, 300)) { const e = vocabIndex().get(w);
            if (n < 6 && st.known[w] === 1 && e && !e.phrase && !e.cards.some(({ card }) => ['th-en', 'en-th'].some((d) => st.items[itemKeyOf(cardKey(card), d)]))) { st.knownAt[w] = old; (st.knownSince ||= {})[w] = old; n += 1; } }
          st.typing = { keys: { 'ก': { n: 20, r: 0.2 } }, rounds: [], stages: {} };
          saveStore(st); goTo('home'); renderProgress(); })()""")
        n = a.ev("knownToCheck('words').length")
        a.ok('some words to check', n >= 5, n)
        at_home = lambda: a.ev('state.view') == 'home' and a.shown('.pg-try') and a.js('scrollY') == 0
        check = lambda: a.ev("void checkKnown('words', knownToCheck('words'))")
        # The user's case, by the button on Home itself.
        a.ev("(() => { while (true) { const m = [...document.querySelectorAll('.pg-try button')]; const b = m.find((x) => /Check \\d+ words you know/.test(x.innerText)) ?? (/^Check \\d+ words/.test(document.querySelector('.pg-try-title').innerText) ? m[0] : null); if (b) return b.click(); const more = m.find((x) => /Show more/.test(x.innerText)); if (!more) throw new Error('not offered'); more.click(); } })()")
        a.until("state.vocabRun?.src.name === 'Words you know'", 'the check')
        for _ in range(n):
            a.tap('#vocab-yes')
        a.tap('.vocab-finish')
        a.ok('Check words: Done at the end goes to Home', at_home(), a.ev('state.view'))
        a.ok('and Home has none left to check', a.ev("knownToCheck('words').length") == 0 and 'words you know\nYou marked' not in a.text('.pg-try'), a.text('.pg-try'))
        run = "startVocabRun(VOCAB_MOST_USED, null, { fromHome: true })"
        for name, out in {'‹': lambda: a.tap('#vocab-done'), 'Escape': lambda: a.key('Escape')}.items():
            a.ev(run)
            a.until('!!state.vocabRun?.thai', 'a run')
            out()
            a.ok(f'a run part-way: {name} goes to Home', at_home(), a.ev('state.view'))
        a.ev(run)
        a.ev("startVocabRun(VOCAB_MOST_USED, 'all')")
        a.tap('#vocab-done')
        a.ok('gone through again: still Home', at_home())
        a.ev(run)
        a.ev("goTo('words')")
        a.ev("goTo('vocab')")
        a.tap('#vocab-done')
        a.ok('left for another page first: Vocabulary', a.ev('state.view') == 'vocab' and a.shown('#vocab-home'))
        a.ev('startVocabRun(VOCAB_MOST_USED)')
        a.tap('#vocab-done')
        a.ok("started on Vocabulary's page: Vocabulary", a.ev('state.view') == 'vocab' and a.shown('#vocab-home'))
        # Stories you can read next, and the same list from Vocabulary's page.
        a.ev("goTo('home'); goTo('vocab'); openVocabStories('ready', { fromHome: true })")
        a.tap('#vocab-stories-done')
        a.ok('the stories from Home: ‹ goes to Home', at_home())
        a.ev("goTo('vocab'); openVocabStories('ready')")
        a.tap('#vocab-stories-done')
        a.ok('the stories from Vocabulary: ‹ goes to Vocabulary', a.ev('state.view') == 'vocab' and a.shown('#vocab-home'))
        # Typing's weakest keys.
        for opts, label, view in (('fromKeys: true, fromHome: true', 'Back to Home', 'home'), ('fromKeys: true', 'Back to Keys', 'typing')):
            a.ev("setPreferences({ typingPage: 'keys' }); goTo('typing'); startTyping(TYPING_ALL, new Set(['ก']), { %s })" % opts)
            for i in range(a.ev('state.typingRun.words.length')):
                a.until(f'state.typingRun.done || (state.typingRun.i === {i} && !state.typingRun.w.finished)', f'word {i + 1}')
                a.js("(() => { const b = document.querySelector('#ty-box'); b.value = %r; b.dispatchEvent(new Event('input', { bubbles: true })); })()" % a.ev('state.typingRun.words[state.typingRun.i]'))
            a.until('state.typingRun.done', 'the end of the round')
            a.js("[...document.querySelectorAll('#ty-done button')].find((b) => b.textContent === %r)?.click()" % label)
            a.ok(f'keys: {label}', a.ev('state.view') == view and a.ev('state.typingRun') is None, a.text('#ty-done'))
        a.clean('from home')
        return a


@test
def quizzes(open_app):
    """Each quiz asks, takes an answer, says which was right, and asks another."""
    with open_app() as a:
        quiz = {'time': ("setPreferences({ timeKind: 'time' }); goTimePage('quiz')", '#time-answers', 'state.timeQuiz'),
                'date': ("setPreferences({ timeKind: 'date' }); goTimePage('quiz')", '#date-answers', 'state.dateQuiz'),
                'classifiers': ("await goClfPage('quiz')", '#clf-answers', 'state.clfQuiz')}
        for d in a.ev('ALPHA_QUIZZES.map((q) => q.id ?? q[0])'):
            quiz[f'alphabet {d}'] = (f"goAlphaPage('quiz'); setAlphaQuiz({d!r}); setAlphaQuizStepping(false)", '#aq-answers', 'state.alphaQuiz')
        for page in ('read', 'listen'):
            for m in a.ev(f"TONE_QUIZ_MODES.{page}.map((m) => m.id ?? m[0])"):
                quiz[f'tones {page} {m}'] = (f"goTonePage('{page}'); setToneQuizMode('{page}', {m!r})", '#tl-answers', 'state.toneQuiz')
        for name, (go, box, q) in quiz.items():
            a.ev(f'(async () => {{ {go}; }})()')
            a.until(f"document.querySelectorAll('{box} button').length > 1", f"{name}'s answers", raw=True)
            seq = a.ev(f'{q}.seq')
            for _ in range(8):  # Step by step's steps, to the last
                a.tap(f'{box} button')
                if a.ev(f'{q}.picked') is not None:
                    break
                a.until(f'{q}.stepPicked == null', 'the next step')
            a.ok(f'{name}: answered', a.ev(f'{q}.picked') is not None)
            a.ok(f'{name}: the right one is marked', a.shown(f'{box} .correct'), a.js(f"[...document.querySelectorAll('{box} button')].map((b) => b.className)"))
            a.ev({'time': 'nextTimeQuestion()', 'date': 'nextDateQuestion()', 'classifiers': 'nextClfQuestion()'}.get(name, 'nextAlphaQuestion()' if name.startswith('alphabet') else 'nextToneQuestion()'))
            a.until(f'{q}.seq !== {seq} && {q}.picked === null', f"{name}'s next question")
            a.clean(name)
        # Numbers: chosen, and typed.
        for d in a.ev('NUMBER_DIRS.map((x) => x.id ?? x[0] ?? x)'):
            a.ev(f"setPreferences({{ numberQuizDir: {d!r} }}); goNumberPage('quiz')")
            a.until('!!state.numberQuiz?.q', 'a number')
            a.ev("(() => { const z = state.numberQuiz; if (z.options) pickNumber(z.options.findIndex((o) => o.n === z.q.n)); else { z.typed = String(z.q.n); checkNumber(); } })()")
            a.ok(f'numbers {d}: right is right', a.ev('state.numberQuiz.done && state.numberQuiz.ok !== false'), a.ev('state.numberQuiz'))
        # Grammar: each kind.
        for k in a.ev('GRAMMAR_QUIZ_KINDS.map((x) => x.id ?? x[0])'):
            a.ev(f"goGrammarPage('quiz'); setGrammarQuizKind({k!r})")
            a.until('!!state.grammarQuiz?.q', f'grammar {k}')
            if a.ev('!!state.grammarQuiz.tiles'):
                a.ev("(() => { const z = state.grammarQuiz; z.placed = z.q.words.map((_, i) => i).reverse(); checkGrammarOrder(); })()")
                a.ok('a wrong order: Try again', a.text('.gr-order .sp-next').startswith('Try again'), a.text('.gr-order .sp-next'))
                a.tap('.gr-order .sp-next')
                a.ok('which sends the wrong ones back', a.ev('!state.grammarQuiz.marks && state.grammarQuiz.placed.length < state.grammarQuiz.tiles.length'))
                a.ev('state.grammarQuiz.ok = null; state.grammarQuiz.placed = []')
            a.ev("(() => { const z = state.grammarQuiz; if (z.options) return answerGrammar(z.options.indexOf(z.q.options[0])); for (const w of z.q.orders[0]) tapGrammarTile('pool', z.tiles.find((i) => z.q.words[i] === w && !z.placed.includes(i))); checkGrammarOrder(); })()")
            a.ok(f'grammar {k}: right is right', a.ev('state.grammarQuiz.ok') is True, a.ev('state.grammarQuiz'))
        a.clean('numbers and grammar')
        return a


@test
def typing(open_app):
    """A round typed: letters counted, a slip kept, the round's end."""
    with open_app() as a:
        a.ev("goTo('typing'); setTypingPage('practice'); startTyping(TYPING_STAGES[1])")
        n = a.until('state.typingRun?.words.length', 'a round')
        put = lambda text: a.js(f"(() => {{ const b = document.querySelector('#ty-box'); b.value = {text!r}; b.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()")
        w = a.ev('state.typingRun.words[0]')
        put('ๆ' if w[0] != 'ๆ' else 'ก')
        a.ok('a wrong key is a slip, not kept', a.ev('state.typingRun.misses') == 1 and a.js("document.querySelector('#ty-box').value") == '')
        for i in range(n):
            a.until(f'state.typingRun.done || (state.typingRun.i === {i} && !state.typingRun.w.finished)', f'word {i + 1}')
            put(a.ev('state.typingRun.words[state.typingRun.i]'))
        a.until('state.typingRun.done', 'the end of the round')
        a.ok('the end shown', a.shown('#ty-done'))
        a.clean('typing')
        return a


@test
def saved_progress(open_app):
    """A backup out of one device and into a new one: nothing lost, and twice is the same as once."""
    with open_app() as a:
        a.ev(USED)
        out = a.ev("""(async () => { let text = null; const real = URL.createObjectURL; URL.createObjectURL = (f) => { text = f.text(); return real.call(URL, f); };
          try { await exportBackup(); } finally { URL.createObjectURL = real; } return await text; })()""")
        parts = "(() => { const s = loadStore(); return { items: s.items, known: s.known, lists: (s.lists || []).map((l) => [l.name, l.kind || '', l.words]) }; })()"
        want = a.ev(parts)
        a.ok('there is something to keep', len(want['items']) == 60 and len(want['known']) > 250 and len(want['lists']) == 2)
        load = "loadBackup(new File([" + repr(out) + "], 'b.json')); 0"
        with open_app(size='1280x800') as b:
            for time_ in ('once', 'twice'):
                b.ev('window.__left = 1; void ' + load)
                b.until("!document.querySelector('#confirm-modal').hidden", 'the question', raw=True)
                b.tap('#confirm-ok')
                b.until('!window.__left', 'the reload', raw=True, wait=15)
                b.ready()
                got = b.ev(parts)
                for part in want:
                    a.ok(f'loaded {time_}: {part} as they were', got[part] == want[part], [len(got[part]), len(want[part])])
            a.fails += b.fails
        a.ok('a file that is not a backup is refused', a.ev("loadBackup(new File(['{\"a\":1}'], 'x.json')).then(() => els.confirmModal.hidden && els.toast.textContent)").startswith("That file isn't"))
        a.clean('backup')
        return a


@test
def settings(open_app):
    """Every choice of every setting takes, stays after a reload, and breaks nothing; a hidden topic is nowhere."""
    with open_app() as a:
        a.ev('openSettings()')
        n = a.ev("""(async () => { let n = 0;
          for (const s of document.querySelectorAll('#settings-modal .setting-row select')) { const was = s.value;
            for (const o of [...s.options].map((x) => x.value).filter((v) => v !== was).concat(was)) { s.value = o; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 5)); if (s.value !== o) __errs.push(s.id + ' did not take ' + o); n += 1; } }
          return n; })()""")
        a.ok('settings tried', n > 40, n)
        a.clean('every setting')
        a.js("(() => { const s = document.querySelector('#setting-theme'); s.value = 'night'; s.dispatchEvent(new Event('change', { bubbles: true })); })()")
        a.ev("closeSettings(); setSettings({ hiddenTopics: ['swearing', 'slang'] })")
        a.reload()
        a.ok('the theme kept', a.js('document.documentElement.dataset.theme') == 'night')
        a.ok('no slang topic, card or story', a.ev("!state.decks.some((d) => d.category === 'Slang & Swearing') && allDecks.some((d) => d.category === 'Slang & Swearing') && allDecks.filter((d) => d.passage).length > state.decks.filter((d) => d.passage).length"))
        a.ev("goTo('dictionary')")
        a.clean('with topics hidden')
        return a


@test
def search(open_app):
    """The picker's search finds a word by its Thai, its English and how it sounds."""
    with open_app() as a:
        a.ev("setView('wordlist', { section: 'words' }); openDeckPicker()")
        for q, want in {'น้ำ': 'น้ำ', 'water': 'น้ำ', 'sawadee': 'สวัสดี', 'aroi': 'อร่อย'}.items():
            a.js(f"(() => {{ const b = document.querySelector('#deck-picker-search'); b.value = {q!r}; b.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()")
            a.ok(f'{q} finds {want}', want in a.until(f"(() => {{ const t = document.querySelector('#deck-picker-tree').innerText; return t.includes({want!r}) && t; }})()", want, raw=True))
        a.ok('nothing for nonsense', a.ev("wordSearch('zzqxv').total") == 0)
        a.ev("closeDeckPicker(); goTo('dictionary')")
        # As near a match, the most used first; and typed in the box the moment it opens, before the counts are in.
        for q, want in {'body': 'ตัว', 'heart': 'ใจ', 'eat': 'กิน', 'house': 'บ้าน', 'see': 'เห็น', 'know': 'รู้', 'go': 'ไป', 'water': 'น้ำ', 'six': 'หก', 'mai': 'ไม่', 'ใจ': 'ใจ'}.items():
            a.js(f"(() => {{ const b = document.querySelector('#dict-search'); b.value = {q!r}; b.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()")
            first = "document.querySelector('#dict-table tbody tr')?.dataset.key.split('::')[0]"
            time.sleep(.4)
            a.ok(f'Dictionary, {q}: {want} first', a.js(first) == want, a.js(first))
        a.clean('search')
        return a


def swiping(a):
    """For the swipe tests: say whether the app's installed, drag a finger, and whether everything's back in place."""
    installed = lambda on: a.js(f"Object.defineProperty(navigator, 'standalone', {{ value: {'true' if on else 'false'}, configurable: true }})")

    def drag(x, y, dx, dy=4, half=None):
        touch = lambda kind, *p: a.ws.call('Input.dispatchTouchEvent', type=kind, touchPoints=[{'x': p[0], 'y': p[1]}] if p else [])
        touch('touchStart', x, y)
        for i in range(1, 9):
            touch('touchMove', x + dx * i / 8, y + dy * i / 8)
            time.sleep(.015)
        got = a.js(half) if half else None
        touch('touchEnd')
        time.sleep(.32)  # a click is swallowed for 300 ms after
        return got
    gone = lambda: a.js("[...document.querySelectorAll('[style*=translateX]')].length") == 0 and not a.js("document.documentElement.classList.contains('page-swiping')")
    return installed, drag, gone


@test
def swipe_back(open_app):
    """A page with a ‹ goes back by a swipe right (bindPageSwipe): from the middle, and from the edge over a row or card, once installed."""
    with open_app() as a:
        a.ws.call('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
        a.ev(USED)
        a.ev("loadFamilies()")
        installed, drag, gone = swiping(a)

        def mid(sel):
            a.js(f"document.querySelector({sel!r}).scrollIntoView({{ block: 'center' }})")
            time.sleep(.2)
            return a.js(f"(() => {{ const r = document.querySelector({sel!r}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }})()")
        # Each page: how it's opened, whether it's up, somewhere on it with no swipe of its own, and something that has one.
        a.ev("goTo('vocab')")
        a.until("!!document.querySelector('#vocab-family-panel:not(:disabled)')", 'families')
        pages = {
            'Word families': ("goTo('vocab'); els.vocabFamilyPanel.click()", '#vocab-families', '#vocab-family-help', None),
            'Phrases': ("goTo('vocab'); els.vocabPhrasePanel.click(); if (!document.querySelector('#vocab-phrase-rows tr[data-key]')) els.vocabPhraseExpand.click()", '#vocab-phrases', '#vocab-phrase-help', '#vocab-phrase-rows tr[data-key]'),
            'Marking words': ("goTo('vocab'); startVocabRun(VOCAB_MOST_USED)", '#vocab-run', None, '#vocab-card'),
            "A Grammar section's quiz": ("goTo('grammar'); goGrammarPage('learn'); (() => { const ch = grammarChapter(); startGrammarRun(ch, ch.sections.find((x) => grammarRun(ch, x).length >= 3)); })()", '.gr-run-back', '.gr-run-back', None),
            'A Dictionary letter': ("goTo('dictionary'); state.dictLetter = 'ก'; renderDictionary()", '#dict-table', '#dict-head', '#dict-table tr[data-key]'),
        }
        for name, (go, up, plain, own) in pages.items():
            for app in (True, False):
                installed(app)
                where = 'installed' if app else 'in a tab'
                a.ev(go)
                a.until(f"!!document.querySelector({up!r}).getClientRects().length", name)
                if plain:
                    x, y = mid(plain)
                    for way, dx, dy in (('short', 45, 4), ('down', 20, 90), ('left', -150, 4)) if app else ():
                        drag(x, y, dx, dy)
                        a.ok(f'{name}: a swipe {way} stays, in place', a.shown(up) and gone())
                        x, y = mid(plain)
                    wide = drag(x, y, 150, half='document.documentElement.scrollWidth <= innerWidth')
                    a.ok(f'{name}, {where}: a swipe right goes back, the page no wider on the way', not a.shown(up) and gone() and wide, wide)
                    a.ev(go)
                    a.until(f"!!document.querySelector({up!r}).getClientRects().length", name)
                if own:
                    y = mid(own)[1]
                    was = a.js(f"document.querySelector({own!r}).textContent")
                    drag(8, y, 200)
                    a.ok(f'{name}, {where}: from the edge over its own swipe: ' + ('back' if app else "Safari's, so nothing"), a.shown(up) != app and gone())
                    if not app and own != '#vocab-card':
                        x, y = mid(own)
                        drag(x - 60, y, 160)
                        a.ok(f'{name}: a row swiped from the middle keeps its own', a.shown(up) and a.js("!!document.querySelector('.swipe-acts')"), a.js("document.querySelector('.swipe-acts')?.offsetWidth ?? document.querySelector('.toast')?.textContent"))
                        a.ev("document.body.click()")
        # The word dialog's ‹ from the edge, its map zoomed in too.
        for app in (True, False):
            installed(app)
            a.ev("hideWordPop(); goTo('home')")
            a.ev("(() => { const k = [...kids.keys()].find((x) => x.startsWith('ใจ::')); showWordPop(null, cardOf(k)); showFamilyPop(k); })()")
            a.js("document.querySelectorAll('.wf-zoom button')[1].click()")
            time.sleep(.6)
            drag(8, 350, 200)
            a.ok('a zoomed map, from the edge: ' + ('back to the word' if app else "Safari's"), a.shown('.pop-word') == app)
        a.clean('swiping back')
        return a


@test
def swipe_close(open_app):
    """A dialog with only a ✕ closes by a swipe right; one with a ‹ goes back a step first."""
    with open_app() as a:
        a.ws.call('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
        a.ev("loadFamilies()")
        installed, drag, gone = swiping(a)
        # A dialog with nothing to go back to closes by it; with a ‹, one step at a time; the ones answered by a swipe don't.
        installed(True)
        word = "showWordPop(null, state.cardIndex.get([...kids.keys()].find((x) => x.startsWith('ใจ::'))).card)"
        closing = {
            'a word': (f"hideWordPop(); goTo('home'); {word}", '#word-modal'),
            'the topic picker': ("setView('wordlist', { section: 'words' }); openDeckPicker()", '#deck-picker'),
            'Settings': ('openSettings()', '#settings-modal'),
            'the list chooser': ("createList('One'); createList('Two'); openMoveWords([...kids.keys()].slice(0, 1), 'x', null)", '#move-modal'),
        }
        for name, (go, up) in closing.items():
            for x in (195, 8):
                a.ev(go)
                a.until(f"!!document.querySelector({up!r}).getClientRects().length", name)
                time.sleep(.25)
                y = a.js(f"(() => {{ const r = document.querySelector('{up} .modal-panel').getBoundingClientRect(); return r.top + r.height / 2; }})()")
                drag(max(x, a.js(f"document.querySelector('{up} .modal-panel').getBoundingClientRect().left") + 5), y, 40)
                a.ok(f'{name}: a short swipe right stays, in place', a.shown(up) and gone())
                drag(max(x, a.js(f"document.querySelector('{up} .modal-panel').getBoundingClientRect().left") + 5), y, 160)
                a.ok(f"{name}: a swipe right closes it, from {'the edge' if x == 8 else 'the middle'}, the page unlocked", not a.shown(up) and gone() and not a.js("document.documentElement.classList.contains('modal-open')"))
        a.ev(f"goTo('home'); {word}; showFamilyPop([...kids.keys()].find((x) => x.startsWith('ใจ::')))")
        drag(195, 90, 160)
        a.ok('a word and its web: the first swipe is back', a.shown('#word-modal') and a.shown('.pop-word'))
        drag(195, 90, 160)
        a.ok('the second closes it', not a.shown('#word-modal'))
        a.ev("showStoryPop(null, state.decks.find((d) => d.passage))")
        a.ev(word)
        drag(195, 300, 160)
        a.ok('a word over a story: back to the story', a.shown('#word-modal') and not a.shown('.pop-word'))
        a.ev('hideWordPop()')
        a.ev("openSettings()")
        a.js("document.querySelector('#settings-section .settings-cat > summary').click()")
        time.sleep(.3)
        drag(195, 300, 160)
        a.ok("Settings, a section: back to its list, not closed", a.shown('#settings-modal') and not a.js("document.querySelector('#settings-modal').classList.contains('in-cat')"))
        a.ev('closeSettings()')
        a.clean('swiping dialogs closed')
        return a


@test
def story_openers(open_app):
    """A person's name isn't a new word; Home's words that open stories: ten at most, only for stories not read, and true to what it says."""
    with open_app() as a:
        named = "state.decks.find((d) => d.passage && storyWordsOf(d).some((w) => isPersonName(d.cards.find((c) => c.thai === w))))"
        who = a.ev(f"(() => {{ const d = {named}; return storyWordsOf(d).filter((w) => isPersonName(d.cards.find((c) => c.thai === w))); }})()")
        n = a.ev(f"(() => {{ const d = {named}; return storyWordsOf(d).length; }})()")
        a.ev(f"goTo('stories'); showStoryPop(null, {named})")
        a.ok("a story's new words: all but its names", a.text('.story-new').strip() == f'{n - len(who)} new words', [a.text('.story-new'), n, who])
        a.ev('hideWordPop()')
        a.ev("loadVocabFreq()")
        offer = "trySuggestions(progressKnown()).find((x) => x.kind === 'story-openers')"
        a.ok('nothing known: not offered', not a.ev(f"!!{offer}"))
        for top in (300, 1000, 2000):
            a.ev(f"(() => {{ const st = loadStore(); st.known = {{}}; st.knownAt = {{}}; st.knownCards = {{}}; vocabFreq.words.slice(0, {top}).forEach((w) => {{ st.known[w] = 1; st.knownAt[w] = Date.now(); }}); saveStore(st); reconcileKnownNow(); }})()")
            got = a.ev("""(() => { const sets = vocabStorySets(knownMap()); const t = performance.now(); const o = storyOpeners(sets); const ms = performance.now() - t;
              if (!o) return null;
              const learnt = new Set(o.cards.map(cardKey));
              const then = [...sets.almost, ...sets.far].filter((x) => x.missing.filter((w) => !learnt.has(cardKey(storyNewCard(x.story, w)))).length <= 1).map((x) => x.story.id);
              return { ms, n: o.cards.length, words: o.cards.map((c) => c.thai), names: o.stories.map((d) => d.name), ids: o.stories.map((d) => d.id), then, title: OFFER?.title, ready: sets.ready.length }; })()""".replace('OFFER', offer))
            a.ok(f'top {top}: ten words at most, for two stories or more', got and 1 <= got['n'] <= 10 and len(got['ids']) >= 2, got)
            a.ok(f'top {top}: each of them then readable', set(got['ids']) <= set(got['then']), got)
            a.ok(f'top {top}: Home says so', got['title'] == f"Learn {got['n']} word{'s' * (got['n'] > 1)} to read {len(got['ids'])} more stories", got['title'])
        ready = lambda: a.ev("vocabStorySets(knownMap()).ready.map((x) => x.story.id)")
        # Learnt: marked known from each word's dialog, the stories come to Ready.
        a.ev("goTo('home'); renderProgress()")
        a.ev(f"{offer}.go()")
        rows = a.ev('currentScope().cards.map(cardKey)')
        a.ok('opens on List, those words', a.ev('[state.view, state.kind, currentScope().id]') == ['wordlist', 'words', 'try:story-openers'] and len(rows) == got['n'], rows)
        for k in rows:
            a.ev(f"showWordPop(null, state.cardIndex.get({json.dumps(k)}).card)")
            a.js("[...document.querySelectorAll('#word-modal button')].find((b) => b.textContent.includes('I know this word')).click()")
            a.ev('hideWordPop()')
        a.ok('learnt: its stories are Ready', set(got['ids']) <= set(ready()), set(got['ids']) - set(ready()))
        # Every story read: nothing to open.
        a.ev("(() => { const st = loadStore(); st.storiesRead = Object.fromEntries(state.decks.filter((d) => d.passage).map((d) => [d.id, Date.now()])); saveStore(st); })()")
        a.ok('all read: not offered', not a.ev(f"!!{offer}"))
        a.clean('words that open stories')
        return a


@test
def home_lists(open_app):
    """Home's links to lists for now, each tapped: words and phrases new to you open on List, ones you've studied on Cards (2027-01-02)."""
    want = {  # the set's name: where its link opens, and for what kind
        'new-words': ('wordlist', 'words'), 'ready-phrases': ('wordlist', 'phrases'), 'story-words': ('wordlist', 'words'), 'story-openers': ('wordlist', 'words'),
        'fading': ('flashcards', 'words'), 'fading-phrases': ('flashcards', 'phrases'), 'slipping': ('flashcards', 'words'),
    }
    panels = {  # its links outside Try next: the button's text
        'next-step': ('wordlist', 'words', r'common words? takes? you to'), 'next-most-used': ('wordlist', 'words', r'more with the next'),
        'newest': ('flashcards', 'words', r'^Refresh your \\d+ newest'), 'slipping': ('flashcards', 'words', r'^Practise these'),
    }
    with open_app() as a:
        # 600 of the most used known, one in twelve said not to be; words and phrases last answered a month ago, and words missed often.
        a.ev("""(() => { const st = loadStore(); const now = Date.now(); st.known = {}; st.knownAt = {}; st.items ||= {};
          vocabFreq.words.slice(0, 600).forEach((w, i) => { st.known[w] = i % 12 === 5 ? 0 : 1; st.knownAt[w] = now - i * 1000; });
          const decks = state.decks.filter(listedTopic); const it = (o) => ({ due: now, last: now - 30 * 864e5, ...o });
          const words = decks.filter((d) => !d.phrases).flatMap((d) => d.cards).filter((c) => !isPhraseCard(c) && st.known[c.thai] !== 0);
          const phrases = decks.filter((d) => d.phrases).flatMap((d) => d.cards).filter(isPhraseCard);
          [...words.slice(0, 10), ...phrases.slice(0, 8)].forEach((c) => { st.items[itemKeyOf(cardKey(c), 'th-en')] = it({ s: 5, d: 5, h: '1111', reps: 4, lapses: 0 }); });
          words.slice(10, 14).forEach((c) => { st.items[itemKeyOf(cardKey(c), 'th-en')] = it({ s: 1, d: 8, h: '0101', reps: 6, lapses: 3 }); });
          saveStore(st); reconcileKnownNow(); })()""")
        home = "goTo('home'); renderProgress()"

        def opened(name, view, kind, what):
            a.until("state.view !== 'home'", f'{name} to open')
            at = a.ev('[state.view, state.kind, currentScope().id, currentScope().cards.length]')
            a.ok(f'{name} ({what}): on {view}', at[:3] == [view, kind, f'try:{name}'] and at[3] > 0, at)
            a.ok(f'{name} ({what}): that page shown', a.shown('#wordlist-section tbody tr') if view == 'wordlist' else a.shown('#card') and not a.shown('#wordlist-section'))
            a.clean(name)
        for name, (view, kind) in want.items():
            a.ev(home)
            title = a.ev(f"trySuggestions(progressKnown()).find((s) => s.kind === '{name}')?.title")
            if not a.ok(f'{name}: suggested', title):
                continue
            a.js("(() => { for (let b, n = 0; n < 30 && (b = document.querySelector('.pg-try-more')); n++) b.click(); })()")
            a.ok(f'{name}: its button', a.js(f"""(() => {{ const t = {json.dumps(title)}; const p = document.querySelector('.pg-try');
              const b = p.querySelector('.pg-try-title').textContent === t ? p.querySelector('.pg-fill') : [...p.querySelectorAll('.pg-try-alt')].find((x) => x.querySelector('.pg-try-alt-title').textContent === t);
              b?.click(); return !!b; }})()"""), title)
            opened(name, view, kind, title)
        for name, (view, kind, text) in panels.items():
            a.ev(home)
            said = a.js(f"(() => {{ const b = [...document.querySelectorAll('#progress-section button')].find((x) => new RegExp('{text}').test(x.innerText.trim())); b?.click(); return b?.innerText; }})()")
            if a.ok(f'{name}: its line on Home', said):
                opened(name, view, kind, said)
        return a


@test
def list_back(open_app):
    """A list for now's ‹: back to the story, or the place on Home, it was opened from, with Words on the topic it had; by a swipe from the edge too."""
    with open_app(size='390x763') as a:
        a.ws.call('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
        installed, drag, gone = swiping(a)
        a.ev(USED)
        a.ev("goTo('words'); selectDeck('greetings')")
        a.ok('a topic has none', not a.shown('#list-back'))
        # Home: as far down as it was, Show more still open; from List, and from Cards.
        for way in ('wordlist', 'flashcards'):
            a.ev("goTo('home')")
            a.tap('.pg-try-more')
            a.js("window.scrollTo(0, 400)")
            was = a.js("[window.scrollY, document.querySelectorAll('.pg-try-alt').length]")
            a.js("[...document.querySelectorAll('#progress-section button')].find((x) => /more with the next/.test(x.innerText)).click()")
            a.until("state.view === 'wordlist'", 'the list')
            a.ok(f'{way}: ‹ beside its name, 44 square, level with it', a.js("(() => { const b = document.getElementById('list-back').getBoundingClientRect(), d = document.getElementById('deck-button').getBoundingClientRect(); return b.width === 44 && b.height === 44 && b.right <= d.left && Math.abs((b.top + b.bottom) - (d.top + d.bottom)) < 2; })()"))
            a.clean(way)
            if way == 'flashcards':
                a.tap('[data-study-page=flashcards]')
            a.tap('#list-back')
            a.ok(f'{way}: back on Home, where it was', a.ev('state.view') == 'home' and a.js("[window.scrollY, document.querySelectorAll('.pg-try-alt').length]") == was, [was, a.js("[window.scrollY, document.querySelectorAll('.pg-try-alt').length]")])
            a.ev("goTo('words')")
            a.ok(f'{way}: Words on its topic again, Cards too', a.ev("[state.currentDeckId, state.flashScopeId]") == ['greetings', 'greetings'] and not a.shown('#list-back'), a.ev("[state.currentDeckId, state.flashScopeId]"))
        # A story, over Stories: its dialog again, as far down; a word learnt meanwhile is off its count. ‹, then the edge.
        pick = "state.decks.filter((d) => d.passage && storyWordsOf(d).length > 20).sort((x, y) => y.passage.length - x.passage.length)[0]"
        for way in ('tap', 'edge'):
            installed(way == 'edge')
            a.ev(f"goTo('stories'); showStoryPop(null, {pick})")
            n = int(a.text('.story-new').split()[0])
            a.js("document.getElementById('word-modal-body').scrollTop = 120")
            a.tap('.story-new')
            a.until("state.view === 'wordlist'", "the story's new words")
            a.ev("(() => { const c = currentScope().cards[0]; const st = loadStore(); markCards(st, c.thai, [c], true); saveStore(st); })()")
            if way == 'tap':
                a.tap('#list-back')
            else:
                y = a.js("(() => { const r = document.querySelector('#wordtable-body tr').getBoundingClientRect(); return r.top + r.height / 2; })()")
                drag(8, y, 160)
            a.until('storyShown()', f'{way}: the story again')
            a.ok(f'{way}: over Stories, as far down', a.ev('[state.view, state.kind]') == ['reading', 'stories'] and a.js("document.getElementById('word-modal-body').scrollTop") == 120 and gone())
            a.ok(f'{way}: one fewer new word', int(a.text('.story-new').split()[0]) == n - 1, [n, a.text('.story-new')])
            a.ev('hideWordPop()')
        # From itself: a story opened from a list of another story's new words, and its new words. Back is each in turn.
        two = f"(() => {{ const ds = state.decks.filter((d) => d.passage && storyWordsOf(d).length > 20); return [ds[0], ds[1]]; }})()"
        a.ev(f"goTo('stories'); showStoryPop(null, {two}[0])")
        a.tap('.story-new')
        names = [a.ev('currentScope().name')]
        a.ev(f"showStoryPop(null, {two}[1])")
        a.tap('.story-new')
        names.append(a.ev('currentScope().name'))
        a.tap('#list-back')
        a.ok('the second story, over the first list', a.ev(f"storyShown() && state.readingId === {two}[1].id") and a.ev('currentScope().name') == names[0] != names[1], [names, a.ev('currentScope().name')])
        a.ev('hideWordPop()')
        a.tap('#list-back')
        a.ok('then the first', a.ev(f"storyShown() && state.readingId === {two}[0].id && state.view === 'reading'"))
        a.ev('hideWordPop()')
        a.clean('back from a list for now')
        return a


@test
def back_forward(open_app):
    """← and → (app/back-forward.js) are Dev features': nothing of them while that's off."""
    ends = "JSON.stringify(['.trail-back', '.trail-forward'].map((s) => !document.querySelector(s).disabled))"
    with open_app() as a:
        a.ok('off: no buttons, no history of ours', not a.shown('.trail-btn') and not a.shown('#page-top') and a.js('history.length + String(history.state)') == a.js("(document.querySelector('.tab[data-view=words]').click(), history.length + String(history.state))"))
        a.ev("goTo('home'); openSettings()")
        a.js("document.getElementById('setting-dev-features').click()")
        a.ev('closeSettings()')
        a.ok('on: both there, nowhere to go', a.shown('.trail-back') and a.js(ends) == '[false,false]')
        return a


@test
def back_forward_browser(open_app):
    return back_forward_way(open_app, 'browser')


@test
def back_forward_installed(open_app):
    return back_forward_way(open_app, 'installed')


def edges(a, installed=True):
    """For the edge swipes: start afresh as installed (or not); a quick drag; and a pause for the page to settle."""
    a.ws.call('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
    if installed:
        a.ws.call('Page.addScriptToEvaluateOnNewDocument', source="Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })")
        a.reload()
    a.ev(USED)
    a.ev("goTo('words'); goTo('home'); applyBackForward()")

    def rest():
        a.ev('new Promise((r) => setTimeout(r, 30))')
        a.until('!nudgingTop', 'the page to settle')

    def touch(kind, *points):
        a.ws.call('Input.dispatchTouchEvent', type=kind, touchPoints=[{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(points)])

    def drag(x, dx, y=400, dy=3, half=None):
        touch('touchStart', (x, y))
        for i in range(1, 5):
            touch('touchMove', (x + dx * i / 4, y + dy * i / 4))
            time.sleep(.005)
        got = a.js(half) if half else None
        touch('touchEnd')
        rest()
        return got

    def go(how):  # as the tap it is
        a.ev(f"(window.dispatchEvent(new Event('click')), (() => {{ {how} }})())")
        rest()
    return rest, touch, drag, go


EDGE_AT = "JSON.stringify([placeAt(), state.view, state.section, pageNow(), Math.round(scrollY), !!wordPop, state.settingsOpen])"
EDGE_LEFT = "[...document.querySelectorAll('.edge-arrow, .swiping, .dragging, .swipe-acts, [style*=translateX]')].filter((e) => e.checkVisibility()).length"


def back_forward_edge(open_app, half):
    """Installed, every page: a swipe in from the left edge is back, from the right edge forward, whatever's under it."""
    with open_app(store={'settings': {'devFeatures': True}}) as a:
        rest, touch, drag, go = edges(a)
        for name, how in list(PAGES.items())[half::2]:
            go("goTo('numbers')" if not name.startswith('Numbers') else "goTo('typing')")  # quicker to draw than Home
            before = a.ev(EDGE_AT)
            go(how)
            a.js('window.scrollTo(0, 150)')
            rest()
            page = a.ev(EDGE_AT)
            drag(6, 130)
            back = a.ev(EDGE_AT)
            drag(a.w - 6, -130)
            again = a.ev(EDGE_AT)
            a.ok(f'{name}: the left edge is back, the right forward', before != page and back == before and again == page, [before, page, back, again])
            a.ok(f'{name}: nothing left behind', a.js(EDGE_LEFT) == 0, a.js(EDGE_LEFT))
        a.clean('from the edges')
        return a


@test
def back_forward_edges(open_app):
    return back_forward_edge(open_app, 0)


@test
def back_forward_edges_2(open_app):
    return back_forward_edge(open_app, 1)


@test
def back_forward_edge_ways(open_app):
    """What an edge swipe leaves alone: a short or downward one, a card or row with nowhere to go that way, the writing pad, the tab bar;
    over a dialog and Settings; and none of it in a tab, or with Dev features off."""
    at = lambda a: a.ev('placeAt()')
    with open_app(store={'settings': {'devFeatures': True}}) as a:
        rest, touch, drag, go = edges(a)
        right = a.w - 6
        # A card and a row, with nowhere forward: theirs from the edge; then forward is, over the same.
        go("setView('flashcards', { section: 'words' })")
        card = "document.getElementById('card').innerText"
        was, n = a.js(card), at(a)
        drag(a.w - 14, -130)
        time.sleep(.35)
        a.ok('a card from the right edge, nowhere forward: the next card', at(a) == n and a.js(card) != was)
        go("goTo('numbers')")
        drag(6, 130)
        time.sleep(.35)
        was = a.js(card)
        drag(a.w - 14, -130)
        a.ok('and with somewhere, forward, the card as it was', at(a) == n + 1 and a.ev('pageNow()') == 'numbers', a.ev(EDGE_AT))
        drag(6, 130)
        time.sleep(.35)
        a.ok('back to the card it was', a.js(card) == was)
        drag(250, -130)
        time.sleep(.35)
        a.ok("the middle is still the card's", at(a) == n and a.js(card) != was)
        # Short, down and a second finger: nothing, and the arrow fills only once far enough.
        for what, dx, dy in (('short', 60, 3), ('down', 30, 200)):
            drag(6, dx, 300, dy)
            a.ok(f'{what}: stays, nothing left behind', at(a) == n and a.js(EDGE_LEFT) == 0)
        shown = "JSON.stringify([...document.querySelectorAll('.edge-arrow')].map((e) => [e.classList.contains('ready'), Math.round(e.getBoundingClientRect().left)]))"
        time.sleep(.35)
        half = json.loads(drag(6, 50, half=shown))
        full = json.loads(drag(6, -2, half=shown))
        a.ok('half way, the arrow is part out and not filled', len(half) == 1 and not half[0][0] and -44 < half[0][1] < 12 and full == [], [half, full])
        touch('touchStart', (6, 400))
        for x in (40, 80, 120):
            touch('touchMove', (x, 400))
        a.ok('far enough, out and filled', json.loads(a.js(shown)) == [[True, 12]], a.js(shown))
        touch('touchStart', (120, 400), (200, 500))
        touch('touchEnd')
        rest()
        a.ok('a second finger calls it off', at(a) == n and a.js(EDGE_LEFT) == 0, a.ev(EDGE_AT))
        # The writing pad is drawn on right up to its side; its margin is the edge.
        go("goAlphaPage('write')")
        a.until("!!document.querySelector('#write-canvas').getClientRects().length", 'the pad')
        n = at(a)
        box = json.loads(a.js("JSON.stringify((({ left, top, height }) => [left, top + height / 2])(document.querySelector('#write-canvas').getBoundingClientRect()))"))
        drag(box[0] + 4, 130, box[1])
        a.ok('drawing from its side draws', at(a) == n and box[0] + 4 < 24 and a.ev('write.strokes.length') == 1, [box, a.ev('write.strokes.length')])
        drag(box[0] - 5, 130, box[1])
        a.ok('beside it is back', at(a) == n - 1)
        # A dialog: left is its own, a step back; right is forward, over it too. A press on the tab bar's edge still closes it.
        go("setView('wordlist', { section: 'words' })")
        n = at(a)
        go('showWordPop(null, currentScope().cards[2])')
        go('showWordPop(null, currentScope().cards[4])')
        time.sleep(.3)
        a.ok('two words deep', at(a) == n + 2)
        for to in (n + 1, n):
            drag(6, 130)
            a.until(f'placeAt() === {to}', 'back from a word')
            time.sleep(.3)
        a.ok('left, twice: the list', not a.ev('!!wordPop'))
        drag(right, -130)
        a.ok('right: the first word', at(a) == n + 1 and a.ev('wordPop?.back.length') == 0)
        drag(right, -130)
        a.ok('right, over it: the second', at(a) == n + 2 and a.ev('wordPop?.back.length') == 1)
        time.sleep(.35)
        drag(6, 130)
        time.sleep(.35)
        a.tap('.tab[data-view=vocab]')
        rest()
        a.ok('the tab bar still leaves it', not a.ev('!!wordPop') and a.ev('pageNow()') == 'vocab')
        # Settings and a section, and back.
        n = at(a)
        go('openSettings()')
        go("document.querySelector('.settings-cat[data-cat=update] > summary').click()")
        a.ok('a section of Settings', at(a) == n + 2)
        for to in (n + 1, n):
            drag(6, 130)
            a.until(f'placeAt() === {to}', 'back in Settings')
            time.sleep(.35)
        drag(right, -130)
        a.ok('right: Settings', at(a) == n + 1 and a.ev('state.settingsOpen'))
        drag(right, -130)
        a.ok('right: its section', at(a) == n + 2 and a.js("document.querySelector('#settings-modal').classList.contains('in-cat')"))
        # The picker isn't a place: nothing moves under it.
        go("closeSettings(); setView('wordlist', { section: 'words' })")
        go("goTo('numbers')")
        drag(6, 130)
        n = at(a)
        go('openDeckPicker()')
        drag(right, -130)
        a.ok('the picker open: the right edge does nothing', at(a) == n and a.ev('state.pickerOpen'))
        drag(6, 130)
        a.ok('the left closes it, and only that', at(a) == n and not a.ev('state.pickerOpen'))
        time.sleep(.35)
        # Off: as before, nothing on a page without a ‹.
        a.ev("document.getElementById('setting-dev-features').click()")
        was = a.ev('pageNow()')
        drag(6, 130)
        a.ok('Dev features off: nothing', a.ev('pageNow()') == was and a.ev('placeAt()') == -1 and a.js(EDGE_LEFT) == 0)
        a.clean('the edges')
    with open_app(store={'settings': {'devFeatures': True}}) as b:
        rest, touch, drag, go = edges(b, installed=False)
        go("goTo('numbers')")
        n = at(b)
        drag(6, 130)
        b.ok("in a tab the edge is Safari's", at(b) == n and b.js(EDGE_LEFT) == 0)
        b.clean('the edges, in a tab')
        a.fails += b.fails
        a.count += b.count
    return a


OWN_BACKS = '#list-back, .vocab-done, #dict-back, .gr-run-back'


@test
def back_forward_ways(open_app):
    """The pages that had a ‹ of their own: none with the arrows on, and ← or a swipe right is a step back; a tab is its section's front
    page; a list gone through again ends; a story's Listen, an open lesson, a list deleted, and presses faster than the browser's history."""
    where = "JSON.stringify([placeAt(), pageNow(), vocabPart(pick(state, VOCAB)), state.dictLetter, storyPage(), state.readingId, getPreferences().grammarChapter || null, state.grammarQuiz?.run?.section.title || null])"
    vocab = "document.querySelector('.tab[data-view=vocab]').click()"
    with open_app(store={'settings': {'devFeatures': True}}) as a:
        a.ev(USED)
        a.ev("goTo('words'); goTo('home')")

        def rest():
            a.ev('new Promise((r) => setTimeout(r, 120))')
            a.until('!nudgingTop', 'the page to settle')

        def do(how):  # as the tap it is
            a.ev(f"(window.dispatchEvent(new Event('click')), (() => {{ {how} }})())")
            rest()

        def tap(sel):
            a.tap(sel)
            rest()

        def click(how):
            a.js(how)
            rest()

        def swipe():
            x, y = 120, a.h / 2
            a.ws.call('Input.dispatchTouchEvent', type='touchStart', touchPoints=[{'x': x, 'y': y}])
            for i in range(1, 9):
                a.ws.call('Input.dispatchTouchEvent', type='touchMove', touchPoints=[{'x': x + 20 * i, 'y': y + i / 2}])
                time.sleep(.015)
            a.ws.call('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
            time.sleep(.32)  # a click is swallowed for 300 ms after
            rest()

        def there_and_back(what, out, swipes=True):
            """Into it by `out`; out by ← and by a swipe, in again by → each time."""
            before = a.ev(where)
            click(out)
            inside = a.ev(where)
            a.ok(f'{what}: no ‹ of its own, one ←', not a.shown(OWN_BACKS) and a.js("[...document.querySelectorAll('.trail-back')].filter((e) => e.checkVisibility()).length") == 1)
            for how, go in (('←', lambda: tap('.trail-back')), ('a swipe right', swipe)):
                if how != '←' and not swipes:
                    continue
                go()
                a.ok(f'{what}: {how} is a step back', a.ev(where) == before != inside, [before, inside, a.ev(where)])
                tap('.trail-forward')
                a.ok(f'{what}: → has it again', a.ev(where) == inside, [inside, a.ev(where)])

        rest()
        click(vocab)
        a.until('!!compoundParts', 'the compounds')
        panel = "document.getElementById('vocab-%s-panel').click()"
        for name, swipes in (('phrase', False), ('compound', False), ('family', True)):  # the middle of the first two is their rows, whose swipe is their own
            there_and_back(name, panel % name, swipes)
            click(vocab)
            a.ok(f"{name}: Vocabulary's tab is its front page", a.shown('#vocab-home') and a.js('scrollY') == 0, a.ev(where))
        # A run: left for another page, the tab is the front page, ← the run. Going through again ends by ←, and → takes it up.
        do("startVocabRun(VOCAB_MOST_USED, 'all', { fromHome: true })")
        a.ok('a run: its name and count in the one row', a.text('.vocab-run-name#vocab-run-name') and a.text('#vocab-run-count').startswith('1 /') and not a.shown('.page-top') and not a.shown(OWN_BACKS))
        run = a.ev('state.vocabRun.thai')
        click("document.querySelector('.tab[data-view=words]').click()")
        click(vocab)
        a.ok('its tab, come back to: the front page, the run paused', a.shown('#vocab-home') and not a.shown('#vocab-run') and a.ev('!!getPreferences().vocabPasses[VOCAB_MOST_USED]'))
        tap('.trail-back')
        tap('.trail-back')
        a.ok('← twice: the run where it was', a.ev('state.vocabRun?.thai') == run)
        tap('.trail-back')
        a.ok('← from it: going through again has ended', a.shown('#vocab-home') and not a.ev('getPreferences().vocabPasses?.[VOCAB_MOST_USED]'))
        tap('.trail-forward')
        a.ok('→ takes it up again', a.ev('state.vocabRun?.thai') == run and a.ev('getPreferences().vocabPasses[VOCAB_MOST_USED].mode') == 'all')
        do("goTo('dictionary')")
        there_and_back('a letter', "document.querySelector('.dict-letter:not(:disabled)').click()", False)
        do("goTo('words')")
        do("pickMore(document.querySelector('.more-item[data-view=dictionary]'))")
        a.ok('the Dictionary from More: all its letters', a.shown('#dict-grid') and a.ev('state.dictLetter') is None)
        # A Grammar section's quiz, and the section it's of still open; then a change of chapter.
        do("goGrammarPage('learn')")
        a.js("document.querySelectorAll('#grammar-section .lesson-head')[1].click()")
        rest()
        opened = "[...document.querySelectorAll('#grammar-section .lesson-body')].filter((e) => e.checkVisibility()).length"
        there_and_back("a section's quiz", "[...document.querySelectorAll('#grammar-section .lesson-body button')].find((b) => b.checkVisibility() && /Quiz/.test(b.innerText)).click()", False)
        a.ok("a section's quiz says whose it is", a.shown('.gr-run-name') and a.ev('state.grammarQuiz.run.section.title') == a.text('.gr-run-name'))
        tap('.trail-back')
        a.ok('its section still open', a.js(opened) == 1)
        do("document.getElementById('deck-button').click()")
        click("document.querySelectorAll('#grammar-menu button')[2].click()")
        tap('.trail-back')
        a.ok('the chapter before, its section still open', a.js(opened) == 1)
        # Listen from a story: ← is the story, not the list.
        do("goTo('stories'); showStoryPop(null, state.decks.filter((d) => d.passage)[5])")
        story = a.ev('state.readingId')
        do("practiseStory('listen', storyById(state.readingId))")
        tap('.trail-back')
        a.ok('← from its Listen is the story', a.ev('[state.readingId, storyPage(), !!wordPop]') == [story, 'read', True], a.ev('[state.readingId, storyPage(), !!wordPop]'))
        a.ok("a dialog over the arrows keeps its own ways out", a.shown('#word-modal-close'))
        a.ev('hideWordPop()')
        rest()
        # One closed and another opened while the browser's history is still moving; then ← four times at once.
        ds = 'state.decks.filter((d) => d.passage)'
        do(f'showStoryPop(null, {ds}[0])')
        was = a.ev('placeAt()')
        a.js("document.getElementById('word-modal-close').click()")
        a.ev(f'new Promise((r) => setTimeout(r, 2)).then(() => showStoryPop(null, {ds}[1]))')
        a.ev('new Promise((r) => setTimeout(r, 400))')
        a.ok("the second story stays open, in the first one's place", a.ev('placeAt()') == was and a.ev(f'state.readingId === {ds}[1].id'), [was, a.ev(where)])
        a.js("for (let i = 0; i < 4; i++) [...document.querySelectorAll('.trail-back')].find((e) => e.checkVisibility())?.click()")
        a.until(f'placeAt() === {was - 4}', 'four quick steps back')
        # A list deleted: from elsewhere it's passed over; while it's showing, what replaces it takes its place.
        do("goTo('words')")
        at = a.ev('placeAt()')
        one = a.ev("createList('One').id")
        do(f"selectDeck(listScopeId('{one}'))")
        do("goTo('numbers')")
        a.ev(f"deleteList('{one}', {{ ask: false }})")
        rest()
        tap('.trail-back')
        a.ok('a deleted list is passed over', a.ev('placeAt()') == at and a.ev('pageNow()') == 'words', [at, a.ev(where)])
        two = a.ev("createList('Two').id")
        do(f"selectDeck(listScopeId('{two}'))")
        do(f"deleteList('{two}', {{ ask: false }})")
        a.ok("one deleted while it's showing isn't left behind", a.ev('placeAt()') == at + 1, [at, a.ev(where)])
        a.clean('the other ways')
        return a


@test
def back_forward_settings(open_app):
    """Settings and its sections are places: ← from a section is the list, from that the page; → and a tab's ← have them again. One ←
    on a phone; on a wider screen, where Settings is a dialog over the arrows, its own ‹ and ✕."""
    at = "JSON.stringify([placeAt(), pageNow(), state.settingsOpen, els.settingsModal.classList.contains('in-cat') && els.settingsTitle.textContent, Math.round(els.settingsSection.scrollTop), Math.round(scrollY)])"
    for size in ('390x664', '1280x800'):
        phone = size == '390x664'
        with open_app(size=size, store={'settings': {'devFeatures': True}}) as a:
            a.ev(USED)

            def rest():
                a.ev('new Promise((r) => setTimeout(r, 120))')
                a.until('!nudgingTop', 'the page to settle')

            def click(sel):
                a.js(f'document.querySelector({json.dumps(sel)}).click()')
                rest()

            def back():
                a.tap('#settings-modal .trail-back' if phone else '#settings-back, #settings-modal .modal-close')
                rest()

            rest()
            click('.tab[data-view=words]')
            a.js('window.scrollTo(0, 200)')
            rest()
            page = a.ev(at)
            click('.more-item[data-action=settings]' if phone else '#settings-button')
            a.js("document.getElementById('settings-section').scrollTop = 60")
            rest()
            down = a.ev(at)
            a.ok(f'{size}: Settings is a step', json.loads(down)[0] == json.loads(page)[0] + 1, [page, down])
            one = a.js("['.trail-back', '#settings-back', '#settings-modal .modal-close'].map((s) => [...document.querySelectorAll('#settings-modal ' + s.replace('#settings-modal ', ''))].filter((e) => e.checkVisibility()).length).join()")
            a.ok(f'{size}: {"one way back at the top" if phone else "its ✕"}', one == ('1,0,0' if phone else '0,0,1'), one)
            click('.settings-cat[data-cat=update] > summary')
            inside = a.ev(at)
            a.ok(f'{size}: a section is a step', json.loads(inside)[0] == json.loads(page)[0] + 2 and a.text('#settings-modal-title') == 'Install & Update', inside)
            one = a.js("[...document.querySelectorAll('#settings-modal :is(.trail-back, #settings-back)')].filter((e) => e.checkVisibility()).length")
            a.ok(f'{size}: one way back from it', one == 1, one)
            back()
            a.ok(f'{size}: back is the list, as far down', a.ev(at) == down, [down, a.ev(at)])
            back()
            a.ok(f'{size}: then the page, as far down', a.ev(at) == page, [page, a.ev(at)])
            a.tap('.trail-forward')
            rest()
            a.ok(f'{size}: → Settings again', a.ev(at) == down, [down, a.ev(at)])
            a.js('history.forward()')
            rest()
            a.ok(f'{size}: → its section', a.ev(at) == inside, [inside, a.ev(at)])
            if phone:  # another tab leaves it, and ← has it again
                click('.tab[data-view=vocab]')
                a.ok('a tab leaves it', not a.ev('state.settingsOpen') and a.ev('pageNow()') == 'vocab')
                a.tap('.trail-back')
                rest()
                a.ok('← has its section again', a.ev(at) == inside, [inside, a.ev(at)])
            click('#setting-dev-features')
            a.ok(f'{size}: off: no arrows, ‹ back', not a.shown('.trail-btn') and a.shown('#settings-back'))
            a.tap('#settings-back')
            a.ev('closeSettings()')
            a.ev("startVocabRun(VOCAB_MOST_USED)")
            a.until('!!state.vocabRun', 'a run')
            a.ok(f"{size}: off: Vocabulary's ‹ too", a.shown('#vocab-done') and not a.shown('.page-top'))
            a.clean(f'{size}: Settings')
    return a


def back_forward_way(open_app, way):
    """Every kind of place, back and forward through them all, each as it was left."""
    at = "JSON.stringify([state.view, state.section, ['words', 'phrases', 'stories'].includes(pageNow()) && currentScope()?.name, Math.round(scrollY), wordPop && [wordPop.back.length, els.wordModalTitle?.textContent || '', els.wordModalBody.innerText.slice(0, 60), Math.round(els.wordModalBody.scrollTop)]])"
    ends = "JSON.stringify(['.trail-back', '.trail-forward'].map((s) => !document.querySelector(s).disabled))"
    with open_app(store={'settings': {'devFeatures': True}}) as a:
        if way == 'installed':
            a.ws.call('Page.addScriptToEvaluateOnNewDocument', source="const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/standalone/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : mm(q));")
            a.reload()
        a.ev(USED)
        a.ev("goTo('words'); goTo('home'); applyBackForward()")
        length = a.js('history.length')

        def move(by):
            was = a.ev('placeAt()')
            a.tap('.trail-back' if by < 0 else '.trail-forward')
            a.until(f'placeAt() === {was + by}', f'{way}: step {by}')
            rest()

        def rest():
            a.ev('new Promise((r) => setTimeout(r, 30))')
            a.until('!nudgingTop', 'the page to settle (nudgeTopEdge)')

        places = []

        def go(what, how, step=True, js=False):
            """Somewhere by `how`; a step or not. What's noted is the place as it's left, by the next go."""
            rest()
            was = a.ev('placeAt()')
            if places:
                places[-1][1] = a.ev(at)
            a.js(how) if js else a.ev(f"(window.dispatchEvent(new Event('click')), (() => {{ {how} }})())")  # as the tap it is
            a.until(f'placeAt() === {was + step}', f'{way}: {what}, {"a" if step else "no"} step')
            rest()
            a.ok(f'{way}: {what}: {"one step" if step else "no step"}', a.ev('placeAt()') == was + step, [was, a.ev('placeAt()')])
            if step:
                places.append([what, None])

        places.append(['Home', None])
        a.until("!!document.querySelector('.pg-try-more')?.checkVisibility()", 'Home to draw')
        a.tap('.pg-try-more')
        a.js('window.scrollTo(0, 400)')
        go('Words', "document.querySelector('.tab[data-view=words]').click()", js=True)
        go('its Cards', "document.querySelector('[data-study-page=flashcards]').click()", step=False, js=True)
        go('and List', "document.querySelector('[data-study-page=wordlist]').click()", step=False, js=True)
        a.js('window.scrollTo(0, 300)')
        go('another topic', "selectDeck(state.decks.filter((d) => listedTopic(d) && !d.phrases)[3].id)")
        go('a word over it', "document.querySelector('#wordtable-body tr') && showWordPop(null, currentScope().cards[2])")
        go('a letter of it', "showLetterPop(null, alphaSets.consonants.cards[0])")
        a.ev("showWordPop(null, currentScope().cards[3])")
        rest()
        places.append(['a word from that', None])
        a.ok(f'{way}: ✕ is back to the letter', (a.js("document.getElementById('word-modal-close').click()"), rest(), a.ev('wordPop.back.length'))[-1] == 1 and a.js(ends) == '[true,true]')
        places.pop()
        go('Stories', "document.querySelector('.tab[data-view=stories]').click()", js=True)
        story = "state.decks.filter((d) => d.passage && storyWordsOf(d).length > 20).sort((x, y) => y.passage.length - x.passage.length)[0]"
        go('a story', f'showStoryPop(null, {story})')
        a.js("document.getElementById('word-modal-body').scrollTop = 120")
        go('its new words', "document.querySelector('.story-new').click()", js=True)
        go('another list for now', "openTrySet('story-new', 'Others', currentScope().cards.slice(0, 5).map(cardKey), 'words', 'wordlist')")
        go('Phrases', "goTo('phrases')")
        go('Alphabet', "goTo('alphabet'); setAlphaSet('consonants')")
        go('its vowels', "setAlphaSet('vowels')")
        go('Quiz there', "goAlphaPage('quiz')", step=False)
        go('Tones', "goTo('tones')")
        go('Grammar', "goGrammarPage('learn')")
        go('Classifiers', "goClfPage('flashcards')")
        go('another set', "applyClfSet('all')")
        go('Time', "goTimePage('explore')")
        go('Date', "document.querySelector('[data-time-kind=date]').click()", step=False, js=True)
        go('Numbers', "goNumberPage('quiz')")
        go('Typing', "goTo('typing')")
        go('Dictionary', "goTo('dictionary')")
        go('a letter in it', "document.querySelector('.dict-letter:not(:disabled)').click()", js=True)
        a.js('window.scrollTo(0, 250)')
        go('Vocabulary', "goTo('vocab')")
        go('a run', "startVocabRun(VOCAB_MOST_USED)")
        word = a.ev('state.vocabRun.thai')
        go('Home again', "goTo('home')")
        places[-1][1] = a.ev(at)
        a.ok(f'{way}: → has nowhere to go', a.js(ends) == '[true,false]')
        # All the way back, then forward: each as it was left.
        n = len(places)
        for i in range(n - 2, -1, -1):
            move(-1)
            a.ok(f'{way}: ← {places[i][0]}', a.ev(at) == places[i][1], [places[i][1], a.ev(at)])
            if places[i][0] == 'a run':
                a.ok(f'{way}: the run where it was', a.ev('state.vocabRun?.thai') == word)
            if places[i][0] == 'Vocabulary':
                a.ok(f'{way}: its page, not the run', a.shown('#vocab-home') and not a.shown('#vocab-run'))
            if places[i][0] == 'its new words':
                a.ok(f'{way}: the first list, not the second, its name reused', a.ev('currentScope().cards.length') > 5)
        a.ok(f'{way}: Home, Show more still open, no further back', a.js(ends) == '[false,true]' and a.js("document.querySelectorAll('.pg-try-alt').length") > 2)
        for i in range(1, n):
            move(1)
            if i < n - 1:  # the last was Home at its top, and its Show more is as that one had it
                a.ok(f'{way}: → {places[i][0]}', a.ev(at) == places[i][1], [places[i][1], a.ev(at)])
        a.ok(f'{way}: the browser history is {"kept in step" if way == "browser" else "left alone"}', (a.js('history.length') > length) == (way == 'browser'))
        a.clean(f'{way}: back and forward')
        # Back off a list for now: Words is on its topic again, as by its ‹. And its ‹ is a step back itself.
        a.ev("goTo('home')")
        rest()
        a.ev("openTrySet('fading', 'Fading', currentScope() ? state.decks.find((d) => listedTopic(d) && !d.phrases).cards.slice(0, 6).map(cardKey) : [])")
        rest()
        was = a.ev('placeAt()')
        move(-1)
        a.ok(f'{way}: ← from a list for now gives Words its topic', not a.ev('state.kindScopes.words').startswith('try:'), a.ev('state.kindScopes.words'))
        move(1)
        a.ok(f'{way}: → the list', a.ev('state.currentDeckId') == 'try:fading')
        a.js("document.getElementById('list-back').click()")  # hidden, but what a swipe right falls back on
        a.until(f'placeAt() === {was - 1}', f'{way}: ‹ is a step back')
        a.ok(f'{way}: ‹: on Home, → has the list', a.ev('state.view') == 'home' and a.js(ends) == '[true,true]')
        # A story from Home opens over Stories: closed, ← is Home, not the story again.
        a.ev(f"goTo('stories'); showStoryPop(null, {story})")
        rest()
        a.key('Escape')
        rest()
        a.ok(f'{way}: closed to Stories', a.ev('state.view') == 'reading' and not a.ev('!!wordPop'))
        move(-1)
        a.ok(f'{way}: ← Home', a.ev('state.view') == 'home')
        # The picker over the page: the press closes it, and that's all.
        a.ev("goTo('words')")
        rest()
        a.ev('openDeckPicker()')
        was, view = a.ev('placeAt()'), a.ev('state.view')
        x, y = json.loads(a.js("(() => { const r = [...document.querySelectorAll('.trail-back')].find((e) => e.checkVisibility()).getBoundingClientRect(); return JSON.stringify([r.left + 22, r.top + 28]); })()"))
        a.ws.call('Input.dispatchTouchEvent', type='touchStart', touchPoints=[{'x': x, 'y': y}])
        a.ws.call('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
        a.until('!state.pickerOpen', f'{way}: the picker to close')
        time.sleep(.4)
        a.ok(f'{way}: ← over the picker only closes it', a.ev('placeAt()') == was and a.ev('state.view') == view, [was, a.ev('placeAt()'), a.ev('state.view')])
        if way == 'browser':
            a.ev('openSettings()')
            a.js('history.back()')
            a.until('!state.settingsOpen', "the browser's back to close Settings")
            time.sleep(.2)
            a.ok("browser: its back closes Settings, and that's all", a.ev('placeAt()') == was and a.ev('state.view') == view, [was, a.ev('placeAt()')])
            a.ev("selectDeck(state.decks.filter((d) => listedTopic(d) && !d.phrases)[5].id)")
            rest()
            name = a.ev('currentScope().name')
            a.ev("goTo('numbers')")
            rest()
            a.reload()
            a.ok('reloaded: Home, with nowhere to go back to', a.ev('state.view') == 'home' and a.js(ends) == '[false,false]')
            a.js('history.back()')
            a.until("pageNow() === 'words'", "the page before, from the browser's own entry")
            a.ok('reloaded: on its topic, and ← goes on from there', a.ev('currentScope().name') == name and a.js(ends) == '[true,true]', [name, a.ev('currentScope().name'), a.js(ends)])
            # Home as it opens, over an older Home: the browser's back isn't spent on it.
            a.ev("goTo('words')")
            rest()
            a.ev("goTo('home')")
            rest()
            a.ev("goTo('numbers')")
            rest()
            a.reload()
            a.js('history.back()')
            a.until("pageNow() === 'words'", 'the page before the older Home')
        a.clean(f'{way}: the rest')
    return a


@test
def story_lines_known(open_app):
    """In stories puts the lines with the fewest other words you don't know first (lineNewWords), of as many one a story first."""
    order = "storyExamples(state.cardIndex.get(KEY).card).map((x) => ({ id: x.d.id, say: x.say, rank: x.rank, fresh: x.fresh, words: x.words.filter((w) => !w.label && w.w !== 'บ้าน').map((w) => w.w), own: x.d.cards.map((c) => c.thai) }))"
    with open_app() as a:
        key = a.ev("[...state.cardIndex.keys()].find((k) => k.startsWith('บ้าน::') && storyExamples(state.cardIndex.get(k).card).length > 20)")
        get = lambda: json.loads(a.ev(f"JSON.stringify({order.replace('KEY', json.dumps(key))})"))
        old = get()
        seen = set()
        lead = [x for x in old if not (x['id'] in seen or seen.add(x['id']))]
        a.ok('nothing known: easiest, then shortest, one a story first', old[:len(lead)] == lead and [(x['rank'], len(x['say'])) for x in lead] == sorted((x['rank'], len(x['say'])) for x in lead), old[:3])
        far = next(x for x in reversed(old) if len(set(x['words'])) > 5)
    known = {w: 1 for w in far['words']}
    with open_app(store={'prefs': {'setupDone': True}, 'known': known, 'knownAt': {w: 1 for w in known}}) as a:
        new = get()
        a.ok('the same lines, in another order', sorted(x['say'] for x in new) == sorted(x['say'] for x in old) and new != old)
        a.ok('a line whose other words you know, far down before: now in the first three', far['say'] in [x['say'] for x in new[:3]], [far['say'], new[:2]])
        a.ok('a word known in another meaning is new: เย็น "cool", not its "evening"', new[0]['say'] != far['say'] or 'เย็น' not in known or new[0]['fresh'] == 1, new[0])
        a.ok('fewest new words first', [x['fresh'] for x in new] == sorted(x['fresh'] for x in new) and new[-1]['fresh'] > 0)
        several = set(a.ev(f"{json.dumps(list(known))}.filter((w) => knownLook().split(w))"))  # known in one meaning: new where it has another
        names = set(a.ev("state.decks.filter((d) => d.passage).flatMap((d) => d.cards).filter(isPersonName).map((c) => c.thai)"))  # never new
        def off(x):
            own = {w for w in x['words'] if w in x['own']} - names
            return not len(own - set(known)) <= x['fresh'] <= len(own - (set(known) - several))
        a.ok('counted right, not the word itself nor a name', not [x for x in new if off(x)], [x for x in new if off(x)][:2])
        runs = {}
        for x in new: runs.setdefault(x['fresh'], []).append(x['id'])
        a.ok('of as many, one a story first', all(len(set(ids[:len(set(ids))])) == len(set(ids)) for ids in runs.values()))
        a.ev(f"showWordPop(null, state.cardIndex.get({json.dumps(key)}).card)")
        a.ok('so shown', a.js("[...document.querySelectorAll('.ctx-line')].map((e) => e.dataset.say)") == [x['say'] for x in new[:3]])
        a.clean('In stories by what you know')
        return a


@test
def story_senses(open_app):
    """In stories shows the card's own meaning (lineHasSense), a classifier's where it counts something, and none if there's none; Read's words open it too."""
    with open_app() as a:
        ens = lambda key: json.loads(a.ev(f"JSON.stringify(storyExamples(state.cardIndex.get({key!r}).card).map((x) => [x.d.id, x.line.th, x.line.en]))"))
        for key, right, wrong in (('เขา::hill / mountain', 'mountain', ' he '), ('แขก::guest, visitor', 'guest', 'Indian'), ('คาด::to fasten, wear (a belt)', 'belt', 'expect'), ('ปั๊ม::petrol station (casual)', 'petrol station', 'cuts keys')):
            got = ens(key)
            a.ok(f'{key}: its own lines', got and any(right in e for _, _, e in got) and not any(wrong in e for _, _, e in got), got[:4])
        a.ok('a classifier: only where a number is before it', ens('ร้าน::(classifier) shops, stalls') and all('|ร้าน' in th for _, th, _ in ens('ร้าน::(classifier) shops, stalls')), ens('ร้าน::(classifier) shops, stalls')[:3])
        a.ok('one meaning only: as ever', len(ens('เตียง::bed')) >= 12)
        # Every line shown says its meaning, by the story's card, its own `senses` or a number before it.
        a.ok('a line of one meaning is no line of another', a.ev("""(() => { const seen = new Map(); for (const [k, e] of state.cardIndex) { if (k.includes('(classifier)') || !e.deckIds.some((id) => listedTopic(deckOfId(id)))) continue;
          const t = e.card.thai; if (!['ตา', 'หน้า', 'แต่', 'ชา', 'สาย', 'หก'].includes(t)) continue;
          for (const x of storyExamples(e.card)) { const at = t + x.say; if (seen.has(at)) return false; seen.set(at, k); } } return seen.size > 100; })()"""))
        a.ev("showWordPop(null, state.cardIndex.get('พยาธิ::illness (medical)').card)")
        a.ok('none in its meaning: no In stories', not a.js("!!document.querySelector('.pop-context')"))
        a.ev('hideWordPop()')
        a.ev("showStoryPop(null, state.decks.find((d) => d.id === 'rs-bird-watching'))")
        a.js("[...document.querySelectorAll('.reader-line')].find((r) => r.dataset.say.includes('มีแต่')).querySelectorAll('.rw').forEach((w) => { if (w.textContent === 'แต่') w.click(); })")
        time.sleep(.3)
        a.ok('a word tapped in a story opens its meaning in that line', 'nothing but' in a.text('#word-modal'), a.text('#word-modal')[:200])
        a.clean('story senses')
        return a


@test
def picker_tabs(open_app):
    """Changing a picker's tab keeps what's in its search and applies it there, in every picker (2026-12-24, the user's call)."""
    with open_app() as a:
        wid = a.ev("""(() => { ['Water list', 'Other'].forEach((n) => { createList(n, { target: false }); createList(n, { kind: 'phrases', target: false });
            createStoryList(n, { target: false }); createAlphaList(n); createClfList(n); }); return createList('Adding to', { target: false }).id; })()""")
        pickers = {'Words': "goTo('words'); openDeckPicker()", 'Phrases': "goTo('phrases'); openDeckPicker()", 'Stories': "goTo('stories'); openDeckPicker()",
                   'Add words': f"goTo('words'); openAddWords('{wid}')", 'Vocabulary': "goTo('vocab'); openDeckPicker({ vocab: true })",
                   'Typing': "goTo('typing'); openDeckPicker({ typing: true })", 'Letters': "goTo('alphabet'); openDeckPicker({ letters: true })",
                   'Classifiers': "goTo('classifiers'); openClfPicker()"}
        look = """(() => { const t = document.querySelector('#deck-picker-tree'); return { q: document.querySelector('#deck-picker-search').value, text: t.innerText,
            lists: [...t.querySelectorAll('.list-row')].map((r) => r.querySelector('.deck-row-name').textContent) }; })()"""
        def type_in(q):
            a.js(f"(() => {{ const b = document.querySelector('#deck-picker-search'); b.value = {q!r}; b.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()")
        for name, go in pickers.items():
            a.ev(f"(() => {{ if (state.pickerOpen) closeDeckPicker(); {go}; }})()")
            a.ok(f'{name}: opens with no search', a.js(look)['q'] == '')
            a.tap('[data-picker-tab=topics]')
            whole = a.js(look)['text']
            type_in('water')
            found = a.js(look)['text']
            a.ok(f'{name}: the search narrows the topics', found != whole)
            a.tap('[data-picker-tab=mine]')
            p = a.js(look)
            both = 2 if name == 'Typing' else 1  # word lists and phrase lists
            a.ok(f'{name}: kept, and applied to your lists', p['q'] == 'water' and p['lists'] == ['Water list'] * both, p)
            if name == 'Typing':
                a.tap('[data-picker-tab=typing]')
                p = a.js(look)
                a.ok('Typing: and to its own tab', p['q'] == 'water' and 'Nothing matches' in p['text'], p)
            a.tap('[data-picker-tab=topics]')
            p = a.js(look)
            a.ok(f'{name}: and back on the topics', p['q'] == 'water' and p['text'] == found, p['q'])
            type_in('')
            a.ok(f'{name}: cleared, all of them again', a.js(look)['text'] == whole)
        a.clean('picker tabs')
        return a


@test
def list_order(open_app):
    """Your lists are last used first wherever they're shown, and the pickers' rows say how many are in each (2026-12-25, the user's
    request): by when each was made, changed or opened, a list from before those times last, a long name cut and not its count."""
    long = 'A list with a name much too long for its row on a phone'
    with open_app() as a:
        a.ev("""(() => { const s = loadStore(), day = 864e5, now = Date.now();
          const cards = (p) => state.decks.find((d) => listedTopic(d) && !!d.phrases === p).cards.map(cardKey), st = state.decks.filter((d) => d.passage).map((d) => d.id);
          const of = (k, items, kind) => ['Old', 'Edited', 'Opened', 'LONG'].map((name, i) => ({ id: k + i, name, [items.key]: items.of.slice(0, i + 1), ...(kind ? { kind } : {}),
            ...(i ? { changed: now - (10 - i) * day } : {}) }));
          s.lists = [...of('w', { key: 'words', of: cards(false) }), ...of('p', { key: 'words', of: cards(true) }, 'phrases')];
          s.storyLists = of('s', { key: 'stories', of: st }); s.alphaLists = of('a', { key: 'letters', of: ['abc:ก', 'abc:ข', 'abc:ค', 'abc:ง'] });
          s.clfLists = of('c', { key: 'clfs', of: ['คน', 'ตัว', 'อัน', 'เล่ม'] }); saveStore(s); })()""".replace('LONG', long))
        a.reload()
        rows = """[...document.querySelectorAll('#deck-picker-tree .list-row')].map((r) => [r.querySelector('.deck-row-name').textContent, r.querySelector('.list-row-count').textContent])"""
        pickers = {'Words': ("goTo('words'); openDeckPicker()", 'w'), 'Phrases': ("goTo('phrases'); openDeckPicker()", 'p'), 'Stories': ("goTo('stories'); openDeckPicker()", 's'),
                   'Letters': ("goAlphaPage('letters'); openDeckPicker({ letters: true })", 'a'), 'Classifiers': ("goTo('classifiers'); openClfPicker()", 'c')}
        def show(go):
            a.ev(f"(() => {{ if (state.pickerOpen) closeDeckPicker(); {go}; }})()")
            a.until('state.pickerOpen', 'the picker')  # Classifiers' waits for its data the first time
            a.tap('[data-picker-tab=mine]')
            return a.js(rows)
        o, e, p, n = ['Old', ' · 1'], ['Edited', ' · 2'], ['Opened', ' · 3'], [long, ' · 4']
        for name, (go, k) in pickers.items():
            got = show(go)
            a.ok(f'{name}: by when changed, one with no time last, each with its count', got == [n, p, e, o], got)
            fit = a.js("""[...document.querySelectorAll('#deck-picker-tree .list-row')].map((r) => { const n = r.querySelector('.deck-row-name'), c = r.querySelector('.list-row-count').getBoundingClientRect(),
                b = r.getBoundingClientRect(); return { cut: n.scrollWidth > n.clientWidth, h: b.height, in: c.right <= b.right && c.width > 0, muted: getComputedStyle(r.querySelector('.list-row-count')).color !== getComputedStyle(n).color }; })""")
            a.ok(f'{name}: the long name cut, no count', [f['cut'] for f in fit] == [True, False, False, False] and all(f['in'] and f['muted'] and round(f['h']) == 44 for f in fit), fit)
            a.js("[...document.querySelectorAll('#deck-picker-tree .list-row')].find((r) => r.innerText.startsWith('Opened')).click()")
            got = show(go)
            a.ok(f'{name}: opened, it is first', got == [p, n, e, o], got)
        a.ev("closeDeckPicker(); changeList('w1', (l) => { l.name = 'Renamed'; }); changeStoryList('s1', (l) => { l.stories.pop(); })")
        r = ['Renamed', ' · 2']
        got = show("goTo('home'); openDeckPicker({ typing: true })")
        a.ok('Typing: words then phrases, each in the order', got == [r, p, n, o, p, n, e, o], got)
        got = show("goTo('home'); openDeckPicker({ vocab: true })")
        a.ok('Vocabulary, the list renamed first', got == [r, p, n, o], got)
        got = show(pickers['Stories'][0])
        a.ok("a story out of a list: that one first, its count less (then Opened, come back to)", got[0][0] == 'Opened' and got[1] == ['Edited', ' · 1'], got)
        a.ev('closeDeckPicker()')
        for of, first in {'words': 'Renamed', 'stories': 'Opened', 'letters': 'Opened', 'clf': 'Opened'}.items():
            a.ev(f"openListChooser({{ title: 'x', kind: listKindsOf('{of}'), current: null, pick() {{}} }})")
            got = a.js("[...document.querySelectorAll('#move-lists .move-name')].map((x) => x.textContent)")
            a.ok(f"Change's dialog, {of}", got[0] == first and got[-1] == 'Old', got)
            a.ev('closeMoveWords()')
        a.ev("setPreferences({ vocabRecent: ['list:w0', 'list:w1', 'list:w2'], vocabOpen: ['Your lists'] }); goTo('vocab')")
        got = a.js("[...document.querySelectorAll('.vocab-cat-rows .vocab-row-name')].map((x) => x.textContent)")
        a.ok("Vocabulary's Your lists", got == ['Renamed', 'Opened', 'Old'], got)
        a.ev("startVocabRun('list:w0'); leaveVocabRun(); goTo('home')")
        a.reload()
        got = show("openDeckPicker({ vocab: true })")
        a.ok('gone through in Vocabulary, first; and kept over a reload', got[0] == o, got)
        a.clean('list order')
        return a


@test
def topic_names(open_app):
    """A topic under a heading leaves out what the heading says (nameUnder, 2026-12-24, the user's call): at the largest text no
    idioms topic is cut short, no heading has two topics alike, and the whole name is kept where there's no heading."""
    store = {'settings': {'textSize': 2}, 'prefs': {'setupDone': True, 'scopes': {'phrases': 'pgroup:Culture & Values::Language & Literature'},
             'vocabRecent': ['idiom-words-work-talk', 'isan-food', 'core-2-law-conflict'], 'vocabOpen': ['Idioms & Proverbs', 'Isan Thai', 'Core Words']}}
    with open_app(store=store) as a:
        a.ok('a saved choice of the old group is the new category', a.ev("resolveScope(state.kindScopes.phrases)?.id") == 'pcat:Idioms & Proverbs', a.ev('state.kindScopes'))
        for kind in ('words', 'phrases'):
            a.ev(f"(() => {{ if (state.pickerOpen) closeDeckPicker(); goTo('{kind}'); openDeckPicker(); }})()")
            a.js("document.querySelectorAll('#deck-picker-tree .collapsed').forEach((e) => e.classList.remove('collapsed'))")
            rows = a.js("""[...document.querySelectorAll('#deck-picker-tree .deck-row')].map((r) => { const n = r.querySelector('.deck-row-name');
                const over = r.closest('.sub-group, .cat-group'); return { name: n.textContent, cut: n.scrollWidth > n.clientWidth, over: over.dataset.key || over.firstChild.innerText,
                  cat: r.closest('.cat-group').querySelector('.cat-name').textContent }; })""")
            idioms = [r for r in rows if r['cat'] == 'Idioms & Proverbs']
            a.ok(f'{kind}: the idioms topics, none cut short', len(idioms) >= 7 and not [r for r in idioms if r['cut'] or 'Idioms & ' in r['name']], idioms)
            lines = a.js("""(() => { const box = (e) => e.getBoundingClientRect(), bad = []; let n = 0;
                for (const h of document.querySelectorAll('#deck-picker-tree :is(.cat-head, .sub-head)')) { const [name, count, all] = ['-name', '-count'].map((c) => box(h.querySelector(`[class$="${c}"]`))).concat(box(h.querySelector('.scope-all')));
                  n += 1; if (count.top < name.bottom - 1 || Math.abs(count.left - name.left) > 1 || count.right > all.left || all.width < 43.5 || all.height < 43.5) bad.push(h.innerText); }
                for (const r of document.querySelectorAll('#deck-picker-tree .pick-topic')) { const name = r.querySelector('.deck-row-name'), known = r.querySelector('.deck-row-known');
                  n += 1; if (box(known).top < box(name).bottom - 1 || !/^\\d+\\/\\d+ known/.test(known.textContent) || name.scrollWidth > name.clientWidth || r.querySelector('.deck-row-count').checkVisibility()) bad.push(r.innerText); }
                return [n, bad.slice(0, 5)]; })()""")
            a.ok(f'{kind}: every count under its name, clear of All, no name cut', lines[0] > 50 and not lines[1], lines)
            steps = a.js("""(() => { const left = (e) => e.getBoundingClientRect().left, by = { cat: [], sub: [], topic: [], deep: [] };
                for (const e of document.querySelectorAll('#deck-picker-tree .cat-name')) by.cat.push(left(e));
                for (const e of document.querySelectorAll('#deck-picker-tree .sub-name')) by.sub.push(left(e));
                for (const e of document.querySelectorAll('#deck-picker-tree .deck-row:not(.current) .deck-row-name')) by[e.closest('.sub-decks') ? 'deep' : 'topic'].push(left(e));
                return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, [...new Set(v.map(Math.round))]])); })()""")
            one = {k: v[0] for k, v in steps.items() if len(v) == 1}
            a.ok(f'{kind}: each level in from the one over it, a topic level with a group', all(len(v) <= 1 for v in steps.values()) and one['topic'] - one['cat'] >= 16
                 and one.get('sub', one['topic']) == one['topic'] and one.get('deep', 999) - one['topic'] >= 16, steps)
            seen = [(r['over'], r['name']) for r in rows]
            a.ok(f'{kind}: no two alike under a heading', len(set(seen)) == len(seen), [x for x in seen if seen.count(x) > 1])
        a.ev('closeDeckPicker()')
        button = "document.querySelector('#deck-button-label')"
        for id, want in (('isan-food', 'Isan: Food'), ('idiom-words-animals-caution', 'Words in Animals & Caution')):  # whole where it fits
            a.ev(f"goTo('words'), selectDeck('{id}')")
            a.until(f"{button}.textContent === {want!r}", f'the button to say {want}', raw=True)
        said = lambda sel: a.js(f"document.querySelector({sel!r})?.textContent ?? ''")
        a.ok('the page says it whole', said('#wordlist-deck-name .wordlist-title') == 'Idioms & Proverbs: Words in Animals & Caution', said('#wordlist-deck-name .wordlist-title'))
        a.ev("selectDeck('cat:Idioms & Proverbs')")
        a.ok('all of a category: its headings without its name', said('.wl-topic td') == 'Words in Wisdom & People', said('.wl-topic td'))
        a.ev("goTo('vocab')")
        names = a.js("[...document.querySelectorAll('.vocab-cat-rows .vocab-row-name')].map((e) => e.textContent)")
        a.ok("Vocabulary's tree: without its category's name, the rest kept", sorted(names) == ['Core Society: Law, Conflict & Power', 'Food', 'Words in Work & Talk'], names)
        a.clean('topic names')
        return a


@test
def offline(open_app):
    """Installed, then with no server at all: the app opens. A module left out of sw.js's SHELL fails here."""
    from browser import serve
    server, url = serve()
    with open_app(url=url) as a:
        a.until("(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r?.active && !!navigator.serviceWorker.controller; })()", 'the service worker', raw=True, wait=40)
        server.shutdown()
        server.server_close()
        a.ok('the server is gone', a.js("fetch('no-such-file-' + Date.now()).then(() => false, () => true)"))
        a.reload()
        every = {k: v for k, v in PAGES.items() if k in ('Home', 'words: flashcards', 'Stories: read', 'Alphabet: write', 'Classifiers: explore', 'Grammar: learn')}
        for name, go in every.items():
            a.ev(f'(async () => {{ {go}; }})()')
            a.clean(f'offline, {name}')
        return a


@test
def updates(open_app):
    """A new version arrives whole or not at all, however unevenly the CDN gives out its files: from the version check, and
    from a new sw.js installing. A mix of two versions' modules may not start (2026-12-24)."""
    from browser import Site
    site = Site()
    with open_app(url=site.url, args=site.args) as a:
        version = '[window.__nav || 0, window.__app || 0].join()'  # which version each of two modules is from
        kept = "(async () => { const c = await caches.open((await caches.keys()).find((k) => k.startsWith('learnthai-shell-'))); return (await (await c.match('version.json'))?.json())?.version ?? null; })()"
        change = lambda n: {'app/nav.js': site.file('app/nav.js') + b'\nwindow.__nav = %d;\n' % n, 'app.js': site.file('app.js') + b'\nwindow.__app = %d;\n' % n}
        a.until('!!navigator.serviceWorker.controller', 'the service worker', raw=True, wait=40)
        a.until(f"{kept}.then((v) => v === '1.0.1')", 'the first version, whole', raw=True)
        # The version check, one module's old copy still given out.
        site.publish('1.0.2', change(2), lag={'app/nav.js': 2})
        ask = "new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = (e) => r(e.data.status); navigator.serviceWorker.controller.postMessage({ type: 'check-update' }, [c.port2]); })"
        a.ok('a check while one file lags ends updated', a.js(ask) == 'updated')
        a.ok('and it had to look again', site.asked.count('app/nav.js') >= 3, site.asked.count('app/nav.js'))
        a.reload()
        a.ok('both modules are the new version', a.js(version) == '2,2', a.js(version))
        # A new sw.js, two of its files lagging as it installs.
        sw = site.file('sw.js').replace(b"learnthai-shell-v", b"learnthai-shell-v9")
        site.publish('1.0.3', {**change(3), 'sw.js': sw}, lag={'app/nav.js': 3, 'data/decks.json': 3})
        a.js("navigator.serviceWorker.getRegistration().then((r) => { r.update(); return 1; })")
        a.until("caches.keys().then((k) => k.filter((x) => x.startsWith('learnthai-shell-')).join().startsWith('learnthai-shell-v9'))", 'the new worker in charge', raw=True, wait=40)
        a.reload()
        a.ok('a new worker takes over with the new version whole', a.js(version) == '3,3', a.js(version))
        a.ok('and knows it has it all', a.js(kept) == '1.0.3', a.js(kept))
        a.clean('updates')
        return a
