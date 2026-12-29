import { cardId, makeDeck, parseCard, shuffleDeck, SUITS, type Card, type Suit } from '../cards.ts';
import { createRng } from '../rng.ts';
import type { PlayedCard, Seat } from '../tarneeb/types.ts';
import {
  CONTRACT_INFO,
  TRIX_CONTRACTS,
  TRIX_SCORING,
  TrixError,
  type TrixAction,
  type TrixApplyResult,
  type TrixContract,
  type TrixDealSummary,
  type TrixEvent,
  type TrixState,
  type TrixVariant,
} from './types.ts';
import { DEFAULT_TRIX_VARIANT_ID, getTrixVariant, validateTrixVariant } from './variants.ts';

export const TRIX_SEATS: Seat[] = [0, 1, 2, 3];
export const CARDS_PER_HAND = 13;
export const CONTRACTS_PER_KINGDOM = 5;
export const TRIX_PLAY_ORDER: Seat[] = [0, 1, 2, 3];

export function nextTrixSeat(seat: Seat): Seat {
  return ((seat + 1) % 4) as Seat;
}

export function resolveTrixVariant(variant?: TrixVariant | string): TrixVariant {
  if (!variant) return getTrixVariant(DEFAULT_TRIX_VARIANT_ID);
  if (typeof variant === 'string') return getTrixVariant(variant);
  return validateTrixVariant(variant);
}

function emptyLayout(): Record<Suit, { low: number; high: number } | null> {
  return { s: null, h: null, d: null, c: null };
}

export interface CreateTrixOptions {
  seed: string | number;
  variant?: TrixVariant | string;
}

export function createTrixGame(options: CreateTrixOptions): TrixState {
  if (options.seed === undefined || options.seed === null || options.seed === '') {
    throw new TrixError('bad_seed', 'seed is required for a deterministic game');
  }
  const variant = resolveTrixVariant(options.variant);
  const rng = createRng(options.seed);
  const state: TrixState = {
    schema: 1,
    variant,
    scoring: { ...TRIX_SCORING, trix: [...TRIX_SCORING.trix] as [number, number, number, number] },
    rng,
    deal: 1,
    kingdom: 0,
    king: 0,
    usedContracts: [],
    contract: null,
    phase: 'choosing',
    turn: 0,
    hands: [[], [], [], []],
    trick: [],
    trickLeader: null,
    tricksWon: [0, 0, 0, 0],
    queenTakers: [0, 0, 0, 0],
    diamondTakers: [0, 0, 0, 0],
    kingTaker: null,
    lastTrick: null,
    layout: emptyLayout(),
    finished: [],
    passStreak: 0,
    doubledKing: false,
    doubledKingHolder: null,
    doubledQueens: [],
    doubleQueue: [],
    dealDelta: [0, 0, 0, 0],
    dealSummary: null,
    scores: [0, 0, 0, 0],
    history: [],
    winner: null,
    tie: false,
    seq: 0,
  };
  dealCards(state);
  state.king = variant.firstKing === 'seatZero' ? 0 : findKingBySevenOfHearts(state);
  state.turn = state.king;
  return state;
}

function findKingBySevenOfHearts(state: TrixState): Seat {
  for (let s = 0; s < 4; s++) {
    if (state.hands[s].some((c) => c.suit === 'h' && c.rank === 7)) return s as Seat;
  }
  return 0;
}

function dealCards(state: TrixState): void {
  const deck = shuffleDeck(makeDeck(), state.rng);
  const hands: Card[][] = [[], [], [], []];
  for (let i = 0; i < deck.length; i++) hands[i % 4].push(deck[i]);
  state.hands = hands;
  state.contract = null;
  state.phase = 'choosing';
  state.turn = state.king;
  state.trick = [];
  state.trickLeader = null;
  state.tricksWon = [0, 0, 0, 0];
  state.queenTakers = [0, 0, 0, 0];
  state.diamondTakers = [0, 0, 0, 0];
  state.kingTaker = null;
  state.lastTrick = null;
  state.layout = emptyLayout();
  state.finished = [];
  state.passStreak = 0;
  state.doubledKing = false;
  state.doubledKingHolder = null;
  state.doubledQueens = [];
  state.doubleQueue = [];
  state.dealDelta = [0, 0, 0, 0];
  state.dealSummary = null;
}

/** Who (if anyone) can force a redeal when Trix is announced: 4 twos, or 3 twos + the 3 of the 4th suit. */
export function twosRedealSeat(state: TrixState): Seat | null {
  for (let s = 0; s < 4; s++) {
    const hand = state.hands[s];
    const twos = hand.filter((c) => c.rank === 2);
    if (twos.length === 4) return s as Seat;
    if (twos.length === 3) {
      const missing = SUITS.find((su) => !twos.some((c) => c.suit === su));
      if (missing && hand.some((c) => c.suit === missing && c.rank === 3)) return s as Seat;
    }
  }
  return null;
}

export function legalContracts(state: TrixState): TrixContract[] {
  if (state.phase !== 'choosing') return [];
  return TRIX_CONTRACTS.filter((c) => !state.usedContracts.includes(c));
}

function eligibleDoubleCards(state: TrixState, seat: Seat): Card[] {
  if (state.contract === null) return [];
  const hand = state.hands[seat] ?? [];
  if (state.contract === 'kingOfHearts') {
    if (state.doubledKing) return [];
    return hand.filter((c) => c.suit === 'h' && c.rank === 13);
  }
  if (state.contract === 'queens') {
    return hand.filter((c) => c.rank === 12 && !state.doubledQueens.some((d) => d.card === cardId(c)));
  }
  return [];
}

/** Cards this seat is allowed to double right now (during the doubling phase). */
export function doublableCards(state: TrixState, seat: Seat): Card[] {
  if (state.phase !== 'doubling') return [];
  return eligibleDoubleCards(state, seat);
}

/** Legal cards for a trick contract (follow suit; hearts-lead restriction in King of Hearts). */
export function legalTrickCards(state: TrixState, seat: Seat): Card[] {
  if (state.phase !== 'playing' || state.contract === null || state.contract === 'trix') return [];
  const hand = state.hands[seat] ?? [];
  if (hand.length === 0) return [];
  if (state.trick.length === 0) {
    if (state.contract === 'kingOfHearts' && state.variant.heartsLeadRestricted) {
      const nonHearts = hand.filter((c) => c.suit !== 'h');
      if (nonHearts.length > 0) return nonHearts;
    }
    return hand.slice();
  }
  const led = state.trick[0].card.suit;
  const follow = hand.filter((c) => c.suit === led);
  return follow.length > 0 ? follow : hand.slice();
}

/** Is this card a legal play on the current Trix layout? */
export function isTrixLegal(state: TrixState, card: Card): boolean {
  const cell = state.layout[card.suit];
  if (!cell) return card.rank === 11;
  return card.rank === cell.high + 1 || card.rank === cell.low - 1;
}

export function legalTrixPlays(state: TrixState, seat: Seat): Card[] {
  if (state.phase !== 'playing' || state.contract !== 'trix') return [];
  const hand = state.hands[seat] ?? [];
  return hand.filter((c) => isTrixLegal(state, c));
}

/** Legal plays for whichever contract is live. */
export function legalPlays(state: TrixState, seat: Seat): Card[] {
  return state.contract === 'trix' ? legalTrixPlays(state, seat) : legalTrickCards(state, seat);
}

export function mustPass(state: TrixState, seat: Seat): boolean {
  return (
    state.phase === 'playing' &&
    state.contract === 'trix' &&
    state.turn === seat &&
    legalTrixPlays(state, seat).length === 0
  );
}

function isSeat(n: unknown): n is Seat {
  return n === 0 || n === 1 || n === 2 || n === 3;
}

function assertSeat(n: unknown): asserts n is Seat {
  if (!isSeat(n)) throw new TrixError('bad_seat', `Invalid seat: ${String(n)}`);
}

function requireTurn(state: TrixState, seat: Seat): void {
  if (seat !== state.turn) {
    throw new TrixError('out_of_turn', `It is seat ${state.turn}'s turn, not seat ${seat}`);
  }
}

/** Highest card of the led suit wins; there are no trumps. */
export function trickWinnerNoTrump(trick: PlayedCard[]): Seat {
  if (trick.length === 0) throw new TrixError('empty_trick', 'No cards in trick');
  const led = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    if (cur.card.suit === led && (best.card.suit !== led || cur.card.rank > best.card.rank)) best = cur;
  }
  return best.seat;
}

function sum4(a: [number, number, number, number]): number {
  return a[0] + a[1] + a[2] + a[3];
}

export function applyTrixAction(prev: TrixState, action: TrixAction): TrixApplyResult {
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
    throw new TrixError('bad_action', 'Action must be an object with a type');
  }
  const state: TrixState = structuredClone(prev);
  const events: TrixEvent[] = [];
  state.seq = prev.seq + 1;

  switch (action.type) {
    case 'chooseContract':
      applyChooseContract(state, action.seat, action.contract, events);
      break;
    case 'decideDouble':
      applyDecideDouble(state, action.seat, action.cards, events);
      break;
    case 'play':
      applyPlay(state, action.seat, action.card, events);
      break;
    case 'pass':
      applyPass(state, action.seat, events);
      break;
    case 'nextDeal':
      applyNextDeal(state, events);
      break;
    default:
      throw new TrixError('unknown_action', `Unknown action type: ${String((action as { type?: unknown }).type)}`);
  }
  return { state, events };
}

function applyChooseContract(state: TrixState, seat: Seat, contract: TrixContract, events: TrixEvent[]): void {
  if (state.phase !== 'choosing') throw new TrixError('wrong_phase', `Cannot choose a contract during ${state.phase}`);
  assertSeat(seat);
  if (seat !== state.king) throw new TrixError('not_king', 'Only the kingdom owner chooses the contract');
  if (!TRIX_CONTRACTS.includes(contract)) throw new TrixError('bad_contract', `Unknown contract: ${String(contract)}`);
  if (state.usedContracts.includes(contract)) {
    throw new TrixError('contract_used', `Contract ${contract} was already played in this kingdom`);
  }

  if (contract === 'trix' && state.variant.redealTwos && twosRedealSeat(state) !== null) {
    // Cards are thrown in and redealt; the king chooses again from the same remaining contracts.
    dealCards(state);
    events.push({ type: 'redealt', king: state.king, reason: 'twos' });
    return;
  }

  state.contract = contract;
  state.usedContracts.push(contract);
  events.push({ type: 'contractChosen', seat, contract });

  if (state.variant.doubling && (contract === 'kingOfHearts' || contract === 'queens')) {
    const eligible: Seat[] = [];
    for (let i = 0; i < 4; i++) {
      const s = ((state.king + i) % 4) as Seat;
      if (eligibleDoubleCards(state, s).length > 0) eligible.push(s);
    }
    if (eligible.length > 0) {
      state.doubleQueue = eligible;
      state.phase = 'doubling';
      state.turn = eligible[0];
      return;
    }
  }
  startPlay(state);
}

function startPlay(state: TrixState): void {
  state.phase = 'playing';
  state.trick = [];
  state.trickLeader = state.king;
  state.turn = state.king;
  state.passStreak = 0;
}

function applyDecideDouble(state: TrixState, seat: Seat, cards: string[], events: TrixEvent[]): void {
  if (state.phase !== 'doubling') throw new TrixError('wrong_phase', `Cannot double during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  if (state.doubleQueue.length === 0 || state.doubleQueue[0] !== seat) {
    throw new TrixError('out_of_turn', 'Not this seat’s doubling decision');
  }
  const allowed = doublableCards(state, seat).map(cardId);
  const chosen = Array.isArray(cards) ? cards.slice() : [];
  for (const id of chosen) {
    if (!allowed.includes(id)) throw new TrixError('bad_double', `Seat ${seat} cannot double ${String(id)}`);
  }
  if (state.contract === 'kingOfHearts') {
    if (chosen.length > 0) {
      state.doubledKing = true;
      state.doubledKingHolder = seat;
    }
  } else if (state.contract === 'queens') {
    const seen = new Set<string>();
    for (const id of chosen) {
      if (seen.has(id)) continue;
      seen.add(id);
      state.doubledQueens.push({ card: id, holder: seat });
    }
  }
  if (chosen.length > 0 && state.contract !== null) {
    events.push({ type: 'doubled', seat, cards: chosen, contract: state.contract });
  }
  state.doubleQueue.shift();
  if (state.doubleQueue.length > 0) {
    state.turn = state.doubleQueue[0];
    return;
  }
  startPlay(state);
}

function applyPlay(state: TrixState, seat: Seat, cardStr: string, events: TrixEvent[]): void {
  if (state.phase !== 'playing') throw new TrixError('wrong_phase', `Cannot play a card during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  let card: Card;
  try {
    card = parseCard(cardStr);
  } catch {
    throw new TrixError('bad_card', `Invalid card: ${String(cardStr)}`);
  }
  const hand = state.hands[seat];
  const idx = hand.findIndex((c) => c.suit === card.suit && c.rank === card.rank);
  if (idx === -1) throw new TrixError('card_not_in_hand', `Seat ${seat} does not hold ${cardStr}`);

  if (state.contract === 'trix') {
    applyTrixPlay(state, seat, hand, idx, card, events);
    return;
  }

  const legal = legalTrickCards(state, seat);
  if (!legal.some((c) => c.suit === card.suit && c.rank === card.rank)) {
    if (state.trick.length === 0 && state.contract === 'kingOfHearts') {
      throw new TrixError('hearts_lead_restricted', 'لا يجوز نزول الكبة وعلى اللاعب ألوان أخرى');
    }
    const led = state.trick.length > 0 ? state.trick[0].card.suit : null;
    throw new TrixError('must_follow_suit', `Must follow ${led ?? 'the lead'}`);
  }

  hand.splice(idx, 1);
  state.trick.push({ seat, card });
  events.push({ type: 'cardPlayed', seat, card, trickSize: state.trick.length });

  if (state.trick.length < 4) {
    state.turn = nextTrixSeat(seat);
    return;
  }
  resolveTrick(state, events);
}

function resolveTrick(state: TrixState, events: TrixEvent[]): void {
  const trick = state.trick.slice();
  const winner = trickWinnerNoTrump(trick);
  const leader = trick[0].seat;
  const contract = state.contract as TrixContract;

  const before: [number, number, number, number] = [
    state.dealDelta[0],
    state.dealDelta[1],
    state.dealDelta[2],
    state.dealDelta[3],
  ];
  state.tricksWon[winner] += 1;

  if (contract === 'collections') {
    state.dealDelta[winner] -= state.scoring.trick;
  } else if (contract === 'diamonds') {
    const count = trick.filter((pc) => pc.card.suit === 'd').length;
    if (count > 0) {
      state.diamondTakers[winner] += count;
      state.dealDelta[winner] -= count * state.scoring.diamond;
    }
  } else if (contract === 'queens') {
    for (const pc of trick) {
      if (pc.card.rank === 12) {
        state.queenTakers[winner] += 1;
        applyQueenPenalty(state, winner, leader, pc.card);
      }
    }
  } else if (contract === 'kingOfHearts') {
    const hasKing = trick.some((pc) => pc.card.suit === 'h' && pc.card.rank === 13);
    if (hasKing) {
      state.kingTaker = winner;
      applyKingPenalty(state, winner, leader);
    }
  }

  const penalty =
    before[0] - state.dealDelta[0] +
    before[1] - state.dealDelta[1] +
    before[2] - state.dealDelta[2] +
    before[3] - state.dealDelta[3];

  state.lastTrick = { cards: trick, winner, penalty };
  events.push({ type: 'trickWon', winner, cards: trick, penalty });

  state.trick = [];
  state.trickLeader = winner;
  state.turn = winner;

  // A deal ends as soon as the last penalty card has been taken (or all 13 tricks are done).
  if (contract === 'kingOfHearts' && state.kingTaker !== null) {
    finishDeal(state, events);
    return;
  }
  if (contract === 'queens' && sum4(state.queenTakers) === 4) {
    finishDeal(state, events);
    return;
  }
  if (contract === 'diamonds' && sum4(state.diamondTakers) === 13) {
    finishDeal(state, events);
    return;
  }
  if (state.hands.every((h) => h.length === 0)) {
    finishDeal(state, events);
  }
}

function applyKingPenalty(state: TrixState, winner: Seat, leader: Seat): void {
  const points = state.scoring.kingOfHearts;
  if (!state.doubledKing || state.doubledKingHolder === null) {
    state.dealDelta[winner] -= points;
    return;
  }
  const holder = state.doubledKingHolder;
  if (winner === holder) {
    if (leader === holder) {
      // The holder led the king himself and it won: just the normal penalty.
      state.dealDelta[holder] -= points;
    } else {
      state.dealDelta[holder] -= points * 2;
      state.dealDelta[leader] += points;
    }
  } else {
    state.dealDelta[winner] -= points * 2;
    state.dealDelta[holder] += points;
  }
}

function applyQueenPenalty(state: TrixState, winner: Seat, leader: Seat, card: Card): void {
  const points = state.scoring.queen;
  const id = cardId(card);
  const dq = state.doubledQueens.find((d) => d.card === id);
  if (!dq) {
    state.dealDelta[winner] -= points;
    return;
  }
  const holder = dq.holder;
  if (winner === holder) {
    if (leader === holder) {
      state.dealDelta[holder] -= points;
    } else {
      state.dealDelta[holder] -= points * 2;
      state.dealDelta[leader] += points;
    }
  } else {
    state.dealDelta[winner] -= points * 2;
    state.dealDelta[holder] += points;
  }
}

function applyTrixPlay(
  state: TrixState,
  seat: Seat,
  hand: Card[],
  idx: number,
  card: Card,
  events: TrixEvent[],
): void {
  const legal = legalTrixPlays(state, seat);
  if (legal.length === 0) {
    throw new TrixError('must_pass', 'ما عندك ورقة قانونية على المكشوف — لازم «باص»');
  }
  const ok = legal.some((c) => c.suit === card.suit && c.rank === card.rank);
  if (!ok) {
    throw new TrixError('illegal_trix_play', 'الورقة لازم تكون ولد (J) أو واحد أعلى/أوطى من المكشوف');
  }
  hand.splice(idx, 1);
  const cell = state.layout[card.suit];
  if (!cell) {
    state.layout[card.suit] = { low: card.rank, high: card.rank };
  } else if (card.rank === cell.high + 1) {
    cell.high = card.rank;
  } else {
    cell.low = card.rank;
  }
  state.passStreak = 0;
  events.push({ type: 'trixPlayed', seat, card, remaining: hand.length });

  if (hand.length === 0) {
    state.finished.push(seat);
    events.push({ type: 'playerOut', seat, place: state.finished.length });
    if (state.finished.length === 3) {
      finishDeal(state, events);
      return;
    }
  }
  state.turn = nextActiveSeat(state, seat);
}

function nextActiveSeat(state: TrixState, from: Seat): Seat {
  for (let i = 1; i <= 4; i++) {
    const s = ((from + i) % 4) as Seat;
    if (!state.finished.includes(s) && state.hands[s].length > 0) return s;
  }
  return from;
}

function applyPass(state: TrixState, seat: Seat, events: TrixEvent[]): void {
  if (state.phase !== 'playing' || state.contract !== 'trix') {
    throw new TrixError('wrong_phase', `Cannot pass during ${state.phase}`);
  }
  assertSeat(seat);
  requireTurn(state, seat);
  if (legalTrixPlays(state, seat).length > 0) {
    throw new TrixError('must_play', 'عندك ورقة قانونية — لازم تلعب');
  }
  state.passStreak += 1;
  events.push({ type: 'passed', seat });
  state.turn = nextActiveSeat(state, seat);
}

function finishDeal(state: TrixState, events: TrixEvent[]): void {
  const contract = state.contract as TrixContract;
  let delta: [number, number, number, number] = [
    state.dealDelta[0],
    state.dealDelta[1],
    state.dealDelta[2],
    state.dealDelta[3],
  ];
  let trixOrder: Seat[] | undefined;

  if (contract === 'trix') {
    const order = state.finished.slice(0, 3);
    const last = ([0, 1, 2, 3] as Seat[]).find((s) => !order.includes(s)) as Seat;
    const fullOrder: Seat[] = [...order, last];
    trixOrder = fullOrder;
    state.finished = fullOrder;
    delta = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) delta[fullOrder[i]] = state.scoring.trix[i];
    state.dealDelta = [delta[0], delta[1], delta[2], delta[3]];
  }

  state.scores = [
    state.scores[0] + delta[0],
    state.scores[1] + delta[1],
    state.scores[2] + delta[2],
    state.scores[3] + delta[3],
  ];

  const summary: TrixDealSummary = {
    deal: state.deal,
    kingdom: state.kingdom,
    king: state.king,
    contract,
    doubled: { kingOfHearts: state.doubledKing, queens: state.doubledQueens.map((d) => d.card) },
    delta,
    scores: [state.scores[0], state.scores[1], state.scores[2], state.scores[3]],
    kingTaker: state.kingTaker,
    queensBy: [state.queenTakers[0], state.queenTakers[1], state.queenTakers[2], state.queenTakers[3]],
    diamondsBy: [state.diamondTakers[0], state.diamondTakers[1], state.diamondTakers[2], state.diamondTakers[3]],
    tricksBy: [state.tricksWon[0], state.tricksWon[1], state.tricksWon[2], state.tricksWon[3]],
    trixOrder,
  };
  state.dealSummary = summary;
  state.history.push(summary);
  events.push({ type: 'dealScored', summary });

  const totalDeals = state.variant.kingdoms * CONTRACTS_PER_KINGDOM;
  if (state.deal >= totalDeals) {
    const maxScore = Math.max(state.scores[0], state.scores[1], state.scores[2], state.scores[3]);
    const top = ([0, 1, 2, 3] as Seat[]).filter((s) => state.scores[s] === maxScore);
    state.winner = top[0];
    state.tie = top.length > 1;
    state.phase = 'gameEnd';
    events.push({
      type: 'gameEnded',
      winner: state.winner,
      scores: [state.scores[0], state.scores[1], state.scores[2], state.scores[3]],
    });
  } else {
    state.phase = 'dealEnd';
  }
}

function applyNextDeal(state: TrixState, events: TrixEvent[]): void {
  if (state.phase !== 'dealEnd') throw new TrixError('wrong_phase', `Cannot start a new deal during ${state.phase}`);
  state.deal += 1;
  if (state.usedContracts.length >= CONTRACTS_PER_KINGDOM) {
    state.kingdom += 1;
    state.king = nextTrixSeat(state.king);
    state.usedContracts = [];
  }
  dealCards(state);
  events.push({ type: 'dealStarted', deal: state.deal, kingdom: state.kingdom, king: state.king });
}

/** Human-readable Arabic label for a contract. */
export function contractNameAr(contract: TrixContract): string {
  return CONTRACT_INFO[contract].nameAr;
}

/** Total deals in a game for this variant. */
export function totalDeals(state: TrixState): number {
  return state.variant.kingdoms * CONTRACTS_PER_KINGDOM;
}
