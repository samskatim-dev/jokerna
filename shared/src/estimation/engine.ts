import { cardId, makeDeck, parseCard, shuffleDeck, type Card, type Suit } from '../cards.ts';
import { createRng } from '../rng.ts';
import type { PlayedCard, Seat, Team } from '../tarneeb/types.ts';
import {
  ESTIMATION_TRUMPS,
  EstimationError,
  TRUMP_STRENGTH,
  type EstimationAction,
  type EstimationApplyResult,
  type EstimationDealSummary,
  type EstimationEvent,
  type EstimationState,
  type EstimationTrump,
  type EstimationVariant,
} from './types.ts';
import {
  DEFAULT_ESTIMATION_VARIANT_ID,
  getEstimationVariant,
  validateEstimationVariant,
} from './variants.ts';

export const ESTIMATION_SEATS: Seat[] = [0, 1, 2, 3];
export const ESTIMATION_HAND_SIZE = 13;

export function nextEstSeat(seat: Seat): Seat {
  return ((seat + 1) % 4) as Seat;
}

export function estPartnerOf(seat: Seat): Seat {
  return ((seat + 2) % 4) as Seat;
}

/** Team 0 = seats 0 & 2, Team 1 = seats 1 & 3. */
export function estTeamOf(seat: Seat): Team {
  return (seat % 2) as Team;
}

export function resolveEstimationVariant(variant?: EstimationVariant | string): EstimationVariant {
  if (!variant) return getEstimationVariant(DEFAULT_ESTIMATION_VARIANT_ID);
  if (typeof variant === 'string') return getEstimationVariant(variant);
  return validateEstimationVariant(variant);
}

export interface CreateEstimationOptions {
  seed: string | number;
  variant?: EstimationVariant | string;
  dealer?: Seat;
}

function isSeat(n: unknown): n is Seat {
  return n === 0 || n === 1 || n === 2 || n === 3;
}

function assertSeat(n: unknown): asserts n is Seat {
  if (!isSeat(n)) throw new EstimationError('bad_seat', `Invalid seat: ${String(n)}`);
}

function requireTurn(state: EstimationState, seat: Seat): void {
  if (seat !== state.turn) {
    throw new EstimationError('out_of_turn', `It is seat ${state.turn}'s turn, not seat ${seat}`);
  }
}

export function createEstimationGame(options: CreateEstimationOptions): EstimationState {
  if (options.seed === undefined || options.seed === null || options.seed === '') {
    throw new EstimationError('bad_seed', 'seed is required for a deterministic game');
  }
  const variant = resolveEstimationVariant(options.variant);
  const dealer: Seat = options.dealer ?? 0;
  const state: EstimationState = {
    schema: 1,
    variant,
    rng: createRng(options.seed),
    deal: 1,
    dealer,
    phase: 'bidding',
    turn: nextEstSeat(dealer),
    hands: [[], [], [], []],
    bids: [],
    highest: null,
    passesSinceBid: 0,
    dashSeats: [],
    caller: null,
    bid: null,
    trump: null,
    estimates: [null, null, null, null],
    estimateOrder: [],
    lastEstimator: null,
    riskSeat: null,
    riskLevel: 0,
    estimateSum: 0,
    trick: [],
    trickLeader: null,
    tricksWon: [0, 0, 0, 0],
    lastTrick: null,
    multiplier: 1,
    dealDelta: [0, 0, 0, 0],
    dealSummary: null,
    scores: [0, 0, 0, 0],
    history: [],
    winner: null,
    winnerTeam: null,
    tie: false,
    seq: 0,
  };
  dealCards(state);
  return state;
}

function dealCards(state: EstimationState): void {
  const deck = shuffleDeck(makeDeck(), state.rng);
  const hands: Card[][] = [[], [], [], []];
  const first = nextEstSeat(state.dealer);
  for (let i = 0; i < deck.length; i++) hands[(first + i) % 4].push(deck[i]);
  state.hands = hands;
  state.bids = [];
  state.highest = null;
  state.passesSinceBid = 0;
  state.dashSeats = [];
  state.caller = null;
  state.bid = null;
  state.trump = null;
  state.estimates = [null, null, null, null];
  state.estimateOrder = [];
  state.lastEstimator = null;
  state.riskSeat = null;
  state.riskLevel = 0;
  state.estimateSum = 0;
  state.trick = [];
  state.trickLeader = null;
  state.tricksWon = [0, 0, 0, 0];
  state.lastTrick = null;
  state.dealDelta = [0, 0, 0, 0];
  state.dealSummary = null;
  state.phase = 'bidding';
  state.turn = nextEstSeat(state.dealer);
}

export function activeSeats(state: EstimationState): Seat[] {
  return ESTIMATION_SEATS.filter((s) => !state.dashSeats.includes(s));
}

export function nextActiveSeat(state: EstimationState, from: Seat): Seat {
  for (let i = 1; i <= 4; i++) {
    const s = ((from + i) % 4) as Seat;
    if (!state.dashSeats.includes(s)) return s;
  }
  return from;
}

function allowedTrumps(variant: EstimationVariant): EstimationTrump[] {
  return variant.allowNoTrump ? ESTIMATION_TRUMPS.slice() : ESTIMATION_TRUMPS.filter((t) => t !== 'NT');
}

/** Every legal bid right now (strictly higher than the current highest: more tricks, or same tricks with a stronger trump). */
export function legalEstimationBids(state: EstimationState): { tricks: number; trump: EstimationTrump }[] {
  if (state.phase !== 'bidding') return [];
  const out: { tricks: number; trump: EstimationTrump }[] = [];
  const minTricks = Math.max(state.variant.minBid, state.highest ? state.highest.tricks : state.variant.minBid);
  const trumps = allowedTrumps(state.variant);
  for (let t = minTricks; t <= ESTIMATION_HAND_SIZE; t++) {
    for (const tr of trumps) {
      if (state.highest && t === state.highest.tricks && TRUMP_STRENGTH[tr] <= TRUMP_STRENGTH[state.highest.trump]) continue;
      out.push({ tricks: t, trump: tr });
    }
  }
  return out;
}

/** Legal estimate values for the seat whose turn it is. */
export function legalEstimates(state: EstimationState, seat: Seat): number[] {
  if (state.phase !== 'estimating' || state.turn !== seat || state.bid === null) return [];
  const max = Math.min(state.bid, ESTIMATION_HAND_SIZE);
  const out: number[] = [];
  const others = state.estimates.reduce<number>((sum, v, i) => (i !== seat && v !== null ? sum + v : sum), 0);
  for (let v = 0; v <= max; v++) {
    if (seat === state.lastEstimator && state.variant.forbidTotal13 && others + v === 13) continue;
    out.push(v);
  }
  return out;
}

function estHasSuit(hand: Card[], suit: Suit): boolean {
  return hand.some((c) => c.suit === suit);
}

/** Legal cards to play: follow the led suit when possible, otherwise anything. */
export function legalEstimationPlays(state: EstimationState, seat: Seat): Card[] {
  if (state.phase !== 'playing' || state.turn !== seat) return [];
  const hand = state.hands[seat] ?? [];
  if (hand.length === 0) return [];
  if (state.trick.length === 0) return hand.slice();
  const led = state.trick[0].card.suit;
  const follows = hand.filter((c) => c.suit === led);
  return follows.length > 0 ? follows : hand.slice();
}

/** Highest trump wins; otherwise the highest card of the led suit. NT = no trumps. */
export function estimationTrickWinner(trick: PlayedCard[], trump: EstimationTrump | null): Seat {
  if (trick.length === 0) throw new EstimationError('empty_trick', 'No cards in trick');
  const led = trick[0].card.suit;
  const trumpSuit: Suit | null = trump && trump !== 'NT' ? trump : null;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    if (beats(cur.card, best.card, led, trumpSuit)) best = cur;
  }
  return best.seat;
}

function beats(challenger: Card, holder: Card, led: Suit, trump: Suit | null): boolean {
  const cTrump = trump !== null && challenger.suit === trump;
  const hTrump = trump !== null && holder.suit === trump;
  if (cTrump && !hTrump) return true;
  if (!cTrump && hTrump) return false;
  if (cTrump && hTrump) return challenger.rank > holder.rank;
  if (challenger.suit === led && holder.suit !== led) return true;
  if (challenger.suit !== led && holder.suit === led) return false;
  if (challenger.suit === led && holder.suit === led) return challenger.rank > holder.rank;
  return false;
}

export function applyEstimationAction(prev: EstimationState, action: EstimationAction): EstimationApplyResult {
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
    throw new EstimationError('bad_action', 'Action must be an object with a type');
  }
  const state: EstimationState = structuredClone(prev);
  const events: EstimationEvent[] = [];
  state.seq = prev.seq + 1;

  switch (action.type) {
    case 'bid':
      applyBid(state, action.seat, action.tricks, action.trump, events);
      break;
    case 'pass':
      applyPass(state, action.seat, events);
      break;
    case 'dashCoul':
      applyDashCoul(state, action.seat, events);
      break;
    case 'estimate':
      applyEstimate(state, action.seat, action.value, events);
      break;
    case 'play':
      applyPlay(state, action.seat, action.card, events);
      break;
    case 'nextDeal':
      applyNextDeal(state, events);
      break;
    default:
      throw new EstimationError('unknown_action', `Unknown action type: ${String((action as { type?: unknown }).type)}`);
  }
  return { state, events };
}

function applyBid(
  state: EstimationState,
  seat: Seat,
  tricks: number,
  trump: EstimationTrump,
  events: EstimationEvent[],
): void {
  if (state.phase !== 'bidding') throw new EstimationError('wrong_phase', `Cannot bid during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  if (!Number.isInteger(tricks)) throw new EstimationError('bad_bid', 'Bid tricks must be an integer');
  if (!ESTIMATION_TRUMPS.includes(trump)) throw new EstimationError('bad_trump', `Unknown trump: ${String(trump)}`);
  if (trump === 'NT' && !state.variant.allowNoTrump) {
    throw new EstimationError('bad_trump', 'No-trump is not allowed in this variant');
  }
  if (tricks < state.variant.minBid || tricks > ESTIMATION_HAND_SIZE) {
    throw new EstimationError('bid_range', `Bid must be between ${state.variant.minBid} and ${ESTIMATION_HAND_SIZE}`);
  }
  const legal = legalEstimationBids(state);
  if (!legal.some((b) => b.tricks === tricks && b.trump === trump)) {
    throw new EstimationError('bid_too_low', `Bid ${tricks} ${trump} does not beat the current highest bid`);
  }
  state.bids.push({ seat, kind: 'bid', tricks, trump });
  state.highest = { seat, tricks, trump };
  state.passesSinceBid = 0;
  events.push({ type: 'bid', seat, tricks, trump });
  state.turn = nextActiveSeat(state, seat);
}

function applyPass(state: EstimationState, seat: Seat, events: EstimationEvent[]): void {
  if (state.phase !== 'bidding') throw new EstimationError('wrong_phase', `Cannot pass during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  state.bids.push({ seat, kind: 'pass' });
  state.passesSinceBid += 1;
  events.push({ type: 'pass', seat });

  const activeCount = 4 - state.dashSeats.length;
  if (state.highest) {
    if (state.passesSinceBid >= activeCount - 1) {
      endAuction(state, events);
      return;
    }
  } else if (state.passesSinceBid >= activeCount) {
    // Everyone passed without a bid: throw in and redeal to the same dealer.
    dealCards(state);
    events.push({ type: 'redealt', dealer: state.dealer });
    return;
  }
  state.turn = nextActiveSeat(state, seat);
}

function applyDashCoul(state: EstimationState, seat: Seat, events: EstimationEvent[]): void {
  if (state.phase !== 'bidding') throw new EstimationError('wrong_phase', `Cannot call dash during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  if (!state.variant.allowDashCoul) throw new EstimationError('dash_disabled', 'Dash calls are off in this variant');
  if (state.highest) throw new EstimationError('dash_closed', 'Dash calls are only allowed before the first bid');
  if (state.passesSinceBid > 0) throw new EstimationError('dash_closed', 'Dash calls must come before anyone passes');
  if (state.dashSeats.length >= 2) throw new EstimationError('dash_full', 'At most two dash calls per deal');
  state.bids.push({ seat, kind: 'dash' });
  state.dashSeats.push(seat);
  events.push({ type: 'dashCoul', seat });
  state.turn = nextActiveSeat(state, seat);
}

function endAuction(state: EstimationState, events: EstimationEvent[]): void {
  const high = state.highest as NonNullable<EstimationState['highest']>;
  state.caller = high.seat;
  state.bid = high.tricks;
  state.trump = high.trump;
  state.estimates = [null, null, null, null];
  for (const s of state.dashSeats) state.estimates[s] = 0;
  state.estimates[high.seat] = high.tricks;
  events.push({ type: 'biddingEnded', caller: high.seat, tricks: high.tricks, trump: high.trump });

  const order: Seat[] = [];
  let cur = nextEstSeat(high.seat);
  for (let i = 0; i < 3; i++) {
    if (cur !== high.seat && !state.dashSeats.includes(cur)) order.push(cur);
    cur = nextEstSeat(cur);
  }
  state.estimateOrder = order;
  state.lastEstimator = order.length > 0 ? order[order.length - 1] : null;
  if (order.length === 0) {
    startPlay(state, events);
    return;
  }
  state.phase = 'estimating';
  state.turn = order[0];
}

function applyEstimate(state: EstimationState, seat: Seat, value: number, events: EstimationEvent[]): void {
  if (state.phase !== 'estimating') throw new EstimationError('wrong_phase', `Cannot estimate during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  if (!Number.isInteger(value) || value < 0 || value > (state.bid as number)) {
    throw new EstimationError('bad_estimate', `Estimate must be an integer between 0 and ${state.bid}`);
  }
  if (seat === state.lastEstimator && state.variant.forbidTotal13) {
    const others = state.estimates.reduce<number>((sum, v, i) => (i !== seat && v !== null ? sum + v : sum), 0);
    if (others + value === 13) {
      throw new EstimationError('total_13', 'مجموع التقديرات ما بينفع يكون ١٣ — اختر رقم تاني');
    }
  }
  state.estimates[seat] = value;
  events.push({ type: 'estimate', seat, value });

  const idx = state.estimateOrder.indexOf(seat);
  if (idx >= 0 && idx < state.estimateOrder.length - 1) {
    state.turn = state.estimateOrder[idx + 1];
    return;
  }
  startPlay(state, events);
}

function startPlay(state: EstimationState, events: EstimationEvent[]): void {
  const est = state.estimates.map((v) => v ?? 0) as number[];
  state.estimates = est;
  const sum = est[0] + est[1] + est[2] + est[3];
  state.estimateSum = sum;
  const diff = Math.abs(13 - sum);
  if (state.variant.risk && state.lastEstimator !== null && diff >= 1 && diff <= 3) {
    state.riskSeat = state.lastEstimator;
    state.riskLevel = diff;
  } else {
    state.riskSeat = null;
    state.riskLevel = 0;
  }
  state.phase = 'playing';
  state.trick = [];
  state.trickLeader = state.caller;
  state.turn = state.caller as Seat;
  state.tricksWon = [0, 0, 0, 0];
  state.lastTrick = null;
  events.push({
    type: 'estimatingEnded',
    sum,
    over: sum > 13,
    riskSeat: state.riskSeat,
    riskLevel: state.riskLevel,
  });
}

function applyPlay(state: EstimationState, seat: Seat, cardStr: string, events: EstimationEvent[]): void {
  if (state.phase !== 'playing') throw new EstimationError('wrong_phase', `Cannot play a card during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  let card: Card;
  try {
    card = parseCard(cardStr);
  } catch {
    throw new EstimationError('bad_card', `Invalid card: ${String(cardStr)}`);
  }
  const hand = state.hands[seat];
  const idx = hand.findIndex((c) => c.suit === card.suit && c.rank === card.rank);
  if (idx === -1) throw new EstimationError('card_not_in_hand', `Seat ${seat} does not hold ${cardStr}`);
  const legal = legalEstimationPlays(state, seat);
  if (!legal.some((c) => c.suit === card.suit && c.rank === card.rank)) {
    const led = state.trick.length > 0 ? state.trick[0].card.suit : null;
    throw new EstimationError('must_follow_suit', `Must follow ${led ?? 'the lead'}`);
  }
  hand.splice(idx, 1);
  state.trick.push({ seat, card });
  events.push({ type: 'cardPlayed', seat, card, trickSize: state.trick.length });

  if (state.trick.length < 4) {
    state.turn = nextEstSeat(seat);
    return;
  }
  const trick = state.trick.slice();
  const winner = estimationTrickWinner(trick, state.trump);
  state.tricksWon[winner] += 1;
  state.lastTrick = { cards: trick, winner };
  events.push({ type: 'trickWon', winner, cards: trick });
  state.trick = [];
  state.trickLeader = winner;
  state.turn = winner;
  if (state.hands.every((h) => h.length === 0)) scoreDeal(state, events);
}

export function teamTotals(state: EstimationState): [number, number] {
  return [state.scores[0] + state.scores[2], state.scores[1] + state.scores[3]];
}

export function teamDeltas(state: EstimationState): [number, number] {
  return [state.dealDelta[0] + state.dealDelta[2], state.dealDelta[1] + state.dealDelta[3]];
}

function scoreDeal(state: EstimationState, events: EstimationEvent[]): void {
  const est = state.estimates.map((v) => v ?? 0) as number[];
  const actual = state.tricksWon;
  const exactSeats: Seat[] = [];
  for (let s = 0; s < 4; s++) if (est[s] === actual[s]) exactSeats.push(s as Seat);
  const noExact = exactSeats.length === 0;
  const carry = noExact && state.variant.carryDouble;

  const delta: [number, number, number, number] = [0, 0, 0, 0];
  if (!carry) {
    for (let s = 0; s < 4; s++) {
      let pts = 0;
      if (est[s] === actual[s]) {
        pts = state.variant.exactPlusTen ? 10 + est[s] : 10 * est[s];
        if (state.variant.bonus) {
          if (s === state.caller) pts += 10;
          else if (state.bid !== null && state.bid > 0 && est[s] === state.bid) pts += 10;
          if (exactSeats.length === 1) pts += 10;
        }
      } else if (state.variant.missPenalty) {
        pts = -Math.abs(est[s] - actual[s]);
      }
      if (state.riskSeat === s && state.riskLevel > 0) pts *= state.riskLevel + 1;
      delta[s] = pts * state.multiplier;
    }
  }
  const nextMultiplier = carry ? Math.min(state.multiplier * 2, 8) : 1;

  state.dealDelta = [delta[0], delta[1], delta[2], delta[3]];
  state.scores = [
    state.scores[0] + delta[0],
    state.scores[1] + delta[1],
    state.scores[2] + delta[2],
    state.scores[3] + delta[3],
  ];
  const teams = teamTotals(state);
  const withSeat = exactSeats.find((s) => s !== state.caller && state.bid !== null && state.bid > 0 && est[s] === state.bid) ?? null;

  const summary: EstimationDealSummary = {
    deal: state.deal,
    dealer: state.dealer,
    caller: state.caller as Seat,
    bid: state.bid as number,
    trump: state.trump as EstimationTrump,
    dashSeats: state.dashSeats.slice(),
    estimates: [est[0], est[1], est[2], est[3]],
    tricks: [actual[0], actual[1], actual[2], actual[3]],
    delta: [delta[0], delta[1], delta[2], delta[3]],
    scores: [state.scores[0], state.scores[1], state.scores[2], state.scores[3]],
    teamTotals: [teams[0], teams[1]],
    estimateSum: state.estimateSum,
    over: state.estimateSum > 13,
    noExact,
    nextMultiplier,
    riskSeat: state.riskSeat,
    riskLevel: state.riskLevel,
    withSeat,
    exactSeats,
  };
  state.dealSummary = summary;
  state.history.push(summary);
  events.push({ type: 'dealScored', summary });

  let ended = false;
  const target = state.variant.targetScore;
  if (state.variant.rounds !== null) {
    ended = state.deal >= state.variant.rounds;
  } else if (target !== null) {
    ended = state.variant.teams ? Math.max(teams[0], teams[1]) >= target : Math.max(...state.scores) >= target;
  }
  if (state.deal >= 200) ended = true;

  if (ended) {
    state.phase = 'gameEnd';
    if (state.variant.teams) {
      const top = Math.max(teams[0], teams[1]);
      const winners: Team[] = ([0, 1] as Team[]).filter((t) => teams[t] === top);
      state.tie = winners.length > 1;
      state.winnerTeam = winners[0];
      const pool: Seat[] = winners.length > 1 ? [0, 1, 2, 3] : [0, 1, 2, 3].filter((s) => estTeamOf(s as Seat) === winners[0]) as Seat[];
      state.winner = pool.reduce((best, s) => (state.scores[s] > state.scores[best] ? s : best), pool[0]);
    } else {
      const top = Math.max(...state.scores);
      const tops = ([0, 1, 2, 3] as Seat[]).filter((s) => state.scores[s] === top);
      state.tie = tops.length > 1;
      state.winner = tops[0];
    }
    events.push({
      type: 'gameEnded',
      winner: state.winner,
      winnerTeam: state.winnerTeam,
      scores: [state.scores[0], state.scores[1], state.scores[2], state.scores[3]],
    });
  } else {
    state.phase = 'roundEnd';
  }
}

function applyNextDeal(state: EstimationState, events: EstimationEvent[]): void {
  if (state.phase !== 'roundEnd') throw new EstimationError('wrong_phase', `Cannot start a new deal during ${state.phase}`);
  const carry = state.dealSummary?.nextMultiplier ?? 1;
  state.deal += 1;
  state.dealer = nextEstSeat(state.dealer);
  state.multiplier = carry;
  dealCards(state);
  events.push({ type: 'dealStarted', deal: state.deal, dealer: state.dealer });
}

/** Total deals when the variant plays a fixed number of deals. */
export function estimationTotalDeals(state: EstimationState): number | null {
  return state.variant.rounds;
}
