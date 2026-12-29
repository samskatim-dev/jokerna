import { shuffleInPlace, type RngState } from './rng.ts';

export const SUITS = ['s', 'h', 'd', 'c'] as const;
export type Suit = (typeof SUITS)[number];

/** 2..10, 11=J, 12=Q, 13=K, 14=A */
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;

export interface Card {
  suit: Suit;
  rank: number;
}

export const SUIT_SYMBOL: Record<Suit, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };
export const SUIT_NAME_AR: Record<Suit, string> = { s: 'بستوني', h: 'كبة', d: 'ديناري', c: 'سباتي' };

export function isRedSuit(suit: Suit): boolean {
  return suit === 'h' || suit === 'd';
}

/** Stable id: "s14" = ace of spades. */
export function cardId(card: Card): string {
  return `${card.suit}${card.rank}`;
}

export function parseCard(id: string): Card {
  const suit = id[0] as Suit;
  const rank = Number(id.slice(1));
  if (!SUITS.includes(suit) || !Number.isInteger(rank) || rank < 2 || rank > 14) {
    throw new Error(`Invalid card id: ${id}`);
  }
  return { suit, rank };
}

export function sameCard(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

export function makeDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push({ suit, rank });
  return deck;
}

export function shuffleDeck(deck: Card[], rng: RngState): Card[] {
  return shuffleInPlace(deck.slice(), rng);
}

/** Sort for display: trumps last, high to low within a suit, suits grouped. */
export function sortHand(hand: Card[], trump?: Suit | 'NT' | null): Card[] {
  const suitOrder: Suit[] = ['s', 'h', 'd', 'c'];
  return hand.slice().sort((a, b) => {
    const at = trump && trump !== 'NT' && a.suit === trump ? 1 : 0;
    const bt = trump && trump !== 'NT' && b.suit === trump ? 1 : 0;
    if (at !== bt) return at - bt;
    const as = suitOrder.indexOf(a.suit);
    const bs = suitOrder.indexOf(b.suit);
    if (as !== bs) return as - bs;
    return b.rank - a.rank;
  });
}

export function rankLabel(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

/** High-card strength used by the bot (A=4, K=3, Q=2, J=1). */
export function highCardPoints(rank: number): number {
  if (rank === 14) return 4;
  if (rank === 13) return 3;
  if (rank === 12) return 2;
  if (rank === 11) return 1;
  return 0;
}
