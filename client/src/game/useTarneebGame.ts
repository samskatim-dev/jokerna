import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyAction,
  botAction,
  createGame,
  type Seat,
  type TarneebAction,
  type TarneebState,
  type Trump,
} from '@shared/index.ts';

export const HUMAN_SEAT: Seat = 0;
const BOT_DELAY_MS = 780;

export function useTarneebGame() {
  const [state, setState] = useState<TarneebState | null>(null);
  const [variantId, setVariantId] = useState('classic');
  const timerRef = useRef<number | null>(null);

  const start = useCallback((vid?: string) => {
    const chosen = vid ?? variantId;
    const seed = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    setVariantId(chosen);
    setState(createGame({ seed, variant: chosen, dealer: 0 }));
  }, [variantId]);

  const quit = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setState(null);
  }, []);

  const act = useCallback((action: TarneebAction) => {
    setState((prev) => {
      if (!prev) return prev;
      try {
        return applyAction(prev, action).state;
      } catch {
        return prev;
      }
    });
  }, []);

  // Bots act one at a time with a short pause so the table reads naturally.
  useEffect(() => {
    if (!state) return;
    const active = state.phase === 'bidding' || state.phase === 'trump' || state.phase === 'playing';
    if (!active || state.turn === HUMAN_SEAT) return;
    timerRef.current = window.setTimeout(() => {
      setState((prev) => {
        if (!prev) return prev;
        const action = botAction(prev, prev.turn);
        if (!action) return prev;
        try {
          return applyAction(prev, action).state;
        } catch {
          return prev;
        }
      });
    }, BOT_DELAY_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state]);

  const humanBid = useCallback((value: number | 'pass') => {
    act({ type: 'bid', seat: HUMAN_SEAT, value });
  }, [act]);

  const humanTrump = useCallback((trump: Trump) => {
    act({ type: 'chooseTrump', seat: HUMAN_SEAT, trump });
  }, [act]);

  const humanPlay = useCallback((card: string) => {
    act({ type: 'play', seat: HUMAN_SEAT, card });
  }, [act]);

  const nextRound = useCallback(() => {
    act({ type: 'nextRound' });
  }, [act]);

  return { state, variantId, setVariantId, start, quit, humanBid, humanTrump, humanPlay, nextRound };
}

export type TarneebGame = ReturnType<typeof useTarneebGame>;
