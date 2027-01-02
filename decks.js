// data/decks.json as the app and the node tools use it (2026-12-24, the user's call: stories no longer
// carry their own copies of cards). In the file a story's `cards` are card keys (thai::english), each a
// card some topic has: every word in a story is on a topic, though the story itself needn't belong to
// one. expandDecks puts the cards back, so everything else still finds a story's cards in `cards`.
// tools/decks_io.py does the same for the Python tools; keep the two in step.
//
// Several topics can have one card with different notes: a story has the first one's, as the card index
// does (buildCardIndex). What's about the topic rather than the word is left off: its sound-pair
// partners, `suggest` (whether Vocabulary offers the phrase), `tag` (how the Dictionary marks it) and `noteHere` (a note for its topic alone).

export function expandDecks(data) {
  const byKey = new Map();
  for (const d of data.decks) {
    if (d.passage) continue;
    for (const c of d.cards) {
      const key = `${c.thai}::${c.english}`;
      if (byKey.has(key)) continue;
      const { partners, suggest, tag, noteHere, ...card } = c;
      byKey.set(key, card);
    }
  }
  for (const d of data.decks) {
    if (!d.passage) continue;
    // One object a word, shared by its stories. A key no topic has is left out, so the word is plain text
    // in its story rather than the app failing to open; tools/stories.py check reports it.
    d.cards = d.cards.map((key) => byKey.get(key)).filter(Boolean);
  }
  return data.decks;
}
