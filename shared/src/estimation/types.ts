import type { Card, Suit } from '../cards.ts';
import type { RngState } from '../rng.ts';
import type { PlayedCard, Seat, Team } from '../tarneeb/types.ts';

/**
 * JOKERNA Estimation (استيميشن) — 4 players, 52 cards, 13 each.
 * Auction (min 4 tricks + trump or NT) → every player estimates his exact tricks →
 * trick play → exact hits score, misses lose points. Teams (0+2 vs 1+3) by default;
 * individual ("فردي") in the Egyptian variant. Rules: 18/24 deals, or first to 30.
 */
export type EstimationTrump = Suit | 'NT';

export type EstimationPhase = 'bidding' | 'estimating' | 'playing' | 'roundEnd' | 'gameEnd';

export interface EstimationVariant {
  id: string;
  nameAr: string;
  nameEn: string;
  /** Partners (0+2 vs 1+3) add their points; false = individual scoring (Egyptian). */
  teams: boolean;
  /** Fixed number of deals, or null to play until targetScore. */
  rounds: number | null;
  /** First team/player to reach this score wins; null = play all rounds. */
  targetScore: number | null;
  minBid: number;
  allowNoTrump: boolean;
  /** Before any bid, a player may call "داش كول" (zero tricks), max two per deal. */
  allowDashCoul: boolean;
  /** The last estimator may not make the total estimates equal 13. */
  forbidTotal13: boolean;
  /** Last estimator is "risk" when the total is 1/2/3 away from 13 (score ×2/×3/×4). */
  risk: boolean;
  /** If nobody hits his estimate exactly, the deal scores nothing and the next deal doubles. */
  carryDouble: boolean;
  /** A miss subtracts the difference (else 0). */
  missPenalty: boolean;
  /** Exact hit = 10 + tricks (else 10 × tricks). */
  exactPlusTen: boolean;
  /** +10 for the caller / "with" (كول وز) / lone exact hitter. */
  bonus: boolean;
}

export interface EstimationBid {
  seat: Seat;
  kind: 'bid' | 'pass' | 'dash';
  tricks?: number;
  trump?: EstimationTrump;
}

export interface EstimationHighBid {
  seat: Seat;
  tricks: number;
  trump: EstimationTrump;
}

export interface EstimationTrickResult {
  cards: PlayedCard[];
  winner: Seat;
}

export interface EstimationDealSummary {
  deal: number;
  dealer: Seat;
  caller: Seat;
  bid: number;
  trump: EstimationTrump;
  dashSeats: Seat[];
  /** Estimate declared by each seat (caller's = bid; dash = 0). */
  estimates: [number, number, number, number];
  tricks: [number, number, number, number];
  /** Points each seat got this deal (after multiplier). */
  delta: [number, number, number, number];
  /** Running individual totals after this deal. */
  scores: [number, number, number, number];
  /** Running team totals (0+2 / 1+3) after this deal. */
  teamTotals: [number, number];
  /** Sum of estimates vs 13. */
  estimateSum: number;
  over: boolean;
  /** Nobody hit his estimate exactly. */
  noExact: boolean;
  /** Doubling carried into the next deal (1 = none). */
  nextMultiplier: number;
  riskSeat: Seat | null;
  riskLevel: number;
  /** Seat that declared equal to the bid (كول وز), if any. */
  withSeat: Seat | null;
  exactSeats: Seat[];
}

export interface EstimationState {
  schema: 1;
  variant: EstimationVariant;
  rng: RngState;
  /** 1-based deal number (redeals keep the same number). */
  deal: number;
  dealer: Seat;
  phase: EstimationPhase;
  /** Whose action is expected now. */
  turn: Seat;
  hands: Card[][];
  /** Auction log of the current deal. */
  bids: EstimationBid[];
  highest: EstimationHighBid | null;
  passesSinceBid: number;
  dashSeats: Seat[];
  caller: Seat | null;
  bid: number | null;
  trump: EstimationTrump | null;
  estimates: (number | null)[];
  estimateOrder: Seat[];
  lastEstimator: Seat | null;
  riskSeat: Seat | null;
  riskLevel: number;
  estimateSum: number;
  // Play
  trick: PlayedCard[];
  trickLeader: Seat | null;
  tricksWon: [number, number, number, number];
  lastTrick: EstimationTrickResult | null;
  // Scoring
  /** Doubling carried into this deal (1 = none, 2/4/8 after صعايدة). */
  multiplier: number;
  dealDelta: [number, number, number, number];
  dealSummary: EstimationDealSummary | null;
  scores: [number, number, number, number];
  history: EstimationDealSummary[];
  winner: Seat | null;
  winnerTeam: Team | null;
  tie: boolean;
  seq: number;
}

export type EstimationAction =
  | { type: 'bid'; seat: Seat; tricks: number; trump: EstimationTrump }
  | { type: 'pass'; seat: Seat }
  | { type: 'dashCoul'; seat: Seat }
  | { type: 'estimate'; seat: Seat; value: number }
  | { type: 'play'; seat: Seat; card: string }
  | { type: 'nextDeal' };

export type EstimationEvent =
  | { type: 'dealStarted'; deal: number; dealer: Seat }
  | { type: 'bid'; seat: Seat; tricks: number; trump: EstimationTrump }
  | { type: 'pass'; seat: Seat }
  | { type: 'dashCoul'; seat: Seat }
  | { type: 'redealt'; dealer: Seat }
  | { type: 'biddingEnded'; caller: Seat; tricks: number; trump: EstimationTrump }
  | { type: 'estimate'; seat: Seat; value: number }
  | { type: 'estimatingEnded'; sum: number; over: boolean; riskSeat: Seat | null; riskLevel: number }
  | { type: 'cardPlayed'; seat: Seat; card: Card; trickSize: number }
  | { type: 'trickWon'; winner: Seat; cards: PlayedCard[] }
  | { type: 'dealScored'; summary: EstimationDealSummary }
  | { type: 'gameEnded'; winner: Seat | null; winnerTeam: Team | null; scores: [number, number, number, number] };

export interface EstimationApplyResult {
  state: EstimationState;
  events: EstimationEvent[];
}

export class EstimationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'EstimationError';
    this.code = code;
  }
}

/** Trump strength for equal-number bids: NT > ♠ > ♥ > ♦ > ♣. */
export const TRUMP_STRENGTH: Record<EstimationTrump, number> = { c: 1, d: 2, h: 3, s: 4, NT: 5 };

export const TRUMP_INFO: Record<EstimationTrump, { nameAr: string; glyph: string }> = {
  s: { nameAr: 'بستوني', glyph: '♠' },
  h: { nameAr: 'كبة', glyph: '♥' },
  d: { nameAr: 'ديناري', glyph: '♦' },
  c: { nameAr: 'سباتي', glyph: '♣' },
  NT: { nameAr: 'بلا حكم', glyph: '✦' },
};

export const ESTIMATION_TRUMPS: EstimationTrump[] = ['c', 'd', 'h', 's', 'NT'];
