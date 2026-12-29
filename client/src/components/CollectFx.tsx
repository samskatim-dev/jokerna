import type { CSSProperties } from 'react';
import type { Seat } from '@shared/index.ts';
import { Avatar } from '../ui/Art.tsx';

/** وين بتروح الأوراق عند الجمع — لمقعد الفائز. */
export const COLLECT_TARGET: Record<Seat, { left: number; top: number }> = {
  0: { left: 50, top: 140 },
  1: { left: 104, top: 46 },
  2: { left: 50, top: -30 },
  3: { left: -4, top: 46 },
};

/** مدة حركة جمع الورق (ms) — الجولة التالية ما تبدأ قبلها. لازم تطابق COLLECT_MS بالهوك. */
export const COLLECT_MOVE_MS = 1150;

/**
 * ستايل الكارت وقت الجمع: مسار بطيء واضح من وسط الطاولة لمقعد الفائز،
 * يوقف لحظة عند المقعد وبعدين يختفي.
 */
export function collectCardStyle(winner: Seat, order: number): CSSProperties {
  const t = COLLECT_TARGET[winner];
  return {
    animationDelay: `${order * 45}ms`,
    left: `${t.left}%`,
    top: `${t.top}%`,
    transition: `left ${COLLECT_MOVE_MS}ms cubic-bezier(0.3, 0, 0.2, 1), top ${COLLECT_MOVE_MS}ms cubic-bezier(0.3, 0, 0.2, 1), opacity 0.4s ease ${COLLECT_MOVE_MS - 80}ms, scale ${COLLECT_MOVE_MS}ms ease, rotate ${COLLECT_MOVE_MS}ms ease`,
    opacity: 0,
    scale: '0.58',
    rotate: '10deg',
    zIndex: 9,
  };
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
