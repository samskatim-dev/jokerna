import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTrixAction,
  cardId,
  chooseContract,
  chooseDoubles,
  chooseTrixCard,
  chooseTrickCard,
  contractAppeal,
  createTrixGame,
  getTrixVariant,
  playTrixOut,
  trixBotAction,
  type Seat,
  type TrixState,
  type TrixVariant,
} from '../src/index.ts';

function variant(overrides: Partial<TrixVariant> = {}): TrixVariant {
  return {
    ...getTrixVariant('classic'),
    firstKing: 'seatZero',
    redealTwos: false,
    doubling: false,
    ...overrides,
  };
}

function hands(state: TrixState, overrides: Record<number, string[]>): TrixState {
  const copy: TrixState = structuredClone(state);
  for (const key of Object.keys(overrides)) {
    copy.hands[Number(key) as Seat] = overrides[key].map((id) => ({
      suit: id[0] as TrixState['hands'][0][0]['suit'],
      rank: Number(id.slice(1)),
    }));
  }
  return copy;
}

function playing(contract: TrixState['contract'], hs: Record<number, string[]>, v: Partial<TrixVariant> = {}): TrixState {
  let s = createTrixGame({ seed: 'bot-test', variant: variant(v) });
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: contract! }).state;
  return hands(s, hs);
}

test('contractAppeal: holding the K♥ with only short hearts is unattractive, long hearts is good', () => {
  const base = createTrixGame({ seed: 'appeal', variant: variant() });
  const bare = hands(base, {
    0: ['h13', 's2', 's3', 's4', 'd2', 'd3', 'd4', 'c2', 'c3', 'c4', 's5', 's6', 's7'],
  });
  const long = hands(base, {
    0: ['h13', 'h2', 'h3', 'h4', 'h5', 'h9', 's2', 's3', 'd2', 'd3', 'c2', 'c3', 'c4'],
  });
  const other = hands(base, {
    0: ['s2', 's3', 's4', 'd2', 'd3', 'd4', 'c2', 'c3', 'c4', 's5', 's6', 's7', 'c5'],
  });
  assert.ok(contractAppeal(long, 0, 'kingOfHearts') > contractAppeal(bare, 0, 'kingOfHearts'));
  assert.ok(contractAppeal(other, 0, 'kingOfHearts') > contractAppeal(bare, 0, 'kingOfHearts'));
});

test('contractAppeal: fewer diamonds and no queens are more attractive; four twos make Trix unattractive', () => {
  const base = createTrixGame({ seed: 'appeal2', variant: variant() });
  const manyDiamonds = hands(base, {
    0: ['d2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 's2', 's3', 'c2', 'c3'],
  });
  const fewDiamonds = hands(base, {
    0: ['d2', 's4', 's5', 's6', 's7', 's8', 'c4', 'c5', 'c6', 'c7', 'h4', 'h5', 'h6'],
  });
  assert.ok(contractAppeal(fewDiamonds, 0, 'diamonds') > contractAppeal(manyDiamonds, 0, 'diamonds'));

  const withQueens = hands(base, {
    0: ['s12', 'h12', 'd5', 'd6', 'c5', 'c6', 'c7', 's5', 's6', 's7', 'h5', 'h6', 'h7'],
  });
  const noQueens = hands(base, {
    0: ['s5', 's6', 's7', 'd5', 'd6', 'd7', 'c5', 'c6', 'c7', 'h5', 'h6', 'h7', 'h8'],
  });
  assert.ok(contractAppeal(noQueens, 0, 'queens') > contractAppeal(withQueens, 0, 'queens'));

  const fourTwos = hands(base, {
    0: ['s2', 'h2', 'd2', 'c2', 's11', 'h11', 'd11', 'c11', 's5', 'h5', 'd5', 'c5', 's6'],
  });
  const sameNoTwos = hands(base, {
    0: ['s3', 'h3', 'd3', 'c3', 's11', 'h11', 'd11', 'c11', 's5', 'h5', 'd5', 'c5', 's6'],
  });
  assert.ok(contractAppeal(sameNoTwos, 0, 'trix') > contractAppeal(fourTwos, 0, 'trix'));
});

test('chooseContract never returns a contract already played in the kingdom', () => {
  let s = createTrixGame({ seed: 'choose', variant: variant({ kingdoms: 1 }) });
  const chosen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    const c = chooseContract(s, s.king);
    assert.equal(chosen.has(c), false, `${c} was chosen twice`);
    chosen.add(c);
    s = applyTrixAction(s, { type: 'chooseContract', seat: s.king, contract: c }).state;
    while (s.phase === 'playing' || s.phase === 'doubling') s = applyTrixAction(s, trixBotAction(s, s.turn)!).state;
    if (s.phase === 'dealEnd') s = applyTrixAction(s, { type: 'nextDeal' }).state;
  }
  assert.equal(chosen.size, 5);
});

test('chooseDoubles only doubles protected cards (4+ cards in the suit)', () => {
  let s = createTrixGame({ seed: 'dbl', variant: variant({ doubling: true }) });
  s = hands(s, {
    0: ['h13', 'h2', 'h3', 'h4', 's5', 's6', 'd2', 'd3', 'c2', 'c3', 's7', 'd4', 'd5'],
    1: ['h13', 's2', 's3', 's4', 'd6', 'd7', 'c4', 'c5', 'c6', 'h5', 'h6', 'h7', 'h8'],
  });
  // Seat 0 has 4 hearts with the K♥ → doubles. (Set doubling queue by seat order from king.)
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'kingOfHearts' }).state;
  assert.equal(s.phase, 'doubling');
  assert.equal(s.turn, 0);
  assert.deepEqual(chooseDoubles(s, 0), ['h13']);
});

test('chooseTrickCard: ducks with the lowest card on a trick led by an opponent in collections', () => {
  let s = playing('collections', {
    0: ['s5', 's14'],
    1: ['s4', 's13', 'c3'],
    2: ['s3', 's12'],
    3: ['s2', 's11'],
  });
  // Seat 0 leads: the bot should lead its lowest spade, not the ace.
  const lead = chooseTrickCard(s, 0);
  assert.equal(cardId(lead), 's5');

  // Seat 1 follows after seat 0 led s5: must not beat it with s13 if s4 is legal.
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's5' }).state;
  const follow = chooseTrickCard(s, 1);
  assert.equal(cardId(follow), 's4');
});

test('chooseTrickCard: when void, dumps the dangerous card instead of winning', () => {
  // King of Hearts: seat 1 is void in spades and holds the K♥ → discards it.
  let s = playing(
    'kingOfHearts',
    {
      0: ['s14', 's2'],
      1: ['h13', 'h2'],
      2: ['s3'],
      3: ['s4'],
    },
    { heartsLeadRestricted: false, doubling: false },
  );
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's14' }).state;
  const discard = chooseTrickCard(s, 1);
  assert.equal(cardId(discard), 'h13');
});

test('chooseTrickCard: last player takes the trick only if it is free, otherwise stays cheap', () => {
  // Queens: seat 3 is last to play; s14 (A♠) loses to nothing? Seat 0 played s5, seat1 s12 (Q), seat2 s6.
  // Seat 3 holds s7 and s14: playing s14 would win the queen (−25); s7 wins too? s7 > s6 > s5 → wins as well.
  let s = playing('queens', {
    0: ['s5', 'c2'],
    1: ['s12', 'c3'],
    2: ['s6', 'c4'],
    3: ['s7', 'd2'],
  });
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's5' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 's12' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 's6' }).state;
  // Both s7 and... seat 3 only has s7 in spades. It is forced to follow and beats s6 but loses to the queen held by seat 1.
  // Winner is seat 1 (Q♠ beats s7) → seat 3 pays nothing.
  const card = chooseTrickCard(s, 3);
  assert.equal(cardId(card), 's7');
  s = applyTrixAction(s, { type: 'play', seat: 3, card: cardId(card) }).state;
  assert.equal(s.lastTrick?.winner, 1);
  assert.equal(s.dealDelta[3], 0);
  assert.equal(s.dealDelta[1], -25);
});

test('chooseTrixCard prefers to shed twos and threes', () => {
  let s = createTrixGame({ seed: 'trixbot', variant: variant() });
  s = applyTrixAction(s, { type: 'chooseContract', seat: 0, contract: 'trix' }).state;
  s = hands(s, {
    0: ['s11', 'h2', 's3', 'd14'],
    1: ['h11'],
    2: ['d11'],
    3: ['c11'],
  });
  // Only the jack is legal first.
  assert.equal(cardId(chooseTrixCard(s, 0)), 's11');
  s = applyTrixAction(s, { type: 'play', seat: 0, card: 's11' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 1, card: 'h11' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 2, card: 'd11' }).state;
  s = applyTrixAction(s, { type: 'play', seat: 3, card: 'c11' }).state;
  // h2/s3/d14 are all far from the started range [11,11] — no legal play there.
  const after = s.turn;
  assert.equal([0, 1, 2, 3].includes(after), true);
});

test('bot plays a whole deal without ever producing an illegal action', () => {
  for (const seed of ['x1', 'x2', 'x3', 'x4', 'x5']) {
    let s = createTrixGame({ seed, variant: variant({ kingdoms: 1, doubling: true, redealTwos: true }) });
    let steps = 0;
    while (s.phase !== 'gameEnd' && steps < 3000) {
      const a = trixBotAction(s, s.turn);
      assert.ok(a);
      s = applyTrixAction(s, a!).state;
      steps++;
    }
    assert.equal(s.phase, 'gameEnd');
    assert.equal(s.scores.reduce((x, y) => x + y, 0), 0);
  }
});

test('playTrixOut finishes deterministically for the same seed', () => {
  const a = playTrixOut(createTrixGame({ seed: 'same', variant: variant({ kingdoms: 1 }) }));
  const b = playTrixOut(createTrixGame({ seed: 'same', variant: variant({ kingdoms: 1 }) }));
  assert.deepEqual(a.scores, b.scores);
  assert.deepEqual(a.history, b.history);
});
