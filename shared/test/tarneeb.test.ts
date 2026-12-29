import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  chooseBid,
  chooseCard,
  chooseTrump,
  createGame,
  legalBids,
  legalCards,
  legalTrumps,
  botAction,
  partnerOf,
  teamOf,
  trickWinner,
  nextSeat,
  teamTricksWon,
  getVariant,
  writeHands,
  type Seat,
  type TarneebState,
} from './helpers.ts';

function apply(s: TarneebState, a: Parameters<typeof applyAction>[1]) {
  return applyAction(s, a);
}

function bidAllPassUntilBid(s: TarneebState, bidder: Seat, value: number) {
  // Simple controller: bidder bids `value` on their first chance, everyone else passes until auction ends.
  let st = s;
  let guard = 0;
  while (st.phase === 'bidding' && guard++ < 20) {
    const seat = st.turn;
    if (seat === bidder && st.highestBid < value) {
      st = apply(st, { type: 'bid', seat, value }).state;
    } else {
      st = apply(st, { type: 'bid', seat, value: 'pass' }).state;
    }
  }
  return st;
}

test('new game deals 13 cards to each seat with a full 52-card deck', () => {
  const s = createGame({ seed: 'deal-1' });
  assert.equal(s.round, 1);
  assert.equal(s.phase, 'bidding');
  assert.equal(s.turn, nextSeat(s.dealer));
  for (const hand of s.hands) assert.equal(hand.length, 13);
  const ids = s.hands.flat().map((c) => `${c.suit}${c.rank}`);
  assert.equal(new Set(ids).size, 52);
  assert.deepEqual(s.teamScores, [0, 0]);
});

test('same seed produces identical deals; different seeds differ', () => {
  const a = createGame({ seed: 'same' });
  const b = createGame({ seed: 'same' });
  const c = createGame({ seed: 'other' });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.hands, c.hands);
});

test('teams and partners are fixed: 0+2 vs 1+3', () => {
  assert.equal(teamOf(0), 0);
  assert.equal(teamOf(2), 0);
  assert.equal(teamOf(1), 1);
  assert.equal(teamOf(3), 1);
  assert.equal(partnerOf(0), 2);
  assert.equal(partnerOf(1), 3);
});

test('bid validation: out of turn, too low, out of range', () => {
  const s = createGame({ seed: 'bid', dealer: 0 });
  assert.equal(s.turn, 1);
  assert.throws(() => apply(s, { type: 'bid', seat: 0, value: 7 }), /turn/i);
  assert.throws(() => apply(s, { type: 'bid', seat: 1, value: 6 }), /between/i);
  assert.throws(() => apply(s, { type: 'bid', seat: 1, value: 14 }), /between/i);
  assert.throws(() => apply(s, { type: 'bid', seat: 1, value: 7.5 }), /integer/i);
  const after = apply(s, { type: 'bid', seat: 1, value: 7 });
  assert.equal(after.state.highestBid, 7);
  assert.equal(after.state.highestBidder, 1);
  assert.equal(after.state.turn, 2);
  // Next player must beat 7.
  assert.throws(() => apply(after.state, { type: 'bid', seat: 2, value: 7 }), /higher/i);
  assert.deepEqual(legalBids(after.state), [8, 9, 10, 11, 12, 13]);
});

test('three passes after a bid end the auction and declarer picks trump', () => {
  const s = createGame({ seed: 'auction', dealer: 0 }); // seat 1 starts
  let st = apply(s, { type: 'bid', seat: 1, value: 8 }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 9 }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 1, value: 'pass' }).state;
  assert.equal(st.phase, 'bidding');
  const res = apply(st, { type: 'bid', seat: 2, value: 'pass' });
  st = res.state;
  assert.equal(st.phase, 'trump');
  assert.equal(st.declarer, 3);
  assert.equal(st.highestBid, 9);
  assert.equal(st.turn, 3);
  assert.ok(res.events.some((e) => e.type === 'biddingEnded' && e.declarer === 3));
});

test('everyone passing forces the dealer to bid 7 (classic rule)', () => {
  const s = createGame({ seed: 'allpass', dealer: 0 }); // seat 1 starts
  let st = apply(s, { type: 'bid', seat: 1, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  assert.equal(st.phase, 'bidding');
  assert.equal(st.turn, 0);
  const res = apply(st, { type: 'bid', seat: 0, value: 'pass' });
  st = res.state;
  assert.equal(st.phase, 'trump');
  assert.equal(st.declarer, 0);
  assert.equal(st.highestBid, 7);
  assert.equal(st.highestBidder, 0);
});

test('with forcedDealerBid off, four passes redeal with the same dealer', () => {
  const variant = { ...getVariant('classic'), forcedDealerBid: false };
  const s = createGame({ seed: 'redeal', dealer: 2, variant });
  const before = s.hands.map((h) => h.map((c) => `${c.suit}${c.rank}`).join(','));
  let st = s;
  for (let i = 0; i < 4; i++) st = apply(st, { type: 'bid', seat: st.turn, value: 'pass' }).state;
  assert.equal(st.phase, 'bidding');
  assert.equal(st.dealer, 2);
  assert.equal(st.round, 1);
  assert.equal(st.highestBid, 0);
  const after = st.hands.map((h) => h.map((c) => `${c.suit}${c.rank}`).join(','));
  assert.notDeepEqual(after, before);
  assert.equal(st.hands.flat().length, 52);
});

test('trump choice: only declarer, only legal trumps, then play starts with next seat', () => {
  let st = bidAllPassUntilBid(createGame({ seed: 'trump', dealer: 0 }), 2, 7);
  assert.equal(st.phase, 'trump');
  assert.equal(st.declarer, 2);
  assert.throws(() => apply(st, { type: 'chooseTrump', seat: 0, trump: 's' }), /turn/i);
  const classic = st;
  assert.deepEqual(legalTrumps(classic), ['s', 'h', 'd', 'c']);
  assert.throws(() => apply(classic, { type: 'chooseTrump', seat: 2, trump: 'NT' }), /not allowed/i);
  const res = apply(classic, { type: 'chooseTrump', seat: 2, trump: 'h' });
  assert.equal(res.state.phase, 'playing');
  assert.equal(res.state.trump, 'h');
  assert.equal(res.state.turn, 3);
  assert.equal(res.state.trickLeader, 3);
  assert.ok(res.events.some((e) => e.type === 'trumpChosen' && e.trump === 'h'));
  // No-trump variant allows NT.
  const nt = createGame({ seed: 'trump', dealer: 0, variant: 'noTrump' });
  const ntSt = bidAllPassUntilBid(nt, 2, 7);
  assert.ok(legalTrumps(ntSt).includes('NT'));
  assert.equal(apply(ntSt, { type: 'chooseTrump', seat: 2, trump: 'NT' }).state.trump, 'NT');
});

function preparedTrick(): TarneebState {
  let st = createGame({ seed: 'trick', dealer: 0 }); // seat 1 starts bidding
  st = apply(st, { type: 'bid', seat: 1, value: 7 }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'chooseTrump', seat: 1, trump: 's' }).state;
  // leader is seat 2
  st = writeHands(st, {
    0: ['s14', 's2', 'h5', 'd9'],
    1: ['s13', 'h14', 'h2', 'c3'],
    2: ['s5', 's4', 's3', 's6'],
    3: ['h7', 'h8', 'c9', 'd10'],
  });
  return st;
}

test('play validation: wrong turn, card not held, must follow suit', () => {
  let st = preparedTrick();
  assert.equal(st.turn, 2);
  assert.throws(() => apply(st, { type: 'play', seat: 3, card: 'h7' }), /turn/i);
  assert.throws(() => apply(st, { type: 'play', seat: 2, card: 'h7' }), /does not hold/i);
  // Seat 2 leads spade 4.
  st = apply(st, { type: 'play', seat: 2, card: 's4' }).state;
  assert.equal(st.turn, 3);
  // Seat 3 has no spade: may play anything.
  assert.equal(legalCards(st, 3).length, 4);
  st = apply(st, { type: 'play', seat: 3, card: 'h7' }).state;
  assert.equal(st.turn, 0);
  // Seat 0 holds spades: must follow.
  assert.throws(() => apply(st, { type: 'play', seat: 0, card: 'h5' }), /follow/i);
  assert.deepEqual(legalCards(st, 0).map((c) => `${c.suit}${c.rank}`).sort(), ['s14', 's2']);
});

test('trick winner: highest of led suit, trump beats, winner leads next', () => {
  let st = preparedTrick();
  st = apply(st, { type: 'play', seat: 2, card: 's4' }).state;
  st = apply(st, { type: 'play', seat: 3, card: 'h7' }).state;
  st = apply(st, { type: 'play', seat: 0, card: 's2' }).state;
  const res = apply(st, { type: 'play', seat: 1, card: 's13' });
  st = res.state;
  // Seat 1's K of spades beats everything.
  assert.ok(res.events.some((e) => e.type === 'trickWon' && e.winner === 1));
  assert.equal(st.tricksWon[1], 1);
  assert.equal(st.trick.length, 0);
  assert.equal(st.turn, 1);
  assert.equal(st.trickLeader, 1);
  assert.equal(st.lastTrick?.winner, 1);
  // Now seat 1 leads a heart; seat 2 is void in hearts and holds spades (trumps) -> might use trump.
  st = apply(st, { type: 'play', seat: 1, card: 'h2' }).state;
  assert.equal(st.turn, 2);
});

test('trump beats a higher card of the led suit', () => {
  const trick = [
    { seat: 0 as Seat, card: { suit: 'h' as const, rank: 14 } },
    { seat: 1 as Seat, card: { suit: 's' as const, rank: 2 } },
    { seat: 2 as Seat, card: { suit: 'h' as const, rank: 13 } },
    { seat: 3 as Seat, card: { suit: 's' as const, rank: 5 } },
  ];
  assert.equal(trickWinner(trick, 's'), 3);
  assert.equal(trickWinner(trick, 'c'), 0); // no trump played: A of hearts wins
  assert.equal(trickWinner(trick, 'NT'), 0);
});

test('mustTrumpWhenVoid forces a trump when the player is void in the led suit', () => {
  const strictVariant = getVariant('strict');
  let st = createGame({ seed: 'strict', dealer: 0, variant: strictVariant });
  st = apply(st, { type: 'bid', seat: 1, value: 7 }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'chooseTrump', seat: 1, trump: 's' }).state;
  st = writeHands(st, {
    0: ['h14', 'h2', 'd3', 'c4'],
    1: ['s13', 'h13', 'd2', 'c2'],
    2: ['s14', 's2', 's3', 'd4'],
    3: ['h7', 'h8', 'c9', 'd10'],
  });
  st = apply(st, { type: 'play', seat: 2, card: 's2' }).state;
  st = apply(st, { type: 'play', seat: 3, card: 'h7' }).state;
  st = apply(st, { type: 'play', seat: 0, card: 'h2' }).state;
  st = apply(st, { type: 'play', seat: 1, card: 's13' }).state;
  // seat 1 wins; leads heart 13; seat 2 has no hearts and holds spades => must play a spade.
  st = apply(st, { type: 'play', seat: 1, card: 'h13' }).state;
  const legal = legalCards(st, 2).map((c) => `${c.suit}${c.rank}`).sort();
  assert.deepEqual(legal, ['s14', 's3']);
});

test('scoring: made contract scores tricks taken; failed contract gives defenders all 13', () => {
  // Build a state where declarer (seat 0, team 0) bid 7 and took 0 tricks -> team 1 gets 13.
  let st = createGame({ seed: 'score', dealer: 0 });
  st = apply(st, { type: 'bid', seat: 1, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state; // dealer forced 7
  st = apply(st, { type: 'chooseTrump', seat: 0, trump: 's' }).state;
  // Manually set the end-of-round condition.
  st.hands = [[], [], [], []];
  st.tricksWon = [1, 7, 2, 3]; // team0 = 3 < 7 -> fail, team1 = 10
  st.trick = [
    { seat: 0, card: { suit: 's', rank: 2 } },
    { seat: 1, card: { suit: 's', rank: 3 } },
    { seat: 2, card: { suit: 's', rank: 4 } },
  ];
  st.turn = 3;
  st.hands[3] = [{ suit: 's', rank: 5 }];
  const res = apply(st, { type: 'play', seat: 3, card: 's5' });
  const done = res.state;
  assert.equal(done.phase, 'roundEnd');
  assert.deepEqual(done.teamScores, [0, 13]);
  assert.equal(done.roundSummary?.made, false);
  assert.deepEqual(done.roundSummary?.scored, [0, 13]);
  assert.deepEqual(done.roundSummary?.teamTricks, [3, 11]);
});

test('scoring: defendersTricks variant awards only the defenders tricks', () => {
  const variant = getVariant('strict');
  let st = createGame({ seed: 'score2', dealer: 0, variant });
  st = apply(st, { type: 'bid', seat: 1, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'chooseTrump', seat: 0, trump: 'h' }).state;
  st.hands = [[], [], [], []];
  st.tricksWon = [1, 7, 2, 3]; // team0 = 3, team1 = 10
  st.trick = [
    { seat: 0, card: { suit: 'h', rank: 2 } },
    { seat: 1, card: { suit: 'h', rank: 3 } },
    { seat: 2, card: { suit: 'h', rank: 4 } },
  ];
  st.turn = 3;
  st.hands[3] = [{ suit: 'h', rank: 5 }];
  const done = apply(st, { type: 'play', seat: 3, card: 'h5' }).state;
  // seat 3 wins the last trick too: seat 3 has 4 tricks, team 1 = 7 + 4 = 11
  assert.deepEqual(done.teamScores, [0, 11]);
});

test('scoring: successful contract awards the declarer team its tricks', () => {
  let st = createGame({ seed: 'score3', dealer: 0 });
  st = apply(st, { type: 'bid', seat: 1, value: 8 }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'chooseTrump', seat: 1, trump: 'd' }).state;
  st.hands = [[], [], [], []];
  st.tricksWon = [4, 5, 3, 1]; // team0=7, team1=6: declarer team1 bid 8 -> fails
  st.trick = [
    { seat: 0, card: { suit: 'c', rank: 2 } },
    { seat: 1, card: { suit: 'c', rank: 3 } },
    { seat: 2, card: { suit: 'c', rank: 4 } },
  ];
  st.turn = 3;
  st.hands[3] = [{ suit: 'c', rank: 5 }];
  const r1 = apply(st, { type: 'play', seat: 3, card: 'c5' }).state;
  assert.deepEqual(r1.teamScores, [13, 0]); // team 0 gets 13
  // Now a made contract: dealer seat 3 -> seat 0 bids 7 and declares, team 0 takes 9.
  let s2 = createGame({ seed: 'score4', dealer: 3 });
  s2 = apply(s2, { type: 'bid', seat: 0, value: 7 }).state;
  s2 = apply(s2, { type: 'bid', seat: 1, value: 'pass' }).state;
  s2 = apply(s2, { type: 'bid', seat: 2, value: 'pass' }).state;
  s2 = apply(s2, { type: 'bid', seat: 3, value: 'pass' }).state;
  assert.equal(s2.declarer, 0);
  s2 = apply(s2, { type: 'chooseTrump', seat: 0, trump: 'c' }).state;
  s2.hands = [[], [], [], []];
  s2.tricksWon = [5, 2, 4, 2]; // team0 = 9 >= 7 -> made (last trick won by seat 3 adds to team 1 only)
  s2.trick = [
    { seat: 0, card: { suit: 'd', rank: 2 } },
    { seat: 1, card: { suit: 'd', rank: 3 } },
    { seat: 2, card: { suit: 'd', rank: 4 } },
  ];
  s2.turn = 3;
  s2.hands[3] = [{ suit: 'd', rank: 5 }];
  const r2 = apply(s2, { type: 'play', seat: 3, card: 'd5' }).state;
  assert.deepEqual(r2.teamScores, [9, 0]);
  assert.equal(r2.roundSummary?.made, true);
  assert.deepEqual(r2.roundSummary?.teamTricks, [9, 5]);
});

test('reaching the target ends the game; below target waits for nextRound', () => {
  let st = createGame({ seed: 'end', dealer: 0 });
  st.teamScores = [34, 0];
  st = apply(st, { type: 'bid', seat: 1, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'chooseTrump', seat: 0, trump: 's' }).state;
  st.hands = [[], [], [], []];
  st.tricksWon = [5, 2, 5, 1]; // team0 = 10 >= 7 -> scores 10 -> 44 >= 41
  st.trick = [
    { seat: 0, card: { suit: 's', rank: 2 } },
    { seat: 1, card: { suit: 's', rank: 3 } },
    { seat: 2, card: { suit: 's', rank: 4 } },
  ];
  st.turn = 3;
  st.hands[3] = [{ suit: 's', rank: 5 }];
  const res = apply(st, { type: 'play', seat: 3, card: 's5' });
  const done = res.state;
  assert.equal(done.phase, 'gameEnd');
  assert.equal(done.winnerTeam, 0);
  assert.deepEqual(done.teamScores, [44, 0]);
  assert.ok(res.events.some((e) => e.type === 'gameEnded' && e.winnerTeam === 0));
  assert.throws(() => apply(done, { type: 'nextRound' }), /wrong phase|Cannot/i);
});

test('nextRound rotates the dealer and deals a fresh round', () => {
  let st = createGame({ seed: 'next', dealer: 0 });
  st = apply(st, { type: 'bid', seat: 1, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'chooseTrump', seat: 0, trump: 'h' }).state;
  st.hands = [[], [], [], []];
  st.tricksWon = [4, 4, 3, 2]; // team0 = 7 makes 7
  st.trick = [
    { seat: 0, card: { suit: 'h', rank: 2 } },
    { seat: 1, card: { suit: 'h', rank: 3 } },
    { seat: 2, card: { suit: 'h', rank: 4 } },
  ];
  st.turn = 3;
  st.hands[3] = [{ suit: 'h', rank: 5 }];
  st = apply(st, { type: 'play', seat: 3, card: 'h5' }).state;
  assert.equal(st.phase, 'roundEnd');
  const res = apply(st, { type: 'nextRound' });
  const next = res.state;
  assert.equal(next.round, 2);
  assert.equal(next.dealer, 1);
  assert.equal(next.phase, 'bidding');
  assert.equal(next.turn, 2);
  assert.equal(next.hands.flat().length, 52);
  assert.equal(next.teamScores[0], 7);
  assert.ok(res.events.some((e) => e.type === 'roundStarted' && e.round === 2 && e.dealer === 1));
});

test('state survives JSON serialisation and stays playable', () => {
  let st = createGame({ seed: 'json', dealer: 0 });
  st = apply(st, { type: 'bid', seat: 1, value: 7 }).state;
  st = apply(st, { type: 'bid', seat: 2, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 3, value: 'pass' }).state;
  st = apply(st, { type: 'bid', seat: 0, value: 'pass' }).state;
  st = apply(st, { type: 'chooseTrump', seat: 1, trump: 'c' }).state;
  const roundTrip = JSON.parse(JSON.stringify(st));
  assert.deepEqual(roundTrip, st);
  const card = legalCards(st, st.turn)[0];
  const a = apply(st, { type: 'play', seat: st.turn, card: `${card.suit}${card.rank}` }).state;
  const b = apply(roundTrip, { type: 'play', seat: roundTrip.turn, card: `${card.suit}${card.rank}` }).state;
  assert.deepEqual(a, b);
});

export { chooseBid, chooseCard, chooseTrump, botAction, teamTricksWon };
