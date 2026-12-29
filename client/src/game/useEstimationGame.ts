import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyEstimationAction,
  cardId,
  createEstimationGame,
  estimationBotAction,
  TRUMP_INFO,
  type EstimationAction,
  type EstimationEvent,
  type EstimationState,
  type EstimationTrump,
  type Seat,
} from '@shared/index.ts';
import { sfx } from '../lib/sfx.ts';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, seatLabel } from '../lib/format.ts';
import { useCollectFx } from './useCollectFx.ts';

export const EST_HUMAN_SEAT: Seat = 0;
const BOT_DELAY_MS = 760;
const MAX_LOG = 160;

export interface EstimationLogEntry {
  id: number;
  deal: number;
  kind: 'sys' | 'bid' | 'estimate' | 'play' | 'trick' | 'deal';
  seat?: Seat;
  text: string;
}

export interface EstimationGameOptions {
  variantId?: string;
  seatNames?: Partial<Record<Seat, string>>;
  botDelayMs?: number;
  animations?: boolean;
}

export type EstimationSeatNames = Partial<Record<Seat, string>>;

function cardLabel(suit: keyof typeof SUIT_GLYPH, rank: number): string {
  const r = rank === 14 ? 'A' : rank === 13 ? 'K' : rank === 12 ? 'Q' : rank === 11 ? 'J' : String(rank);
  return `${r}${SUIT_GLYPH[suit]}`;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

function trumpText(t: EstimationTrump): string {
  return `${TRUMP_INFO[t].nameAr} ${TRUMP_INFO[t].glyph}`;
}

function describe(ev: EstimationEvent, names: EstimationSeatNames, deal: number): Omit<EstimationLogEntry, 'id'> | null {
  const nm = (s: Seat) => seatLabel(s, names);
  switch (ev.type) {
    case 'dealStarted':
      return { deal: ev.deal, kind: 'sys', text: `بدت الجولة ${ev.deal} — الموزّع ${nm(ev.dealer)}` };
    case 'bid':
      return { deal, kind: 'bid', seat: ev.seat, text: `${nm(ev.seat)} طلب ${ev.tricks} ${trumpText(ev.trump)}` };
    case 'pass':
      return { deal, kind: 'bid', seat: ev.seat, text: `${nm(ev.seat)}: باص` };
    case 'dashCoul':
      return { deal, kind: 'bid', seat: ev.seat, text: `${nm(ev.seat)}: داش كول (ولا أكلة)` };
    case 'redealt':
      return { deal, kind: 'sys', text: 'الكل باص — إعادة توزيع' };
    case 'biddingEnded':
      return { deal, kind: 'bid', seat: ev.caller, text: `${nm(ev.caller)} الكول: ${ev.tricks} ${trumpText(ev.trump)}` };
    case 'estimate':
      return { deal, kind: 'estimate', seat: ev.seat, text: `${nm(ev.seat)} قدّر ${ev.value} ${ev.value === 1 ? 'أكلة' : 'أكلات'}` };
    case 'estimatingEnded':
      return {
        deal,
        kind: 'sys',
        text: `مجموع التقديرات ${ev.sum} (${ev.over ? 'أوفر' : 'أندر'})${ev.riskSeat !== null ? ` — ${nm(ev.riskSeat)} ريسك ×${ev.riskLevel + 1}` : ''}`,
      };
    case 'cardPlayed':
      return { deal, kind: 'play', seat: ev.seat, text: `${nm(ev.seat)} نزّل ${cardLabel(ev.card.suit, ev.card.rank)}` };
    case 'trickWon':
      return { deal, kind: 'trick', seat: ev.winner, text: `${nm(ev.winner)} أخذ الفتة` };
    case 'dealScored':
      return {
        deal,
        kind: 'deal',
        text: `نتيجة الجولة: ${[0, 1, 2, 3].map((s) => `${nm(s as Seat)} ${signed(ev.summary.delta[s])}`).join(' · ')}${ev.summary.noExact ? ' — ما حدا أصاب، الجاي مضاعف' : ''}`,
      };
    case 'gameEnded':
      return { deal, kind: 'deal', text: 'انتهت اللعبة' };
    default:
      return null;
  }
}

export function useEstimationGame(options: EstimationGameOptions = {}) {
  const [state, setState] = useState<EstimationState | null>(null);
  const [log, setLog] = useState<EstimationLogEntry[]>([]);
  const [variantId, setVariantId] = useState(options.variantId ?? 'teams30');
  const [botDelay, setBotDelay] = useState(options.botDelayMs ?? BOT_DELAY_MS);
  const animEnabled = options.animations !== false;
  const { collectFx, collecting, trigger: triggerCollect } = useCollectFx(animEnabled);
  const stateRef = useRef<EstimationState | null>(null);
  const timerRef = useRef<number | null>(null);
  const logIdRef = useRef(0);
  const namesRef = useRef<EstimationSeatNames>(options.seatNames ?? {});
  namesRef.current = options.seatNames ?? namesRef.current;

  const appendLog = useCallback((events: EstimationEvent[], deal: number) => {
    const entries: EstimationLogEntry[] = [];
    for (const ev of events) {
      const d = describe(ev, namesRef.current, deal);
      if (!d) continue;
      logIdRef.current += 1;
      entries.push({ id: logIdRef.current, ...d });
    }
    if (entries.length) setLog((prev) => [...prev, ...entries].slice(-MAX_LOG));
  }, []);

  const start = useCallback(
    (vid?: string, seedIn?: string) => {
      const chosen = vid ?? variantId;
      const seed = seedIn ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      setVariantId(chosen);
      const next = createEstimationGame({ seed, variant: chosen });
      stateRef.current = next;
      setState(next);
      logIdRef.current = 0;
      setLog([{ id: 0, deal: 1, kind: 'sys', text: 'التوزيع — المزايدة من ٤ أكلات وطالع' }]);
      sfx.deal();
    },
    [variantId],
  );

  const quit = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    stateRef.current = null;
    setState(null);
  }, []);

  const apply = useCallback(
    (action: EstimationAction, sound = true) => {
      const prev = stateRef.current;
      if (!prev) return false;
      try {
        const res = applyEstimationAction(prev, action);
        stateRef.current = res.state;
        setState(res.state);
        appendLog(res.events, prev.deal);
        for (const ev of res.events) {
          if (ev.type === 'dealStarted') sfx.deal();
          else if (ev.type === 'bid' || ev.type === 'dashCoul') sfx.bid();
          else if (ev.type === 'estimate') sfx.tap();
          else if (ev.type === 'cardPlayed') sfx.card();
          else if (ev.type === 'trickWon') {
            triggerCollect(`est:${prev.deal}:${res.state.seq}`, ev.winner, ev.cards, 0);
            sfx.collect();
          } else if (ev.type === 'dealScored' && sound) {
            const mine = ev.summary.delta[EST_HUMAN_SEAT];
            if (mine > 0) sfx.win();
            else if (mine < 0) sfx.lose();
          }
        }
        return true;
      } catch {
        return false;
      }
    },
    [appendLog, triggerCollect],
  );

  // دور البوتات
  useEffect(() => {
    if (!state) return;
    if (collecting) return; // اللعب ما يكمل قبل ما تخلص حركة جمع الورق
    const active = state.phase === 'bidding' || state.phase === 'estimating' || state.phase === 'playing';
    if (!active) return;
    if (state.turn === EST_HUMAN_SEAT) return;
    timerRef.current = window.setTimeout(() => {
      const cur = stateRef.current;
      if (!cur) return;
      const action = estimationBotAction(cur, cur.turn);
      if (action) apply(action, false);
    }, botDelay);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state, botDelay, apply, collecting]);

  const humanBid = useCallback((tricks: number, trump: EstimationTrump) => apply({ type: 'bid', seat: EST_HUMAN_SEAT, tricks, trump }), [apply]);
  const humanPass = useCallback(() => apply({ type: 'pass', seat: EST_HUMAN_SEAT }), [apply]);
  const humanDash = useCallback(() => apply({ type: 'dashCoul', seat: EST_HUMAN_SEAT }), [apply]);
  const humanEstimate = useCallback((value: number) => apply({ type: 'estimate', seat: EST_HUMAN_SEAT, value }), [apply]);
  const humanPlay = useCallback((card: string) => apply({ type: 'play', seat: EST_HUMAN_SEAT, card }), [apply]);
  const nextDeal = useCallback(() => apply({ type: 'nextDeal' }), [apply]);

  return {
    state,
    log,
    variantId,
    setVariantId,
    botDelay,
    setBotDelay,
    start,
    quit,
    humanBid,
    humanPass,
    humanDash,
    humanEstimate,
    humanPlay,
    nextDeal,
    collectFx,
    collecting,
  };
}

export type EstimationGame = ReturnType<typeof useEstimationGame>;

export { cardId, DEFAULT_SEAT_NAMES };
