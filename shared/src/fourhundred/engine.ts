import { cardId, makeDeck, parseCard, shuffleDeck, type Card, type Suit } from '../cards.ts';
import { createRng } from '../rng.ts';
import type { PlayedCard, Seat, Team } from '../tarneeb/types.ts';
import {
  FOUR_HUNDRED_RISING_SCORE,
  FOUR_HUNDRED_TRUMP,
  FourHundredError,
  type FourHundredAction,
  type FourHundredApplyResult,
  type FourHundredDealSummary,
  type FourHundredEvent,
  type FourHundredState,
  type FourHundredTrickResult,
  type FourHundredVariant,
  type FourHundredVoidDeal,
} from './types.ts';
import {
  DEFAULT_FOUR_HUNDRED_VARIANT_ID,
  getFourHundredVariant,
  validateFourHundredVariant,
} from './variants.ts';

export const FOUR_HUNDRED_SEATS: Seat[] = [0, 1, 2, 3];
export const FOUR_HUNDRED_HAND_SIZE = 13;
/** حماية من اللعب اللانهائي (لو ما حد وصل الهدف). */
export const FOUR_HUNDRED_SAFETY_DEAL_CAP = 200;

export function nextFourHundredSeat(seat: Seat): Seat {
  return ((seat + 1) % 4) as Seat;
}

export function fourHundredPartnerOf(seat: Seat): Seat {
  return ((seat + 2) % 4) as Seat;
}

/** الفريق ٠ = المقاعد ٠ و٢، الفريق ١ = المقاعد ١ و٣. */
export function fourHundredTeamOf(seat: Seat): Team {
  return (seat % 2) as Team;
}

export function resolveFourHundredVariant(variant?: FourHundredVariant | string): FourHundredVariant {
  if (!variant) return getFourHundredVariant(DEFAULT_FOUR_HUNDRED_VARIANT_ID);
  if (typeof variant === 'string') return getFourHundredVariant(variant);
  return validateFourHundredVariant(variant);
}

export interface CreateFourHundredOptions {
  seed: string | number;
  variant?: FourHundredVariant | string;
  dealer?: Seat;
}

function isSeat(n: unknown): n is Seat {
  return n === 0 || n === 1 || n === 2 || n === 3;
}

function assertSeat(n: unknown): asserts n is Seat {
  if (!isSeat(n)) throw new FourHundredError('bad_seat', `Invalid seat: ${String(n)}`);
}

function requireTurn(state: FourHundredState, seat: Seat): void {
  if (seat !== state.turn) {
    throw new FourHundredError('out_of_turn', `It is seat ${state.turn}'s turn, not seat ${seat}`);
  }
}

/** أول مين بيطلب (و بيقود أول أكلة): المقعد اللي بعد الموزّع. */
export function firstBidderFor(dealer: Seat): Seat {
  return nextFourHundredSeat(dealer);
}

/** الحد الأدنى لطلب لاعب حسب مجموعه الحالي (٣٠–٣٩ ← ٣ · ٤٠–٤٩ ← ٤ · ٥٠–٥٩ ← ٥ …). */
export function fourHundredMinBid(state: FourHundredState, seat: Seat): number {
  const v = state.variant;
  const base = v.minBidBase;
  if (!v.risingMinBid) return base;
  const score = state.seatScores[seat];
  if (score < FOUR_HUNDRED_RISING_SCORE) return base;
  const raised = 3 + Math.floor((score - FOUR_HUNDRED_RISING_SCORE) / 10);
  return Math.min(v.maxBid, Math.max(base, raised));
}

/** الحد الأدنى لمجموع الطلبات: ١١، وبيزيد مع أعلى حد أدنى بين اللاعبين (١٢/١٣/١٤…). */
export function fourHundredMinTotal(state: FourHundredState): number {
  const v = state.variant;
  let maxMin = v.minBidBase;
  for (const s of FOUR_HUNDRED_SEATS) maxMin = Math.max(maxMin, fourHundredMinBid(state, s));
  const raised = v.risingMinTotal ? maxMin - v.minBidBase : 0;
  return Math.min(4 * v.maxBid, v.minTotalBase + raised);
}

/** قيمة طلب اللاعب بالنقاط (الجدول حسب مجموعه قبل الجولة). */
export function fourHundredBidValue(state: FourHundredState, seat: Seat, bid: number): number {
  const v = state.variant;
  const table = state.seatScores[seat] >= FOUR_HUNDRED_RISING_SCORE ? v.scoreTableHigh : v.scoreTableLow;
  return table[bid] ?? 0;
}

/** الطلبات اللي يحق للاعب يطلبها الآن (من الحد الأدنى للحد الأعلى). */
export function legalFourHundredBids(state: FourHundredState, seat: Seat): number[] {
  const v = state.variant;
  const min = fourHundredMinBid(state, seat);
  const out: number[] = [];
  for (let b = min; b <= v.maxBid; b++) {
    if (b === v.maxBid && v.singleMaxBid && thirteenTakenByOther(state, seat)) continue;
    out.push(b);
  }
  return out;
}

function thirteenTakenByOther(state: FourHundredState, seat: Seat): boolean {
  return FOUR_HUNDRED_SEATS.some(
    (s) => s !== seat && state.bids[s] === state.variant.maxBid,
  );
}

function dealCards(state: FourHundredState): void {
  const deck = shuffleDeck(makeDeck(), state.rng);
  const hands: Card[][] = [[], [], [], []];
  const first = firstBidderFor(state.dealer);
  for (let i = 0; i < deck.length; i++) hands[(first + i) % 4].push(deck[i]);
  state.hands = hands;
  state.bidOrder = [first, nextFourHundredSeat(first), nextFourHundredSeat(nextFourHundredSeat(first)), state.dealer];
  state.bidIndex = 0;
  state.bids = [null, null, null, null];
  state.bidTotal = 0;
  state.tricks = [0, 0, 0, 0];
  state.trick = [];
  state.trickLeader = null;
  state.lastTrick = null;
  state.tricksDone = 0;
  state.dealSummary = null;
  state.phase = 'bidding';
  state.turn = state.bidOrder[0];
}

export function createFourHundredGame(options: CreateFourHundredOptions): FourHundredState {
  if (options.seed === undefined || options.seed === null || options.seed === '') {
    throw new FourHundredError('bad_seed', 'seed is required for a deterministic game');
  }
  const variant = resolveFourHundredVariant(options.variant);
  const dealer: Seat = options.dealer ?? 0;
  const state: FourHundredState = {
    schema: 1,
    variant,
    rng: createRng(options.seed),
    deal: 1,
    dealer,
    phase: 'bidding',
    turn: dealer,
    hands: [[], [], [], []],
    bids: [null, null, null, null],
    bidOrder: [0, 1, 2, 3],
    bidIndex: 0,
    bidTotal: 0,
    tricks: [0, 0, 0, 0],
    trick: [],
    trickLeader: null,
    lastTrick: null,
    tricksDone: 0,
    seatScores: [0, 0, 0, 0],
    dealSummary: null,
    history: [],
    voidDeals: [],
    redeals: 0,
    winner: null,
    winnerTeam: null,
    loserTeam: null,
    tie: false,
    seq: 0,
  };
  dealCards(state);
  return state;
}

function handHas(hand: Card[], card: Card): boolean {
  return hand.some((c) => c.suit === card.suit && c.rank === card.rank);
}

function removeCard(hand: Card[], card: Card): Card[] {
  const idx = hand.findIndex((c) => c.suit === card.suit && c.rank === card.rank);
  if (idx < 0) throw new FourHundredError('card_not_in_hand', `Card ${cardId(card)} is not in hand`);
  return [...hand.slice(0, idx), ...hand.slice(idx + 1)];
}

/** الأوراق اللي يحق للاعب يلعبها الآن: لازم يتبع اللون النازل إذا عنده منه. */
export function legalFourHundredPlays(state: FourHundredState, seat: Seat): Card[] {
  const hand = state.hands[seat];
  if (state.trick.length === 0) return hand.slice();
  const ledSuit: Suit = state.trick[0].card.suit;
  const following = hand.filter((c) => c.suit === ledSuit);
  if (following.length > 0) return following;
  return hand.slice();
}

/** الكبة حكم دائم: أعلى كبة بتاخد الأكلة، وإلا أعلى ورقة من اللون النازل. */
export function fourHundredTrickWinner(trick: PlayedCard[]): Seat {
  if (trick.length === 0) {
    throw new FourHundredError('empty_trick', 'Cannot pick a winner of an empty trick');
  }
  const ledSuit = trick[0].card.suit;
  const trumps = trick.filter((pc) => pc.card.suit === FOUR_HUNDRED_TRUMP);
  const pool = trumps.length > 0 ? trumps : trick.filter((pc) => pc.card.suit === ledSuit);
  let best = pool[0];
  for (const pc of pool.slice(1)) {
    if (pc.card.rank > best.card.rank) best = pc;
  }
  return best.seat;
}

export function fourHundredTeamTotals(state: FourHundredState): [number, number] {
  return [state.seatScores[0] + state.seatScores[2], state.seatScores[1] + state.seatScores[3]];
}

export function applyFourHundredAction(prev: FourHundredState, action: FourHundredAction): FourHundredApplyResult {
  const state: FourHundredState = structuredClone(prev);
  const events: FourHundredEvent[] = [];

  if (state.phase === 'gameEnd') {
    throw new FourHundredError('game_over', 'The game has already ended');
  }

  switch (action.type) {
    case 'bid':
      applyBid(state, action.seat, action.bid, events);
      break;
    case 'play':
      applyPlay(state, action.seat, action.card, events);
      break;
    case 'nextDeal':
      applyNextDeal(state, events);
      break;
    default:
      throw new FourHundredError('unknown_action', `Unknown action: ${JSON.stringify(action)}`);
  }

  state.seq = prev.seq + 1;
  return { state, events };
}

function applyBid(state: FourHundredState, seat: Seat, bid: number, events: FourHundredEvent[]): void {
  if (state.phase !== 'bidding') {
    throw new FourHundredError('wrong_phase', `Cannot bid during ${state.phase}`);
  }
  assertSeat(seat);
  requireTurn(state, seat);
  if (typeof bid !== 'number' || !Number.isInteger(bid)) {
    throw new FourHundredError('bad_bid', `Bid must be an integer, got ${String(bid)}`);
  }
  const min = fourHundredMinBid(state, seat);
  const max = state.variant.maxBid;
  if (bid < min) {
    throw new FourHundredError('bid_too_low', `Minimum bid for seat ${seat} is ${min}, got ${bid}`);
  }
  if (bid > max) {
    throw new FourHundredError('bid_too_high', `Maximum bid is ${max}, got ${bid}`);
  }
  if (bid === max && state.variant.singleMaxBid && thirteenTakenByOther(state, seat)) {
    throw new FourHundredError('max_bid_taken', `Only one player may bid ${max} per deal`);
  }

  state.bids[seat] = bid;
  state.bidTotal += bid;
  state.bidIndex += 1;
  events.push({ type: 'bid', seat, bid, total: state.bidTotal });

  if (state.bidIndex >= 4) {
    const required = fourHundredMinTotal(state);
    events.push({ type: 'biddingComplete', total: state.bidTotal, required });
    if (state.bidTotal < required) {
      // مجموع الطلبات أقل من الحد الأدنى → الجولة ملغاة وإعادة توزيع بالموزّع الجاي.
      const bids: [number, number, number, number] = [
        state.bids[0] as number,
        state.bids[1] as number,
        state.bids[2] as number,
        state.bids[3] as number,
      ];
      const voidDeal: FourHundredVoidDeal = {
        deal: state.deal,
        dealer: state.dealer,
        bids,
        total: state.bidTotal,
        required,
      };
      state.voidDeals.push(voidDeal);
      state.redeals += 1;
      state.dealer = nextFourHundredSeat(state.dealer);
      events.push({
        type: 'redeal',
        deal: state.deal,
        dealer: state.dealer,
        bids,
        total: voidDeal.total,
        required,
      });
      dealCards(state);
      events.push({
        type: 'dealStarted',
        deal: state.deal,
        dealer: state.dealer,
        firstBidder: state.bidOrder[0],
      });
      return;
    }
    // الطلبات خلصت → اللعب يبدأ من أول مين طلب (يمين الموزّع).
    state.phase = 'playing';
    const leader = state.bidOrder[0];
    state.turn = leader;
    state.trickLeader = leader;
  } else {
    state.turn = state.bidOrder[state.bidIndex];
  }
}

function applyPlay(state: FourHundredState, seat: Seat, cardIdStr: string, events: FourHundredEvent[]): void {
  if (state.phase !== 'playing') {
    throw new FourHundredError('wrong_phase', `Cannot play a card during ${state.phase}`);
  }
  assertSeat(seat);
  requireTurn(state, seat);
  let card: Card;
  try {
    card = parseCard(cardIdStr);
  } catch {
    throw new FourHundredError('bad_card', `Invalid card id: ${String(cardIdStr)}`);
  }
  if (!handHas(state.hands[seat], card)) {
    throw new FourHundredError('card_not_in_hand', `Card ${cardIdStr} is not in seat ${seat}'s hand`);
  }
  const legal = legalFourHundredPlays(state, seat);
  if (!legal.some((c) => c.suit === card.suit && c.rank === card.rank)) {
    throw new FourHundredError(
      'illegal_play',
      `Card ${cardIdStr} is not legal (must follow ${state.trick[0].card.suit})`,
    );
  }

  state.hands[seat] = removeCard(state.hands[seat], card);
  state.trick.push({ seat, card });
  events.push({ type: 'cardPlayed', seat, card, trickSize: state.trick.length });

  if (state.trick.length === 4) {
    const winner = fourHundredTrickWinner(state.trick);
    const result: FourHundredTrickResult = { cards: state.trick.slice(), winner };
    state.lastTrick = result;
    state.tricks[winner] += 1;
    state.tricksDone += 1;
    events.push({ type: 'trickWon', winner, cards: result.cards });
    state.trick = [];
    state.trickLeader = winner;

    if (state.hands.every((h) => h.length === 0)) {
      finishDeal(state, events);
      return;
    }
    state.turn = winner;
    return;
  }

  state.turn = nextFourHundredSeat(seat);
}

function finishDeal(state: FourHundredState, events: FourHundredEvent[]): void {
  const v = state.variant;
  const before: [number, number, number, number] = [
    state.seatScores[0],
    state.seatScores[1],
    state.seatScores[2],
    state.seatScores[3],
  ];
  const bids: [number, number, number, number] = [
    state.bids[0] as number,
    state.bids[1] as number,
    state.bids[2] as number,
    state.bids[3] as number,
  ];
  const tricks: [number, number, number, number] = [
    state.tricks[0],
    state.tricks[1],
    state.tricks[2],
    state.tricks[3],
  ];

  const bidValues: [number, number, number, number] = [0, 0, 0, 0];
  const deltas: [number, number, number, number] = [0, 0, 0, 0];
  const made: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  const after: [number, number, number, number] = [before[0], before[1], before[2], before[3]];

  for (const s of FOUR_HUNDRED_SEATS) {
    const table = before[s] >= FOUR_HUNDRED_RISING_SCORE ? v.scoreTableHigh : v.scoreTableLow;
    const value = table[bids[s]] ?? 0;
    const ok = tricks[s] >= bids[s];
    bidValues[s] = value;
    made[s] = ok;
    deltas[s] = ok ? value : -value;
    after[s] = before[s] + deltas[s];
  }
  state.seatScores = [after[0], after[1], after[2], after[3]];

  const teamScores: [number, number] = [after[0] + after[2], after[1] + after[3]];

  let ended = false;
  let winnerTeam: Team | null = null;
  let loserTeam: Team | null = null;
  let tie = false;
  let instant: 'win' | 'lose' | null = null;
  let instantSeat: Seat | null = null;

  // طلب ١٣ (نمط Pagat اللبناني): أخد كل الأكلات = فريقه يفوز باللعبة فوراً، خسر أكلة = فريقه يخسر.
  const maxBidder = FOUR_HUNDRED_SEATS.find((s) => bids[s] === v.maxBid);
  if (v.bid13WinsGame && maxBidder !== undefined) {
    instantSeat = maxBidder;
    instant = tricks[maxBidder] === FOUR_HUNDRED_HAND_SIZE ? 'win' : 'lose';
    ended = true;
    winnerTeam = instant === 'win' ? fourHundredTeamOf(maxBidder) : ((1 - fourHundredTeamOf(maxBidder)) as Team);
    loserTeam = (1 - winnerTeam) as Team;
  } else if (v.rounds !== null) {
    ended = state.deal >= v.rounds;
    if (ended) {
      if (teamScores[0] === teamScores[1]) tie = true;
      else {
        winnerTeam = teamScores[0] > teamScores[1] ? 0 : 1;
        loserTeam = (1 - winnerTeam) as Team;
      }
    }
  } else {
    const qualifies = (team: Team): boolean => {
      const a = team as Seat;
      const b = fourHundredPartnerOf(a);
      return (after[a] >= v.targetScore && after[b] > 0) || (after[b] >= v.targetScore && after[a] > 0);
    };
    const q0 = qualifies(0);
    const q1 = qualifies(1);
    if (q0 || q1) {
      ended = true;
      if (q0 && q1) {
        if (teamScores[0] === teamScores[1]) tie = true;
        else {
          winnerTeam = teamScores[0] > teamScores[1] ? 0 : 1;
          loserTeam = (1 - winnerTeam) as Team;
        }
      } else {
        winnerTeam = q0 ? 0 : 1;
        loserTeam = (1 - winnerTeam) as Team;
      }
    } else if (state.deal >= FOUR_HUNDRED_SAFETY_DEAL_CAP) {
      ended = true;
      if (teamScores[0] === teamScores[1]) tie = true;
      else {
        winnerTeam = teamScores[0] > teamScores[1] ? 0 : 1;
        loserTeam = (1 - winnerTeam) as Team;
      }
    }
  }

  const summary: FourHundredDealSummary = {
    deal: state.deal,
    dealer: state.dealer,
    bids,
    tricks,
    bidValues,
    deltas,
    made,
    seatScoresBefore: before,
    seatScores: [after[0], after[1], after[2], after[3]],
    teamScores,
    instant,
    instantSeat,
    ended,
    winnerTeam: ended ? winnerTeam : null,
    tie: ended ? tie : false,
  };

  state.dealSummary = summary;
  state.history.push(summary);
  events.push({ type: 'dealScored', summary });

  if (ended) {
    state.phase = 'gameEnd';
    state.tie = tie;
    state.winnerTeam = winnerTeam;
    state.loserTeam = loserTeam;
    if (winnerTeam !== null) {
      const pool = FOUR_HUNDRED_SEATS.filter((s) => fourHundredTeamOf(s) === winnerTeam);
      state.winner = pool.reduce((best, s) => (after[s] > after[best] ? s : best), pool[0]);
    } else {
      state.winner = null;
    }
    events.push({
      type: 'gameEnded',
      winner: state.winner,
      winnerTeam: state.winnerTeam,
      loserTeam: state.loserTeam,
      seatScores: [after[0], after[1], after[2], after[3]],
      tie,
    });
  } else {
    state.phase = 'dealEnd';
  }
}

function applyNextDeal(state: FourHundredState, events: FourHundredEvent[]): void {
  if (state.phase !== 'dealEnd') {
    throw new FourHundredError('wrong_phase', `Cannot start a new deal during ${state.phase}`);
  }
  state.deal += 1;
  state.dealer = nextFourHundredSeat(state.dealer);
  dealCards(state);
  events.push({
    type: 'dealStarted',
    deal: state.deal,
    dealer: state.dealer,
    firstBidder: state.bidOrder[0],
  });
}

/** عدد الجولات الثابت إذا النمط محدد جولات. */
export function fourHundredTotalDeals(state: FourHundredState): number | null {
  return state.variant.rounds;
}
