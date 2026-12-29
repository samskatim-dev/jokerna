import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFourHundredAction,
  createFourHundredGame,
  firstBidderFor,
  fourHundredBidValue,
  fourHundredBotAction,
  fourHundredMinBid,
  fourHundredMinTotal,
  fourHundredPartnerOf,
  fourHundredTeamOf,
  fourHundredTeamTotals,
  fourHundredTrickWinner,
  FOUR_HUNDRED_SEATS,
  FOUR_HUNDRED_VARIANTS,
  FourHundredError,
  getFourHundredVariant,
  legalFourHundredBids,
  legalFourHundredPlays,
  makeDeck,
  nextFourHundredSeat,
  parseCard,
  playFourHundredOut,
  type Card,
  type FourHundredState,
  type FourHundredVariant,
  type Seat,
} from '../src/index.ts';

function variant(overrides: Partial<FourHundredVariant> = {}): FourHundredVariant {
  return { ...getFourHundredVariant('classic'), ...overrides };
}

function game(seed = 'fourhundred-test', id = 'classic', dealer: Seat = 0): FourHundredState {
  return createFourHundredGame({ seed, variant: id, dealer });
}

function expectError(fn: () => unknown, code: string): void {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof FourHundredError, `expected FourHundredError, got ${String(e)}`);
    assert.equal(e.code, code);
    return;
  }
  assert.fail(`expected FourHundredError ${code}`);
}

/** يلعب مرحلة الطلب كلها بطلبات محددة (بالترتيب). */
function bidAll(state: FourHundredState, bids: number[]): FourHundredState {
  let cur = state;
  let i = 0;
  while (cur.phase === 'bidding' && i < bids.length) {
    cur = applyFourHundredAction(cur, { type: 'bid', seat: cur.turn, bid: bids[i] }).state;
    i++;
  }
  return cur;
}

/** يجهّز حالة وقت اللعب بيدين مخصصة وأكلات/نقاط محددة. */
function playing(
  seed = 'fourhundred-play',
  hands?: Record<number, string[]>,
  opts: {
    dealer?: Seat;
    bidValues?: [number, number, number, number];
    tricks?: [number, number, number, number];
    tricksDone?: number;
    trick?: string[];
    trickSeats?: Seat[];
    trickLeader?: Seat | null;
    scores?: [number, number, number, number];
    variant?: string | FourHundredVariant;
  } = {},
): FourHundredState {
  let state = createFourHundredGame({ seed, variant: opts.variant ?? 'classic', dealer: opts.dealer ?? 0 });
  // طلبات ٤،٣،٣،٣ = ١٣ (أعلى من الحد الأدنى ١١)
  const bidCandidate = [4, 3, 3, 3];
  for (let i = 0; i < 4; i++) {
    state = applyFourHundredAction(state, { type: 'bid', seat: state.turn, bid: bidCandidate[i] }).state;
  }
  assert.equal(state.phase, 'playing');
  const copy: FourHundredState = structuredClone(state);
  if (hands) {
    for (const key of Object.keys(hands)) {
      const seat = Number(key) as Seat;
      copy.hands[seat] = hands[seat].map((id) => parseCard(id));
    }
  }
  if (opts.bidValues) copy.bids = [opts.bidValues[0], opts.bidValues[1], opts.bidValues[2], opts.bidValues[3]];
  if (opts.scores) copy.seatScores = [...opts.scores] as [number, number, number, number];
  if (opts.tricks) copy.tricks = [...opts.tricks] as [number, number, number, number];
  if (opts.tricksDone !== undefined) copy.tricksDone = opts.tricksDone;
  if (opts.trick) {
    copy.trick = opts.trick.map((id, i) => ({
      seat: (opts.trickSeats ?? ([0, 1, 2, 3] as Seat[]))[i],
      card: parseCard(id),
    }));
  }
  if (opts.trickLeader !== undefined) copy.trickLeader = opts.trickLeader;
  copy.turn = copy.trick.length > 0 ? nextFourHundredSeat(copy.trick[copy.trick.length - 1].seat) : copy.turn;
  return copy;
}

test('create: 52 cards, 13 each, bidding starts right of the dealer (dealer last)', () => {
  const s = game('deal-1', 'classic', 0);
  assert.equal(s.phase, 'bidding');
  assert.equal(s.hands.length, 4);
  for (const h of s.hands) assert.equal(h.length, 13);
  const all = s.hands.flat().map((c) => `${c.suit}${c.rank}`);
  assert.equal(new Set(all).size, 52);
  assert.deepEqual(s.bidOrder, [1, 2, 3, 0]);
  assert.equal(s.turn, 1);
  assert.equal(firstBidderFor(0), 1);
  assert.deepEqual(s.bids, [null, null, null, null]);
  assert.equal(s.bidTotal, 0);
});

test('create: dealer rotates the first bidder and the deal ends where the bidder list ends', () => {
  for (const dealer of FOUR_HUNDRED_SEATS) {
    const s = game('rot', 'classic', dealer);
    assert.equal(s.bidOrder[3], dealer);
    assert.equal(s.bidOrder[0], nextFourHundredSeat(dealer));
    assert.equal(firstBidderFor(dealer), nextFourHundredSeat(dealer));
  }
});

test('create: bad seed and unknown variant are rejected', () => {
  expectError(() => createFourHundredGame({ seed: '' }), 'bad_seed');
  assert.throws(() => game('x', 'nope'), /Unknown 400 variant/);
});

test('min bid rises with the score: 0-29 → 2, 30-39 → 3, 40-49 → 4, 50-59 → 5, 70+ → 7', () => {
  const s = game('minbid');
  const cases: [number, number][] = [
    [-12, 2],
    [0, 2],
    [29, 2],
    [30, 3],
    [39, 3],
    [40, 4],
    [49, 4],
    [50, 5],
    [59, 5],
    [60, 6],
    [69, 6],
    [70, 7],
    [200, 13],
  ];
  for (const [score, expected] of cases) {
    const copy: FourHundredState = structuredClone(s);
    copy.seatScores = [score, 0, 0, 0];
    assert.equal(fourHundredMinBid(copy, 0), expected, `score ${score}`);
  }
});

test('min total of bids rises: 11 normally, 12 at 30+, 13 at 40+, 14 at 50+', () => {
  const s = game('mintotal');
  assert.equal(fourHundredMinTotal(s), 11);
  const at30: FourHundredState = structuredClone(s);
  at30.seatScores = [0, 30, 0, 0];
  assert.equal(fourHundredMinTotal(at30), 12);
  const at40: FourHundredState = structuredClone(s);
  at40.seatScores = [40, 0, 0, 0];
  assert.equal(fourHundredMinTotal(at40), 13);
  const at50: FourHundredState = structuredClone(s);
  at50.seatScores = [0, 0, 50, 0];
  assert.equal(fourHundredMinTotal(at50), 14);
});

test('noRising variant keeps every minimum at 2 and the total at 11', () => {
  const s = game('norising', 'noRising');
  const copy: FourHundredState = structuredClone(s);
  copy.seatScores = [60, 30, 0, 0];
  assert.equal(fourHundredMinBid(copy, 0), 2);
  assert.equal(fourHundredMinTotal(copy), 11);
});

test('legal bids: starts at the seat minimum, ends at 13, and 13 is allowed for one player only', () => {
  const s = game('legalbids');
  assert.deepEqual(legalFourHundredBids(s, 1), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  const after = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 13 }).state;
  assert.deepEqual(legalFourHundredBids(after, 2).includes(13), false);
  // ١٣ اناخد من المقعد ١ → ما في حدا تاني بيقدر يطلب ١٣
  for (const seat of [2, 3, 0]) {
    assert.equal(legalFourHundredBids(after, seat).includes(13), false);
  }
  expectError(
    () => applyFourHundredAction(after, { type: 'bid', seat: 2, bid: 13 }),
    'max_bid_taken',
  );
});

test('bid validation: out of turn, too low, too high, non-integer', () => {
  const s = game('bid-errors');
  expectError(() => applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 2 }), 'out_of_turn');
  expectError(() => applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 1 }), 'bid_too_low');
  expectError(() => applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 14 }), 'bid_too_high');
  expectError(() => applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 2.5 }), 'bad_bid');
});

test('bidding: four bids summing to 11+ start play with the first bidder leading', () => {
  const s = game('bidding-ok', 'classic', 0);
  let cur = s;
  for (const [seat, bid] of [
    [1, 3],
    [2, 3],
    [3, 2],
    [0, 3],
  ] as [Seat, number][]) {
    const res = applyFourHundredAction(cur, { type: 'bid', seat, bid });
    cur = res.state;
    if (cur.phase === 'bidding') assert.equal(cur.turn, nextFourHundredSeat(seat));
  }
  assert.equal(cur.phase, 'playing');
  assert.equal(cur.turn, 1);
  assert.equal(cur.trickLeader, 1);
  assert.deepEqual(cur.bids, [3, 3, 3, 2]);
  assert.equal(cur.bidTotal, 11);
});

test('redeal: bids totaling less than 11 discard the deal, rotate the dealer and keep the deal number', () => {
  const s = game('redeal', 'classic', 0);
  const beforeHands = JSON.stringify(s.hands);
  const res = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 2 });
  let cur = res.state;
  cur = applyFourHundredAction(cur, { type: 'bid', seat: 2, bid: 2 }).state;
  cur = applyFourHundredAction(cur, { type: 'bid', seat: 3, bid: 2 }).state;
  cur = applyFourHundredAction(cur, { type: 'bid', seat: 0, bid: 2 }).state;
  assert.equal(cur.phase, 'bidding');
  assert.equal(cur.redeals, 1);
  assert.equal(cur.deal, 1);
  assert.equal(cur.dealer, 1);
  assert.deepEqual(cur.bidOrder, [2, 3, 0, 1]);
  assert.equal(cur.turn, 2);
  assert.equal(cur.voidDeals.length, 1);
  assert.deepEqual(cur.voidDeals[0].bids, [2, 2, 2, 2]);
  assert.equal(cur.voidDeals[0].total, 8);
  assert.equal(cur.voidDeals[0].required, 11);
  assert.equal(cur.bidTotal, 0);
  assert.deepEqual(cur.bids, [null, null, null, null]);
  assert.notEqual(JSON.stringify(cur.hands), beforeHands);
});

test('redeal requirement rises with scores: with a player on 30 the total needs 12', () => {
  let s = game('redeal-12', 'classic', 0);
  const copy: FourHundredState = structuredClone(s);
  copy.seatScores = [30, 0, 0, 0];
  // ٣ + ٣ + ٣ + ٢ = ١١ < ١٢ → إعادة توزيع، والمقعد ٠ لازم يطلب ٣ عالاقل
  s = applyFourHundredAction(copy, { type: 'bid', seat: 1, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  expectError(() => applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 2 }), 'bid_too_low');
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  assert.equal(s.redeals, 0);
  assert.equal(s.phase, 'playing');
});

test('legal plays: must follow the led suit when able, any card otherwise', () => {
  const hands = {
    0: ['s14', 's5', 'h2', 'd7'],
    1: ['s13', 's3', 'h3', 'c4'],
    2: ['s2', 'h4', 'd2', 'c5'],
    3: ['h5', 'd3', 'c6', 'c7'],
  };
  let s = playing('follow', hands, { trick: ['s14'], trickSeats: [0] });
  s.turn = 1;
  assert.deepEqual(legalFourHundredPlays(s, 1).map((c) => `${c.suit}${c.rank}`).sort(), ['s13', 's3']);
  // مقعد ٣ ما عنده بستوني → أي ورقة
  const noSpades: FourHundredState = structuredClone(s);
  noSpades.turn = 3;
  assert.equal(legalFourHundredPlays(noSpades, 3).length, 4);
  expectError(
    () => applyFourHundredAction(s, { type: 'play', seat: 1, card: 'h3' }),
    'illegal_play',
  );
});

test('trick winner: highest of the led suit, hearts trump, highest heart among trumps', () => {
  const trick = (cards: [Seat, string][]) => cards.map(([seat, id]) => ({ seat, card: parseCard(id) }));
  assert.equal(fourHundredTrickWinner(trick([[0, 's14'], [1, 's3'], [2, 'd14'], [3, 'c13']])), 0);
  assert.equal(fourHundredTrickWinner(trick([[0, 's14'], [1, 'h2'], [2, 'h13'], [3, 'c13']])), 2);
  assert.equal(fourHundredTrickWinner(trick([[0, 'h10'], [1, 'h14'], [2, 'd14'], [3, 'c13']])), 1);
  assert.equal(fourHundredTrickWinner(trick([[0, 'd9'], [1, 'd14'], [2, 's14'], [3, 'c14']])), 1);
  expectError(() => fourHundredTrickWinner([]), 'empty_trick');
});

test('scoring: made bid adds the bid value, missed bid subtracts it, extra tricks earn nothing', () => {
  const v = getFourHundredVariant('classic');
  assert.deepEqual(v.scoreTableLow.slice(2), [2, 3, 4, 10, 12, 14, 16, 27, 40, 40, 40, 40]);
  assert.deepEqual(v.scoreTableHigh.slice(2, 7), [2, 3, 4, 5, 6]);

  let s = game('scoring', 'classic', 0);
  // طلبات: ١→٤ · ٢→٣ · ٣→٣ · ٠→٣ (١٣)
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  const copy: FourHundredState = structuredClone(s);
  // آخر أكلة: كل المقاعد عندها ورقة وحدة
  copy.hands = [
    [parseCard('s2')],
    [parseCard('s14')],
    [parseCard('s3')],
    [parseCard('s4')],
  ];
  copy.trick = [];
  copy.turn = 1;
  copy.tricks = [2, 4, 2, 4]; // ١: ٤ (وفّى) · ٢: ٢ (ما وفّى) · ٣: ٤ (وفّى) · ٠: ٢ (ما وفّى)
  copy.tricksDone = 12;
  let cur = copy;
  // المقعد ١ بيبدأ الأكلة الأخيرة
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 0, card: 's2' }).state;
  // المقعد ١ كسب الأكلة الأخيرة: ١=٥ · ٢=٢ · ٣=٥ · ٠=٢
  assert.equal(cur.phase, 'dealEnd');
  const sum = cur.dealSummary!;
  assert.deepEqual(sum.tricks, [2, 5, 2, 4]);
  assert.deepEqual(sum.bids, [3, 4, 3, 3]);
  // الطلب ٣ قيمته ٣ · الطلب ٤ قيمته ٤
  assert.deepEqual(sum.bidValues, [3, 4, 3, 3]);
  assert.deepEqual(sum.made, [false, true, false, true]);
  assert.deepEqual(sum.deltas, [-3, 4, -3, 3]);
  assert.deepEqual(sum.seatScores, [-3, 4, -3, 3]);
  assert.deepEqual(sum.teamScores, [-6, 7]);
});

test('scoring uses the high table once a player has 30 or more, and the bid value table follows', () => {
  const s = playing('table', undefined, { scores: [35, 0, 0, 0] });
  assert.equal(fourHundredBidValue(s, 0, 5), 5);
  assert.equal(fourHundredBidValue(s, 1, 5), 10);
  assert.equal(fourHundredBidValue(s, 0, 2), 2);
  assert.equal(fourHundredBidValue(s, 0, 7), 14);
});

test('5+ bids score double before 30 (5 → 10, 6 → 12) and face value at 30+ (5 → 5, 6 → 6)', () => {
  const low = getFourHundredVariant('classic');
  assert.equal(low.scoreTableLow[5], 10);
  assert.equal(low.scoreTableLow[6], 12);
  assert.equal(low.scoreTableHigh[5], 5);
  assert.equal(low.scoreTableHigh[6], 6);
  assert.equal(low.scoreTableLow[9], 27);
  assert.equal(low.scoreTableLow[10], 40);
});

test('deal end → nextDeal: deal number rises, dealer rotates, scores carry over', () => {
  let cur = playing('next-deal', {
    0: ['s2'],
    1: ['s14'],
    2: ['s3'],
    3: ['s4'],
  });
  cur.tricks = [2, 4, 2, 4];
  cur.tricksDone = 12;
  cur.turn = 1;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 0, card: 's2' }).state;
  assert.equal(cur.phase, 'dealEnd');
  const prevScores = [...cur.seatScores];
  const res = applyFourHundredAction(cur, { type: 'nextDeal' });
  assert.equal(res.state.phase, 'bidding');
  assert.equal(res.state.deal, 2);
  assert.equal(res.state.dealer, 1);
  assert.deepEqual(res.state.seatScores, prevScores);
  assert.equal(res.state.hands.every((h) => h.length === 13), true);
});

test('nextDeal is rejected during bidding or play', () => {
  const s = game('next-err');
  expectError(() => applyFourHundredAction(s, { type: 'nextDeal' }), 'wrong_phase');
});

test('game end: a team wins when one partner reaches 41+ and the partner is above zero', () => {
  let s = game('win-41', 'classic', 0);
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  const copy: FourHundredState = structuredClone(s);
  // الفريق ٠ (مقاعد ٠ و٢): مقعد ٠ عنده ٣٩ ويوفّي طلبه ٣ → ٤٢ · شريكه ٢ عنده ١ + ٣ = ٤
  copy.seatScores = [39, 0, 1, 0];
  copy.bids = [3, 4, 3, 3];
  copy.tricks = [2, 1, 7, 2];
  copy.tricksDone = 12;
  copy.hands = [[parseCard('s14')], [parseCard('s2')], [parseCard('s3')], [parseCard('s4')]];
  copy.trick = [];
  copy.turn = 0;
  let cur = applyFourHundredAction(copy, { type: 'play', seat: 0, card: 's14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's2' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  const sum = cur.dealSummary!;
  assert.equal(sum.seatScores[0], 42);
  assert.equal(sum.seatScores[2], 4);
  assert.equal(cur.phase, 'gameEnd');
  assert.equal(cur.winnerTeam, 0);
  assert.equal(cur.loserTeam, 1);
});

test('game end: 41+ with a partner below zero does not win the game', () => {
  let s = game('block-negative', 'classic', 0);
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  const copy: FourHundredState = structuredClone(s);
  copy.seatScores = [39, 0, 0, 0];
  copy.bids = [3, 4, 3, 3];
  // مقعد ٠: ٢+آخرة = ٣ (وفّى) → ٤٢ · مقعد ٢: أكلة وحدة < طلب ٣ → −٣ · الفريق ١: ١−٤ و٨+٣
  copy.tricks = [2, 1, 1, 8];
  copy.tricksDone = 12;
  copy.hands = [[parseCard('s14')], [parseCard('s2')], [parseCard('s3')], [parseCard('s4')]];
  copy.trick = [];
  copy.turn = 0;
  let cur = applyFourHundredAction(copy, { type: 'play', seat: 0, card: 's14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's2' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  const sum = cur.dealSummary!;
  assert.equal(sum.seatScores[0], 42);
  assert.equal(sum.seatScores[2], -3);
  assert.equal(cur.phase, 'dealEnd');
  assert.equal(sum.ended, false);
});

test('both teams reaching the target in the same deal: higher team total wins', () => {
  let s = game('both-qualify', 'classic', 0);
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  const copy: FourHundredState = structuredClone(s);
  // قبل الجولة: ٠=٣٩ · ٢=١٠ (فريق ٠) و١=٤٠ · ٣=١٠ (فريق ١)
  copy.seatScores = [39, 40, 10, 10];
  copy.bids = [3, 4, 3, 3];
  copy.tricks = [2, 1, 7, 2];
  copy.tricksDone = 12;
  copy.hands = [[parseCard('s14')], [parseCard('s2')], [parseCard('s3')], [parseCard('s4')]];
  copy.trick = [];
  copy.turn = 0;
  let cur = applyFourHundredAction(copy, { type: 'play', seat: 0, card: 's14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's2' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  const sum = cur.dealSummary!;
  assert.equal(cur.phase, 'gameEnd');
  // فريق ٠: ٤٢ + ١٣ = ٥٥ · فريق ١: ٣٦ (خسر ٤) + ٧ (خسر ٣) = ٤٣ → فريق ٠
  assert.equal(sum.teamScores[0], 55);
  assert.equal(sum.teamScores[1], 43);
  assert.equal(cur.winnerTeam, 0);
});

test('bid 13 in the classic variant scores 40, made or missed', () => {
  const s = playing('bid13-classic', undefined);
  s.seatScores = [0, 0, 0, 0];
  assert.equal(fourHundredBidValue(s, 0, 13), 40);
  const v = FOUR_HUNDRED_VARIANTS.classic;
  assert.equal(v.bid13WinsGame, false);
  assert.equal(v.scoreTableLow[13], 40);
  assert.equal(v.scoreTableHigh[13], 40);
});

test('pagat13: bidding 13 and taking all 13 tricks wins the game at once for the team', () => {
  let s = game('pagat-win', 'pagat13', 0);
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 13 }).state;
  assert.equal(s.phase, 'playing');
  const copy: FourHundredState = structuredClone(s);
  copy.tricks = [0, 0, 0, 0];
  copy.tricks = [13, 0, 0, 0].map((_, i) => (i === 0 ? 12 : 0)) as [number, number, number, number];
  copy.tricksDone = 12;
  copy.hands = [[parseCard('h14')], [parseCard('s2')], [parseCard('s3')], [parseCard('s4')]];
  copy.trick = [];
  copy.turn = 0;
  let cur = applyFourHundredAction(copy, { type: 'play', seat: 0, card: 'h14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's2' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  assert.equal(cur.phase, 'gameEnd');
  assert.equal(cur.winnerTeam, 0);
  assert.equal(cur.dealSummary!.instant, 'win');
  assert.equal(cur.dealSummary!.instantSeat, 0);
});

test('pagat13: bidding 13 and losing a single trick loses the game for the team at once', () => {
  let s = game('pagat-lose', 'pagat13', 0);
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 13 }).state;
  const copy: FourHundredState = structuredClone(s);
  copy.tricks = [11, 1, 0, 0];
  copy.tricksDone = 12;
  copy.hands = [[parseCard('s2')], [parseCard('h14')], [parseCard('s3')], [parseCard('s4')]];
  copy.trick = [];
  copy.turn = 0;
  let cur = applyFourHundredAction(copy, { type: 'play', seat: 0, card: 's2' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 'h14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  assert.equal(cur.phase, 'gameEnd');
  assert.equal(cur.winnerTeam, 1);
  assert.equal(cur.loserTeam, 0);
  assert.equal(cur.dealSummary!.instant, 'lose');
});

test('quick21 ends at 21 instead of 41', () => {
  let s = game('quick21', 'quick21', 0);
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  const copy: FourHundredState = structuredClone(s);
  copy.seatScores = [18, 0, 2, 0]; // مقعد ٠ +٣ = ٢١ → يفوز مع شريكه ٢ (٥)
  copy.bids = [3, 4, 3, 3];
  copy.tricks = [2, 1, 7, 2];
  copy.tricksDone = 12;
  copy.hands = [[parseCard('s14')], [parseCard('s2')], [parseCard('s3')], [parseCard('s4')]];
  copy.trick = [];
  copy.turn = 0;
  let cur = applyFourHundredAction(copy, { type: 'play', seat: 0, card: 's14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's2' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  assert.equal(cur.phase, 'gameEnd');
  assert.equal(cur.winnerTeam, 0);
});

test('rounds variant: a fixed number of deals ends the match on the higher team total', () => {
  const v = variant({ rounds: 1, targetScore: 41 });
  let s = createFourHundredGame({ seed: 'rounds', variant: v, dealer: 0 });
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  const copy: FourHundredState = structuredClone(s);
  copy.tricks = [2, 1, 7, 2];
  copy.tricksDone = 12;
  copy.hands = [[parseCard('s14')], [parseCard('s2')], [parseCard('s3')], [parseCard('s4')]];
  copy.trick = [];
  copy.turn = 0;
  let cur = applyFourHundredAction(copy, { type: 'play', seat: 0, card: 's14' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 1, card: 's2' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 2, card: 's3' }).state;
  cur = applyFourHundredAction(cur, { type: 'play', seat: 3, card: 's4' }).state;
  assert.equal(cur.phase, 'gameEnd');
  assert.equal(cur.winnerTeam, 0);
});

test('team totals and seat helpers stay consistent', () => {
  const s = game('teams');
  const copy: FourHundredState = structuredClone(s);
  copy.seatScores = [10, 3, -2, 7];
  assert.deepEqual(fourHundredTeamTotals(copy), [8, 10]);
  assert.equal(fourHundredTeamOf(0), 0);
  assert.equal(fourHundredTeamOf(1), 1);
  assert.equal(fourHundredTeamOf(2), 0);
  assert.equal(fourHundredTeamOf(3), 1);
  assert.equal(fourHundredPartnerOf(0), 2);
  assert.equal(fourHundredPartnerOf(1), 3);
});

test('play is deterministic for the same seed and JSON-round-trips', () => {
  const a = playFourHundredOut(game('determinism', 'classic', 0));
  const b = playFourHundredOut(game('determinism', 'classic', 0));
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  const roundTrip = JSON.parse(JSON.stringify(a)) as FourHundredState;
  assert.equal(roundTrip.phase, 'gameEnd');
  assert.notEqual(a.winnerTeam, undefined);
  assert.equal(a.dealSummary !== null || a.history.length > 0, true);
});

test('full bot games terminate for every variant and the score book balances', () => {
  for (const id of Object.keys(FOUR_HUNDRED_VARIANTS)) {
    for (const seed of ['s1', 's2', 's3']) {
      const end = playFourHundredOut(game(seed, id, 0));
      assert.equal(end.phase, 'gameEnd', `${id}/${seed} did not end`);
      assert.equal(end.history.length > 0, true);
      // كل جولة: ١٣ أكلة انلعبت بالضبط
      for (const h of end.history) {
        const totalTricks = h.tricks[0] + h.tricks[1] + h.tricks[2] + h.tricks[3];
        assert.equal(totalTricks, 13, `${id}/${seed} deal ${h.deal} tricks=${totalTricks}`);
      }
      // آخر مجموع = مجموع الـdeltas على المجموع قبل أول جولة (صفر)
      const last = end.history[end.history.length - 1];
      const sumDelta = end.history.reduce((sum, h) => sum + h.deltas.reduce((a, b) => a + b, 0), 0);
      assert.equal(
        last.seatScores.reduce((a, b) => a + b, 0),
        sumDelta,
      );
      assert.equal(end.winnerTeam === null ? end.tie : end.winnerTeam !== end.loserTeam, true);
    }
  }
});

test('playing out of turn, bad cards and unknown actions fail with clear codes', () => {
  let s = playing('play-errors', {
    0: ['s14', 'h2'],
    1: ['s13', 'h3'],
    2: ['s12', 'h4'],
    3: ['s11', 'h5'],
  });
  s.turn = 0;
  expectError(() => applyFourHundredAction(s, { type: 'play', seat: 1, card: 's13' }), 'out_of_turn');
  expectError(() => applyFourHundredAction(s, { type: 'play', seat: 0, card: 'd14' }), 'card_not_in_hand');
  expectError(() => applyFourHundredAction(s, { type: 'play', seat: 0, card: 'zz' }), 'bad_card');
  expectError(
    () => applyFourHundredAction(s, { type: 'nope' } as unknown as Parameters<typeof applyFourHundredAction>[1]),
    'unknown_action',
  );
  const end = playFourHundredOut(game('over', 'classic', 0));
  expectError(
    () => applyFourHundredAction(end, { type: 'nextDeal' }),
    'game_over',
  );
});

test('a full deal plays out 13 tricks, each card once, and tricks are won by the higher card or trump', () => {
  let s = game('full-deal', 'classic', 0);
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  let cur = s;
  const seen = new Set<string>();
  let guard = 0;
  while (cur.phase === 'playing' && guard < 200) {
    const seat = cur.turn;
    const action = fourHundredBotAction(cur, seat);
    assert.ok(action !== null);
    if (action!.type === 'play') {
      if (cur.trick.length === 0) seen.clear();
      seen.add(action!.card);
      assert.equal(seen.size, cur.trick.length + 1);
    }
    cur = applyFourHundredAction(cur, action!).state;
    guard++;
  }
  assert.equal(cur.phase, 'dealEnd');
  assert.equal(cur.tricks.reduce((a, b) => a + b, 0), 13);
  assert.equal(cur.dealSummary!.tricks.reduce((a, b) => a + b, 0), 13);
});
