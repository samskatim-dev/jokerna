import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyAction,
  botAction,
  createGame,
  type Seat,
  type TarneebAction,
  type TarneebEvent,
  type TarneebState,
  type Trump,
} from '@shared/index.ts';
import { sfx } from '../lib/sfx.ts';
import { seatLabel, trumpLabel } from '../lib/format.ts';
import { useCollectFx, type CollectFx } from './useCollectFx.ts';

export const HUMAN_SEAT: Seat = 0;
const BOT_DELAY_MS = 800;
const MAX_LOG = 120;

export interface GameLogEntry {
  id: number;
  round: number;
  text: string;
  kind: 'bid' | 'play' | 'trick' | 'round' | 'sys';
  seat?: Seat;
}

export interface TarneebGameOptions {
  variantId?: string;
  seatNames?: Partial<Record<Seat, string>>;
  botDelayMs?: number;
  /** أنيميشن جمع الورق — بيتقفل من الإعدادات للأجهزة الضعيفة. */
  animations?: boolean;
}

export type SeatNames = Partial<Record<Seat, string>>;

function describe(ev: TarneebEvent, names: SeatNames, round: number): Omit<GameLogEntry, 'id'> | null {
  switch (ev.type) {
    case 'bid':
      return {
        round,
        kind: 'bid',
        seat: ev.seat,
        text: ev.value === 'pass' ? `${seatLabel(ev.seat, names)}: بسّ` : `${seatLabel(ev.seat, names)}: نادى ${ev.value}`,
      };
    case 'biddingEnded':
      return { round, kind: 'bid', text: `${seatLabel(ev.declarer, names)} أخذ الطلب بـ ${ev.bid}` };
    case 'trumpChosen':
      return { round, kind: 'bid', seat: ev.declarer, text: `${seatLabel(ev.declarer, names)} اختار الحكم: ${trumpLabel(ev.trump)}` };
    case 'cardPlayed':
      return { round, kind: 'play', seat: ev.seat, text: `${seatLabel(ev.seat, names)} لعب ${ev.card.rank === 11 ? 'J' : ev.card.rank === 12 ? 'Q' : ev.card.rank === 13 ? 'K' : ev.card.rank === 14 ? 'A' : ev.card.rank}${ev.card.suit === 's' ? '♠' : ev.card.suit === 'h' ? '♥' : ev.card.suit === 'd' ? '♦' : '♣'}` };
    case 'trickWon':
      return { round, kind: 'trick', seat: ev.winner, text: `${seatLabel(ev.winner, names)} كسب الكبّوس` };
    case 'roundScored':
      return {
        round: ev.summary.round,
        kind: 'round',
        text: `نتيجة الجولة ${ev.summary.round}: ${ev.summary.made ? 'نجح الطلب' : 'فشل الطلب'} — فريقنا ${ev.summary.totals[0]} / الخصم ${ev.summary.totals[1]}`,
      };
    case 'roundStarted':
      return { round: ev.round, kind: 'sys', text: `بدت الجولة ${ev.round}` };
    case 'redealt':
      return { round, kind: 'sys', text: 'الكل بسّ — إعادة توزيع' };
    case 'gameEnded':
      return { round, kind: 'round', text: ev.winnerTeam === 0 ? 'فريقنا فاز باللعبة!' : 'الخصم فاز باللعبة' };
    default:
      return null;
  }
}

export function useTarneebGame(options: TarneebGameOptions = {}) {
  const [state, setState] = useState<TarneebState | null>(null);
  const [log, setLog] = useState<GameLogEntry[]>([]);
  const [variantId, setVariantId] = useState(options.variantId ?? 'classic');
  const [botDelay, setBotDelay] = useState(options.botDelayMs ?? BOT_DELAY_MS);
  const animEnabled = options.animations !== false;
  const { collectFx, collecting, trigger: triggerCollect } = useCollectFx(animEnabled);
  const stateRef = useRef<TarneebState | null>(null);
  const timerRef = useRef<number | null>(null);
  const logIdRef = useRef(0);
  const namesRef = useRef<SeatNames>(options.seatNames ?? {});
  namesRef.current = options.seatNames ?? namesRef.current;

  const appendLog = useCallback((events: TarneebEvent[], round: number) => {
    const entries: GameLogEntry[] = [];
    for (const ev of events) {
      const d = describe(ev, namesRef.current, round);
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
      const next = createGame({ seed, variant: chosen, dealer: 0 });
      stateRef.current = next;
      setState(next);
      logIdRef.current = 0;
      setLog([{ id: 0, round: 1, kind: 'sys', text: 'بدت اللعبة — وزّعنا الورق' }]);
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
    (action: TarneebAction, sound = true) => {
      const prev = stateRef.current;
      if (!prev) return;
      try {
        const res = applyAction(prev, action);
        stateRef.current = res.state;
        setState(res.state);
        appendLog(res.events, prev.round);
        // جمع الورق: مرة وحدة لكل أكلة (المفتاح من رقم اللعبة + seq) — ما بتنعاد لو انقطع الاتصال.
        for (const ev of res.events) {
          if (ev.type === 'trickWon') {
            triggerCollect(`${prev.round}:${res.state.seq}`, ev.winner, ev.cards, 0);
            if (sound) sfx.collect();
          }
        }
        if (sound) {
          if (action.type === 'play') sfx.card();
          else if (action.type === 'bid' || action.type === 'chooseTrump') sfx.bid();
        }
      } catch {
        /* حركة غير قانونية — نتجاهل */
      }
    },
    [appendLog],
  );

  // دور البوتات: حركة وحدة كل botDelay حتى يرجع الدور للاعب.
  useEffect(() => {
    if (!state) return;
    if (collecting) return; // الجولة التالية ما بتبدأ قبل ما تخلص حركة جمع الورق
    const active = state.phase === 'bidding' || state.phase === 'trump' || state.phase === 'playing';
    if (!active) return;
    if (state.turn === HUMAN_SEAT) return;
    // إذا اللاعب البشري هو صاحب قرار الحكم، منوقف
    if (state.phase === 'trump' && state.declarer === HUMAN_SEAT) return;
    timerRef.current = window.setTimeout(() => {
      const cur = stateRef.current;
      if (!cur) return;
      const action = botAction(cur, cur.turn);
      if (action) apply(action, false);
    }, botDelay);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state, botDelay, apply, collecting]);

  const humanBid = useCallback((value: number | 'pass') => apply({ type: 'bid', seat: HUMAN_SEAT, value }), [apply]);
  const humanTrump = useCallback((trump: Trump) => apply({ type: 'chooseTrump', seat: HUMAN_SEAT, trump }), [apply]);
  const humanPlay = useCallback((card: string) => apply({ type: 'play', seat: HUMAN_SEAT, card }), [apply]);
  const nextRound = useCallback(() => apply({ type: 'nextRound' }, false), [apply]);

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
    humanTrump,
    humanPlay,
    nextRound,
    collectFx,
    collecting,
  };
}

export type TarneebGame = ReturnType<typeof useTarneebGame>;
