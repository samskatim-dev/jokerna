import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLeekhaAction,
  createLeekhaGame,
  getLeekhaVariant,
  isLeekhaHonour,
  leekhaCardPoints,
  leekhaPartnerOf,
  leekhaTeamOf,
  leekhaTeamTotals,
  leekhaTotalDeals,
  leekhaTrickPoints,
  leekhaTrickWinner,
  legalLeekhaPlays,
  LEEKHA_CARD_POINTS,
  LEEKHA_VARIANTS,
  LeekhaError,
  makeDeck,
  parseCard,
  passRecipient,
  playLeekhaOut,
  type Card,
  type LeekhaState,
  type LeekhaVariant,
  type Seat,
} from '../src/index.ts';

function variant(overrides: Partial<LeekhaVariant> = {}): LeekhaVariant {
  return { ...getLeekhaVariant('target101'), ...overrides };
}

function game(seed = 'leekha-test', overrides: Partial<LeekhaVariant> = {}, dealer: Seat = 0): LeekhaState {
  return createLeekhaGame({ seed, variant: variant(overrides), dealer });
}

function expectError(fn: () => unknown, code: string): void {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof LeekhaError, `expected LeekhaError, got ${String(e)}`);
    assert.equal(e.code, code);
    return;
  }
  assert.fail(`expected LeekhaError ${code}`);
}

function withHands(state: LeekhaState, hands: Record<number, string[]>): LeekhaState {
  const copy: LeekhaState = structuredClone(state);
  for (const key of Object.keys(hands)) {
    const seat = Number(key) as Seat;
    copy.hands[seat] = hands[seat].map((id) => parseCard(id));
  }
  return copy;
}

/** تقسيم حتمي لكل الأوراق الـ٥٢ على ٤ مقاعد. */
function knownHands(): Record<number, string[]> {
  const deck = makeDeck();
  const out: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [] };
  deck.forEach((c, i) => out[i % 4].push(`${c.suit}${c.rank}`));
  return out;
}

function toPlaying(seed = 'play-test'): LeekhaState {
  // نمط بلا تمرير → اللعب يبدأ مباشرة
  return game(seed, { passEnabled: false });
}

test('create: 52 cards, 13 each, passing starts left of the dealer, direction alternates', () => {
  const s = game('abc');
  for (const h of s.hands) assert.equal(h.length, 13);
  const ids = new Set(s.hands.flat().map((c) => `${c.suit}${c.rank}`));
  assert.equal(ids.size, 52);
  assert.equal(s.phase, 'passing');
  assert.equal(s.turn, 1);
  assert.equal(s.dealer, 0);
  assert.equal(s.deal, 1);
  assert.equal(s.passDirection, 'right');
  assert.deepEqual(s.seatScores, [0, 0, 0, 0]);
  assert.deepEqual(leekhaTeamTotals(s), [0, 0]);
  assert.equal(leekhaPartnerOf(0), 2);
  assert.equal(leekhaTeamOf(3), 1);
  assert.equal(passRecipient(0, 'right'), 3);
  assert.equal(passRecipient(0, 'left'), 1);
  for (const v of Object.values(LEEKHA_VARIANTS)) {
    assert.ok(leekhaTotalDeals(createLeekhaGame({ seed: 'x', variant: v })) === v.rounds);
  }
  assert.throws(() => createLeekhaGame({ seed: '' }), LeekhaError);
});

test('no-pass variant starts straight into trick play with the leader left of the dealer', () => {
  const s = toPlaying();
  assert.equal(s.phase, 'playing');
  assert.equal(s.turn, 1);
  assert.equal(s.trickLeader, 1);
  assert.equal(s.passesApplied, true);
});

test('passing: exactly 3 cards from hand, in turn; errors are typed', () => {
  const s = game('pass-errors');
  expectError(() => applyLeekhaAction(s, { type: 'pass', seat: 0, cards: ['s2', 's3', 's4'] }), 'out_of_turn');
  expectError(() => applyLeekhaAction(s, { type: 'pass', seat: 1, cards: ['s2', 's3'] }), 'pass_count');
  expectError(() => applyLeekhaAction(s, { type: 'play', seat: 1, card: 's2' }), 'wrong_phase');
});

test('passing: a card not in hand or duplicated is rejected', () => {
  const s = game('pass-bad-card');
  const inHand = s.hands[1][0];
  const notMine = s.hands[0].find((c) => !s.hands[1].some((h) => h.suit === c.suit && h.rank === c.rank))!;
  expectError(
    () => applyLeekhaAction(s, { type: 'pass', seat: 1, cards: [`${notMine.suit}${notMine.rank}`, 's2', 's3'] }),
    'card_not_in_hand',
  );
  expectError(
    () =>
      applyLeekhaAction(s, {
        type: 'pass',
        seat: 1,
        cards: [`${inHand.suit}${inHand.rank}`, `${inHand.suit}${inHand.rank}`, 's2'],
      }),
    'duplicate_card',
  );
  expectError(() => applyLeekhaAction(s, { type: 'pass', seat: 1, cards: ['zz9', 's2', 's3'] }), 'bad_card');
});

test('passing: after all four pass, cards swap to the right and play begins with the leader', () => {
  let s = withHands(game('pass-swap'), knownHands());
  const before = structuredClone(s.hands);
  const picks: Record<number, string[]> = {
    0: ['s2', 's6', 's10'],
    1: ['s3', 's7', 's11'],
    2: ['s4', 's8', 's12'],
    3: ['s5', 's9', 's13'],
  };
  s = applyLeekhaAction(s, { type: 'pass', seat: 1, cards: picks[1] }).state;
  s = applyLeekhaAction(s, { type: 'pass', seat: 2, cards: picks[2] }).state;
  s = applyLeekhaAction(s, { type: 'pass', seat: 3, cards: picks[3] }).state;
  assert.equal(s.phase, 'passing');
  const done = applyLeekhaAction(s, { type: 'pass', seat: 0, cards: picks[0] });
  s = done.state;
  assert.equal(s.phase, 'playing');
  assert.equal(s.turn, 1);
  assert.equal(s.trickLeader, 1);
  assert.ok(done.events.some((e) => e.type === 'passesSwapped' && e.passDirection === 'right'));
  for (const seat of [0, 1, 2, 3] as Seat[]) {
    // بمقعد يمين: كل واحد بيستقبل من اللي على يساره (المقعد التالي بالدور).
    const received = picks[(seat + 1) % 4];
    assert.equal(s.hands[seat].length, 13);
    for (const id of received) {
      assert.ok(
        s.hands[seat].some((c) => `${c.suit}${c.rank}` === id),
        `seat ${seat} should receive ${id}`,
      );
      assert.ok(
        !before[seat].some((c) => `${c.suit}${c.rank}` === id),
        `seat ${seat} should not keep ${id}`,
      );
    }
  }
});

test('trick play: must follow the led suit when possible', () => {
  let s = withHands(toPlaying(), {
    0: ['h2', 'h3', 'h4'],
    1: ['s14', 's13', 's2'],
    2: ['h5', 'c2', 'c3'],
    3: ['h6', 'd2', 'd3'],
  });
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 's14' }).state;
  // seat 2 is void in spades → can play anything (no honours in hand)
  assert.equal(legalLeekhaPlays(s, 2).length, 3);
  expectError(() => applyLeekhaAction(s, { type: 'play', seat: 1, card: 's13' }), 'out_of_turn');
  s = applyLeekhaAction(s, { type: 'play', seat: 2, card: 'c2' }).state;
  s = applyLeekhaAction(s, { type: 'play', seat: 3, card: 'd2' }).state;
  s = applyLeekhaAction(s, { type: 'play', seat: 0, card: 'h2' }).state;
  assert.equal(s.trick.length, 0);
  assert.equal(s.lastTrick?.winner, 1); // ace of spades led and nobody followed
  assert.equal(s.turn, 1);
});

test('trick play: following suit is enforced when the player holds the led suit', () => {
  let s = withHands(toPlaying(), {
    0: ['h2', 'c2', 'c3'],
    1: ['h3', 'd2', 'd3'],
    2: ['h7', 'h8', 'h9'],
    3: ['h10', 'h11', 'h12'],
  });
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 'h3' }).state;
  assert.deepEqual(legalLeekhaPlays(s, 2).length, 3);
  expectError(() => applyLeekhaAction(s, { type: 'play', seat: 2, card: 'c2' }), 'illegal_play');
  s = applyLeekhaAction(s, { type: 'play', seat: 2, card: 'h7' }).state;
  s = applyLeekhaAction(s, { type: 'play', seat: 3, card: 'h10' }).state;
  assert.equal(s.trick.length, 3);
  const legal0 = legalLeekhaPlays(s, 0).map((c) => `${c.suit}${c.rank}`);
  assert.deepEqual(legal0, ['h2']);
  expectError(() => applyLeekhaAction(s, { type: 'play', seat: 0, card: 'c2' }), 'illegal_play');
  const done = applyLeekhaAction(s, { type: 'play', seat: 0, card: 'h2' }).state;
  assert.equal(done.lastTrick?.winner, 3);
});

test('forced taleekh: void in the led suit with Q♠ must play Q♠', () => {
  let s = withHands(toPlaying(), {
    0: ['h2', 'c2', 's2'],
    1: ['c4', 'd2', 'd3'], // clubs led
    2: ['s12', 'h4', 'h5'], // Q♠, void in clubs
    3: ['h6', 'h7', 'h8'],
  });
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 'c4' }).state;
  const legal = legalLeekhaPlays(s, 2).map((c) => `${c.suit}${c.rank}`);
  assert.deepEqual(legal, ['s12']);
  expectError(() => applyLeekhaAction(s, { type: 'play', seat: 2, card: 'h4' }), 'illegal_play');
  const ok = applyLeekhaAction(s, { type: 'play', seat: 2, card: 's12' }).state;
  assert.equal(ok.trick.length, 2);
});

test('forced taleekh: void with both Q♠ and 10♦ — either one, nothing else', () => {
  let s = withHands(toPlaying(), {
    0: ['h2', 'c2', 's2'],
    1: ['c4', 'd2', 'd3'],
    2: ['s12', 'd10', 'h4'],
    3: ['h6', 'h7', 'h8'],
  });
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 'c4' }).state;
  const legal = legalLeekhaPlays(s, 2)
    .map((c) => `${c.suit}${c.rank}`)
    .sort();
  assert.deepEqual(legal, ['d10', 's12']);
  expectError(() => applyLeekhaAction(s, { type: 'play', seat: 2, card: 'h4' }), 'illegal_play');
  const ok = applyLeekhaAction(s, { type: 'play', seat: 2, card: 'd10' }).state;
  assert.equal(ok.trick.length, 2);
});

test('forced taleekh: off by default when forcedTaleekh is false', () => {
  let s = withHands(game('no-taleekh', { passEnabled: false, forcedTaleekh: false }), {
    0: ['h2', 'c2', 's2'],
    1: ['c4', 'd2', 'd3'],
    2: ['s12', 'h4', 'h5'],
    3: ['h6', 'h7', 'h8'],
  });
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 'c4' }).state;
  assert.equal(legalLeekhaPlays(s, 2).length, 3);
  const ok = applyLeekhaAction(s, { type: 'play', seat: 2, card: 'h4' }).state;
  assert.equal(ok.trick.length, 2);
});

test('trick winner: highest card of the led suit, not the highest off-suit card', () => {
  const trick = [
    { seat: 1 as Seat, card: parseCard('h5') },
    { seat: 2 as Seat, card: parseCard('s14') },
    { seat: 3 as Seat, card: parseCard('h11') },
    { seat: 0 as Seat, card: parseCard('h9') },
  ];
  assert.equal(leekhaTrickWinner(trick), 3);
});

test('card points: Q♠ = 13, 10♦ = 10, every heart = 1, whole deck = 36', () => {
  assert.equal(leekhaCardPoints(parseCard('s12')), 13);
  assert.equal(leekhaCardPoints(parseCard('d10')), 10);
  assert.equal(leekhaCardPoints(parseCard('h2')), 1);
  assert.equal(leekhaCardPoints(parseCard('s14')), 0);
  assert.equal(leekhaCardPoints(parseCard('c10')), 0);
  assert.ok(isLeekhaHonour(parseCard('s12')));
  assert.ok(isLeekhaHonour(parseCard('d10')));
  assert.ok(!isLeekhaHonour(parseCard('h12')));
  const total = makeDeck().reduce((sum, c) => sum + leekhaCardPoints(c), 0);
  assert.equal(total, LEEKHA_CARD_POINTS.queenSpades + LEEKHA_CARD_POINTS.tenDiamonds + 13);
  assert.equal(total, 36);
});

test('a full deal distributes exactly 36 points and keeps team totals = partners summed', () => {
  const s = playLeekhaOut(game('score-check', { targetScore: 1000, rounds: 1 }));
  assert.equal(s.phase, 'gameEnd');
  assert.equal(s.history.length, 1);
  const sum = s.history[0].trickPoints.reduce((a, b) => a + b, 0);
  assert.equal(sum, 36);
  assert.equal(s.history[0].teamDealPoints[0], s.history[0].trickPoints[0] + s.history[0].trickPoints[2]);
  assert.equal(s.history[0].teamDealPoints[1], s.history[0].trickPoints[1] + s.history[0].trickPoints[3]);
  assert.equal(s.seatScores.reduce((a, b) => a + b, 0), 36);
});

test('points flow: winner of a trick collects its card points', () => {
  let s = withHands(toPlaying(), {
    0: ['s12', 'c2', 'c3'],
    1: ['h3', 'd2', 'd3'],
    2: ['h4', 'h5', 'h6'],
    3: ['h7', 'h8', 'h9'],
  });
  // seat 1 leads a heart, seat 2/3/0 follow — wait seat 0 has no heart so can dump Q♠ legally? no: forced taleekh
  s = applyLeekhaAction(s, { type: 'play', seat: 1, card: 'h3' }).state;
  s = applyLeekhaAction(s, { type: 'play', seat: 2, card: 'h4' }).state;
  s = applyLeekhaAction(s, { type: 'play', seat: 3, card: 'h7' }).state;
  // seat 0 is void in hearts and holds Q♠ → forced to play it
  s = applyLeekhaAction(s, { type: 'play', seat: 0, card: 's12' }).state;
  assert.equal(s.lastTrick?.winner, 3); // 7♥ highest heart
  assert.equal(s.lastTrick?.points, 3 + 13, `points ${s.lastTrick?.points}`);
  assert.equal(s.trickPoints[3], 16);
  assert.equal(leekhaTrickPoints(s.lastTrick!.cards), 16);
});

test('reaching the target ends the game: that seat\'s team loses, the other team wins', () => {
  // هدف صغير ٥: أول لاعب يوصل ٥ فريقه بيخسر — البوتات رح تخلّص بسرعة
  const s = playLeekhaOut(game('small-target', { targetScore: 5 }));
  assert.equal(s.phase, 'gameEnd');
  assert.ok(s.loserTeam === 0 || s.loserTeam === 1);
  assert.equal(s.winnerTeam, 1 - (s.loserTeam as number));
  assert.equal(s.tie, false);
  assert.ok(Math.max(...s.seatScores) >= 5);
  // الفريق الخاسر هو صاحب أعلى لاعب
  const hotMax = Math.max(...s.seatScores);
  const hotSeat = s.seatScores.findIndex((v) => v === hotMax) as Seat;
  assert.equal(leekhaTeamOf(hotSeat), s.loserTeam);
  assert.equal(s.winner! % 2, s.winnerTeam);
  assert.ok(s.dealSummary?.ended);
});

test('next deal: dealer moves, deal number rises, trick points reset, direction flips', () => {
  // جولة واحدة: البوتات بتلعب للـdealEnd
  let s = game('next-deal', { passEnabled: true, targetScore: 1000, rounds: 3 });
  let guard = 0;
  while (s.phase !== 'dealEnd' && guard++ < 5000) {
    const seat = s.turn;
    const act =
      s.phase === 'passing'
        ? { type: 'pass' as const, seat, cards: s.hands[seat].slice(0, 3).map((c) => `${c.suit}${c.rank}`) }
        : { type: 'play' as const, seat, card: (() => {
            const legal = legalLeekhaPlays(s, seat);
            const c = legal[0];
            return `${c.suit}${c.rank}`;
          })() };
    s = applyLeekhaAction(s, act).state;
  }
  assert.equal(s.phase, 'dealEnd');
  assert.equal(s.deal, 1);
  assert.equal(s.passDirection, 'right');
  const before = structuredClone(s.seatScores);
  const res = applyLeekhaAction(s, { type: 'nextDeal' });
  s = res.state;
  assert.equal(s.deal, 2);
  assert.equal(s.dealer, 1);
  assert.equal(s.phase, 'passing');
  assert.equal(s.passDirection, 'left');
  assert.deepEqual(s.trickPoints, [0, 0, 0, 0]);
  assert.deepEqual(s.seatScores, before);
  assert.ok(res.events.some((e) => e.type === 'dealStarted' && e.deal === 2 && e.passDirection === 'left'));
});

test('wrong phase actions are rejected and nothing changes after game end', () => {
  const playing = toPlaying();
  expectError(() => applyLeekhaAction(playing, { type: 'nextDeal' }), 'wrong_phase');
  const passing = game('phase');
  expectError(() => applyLeekhaAction(passing, { type: 'play', seat: 1, card: 's2' }), 'wrong_phase');
  const ended = playLeekhaOut(game('ended', { targetScore: 5 }));
  assert.equal(ended.phase, 'gameEnd');
  expectError(() => applyLeekhaAction(ended, { type: 'nextDeal' }), 'game_over');
  expectError(() => applyLeekhaAction(ended, { type: 'play', seat: 0, card: 's2' }), 'game_over');
});

test('determinism and JSON serialisation', () => {
  const a = game('same');
  const b = game('same');
  const c = game('other');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.hands, c.hands);
  const round = JSON.parse(JSON.stringify(a)) as LeekhaState;
  assert.deepEqual(round, a);
  const ended = playLeekhaOut(game('json', { targetScore: 5 }));
  assert.deepEqual(JSON.parse(JSON.stringify(ended)), ended);
});

test('all three catalogue targets exist with valid sizes', () => {
  assert.equal(getLeekhaVariant('target101').targetScore, 101);
  assert.equal(getLeekhaVariant('target51').targetScore, 51);
  assert.equal(getLeekhaVariant('target151').targetScore, 151);
  assert.throws(() => getLeekhaVariant('nope'));
});
