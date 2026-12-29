import type { Card, Suit } from '../cards.ts';
import type { RngState } from '../rng.ts';
import type { PlayedCard, Seat } from '../tarneeb/types.ts';

/**
 * JOKERNA Trix (تركس) — 4 players, individual scores, 4 kingdoms × 5 contracts.
 * Rules follow the standard Levantine Trix (Pagat "Trex") with the owner's points:
 *   شيخ الكبة −75 · البنات −25 لكل بنت · الديناري −10 لكل ورقة · اللطوش −15 لكل أكلة
 *   التركس: أول من يخلص +200، ثم +150، +100، والأخير +50.
 */
export type TrixContract = 'kingOfHearts' | 'queens' | 'diamonds' | 'collections' | 'trix';

export const TRIX_CONTRACTS: TrixContract[] = ['kingOfHearts', 'queens', 'diamonds', 'collections', 'trix'];

export type TrixPhase = 'choosing' | 'doubling' | 'playing' | 'dealEnd' | 'gameEnd';

export interface TrixVariant {
  id: string;
  nameAr: string;
  nameEn: string;
  /** Number of kingdoms in a game (1 = quick 5-deal game, 4 = full 20-deal game). */
  kingdoms: number;
  /** Holders of K♥ / queens may double them before the first lead. */
  doubling: boolean;
  /** King of Hearts: hearts may not be led while holding another suit. */
  heartsLeadRestricted: boolean;
  /** Trix: holding 4 twos (or 3 twos + the 3 of the 4th suit) forces a redeal. */
  redealTwos: boolean;
  /** First kingdom owner: holder of 7♥ in the first deal, or seat 0. */
  firstKing: 'sevenOfHearts' | 'seatZero';
}

export interface TrixScoring {
  kingOfHearts: number;
  queen: number;
  diamond: number;
  trick: number;
  trix: [number, number, number, number];
}

export const TRIX_SCORING: TrixScoring = {
  kingOfHearts: 75,
  queen: 25,
  diamond: 10,
  trick: 15,
  trix: [200, 150, 100, 50],
};

export interface TrixLayoutCell {
  low: number;
  high: number;
}

export interface TrixDoubledQueen {
  card: string;
  holder: Seat;
}

export interface TrixTrickResult {
  cards: PlayedCard[];
  winner: Seat;
  /** Penalty points handed out by this trick (positive number). */
  penalty: number;
}

export interface TrixDealSummary {
  deal: number;
  kingdom: number;
  king: Seat;
  contract: TrixContract;
  doubled: { kingOfHearts: boolean; queens: string[] };
  /** Points each seat got this deal (negative = lost). */
  delta: [number, number, number, number];
  /** Running totals after this deal. */
  scores: [number, number, number, number];
  kingTaker: Seat | null;
  queensBy: [number, number, number, number];
  diamondsBy: [number, number, number, number];
  tricksBy: [number, number, number, number];
  trixOrder?: Seat[];
}

export interface TrixState {
  schema: 1;
  variant: TrixVariant;
  scoring: TrixScoring;
  rng: RngState;
  /** 1-based deal number in the whole game (1..20 for a full game). */
  deal: number;
  /** 0-based kingdom index. */
  kingdom: number;
  /** Owner of the current kingdom (also deals and leads first). */
  king: Seat;
  /** Contracts already played in the current kingdom. */
  usedContracts: TrixContract[];
  contract: TrixContract | null;
  phase: TrixPhase;
  /** Whose action is expected now. */
  turn: Seat;
  hands: Card[][];
  // Trick contracts
  trick: PlayedCard[];
  trickLeader: Seat | null;
  tricksWon: [number, number, number, number];
  queenTakers: [number, number, number, number];
  diamondTakers: [number, number, number, number];
  kingTaker: Seat | null;
  lastTrick: TrixTrickResult | null;
  // Trix (layout) contract
  layout: Record<Suit, TrixLayoutCell | null>;
  finished: Seat[];
  passStreak: number;
  // Doubling
  doubledKing: boolean;
  doubledKingHolder: Seat | null;
  doubledQueens: TrixDoubledQueen[];
  doubleQueue: Seat[];
  // Scoring
  dealDelta: [number, number, number, number];
  dealSummary: TrixDealSummary | null;
  scores: [number, number, number, number];
  history: TrixDealSummary[];
  winner: Seat | null;
  tie: boolean;
  seq: number;
}

export type TrixAction =
  | { type: 'chooseContract'; seat: Seat; contract: TrixContract }
  | { type: 'decideDouble'; seat: Seat; cards: string[] }
  | { type: 'play'; seat: Seat; card: string }
  | { type: 'pass'; seat: Seat }
  | { type: 'nextDeal' };

export type TrixEvent =
  | { type: 'dealStarted'; deal: number; kingdom: number; king: Seat }
  | { type: 'contractChosen'; seat: Seat; contract: TrixContract }
  | { type: 'doubled'; seat: Seat; cards: string[]; contract: TrixContract }
  | { type: 'cardPlayed'; seat: Seat; card: Card; trickSize: number }
  | { type: 'trixPlayed'; seat: Seat; card: Card; remaining: number }
  | { type: 'passed'; seat: Seat }
  | { type: 'playerOut'; seat: Seat; place: number }
  | { type: 'trickWon'; winner: Seat; cards: PlayedCard[]; penalty: number }
  | { type: 'redealt'; king: Seat; reason: 'twos' }
  | { type: 'dealScored'; summary: TrixDealSummary }
  | { type: 'gameEnded'; winner: Seat; scores: [number, number, number, number] };

export interface TrixApplyResult {
  state: TrixState;
  events: TrixEvent[];
}

export class TrixError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'TrixError';
    this.code = code;
  }
}

export interface TrixContractInfo {
  nameAr: string;
  nameEn: string;
  /** Short line shown on the table chip. */
  hintAr: string;
  /** Sign of the contract for the player: negative = avoid, positive = race. */
  sign: 'minus' | 'plus';
}

export const CONTRACT_INFO: Record<TrixContract, TrixContractInfo> = {
  kingOfHearts: {
    nameAr: 'شيخ الكبة',
    nameEn: 'King of Hearts',
    hintAr: 'اللي ياخد K♥ −75',
    sign: 'minus',
  },
  queens: {
    nameAr: 'البنات',
    nameEn: 'Queens',
    hintAr: 'كل بنت −25',
    sign: 'minus',
  },
  diamonds: {
    nameAr: 'الديناري',
    nameEn: 'Diamonds',
    hintAr: 'كل ديناري −10',
    sign: 'minus',
  },
  collections: {
    nameAr: 'اللطوش',
    nameEn: 'Collections',
    hintAr: 'كل أكلة −15',
    sign: 'minus',
  },
  trix: {
    nameAr: 'التركس',
    nameEn: 'Trix',
    hintAr: 'الأول +200 · التاني +150 · التالت +100 · الأخير +50',
    sign: 'plus',
  },
};
