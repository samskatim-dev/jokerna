import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyFourHundredAction,
  createFourHundredGame,
  fourHundredBotAction,
  fourHundredMinTotal,
  type FourHundredAction,
  type FourHundredEvent,
  type FourHundredState,
  type Seat,
} from '@shared/index.ts';
import { sfx } from '../lib/sfx.ts';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, seatLabel } from '../lib/format.ts';
import { useCollectFx } from './useCollectFx.ts';

export const FOUR_HUNDRED_HUMAN_SEAT: Seat = 0;
const BOT_DELAY_MS = 760;
const MAX_LOG = 180;

export interface FourHundredLogEntry {
  id: number;
  deal: number;
  kind: 'sys' | 'bid' | 'play' | 'trick' | 'deal';
  seat?: Seat;
  text: string;
}

export interface FourHundredGameOptions {
  variantId?: string;
  seatNames?: Partial<Record<Seat, string>>;
  botDelayMs?: number;
  animations?: boolean;
}

export type FourHundredSeatNames = Partial<Record<Seat, string>>;

function cardLabel(suit: keyof typeof SUIT_GLYPH, rank: number): string {
  const r = rank === 14 ? 'A' : rank === 13 ? 'K' : rank === 12 ? 'Q' : rank === 11 ? 'J' : String(rank);
  return `${r}${SUIT_GLYPH[suit]}`;
}

function describe(ev: FourHundredEvent, names: FourHundredSeatNames, deal: number): Omit<FourHundredLogEntry, 'id'> | null {
  const nm = (s: Seat) => (s === 0 ? 'أنت' : seatLabel(s, names));
  switch (ev.type) {
    case 'dealStarted':
      return { deal: ev.deal, kind: 'sys', text: `بدت الجولة ${ev.deal} — التوزيع لـ${nm(ev.firstBidder)}` };
    case 'bid':
      return { deal, kind: 'bid', seat: ev.seat, text: `${nm(ev.seat)} طلب ${ev.bid} ${ev.bid === 1 ? 'أكلة' : 'أكلات'} (المجموع ${ev.total})` };
    case 'biddingComplete':
      return { deal, kind: 'sys', text: `خلص الطلب — المجموع ${ev.total} (الحد الأدنى ${ev.required})` };
    case 'redeal':
      return { deal, kind: 'sys', text: `المجموع ${ev.total} أقل من ${ev.required} — الجولة انلغت وإعادة توزيع` };
    case 'cardPlayed':
      return { deal, kind: 'play', seat: ev.seat, text: `${nm(ev.seat)} نزّل ${cardLabel(ev.card.suit, ev.card.rank)}` };
    case 'trickWon':
      return { deal, kind: 'trick', seat: ev.winner, text: `${nm(ev.winner)} أخذ الأكلة` };
    case 'dealScored':
      return {
        deal,
        kind: 'deal',
        text: `نتيجة الجولة: ${[0, 1, 2, 3]
          .map((s) => `${nm(s as Seat)} ${ev.summary.deltas[s] >= 0 ? '+' : ''}${ev.summary.deltas[s]} (المجموع ${ev.summary.seatScores[s]})`)
          .join(' · ')}`,
      };
    case 'gameEnded':
      return { deal, kind: 'deal', text: ev.tie ? 'انتهت اللعبة — تعادل' : `انتهت اللعبة — ${ev.winnerTeam === 0 ? 'فريقنا فاز' : 'الخصم فاز'}` };
    default:
      return null;
  }
}

export function useFourHundredGame(options: FourHundredGameOptions = {}) {
  const [state, setState] = useState<FourHundredState | null>(null);
  const [log, setLog] = useState<FourHundredLogEntry[]>([]);
  const [variantId, setVariantId] = useState(options.variantId ?? 'classic');
  const [botDelay, setBotDelay] = useState(options.botDelayMs ?? BOT_DELAY_MS);
  const animEnabled = options.animations !== false;
  const { collectFx, collecting, trigger: triggerCollect } = useCollectFx(animEnabled);
  const stateRef = useRef<FourHundredState | null>(null);
  const timerRef = useRef<number | null>(null);
  const logIdRef = useRef(0);
  const namesRef = useRef<FourHundredSeatNames>(options.seatNames ?? {});
  namesRef.current = options.seatNames ?? namesRef.current;

  const appendLog = useCallback((events: FourHundredEvent[], deal: number) => {
    const entries: FourHundredLogEntry[] = [];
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
      const next = createFourHundredGame({ seed, variant: chosen });
      stateRef.current = next;
      setState(next);
      logIdRef.current = 0;
      setLog([{ id: 0, deal: 1, kind: 'sys', text: 'التوزيع — كل لاعب بيطلب عدد أكلاته مرة وحدة' }]);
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
    (action: FourHundredAction, sound = true) => {
      const prev = stateRef.current;
      if (!prev) return false;
      try {
        const res = applyFourHundredAction(prev, action);
        stateRef.current = res.state;
        setState(res.state);
        appendLog(res.events, prev.deal);
        for (const ev of res.events) {
          if (ev.type === 'dealStarted' || ev.type === 'redeal') sfx.deal();
          else if (ev.type === 'bid') sfx.bid();
          else if (ev.type === 'cardPlayed') sfx.card();
          else if (ev.type === 'trickWon') {
            triggerCollect(`400:${prev.deal}:${prev.redeals}:${res.state.seq}`, ev.winner, ev.cards, 0);
            sfx.collect();
          } else if (ev.type === 'dealScored' && sound) {
            const mine = ev.summary.teamScores[0];
            const theirs = ev.summary.teamScores[1];
            if (ev.summary.instant === 'win' && ev.summary.instantSeat !== null && ev.summary.instantSeat % 2 === 0) sfx.win();
            else if (ev.summary.instant === 'lose' && ev.summary.instantSeat !== null && ev.summary.instantSeat % 2 === 0) sfx.lose();
            else if (mine > theirs) sfx.win();
            else sfx.lose();
          }
        }
        return true;
      } catch {
        return false;
      }
    },
    [appendLog, triggerCollect],
  );

  // دور البوتات — بالطلب واللعب. نهاية الجولة بتستنى ضغطة اللاعب عشان يشوف الملخص.
  useEffect(() => {
    if (!state) return;
    if (collecting) return;
    const active = state.phase === 'bidding' || state.phase === 'playing';
    if (!active) return;
    if (state.turn === FOUR_HUNDRED_HUMAN_SEAT) return;
    timerRef.current = window.setTimeout(() => {
      const cur = stateRef.current;
      if (!cur) return;
      const action = fourHundredBotAction(cur, cur.turn);
      if (action) apply(action, false);
    }, botDelay);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state, botDelay, apply, collecting]);

  const humanBid = useCallback(
    (bid: number) => apply({ type: 'bid', seat: FOUR_HUNDRED_HUMAN_SEAT, bid }),
    [apply],
  );
  const humanPlay = useCallback(
    (card: string) => apply({ type: 'play', seat: FOUR_HUNDRED_HUMAN_SEAT, card }),
    [apply],
  );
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
    humanPlay,
    nextDeal,
    collectFx,
    collecting,
    minTotal: state ? fourHundredMinTotal(state) : 11,
  };
}

export type FourHundredGame = ReturnType<typeof useFourHundredGame>;

export { DEFAULT_SEAT_NAMES };
