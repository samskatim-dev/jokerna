import { cardId, SUITS, type Card, type Suit } from '../cards.ts';
import {
  applyTrixAction,
  doublableCards,
  legalContracts,
  legalTrixPlays,
  legalTrickCards,
} from './engine.ts';
import type { PlayedCard, Seat } from '../tarneeb/types.ts';
import type { TrixAction, TrixContract, TrixState } from './types.ts';

function suitCards(hand: Card[], suit: Suit): Card[] {
  return hand.filter((c) => c.suit === suit);
}

function hasCard(hand: Card[], suit: Suit, rank: number): boolean {
  return hand.some((c) => c.suit === suit && c.rank === rank);
}

/** How attractive a contract is for this seat's hand (higher = better to choose). */
export function contractAppeal(state: TrixState, seat: Seat, contract: TrixContract): number {
  const hand = state.hands[seat];

  switch (contract) {
    case 'collections': {
      // Avoid tricks: good with low cards and short high-card holdings.
      let winners = 0;
      for (const s of SUITS) {
        const cards = suitCards(hand, s).sort((a, b) => b.rank - a.rank);
        for (let i = 0; i < cards.length; i++) {
          if (cards[i].rank === 14) winners += 1;
          else if (cards[i].rank === 13 && cards.length >= 2) winners += 0.8;
          else if (cards[i].rank === 12 && cards.length >= 3) winners += 0.5;
        }
      }
      return 60 - winners * 8;
    }
    case 'diamonds': {
      const d = suitCards(hand, 'd');
      const rankSum = d.reduce((a, c) => a + c.rank, 0);
      return 70 - d.length * 4 - rankSum * 0.08;
    }
    case 'queens': {
      let score = 70;
      for (const s of SUITS) {
        if (hasCard(hand, s, 12)) {
          const len = suitCards(hand, s).length;
          score -= 30 - Math.min(len, 4) * 5;
        }
      }
      return score;
    }
    case 'kingOfHearts': {
      const hearts = suitCards(hand, 'h');
      if (!hasCard(hand, 'h', 13)) return 62 + hearts.length * 2; // someone else carries it
      return 5 + hearts.length * 7; // holding the King: only good with long hearts to hide it
    }
    case 'trix': {
      let score = 42;
      for (const s of SUITS) {
        if (hasCard(hand, s, 11)) score += 14;
        if (hasCard(hand, s, 10)) score += 2;
        if (hasCard(hand, s, 12)) score += 2;
        if (hasCard(hand, s, 2)) score -= 3;
        if (hasCard(hand, s, 3)) score -= 2;
      }
      const twos = hand.filter((c) => c.rank === 2).length;
      if (twos === 4) score -= 30; // forces a redeal
      score -= hand.filter((c) => c.rank === 14).length * 1.5;
      return score;
    }
  }
}

export function chooseContract(state: TrixState, seat: Seat): TrixContract {
  const options = legalContracts(state);
  if (options.length === 0) throw new Error('No contracts left to choose');
  let best = options[0];
  let bestScore = -Infinity;
  for (const c of options) {
    const s = contractAppeal(state, seat, c);
    if (s > bestScore) {
      bestScore = s;
      best = c;
    }
  }
  return best;
}

/** Bot doubling: double only protected penalty cards (long in their suit). */
export function chooseDoubles(state: TrixState, seat: Seat): string[] {
  const hand = state.hands[seat];
  const out: string[] = [];
  for (const c of doublableCards(state, seat)) {
    const len = suitCards(hand, c.suit).length;
    if (len >= 4) out.push(cardId(c));
  }
  return out;
}

function currentWinnerCard(trick: PlayedCard[]): Card | null {
  if (trick.length === 0) return null;
  const led = trick[0].card.suit;
  let best = trick[0].card;
  for (let i = 1; i < trick.length; i++) {
    const c = trick[i].card;
    if (c.suit !== led) continue;
    if (best.suit !== led || c.rank > best.rank) best = c;
  }
  return best;
}

/** Would playing `card` currently be the winning card of the trick? (no trumps) */
function wouldWin(card: Card, trick: PlayedCard[]): boolean {
  const best = currentWinnerCard(trick);
  if (!best) return false;
  const led = trick[0].card.suit;
  if (card.suit !== led) return false;
  return card.rank > best.rank;
}

/** Penalty value carried by a single card (0 if harmless) — used to decide what to dump. */
export function cardPenalty(state: TrixState, card: Card): number {
  switch (state.contract) {
    case 'kingOfHearts':
      return card.suit === 'h' && card.rank === 13 ? state.scoring.kingOfHearts : 0;
    case 'queens':
      return card.rank === 12 ? state.scoring.queen : 0;
    case 'diamonds':
      return card.suit === 'd' ? state.scoring.diamond : 0;
    case 'collections':
      return state.scoring.trick;
    default:
      return 0;
  }
}

/** Penalty this seat would take if the trick (played so far + `card`) ends with this seat winning. */
function trickPenaltyIfWin(state: TrixState, card: Card, trick: PlayedCard[]): number {
  const all = [...trick.map((p) => p.card), card];
  switch (state.contract) {
    case 'kingOfHearts':
      return all.some((c) => c.suit === 'h' && c.rank === 13) ? state.scoring.kingOfHearts : 0;
    case 'queens':
      return all.filter((c) => c.rank === 12).length * state.scoring.queen;
    case 'diamonds':
      return all.filter((c) => c.suit === 'd').length * state.scoring.diamond;
    case 'collections':
      return state.scoring.trick;
    default:
      return 0;
  }
}

export function chooseTrickCard(state: TrixState, seat: Seat): Card {
  const legal = legalTrickCards(state, seat);
  if (legal.length === 0) throw new Error('Bot has no legal cards');
  if (legal.length === 1) return legal[0];
  const trick = state.trick;

  // Last to play: we know exactly whether we win and what it costs.
  if (trick.length === 3) {
    let best: Card = legal[0];
    let bestCost = Infinity;
    let bestTie = -Infinity;
    for (const c of legal) {
      const wins = wouldWin(c, trick);
      const cost = wins ? trickPenaltyIfWin(state, c, trick) : 0;
      // When not winning, dump the most dangerous card; when forced to win, keep it cheap.
      const tie = wins ? -c.rank : cardPenalty(state, c) * 10 + c.rank * 0.1;
      if (cost < bestCost || (cost === bestCost && tie > bestTie)) {
        bestCost = cost;
        best = c;
        bestTie = tie;
      }
    }
    return best;
  }

  // Leading a trick.
  if (trick.length === 0) {
    let best = legal[0];
    let bestScore = Infinity;
    for (const c of legal) {
      const len = suitCards(state.hands[seat], c.suit).length;
      const score = c.rank * 0.5 + cardPenalty(state, c) * 0.8 - (len > 3 ? 1.5 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  // Following suit (or discarding when void).
  const nonWinning = legal.filter((c) => !wouldWin(c, trick));
  if (nonWinning.length > 0) {
    // Duck: get rid of the most dangerous card without winning.
    return nonWinning.slice().sort((a, b) => cardPenalty(state, b) - cardPenalty(state, a) || b.rank - a.rank)[0];
  }
  // Every legal card would win: pick the cheapest one.
  const scored = legal.map((c) => ({ c, cost: trickPenaltyIfWin(state, c, trick) + c.rank * 0.2 }));
  scored.sort((a, b) => a.cost - b.cost);
  return scored[0].c;
}

const TRIX_COST: Record<number, number> = {
  2: 0,
  3: 1,
  4: 2,
  14: 3,
  5: 4,
  13: 5,
  6: 6,
  12: 7,
  7: 8,
  11: 9,
  8: 10,
  9: 11,
  10: 12,
};

export function chooseTrixCard(state: TrixState, seat: Seat): Card {
  const legal = legalTrixPlays(state, seat);
  if (legal.length === 0) throw new Error('Bot has no legal Trix cards');
  return legal
    .slice()
    .sort((a, b) => (TRIX_COST[a.rank] ?? 12) - (TRIX_COST[b.rank] ?? 12) || a.suit.localeCompare(b.suit))[0];
}

/** The action a bot takes for the seat whose turn it is (or null if none). */
export function trixBotAction(state: TrixState, seat: Seat): TrixAction | null {
  if (seat !== state.turn) return null;
  switch (state.phase) {
    case 'choosing':
      if (seat !== state.king) return null;
      return { type: 'chooseContract', seat, contract: chooseContract(state, seat) };
    case 'doubling':
      return { type: 'decideDouble', seat, cards: chooseDoubles(state, seat) };
    case 'playing': {
      if (state.contract === 'trix') {
        const legal = legalTrixPlays(state, seat);
        if (legal.length === 0) return { type: 'pass', seat };
        return { type: 'play', seat, card: cardId(chooseTrixCard(state, seat)) };
      }
      return { type: 'play', seat, card: cardId(chooseTrickCard(state, seat)) };
    }
    case 'dealEnd':
      return { type: 'nextDeal' };
    default:
      return null;
  }
}

/** Play a whole game with bots (used by tests and simulations). */
export function playTrixOut(state: TrixState, maxSteps = 5000): TrixState {
  let cur = state;
  for (let i = 0; i < maxSteps && cur.phase !== 'gameEnd'; i++) {
    const action = trixBotAction(cur, cur.turn);
    if (!action) throw new Error(`Bot has no action in phase ${cur.phase} for seat ${cur.turn}`);
    cur = applyTrixAction(cur, action).state;
  }
  return cur;
}
