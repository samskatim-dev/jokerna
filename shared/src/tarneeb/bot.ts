import { cardId, highCardPoints, SUITS, type Card, type Suit } from '../cards.ts';
import { legalBids, legalCards, legalTrumps, partnerOf, teamOf } from './engine.ts';
import type { Seat, TarneebAction, TarneebState, Trump } from './types.ts';

/** Heuristic estimate of how many tricks this 13-card hand can take. */
export function estimateTricks(hand: Card[], trump?: Suit | null): number {
  let est = 0;
  for (const suit of SUITS) {
    const cards = hand.filter((c) => c.suit === suit).sort((a, b) => b.rank - a.rank);
    const len = cards.length;
    if (len === 0) continue;
    const isTrump = !!trump && trump === suit;
    let suitEst = 0;
    for (const c of cards) {
      if (c.rank === 14) suitEst += 1;
      else if (c.rank === 13) suitEst += len >= 2 ? 0.85 : 0.5;
      else if (c.rank === 12) suitEst += len >= 3 ? 0.55 : 0.2;
      else if (c.rank === 11) suitEst += len >= 4 ? 0.3 : 0.1;
    }
    // Long-suit extra winners (ruffing / establishing).
    if (len >= 5) suitEst += (len - 4) * 0.35;
    if (isTrump) suitEst += len * 0.25;
    est += Math.min(suitEst, len);
  }
  if (trump) {
    const trumpLen = hand.filter((c) => c.suit === trump).length;
    est += Math.min(trumpLen, 6) * 0.3;
  }
  return est;
}

/** Which suit the bot would like as trump. */
export function bestTrumpSuit(hand: Card[]): Suit {
  let best: Suit = 's';
  let bestScore = -Infinity;
  for (const suit of SUITS) {
    const cards = hand.filter((c) => c.suit === suit);
    const hcp = cards.reduce((s, c) => s + highCardPoints(c.rank), 0);
    const score = cards.length * 1.0 + hcp * 0.45 + (cards.length >= 4 ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = suit;
    }
  }
  return best;
}

export function chooseBid(state: TarneebState, seat: Seat): number | 'pass' {
  const hand = state.hands[seat];
  const legal = legalBids(state);
  if (legal.length === 0) return 'pass';

  const partner = partnerOf(seat);
  // Never outbid your own partner: one contract per team.
  if (state.highestBidder !== null && teamOf(state.highestBidder) === teamOf(seat)) return 'pass';

  // Estimate with the best suit as trump; add a little for the 4th-seat position.
  const suit = bestTrumpSuit(hand);
  let est = estimateTricks(hand, suit);
  const partnerBid = state.bids.find((b) => b.seat === partner && b.value !== 'pass');
  if (partnerBid && typeof partnerBid.value === 'number') est += 1; // partner showed strength

  const wants = Math.round(est);
  if (wants < legal[0]) return 'pass';
  let bid = Math.min(wants, legal[legal.length - 1]);
  if (bid < legal[0]) bid = legal[0];
  // Do not go past 10 without real strength.
  if (bid >= 11 && est < bid) return 'pass';
  return bid;
}

export function chooseTrump(state: TarneebState, seat: Seat): Trump {
  const allowed = legalTrumps(state);
  const hand = state.hands[seat];
  const suit = bestTrumpSuit(hand);
  if (allowed.includes(suit)) return suit;
  return allowed[0];
}

function cardRankOf(c: Card): number {
  return c.rank;
}

/** Does `card` beat the current best card in the trick (with given trump)? */
function beatsCurrent(card: Card, winning: Card, ledSuit: Suit, trump: Trump | null): boolean {
  const trumpSuit = trump && trump !== 'NT' ? trump : null;
  const wIsTrump = trumpSuit !== null && winning.suit === trumpSuit;
  const cIsTrump = trumpSuit !== null && card.suit === trumpSuit;
  if (wIsTrump && !cIsTrump) return false;
  if (cIsTrump && !wIsTrump) return true;
  if (wIsTrump && cIsTrump) return card.rank > winning.rank;
  if (card.suit === ledSuit && winning.suit !== ledSuit) return true;
  if (card.suit !== ledSuit && winning.suit === ledSuit) return false;
  if (card.suit === ledSuit && winning.suit === ledSuit) return card.rank > winning.rank;
  return false;
}

function currentWinnerIndex(trick: { seat: Seat; card: Card }[], trump: Trump | null): number {
  const led = trick[0].card.suit;
  let best = 0;
  for (let i = 1; i < trick.length; i++) {
    if (beatsCurrent(trick[i].card, trick[best].card, led, trump)) best = i;
  }
  return best;
}

export function chooseCard(state: TarneebState, seat: Seat): Card {
  const legal = legalCards(state, seat);
  if (legal.length === 0) throw new Error('Bot has no legal cards');
  if (legal.length === 1) return legal[0];

  const trumpSuit = state.trump && state.trump !== 'NT' ? state.trump : null;
  const partner = partnerOf(seat);
  const myTeam = teamOf(seat);

  // Leading a trick.
  if (state.trick.length === 0) {
    // Prefer cashing top cards in side suits, otherwise lead low from length.
    const nonTrump = legal.filter((c) => c.suit !== trumpSuit);
    const pool = nonTrump.length > 0 ? nonTrump : legal;
    const aces = pool.filter((c) => c.rank === 14);
    if (aces.length > 0) return aces[0];
    const kings = pool.filter((c) => c.rank === 13);
    if (kings.length > 0) {
      const suitLen = state.hands[seat].filter((c) => c.suit === kings[0].suit).length;
      if (suitLen >= 2) return kings[0];
    }
    // Lead low from the longest suit.
    const bySuit = new Map<Suit, Card[]>();
    for (const c of pool) {
      const arr = bySuit.get(c.suit) ?? [];
      arr.push(c);
      bySuit.set(c.suit, arr);
    }
    let longest: Card[] = pool;
    for (const arr of bySuit.values()) if (arr.length > longest.length) longest = arr;
    return longest.slice().sort((a, b) => cardRankOf(a) - cardRankOf(b))[0];
  }

  const trick = state.trick;
  const ledSuit = trick[0].card.suit;
  const winIdx = currentWinnerIndex(trick, state.trump);
  const winnerSeat = trick[winIdx].seat;
  const winningCard = trick[winIdx].card;
  const partnerWinning = winnerSeat === partner && teamOf(winnerSeat) === myTeam;
  const myCardsInLed = legal.filter((c) => c.suit === ledSuit);
  const sorted = legal.slice().sort((a, b) => a.rank - b.rank);

  // Must/following suit.
  if (myCardsInLed.length > 0) {
    if (partnerWinning) {
      // Partner has it: play the lowest card ("don't overtake").
      return myCardsInLed.slice().sort((a, b) => a.rank - b.rank)[0];
    }
    const winning = myCardsInLed.filter((c) => beatsCurrent(c, winningCard, ledSuit, state.trump));
    if (winning.length > 0) {
      // Win as cheaply as possible.
      return winning.sort((a, b) => a.rank - b.rank)[0];
    }
    return myCardsInLed.slice().sort((a, b) => a.rank - b.rank)[0];
  }

  // Void in the led suit: can trump or discard.
  const trumps = legal.filter((c) => c.suit === trumpSuit);
  if (partnerWinning) {
    // Throw the most useless card: lowest non-trump first.
    const junk = sorted.filter((c) => c.suit !== trumpSuit);
    return (junk.length > 0 ? junk : sorted)[0];
  }
  if (trumps.length > 0) {
    const winningTrumps = trumps.filter((c) => beatsCurrent(c, winningCard, ledSuit, state.trump));
    if (winningTrumps.length > 0) return winningTrumps.sort((a, b) => a.rank - b.rank)[0];
  }
  // Discard lowest non-trump (keep trumps for later).
  const junk = sorted.filter((c) => c.suit !== trumpSuit);
  return (junk.length > 0 ? junk : sorted)[0];
}

/** The action a bot takes for the seat whose turn it is (or null if none). */
export function botAction(state: TarneebState, seat: Seat): TarneebAction | null {
  if (seat !== state.turn) return null;
  switch (state.phase) {
    case 'bidding':
      return { type: 'bid', seat, value: chooseBid(state, seat) };
    case 'trump':
      return { type: 'chooseTrump', seat, trump: chooseTrump(state, seat) };
    case 'playing':
      return { type: 'play', seat, card: cardId(chooseCard(state, seat)) };
    case 'roundEnd':
      return { type: 'nextRound' };
    default:
      return null;
  }
}
