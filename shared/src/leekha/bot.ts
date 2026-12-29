import { cardId, type Card } from '../cards.ts';
import type { PlayedCard, Seat } from '../tarneeb/types.ts';
import {
  applyLeekhaAction,
  isLeekhaHonour,
  leekhaCardPoints,
  leekhaPartnerOf,
  leekhaTrickWinner,
  legalLeekhaPlays,
} from './engine.ts';
import type { LeekhaAction, LeekhaState } from './types.ts';

/** خطر الورقة بيد اللاعب — الأعلى = أولى إنه يمررها. */
function passDanger(card: Card): number {
  if (card.suit === 's' && card.rank === 12) return 1000; // Q♠
  if (card.suit === 'd' && card.rank === 10) return 900; // 10♦
  if (card.suit === 'h') return 500 + card.rank * 5; // كبة عالية أخطر
  return 100 - card.rank; // بلا ليخة: مرّر الأوراق الصغيرة
}

/** الأوراق الثلاث اللي البوت بيمررها. */
export function leekhaChoosePass(state: LeekhaState, seat: Seat): Card[] {
  const need = state.variant.passCards;
  return state.hands[seat]
    .slice()
    .sort((a, b) => passDanger(b) - passDanger(a) || b.rank - a.rank)
    .slice(0, need);
}

function trickWinnerIf(trick: PlayedCard[], seat: Seat, card: Card): Seat {
  return leekhaTrickWinner([...trick, { seat, card }]);
}

function leadChoice(legal: Card[]): Card {
  const quiet = legal.filter((c) => c.suit !== 'h' && !isLeekhaHonour(c));
  const pool = quiet.length > 0 ? quiet : legal;
  return pool
    .slice()
    .sort((a, b) => leekhaCardPoints(a) - leekhaCardPoints(b) || a.rank - b.rank)[0];
}

/** اختيار البوت للورقة: يتجنّب أكل النقاط، ويهدي شريكه إذا الشريك رابح الأكلة. */
export function leekhaChoosePlay(state: LeekhaState, seat: Seat): Card {
  const legal = legalLeekhaPlays(state, seat);
  if (state.trick.length === 0) return leadChoice(legal);

  const currentWinner = leekhaTrickWinner(state.trick);
  const partnerWinning = currentWinner === leekhaPartnerOf(seat);

  if (partnerWinning) {
    // الشريك رابح: نكبّس عليه أعلى نقاط (كبة/Q♠/10♦) — إذاً ما في خوف ياخدها.
    return legal
      .slice()
      .sort((a, b) => leekhaCardPoints(b) - leekhaCardPoints(a) || b.rank - a.rank)[0];
  }

  const losing = legal.filter((c) => trickWinnerIf(state.trick, seat, c) !== seat);
  if (losing.length > 0) {
    // منخسر الأكلة: نتخلّص من أعلى نقاط بأمان.
    return losing
      .slice()
      .sort((a, b) => leekhaCardPoints(b) - leekhaCardPoints(a) || a.rank - b.rank)[0];
  }

  // مجبور نربح: أقل نقاط ثم أقل رتبة.
  return legal
    .slice()
    .sort((a, b) => leekhaCardPoints(a) - leekhaCardPoints(b) || a.rank - b.rank)[0];
}

/** أكشن البوت للمقعد اللي عليه الدور (أو null إذا ما عليه دور). */
export function leekhaBotAction(state: LeekhaState, seat: Seat): LeekhaAction | null {
  if (seat !== state.turn) return null;
  switch (state.phase) {
    case 'passing':
      return { type: 'pass', seat, cards: leekhaChoosePass(state, seat).map(cardId) };
    case 'playing':
      return { type: 'play', seat, card: cardId(leekhaChoosePlay(state, seat)) };
    case 'dealEnd':
      return { type: 'nextDeal' };
    default:
      return null;
  }
}

/** يخلّص لعبة كاملة بالبوتات (للاختبارات والمحاكاة). */
export function playLeekhaOut(state: LeekhaState, maxSteps = 20000): LeekhaState {
  let cur = state;
  for (let i = 0; i < maxSteps && cur.phase !== 'gameEnd'; i++) {
    const action = leekhaBotAction(cur, cur.turn);
    if (!action) throw new Error(`Bot has no action in phase ${cur.phase} for seat ${cur.turn}`);
    cur = applyLeekhaAction(cur, action).state;
  }
  return cur;
}
