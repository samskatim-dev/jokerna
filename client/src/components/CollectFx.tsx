import type { CSSProperties } from 'react';
import type { Seat } from '@shared/index.ts';
import { Avatar } from '../ui/Art.tsx';

/** نقاط بداية الأوراق على الطاولة (مركز كل مقعد نسبةً لمنطقة الورق .trick-area). */
export const TRICK_CENTER: Record<Seat, { left: number; top: number }> = {
  0: { left: 50, top: 100 },
  1: { left: 78, top: 50 },
  2: { left: 50, top: 0 },
  3: { left: 22, top: 50 },
};

/** وين بتروح الأوراق عند الجمع — لمقعد الفائز. */
export const COLLECT_TARGET: Record<Seat, { left: number; top: number }> = {
  0: { left: 50, top: 138 },
  1: { left: 98, top: 50 },
  2: { left: 50, top: -28 },
  3: { left: 2, top: 50 },
};

/** مدة حركة الكارت الواحد (ms) — توقّف أول عالطاولة، سفر بطيء لمقعد الفائز، وقفة، ثم اختفاء. */
export const COLLECT_MOVE_MS = 1800;
/** توقيت ظهور بانر الفائز (ms) — لما تقرب الأوراق من مقعده. */
export const COLLECT_BANNER_DELAY_MS = 1150;
/** إزاحة بداية كل ورقة عن اللي قبلها (ms) — موجة بطيئة واضحة. */
export const COLLECT_CARD_STAGGER_MS = 55;

/**
 * ستايل الكارت وقت الجمع: CSS keyframes (cardCollect) بتتحرك من مكانها عالطاولة
 * لم��عد الفائز. ما منحط opacity:0 بالستايل المباشر — أول ما ينتركّب الكارت بيضل ظاهر
 * عالطاولة مدة التوقّف، بعدها يسافر ببطء، وبالآخر يختفي.
 */
export function collectCardStyle(winner: Seat, seat: Seat, order: number): CSSProperties {
  const from = TRICK_CENTER[seat] ?? TRICK_CENTER[0];
  const to = COLLECT_TARGET[winner] ?? COLLECT_TARGET[seat] ?? TRICK_CENTER[seat] ?? TRICK_CENTER[0];
  return {
    ['--cx0' as string]: `${from.left}%`,
    ['--cy0' as string]: `${from.top}%`,
    ['--cx1' as string]: `${to.left}%`,
    ['--cy1' as string]: `${to.top}%`,
    ['--collect-delay' as string]: `${order * COLLECT_CARD_STAGGER_MS}ms`,
    zIndex: 9 + order,
  } as CSSProperties;
}

/** بانر كبير واضح: مين أخذ الورق — اسم + صورة + النقاط. */
export function CollectBanner({
  name,
  note,
  tone = 'good',
}: {
  name: string;
  note?: string;
  tone?: 'good' | 'bad' | 'plain';
}) {
  return (
    <div className={`collect-banner collect-banner-${tone}`} role="status">
      <span className="collect-banner-label">أخذ الورق</span>
      <span className="collect-banner-main">
        <Avatar name={name} size={44} ring />
        <b className="collect-banner-name">{name}</b>
      </span>
      {note && <em className="collect-banner-note">{note}</em>}
    </div>
  );
}

/** شارة على مقعد الفائز + نبضة. */
export function SeatWinFlag() {
  return (
    <span className="seat-win-flag" aria-hidden="true">
      <i className="seat-win-arrow" />
      أخذ الورق
    </span>
  );
}
