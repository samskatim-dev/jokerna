import { cardId, makeDeck, parseCard, shuffleDeck, type Card, type Suit } from '../cards.ts';
import { createRng } from '../rng.ts';
import type { PlayedCard, Seat, Team } from '../tarneeb/types.ts';
import {
  LEEKHA_CARD_POINTS,
  LeekhaError,
  type LeekhaAction,
  type LeekhaApplyResult,
  type LeekhaDealSummary,
  type LeekhaEvent,
  type LeekhaState,
  type LeekhaTrickResult,
  type LeekhaVariant,
  type PassDirection,
} from './types.ts';
import {
  DEFAULT_LEEKHA_VARIANT_ID,
  getLeekhaVariant,
  validateLeekhaVariant,
} from './variants.ts';

export const LEEKHA_SEATS: Seat[] = [0, 1, 2, 3];
export const LEEKHA_HAND_SIZE = 13;
/** أول لاعب يوصل الهدف فريقه بيخسر — الحماية من اللعب اللانهائي. */
export const LEEKHA_SAFETY_DEAL_CAP = 200;

export function nextLeekhaSeat(seat: Seat): Seat {
  return ((seat + 1) % 4) as Seat;
}

export function leekhaPartnerOf(seat: Seat): Seat {
  return ((seat + 2) % 4) as Seat;
}

/** الفريق ٠ = المقاعد ٠ و٢، الفريق ١ = المقاعد ١ و٣. */
export function leekhaTeamOf(seat: Seat): Team {
  return (seat % 2) as Team;
}

function oppositeDirection(dir: PassDirection): PassDirection {
  return dir === 'right' ? 'left' : 'right';
}

/** المقعد اللي بتوصلو أوراق اللي بيمرّر: يمين = المقعد السابق بالدور، يسار = التالي. */
export function passRecipient(seat: Seat, dir: PassDirection): Seat {
  return (dir === 'right' ? (seat + 3) % 4 : (seat + 1) % 4) as Seat;
}

export function resolveLeekhaVariant(variant?: LeekhaVariant | string): LeekhaVariant {
  if (!variant) return getLeekhaVariant(DEFAULT_LEEKHA_VARIANT_ID);
  if (typeof variant === 'string') return getLeekhaVariant(variant);
  return validateLeekhaVariant(variant);
}

export interface CreateLeekhaOptions {
  seed: string | number;
  variant?: LeekhaVariant | string;
  dealer?: Seat;
}

function isSeat(n: unknown): n is Seat {
  return n === 0 || n === 1 || n === 2 || n === 3;
}

function assertSeat(n: unknown): asserts n is Seat {
  if (!isSeat(n)) throw new LeekhaError('bad_seat', `Invalid seat: ${String(n)}`);
}

function requireTurn(state: LeekhaState, seat: Seat): void {
  if (seat !== state.turn) {
    throw new LeekhaError('out_of_turn', `It is seat ${state.turn}'s turn, not seat ${seat}`);
  }
}

/** نقاط ورقة الليخة: Q♠ = ١٣، 10♦ = ١٠، كل كبة = ١، غيرها ٠. */
export function leekhaCardPoints(card: Card): number {
  if (card.suit === 's' && card.rank === 12) return LEEKHA_CARD_POINTS.queenSpades;
  if (card.suit === 'd' && card.rank === 10) return LEEKHA_CARD_POINTS.tenDiamonds;
  if (card.suit === 'h') return LEEKHA_CARD_POINTS.heart;
  return 0;
}

/** ورقة ليخة (Q♠ أو 10♦) — اللي لازم تنلعّب عند انقطاع اللون. */
export function isLeekhaHonour(card: Card): boolean {
  return (
    (card.suit === 's' && card.rank === 12) || (card.suit === 'd' && card.rank === 10)
  );
}

export function createLeekhaGame(options: CreateLeekhaOptions): LeekhaState {
  if (options.seed === undefined || options.seed === null || options.seed === '') {
    throw new LeekhaError('bad_seed', 'seed is required for a deterministic game');
  }
  const variant = resolveLeekhaVariant(options.variant);
  const dealer: Seat = options.dealer ?? 0;
  const state: LeekhaState = {
    schema: 1,
    variant,
    rng: createRng(options.seed),
    deal: 1,
    dealer,
    phase: 'playing',
    turn: nextLeekhaSeat(dealer),
    hands: [[], [], [], []],
    passDirection: variant.fixedDirection,
    passes: [null, null, null, null],
    passesApplied: false,
    trick: [],
    trickLeader: null,
    lastTrick: null,
    trickPoints: [0, 0, 0, 0],
    seatScores: [0, 0, 0, 0],
    dealSummary: null,
    history: [],
    winner: null,
    winnerTeam: null,
    loserTeam: null,
    tie: false,
    seq: 0,
  };
  dealCards(state, false);
  return state;
}

function dealCards(state: LeekhaState, emitPhase: boolean): void {
  const deck = shuffleDeck(makeDeck(), state.rng);
  const hands: Card[][] = [[], [], [], []];
  const first = nextLeekhaSeat(state.dealer);
  for (let i = 0; i < deck.length; i++) hands[(first + i) % 4].push(deck[i]);
  state.hands = hands;

  // اتجاه التمرير: يتبادل كل جولة إذا alternatePass، وإلا ثابت.
  if (state.variant.passEnabled) {
    if (state.variant.alternatePass) {
      state.passDirection =
        state.deal % 2 === 1
          ? state.variant.fixedDirection
          : oppositeDirection(state.variant.fixedDirection);
    } else {
      state.passDirection = state.variant.fixedDirection;
    }
  }

  state.passes = [null, null, null, null];
  state.passesApplied = false;
  state.trick = [];
  state.trickLeader = null;
  state.lastTrick = null;
  state.trickPoints = [0, 0, 0, 0];
  state.dealSummary = null;

  if (state.variant.passEnabled && state.variant.passCards > 0) {
    state.phase = 'passing';
    state.turn = first;
  } else {
    state.phase = 'playing';
    state.turn = first;
    state.trickLeader = first;
    state.passesApplied = true;
  }
  if (!emitPhase) state.dealSummary = null;
}

function handHas(hand: Card[], card: Card): boolean {
  return hand.some((c) => c.suit === card.suit && c.rank === card.rank);
}

function removeCard(hand: Card[], card: Card): Card[] {
  const idx = hand.findIndex((c) => c.suit === card.suit && c.rank === card.rank);
  if (idx < 0) throw new LeekhaError('card_not_in_hand', `Card ${cardId(card)} is not in hand`);
  return [...hand.slice(0, idx), ...hand.slice(idx + 1)];
}

/** الأوراق اللي يحق للاعب يلعبها الآن. */
export function legalLeekhaPlays(state: LeekhaState, seat: Seat): Card[] {
  const hand = state.hands[seat];
  if (state.trick.length === 0) return hand.slice();
  const ledSuit: Suit = state.trick[0].card.suit;
  const following = hand.filter((c) => c.suit === ledSuit);
  if (following.length > 0) return following;
  // انقطاع اللون: التلييخ الإجباري إذا عندك Q♠ أو 10♦.
  if (state.variant.forcedTaleekh) {
    const honours = hand.filter(isLeekhaHonour);
    if (honours.length > 0) return honours;
  }
  return hand.slice();
}

/** أعلى ورقة من اللون النازل بتاخد الأكلة. */
export function leekhaTrickWinner(trick: PlayedCard[]): Seat {
  if (trick.length === 0) throw new LeekhaError('empty_trick', 'Cannot pick a winner of an empty trick');
  const ledSuit = trick[0].card.suit;
  let best = trick[0];
  for (const pc of trick.slice(1)) {
    if (pc.card.suit === ledSuit && best.card.suit === ledSuit && pc.card.rank > best.card.rank) {
      best = pc;
    }
  }
  return best.seat;
}

export function leekhaTrickPoints(trick: PlayedCard[]): number {
  return trick.reduce((sum, pc) => sum + leekhaCardPoints(pc.card), 0);
}

export function leekhaTeamTotals(state: LeekhaState): [number, number] {
  return [
    state.seatScores[0] + state.seatScores[2],
    state.seatScores[1] + state.seatScores[3],
  ];
}

export function applyLeekhaAction(prev: LeekhaState, action: LeekhaAction): LeekhaApplyResult {
  const state: LeekhaState = structuredClone(prev);
  const events: LeekhaEvent[] = [];

  if (state.phase === 'gameEnd') {
    throw new LeekhaError('game_over', 'The game has already ended');
  }

  switch (action.type) {
    case 'pass':
      applyPass(state, action.seat, action.cards, events);
      break;
    case 'play':
      applyPlay(state, action.seat, action.card, events);
      break;
    case 'nextDeal':
      applyNextDeal(state, events);
      break;
    default:
      throw new LeekhaError('unknown_action', `Unknown action: ${JSON.stringify(action)}`);
  }

  state.seq = prev.seq + 1;
  return { state, events };
}

function applyPass(state: LeekhaState, seat: Seat, cardIds: string[], events: LeekhaEvent[]): void {
  if (state.phase !== 'passing') {
    throw new LeekhaError('wrong_phase', `Cannot pass cards during ${state.phase}`);
  }
  assertSeat(seat);
  requireTurn(state, seat);
  if (!Array.isArray(cardIds)) throw new LeekhaError('bad_pass', 'cards must be an array of card ids');
  const need = state.variant.passCards;
  if (cardIds.length !== need) {
    throw new LeekhaError('pass_count', `You must pass exactly ${need} cards, got ${cardIds.length}`);
  }
  const hand = state.hands[seat];
  const chosen: Card[] = [];
  for (const id of cardIds) {
    let card: Card;
    try {
      card = parseCard(id);
    } catch {
      throw new LeekhaError('bad_card', `Invalid card id: ${String(id)}`);
    }
    if (!handHas(hand, card)) {
      throw new LeekhaError('card_not_in_hand', `Card ${id} is not in seat ${seat}'s hand`);
    }
    if (chosen.some((c) => c.suit === card.suit && c.rank === card.rank)) {
      throw new LeekhaError('duplicate_card', `Card ${id} was chosen twice`);
    }
    chosen.push(card);
  }

  state.passes[seat] = chosen;
  events.push({ type: 'passed', seat, cards: chosen });

  const allPassed = LEEKHA_SEATS.every((s) => state.passes[s] !== null);
  if (!allPassed) {
    state.turn = nextLeekhaSeat(seat);
    return;
  }

  // التبديل دفعة واحدة: كل لاعب يعطي أوراقه وبيستقبل أوراق اللي عمرو.
  const outgoing: Card[][] = [[], [], [], []];
  for (const s of LEEKHA_SEATS) {
    const to = passRecipient(s, state.passDirection);
    for (const card of state.passes[s] as Card[]) {
      const idx = state.hands[s].findIndex((c) => c.suit === card.suit && c.rank === card.rank);
      state.hands[s].splice(idx, 1);
      outgoing[to].push(card);
    }
  }
  for (const s of LEEKHA_SEATS) {
    state.hands[s].push(...outgoing[s]);
  }
  state.passesApplied = true;
  events.push({ type: 'passesSwapped', passDirection: state.passDirection });

  state.phase = 'playing';
  const leader = nextLeekhaSeat(state.dealer);
  state.turn = leader;
  state.trickLeader = leader;
  state.trick = [];
}

function applyPlay(state: LeekhaState, seat: Seat, cardIdStr: string, events: LeekhaEvent[]): void {
  if (state.phase !== 'playing') {
    throw new LeekhaError('wrong_phase', `Cannot play a card during ${state.phase}`);
  }
  assertSeat(seat);
  requireTurn(state, seat);
  let card: Card;
  try {
    card = parseCard(cardIdStr);
  } catch {
    throw new LeekhaError('bad_card', `Invalid card id: ${String(cardIdStr)}`);
  }
  const legal = legalLeekhaPlays(state, seat);
  if (!legal.some((c) => c.suit === card.suit && c.rank === card.rank)) {
    const led = state.trick[0]?.card.suit;
    throw new LeekhaError(
      'illegal_play',
      led
        ? `Card ${cardIdStr} is not legal (must follow ${led} or taleekh with Q♠/10♦)`
        : `Card ${cardIdStr} is not legal`,
    );
  }

  state.hands[seat] = removeCard(state.hands[seat], card);
  state.trick.push({ seat, card });
  events.push({ type: 'cardPlayed', seat, card, trickSize: state.trick.length });

  if (state.trick.length === 4) {
    const winner = leekhaTrickWinner(state.trick);
    const points = leekhaTrickPoints(state.trick);
    state.trickPoints[winner] += points;
    const result: LeekhaTrickResult = { cards: state.trick.slice(), winner, points };
    state.lastTrick = result;
    events.push({ type: 'trickWon', winner, cards: result.cards, points });
    state.trick = [];
    state.trickLeader = winner;

    if (state.hands.every((h) => h.length === 0)) {
      finishDeal(state, events);
      return;
    }
    state.turn = winner;
    return;
  }

  state.turn = nextLeekhaSeat(seat);
}

function finishDeal(state: LeekhaState, events: LeekhaEvent[]): void {
  const seatScores: [number, number, number, number] = [
    state.seatScores[0] + state.trickPoints[0],
    state.seatScores[1] + state.trickPoints[1],
    state.seatScores[2] + state.trickPoints[2],
    state.seatScores[3] + state.trickPoints[3],
  ];
  state.seatScores = seatScores;

  const teamDealPoints: [number, number] = [
    state.trickPoints[0] + state.trickPoints[2],
    state.trickPoints[1] + state.trickPoints[3],
  ];
  const teamScores: [number, number] = [
    seatScores[0] + seatScores[2],
    seatScores[1] + seatScores[3],
  ];
  const target = state.variant.targetScore;

  let over = false;
  let ended = false;
  let loserTeam: Team | null = null;
  let tie = false;

  if (state.variant.rounds !== null) {
    ended = state.deal >= state.variant.rounds;
    if (ended) {
      if (teamScores[0] === teamScores[1]) tie = true;
      else loserTeam = teamScores[0] > teamScores[1] ? 0 : 1;
    }
  } else {
    const hot = LEEKHA_SEATS.filter((s) => seatScores[s] >= target);
    over = hot.length > 0;
    ended = over;
    if (over) {
      const topSeat = Math.max(...hot.map((s) => seatScores[s]));
      const tops = hot.filter((s) => seatScores[s] === topSeat);
      const topTeams = Array.from(new Set(tops.map(leekhaTeamOf)));
      if (topTeams.length === 1) {
        loserTeam = topTeams[0];
      } else if (teamScores[0] === teamScores[1]) {
        tie = true;
      } else {
        loserTeam = teamScores[0] > teamScores[1] ? 0 : 1;
      }
    }
    if (!ended && state.deal >= LEEKHA_SAFETY_DEAL_CAP) {
      ended = true;
      if (teamScores[0] === teamScores[1]) tie = true;
      else loserTeam = teamScores[0] > teamScores[1] ? 0 : 1;
    }
  }

  const summary: LeekhaDealSummary = {
    deal: state.deal,
    dealer: state.dealer,
    passDirection: state.passDirection,
    passed: [
      (state.passes[0] ?? []).map(cardId),
      (state.passes[1] ?? []).map(cardId),
      (state.passes[2] ?? []).map(cardId),
      (state.passes[3] ?? []).map(cardId),
    ],
    trickPoints: [state.trickPoints[0], state.trickPoints[1], state.trickPoints[2], state.trickPoints[3]],
    teamDealPoints,
    seatScores: [seatScores[0], seatScores[1], seatScores[2], seatScores[3]],
    teamScores,
    over,
    loserTeam: ended ? loserTeam : null,
    ended,
  };

  state.dealSummary = summary;
  state.history.push(summary);
  events.push({ type: 'dealScored', summary });

  if (ended) {
    state.phase = 'gameEnd';
    state.tie = tie;
    state.loserTeam = loserTeam;
    state.winnerTeam = tie || loserTeam === null ? null : ((1 - loserTeam) as Team);
    if (state.winnerTeam !== null) {
      const pool = LEEKHA_SEATS.filter((s) => leekhaTeamOf(s) === state.winnerTeam);
      // أفضل لاعب بالفريق الفائز = الأقل نقاطاً.
      state.winner = pool.reduce((best, s) => (state.seatScores[s] < state.seatScores[best] ? s : best), pool[0]);
    } else {
      state.winner = null;
    }
    events.push({
      type: 'gameEnded',
      winner: state.winner,
      winnerTeam: state.winnerTeam,
      loserTeam: state.loserTeam,
      seatScores: [seatScores[0], seatScores[1], seatScores[2], seatScores[3]],
    });
  } else {
    state.phase = 'dealEnd';
  }
}

function applyNextDeal(state: LeekhaState, events: LeekhaEvent[]): void {
  if (state.phase !== 'dealEnd') {
    throw new LeekhaError('wrong_phase', `Cannot start a new deal during ${state.phase}`);
  }
  state.deal += 1;
  state.dealer = nextLeekhaSeat(state.dealer);
  dealCards(state, false);
  events.push({
    type: 'dealStarted',
    deal: state.deal,
    dealer: state.dealer,
    passDirection: state.passDirection,
  });
}

/** عدد الجولات الثابت إذا النمط محدد جولات. */
export function leekhaTotalDeals(state: LeekhaState): number | null {
  return state.variant.rounds;
}
