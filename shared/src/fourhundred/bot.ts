import { cardId, type Card } from '../cards.ts';
import type { PlayedCard, Seat } from '../tarneeb/types.ts';
import {
  applyFourHundredAction,
  fourHundredBidValue,
  fourHundredMinBid,
  fourHundredMinTotal,
  fourHundredPartnerOf,
  fourHundredTrickWinner,
  FOUR_HUNDRED_SEATS,
  legalFourHundredPlays,
} from './engine.ts';
import { FOUR_HUNDRED_TRUMP, type FourHundredAction, type FourHundredState } from './types.ts';

/** تقدير البوت لعدد الأكلات اللي بياخدهن من يده (الكبة حكم). */
export function fourHundredEstimateTricks(hand: Card[]): number {
  let score = 0;
  const bySuit: Record<string, Card[]> = { s: [], h: [], d: [], c: [] };
  for (const c of hand) bySuit[c.suit].push(c);

  const hearts = bySuit[FOUR_HUNDRED_TRUMP].length;
  // الكبة: قوة الورق عالية + طول الحكم.
  for (const c of bySuit[FOUR_HUNDRED_TRUMP]) {
    if (c.rank === 14) score += 1.0;
    else if (c.rank === 13) score += 0.8;
    else if (c.rank === 12) score += 0.55;
    else if (c.rank === 11) score += 0.35;
    else if (c.rank === 10) score += 0.15;
  }
  if (hearts >= 4) score += (hearts - 3) * 0.45;

  // الألوان التانية: أكياس + ملوك/بنات + قصيرة/فارغة = إمكانية قطع بالحكم.
  for (const suit of ['s', 'd', 'c'] as const) {
    const cards = bySuit[suit];
    const len = cards.length;
    for (const c of cards) {
      if (c.rank === 14) score += 1.0;
      else if (c.rank === 13) score += len >= 2 ? 0.65 : 0.25;
      else if (c.rank === 12) score += len >= 3 ? 0.35 : 0.1;
      else if (c.rank === 11) score += len >= 4 ? 0.15 : 0;
    }
    if (hearts > 0) {
      if (len === 0) score += 0.5;
      else if (len === 1) score += 0.3;
      else if (len === 2 && cards.every((c) => c.rank <= 6)) score += 0.2;
    }
  }
  return score;
}

/** الطلب المفضّل للبوت (محصور بين الحد الأدنى والأعلى). */
export function fourHundredChooseBid(state: FourHundredState, seat: Seat): number {
  const v = state.variant;
  const min = fourHundredMinBid(state, seat);
  const est = fourHundredEstimateTricks(state.hands[seat]);
  let bid = Math.max(min, Math.min(v.maxBid, Math.round(est)));

  // ما نطلب حد ما منعرف نوفّيه: إذا التقدير أقل من الحد الأدنى نجيب الحد الأدنى بس.
  if (est < min) bid = min;

  // آخر مين بيطلب: إذا المجموع أقل من الحد الأدنى، نكبّر الطلب بس قدر الإمكان.
  const isLast = state.bidIndex === 3;
  if (isLast) {
    const required = fourHundredMinTotal(state);
    const running = state.bidTotal + bid;
    if (running < required) {
      const need = required - state.bidTotal;
      if (need <= v.maxBid) bid = Math.max(min, need);
      else bid = v.maxBid;
    }
  }

  // طلب الـ١٣ مسموح لواحد بس.
  if (bid === v.maxBid && v.singleMaxBid) {
    const taken = FOUR_HUNDRED_SEATS.some((s) => s !== seat && state.bids[s] === v.maxBid);
    if (taken) bid = v.maxBid - 1;
  }
  return Math.max(min, Math.min(v.maxBid, bid));
}

function winnerIf(trick: PlayedCard[], seat: Seat, card: Card): Seat {
  return fourHundredTrickWinner([...trick, { seat, card }]);
}

function isTrump(card: Card): boolean {
  return card.suit === FOUR_HUNDRED_TRUMP;
}

/** تكلفة استخدام الورقة: الحكم غالي، وبعدها الرتبة. */
function cardCost(card: Card): number {
  return (isTrump(card) ? 100 : 0) + card.rank;
}

function lowest(cards: Card[]): Card {
  return cards.slice().sort((a, b) => cardCost(a) - cardCost(b) || a.rank - b.rank)[0];
}

function leadChoice(state: FourHundredState, seat: Seat, legal: Card[]): Card {
  const side = legal.filter((c) => !isTrump(c));
  // ١) آس من لون جانبي = كاش أكيدة.
  const sideAces = side.filter((c) => c.rank === 14);
  if (sideAces.length > 0) return sideAces[0];

  const hearts = legal.filter(isTrump);
  // ٢) حكم طويل وقوي (٥ كبات أو أكثر) → اسحب الحكم.
  if (hearts.length >= 5) {
    const topTrumps = hearts.filter((c) => c.rank >= 13);
    if (topTrumps.length > 0) return lowest(topTrumps);
  }
  // ٣) لون فيه ملك/آس ثاني: العب الصغير من لون قصير من غير رتب عالية.
  const quietSide = side.filter((c) => c.rank <= 10);
  if (quietSide.length > 0) {
    // فضّل لون طويل (تخلص منه).
    const lengths: Record<string, number> = { s: 0, d: 0, c: 0, h: 0 };
    for (const c of state.hands[seat]) lengths[c.suit]++;
    return quietSide.slice().sort((a, b) => lengths[b.suit] - lengths[a.suit] || a.rank - b.rank)[0];
  }
  // ٤) اضطرار: أقل ورقة قانونية.
  return lowest(legal);
}

/** اختيار البوت للورقة. */
export function fourHundredChoosePlay(state: FourHundredState, seat: Seat): Card {
  const legal = legalFourHundredPlays(state, seat);
  if (legal.length === 1) return legal[0];
  if (state.trick.length === 0) return leadChoice(state, seat, legal);

  const partner = fourHundredPartnerOf(seat);
  const currentWinner = fourHundredTrickWinner(state.trick);
  const partnerWinning = currentWinner === partner;
  const isLast = state.trick.length === 3;
  const bid = state.bids[seat] ?? 0;
  const needMore = state.tricks[seat] < bid;

  // الشريك رابح وبدنا نخلص لعبة/نرمي ورقة ميتة.
  if (partnerWinning) {
    if (isLast || !needMore) return lowest(legal);
    // في لاعبين بعدنا: إذا عندنا ورقة ما بتقوى، ظلّنا الشريك رابح: نرمي الأوطى.
    return lowest(legal);
  }

  const winners = legal.filter((c) => winnerIf(state.trick, seat, c) === seat);
  if (winners.length > 0) {
    // إذا بدنا أكلة، ناخدها بأرخص ورقة؛ إذا ما بدنا (أكملنا طلبنا) نلعّب أوطى ورقة.
    if (needMore || isLast) return lowest(winners);
    // حتى لو مش محتاج: إذا الفوز ما بيكلّف (ورقة جانبية) خدها.
    const sideWinners = winners.filter((c) => !isTrump(c));
    if (sideWinners.length > 0) return lowest(sideWinners);
  }

  // ما منقدر/ماننا بدنا ناخد الأكلة: نرمي أرخص ورقة.
  return lowest(legal);
}

/** أكشن البوت للمقعد اللي عليه الدور (أو null إذا ما عليه دور). */
export function fourHundredBotAction(state: FourHundredState, seat: Seat): FourHundredAction | null {
  if (seat !== state.turn) return null;
  switch (state.phase) {
    case 'bidding':
      return { type: 'bid', seat, bid: fourHundredChooseBid(state, seat) };
    case 'playing':
      return { type: 'play', seat, card: cardId(fourHundredChoosePlay(state, seat)) };
    case 'dealEnd':
      return { type: 'nextDeal' };
    default:
      return null;
  }
}

/** يخلّص لعبة كاملة بالبوتات (للاختبارات والمحاكاة). */
export function playFourHundredOut(state: FourHundredState, maxSteps = 20000): FourHundredState {
  let cur = state;
  for (let i = 0; i < maxSteps && cur.phase !== 'gameEnd'; i++) {
    const action = fourHundredBotAction(cur, cur.turn);
    if (!action) throw new Error(`Bot has no action in phase ${cur.phase} for seat ${cur.turn}`);
    cur = applyFourHundredAction(cur, action).state;
  }
  return cur;
}

/** قيمة الطلب للبوت (للاستخدام بالعرض/الاختبار). */
export function fourHundredBotBidValue(state: FourHundredState, seat: Seat): number {
  const bid = fourHundredChooseBid(state, seat);
  return fourHundredBidValue(state, seat, bid);
}
