import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyLeekhaAction,
  createLeekhaGame,
  leekhaBotAction,
  type LeekhaAction,
  type LeekhaEvent,
  type LeekhaState,
  type Seat,
} from '@shared/index.ts';
import { sfx } from '../lib/sfx.ts';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, seatLabel } from '../lib/format.ts';
import { useCollectFx } from './useCollectFx.ts';

export const LEEKHA_HUMAN_SEAT: Seat = 0;
const BOT_DELAY_MS = 760;
const MAX_LOG = 180;

export interface LeekhaLogEntry {
  id: number;
  deal: number;
  kind: 'sys' | 'pass' | 'play' | 'trick' | 'deal';
  seat?: Seat;
  text: string;
}

export interface LeekhaGameOptions {
  variantId?: string;
  seatNames?: Partial<Record<Seat, string>>;
  botDelayMs?: number;
  animations?: boolean;
}

export type LeekhaSeatNames = Partial<Record<Seat, string>>;

function cardLabel(suit: keyof typeof SUIT_GLYPH, rank: number): string {
  const r = rank === 14 ? 'A' : rank === 13 ? 'K' : rank === 12 ? 'Q' : rank === 11 ? 'J' : String(rank);
  return `${r}${SUIT_GLYPH[suit]}`;
}

function describe(ev: LeekhaEvent, names: LeekhaSeatNames, deal: number): Omit<LeekhaLogEntry, 'id'> | null {
  const nm = (s: Seat) => seatLabel(s, names);
  switch (ev.type) {
    case 'dealStarted':
      return {
        deal: ev.deal,
        kind: 'sys',
        text: `بدت الجولة ${ev.deal} — التمرير عال${ev.passDirection === 'right' ? 'يمين' : 'يسار'}`,
      };
    case 'passed':
      return {
        deal,
        kind: 'pass',
        seat: ev.seat,
        text: `${nm(ev.seat)} مرّر ${ev.cards.length} أوراق`,
      };
    case 'passesSwapped':
      return {
        deal,
        kind: 'sys',
        text: `انبدّلت الأوراق — التمرير كان عال${ev.passDirection === 'right' ? 'يمين' : 'يسار'}`,
      };
    case 'cardPlayed':
      return { deal, kind: 'play', seat: ev.seat, text: `${nm(ev.seat)} نزّل ${cardLabel(ev.card.suit, ev.card.rank)}` };
    case 'trickWon':
      return {
        deal,
        kind: 'trick',
        seat: ev.winner,
        text: ev.points > 0
          ? `${nm(ev.winner)} أخذ الأكلة — فيها ${ev.points} ${ev.points === 1 ? 'نقطة' : 'نقاط'}`
          : `${nm(ev.winner)} أخذ الأكلة (بلا نقاط)`,
      };
    case 'dealScored':
      return {
        deal,
        kind: 'deal',
        text: `نهاية الجولة: ${[0, 1, 2, 3]
          .map((s) => `${nm(s as Seat)} +${ev.summary.trickPoints[s]} (المجموع ${ev.summary.seatScores[s]})`)
          .join(' · ')}`,
      };
    case 'gameEnded':
      return { deal, kind: 'deal', text: 'انتهت اللعبة' };
    default:
      return null;
  }
}

export function useLeekhaGame(options: LeekhaGameOptions = {}) {
  const [state, setState] = useState<LeekhaState | null>(null);
  const [log, setLog] = useState<LeekhaLogEntry[]>([]);
  const [variantId, setVariantId] = useState(options.variantId ?? 'target101');
  const [botDelay, setBotDelay] = useState(options.botDelayMs ?? BOT_DELAY_MS);
  const animEnabled = options.animations !== false;
  const { collectFx, collecting, trigger: triggerCollect } = useCollectFx(animEnabled);
  const stateRef = useRef<LeekhaState | null>(null);
  const timerRef = useRef<number | null>(null);
  const logIdRef = useRef(0);
  const namesRef = useRef<LeekhaSeatNames>(options.seatNames ?? {});
  namesRef.current = options.seatNames ?? namesRef.current;

  const appendLog = useCallback((events: LeekhaEvent[], deal: number) => {
    const entries: LeekhaLogEntry[] = [];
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
      const next = createLeekhaGame({ seed, variant: chosen });
      stateRef.current = next;
      setState(next);
      logIdRef.current = 0;
      setLog([
        { id: 0, deal: 1, kind: 'sys', text: 'التوزيع — كل لاعب يمرّر ٣ أوراق قبل ما يبدأ اللعب' },
      ]);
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
    (action: LeekhaAction, sound = true) => {
      const prev = stateRef.current;
      if (!prev) return false;
      try {
        const res = applyLeekhaAction(prev, action);
        stateRef.current = res.state;
        setState(res.state);
        appendLog(res.events, prev.deal);
        for (const ev of res.events) {
          if (ev.type === 'dealStarted') sfx.deal();
          else if (ev.type === 'passesSwapped') sfx.bid();
          else if (ev.type === 'cardPlayed') sfx.card();
          else if (ev.type === 'trickWon') {
            triggerCollect(`leekha:${prev.deal}:${res.state.seq}`, ev.winner, ev.cards, ev.points);
            sfx.collect();
          } else if (ev.type === 'dealScored' && sound) {
            const mineTeam = res.state.variant ? (ev.summary.teamDealPoints[0] < ev.summary.teamDealPoints[1] ? 0 : 1) : 0;
            if (mineTeam === 0) sfx.win();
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

  // دور البوتات — بس بالتمرير واللعب. نهاية الجولة بتستنى ضغطة اللاعب عشان يشوف الملخص.
  useEffect(() => {
    if (!state) return;
    if (collecting) return; // اللعب ما يكمل قبل ما تخلص حركة جمع الورق
    const active = state.phase === 'passing' || state.phase === 'playing';
    if (!active) return;
    if (state.turn === LEEKHA_HUMAN_SEAT) return;
    timerRef.current = window.setTimeout(() => {
      const cur = stateRef.current;
      if (!cur) return;
      const action = leekhaBotAction(cur, cur.turn);
      if (action) apply(action, false);
    }, botDelay);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state, botDelay, apply, collecting]);

  const humanPass = useCallback(
    (cards: string[]) => apply({ type: 'pass', seat: LEEKHA_HUMAN_SEAT, cards }),
    [apply],
  );
  const humanPlay = useCallback(
    (card: string) => apply({ type: 'play', seat: LEEKHA_HUMAN_SEAT, card }),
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
    humanPass,
    humanPlay,
    nextDeal,
    collectFx,
    collecting,
  };
}

export type LeekhaGame = ReturnType<typeof useLeekhaGame>;

export { DEFAULT_SEAT_NAMES };
