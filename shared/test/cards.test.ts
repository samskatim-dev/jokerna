import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cardId,
  makeDeck,
  parseCard,
  shuffleDeck,
  sortHand,
  SUITS,
  RANKS,
  rankLabel,
  isRedSuit,
} from '../src/cards.ts';
import { createRng, nextInt, shuffleInPlace } from '../src/rng.ts';

test('deck has 52 unique cards, 4 suits x 13 ranks', () => {
  const deck = makeDeck();
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map(cardId)).size, 52);
  assert.equal(SUITS.length, 4);
  assert.equal(RANKS.length, 13);
});

test('card id round-trips', () => {
  for (const c of makeDeck()) {
    const id = cardId(c);
    assert.deepEqual(parseCard(id), c);
  }
  assert.throws(() => parseCard('x9'));
  assert.throws(() => parseCard('s20'));
  assert.throws(() => parseCard('s1'));
});

test('seeded shuffle is deterministic and unbiased enough', () => {
  const a = shuffleDeck(makeDeck(), createRng('seed-1')).map(cardId);
  const b = shuffleDeck(makeDeck(), createRng('seed-1')).map(cardId);
  const c = shuffleDeck(makeDeck(), createRng('seed-2')).map(cardId);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  // Shuffled deck is a permutation.
  assert.equal(new Set(a).size, 52);
});

test('shuffle does not mutate the input array', () => {
  const deck = makeDeck();
  const before = deck.map(cardId);
  shuffleDeck(deck, createRng(7));
  assert.deepEqual(deck.map(cardId), before);
});

test('rng sequence is stable for a given seed', () => {
  const r1 = createRng('abc');
  const r2 = createRng('abc');
  const seq1 = [nextInt(r1, 1000), nextInt(r1, 1000), nextInt(r1, 1000)];
  const seq2 = [nextInt(r2, 1000), nextInt(r2, 1000), nextInt(r2, 1000)];
  assert.deepEqual(seq1, seq2);
  const arr = [1, 2, 3, 4, 5];
  shuffleInPlace(arr, createRng(1));
  assert.deepEqual(arr.slice().sort(), [1, 2, 3, 4, 5]);
});

test('rank labels and red suits', () => {
  assert.equal(rankLabel(14), 'A');
  assert.equal(rankLabel(13), 'K');
  assert.equal(rankLabel(12), 'Q');
  assert.equal(rankLabel(11), 'J');
  assert.equal(rankLabel(10), '10');
  assert.equal(rankLabel(2), '2');
  assert.equal(isRedSuit('h'), true);
  assert.equal(isRedSuit('d'), true);
  assert.equal(isRedSuit('s'), false);
  assert.equal(isRedSuit('c'), false);
});

test('sortHand puts trumps last and ranks high-to-low', () => {
  const hand = [
    parseCard('s2'),
    parseCard('h14'),
    parseCard('c9'),
    parseCard('s14'),
  ];
  const sorted = sortHand(hand, 'c');
  assert.deepEqual(sorted.map(cardId), ['s14', 's2', 'h14', 'c9']);
});
