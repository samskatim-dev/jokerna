import { cardId, makeDeck, parseCard, shuffleDeck, SUITS, type Card, type Suit } from '../cards.ts';
import { createRng, type RngState } from '../rng.ts';
import {
  TarneebError,
  type ApplyResult,
  type PlayedCard,
  type RoundSummary,
  type Seat,
  type TarneebAction,
  type TarneebEvent,
  type TarneebState,
  type TarneebVariant,
  type Team,
  type Trump,
} from './types.ts';
import { DEFAULT_VARIANT_ID, getVariant, validateVariant } from './variants.ts';

export const SEATS: Seat[] = [0, 1, 2, 3];
export const HAND_SIZE = 13;
export const TRICKS_PER_ROUND = 13;

export function nextSeat(seat: Seat): Seat {
  return ((seat + 1) % 4) as Seat;
}

export function partnerOf(seat: Seat): Seat {
  return ((seat + 2) % 4) as Seat;
}

/** Team 0 = seats 0 & 2, Team 1 = seats 1 & 3. */
export function teamOf(seat: Seat): Team {
  return (seat % 2) as Team;
}

export function seatsOfTeam(team: Team): [Seat, Seat] {
  return team === 0 ? [0, 2] : [1, 3];
}

export interface CreateGameOptions {
  seed: string | number;
  variant?: TarneebVariant | string;
  dealer?: Seat;
}

export function resolveVariant(variant?: TarneebVariant | string): TarneebVariant {
  if (!variant) return getVariant(DEFAULT_VARIANT_ID);
  if (typeof variant === 'string') return getVariant(variant);
  return validateVariant(variant);
}

/** Start a new game: deals round 1 and opens bidding. */
export function createGame(options: CreateGameOptions): TarneebState {
  if (options.seed === undefined || options.seed === null || options.seed === '') {
    throw new TarneebError('bad_seed', 'seed is required for a deterministic game');
  }
  const variant = resolveVariant(options.variant);
  const dealer: Seat = options.dealer ?? 0;
  const rng: RngState = createRng(options.seed);
  const state: TarneebState = {
    schema: 1,
    variant,
    rng,
    round: 1,
    dealer,
    hands: [[], [], [], []],
    phase: 'bidding',
    turn: nextSeat(dealer),
    bids: [],
    consecutivePasses: 0,
    highestBid: 0,
    highestBidder: null,
    declarer: null,
    trump: null,
    trickLeader: null,
    trick: [],
    tricksWon: [0, 0, 0, 0],
    teamScores: [0, 0],
    lastTrick: null,
    roundSummary: null,
    history: [],
    winnerTeam: null,
    seq: 0,
  };
  dealRound(state);
  return state;
}

function dealRound(state: TarneebState): void {
  const deck = shuffleDeck(makeDeck(), state.rng);
  const hands: Card[][] = [[], [], [], []];
  const first = nextSeat(state.dealer);
  for (let i = 0; i < deck.length; i++) {
    hands[(first + i) % 4].push(deck[i]);
  }
  state.hands = hands;
  state.phase = 'bidding';
  state.turn = nextSeat(state.dealer);
  state.bids = [];
  state.consecutivePasses = 0;
  state.highestBid = 0;
  state.highestBidder = null;
  state.declarer = null;
  state.trump = null;
  state.trickLeader = null;
  state.trick = [];
  state.tricksWon = [0, 0, 0, 0];
  state.lastTrick = null;
  state.roundSummary = null;
}

/** Bids a player may legally make right now (numeric values; 'pass' is always legal). */
export function legalBids(state: TarneebState): number[] {
  if (state.phase !== 'bidding') return [];
  const low = Math.max(state.variant.minBid, state.highestBid + 1);
  const out: number[] = [];
  for (let n = low; n <= HAND_SIZE; n++) out.push(n);
  return out;
}

export function legalTrumps(state: TarneebState): Trump[] {
  if (state.phase !== 'trump') return [];
  const list: Trump[] = [...SUITS];
  if (state.variant.allowNoTrump) list.push('NT');
  return list;
}

export function hasSuit(hand: Card[], suit: Suit): boolean {
  return hand.some((c) => c.suit === suit);
}

/** Cards a player can legally play right now. */
export function legalCards(state: TarneebState, seat: Seat): Card[] {
  if (state.phase !== 'playing') return [];
  const hand = state.hands[seat];
  if (!hand || hand.length === 0) return [];
  if (state.trick.length === 0) return hand.slice();
  const ledSuit = state.trick[0].card.suit;
  const follows = hand.filter((c) => c.suit === ledSuit);
  if (follows.length > 0) return follows;
  if (state.variant.mustTrumpWhenVoid && state.trump && state.trump !== 'NT') {
    const trumps = hand.filter((c) => c.suit === state.trump);
    if (trumps.length > 0) return trumps;
  }
  return hand.slice();
}

export function trickWinner(trick: PlayedCard[], trump: Trump | null): Seat {
  if (trick.length === 0) throw new TarneebError('empty_trick', 'No cards in trick');
  const ledSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    best = beats(cur, best, ledSuit, trump) ? cur : best;
  }
  return best.seat;
}

function beats(challenger: PlayedCard, holder: PlayedCard, ledSuit: Suit, trump: Trump | null): boolean {
  const trumpSuit: Suit | null = trump && trump !== 'NT' ? trump : null;
  const cIsTrump = trumpSuit !== null && challenger.card.suit === trumpSuit;
  const hIsTrump = trumpSuit !== null && holder.card.suit === trumpSuit;
  if (cIsTrump && !hIsTrump) return true;
  if (!cIsTrump && hIsTrump) return false;
  if (cIsTrump && hIsTrump) return challenger.card.rank > holder.card.rank;
  const cFollows = challenger.card.suit === ledSuit;
  const hFollows = holder.card.suit === ledSuit;
  if (cFollows && !hFollows) return true;
  if (!cFollows && hFollows) return false;
  if (cFollows && hFollows) return challenger.card.rank > holder.card.rank;
  return false;
}

export function isSeat(n: unknown): n is Seat {
  return n === 0 || n === 1 || n === 2 || n === 3;
}

function assertSeat(n: unknown): asserts n is Seat {
  if (!isSeat(n)) throw new TarneebError('bad_seat', `Invalid seat: ${String(n)}`);
}

function requireTurn(state: TarneebState, seat: Seat): void {
  if (seat !== state.turn) {
    throw new TarneebError('out_of_turn', `It is seat ${state.turn}'s turn, not seat ${seat}`);
  }
}

/** Validate and apply one action. Pure: returns a new state plus events. */
export function applyAction(prev: TarneebState, action: TarneebAction): ApplyResult {
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
    throw new TarneebError('bad_action', 'Action must be an object with a type');
  }
  const state: TarneebState = structuredClone(prev);
  const events: TarneebEvent[] = [];
  state.seq = prev.seq + 1;

  switch (action.type) {
    case 'bid':
      applyBid(state, action.seat, action.value, events);
      break;
    case 'chooseTrump':
      applyChooseTrump(state, action.seat, action.trump, events);
      break;
    case 'play':
      applyPlay(state, action.seat, action.card, events);
      break;
    case 'nextRound':
      applyNextRound(state, events);
      break;
    default:
      throw new TarneebError('unknown_action', `Unknown action type: ${String((action as { type?: unknown }).type)}`);
  }
  return { state, events };
}

function applyBid(state: TarneebState, seat: Seat, value: number | 'pass', events: TarneebEvent[]): void {
  if (state.phase !== 'bidding') throw new TarneebError('wrong_phase', `Cannot bid during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);

  if (value !== 'pass') {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      throw new TarneebError('bad_bid', 'Bid must be an integer or "pass"');
    }
    if (value < state.variant.minBid || value > HAND_SIZE) {
      throw new TarneebError('bid_range', `Bid must be between ${state.variant.minBid} and ${HAND_SIZE}`);
    }
    if (value <= state.highestBid) {
      throw new TarneebError('bid_too_low', `Bid must be higher than ${state.highestBid}`);
    }
    state.bids.push({ seat, value });
    state.highestBid = value;
    state.highestBidder = seat;
    state.consecutivePasses = 0;
    events.push({ type: 'bid', seat, value });
    state.turn = nextSeat(seat);
    return;
  }

  // Pass
  state.bids.push({ seat, value: 'pass' });
  state.consecutivePasses += 1;
  events.push({ type: 'bid', seat, value: 'pass' });

  if (state.highestBidder !== null && state.consecutivePasses >= 3) {
    // Three passes after a bid: auction over.
    state.declarer = state.highestBidder;
    state.phase = 'trump';
    state.turn = state.declarer;
    events.push({ type: 'biddingEnded', declarer: state.declarer, bid: state.highestBid });
    return;
  }

  if (state.highestBidder === null && state.consecutivePasses >= 4) {
    // Everyone passed with no bid at all.
    if (state.variant.forcedDealerBid) {
      state.highestBid = state.variant.minBid;
      state.highestBidder = state.dealer;
      state.bids.push({ seat: state.dealer, value: state.variant.minBid });
      events.push({ type: 'bid', seat: state.dealer, value: state.variant.minBid });
      state.declarer = state.dealer;
      state.phase = 'trump';
      state.turn = state.declarer;
      events.push({ type: 'biddingEnded', declarer: state.declarer, bid: state.highestBid });
      return;
    }
    // Redeal with the same dealer.
    dealRound(state);
    events.push({ type: 'redealt', dealer: state.dealer });
    return;
  }

  state.turn = nextSeat(seat);
}

function applyChooseTrump(state: TarneebState, seat: Seat, trump: Trump, events: TarneebEvent[]): void {
  if (state.phase !== 'trump') throw new TarneebError('wrong_phase', `Cannot choose trump during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  if (state.declarer === null || seat !== state.declarer) {
    throw new TarneebError('not_declarer', 'Only the declarer chooses the trump');
  }
  if (!legalTrumps(state).includes(trump)) {
    throw new TarneebError('bad_trump', `Trump ${String(trump)} is not allowed in this variant`);
  }
  state.trump = trump;
  state.phase = 'playing';
  state.trickLeader = nextSeat(seat);
  state.turn = state.trickLeader;
  state.trick = [];
  state.lastTrick = null;
  events.push({ type: 'trumpChosen', declarer: seat, trump });
}

function applyPlay(state: TarneebState, seat: Seat, cardStr: string, events: TarneebEvent[]): void {
  if (state.phase !== 'playing') throw new TarneebError('wrong_phase', `Cannot play a card during ${state.phase}`);
  assertSeat(seat);
  requireTurn(state, seat);
  let card: Card;
  try {
    card = parseCard(cardStr);
  } catch {
    throw new TarneebError('bad_card', `Invalid card: ${String(cardStr)}`);
  }
  const hand = state.hands[seat];
  const idx = hand.findIndex((c) => c.suit === card.suit && c.rank === card.rank);
  if (idx === -1) throw new TarneebError('card_not_in_hand', `Seat ${seat} does not hold ${cardStr}`);
  const legal = legalCards(state, seat);
  if (!legal.some((c) => c.suit === card.suit && c.rank === card.rank)) {
    const ledSuit = state.trick.length > 0 ? state.trick[0].card.suit : null;
    throw new TarneebError('must_follow_suit', `Must follow ${ledSuit ? SUIT_NAME(ledSuit) : 'the rules'}`);
  }
  hand.splice(idx, 1);
  state.trick.push({ seat, card });
  events.push({ type: 'cardPlayed', seat, card, trickSize: state.trick.length });

  if (state.trick.length < 4) {
    state.turn = nextSeat(seat);
    return;
  }

  // Trick complete.
  const winner = trickWinner(state.trick, state.trump);
  state.tricksWon[winner] += 1;
  state.lastTrick = { cards: state.trick.slice(), winner };
  events.push({
    type: 'trickWon',
    winner,
    cards: state.trick.slice(),
    tricksWon: state.tricksWon.slice() as [number, number, number, number],
  });
  state.trick = [];
  state.trickLeader = winner;
  state.turn = winner;

  const handEmpty = state.hands.every((h) => h.length === 0);
  if (handEmpty) scoreRound(state, events);
}

function SUIT_NAME(s: Suit): string {
  return s === 's' ? 'spades' : s === 'h' ? 'hearts' : s === 'd' ? 'diamonds' : 'clubs';
}

function scoreRound(state: TarneebState, events: TarneebEvent[]): void {
  const declarer = state.declarer;
  if (declarer === null || state.trump === null) {
    throw new TarneebError('no_contract', 'Round finished without a contract');
  }
  const declarerTeam = teamOf(declarer);
  const defenders = (1 - declarerTeam) as Team;
  const teamTricks: [number, number] = [
    state.tricksWon[0] + state.tricksWon[2],
    state.tricksWon[1] + state.tricksWon[3],
  ];
  const made = teamTricks[declarerTeam] >= state.highestBid;
  const scored: [number, number] = [0, 0];
  if (made) {
    scored[declarerTeam] = teamTricks[declarerTeam];
  } else if (state.variant.failScore === 'defendersAll') {
    scored[defenders] = TRICKS_PER_ROUND;
  } else {
    scored[defenders] = teamTricks[defenders];
  }
  state.teamScores = [state.teamScores[0] + scored[0], state.teamScores[1] + scored[1]];

  const summary: RoundSummary = {
    round: state.round,
    declarer,
    declarerTeam,
    bid: state.highestBid,
    trump: state.trump,
    teamTricks,
    made,
    scored,
    totals: [state.teamScores[0], state.teamScores[1]],
  };
  state.roundSummary = summary;
  state.history.push(summary);
  events.push({ type: 'roundScored', summary });

  const target = state.variant.targetScore;
  let winner: Team | null = null;
  if (state.teamScores[0] >= target && state.teamScores[1] >= target) {
    winner = state.teamScores[0] >= state.teamScores[1] ? 0 : 1;
  } else if (state.teamScores[0] >= target) {
    winner = 0;
  } else if (state.teamScores[1] >= target) {
    winner = 1;
  }
  if (winner !== null) {
    state.winnerTeam = winner;
    state.phase = 'gameEnd';
    events.push({ type: 'gameEnded', winnerTeam: winner, teamScores: [state.teamScores[0], state.teamScores[1]] });
  } else {
    state.phase = 'roundEnd';
  }
}

function applyNextRound(state: TarneebState, events: TarneebEvent[]): void {
  if (state.phase !== 'roundEnd') throw new TarneebError('wrong_phase', `Cannot start a new round during ${state.phase}`);
  state.round += 1;
  state.dealer = nextSeat(state.dealer);
  dealRound(state);
  events.push({ type: 'roundStarted', round: state.round, dealer: state.dealer });
}

/** Total tricks a team has won this round. */
export function teamTricksWon(state: TarneebState, team: Team): number {
  const [a, b] = seatsOfTeam(team);
  return state.tricksWon[a] + state.tricksWon[b];
}

export function currentTrickLeader(state: TarneebState): Seat | null {
  return state.trick.length > 0 ? state.trick[0].seat : state.trickLeader;
}

export function cardIdOf(card: Card): string {
  return cardId(card);
}
