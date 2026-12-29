import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyTrixAction,
  cardId,
  cardPenalty,
  CONTRACT_INFO,
  contractNameAr,
  createTrixGame,
  legalContracts,
  mustPass,
  trixBotAction,
  type Seat,
  type TrixAction,
  type TrixContract,
  type TrixEvent,
  type TrixState,
} from '@shared/index.ts';
import { sfx } from '../lib/sfx.ts';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, seatLabel } from '../lib/format.ts';
import { useCollectFx } from './useCollectFx.ts';

export const TRIX_HUMAN_SEAT: Seat = 0;
const BOT_DELAY_MS = 760;
const MAX_LOG = 140;

export interface TrixLogEntry {
  id: number;
  deal: number;
  kind: 'sys' | 'contract' | 'play' | 'trick' | 'deal';
  seat?: Seat;
  text: string;
}

export interface TrixGameOptions {
  variantId?: string;
  seatNames?: Partial<Record<Seat, string>>;
  botDelayMs?: number;
  animations?: boolean;
}

export type TrixSeatNames = Partial<Record<Seat, string>>;

function cardLabel(suit: keyof typeof SUIT_GLYPH, rank: number): string {
  const r = rank === 14 ? 'A' : rank === 13 ? 'K' : rank === 12 ? 'Q' : rank === 11 ? 'J' : String(rank);
  return `${r}${SUIT_GLYPH[suit]}`;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

function describe(ev: TrixEvent, names: TrixSeatNames, deal: number): Omit<TrixLogEntry, 'id'> | null {
  const nm = (s: Seat) => seatLabel(s, names);
  switch (ev.type) {
    case 'dealStarted':
      return { deal: ev.deal, kind: 'sys', text: `بدت الجولة ${ev.deal} — مملكة ${nm(ev.king)}` };
    case 'contractChosen':
      return { deal, kind: 'contract', seat: ev.seat, text: `${nm(ev.seat)} اختار: ${CONTRACT_INFO[ev.contract].nameAr} (${CONTRACT_INFO[ev.contract].hintAr})` };
    case 'doubled':
      return { deal, kind: 'contract', seat: ev.seat, text: `${nm(ev.seat)} دبّل ${ev.cards.join('، ')}` };
    case 'cardPlayed':
      return { deal, kind: 'play', seat: ev.seat, text: `${nm(ev.seat)} لعب ${cardLabel(ev.card.suit, ev.card.rank)}` };
    case 'trixPlayed':
      return { deal, kind: 'play', seat: ev.seat, text: `${nm(ev.seat)} نزّل ${cardLabel(ev.card.suit, ev.card.rank)}` };
    case 'passed':
      return { deal, kind: 'play', seat: ev.seat, text: `${nm(ev.seat)}: باص` };
    case 'playerOut':
      return { deal, kind: 'deal', seat: ev.seat, text: `${nm(ev.seat)} خلّص أوراقه (${ev.place === 1 ? 'الأول' : ev.place === 2 ? 'التاني' : 'التالت'})` };
    case 'trickWon':
      return { deal, kind: 'trick', seat: ev.winner, text: `${nm(ev.winner)} أخذ الأكلة${ev.penalty > 0 ? ` (${ev.penalty}−)` : ''}` };
    case 'redealt':
      return { deal, kind: 'sys', text: 'التركس انطلب والأونات مع واحد — إعادة توزيع' };
    case 'dealScored':
      return {
        deal,
        kind: 'deal',
        text: `نتيجة ${CONTRACT_INFO[ev.summary.contract].nameAr}: ${[0, 1, 2, 3].map((s) => `${nm(s as Seat)} ${signed(ev.summary.delta[s])}`).join(' · ')}`,
      };
    case 'gameEnded':
      return { deal, kind: 'deal', text: `انتهت اللعبة — ${nm(ev.winner)} بالمركز الأول` };
    default:
      return null;
  }
}

export function useTrixGame(options: TrixGameOptions = {}) {
  const [state, setState] = useState<TrixState | null>(null);
  const [log, setLog] = useState<TrixLogEntry[]>([]);
  const [variantId, setVariantId] = useState(options.variantId ?? 'classic');
  const [botDelay, setBotDelay] = useState(options.botDelayMs ?? BOT_DELAY_MS);
  const animEnabled = options.animations !== false;
  const { collectFx, collecting, trigger: triggerCollect } = useCollectFx(animEnabled);
  const stateRef = useRef<TrixState | null>(null);
  const timerRef = useRef<number | null>(null);
  const logIdRef = useRef(0);
  const namesRef = useRef<TrixSeatNames>(options.seatNames ?? {});
  namesRef.current = options.seatNames ?? namesRef.current;

  const appendLog = useCallback((events: TrixEvent[], deal: number) => {
    const entries: TrixLogEntry[] = [];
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
      const next = createTrixGame({ seed, variant: chosen });
      stateRef.current = next;
      setState(next);
      logIdRef.current = 0;
      setLog([
        {
          id: 0,
          deal: 1,
          kind: 'sys',
          text: `${seatLabel(next.king, namesRef.current)} صاحب أول مملكة (معه ٧♥) — بيختار أول طلب`,
        },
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
    (action: TrixAction, sound = true) => {
      const prev = stateRef.current;
      if (!prev) return false;
      try {
        const res = applyTrixAction(prev, action);
        stateRef.current = res.state;
        setState(res.state);
        appendLog(res.events, prev.deal);
        if (action.type === 'nextDeal' && sound) sfx.deal();
        if (action.type === 'chooseContract') sfx.bid();
        if (action.type === 'play' || action.type === 'pass') sfx.card();
        if (action.type === 'decideDouble' && action.cards.length > 0) sfx.bid();
        // جمع الورق للأكلات (بس بطلبات الأكلات — التركس بلا أكَل)
        for (const ev of res.events) {
          if (ev.type === 'trickWon') {
            triggerCollect(`trix:${prev.deal}:${res.state.seq}`, ev.winner, ev.cards, ev.penalty);
            if (sound) sfx.collect();
          }
          if (ev.type === 'dealScored' && sound) {
            const mine = ev.summary.delta[TRIX_HUMAN_SEAT];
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
    if (collecting) return; // ما نبدأ الطلب/الأكلة الجاية قبل ما يخلص جمع الورق
    const active = state.phase === 'choosing' || state.phase === 'doubling' || state.phase === 'playing';
    if (!active) return;
    if (state.turn === TRIX_HUMAN_SEAT) return;
    timerRef.current = window.setTimeout(() => {
      const cur = stateRef.current;
      if (!cur) return;
      const action = trixBotAction(cur, cur.turn);
      if (action) apply(action, false);
    }, botDelay);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state, botDelay, apply, collecting]);

  const humanChooseContract = useCallback(
    (contract: TrixContract) => apply({ type: 'chooseContract', seat: TRIX_HUMAN_SEAT, contract }),
    [apply],
  );
  const humanDouble = useCallback(
    (cards: string[]) => apply({ type: 'decideDouble', seat: TRIX_HUMAN_SEAT, cards }),
    [apply],
  );
  const humanPlay = useCallback((card: string) => apply({ type: 'play', seat: TRIX_HUMAN_SEAT, card }), [apply]);
  const humanPass = useCallback(() => apply({ type: 'pass', seat: TRIX_HUMAN_SEAT }), [apply]);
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
    humanChooseContract,
    humanDouble,
    humanPlay,
    humanPass,
    nextDeal,
    collectFx,
    collecting,
  };
}

export type TrixGame = ReturnType<typeof useTrixGame>;

export { cardId, cardPenalty, contractNameAr, DEFAULT_SEAT_NAMES, legalContracts, mustPass };
