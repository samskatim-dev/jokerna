import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLeekhaAction,
  createLeekhaGame,
  getLeekhaVariant,
  leekhaBotAction,
  leekhaChoosePass,
  leekhaChoosePlay,
  leekhaTeamOf,
  legalLeekhaPlays,
  parseCard,
  playLeekhaOut,
  type LeekhaState,
  type LeekhaVariant,
  type Seat,
} from '../src/index.ts';

function variant(overrides: Partial<LeekhaVariant> = {}): LeekhaVariant {
  return { ...getLeekhaVariant('target101'), ...overrides };
}

function game(seed = 'bot-test', overrides: Partial<LeekhaVariant> = {}): LeekhaState {
  return createLeekhaGame({ seed, variant: variant(overrides), dealer: 0 });
}

function withHands(state: LeekhaState, hands: Record<number, string[]>): LeekhaState {
  const copy: LeekhaState = structuredClone(state);
  for (const key of Object.keys(hands)) {
    const seat = Number(key) as Seat;
    copy.hands[seat] = hands[seat].map((id) => parseCard(id));
  }
  return copy;
}

test('bot pass: always exactly passCards cards, taken from its own hand', () => {
  const s = game('pass-pick');
  for (const seat of [0, 1, 2, 3] as Seat[]) {
    const picks = leekhaChoosePass(s, seat);
    assert.equal(picks.length, 3);
    for (const c of picks) {
      assert.ok(s.hands[seat].some((h) => h.suit === c.suit && h.rank === c.rank));
    }
  }
});

test('bot pass: dumps Q♠ and 10♦ first when it holds them', () => {
  const s = withHands(game('pass-danger', { passEnabled: true }), {
    1: ['s12', 'd10', 'h10', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'd2', 'd3', 'd4'],
  });
  const ids = leekhaChoosePass(s, 1).map((c) => `${c.suit}${c.rank}`);
  assert.ok(ids.includes('s12'), `Q♠ should be passed: ${ids}`);
  assert.ok(ids.includes('d10'), `10♦ should be passed: ${ids}`);
  assert.equal(ids.length, 3);
});

test('bot play: follows suit and never picks an illegal card', () => {
  const s = withHands(game('bot-legal', { passEnabled: false }), {
    0: ['h2', 'c2', 'c3'],
    1: ['h3', 'd2', 'd3'],
    2: ['h7', 'h8', 'h9'],
    3: ['h10', 'h11', 'h12'],
  });
  const legal = legalLeekhaPlays(s, 1).map((c) => `${c.suit}${c.rank}`);
  const card = leekhaChoosePlay(s, 1);
  assert.ok(legal.includes(`${card.suit}${card.rank}`));
  // lead: avoids hearts, picks the lowest quiet card
  assert.equal(`${card.suit}${card.rank}`, 'd2');
});

test('bot play: ducks with a losing card and avoids winning points when it can', () => {
  let s = withHands(game('bot-duck', { passEnabled: false }), {
    0: ['h2', 'h3', 'c2'],
    1: ['h4', 'c3', 'd2'],
    2: ['h5', 'c4', 'd3'],
    3: ['s12', 'c5', 'd4'],
  });
  // seat 1 leads h4; seat 2 plays h5; seat 3 is void in hearts and holds Q♠ → forced taleekh
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 'h4' }).state;
  assert.equal(`${leekhaChoosePlay(s, 2).suit}${leekhaChoosePlay(s, 2).rank}`, 'h5');
  s = applyLeekhaAction(s, { type: 'play', seat: 2, card: 'h5' }).state;
  const p3 = leekhaChoosePlay(s, 3);
  assert.equal(`${p3.suit}${p3.rank}`, 's12');
  s = applyLeekhaAction(s, { type: 'play', seat: 3, card: 's12' }).state;
  // seat 0 has hearts → must follow; its partner (seat 2) is winning the trick,
  // so better: keep hearts, but either way it must follow suit
  const p0 = leekhaChoosePlay(s, 0);
  assert.equal(p0.suit, 'h');
});

test('bot play: when the opponent is winning and it can duck, it dumps its most dangerous losing card', () => {
  let s = withHands(game('bot-dump', { passEnabled: false }), {
    0: ['h2', 'c2', 'd2'],
    1: ['s3', 'c3', 'd3'],
    2: ['d10', 'c4', 'c5'], // 10♦, void in spades
    3: ['s14', 's13', 's12'],
  });
  // seat 1 leads s3, seat 2 (void spades, holds 10♦) is forced to dump it, then seat 3 follows
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 's3' }).state;
  const p2 = leekhaChoosePlay(s, 2);
  assert.equal(`${p2.suit}${p2.rank}`, 'd10');
  s = applyLeekhaAction(s, { type: 'play', seat: 2, card: 'd10' }).state;
  // seat 3's partner is seat 1 (the current winner) → it dumps its most dangerous card on the partner
  const p3 = leekhaChoosePlay(s, 3);
  assert.equal(p3.suit, 's');
  assert.equal(`${p3.suit}${p3.rank}`, 's12');
});

test('bot action is legal at every step of whole bot games and they always end', () => {
  for (let i = 0; i < 10; i++) {
    let s = game(`sim-${i}`, { targetScore: 51 });
    let steps = 0;
    while (s.phase !== 'gameEnd' && steps < 20000) {
      const seat = s.turn;
      const action = leekhaBotAction(s, seat);
      assert.ok(action, `bot action missing in ${s.phase} for seat ${seat}`);
      if (action.type === 'pass') {
        assert.equal(action.cards.length, s.variant.passCards);
      }
      if (action.type === 'play') {
        const legal = legalLeekhaPlays(s, seat).map((c) => `${c.suit}${c.rank}`);
        assert.ok(legal.includes(action.card), `illegal bot play ${action.card}; legal: ${legal.join(',')}`);
      }
      const next = applyLeekhaAction(s, action);
      assert.equal(next.state.seq, s.seq + 1);
      s = next.state;
      steps += 1;
    }
    assert.equal(s.phase, 'gameEnd', `sim-${i} did not finish`);
    assert.ok(s.history.length >= 1);
    assert.ok(s.loserTeam === 0 || s.loserTeam === 1 || s.tie);
    // كل جولة فيها ٣٦ نقطة بالضبط
    for (const h of s.history) {
      assert.equal(h.trickPoints.reduce((a, b) => a + b, 0), 36);
    }
    assert.equal(s.seatScores.reduce((a, b) => a + b, 0), s.history.length * 36);
  }
});

test('playLeekhaOut finishes a 101 game with sensible winner/loser teams', () => {
  const s = playLeekhaOut(game('full-101'));
  assert.equal(s.phase, 'gameEnd');
  assert.ok(s.seatScores.some((v) => v >= 101));
  if (!s.tie) {
    assert.ok(s.loserTeam === 0 || s.loserTeam === 1);
    assert.equal(s.winnerTeam, 1 - s.loserTeam);
    if (s.winner !== null) assert.equal(leekhaTeamOf(s.winner), s.winnerTeam);
  }
});

test('bot action returns null for a seat that is not on turn or after game end', () => {
  const s = game('null-action');
  assert.equal(leekhaBotAction(s, 0), null); // seat 1 is on turn
  const ended = playLeekhaOut(game('null-ended', { targetScore: 5 }));
  assert.equal(leekhaBotAction(ended, ended.turn), null);
});
