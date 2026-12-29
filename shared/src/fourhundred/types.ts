import type { Card } from '../cards.ts';
import type { RngState } from '../rng.ts';
import type { PlayedCard, Seat, Team } from '../tarneeb/types.ts';

/**
 * JOKERNA «٤٠٠» (أربعميّة) — لبنانية/شامية، ٤ لاعبين بفريقين (٠+٢ ضد ١+٣)، ٥٢ ورقة، ١٣ لكل لاعب.
 * الكبة (♥) حكم دائم. كل لاعب بيطلب مرّة وحدة (٢..١٣) عدد الأكلات اللي بياخدهن لحاله،
 * ومجموع الطلبات لازم يوصل حد أدنى (١١، وبيزيد مع النقاط العالية). النقاط فردية لكل لاعب،
 * والفريق بيفوز لما واحد من لاعبيه يوصل ٤١+ وشريكه فوق الصفر.
 *
 * المصادر (شوف docs/RULES-400.md):
 *  - Jawaker — قوانين 400: blog.jawaker.com/tarneeb400-rules
 *  - Pagat — Forty-One: pagat.com/auctionwhist/41.html (نسخة لبنان ٤٠٠)
 *  - 400score.app — جدول النقاط والحدود الدنيا
 *  - Diwaniye — 400 vs Tarneeb / How to play 400
 */
export type FourHundredPhase = 'bidding' | 'playing' | 'dealEnd' | 'gameEnd';

export interface FourHundredVariant {
  id: string;
  nameAr: string;
  nameEn: string;
  /** نقاط الفوز (٤١ افتراضياً). */
  targetScore: number;
  /** أقل طلب بالبداية (٢). */
  minBidBase: number;
  /** أعلى طلب (١٣). */
  maxBid: number;
  /** لاعب واحد بس بيقدر يطلب ١٣ بكل جولة. */
  singleMaxBid: boolean;
  /** الحد الأدنى للطلب بيزيد مع النقاط: ٣٠–٣٩ ← ٣ · ٤٠–٤٩ ← ٤ · ٥٠–٥٩ ← ٥ … */
  risingMinBid: boolean;
  /** الحد الأدنى لمجموع الطلبات بيزيد مع النقاط: ١١ ← ١٢ (٣٠+) ← ١٣ (٤٠+) ← ١٤ (٥٠+). */
  risingMinTotal: boolean;
  minTotalBase: number;
  /** طلب ١٣: إذا أخد كل الأكلات فريقه بيفوز باللعبة فوراً، وإذا خسر أكلة فريقه بيخسر. */
  bid13WinsGame: boolean;
  /** جدول قيم الطلبات (index = عدد الطلبات) لما يكون مجموع اللاعب قبل الجولة أقل من ٣٠. */
  scoreTableLow: number[];
  /** نفس الجدول لما يكون مجموع اللاعب ٣٠ أو أكثر. */
  scoreTableHigh: number[];
  /** عدد جولات ثابت بدل اللعب للهدف (null = للهدف). */
  rounds: number | null;
}

export interface FourHundredTrickResult {
  cards: PlayedCard[];
  winner: Seat;
}

export interface FourHundredVoidDeal {
  deal: number;
  dealer: Seat;
  bids: [number, number, number, number];
  total: number;
  required: number;
}

export interface FourHundredDealSummary {
  deal: number;
  dealer: Seat;
  bids: [number, number, number, number];
  tricks: [number, number, number, number];
  /** قيمة كل طلب بالنقاط (من الجدول حسب مجموع اللاعب قبل الجولة). */
  bidValues: [number, number, number, number];
  /** كم نقطة انضافت/انطرحت لكل لاعب. */
  deltas: [number, number, number, number];
  made: [boolean, boolean, boolean, boolean];
  seatScoresBefore: [number, number, number, number];
  seatScores: [number, number, number, number];
  teamScores: [number, number];
  /** نتيجة فورية من طلب الـ١٣ (نمط bid13WinsGame): الفريق اللي ربح/خسر. */
  instant: 'win' | 'lose' | null;
  instantSeat: Seat | null;
  ended: boolean;
  winnerTeam: Team | null;
  tie: boolean;
}

export interface FourHundredState {
  schema: 1;
  variant: FourHundredVariant;
  rng: RngState;
  /** رقم الجولة المحسوبة (1-based) — ما بيزيد على إعادة التوزيع. */
  deal: number;
  dealer: Seat;
  phase: FourHundredPhase;
  /** مين دوره الآن (بالطلب أو باللعب). */
  turn: Seat;
  hands: Card[][];
  /** طلبات المقاعد (null = لسا ما طلب). */
  bids: (number | null)[];
  /** ترتيب المقاعد بالطلب: يبدأ من يمين الموزّع والموزّع آخر واحد. */
  bidOrder: Seat[];
  /** مين بيدور بالطلب (0..3) — 4 = خلص الطلب. */
  bidIndex: number;
  bidTotal: number;
  tricks: [number, number, number, number];
  trick: PlayedCard[];
  trickLeader: Seat | null;
  lastTrick: FourHundredTrickResult | null;
  tricksDone: number;
  seatScores: [number, number, number, number];
  dealSummary: FourHundredDealSummary | null;
  history: FourHundredDealSummary[];
  /** جولات ملغاة (مجموع الطلبات أقل من الحد) — تاريخها للعرض. */
  voidDeals: FourHundredVoidDeal[];
  redeals: number;
  winner: Seat | null;
  winnerTeam: Team | null;
  loserTeam: Team | null;
  tie: boolean;
  seq: number;
}

export type FourHundredAction =
  | { type: 'bid'; seat: Seat; bid: number }
  | { type: 'play'; seat: Seat; card: string }
  | { type: 'nextDeal' };

export type FourHundredEvent =
  | { type: 'dealStarted'; deal: number; dealer: Seat; firstBidder: Seat }
  | { type: 'bid'; seat: Seat; bid: number; total: number }
  | { type: 'biddingComplete'; total: number; required: number }
  | { type: 'redeal'; deal: number; dealer: Seat; bids: [number, number, number, number]; total: number; required: number }
  | { type: 'cardPlayed'; seat: Seat; card: Card; trickSize: number }
  | { type: 'trickWon'; winner: Seat; cards: PlayedCard[] }
  | { type: 'dealScored'; summary: FourHundredDealSummary }
  | {
      type: 'gameEnded';
      winner: Seat | null;
      winnerTeam: Team | null;
      loserTeam: Team | null;
      seatScores: [number, number, number, number];
      tie: boolean;
    };

export interface FourHundredApplyResult {
  state: FourHundredState;
  events: FourHundredEvent[];
}

export class FourHundredError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'FourHundredError';
    this.code = code;
  }
}

/** الحكم الثابت. */
export const FOUR_HUNDRED_TRUMP = 'h' as const;

/** بعد كم نقطة يبلّش الحد الأدنى يرتفع (٣٠). */
export const FOUR_HUNDRED_RISING_SCORE = 30;
