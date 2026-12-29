import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayedCard, Seat } from '@shared/index.ts';

export interface CollectFx {
  id: number;
  winner: Seat;
  cards: PlayedCard[];
  penalty: number;
}

/** مدة حركة جمع الورق (ms) — الجولة التالية ما بتبدأ قبلها. */
export const COLLECT_MS = 2600;

/**
 * أنيميشن جمع الكبّوس/الأكلة: لما لاعب يفوز، الأوراق بتنتقل ببطء من وسط الطاولة لمقعده،
 * مع بانر كبير باسمه وصورته وشارة على مقعده، واللعب ينتظر لين تخلص الحركة.
 * - مرة وحدة لكل أكلة: المفتاح (مفتاح اللعبة + seq) بيمنع التكرار حتى لو انعاد الحدث بعد إعادة اتصال.
 * - إذا الأنيميشن مقفول (إعدادات الأجهزة الضعيفة) ما بتشتغل ولا بتأخّر اللعب.
 */
export function useCollectFx(enabled: boolean) {
  const [fx, setFx] = useState<CollectFx | null>(null);
  const timerRef = useRef<number | null>(null);
  const idRef = useRef(0);
  const lastKeyRef = useRef<string>('');
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    if (!enabled) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = null;
      setFx(null);
    }
  }, [enabled]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const trigger = useCallback((key: string, winner: Seat, cards: PlayedCard[], penalty: number) => {
    if (!enabledRef.current) return;
    if (lastKeyRef.current === key) return; // نفس الأكلة ما بتنجمع مرتين
    lastKeyRef.current = key;
    idRef.current += 1;
    const id = idRef.current;
    setFx({ id, winner, cards: cards.slice(), penalty });
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setFx((cur) => (cur && cur.id === id ? null : cur));
    }, COLLECT_MS);
  }, []);

  const clear = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setFx(null);
  }, []);

  return { collectFx: fx, collecting: fx !== null, trigger, clear };
}
