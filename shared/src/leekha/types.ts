import type { Card } from '../cards.ts';
import type { RngState } from '../rng.ts';
import type { PlayedCard, Seat, Team } from '../tarneeb/types.ts';

/**
 * JOKERNA Leekha (ليخة) — لبنانية/شامية، ٤ لاعبين بفريقين (٠+٢ ضد ١+٣)، ٥٢ ورقة، ١٣ لكل لاعب.
 * كل جولة: كل لاعب يمرر ٣ أوراق (يمين ثم يسار بالتبادل) → لعب ١٣ أكلة بلا حكم،
 * لازم تتبع اللون النازل، وإذا ما عندك منه وعندك Q♠ أو 10♦ لازم تلعّخ واحدة منهن.
 * النقاط: Q♠ = ١٣ · 10♦ = ١٠ · كل كبة = ١ (المجموع ٣٦ بالجولة).
 * أول لاعب يوصل الهدف (١٠١ افتراضياً) فريقه بيخسر — أقل نقاط بيفوز.
 */
export type LeekhaPhase = 'passing' | 'playing' | 'dealEnd' | 'gameEnd';

export type PassDirection = 'right' | 'left';

export interface LeekhaVariant {
  id: string;
  nameAr: string;
  nameEn: string;
  /** أول لاعب يوصل هذا الرقم فريقه بيخسر. */
  targetScore: number;
  /** عدد الأوراق اللي بيتمررها كل لاعب قبل الجولة. */
  passCards: number;
  /** تمرير ٣ أوراق إجباري (false = بلا تمرير). */
  passEnabled: boolean;
  /** اتجاه التمرير يتبادل كل جولة (يمين ← يسار ← يمين…). */
  alternatePass: boolean;
  /** اتجاه ثابت إذا alternatePass = false. */
  fixedDirection: PassDirection;
  /** عند انقطاع اللون: لازم تلعب Q♠ أو 10♦ إذا عندك واحدة منهن. */
  forcedTaleekh: boolean;
  /** عدد جولات ثابت بدل اللعب للهدف (null = للهدف). */
  rounds: number | null;
}

export interface LeekhaTrickResult {
  cards: PlayedCard[];
  winner: Seat;
  /** نقاط الأكلة (٠ إذا ما فيها ورق ليخة). */
  points: number;
}

export interface LeekhaDealSummary {
  deal: number;
  dealer: Seat;
  passDirection: PassDirection;
  /** الأوراق اللي مرّرها كل لاعب (ids زي "s12"). */
  passed: [string[], string[], string[], string[]];
  /** نقاط جمعها كل لاعب من أكله هالجولة. */
  trickPoints: [number, number, number, number];
  /** نقاط كل فريق هالجولة. */
  teamDealPoints: [number, number];
  /** مجموع نقاط كل لاعب بعد الجولة. */
  seatScores: [number, number, number, number];
  /** مجموع نقاط كل فريق بعد الجولة. */
  teamScores: [number, number];
  /** في لاعب (أو أكثر) وصل الهدف. */
  over: boolean;
  /** الفريق الخاسر إذا انتهت اللعبة، وإلا null. */
  loserTeam: Team | null;
  /** اللعبة خلصت بهالجولة. */
  ended: boolean;
}

export interface LeekhaState {
  schema: 1;
  variant: LeekhaVariant;
  rng: RngState;
  /** رقم الجولة (1-based). */
  deal: number;
  dealer: Seat;
  phase: LeekhaPhase;
  /** مين دوره الآن (بالتمرير أو باللعب). */
  turn: Seat;
  hands: Card[][];
  passDirection: PassDirection;
  /** أوراق كل لاعب المختارة للتمرير (null إذا لسا ما اختار). */
  passes: (Card[] | null)[];
  /** لسا ما انبدّلت الأوراق (لتفادي تبديل مزدوج). */
  passesApplied: boolean;
  // اللعب
  trick: PlayedCard[];
  trickLeader: Seat | null;
  lastTrick: LeekhaTrickResult | null;
  trickPoints: [number, number, number, number];
  seatScores: [number, number, number, number];
  dealSummary: LeekhaDealSummary | null;
  history: LeekhaDealSummary[];
  winner: Seat | null;
  winnerTeam: Team | null;
  loserTeam: Team | null;
  tie: boolean;
  seq: number;
}

export type LeekhaAction =
  | { type: 'pass'; seat: Seat; cards: string[] }
  | { type: 'play'; seat: Seat; card: string }
  | { type: 'nextDeal' };

export type LeekhaEvent =
  | { type: 'dealStarted'; deal: number; dealer: Seat; passDirection: PassDirection }
  | { type: 'passed'; seat: Seat; cards: Card[] }
  | { type: 'passesSwapped'; passDirection: PassDirection }
  | { type: 'cardPlayed'; seat: Seat; card: Card; trickSize: number }
  | { type: 'trickWon'; winner: Seat; cards: PlayedCard[]; points: number }
  | { type: 'dealScored'; summary: LeekhaDealSummary }
  | {
      type: 'gameEnded';
      winner: Seat | null;
      winnerTeam: Team | null;
      loserTeam: Team | null;
      seatScores: [number, number, number, number];
    };

export interface LeekhaApplyResult {
  state: LeekhaState;
  events: LeekhaEvent[];
}

export class LeekhaError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'LeekhaError';
    this.code = code;
  }
}

export const LEEKHA_CARD_POINTS = {
  /** Q♠ = ١٣ */
  queenSpades: 13,
  /** 10♦ = ١٠ */
  tenDiamonds: 10,
  /** كل كبة = ١ */
  heart: 1,
} as const;
