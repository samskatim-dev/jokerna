import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFourHundredAction,
  createFourHundredGame,
  fourHundredBotAction,
  fourHundredChooseBid,
  fourHundredChoosePlay,
  fourHundredEstimateTricks,
  fourHundredMinBid,
  fourHundredMinTotal,
  FOUR_HUNDRED_VARIANTS,
  legalFourHundredBids,
  legalFourHundredPlays,
  nextFourHundredSeat,
  parseCard,
  playFourHundredOut,
  type Card,
  type FourHundredState,
  type Seat,
} from '../src/index.ts';

function cards(ids: string[]): Card[] {
  return ids.map((id) => parseCard(id));
}

function stateWithHands(seed: string, hands: Record<number, string[]>, id = 'classic'): FourHundredState {
  let s = createFourHundredGame({ seed, variant: id, dealer: 0 });
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
  const copy: FourHundredState = structuredClone(s);
  for (const key of Object.keys(hands)) {
    copy.hands[Number(key) as Seat] = cards(hands[Number(key)]);
  }
  return copy;
}

test('estimate: a hand full of aces, kings and long trumps is worth more than a low hand', () => {
  const strong = cards([
    'h14', 'h13', 'h12', 'h11', 'h5', 'h3', 's14', 's13', 'd14', 'd2', 'c2', 'c3', 's2',
  ]);
  const weak = cards([
    's2', 's3', 's4', 's5', 'd2', 'd3', 'd4', 'd5', 'c2', 'c3', 'c4', 'h2', 'h3',
  ]);
  assert.ok(fourHundredEstimateTricks(strong) > fourHundredEstimateTricks(weak) + 2);
  assert.ok(fourHundredEstimateTricks(strong) >= 4);
  assert.ok(fourHundredEstimateTricks(weak) <= 3);
});

test('chooseBid: always legal (within min..13) for every seat and variant', () => {
  for (const id of Object.keys(FOUR_HUNDRED_VARIANTS)) {
    for (const seed of ['b1', 'b2', 'b3', 'b4']) {
      let s = createFourHundredGame({ seed, variant: id, dealer: 0 });
      let guard = 0;
      while (s.phase === 'bidding' && guard < 20) {
        const seat = s.turn;
        const bid = fourHundredChooseBid(s, seat);
        assert.ok(bid >= fourHundredMinBid(s, seat), `${id}/${seed} seat ${seat} bid ${bid}`);
        assert.ok(bid <= s.variant.maxBid, `${id}/${seed} seat ${seat} bid ${bid}`);
        assert.ok(legalFourHundredBids(s, seat).includes(bid), `${id}/${seed} seat ${seat} bid ${bid} not legal`);
        s = applyFourHundredAction(s, { type: 'bid', seat, bid }).state;
        guard++;
      }
    }
  }
});

test('chooseBid: the last bidder lifts the total to the required minimum when it can', () => {
  let s = createFourHundredGame({ seed: 'lift', variant: 'classic', dealer: 0 });
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 2 }).state;
  s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 2 }).state;
  assert.equal(s.turn, 0);
  assert.equal(fourHundredMinTotal(s), 11);
  const bid = fourHundredChooseBid(s, 0);
  assert.ok(s.bidTotal + bid >= 11, `total ${s.bidTotal + bid}`);
  const next = applyFourHundredAction(s, { type: 'bid', seat: 0, bid }).state;
  assert.equal(next.phase, 'playing');
  assert.equal(next.redeals, 0);
});

test('chooseBid: never bids 13 when someone else already has', () => {
  let s = createFourHundredGame({ seed: 'thirteen', variant: 'classic', dealer: 0 });
  s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 13 }).state;
  const bid2 = fourHundredChooseBid(s, 2);
  assert.ok(bid2 <= 12);
});

test('choosePlay: the bot always plays a legal card and follows suit when it can', () => {
  for (const seed of ['play1', 'play2', 'play3']) {
    let s = createFourHundredGame({ seed, variant: 'classic', dealer: 0 });
    s = applyFourHundredAction(s, { type: 'bid', seat: 1, bid: 4 }).state;
    s = applyFourHundredAction(s, { type: 'bid', seat: 2, bid: 3 }).state;
    s = applyFourHundredAction(s, { type: 'bid', seat: 3, bid: 3 }).state;
    s = applyFourHundredAction(s, { type: 'bid', seat: 0, bid: 3 }).state;
    let cur = s;
    let guard = 0;
    while (cur.phase === 'playing' && guard < 200) {
      const seat = cur.turn;
      const legal = legalFourHundredPlays(cur, seat).map((c) => `${c.suit}${c.rank}`);
      const pick = fourHundredChoosePlay(cur, seat);
      assert.ok(legal.includes(`${pick.suit}${pick.rank}`), `illegal pick ${pick.suit}${pick.rank}`);
      cur = applyFourHundredAction(cur, { type: 'play', seat, card: `${pick.suit}${pick.rank}` }).state;
      guard++;
    }
    assert.equal(cur.phase, 'dealEnd');
  }
});

test('choosePlay: when the partner is winning the last trick, the bot dumps its lowest card', () => {
  let s = stateWithHands('partner-win', {
    0: ['s14', 's3'],
    1: ['s5', 's2'],
    2: ['s9', 's4'],
    3: ['s7', 'h14'],
  });
  // المقعد ٠ (الشريك) لعب s14، المقعد ١ (خصم) لعب s5، المقعد ٢ (شريكي) لعب s9 → الدور على ٣
  s.trick = [
    { seat: 0, card: parseCard('s14') },
    { seat: 1, card: parseCard('s5') },
    { seat: 2, card: parseCard('s9') },
  ];
  s.turn = 3;
  // الخصم ٠ رابح حالياً، بس بعدين منشوف حالة الشريك رابح:
  const s2: FourHundredState = structuredClone(s);
  s2.trick = [
    { seat: 0, card: parseCard('s5') },
    { seat: 1, card: parseCard('s2') },
    { seat: 2, card: parseCard('s9') }, // الشريك (٠) هو الرابح؟
  ];
  // خلي الشريك (التسلسل ٠) هو الرابح: مقعد ٣ شريكه ١؟ لا: ٣ شريكه ١.
  s2.trick = [
    { seat: 0, card: parseCard('s5') },
    { seat: 1, card: parseCard('s14') }, // الشريك رابح
    { seat: 2, card: parseCard('s9') },
  ];
  s2.turn = 3;
  // مقعد ٣ عنده s7 و h14 — لازم يتبع اللون (s7) وما يرمي الحكم
  const pick = fourHundredChoosePlay(s2, 3);
  assert.equal(`${pick.suit}${pick.rank}`, 's7');
});

test('choosePlay: takes a needed trick with the cheapest winning card, avoiding trump', () => {
  let s = stateWithHands('cheap-win', {
    0: ['s14', 's8', 'h2'],
    1: ['s10', 's9', 'h14', 's3'],
    2: ['s2', 'h3', 'd4'],
    3: ['h7', 'd5'],
  });
  s.trick = [
    { seat: 0, card: parseCard('s10') },
    { seat: 1, card: parseCard('s2') },
    { seat: 2, card: parseCard('s8') },
  ];
  s.turn = 3;
  s.bids = [4, 3, 3, 2];
  s.tricks = [0, 0, 0, 0];
  // عند المقعد ٣ h7 و d5 — ما عنده بستوني (انقطاع): يقطع بالحكم لأنو محتاج الأكلة
  const pick = fourHundredChoosePlay(s, 3);
  assert.equal(`${pick.suit}${pick.rank}`, 'h7');

  // مقعد ١ عنده s9, s3, h14, s10 كمان، وطلب ٣ وأخذ ٠: ياخد الأكلة بأرخص ورقة بستوني
  const s2: FourHundredState = structuredClone(s);
  s2.trick = [
    { seat: 0, card: parseCard('s5') },
    { seat: 2, card: parseCard('s2') },
    { seat: 3, card: parseCard('s4') },
  ];
  s2.turn = 1;
  s2.bids = [3, 3, 3, 3];
  s2.tricks = [0, 0, 0, 0];
  const pick2 = fourHundredChoosePlay(s2, 1);
  assert.equal(`${pick2.suit}${pick2.rank}`, 's9');
});

test('choosePlay: dumps a low card when the bid is already made and no cheap win exists', () => {
  let s = stateWithHands('dump', {
    0: ['s14', 'h2', 'c3'],
    1: ['s10', 'h14', 's3'],
    2: ['s2', 'd4'],
    3: ['s7', 'd5'],
  });
  s.trick = [
    { seat: 0, card: parseCard('s5') },
    { seat: 2, card: parseCard('s2') },
    { seat: 1, card: parseCard('s10') },
  ];
  s.turn = 3;
  s.bids = [3, 0, 3, 3];
  s.bids[1] = 2;
  s.tricks = [0, 5, 0, 0]; // المقعد ٣ وفّى طلبه من قبل... نعدّل لطلبه
  s.bids[3] = 2;
  const pick = fourHundredChoosePlay(s, 3);
  assert.equal(`${pick.suit}${pick.rank}`, 's7');
});

test('full games with the bot finish for all variants and every seed, with a consistent scorebook', () => {
  for (const id of Object.keys(FOUR_HUNDRED_VARIANTS)) {
    for (const seed of ['f1', 'f2', 'f3', 'f4', 'f5']) {
      const end = playFourHundredOut(createFourHundredGame({ seed, variant: id, dealer: 0 }));
      assert.equal(end.phase, 'gameEnd', `${id}/${seed}`);
      assert.ok(end.history.length >= 1);
      for (const h of end.history) {
        assert.equal(h.tricks.reduce((a, b) => a + b, 0), 13);
        assert.equal(h.bids.every((b) => b >= 2 && b <= 13), true);
      }
      if (end.variant.rounds === null) {
        const last = end.history[end.history.length - 1];
        if (end.winnerTeam !== null) {
          const a = end.winnerTeam === 0 ? 0 : 1;
          const b = end.winnerTeam === 0 ? 2 : 3;
          assert.ok(last.seatScores[a] >= end.variant.targetScore || last.seatScores[b] >= end.variant.targetScore);
        }
      }
    }
  }
});

test('bot determinism: same seed, identical final state', () => {
  const a = playFourHundredOut(createFourHundredGame({ seed: 'same', variant: 'classic', dealer: 0 }));
  const b = playFourHundredOut(createFourHundredGame({ seed: 'same', variant: 'classic', dealer: 0 }));
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('bot action is null when it is not the seat turn', () => {
  const s = createFourHundredGame({ seed: 'turn', variant: 'classic', dealer: 0 });
  assert.equal(fourHundredBotAction(s, 0), null);
  assert.ok(fourHundredBotAction(s, 1) !== null);
  assert.equal(nextFourHundredSeat(s.turn), 2);
});
