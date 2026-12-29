import { cardId, highCardPoints, SUITS, type Card, type Suit } from '../cards.ts';
import {
  applyEstimationAction,
  legalEstimationBids,
  legalEstimates,
  legalEstimationPlays,
  estPartnerOf,
  estimationTrickWinner,
} from './engine.ts';
import type { PlayedCard, Seat } from '../tarneeb/types.ts';
import type { EstimationAction, EstimationState, EstimationTrump } from './types.ts';

function suitCards(hand: Card[], suit: Suit): Card[] {
  return hand.filter((c) => c.suit === suit);
}

function isTrumpSuit(trump: EstimationTrump | null, suit: Suit): boolean {
  return trump !== null && trump !== 'NT' && trump === suit;
}

/**
 * Rough number of tricks this hand can expect with the given trump.
 * Used for bidding, for the bot's own estimate and for its play decisions.
 */
export function estimationExpectedTricks(hand: Card[], trump: EstimationTrump): number {
  let tricks = 0;
  for (const suit of SUITS) {
    const cards = suitCards(hand, suit).sort((a, b) => b.rank - a.rank);
    const len = cards.length;
    const trumpSuit = isTrumpSuit(trump, suit);
    let winners = 0;
    for (const c of cards) {
      if (c.rank === 14) winners += 1;
      else if (c.rank === 13 && len >= 2) winners += 0.85;
      else if (c.rank === 12 && len >= 3) winners += 0.6;
      else if (c.rank === 11 && len >= 4) winners += 0.35;
      else if (trumpSuit && len >= 5) winners += 0.22;
    }
    if (trumpSuit) {
      tricks += winners;
    } else if (trump === 'NT') {
      tricks += winners;
    } else {
      tricks += winners * 0.75;
      if (len === 0) tricks += 0.65;
      else if (len === 1) tricks += 0.3;
    }
  }
  if (trump !== 'NT') {
    const tlen = suitCards(hand, trump).length;
    if (tlen >= 4) tricks += (tlen - 3) * 0.35;
  } else {
    tricks += hand.reduce((acc, c) => acc + highCardPoints(c.rank), 0) * 0.02;
  }
  return tricks;
}

/** Best trump for the hand (ties prefer the longer suit, NT never wins a tie). */
export function bestEstimationTrump(hand: Card[], allowNoTrump: boolean): { trump: EstimationTrump; expected: number } {
  const options: EstimationTrump[] = allowNoTrump ? ['s', 'h', 'd', 'c', 'NT'] : ['s', 'h', 'd', 'c'];
  let best: EstimationTrump = 's';
  let bestScore = -Infinity;
  for (const tr of options) {
    const exp = estimationExpectedTricks(hand, tr);
    const tieBreak = tr === 'NT' ? 0 : suitCards(hand, tr).length * 0.01;
    if (exp + tieBreak > bestScore) {
      bestScore = exp + tieBreak;
      best = tr;
    }
  }
  return { trump: best, expected: estimationExpectedTricks(hand, best) };
}

/** Would `card` currently be winning this trick (given the cards already on the table)? */
function wouldWin(card: Card, seat: Seat, trick: PlayedCard[], trump: EstimationTrump | null): boolean {
  const trial: PlayedCard[] = [...trick, { seat, card }];
  return estimationTrickWinner(trial, trump) === seat;
}

function wantsTrick(state: EstimationState, seat: Seat): boolean {
  const est = state.estimates[seat] ?? 0;
  const need = est - state.tricksWon[seat];
  if (need <= 0) return false;
  const remaining = state.hands[seat].length;
  return need >= remaining ? true : need > 0;
}

export function estimationChooseBid(state: EstimationState, seat: Seat): EstimationAction {
  const hand = state.hands[seat];
  const best = bestEstimationTrump(hand, state.variant.allowNoTrump);
  const want = Math.min(13, Math.max(state.variant.minBid, Math.floor(best.expected + 0.15)));

  if (
    state.variant.allowDashCoul &&
    state.highest === null &&
    state.passesSinceBid === 0 &&
    state.dashSeats.length < 2 &&
    best.expected < 1.1
  ) {
    return { type: 'dashCoul', seat };
  }

  if (
    state.variant.teams &&
    state.highest &&
    estPartnerOf(state.highest.seat) === seat &&
    state.highest.tricks >= 5
  ) {
    return { type: 'pass', seat };
  }

  const options = legalEstimationBids(state).filter((b) => b.tricks <= want);
  if (options.length === 0) return { type: 'pass', seat };

  let pick = options[0];
  let pickScore = -Infinity;
  for (const o of options) {
    const score = o.tricks * 10 + estimationExpectedTricks(hand, o.trump);
    if (score > pickScore) {
      pickScore = score;
      pick = o;
    }
  }
  return { type: 'bid', seat, tricks: pick.tricks, trump: pick.trump };
}

export function estimationChooseEstimate(state: EstimationState, seat: Seat): EstimationAction {
  const legal = legalEstimates(state, seat);
  if (legal.length === 0) throw new Error('Bot has no legal estimates');
  const exp = estimationExpectedTricks(state.hands[seat], state.trump as EstimationTrump);
  const target = Math.round(exp);
  let pick = legal[0];
  let bestDiff = Infinity;
  for (const v of legal) {
    const diff = Math.abs(v - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      pick = v;
    }
  }
  return { type: 'estimate', seat, value: pick };
}

export function estimationChoosePlay(state: EstimationState, seat: Seat): Card {
  const legal = legalEstimationPlays(state, seat);
  if (legal.length === 0) throw new Error('Bot has no legal cards');
  if (legal.length === 1) return legal[0];
  const trick = state.trick;
  const trump = state.trump;
  const seek = wantsTrick(state, seat);
  const rankOf = (c: Card) => c.rank + (isTrumpSuit(trump, c.suit) ? 30 : 0);

  if (trick.length === 0) {
    if (seek) {
      const sorted = legal.slice().sort((a, b) => {
        const as = a.rank + (isTrumpSuit(trump, a.suit) && state.hands[seat].length > 5 ? -6 : 0);
        const bs = b.rank + (isTrumpSuit(trump, b.suit) && state.hands[seat].length > 5 ? -6 : 0);
        return bs - as;
      });
      return sorted[0];
    }
    return legal.slice().sort((a, b) => rankOf(a) - rankOf(b))[0];
  }

  const winners = legal.filter((c) => wouldWin(c, seat, trick, trump));
  if (seek) {
    if (winners.length > 0) {
      winners.sort((a, b) => rankOf(a) - rankOf(b));
      return winners[0];
    }
    return legal.slice().sort((a, b) => rankOf(a) - rankOf(b))[0];
  }
  const losers = legal.filter((c) => !winners.includes(c));
  if (losers.length > 0) {
    losers.sort((a, b) => rankOf(a) - rankOf(b));
    return losers[0];
  }
  winners.sort((a, b) => rankOf(a) - rankOf(b));
  return winners[0];
}

/** The action a bot takes for the seat whose turn it is (or null if none). */
export function estimationBotAction(state: EstimationState, seat: Seat): EstimationAction | null {
  if (seat !== state.turn) return null;
  switch (state.phase) {
    case 'bidding':
      return estimationChooseBid(state, seat);
    case 'estimating':
      return estimationChooseEstimate(state, seat);
    case 'playing':
      return { type: 'play', seat, card: cardId(estimationChoosePlay(state, seat)) };
    case 'roundEnd':
      return { type: 'nextDeal' };
    default:
      return null;
  }
}

/** Play a whole game with bots (tests and simulations). */
export function playEstimationOut(state: EstimationState, maxSteps = 20000): EstimationState {
  let cur = state;
  for (let i = 0; i < maxSteps && cur.phase !== 'gameEnd'; i++) {
    const action = estimationBotAction(cur, cur.turn);
    if (!action) throw new Error(`Bot has no action in phase ${cur.phase} for seat ${cur.turn}`);
    cur = applyEstimationAction(cur, action).state;
  }
  return cur;
}
