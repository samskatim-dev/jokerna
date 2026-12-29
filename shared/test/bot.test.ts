import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  botAction,
  chooseBid,
  chooseCard,
  chooseTrump,
  createGame,
  legalBids,
  legalCards,
  legalTrumps,
  bestTrumpSuit,
  estimateTricks,
  VARIANTS,
  type TarneebState,
} from '../src/index.ts';

/** Drive a whole game with 4 bots, returning the final state and action log. */
export function playBotGame(seed: string, variantId: string, maxSteps = 5000) {
  let state: TarneebState = createGame({ seed, variant: variantId });
  let steps = 0;
  const events: string[] = [];
  let rounds = 0;
  while (state.phase !== 'gameEnd' && steps < maxSteps) {
    if (state.phase === 'roundEnd') {
      rounds++;
      state = applyAction(state, { type: 'nextRound' }).state;
      steps++;
      continue;
    }
    const action = botAction(state, state.turn);
    assert.ok(action, `bot must have an action in phase ${state.phase}`);
    const res = applyAction(state, action);
    for (const ev of res.events) events.push(ev.type);
    state = res.state;
    steps++;
  }
  return { state, steps, rounds };
}

test('a full bot game reaches gameEnd with consistent scoring', () => {
  const { state, steps } = playBotGame('bot-game-1', 'classic');
  assert.equal(state.phase, 'gameEnd');
  assert.ok(state.winnerTeam === 0 || state.winnerTeam === 1);
  assert.ok(steps < 5000);
  const target = state.variant.targetScore;
  assert.ok(state.teamScores[state.winnerTeam!] >= target);
  assert.ok(state.teamScores[0] >= target || state.teamScores[1] >= target);
  assert.equal(state.history.length, state.round);
  // Each round summary must add up: 13 tricks distributed, points awarded to one team.
  for (const r of state.history) {
    assert.equal(r.teamTricks[0] + r.teamTricks[1], 13);
    assert.ok(r.scored[0] === 0 || r.scored[1] === 0, 'only one team scores per round');
    if (r.made) {
      assert.ok(r.teamTricks[r.declarerTeam] >= r.bid);
      assert.equal(r.scored[r.declarerTeam], r.teamTricks[r.declarerTeam]);
    } else {
      assert.ok(r.teamTricks[r.declarerTeam] < r.bid);
      assert.equal(r.scored[r.declarerTeam], 0);
    }
  }
  // Totals accumulate correctly.
  let t0 = 0;
  let t1 = 0;
  for (const r of state.history) {
    t0 += r.scored[0];
    t1 += r.scored[1];
    assert.deepEqual(r.totals, [t0, t1]);
  }
  assert.deepEqual(state.teamScores, [t0, t1]);
});

test('bot games finish under every preset variant', () => {
  for (const id of Object.keys(VARIANTS)) {
    const { state, steps } = playBotGame(`variant-${id}`, id);
    assert.equal(state.phase, 'gameEnd', `variant ${id} must finish`);
    assert.ok(steps < 5000);
    assert.ok(state.teamScores[state.winnerTeam!] >= state.variant.targetScore);
  }
});

test('bot games are deterministic for the same seed', () => {
  const a = playBotGame('det-1', 'classic');
  const b = playBotGame('det-1', 'classic');
  assert.deepEqual(a.state, b.state);
  assert.equal(a.steps, b.steps);
});

test('different seeds produce different games', () => {
  const a = playBotGame('seed-a', 'classic');
  const b = playBotGame('seed-b', 'classic');
  assert.notDeepEqual(a.state.history, b.state.history);
});

test('bot choices are always legal', () => {
  let state = createGame({ seed: 'legal-bot', variant: 'classic' });
  let steps = 0;
  while (state.phase !== 'gameEnd' && steps < 3000) {
    if (state.phase === 'roundEnd') {
      state = applyAction(state, { type: 'nextRound' }).state;
      continue;
    }
    const seat = state.turn;
    if (state.phase === 'bidding') {
      const bid = chooseBid(state, seat);
      if (bid !== 'pass') assert.ok(legalBids(state).includes(bid));
      state = applyAction(state, { type: 'bid', seat, value: bid }).state;
    } else if (state.phase === 'trump') {
      const trump = chooseTrump(state, seat);
      assert.ok(legalTrumps(state).includes(trump));
      state = applyAction(state, { type: 'chooseTrump', seat, trump }).state;
    } else if (state.phase === 'playing') {
      const card = chooseCard(state, seat);
      assert.ok(legalCards(state, seat).some((c) => c.suit === card.suit && c.rank === card.rank));
      state = applyAction(state, { type: 'play', seat, card: `${card.suit}${card.rank}` }).state;
    }
    steps++;
  }
  assert.equal(state.phase, 'gameEnd');
});

test('hand evaluation is sane', () => {
  const strong = [
    { suit: 's' as const, rank: 14 },
    { suit: 's' as const, rank: 13 },
    { suit: 's' as const, rank: 12 },
    { suit: 's' as const, rank: 11 },
    { suit: 's' as const, rank: 10 },
    { suit: 'h' as const, rank: 14 },
    { suit: 'h' as const, rank: 13 },
    { suit: 'd' as const, rank: 14 },
    { suit: 'd' as const, rank: 13 },
    { suit: 'c' as const, rank: 14 },
    { suit: 'c' as const, rank: 2 },
    { suit: 'c' as const, rank: 3 },
    { suit: 'c' as const, rank: 4 },
  ];
  const weak = [
    { suit: 's' as const, rank: 2 },
    { suit: 's' as const, rank: 3 },
    { suit: 's' as const, rank: 4 },
    { suit: 's' as const, rank: 5 },
    { suit: 'h' as const, rank: 2 },
    { suit: 'h' as const, rank: 3 },
    { suit: 'h' as const, rank: 4 },
    { suit: 'd' as const, rank: 2 },
    { suit: 'd' as const, rank: 3 },
    { suit: 'd' as const, rank: 4 },
    { suit: 'c' as const, rank: 5 },
    { suit: 'c' as const, rank: 6 },
    { suit: 'c' as const, rank: 7 },
  ];
  assert.ok(estimateTricks(strong, 's') >= 8);
  assert.ok(estimateTricks(weak, 's') <= 3);
  assert.equal(bestTrumpSuit(strong), 's');
});
