import type { Card, Suit } from '../cards.ts';
import type { RngState } from '../rng.ts';

export type Seat = 0 | 1 | 2 | 3;
export type Team = 0 | 1;
export type Trump = Suit | 'NT';
export type Phase = 'bidding' | 'trump' | 'playing' | 'roundEnd' | 'gameEnd';

/** How a failed contract is punished. */
export type FailScoring =
  /** Defenders take all 13 tricks' worth (classic Syrian/Lebanese tarneeb). */
  | 'defendersAll'
  /** Defenders score only the tricks they actually took. */
  | 'defendersTricks';

export interface TarneebVariant {
  id: string;
  nameAr: string;
  nameEn: string;
  targetScore: number;
  minBid: number;
  /** Allow the declarer to choose "بلا حكم" (no trump). */
  allowNoTrump: boolean;
  /** When void in the led suit, a player holding trumps must play one. */
  mustTrumpWhenVoid: boolean;
  failScore: FailScoring;
  /** If everyone passes before any bid, the dealer is forced to bid minBid. */
  forcedDealerBid: boolean;
}

export interface Bid {
  seat: Seat;
  value: number | 'pass';
}

export interface PlayedCard {
  seat: Seat;
  card: Card;
}

export interface TrickResult {
  cards: PlayedCard[];
  winner: Seat;
}

export interface RoundSummary {
  round: number;
  declarer: Seat;
  declarerTeam: Team;
  bid: number;
  trump: Trump;
  /** Tricks won by team 0 (seats 0+2) and team 1 (seats 1+3). */
  teamTricks: [number, number];
  made: boolean;
  /** Points awarded this round. */
  scored: [number, number];
  /** Running totals after this round. */
  totals: [number, number];
}

export interface TarneebState {
  schema: 1;
  variant: TarneebVariant;
  rng: RngState;
  round: number;
  dealer: Seat;
  hands: Card[][];
  phase: Phase;
  /** Whose action is expected now. */
  turn: Seat;
  bids: Bid[];
  consecutivePasses: number;
  highestBid: number;
  highestBidder: Seat | null;
  declarer: Seat | null;
  trump: Trump | null;
  trickLeader: Seat | null;
  trick: PlayedCard[];
  tricksWon: [number, number, number, number];
  teamScores: [number, number];
  lastTrick: TrickResult | null;
  roundSummary: RoundSummary | null;
  history: RoundSummary[];
  winnerTeam: Team | null;
  /** Monotonic action counter, handy as a network version. */
  seq: number;
}

export type TarneebAction =
  | { type: 'bid'; seat: Seat; value: number | 'pass' }
  | { type: 'chooseTrump'; seat: Seat; trump: Trump }
  | { type: 'play'; seat: Seat; card: string }
  | { type: 'nextRound' };

export type TarneebEvent =
  | { type: 'roundStarted'; round: number; dealer: Seat }
  | { type: 'redealt'; dealer: Seat }
  | { type: 'bid'; seat: Seat; value: number | 'pass' }
  | { type: 'biddingEnded'; declarer: Seat; bid: number }
  | { type: 'trumpChosen'; declarer: Seat; trump: Trump }
  | { type: 'cardPlayed'; seat: Seat; card: Card; trickSize: number }
  | { type: 'trickWon'; winner: Seat; cards: PlayedCard[]; tricksWon: [number, number, number, number] }
  | { type: 'roundScored'; summary: RoundSummary }
  | { type: 'gameEnded'; winnerTeam: Team; teamScores: [number, number] };

export interface ApplyResult {
  state: TarneebState;
  events: TarneebEvent[];
}

export class TarneebError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'TarneebError';
    this.code = code;
  }
}
