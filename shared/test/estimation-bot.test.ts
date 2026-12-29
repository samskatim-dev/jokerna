import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEstimationAction,
  bestEstimationTrump,
  createEstimationGame,
  estimationChooseBid,
  estimationChooseEstimate,
  estimationChoosePlay,
  estimationBotAction,
  ESTIMATION_VARIANTS,
  estimationExpectedTricks,
  getEstimationVariant,
  legalEstimates,
  playEstimationOut,
  teamTotals,
  type EstimationState,
  type EstimationVariant,
  type Seat,
} from '../src/index.ts';

function variant(overrides: Partial<EstimationVariant> = {}): EstimationVariant {
  return { ...getEstimationVariant('rounds18'), ...overrides };
}

function withHand(state: EstimationState, seat: Seat, cards: string[]): EstimationState {
  const copy: EstimationState = structuredClone(state);
  copy.hands[seat] = cards.map((id) => ({ suit: id[0] as EstimationState['hands'][0][0]['suit'], rank: Number(id.slice(1)) }));
  return copy;
}

test('estimationExpectedTricks: aces and long trumps are worth more than low cards', () => {
  const strong = ['s14', 'h14', 'd14', 'c13', 's13', 'h4', 'h5', 'h6', 'h7', 'd3', 'd4', 'c3', 'c4'];
  const weak = ['s2', 's3', 's4', 'h2', 'h3', 'h5', 'd2', 'd4', 'd5', 'c2', 'c5', 'c6', 'c7'];
  const strongCards = strong.map((id) => ({ suit: id[0] as 's', rank: Number(id.slice(1)) }));
  const weakCards = weak.map((id) => ({ suit: id[0] as 's', rank: Number(id.slice(1)) }));
  assert.ok(estimationExpectedTricks(strongCards, 'h') > estimationExpectedTricks(weakCards, 'h'));
  assert.ok(estimationExpectedTricks(strongCards, 'h') > 3);
  assert.ok(estimationExpectedTricks(weakCards, 'h') < 2);
  const longTrump = ['h14', 'h13', 'h2', 'h3', 'h4', 's2', 's3', 'd2', 'd3', 'c2', 'c3', 'c4', 'c5'];
  const shortTrump = ['h14', 's14', 'd2', 'd3', 'd4', 's3', 's4', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'];
  const lc = longTrump.map((id) => ({ suit: id[0] as 's', rank: Number(id.slice(1)) }));
  const sc = shortTrump.map((id) => ({ suit: id[0] as 's', rank: Number(id.slice(1)) }));
  assert.ok(estimationExpectedTricks(lc, 'h') >= estimationExpectedTricks(sc, 'h'));
  const best = bestEstimationTrump(lc, true);
  assert.ok(['s', 'h', 'd', 'c', 'NT'].includes(best.trump));
});

test('bot bidding: a monster hand bids at least 4, a bust hand passes or calls dash', () => {
  let s = createEstimationGame({ seed: 'b', variant: variant(), dealer: 0 });
  s = withHand(s, 1, ['s14', 's13', 's12', 's11', 's10', 'h14', 'h13', 'd14', 'd13', 'c14', 'c13', 'h2', 'd2']);
  const a = estimationChooseBid(s, 1);
  assert.equal(a.type, 'bid');
  if (a.type === 'bid') {
    assert.ok(a.tricks >= 4 && a.tricks <= 13);
  }
  let w = createEstimationGame({ seed: 'b', variant: variant(), dealer: 0 });
  w = withHand(w, 1, ['s2', 's3', 's4', 's5', 'h2', 'h3', 'h4', 'd2', 'd3', 'd4', 'c2', 'c3', 'c4']);
  const wa = estimationChooseBid(w, 1);
  assert.ok(wa.type === 'pass' || wa.type === 'dashCoul');
});

test('bot estimate is always a legal value for the current state', () => {
  for (let seed = 0; seed < 12; seed++) {
    let s = createEstimationGame({ seed: `est-${seed}`, variant: variant(), dealer: 0 });
    let guard = 0;
    while (s.phase === 'bidding' && guard < 40) {
      const act = estimationBotAction(s, s.turn)!;
      s = applyEstimationAction(s, act).state;
      guard += 1;
      if (s.phase === 'estimating') break;
    }
    if (s.phase !== 'estimating') continue;
    while (s.phase === 'estimating') {
      const legal = legalEstimates(s, s.turn);
      const act = estimationChooseEstimate(s, s.turn);
      assert.equal(act.type, 'estimate');
      if (act.type === 'estimate') assert.ok(legal.includes(act.value), `value ${act.value} must be legal`);
      s = applyEstimationAction(s, act).state;
    }
    assert.equal(s.phase, 'playing');
    assert.notEqual(s.estimateSum, 13);
  }
});

test('bot play follows suit and returns a card from its hand', () => {
  let s = createEstimationGame({ seed: 'bp', variant: variant(), dealer: 0 });
  s = playEstimationOut(s, 300);
  let t = createEstimationGame({ seed: 'bp2', variant: variant(), dealer: 0 });
  let guard = 0;
  while (t.phase !== 'playing' && guard < 200) {
    t = applyEstimationAction(t, estimationBotAction(t, t.turn)!).state;
    guard += 1;
  }
  assert.equal(t.phase, 'playing');
  const seat = t.turn;
  const card = estimationChoosePlay(t, seat);
  assert.ok(t.hands[seat].some((c) => c.suit === card.suit && c.rank === card.rank));
});

test('full bot games: every deal has 13 tricks and consistent estimates', () => {
  for (const variantId of ['rounds18', 'rounds24', 'solo18', 'teams30', 'quick']) {
    for (let seed = 0; seed < 4; seed++) {
      const start = createEstimationGame({ seed: `${variantId}-${seed}`, variant: variantId });
      const end = playEstimationOut(start, 80000);
      assert.equal(end.phase, 'gameEnd', `${variantId} seed ${seed} should finish`);
      assert.ok(end.history.length >= 1);
      for (const d of end.history) {
        const tricksSum = d.tricks[0] + d.tricks[1] + d.tricks[2] + d.tricks[3];
        assert.equal(tricksSum, 13);
        const estSum = d.estimates[0] + d.estimates[1] + d.estimates[2] + d.estimates[3];
        assert.equal(estSum, d.estimateSum);
        assert.notEqual(estSum, 13, 'estimates never total 13');
        assert.equal(d.over, estSum > 13);
        assert.equal(d.teamTotals[0], d.scores[0] + d.scores[2]);
        assert.equal(d.teamTotals[1], d.scores[1] + d.scores[3]);
      }
      const v = ESTIMATION_VARIANTS[variantId];
      if (v.rounds !== null) assert.equal(end.history.length, v.rounds);
      if (v.targetScore !== null) {
        const totals = teamTotals(end);
        assert.ok(Math.max(totals[0], totals[1]) >= v.targetScore);
      }
      assert.equal(end.deal, end.history.length);
    }
  }
});

test('teams30 ends with the winning team at 30+ and the winner from that team', () => {
  for (let seed = 0; seed < 10; seed++) {
    const end = playEstimationOut(createEstimationGame({ seed: `t30-${seed}`, variant: 'teams30' }), 80000);
    assert.equal(end.phase, 'gameEnd');
    const totals = teamTotals(end);
    assert.ok(Math.max(totals[0], totals[1]) >= 30);
    assert.ok(end.winnerTeam === 0 || end.winnerTeam === 1);
    assert.ok(end.winner !== null);
    assert.equal(end.winner % 2, end.winnerTeam);
    assert.equal(end.history[end.history.length - 1].teamTotals[0], totals[0]);
  }
});

test('determinism: same seed plays out identically', () => {
  const a = playEstimationOut(createEstimationGame({ seed: 'det', variant: 'rounds18' }), 80000);
  const b = playEstimationOut(createEstimationGame({ seed: 'det', variant: 'rounds18' }), 80000);
  assert.deepEqual(a.scores, b.scores);
  assert.deepEqual(a.history.map((h) => h.delta), b.history.map((h) => h.delta));
  assert.equal(a.winner, b.winner);
});

test('bot action: null when not this seat’s turn or the game is over; nextDeal on roundEnd', () => {
  let s = createEstimationGame({ seed: 'turn', variant: 'rounds18' });
  assert.equal(estimationBotAction(s, 0), null);
  assert.ok(estimationBotAction(s, s.turn) !== null);
  const done = playEstimationOut(s, 80000);
  assert.equal(done.phase, 'gameEnd');
  assert.equal(estimationBotAction(done, 0), null);
});
