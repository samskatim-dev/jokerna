import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTrixAction,
  cardId,
  contractNameAr,
  createTrixGame,
  doublableCards,
  getTrixVariant,
  legalContracts,
  legalTrixPlays,
  legalTrickCards,
  mustPass,
  parseCard,
  playTrixOut,
  TRIX_CONTRACTS,
  TRIX_SCORING,
  TrixError,
  trixBotAction,
  twosRedealSeat,
  type Seat,
  type TrixState,
  type TrixVariant,
} from '../src/index.ts';

function fixedVariant(overrides: Partial<TrixVariant> = {}): TrixVariant {
  return {
    ...getTrixVariant('classic'),
    firstKing: 'seatZero',
    redealTwos: false,
    doubling: false,
    ...overrides,
  };
}

function withHands(state: TrixState, hands: Record<number, string[]>): TrixState {
  const copy: TrixState = structuredClone(state);
  for (const key of Object.keys(hands)) {
    const seat = Number(key) as Seat;
    copy.hands[seat] = hands[seat].map((id) => parseCard(id));
  }
  return copy;
}

/** New game (seat 0 is king) with the chosen contract already in the playing phase. */
function playingState(contract: TrixState['contract'], overrides: Partial<TrixVariant> = {}): TrixState {
  let s = createTrixGame({ seed: 'trix-test', variant: fixedVariant(overrides) });
  s = applyTrixAction(s, { type: 'chooseContract', seat: s.king, contract: contract! }).state;
  assert.equal(s.phase, 'playing');
  return s;
}

function seatHolding(state: TrixState, card: string): Seat {
  const c = parseCard(card);
  for (let s = 0; s < 4; s++) {
    if (state.hands[s].some((h) => h.suit === c.suit && h.rank === c.rank)) return s as Seat;
  }
  throw new Error(`no seat holds ${card}`);
}

function expectTrixError(fn: () => unknown, code: string): void {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof TrixError, `expected TrixError, got ${String(e)}`);
    assert.equal(e.code, code);
    return;
  }
  assert.fail(`expected TrixError ${code}`);
}

test('create: 13 cards each, first king owns the 7♥, choosing phase', () => {
  const s = createTrixGame({ seed: 'abc', variant: 'classic' });
  for (const hand of s.hands) assert.equal(hand.length, 13);
  const holder = seatHolding(s, 'h7');
  assert.equal(s.king, holder);
  assert.equal(s.phase, 'choosing');
  assert.equal(s.turn, holder);
  assert.equal(s.contract, null);
  assert.deepEqual(s.scores, [0, 0, 0, 0]);
  assert.equal(s.deal, 1);
  assert.equal(s.kingdom, 0);
  assert.equal(legalContracts(s).length, 5);
  // 52 distinct cards
  const ids = new Set(s.hands.flat().map(cardId));
  assert.equal(ids.size, 52);
});

test('create: seatZero variant gives the first kingdom to seat 0', () => {
  const s = createTrixGame({ seed: 'abc', variant: fixedVariant() });
  assert.equal(s.king, 0);
  assert.equal(s.turn, 0);
});

test('contract choice: only the king, only once per kingdom, then clears at next kingdom', () => {
  let s = createTrixGame({ seed: 'k', variant: fixedVariant({ kingdoms: 1 }) });
  expectTrixError(() => applyTrixAction(s, { type: 'chooseContract', seat: 1, contract: 'queens' }), 'not_king');
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'queens' }).state;
  assert.equal(s.contract, 'queens');
  assert.equal(s.usedContracts.length, 1);
  // finish the deal with a full bot play (all seats bots)
  while (s.phase === 'playing') {
    s = applyTrixAction(s, trixBotAction(s, s.turn)!).state;
  }
  assert.equal(s.phase, 'dealEnd');
  s = applyTrixAction(s, { type: 'nextDeal' }).state;
  assert.equal(s.deal, 2);
  assert.equal(s.king, 0, 'same king for the whole kingdom');
  assert.equal(s.usedContracts.length, 1, 'used contracts carry within the kingdom');
  expectTrixError(() => applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'queens' }), 'contract_used');
  assert.equal(legalContracts(s).length, 4);
  assert.equal(legalContracts(s).includes('queens'), false);
});

test('kingdom 2 passes to the next seat and resets the contract list', () => {
  let s = createTrixGame({ seed: 'kingdom', variant: fixedVariant({ kingdoms: 2 }) });
  for (let i = 0; i < 5; i++) {
    s = applyTrixAction(s, trixBotAction(s, s.turn)!).state;
    while (s.phase === 'playing' || s.phase === 'doubling') s = applyTrixAction(s, trixBotAction(s, s.turn)!).state;
    assert.equal(s.phase, 'dealEnd');
    s = applyTrixAction(s, { type: 'nextDeal' }).state;
  }
  assert.equal(s.deal, 6);
  assert.equal(s.kingdom, 1);
  assert.equal(s.king, 1);
  assert.equal(s.usedContracts.length, 0);
  assert.equal(s.turn, 1);
  assert.equal(legalContracts(s).length, 5);
});

test('king of hearts: taking K♥ costs −75 and ends the deal immediately', () => {
  let s = playingState('kingOfHearts');
  s = withHands(s, {
    0: ['h13', 'h5'],
    1: ['s5', 'c5'],
    2: ['s6'],
    3: ['s7'],
  });
  let cur = applyTrixAction(s, { type: 'play', seat: 0, card: 'h13' }).state;
  cur = applyTrixAction(cur, { type: 'play', seat: 1, card: 's5' }).state;
  cur = applyTrixAction(cur, { type: 'play', seat: 2, card: 's6' }).state;
  cur = applyTrixAction(cur, { type: 'play', seat: 3, card: 's7' }).state;
  assert.equal(cur.phase, 'dealEnd');
  assert.equal(cur.kingTaker, 0);
  assert.deepEqual(cur.dealDelta, [-75, 0, 0, 0]);
  assert.deepEqual(cur.scores, [-75, 0, 0, 0]);
  assert.equal(cur.hands[0].length, 1, 'deal ended before the hands were empty');
  assert.equal(cur.history.length, 1);
  assert.equal(cur.history[0].contract, 'kingOfHearts');
  assert.equal(cur.history[0].kingTaker, 0);
  assert.equal(contractNameAr('kingOfHearts'), 'شيخ الكبة');
});

test('king of hearts: hearts may not be led while holding another suit', () => {
  let s = playingState('kingOfHearts', { heartsLeadRestricted: true });
  s = withHands(s, {
    0: ['h5', 's2'],
    1: ['h2', 's3'],
    2: ['h3', 's4'],
    3: ['h4', 's5'],
  });
  assert.deepEqual(legalTrickCards(s, 0).map(cardId), ['s2']);
  expectTrixError(() => applyTrixAction(s, { type: 'play', seat: 0, card: 'h5' }), 'hearts_lead_restricted');

  // With only hearts left, leading a heart is allowed (loose variant always allows it too).
  const onlyHearts = withHands(s, { 0: ['h5'] });
  assert.deepEqual(legalTrickCards(onlyHearts, 0).map(cardId), ['h5']);
  const loose = playingState('kingOfHearts', { heartsLeadRestricted: false });
  const looseState = withHands(loose, { 0: ['h5', 's2'], 1: ['h2'], 2: ['h3'], 3: ['h4'] });
  assert.equal(legalTrickCards(looseState, 0).length, 2);
});

test('queens: −25 per queen taken, off-suit never wins, deal ends when all 4 queens are taken', () => {
  let s = playingState('queens');
  s = withHands(s, {
    0: ['s12', 'c2'],
    1: ['h12'],
    2: ['d12'],
    3: ['c12'],
  });
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's12' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 'h12' }).state;
  assert.equal(s.trick[0].card.suit, 's');
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 'd12' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 'c12' }).state;
  // Seat 0 led spades and kept the highest spade: takes all four queens.
  assert.equal(s.lastTrick?.winner, 0);
  assert.equal(s.queenTakers[0], 4);
  assert.deepEqual(s.dealDelta, [-100, 0, 0, 0]);
  assert.equal(s.phase, 'dealEnd');
});

test('diamonds: −10 per diamond card taken; a trick can carry several', () => {
  let s = playingState('diamonds');
  s = withHands(s, {
    0: ['d14', 's2'],
    1: ['d13', 's3'],
    2: ['d12', 's4'],
    3: ['d2', 's5'],
  });
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 'd14' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 'd13' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 'd12' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 'd2' }).state;
  assert.equal(s.lastTrick?.winner, 0);
  assert.equal(s.diamondTakers[0], 4);
  assert.deepEqual(s.dealDelta, [-40, 0, 0, 0]);
  assert.equal(s.phase, 'playing', 'diamonds remain, the deal goes on');
});

test('collections: −15 for every trick won', () => {
  let s = playingState('collections');
  s = withHands(s, {
    0: ['s14', 'c2'],
    1: ['s3', 'c3'],
    2: ['s4', 'c4'],
    3: ['s5', 'c5'],
  });
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's14' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 's3' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 's4' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 's5' }).state;
  assert.equal(s.lastTrick?.winner, 0);
  assert.equal(s.lastTrick?.penalty, 15);
  assert.deepEqual(s.dealDelta, [-15, 0, 0, 0]);
  assert.equal(s.tricksWon[0], 1);
});

test('trix: jacks start the layout, cards build up and down, order scores 200/150/100/50', () => {
  let s = playingState('trix');
  s = withHands(s, {
    0: ['s11'],
    1: ['h11'],
    2: ['c11'],
    3: ['s12'],
  });
  const out = applyTrixAction(s, { type: 'play', seat: 0, card: 's11' });
  s = out.state;
  assert.deepEqual(s.layout.s, { low: 11, high: 11 });
  assert.deepEqual(s.finished, [0]);
  assert.equal(s.turn, 1, 'finished seats are skipped');
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 'h11' }).state;
  assert.deepEqual(s.finished, [0, 1]);
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 'c11' }).state;
  assert.equal(s.phase, 'dealEnd');
  assert.deepEqual(s.dealSummary?.trixOrder, [0, 1, 2, 3]);
  assert.deepEqual(s.dealDelta, [200, 150, 100, 50]);
  assert.deepEqual(s.scores, [200, 150, 100, 50]);
});

test('trix: only a jack starts an unopened suit; then only high+1 or low−1 is legal', () => {
  let s = playingState('trix');
  s = withHands(s, {
    0: ['s11', 's13', 's12'],
    1: ['s10', 'h2'],
    2: ['d11'],
    3: ['c11'],
  });
  // Before the suit is opened only the jack is legal.
  assert.deepEqual(legalTrixPlays(s, 0).map(cardId), ['s11']);
  expectTrixError(() => applyTrixAction(s, { type: 'play', seat: 0, card: 's13' }), 'illegal_trix_play');
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's11' }).state;
  // Seat 1: 10♠ is low−1 — legal; h2 is not (hearts have not started).
  assert.deepEqual(legalTrixPlays(s, 1).map(cardId), ['s10']);
  expectTrixError(() => applyTrixAction(s, { type: 'play', seat: 1, card: 'h2' }), 'illegal_trix_play');
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 's10' }).state;
  assert.deepEqual(s.layout.s, { low: 10, high: 11 });
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 'd11' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 'c11' }).state;
  // Back to seat 0: Q♠ (12 = high+1) is legal, K♠ (13) is not yet.
  assert.deepEqual(legalTrixPlays(s, 0).map(cardId), ['s12']);
});

test('trix: a seat with no legal card must pass; playing anyway is refused', () => {
  let s = playingState('trix');
  s = withHands(s, {
    0: ['s11', 'd5'],
    1: ['h2'],
    2: ['d11'],
    3: ['c11'],
  });
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's11' }).state;
  assert.equal(mustPass(s, 1), true);
  expectTrixError(() => applyTrixAction(s, { type: 'play', seat: 1, card: 'h2' }), 'must_pass');
  s = applyTrixAction(s, { type: 'pass', seat: 1 }).state;
  assert.equal(s.turn, 2);
  // A seat that can play cannot pass.
  expectTrixError(() => applyTrixAction(s, { type: 'pass', seat: 2 }), 'must_play');
});

test('doubling: a doubled K♥ taken by another player costs −150 and pays the holder +75', () => {
  let s = createTrixGame({ seed: 'dbl-king', variant: fixedVariant({ doubling: true }) });
  s = withHands(s, {
    0: ['h5'],
    1: ['h13'],
    2: ['h2'],
    3: ['h14'],
  });
  const out = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'kingOfHearts' });
  s = out.state;
  assert.equal(s.phase, 'doubling');
  assert.equal(s.turn, 1, 'the K♥ holder decides first');
  assert.deepEqual(doublableCards(s, 1).map(cardId), ['h13']);
  s = applyTrixAction(s, { type: 'decideDouble', seat: 1, cards: ['h13'] }).state;
  assert.equal(s.phase, 'playing');
  assert.equal(s.doubledKing, true);
  assert.equal(s.doubledKingHolder, 1);
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 'h5' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 'h13' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 'h2' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 'h14' }).state;
  assert.equal(s.phase, 'dealEnd');
  assert.equal(s.kingTaker, 3);
  assert.deepEqual(s.dealDelta, [0, 75, 0, -150]);
  assert.equal(s.dealDelta.reduce((a, b) => a + b, 0), -75, 'doubling keeps the deal zero-sum at −75');
});

test('doubling: when the holder wins their own doubled K♥ they take −150 and the leader gets +75', () => {
  let s = createTrixGame({ seed: 'dbl-king2', variant: fixedVariant({ doubling: true }) });
  s = withHands(s, {
    0: ['h5'],
    1: ['h13'],
    2: ['h2'],
    3: ['h3'],
  });
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'kingOfHearts' }).state;
  s = applyTrixAction(s, { type: 'decideDouble', seat: 1, cards: ['h13'] }).state;
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 'h5' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 'h13' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 'h2' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 'h3' }).state;
  assert.equal(s.kingTaker, 1);
  assert.deepEqual(s.dealDelta, [75, -150, 0, 0]);
});

test('doubling: a holder who leads the doubled K♥ and wins it just takes the normal −75', () => {
  let s = createTrixGame({ seed: 'dbl-king3', variant: fixedVariant({ doubling: true }) });
  // Seat 0 is king and holds the K♥ (with hearts only, so it may lead it).
  s = withHands(s, {
    0: ['h13'],
    1: ['s3'],
    2: ['s4'],
    3: ['s5'],
  });
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'kingOfHearts' }).state;
  assert.equal(s.turn, 0);
  s = applyTrixAction(s, { type: 'decideDouble', seat: 0, cards: ['h13'] }).state;
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 'h13' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 's3' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 's4' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 's5' }).state;
  assert.equal(s.kingTaker, 0);
  assert.deepEqual(s.dealDelta, [-75, 0, 0, 0]);
});

test('doubling: a doubled queen costs the taker −50 and pays the holder +25', () => {
  let s = createTrixGame({ seed: 'dbl-q', variant: fixedVariant({ doubling: true }) });
  s = withHands(s, {
    0: ['s5', 'c2'],
    1: ['s12', 'c3'],
    2: ['s6', 'c4'],
    3: ['s14', 'c5'],
  });
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'queens' }).state;
  assert.equal(s.phase, 'doubling');
  assert.equal(s.turn, 1);
  s = applyTrixAction(s, { type: 'decideDouble', seat: 1, cards: ['s12'] }).state;
  assert.equal(s.phase, 'playing');
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's5' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 's12' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 's6' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 's14' }).state;
  assert.equal(s.queenTakers[3], 1);
  assert.deepEqual(s.dealDelta, [0, 25, 0, -50]);
  assert.equal(s.phase, 'playing', 'other queens are still out');
});

test('doubling: declining to double leaves the normal penalty', () => {
  let s = createTrixGame({ seed: 'dbl-none', variant: fixedVariant({ doubling: true }) });
  s = withHands(s, {
    0: ['s5', 'c2'],
    1: ['s12', 'c3'],
    2: ['s6', 'c4'],
    3: ['s14', 'c5'],
  });
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'queens' }).state;
  s = applyTrixAction(s, { type: 'decideDouble', seat: 1, cards: [] }).state;
  assert.equal(s.phase, 'playing');
  assert.equal(s.doubledQueens.length, 0);
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's5' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 's12' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 's6' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 's14' }).state;
  assert.deepEqual(s.dealDelta, [0, 0, 0, -25]);
});

test('redeal on twos: four twos force a redeal when Trix is announced, the contract stays available', () => {
  let s = createTrixGame({ seed: 'twos', variant: fixedVariant({ kingdoms: 1, redealTwos: true }) });
  s = withHands(s, {
    0: ['s3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 'h5'],
    1: ['s2', 'h2', 'd2', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11'],
    2: ['h6', 'h7', 'h8', 'h9', 'h10', 'h11', 'h12', 'h13', 'h14', 'd5', 'd6', 'd7', 'd8'],
    3: ['d9', 'd10', 'd11', 'd12', 'd13', 'd14', 'c12', 'c13', 'c14', 'c2', 'd3', 'h3', 'h4'],
  });
  const bad = structuredClone(s);
  // Remove the 4th two from seat 1 so the redeal comes from the 3 twos + 3♦ rule instead.
  bad.hands[1] = bad.hands[1].filter((c) => !(c.suit === 'c' && c.rank === 2));
  bad.hands[3].push({ suit: 'c', rank: 2 });
  assert.equal(twosRedealSeat(bad), 1, '3 twos + the 3 of the 4th suit also forces a redeal');

  const out = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'trix' });
  assert.equal(out.events[0].type, 'redealt');
  assert.equal(out.state.phase, 'choosing');
  assert.equal(out.state.contract, null);
  assert.equal(out.state.usedContracts.length, 0, 'Trix was not consumed by the redeal');
  assert.equal(out.state.deal, 1);

  // After the redeal the king can still choose Trix (with fresh cards, no twos stack guaranteed).
  const next = withHands(out.state, {
    0: ['s3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 'h5'],
    1: ['h2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12', 'c13', 'c14'],
    2: ['h6', 'h7', 'h8', 'h9', 'h10', 'h11', 'h12', 'h13', 'h14', 'd5', 'd6', 'd7', 'd8'],
    3: ['s2', 'd9', 'd10', 'd11', 'd12', 'd13', 'd14', 'd3', 'd4', 'h3', 'h4', 'c2', 'd2'],
  });
  assert.equal(twosRedealSeat(next), 3, 'three twos and the 3 of the missing suit (hearts) still redeal');
  const noTwos = withHands(next, { 3: ['d3', 'd4', 'd9', 'd10', 'd11', 'd12', 'd13', 'd14', 'h3', 'h4', 'c3', 'c4', 'c5'] });
  const chosen = applyTrixAction(noTwos, { type: 'chooseContract', seat: 0, contract: 'trix' });
  assert.equal(chosen.state.contract, 'trix');
  assert.equal(chosen.state.phase, 'playing');
});

test('redeal on twos is off in the loose variant', () => {
  const s = createTrixGame({ seed: 'twos', variant: fixedVariant({ kingdoms: 1, redealTwos: false }) });
  const withTwos = withHands(s, {
    0: ['s3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 'h5'],
    1: ['s2', 'h2', 'd2', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11'],
    2: ['h6', 'h7', 'h8', 'h9', 'h10', 'h11', 'h12', 'h13', 'h14', 'd5', 'd6', 'd7', 'd8'],
    3: ['d9', 'd10', 'd11', 'd12', 'd13', 'd14', 'c12', 'c13', 'c14', 'd2', 'd3', 'h3', 'h4'],
  });
  const out = applyTrixAction(withTwos, { type: 'chooseContract', seat: 0, contract: 'trix' });
  assert.equal(out.state.contract, 'trix');
  assert.equal(out.events[0].type, 'contractChosen');
});

test('a full bot game: 4 kingdoms, 20 deals, every contract once per kingdom, scores balance to zero', () => {
  let s = createTrixGame({ seed: 'full-game-1', variant: fixedVariant({ kingdoms: 4, doubling: false }) });
  s = playTrixOut(s);
  assert.equal(s.phase, 'gameEnd');
  assert.equal(s.history.length, 20);
  assert.equal(s.deal, 20);
  assert.equal(s.history.reduce((a, b) => a + b.delta.reduce((x, y) => x + y, 0), 0), 0);
  assert.equal(s.scores.reduce((a, b) => a + b, 0), 0, 'after the 4th kingdom the table sums to zero');
  for (let k = 0; k < 4; k++) {
    const deals = s.history.filter((d) => d.kingdom === k);
    assert.equal(deals.length, 5);
    assert.deepEqual(deals.map((d) => d.contract).sort(), [...TRIX_CONTRACTS].sort());
    assert.equal(deals.every((d) => d.king === deals[0].king), true);
    assert.equal(deals[0].king, k);
    assert.equal(deals[0].deal, k * 5 + 1);
  }
  assert.equal(s.winner !== null, true);
  assert.equal(typeof s.tie, 'boolean');
});

test('per-contract totals across many bot deals match the standard values', () => {
  const totals: Record<string, number> = { kingOfHearts: -75, queens: -100, diamonds: -130, collections: -195, trix: 500 };
  let s = createTrixGame({ seed: 'totals', variant: fixedVariant({ kingdoms: 4, doubling: false }) });
  s = playTrixOut(s);
  for (const d of s.history) {
    const sum = d.delta.reduce((a, b) => a + b, 0);
    assert.equal(sum, totals[d.contract], `deal ${d.deal} (${d.contract}) sums to ${sum}`);
    if (d.contract === 'diamonds') assert.equal(d.diamondsBy.reduce((a, b) => a + b, 0), 13);
    if (d.contract === 'queens') assert.equal(d.queensBy.reduce((a, b) => a + b, 0), 4);
    if (d.contract === 'collections') assert.equal(d.tricksBy.reduce((a, b) => a + b, 0), 13);
    if (d.contract === 'trix') {
      assert.deepEqual([...d.trixOrder!].sort(), [0, 1, 2, 3]);
      d.trixOrder!.forEach((seat, place) => assert.equal(d.delta[seat], TRIX_SCORING.trix[place]));
    }
  }
});

test('doubling bot games stay zero-sum per deal and complete without errors', () => {
  for (const seed of ['d1', 'd2', 'd3']) {
    let s = createTrixGame({ seed, variant: fixedVariant({ kingdoms: 1, doubling: true, redealTwos: true }) });
    s = playTrixOut(s);
    assert.equal(s.phase, 'gameEnd');
    assert.equal(s.history.length, 5);
    assert.equal(s.scores.reduce((a, b) => a + b, 0), 0);
    for (const d of s.history) {
      const sum = d.delta.reduce((a, b) => a + b, 0);
      const expected: Record<string, number> = {
        kingOfHearts: -75,
        queens: -100,
        diamonds: -130,
        collections: -195,
        trix: 500,
      };
      assert.equal(sum, expected[d.contract]);
    }
  }
});

test('error handling: wrong phase, out of turn, card not in hand', () => {
  let s = createTrixGame({ seed: 'err', variant: fixedVariant() });
  expectTrixError(() => applyTrixAction(s, { type: 'play', seat: 0, card: 's2' }), 'wrong_phase');
  expectTrixError(() => applyTrixAction(s, { type: 'nextDeal' }), 'wrong_phase');
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'collections' }).state;
  expectTrixError(() => applyTrixAction(s, { type: 'play', seat: 1, card: 's2' }), 'out_of_turn');
  expectTrixError(() => applyTrixAction(s, { type: 'play', seat: 0, card: 's2' }), 'card_not_in_hand');
  expectTrixError(() => applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'nope' as never }), 'wrong_phase');
});

test('determinism and JSON serialisation', () => {
  const a = createTrixGame({ seed: 'same-seed', variant: 'classic' });
  const b = createTrixGame({ seed: 'same-seed', variant: 'classic' });
  assert.deepEqual(a, b);
  const c = createTrixGame({ seed: 'other-seed', variant: 'classic' });
  assert.notDeepEqual(a.hands, c.hands);

  let s = createTrixGame({ seed: 'json', variant: 'quick' });
  s = applyTrixAction(s, trixBotAction(s, s.turn)!).state;
  const round = JSON.parse(JSON.stringify(s)) as TrixState;
  assert.deepEqual(round, s);
  // still playable after the roundtrip
  const done = playTrixOut(round);
  assert.equal(done.phase, 'gameEnd');
});

test('quick variant ends after one kingdom (5 deals)', () => {
  let s = createTrixGame({ seed: 'quick', variant: 'quick' });
  s = playTrixOut(s);
  assert.equal(s.phase, 'gameEnd');
  assert.equal(s.history.length, 5);
  assert.equal(s.kingdom, 0);
  assert.equal(s.scores.reduce((a, b) => a + b, 0), 0);
});

test('bot action is always legal across full games (no exceptions, turns advance)', () => {
  for (const seed of ['b1', 'b2', 'b3', 'b4']) {
    let s = createTrixGame({ seed, variant: fixedVariant({ kingdoms: 1, doubling: true }) });
    let steps = 0;
    while (s.phase !== 'gameEnd' && steps < 4000) {
      const action = trixBotAction(s, s.turn);
      assert.ok(action, `bot action exists in phase ${s.phase}`);
      const res = applyTrixAction(s, action!);
      s = res.state;
      steps += 1;
    }
    assert.equal(s.phase, 'gameEnd');
    assert.ok(steps < 4000);
  }
});
