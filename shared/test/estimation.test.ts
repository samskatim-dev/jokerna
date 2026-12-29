import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEstimationAction,
  createEstimationGame,
  ESTIMATION_VARIANTS,
  EstimationError,
  estimationTotalDeals,
  getEstimationVariant,
  legalEstimationBids,
  legalEstimates,
  legalEstimationPlays,
  estPartnerOf,
  playEstimationOut,
  estTeamOf,
  teamTotals,
  estimationTrickWinner,
  TRUMP_STRENGTH,
  type EstimationState,
  type EstimationVariant,
  type Seat,
} from '../src/index.ts';

function variant(overrides: Partial<EstimationVariant> = {}): EstimationVariant {
  return { ...getEstimationVariant('rounds18'), ...overrides };
}

function game(seed = 'est-test', overrides: Partial<EstimationVariant> = {}, dealer: Seat = 0): EstimationState {
  return createEstimationGame({ seed, variant: variant(overrides), dealer });
}

function expectError(fn: () => unknown, code: string): void {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof EstimationError, `expected EstimationError, got ${String(e)}`);
    assert.equal(e.code, code);
    return;
  }
  assert.fail(`expected EstimationError ${code}`);
}

function withHands(state: EstimationState, hands: Record<number, string[]>): EstimationState {
  const copy: EstimationState = structuredClone(state);
  for (const key of Object.keys(hands)) {
    const seat = Number(key) as Seat;
    copy.hands[seat] = hands[seat].map((id) => ({ suit: id[0] as EstimationState['hands'][0][0]['suit'], rank: Number(id.slice(1)) }));
  }
  return copy;
}

/** Seat `turn` bids, everyone else passes. Returns state in estimating (or playing if nothing to estimate). */
function openAuction(s: EstimationState, tricks = 4, trump: 's' | 'h' | 'd' | 'c' | 'NT' = 's'): EstimationState {
  let cur = applyEstimationAction(s, { type: 'bid', seat: s.turn, tricks, trump }).state;
  while (cur.phase === 'bidding') {
    cur = applyEstimationAction(cur, { type: 'pass', seat: cur.turn }).state;
  }
  return cur;
}

function estimateInOrder(s: EstimationState, values: number[]): EstimationState {
  let cur = s;
  let i = 0;
  while (cur.phase === 'estimating') {
    cur = applyEstimationAction(cur, { type: 'estimate', seat: cur.turn, value: values[i] }).state;
    i += 1;
  }
  assert.equal(cur.phase, 'playing');
  return cur;
}

/** Build a playing state where the caller is seat 2 (bid 5♠) and estimates are [2,2,5,3]. */
function playingState(seed = 'play'): EstimationState {
  let s = createEstimationGame({ seed, variant: variant(), dealer: 0 });
  // dealer 0 → seat 1 starts. Seat 1 passes, seat 2 bids 5♠, everyone else passes.
  s = applyEstimationAction(s, { type: 'pass', seat: 1 }).state;
  s = applyEstimationAction(s, { type: 'bid', seat: 2, tricks: 5, trump: 's' }).state;
  while (s.phase === 'bidding') s = applyEstimationAction(s, { type: 'pass', seat: s.turn }).state;
  assert.equal(s.phase, 'estimating');
  assert.equal(s.caller, 2);
  // estimate order: 3, 0, 1 (last = 1; total must not be 13)
  s = applyEstimationAction(s, { type: 'estimate', seat: 3, value: 2 }).state;
  s = applyEstimationAction(s, { type: 'estimate', seat: 0, value: 2 }).state;
  s = applyEstimationAction(s, { type: 'estimate', seat: 1, value: 3 }).state;
  assert.equal(s.phase, 'playing');
  return s;
}

test('create: 52 cards, 13 each, bidding starts left of the dealer, all variants valid', () => {
  const s = game('abc');
  for (const h of s.hands) assert.equal(h.length, 13);
  const ids = new Set(s.hands.flat().map((c) => `${c.suit}${c.rank}`));
  assert.equal(ids.size, 52);
  assert.equal(s.phase, 'bidding');
  assert.equal(s.turn, 1);
  assert.equal(s.dealer, 0);
  assert.equal(s.deal, 1);
  assert.equal(s.highest, null);
  assert.deepEqual(s.scores, [0, 0, 0, 0]);
  assert.deepEqual(s.teamTotals ? teamTotals(s) : [0, 0], [0, 0]);
  for (const v of Object.values(ESTIMATION_VARIANTS)) {
    assert.ok(estimationTotalDeals(createEstimationGame({ seed: 'x', variant: v })) === v.rounds);
  }
  assert.equal(estPartnerOf(1), 3);
  assert.equal(estTeamOf(2), 0);
  assert.throws(() => createEstimationGame({ seed: '' }), EstimationError);
});

test('teams: seats 0+2 and 1+3, partner sits opposite', () => {
  assert.equal(estTeamOf(0), 0);
  assert.equal(estTeamOf(2), 0);
  assert.equal(estTeamOf(1), 1);
  assert.equal(estTeamOf(3), 1);
  assert.equal(estPartnerOf(0), 2);
});

test('bidding: minimum bid is 4, must beat the current highest (higher tricks or same tricks + stronger trump)', () => {
  let s = game();
  assert.ok(legalEstimationBids(s).every((b) => b.tricks >= 4 && b.tricks <= 13));
  expectError(() => applyEstimationAction(s, { type: 'bid', seat: 1, tricks: 3, trump: 's' }), 'bid_range');
  s = applyEstimationAction(s, { type: 'bid', seat: 1, tricks: 4, trump: 'h' }).state;
  // seat 2 cannot bid 4 with a weaker trump (diamonds) nor 3
  expectError(() => applyEstimationAction(s, { type: 'bid', seat: 2, tricks: 4, trump: 'd' }), 'bid_too_low');
  // 4 with spades beats 4 hearts
  const same = applyEstimationAction(s, { type: 'bid', seat: 2, tricks: 4, trump: 's' }).state;
  assert.equal(same.highest?.tricks, 4);
  assert.equal(same.highest?.trump, 's');
  // no-trump is the strongest trump
  const nt = applyEstimationAction(same, { type: 'bid', seat: 3, tricks: 4, trump: 'NT' }).state;
  assert.equal(nt.highest?.trump, 'NT');
  expectError(() => applyEstimationAction(nt, { type: 'bid', seat: 0, tricks: 4, trump: 's' }), 'bid_too_low');
  // 5 of anything beats 4 NT
  const higher = applyEstimationAction(nt, { type: 'bid', seat: 0, tricks: 5, trump: 'c' }).state;
  assert.equal(higher.highest?.tricks, 5);
  assert.equal(TRUMP_STRENGTH.NT > TRUMP_STRENGTH.s, true);
});

test('bidding: three passes after a bid end the auction — the highest becomes caller', () => {
  let s = game();
  s = applyEstimationAction(s, { type: 'bid', seat: 1, tricks: 6, trump: 'd' }).state;
  s = applyEstimationAction(s, { type: 'pass', seat: 2 }).state;
  s = applyEstimationAction(s, { type: 'pass', seat: 3 }).state;
  assert.equal(s.phase, 'bidding');
  s = applyEstimationAction(s, { type: 'pass', seat: 0 }).state;
  assert.equal(s.phase, 'estimating');
  assert.equal(s.caller, 1);
  assert.equal(s.bid, 6);
  assert.equal(s.trump, 'd');
  assert.equal(s.estimates[1], 6, 'caller estimate = his bid');
  assert.deepEqual(s.estimateOrder, [2, 3, 0], 'estimates start left of the caller');
  assert.equal(s.turn, 2);
});

test('bidding: everyone passes with no bid → redeal to the same dealer', () => {
  let s = game('allpass');
  const before = JSON.stringify(s.hands);
  for (let i = 0; i < 4; i++) s = applyEstimationAction(s, { type: 'pass', seat: s.turn }).state;
  assert.equal(s.phase, 'bidding');
  assert.equal(s.deal, 1);
  assert.equal(s.dealer, 0);
  assert.equal(s.highest, null);
  assert.equal(s.turn, 1);
  assert.notEqual(JSON.stringify(s.hands), before, 'new cards were dealt');
});

test('dash coul: allowed only before any bid/pass, max two, fixes the estimate at 0 and skips the player', () => {
  let s = game('dash');
  expectError(() => applyEstimationAction(s, { type: 'dashCoul', seat: 2 }), 'out_of_turn');
  s = applyEstimationAction(s, { type: 'dashCoul', seat: 1 }).state;
  assert.deepEqual(s.dashSeats, [1]);
  assert.equal(s.turn, 2);
  s = applyEstimationAction(s, { type: 'dashCoul', seat: 2 }).state;
  assert.deepEqual(s.dashSeats, [1, 2]);
  assert.equal(s.turn, 3);
  expectError(() => applyEstimationAction(s, { type: 'dashCoul', seat: 3 }), 'dash_full');
  // seat 3 bids 4♠, seat 0 passes → auction ends
  s = applyEstimationAction(s, { type: 'bid', seat: 3, tricks: 4, trump: 's' }).state;
  s = applyEstimationAction(s, { type: 'pass', seat: 0 }).state;
  assert.equal(s.phase, 'estimating');
  assert.equal(s.estimates[1], 0);
  assert.equal(s.estimates[2], 0);
  assert.deepEqual(s.estimateOrder, [0]);
  assert.equal(s.lastEstimator, 0);
  // a pass before a bid closes the dash option
  const t = applyEstimationAction(game('dash2'), { type: 'pass', seat: 1 }).state;
  expectError(() => applyEstimationAction(t, { type: 'dashCoul', seat: 2 }), 'dash_closed');
  // variant without dash
  const noDash = game('dash3', { allowDashCoul: false });
  expectError(() => applyEstimationAction(noDash, { type: 'dashCoul', seat: 1 }), 'dash_disabled');
});

test('estimating: values 0..bid, caller fixed, last estimator may not make the total 13', () => {
  let s = playingState('est');
  assert.deepEqual(s.estimates, [2, 3, 5, 2]);
  assert.equal(s.estimateSum, 12);
  let t = createEstimationGame({ seed: 'est2', variant: variant(), dealer: 0 });
  t = applyEstimationAction(t, { type: 'pass', seat: 1 }).state;
  t = applyEstimationAction(t, { type: 'bid', seat: 2, tricks: 5, trump: 's' }).state;
  while (t.phase === 'bidding') t = applyEstimationAction(t, { type: 'pass', seat: t.turn }).state;
  t = applyEstimationAction(t, { type: 'estimate', seat: 3, value: 4 }).state; // with the caller
  t = applyEstimationAction(t, { type: 'estimate', seat: 0, value: 4 }).state;
  assert.equal(t.turn, 1);
  const legal = legalEstimates(t, 1);
  assert.deepEqual(legal, [1, 2, 3, 4, 5], 'value 0 would make the total exactly 13');
  expectError(() => applyEstimationAction(t, { type: 'estimate', seat: 1, value: 0 }), 'total_13');
  expectError(() => applyEstimationAction(t, { type: 'estimate', seat: 1, value: 9 }), 'bad_estimate');
  expectError(() => applyEstimationAction(t, { type: 'estimate', seat: 1, value: -1 }), 'bad_estimate');
});

test('estimating: risk seat and over/under are recorded, play starts with the caller leading', () => {
  const s = playingState('risk');
  assert.equal(s.phase, 'playing');
  assert.equal(s.estimateSum, 12);
  assert.equal(s.riskSeat, 1, 'last estimator is 1 trick away from 13 → risk');
  assert.equal(s.riskLevel, 1);
  assert.equal(s.turn, 2, 'caller leads the first trick');
  assert.equal(s.trickLeader, 2);
});

test('estimating: a total 14+ is over and no risk when the gap is 4+', () => {
  let s = createEstimationGame({ seed: 'over', variant: variant(), dealer: 0 });
  s = applyEstimationAction(s, { type: 'pass', seat: 1 }).state;
  s = applyEstimationAction(s, { type: 'bid', seat: 2, tricks: 5, trump: 's' }).state;
  while (s.phase === 'bidding') s = applyEstimationAction(s, { type: 'pass', seat: s.turn }).state;
  s = applyEstimationAction(s, { type: 'estimate', seat: 3, value: 5 }).state;
  s = applyEstimationAction(s, { type: 'estimate', seat: 0, value: 5 }).state;
  s = applyEstimationAction(s, { type: 'estimate', seat: 1, value: 4 }).state; // sum 19 → 6 over
  assert.equal(s.estimateSum, 19);
  assert.equal(s.riskSeat, null);
  assert.equal(s.riskLevel, 0);
});

test('play: must follow suit; trump beats the led suit; NT has no trumps', () => {
  let s = playingState('play-legal');
  s = withHands(s, {
    2: ['s14', 'h5', 'd5', 'c5'],
    3: ['s2', 'h14', 'd6', 'c6'],
    0: ['s3', 'h3', 'd14', 'c7'],
    1: ['s4', 'h4', 'd4', 'c14'],
  });
  const first = legalEstimationPlays(s, 2);
  assert.equal(first.length, 4);
  s = applyEstimationAction(s, { type: 'play', seat: 2, card: 's14' }).state;
  expectError(() => applyEstimationAction(s, { type: 'play', seat: 3, card: 'h14' }), 'must_follow_suit');
  s = applyEstimationAction(s, { type: 'play', seat: 3, card: 's2' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 0, card: 's3' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 1, card: 's4' }).state;
  assert.equal(s.tricksWon[2], 1);
  assert.equal(s.turn, 2);
  assert.equal(s.lastTrick?.winner, 2);

  assert.equal(estimationTrickWinner([{ seat: 0, card: { suit: 'h', rank: 14 } }, { seat: 1, card: { suit: 's', rank: 2 } }], 's'), 1);
  assert.equal(estimationTrickWinner([{ seat: 0, card: { suit: 'h', rank: 14 } }, { seat: 1, card: { suit: 's', rank: 2 } }], 'NT'), 0);
  assert.equal(estimationTrickWinner([{ seat: 0, card: { suit: 'h', rank: 14 } }, { seat: 1, card: { suit: 'h', rank: 2 } }], 's'), 0);
});

test('scoring: exact hits score 10 + tricks with caller / lone bonuses, misses lose the difference, risk doubles', () => {
  let s = playingState('score');
  assert.deepEqual(s.estimates, [2, 3, 5, 2]);
  s = withHands(s, { 0: ['s14'], 1: ['s2'], 2: ['s3'], 3: ['s4'] });
  s.dealDelta = [0, 0, 0, 0];
  s.tricksWon = [1, 2, 5, 4];
  s.turn = 0;
  s.trick = [];
  s.trickLeader = 0;
  s = applyEstimationAction(s, { type: 'play', seat: 0, card: 's14' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 1, card: 's2' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 2, card: 's3' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 3, card: 's4' }).state;
  assert.equal(s.phase, 'roundEnd');
  const sum = s.dealSummary!;
  assert.deepEqual(sum.tricks, [2, 2, 5, 4]);
  assert.deepEqual(sum.estimates, [2, 3, 5, 2]);
  assert.deepEqual(sum.delta, [12, -2, 25, -2]);
  assert.deepEqual(sum.exactSeats, [0, 2]);
  assert.equal(sum.withSeat, null);
  assert.equal(sum.noExact, false);
  assert.equal(sum.riskSeat, 1);
  assert.equal(sum.riskLevel, 1);
  assert.equal(sum.estimates[2], 5);
  assert.equal(sum.over, false);
  assert.deepEqual(sum.scores, [12, -2, 25, -2]);
  assert.deepEqual(sum.teamTotals, [37, -4]);
  assert.equal(sum.nextMultiplier, 1);
  assert.deepEqual(teamTotals(s), [37, -4]);
});

test('scoring: "with" (كول وز) shares the caller bid and earns its +10 bonus', () => {
  let s = createEstimationGame({ seed: 'with', variant: variant({ risk: false }), dealer: 0 });
  s = applyEstimationAction(s, { type: 'pass', seat: 1 }).state;
  s = applyEstimationAction(s, { type: 'bid', seat: 2, tricks: 4, trump: 's' }).state;
  while (s.phase === 'bidding') s = applyEstimationAction(s, { type: 'pass', seat: s.turn }).state;
  s = applyEstimationAction(s, { type: 'estimate', seat: 3, value: 4 }).state; // with
  s = applyEstimationAction(s, { type: 'estimate', seat: 0, value: 0 }).state;
  s = applyEstimationAction(s, { type: 'estimate', seat: 1, value: 0 }).state;
  s = withHands(s, { 0: ['s2'], 1: ['s3'], 2: ['s14'], 3: ['s4'] });
  s.tricksWon = [0, 5, 3, 4];
  s.turn = 2;
  s.trick = [];
  s.trickLeader = 2;
  s = applyEstimationAction(s, { type: 'play', seat: 2, card: 's14' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 3, card: 's4' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 0, card: 's2' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 1, card: 's3' }).state;
  assert.equal(s.phase, 'roundEnd');
  const sum = s.dealSummary!;
  assert.deepEqual(sum.tricks, [0, 5, 4, 4]);
  assert.deepEqual(sum.estimates, [0, 0, 4, 4]);
  assert.equal(sum.withSeat, 3);
  assert.deepEqual(sum.delta, [10, -5, 24, 24]);
  assert.equal(sum.teamTotals[0], 10 + 24);
  assert.equal(sum.teamTotals[1], -5 + 24);
});

test('scoring: nobody exact → deal scores nothing and the next deal is doubled (صعايدة)', () => {
  let s = playingState('carry');
  s = withHands(s, { 0: ['s14'], 1: ['s2'], 2: ['s3'], 3: ['s4'] });
  s.tricksWon = [0, 3, 5, 4];
  s.estimates = [0, 0, 0, 0];
  s.turn = 0;
  s.trick = [];
  s.trickLeader = 0;
  s = applyEstimationAction(s, { type: 'play', seat: 0, card: 's14' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 1, card: 's2' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 2, card: 's3' }).state;
  s = applyEstimationAction(s, { type: 'play', seat: 3, card: 's4' }).state;
  assert.equal(s.phase, 'roundEnd');
  const sum = s.dealSummary!;
  assert.equal(sum.noExact, true);
  assert.deepEqual(sum.delta, [0, 0, 0, 0]);
  assert.deepEqual(s.scores, [0, 0, 0, 0]);
  assert.equal(sum.nextMultiplier, 2);
  s = applyEstimationAction(s, { type: 'nextDeal' }).state;
  assert.equal(s.multiplier, 2);
  assert.equal(s.deal, 2);
  assert.equal(s.dealer, 1);
});

test('game end: rounds18 ends after 18 deals; teams30 ends when a team reaches 30', () => {
  const long = playEstimationOut(game('rounds18'), 40000);
  assert.equal(long.phase, 'gameEnd');
  assert.equal(long.deal, 18);
  assert.equal(long.history.length, 18);
  assert.ok(long.winner !== null);
  assert.equal(long.tie, Math.max(...long.scores) === Math.min(...long.scores));

  const quick = playEstimationOut(createEstimationGame({ seed: 'thirty', variant: 'teams30' }), 40000);
  assert.equal(quick.phase, 'gameEnd');
  const totals = teamTotals(quick);
  assert.ok(Math.max(totals[0], totals[1]) >= 30, 'winner reached the 30-point target');
  assert.ok(quick.winnerTeam !== null);
  assert.ok(quick.winner !== null);
  assert.equal(estTeamOf(quick.winner), quick.winnerTeam);
});

test('solo variant: individuals score alone, winner is the top individual', () => {
  const solo = playEstimationOut(createEstimationGame({ seed: 'solo', variant: 'solo18' }), 40000);
  assert.equal(solo.phase, 'gameEnd');
  assert.equal(solo.deal, 18);
  assert.equal(solo.winnerTeam, null);
  assert.equal(solo.winner, [0, 1, 2, 3].sort((a, b) => solo.scores[b] - solo.scores[a])[0]);
});

test('errors: out of turn, wrong phase, bad card, unknown action', () => {
  const s = playingState('err');
  expectError(() => applyEstimationAction(s, { type: 'play', seat: 1, card: 's2' }), 'out_of_turn');
  expectError(() => applyEstimationAction(s, { type: 'play', seat: 2, card: 'z9' }), 'bad_card');
  expectError(() => applyEstimationAction(s, { type: 'play', seat: 2, card: 'h2' }), 'card_not_in_hand');
  expectError(() => applyEstimationAction(s, { type: 'nextDeal' }), 'wrong_phase');
  expectError(() => applyEstimationAction(s, { type: 'bid', seat: 2, tricks: 4, trump: 's' }), 'wrong_phase');
  expectError(() => applyEstimationAction(s, { type: 'nope' } as never), 'unknown_action');
});

test('determinism and JSON round-trip', () => {
  const a = game('same-seed');
  const b = game('same-seed');
  assert.deepEqual(a.hands, b.hands);
  const roundTripped = JSON.parse(JSON.stringify(a)) as EstimationState;
  const moved = applyEstimationAction(roundTripped, { type: 'bid', seat: 1, tricks: 5, trump: 'h' }).state;
  const direct = applyEstimationAction(a, { type: 'bid', seat: 1, tricks: 5, trump: 'h' }).state;
  assert.equal(moved.seq, direct.seq);
  assert.deepEqual(moved.hands, direct.hands);
  assert.deepEqual(moved.highest, direct.highest);
});
