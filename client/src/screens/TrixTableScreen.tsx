import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  cardId,
  CONTRACT_INFO,
  contractNameAr,
  doublableCards,
  isRedSuit,
  legalContracts,
  legalPlays,
  mustPass,
  rankLabel,
  sortHand,
  type Card,
  type PlayedCard,
  type Seat,
  type Suit,
  type TrixContract,
  type TrixDealSummary,
  type TrixState,
} from '@shared/index.ts';
import { useApp } from '../state/app.tsx';
import { useTrixGame } from '../game/useTrixGame.ts';
import { CardView } from '../components/CardView.tsx';
import { Avatar } from '../ui/Art.tsx';
import { Icon, Modal, Toggle, cx } from '../ui/kit.tsx';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, seatLabel } from '../lib/format.ts';
import { sfx } from '../lib/sfx.ts';
import { QUICK_CHAT } from '../data/demo.ts';

const SUIT_ORDER: Suit[] = ['s', 'h', 'd', 'c'];

function activePhase(state: TrixState): boolean {
  return state.phase === 'choosing' || state.phase === 'doubling' || state.phase === 'playing';
}

function cardText(suit: Suit, rank: number): string {
  const r = rank === 14 ? 'A' : rank === 13 ? 'K' : rank === 12 ? 'Q' : rank === 11 ? 'J' : String(rank);
  return `${r}${SUIT_GLYPH[suit]}`;
}

function deltaText(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function scoreTone(n: number): string {
  return n > 0 ? 'trix-pos' : n < 0 ? 'trix-neg' : '';
}

function placeLabel(place: number): string {
  return place === 1 ? 'الأول' : place === 2 ? 'التاني' : place === 3 ? 'التالت' : 'الأخير';
}

const COLLECT_TARGET: Record<Seat, { left: number; top: number }> = {
  0: { left: 50, top: 138 },
  1: { left: 100, top: 50 },
  2: { left: 50, top: -34 },
  3: { left: 0, top: 50 },
};

function TrickCard({
  pc,
  seat,
  order,
  collecting,
  winner,
}: {
  pc: PlayedCard;
  seat: Seat;
  order: number;
  collecting?: boolean;
  winner?: Seat;
}) {
  const style: CSSProperties = { animationDelay: `${order * 10}ms` };
  if (collecting && winner !== undefined) {
    const target = COLLECT_TARGET[winner];
    style.left = `${target.left}%`;
    style.top = `${target.top}%`;
    style.transition = 'left 0.62s cubic-bezier(0.35, 0, 0.2, 1), top 0.62s cubic-bezier(0.35, 0, 0.2, 1), opacity 0.18s ease 0.5s, scale 0.62s ease';
    style.opacity = 0;
    style.scale = '0.72';
  }
  return (
    <div className={cx('trick-card', `trick-pos-${seat}`, collecting && 'trick-collecting')} style={style}>
      <CardView card={pc.card} size="lg" isTrump={false} />
    </div>
  );
}

function TrixSeatPanel({
  state,
  seat,
  pos,
  names,
  collectWin,
}: {
  state: TrixState;
  seat: Seat;
  pos: 'top' | 'left' | 'right';
  names: Partial<Record<Seat, string>>;
  collectWin?: boolean;
}) {
  const nm = seat === 0 ? 'أنت' : names[seat] ?? DEFAULT_SEAT_NAMES[seat];
  const isTurn = activePhase(state) && state.turn === seat && !collectWin;
  const isKing = state.king === seat;
  const cardsLeft = state.hands[seat]?.length ?? 0;
  const outPlace = state.finished.indexOf(seat);
  const contract = state.contract;
  return (
    <div className={cx('seat', `seat-${pos}`, isTurn && 'seat-turn', isKing && 'seat-declarer', collectWin && 'seat-collect')}>
      <span className="seat-avatar-wrap">
        <Avatar name={nm} size={pos === 'top' ? 44 : 38} ring={isTurn} />
        {isKing && (
          <span className="seat-crown" title="صاحب المملكة">
            <Icon name="crown" size={12} />
          </span>
        )}
      </span>
      <span className="seat-meta">
        <b>{nm}</b>
        <i>{isKing ? 'الملك' : 'لاعب'}</i>
      </span>
      <span className="seat-chips">
        {collectWin && <span className="pill pill-win">فائز</span>}
        <span className={cx('pill', 'pill-score', scoreTone(state.scores[seat]))}>{deltaText(state.scores[seat])}</span>
        {contract === 'collections' && state.phase === 'playing' && <span className="pill pill-tricks">{state.tricksWon[seat]} أكَلات</span>}
        {contract === 'queens' && state.phase === 'playing' && <span className="pill pill-tricks">{state.queenTakers[seat]} بنات</span>}
        {contract === 'diamonds' && state.phase === 'playing' && <span className="pill pill-tricks">{state.diamondTakers[seat]} ديناري</span>}
        {contract === 'trix' && outPlace >= 0 && <span className="pill pill-bid">{placeLabel(outPlace + 1)}</span>}
        {contract === 'trix' && outPlace < 0 && state.phase === 'playing' && <span className="pill pill-tricks">{cardsLeft} ورقة</span>}
      </span>
      {cardsLeft > 0 && (
        <span className="seat-backs" aria-label={`${cardsLeft} ورقة`}>
          <i />
          <i />
          <i />
          <em>{cardsLeft}</em>
        </span>
      )}
    </div>
  );
}

function TrixBoard({ state }: { state: TrixState }) {
  return (
    <div className="trix-board" aria-label="مكشوف التركس">
      {SUIT_ORDER.map((suit) => {
        const cell = state.layout[suit];
        const opened = cell !== null;
        const played = cell ? cell.high - cell.low + 1 : 0;
        return (
          <div key={suit} className={cx('trix-suit', isRedSuit(suit) ? 'trix-suit-red' : 'trix-suit-black', opened && 'trix-suit-open')}>
            <span className="trix-suit-glyph">{SUIT_GLYPH[suit]}</span>
            {opened && cell ? (
              <>
                <span className="trix-edge trix-low">
                  <i>أوطى</i>
                  <b>{rankLabel(cell.low)}</b>
                </span>
                <span className="trix-mid">{played}/١٣</span>
                <span className="trix-edge trix-high">
                  <i>أعلى</i>
                  <b>{rankLabel(cell.high)}</b>
                </span>
              </>
            ) : (
              <span className="trix-closed">لسا مسكّر — نزّل الولد (J)</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DealSummaryBody({ state, summary, onNext }: { state: TrixState; summary: TrixDealSummary; onNext: () => void }) {
  const info = CONTRACT_INFO[summary.contract];
  const rows: { key: string; label: string; value: string }[] = [];
  if (summary.contract === 'kingOfHearts') {
    rows.push({
      key: 'king',
      label: 'شيخ الكبة (K♥)',
      value: summary.kingTaker !== null ? `${seatLabel(summary.kingTaker)} — ${deltaText(summary.delta[summary.kingTaker])}` : 'ما انأخذ',
    });
  }
  if (summary.contract === 'queens') {
    rows.push({ key: 'q', label: 'البنات (لكل لاعب)', value: [0, 1, 2, 3].map((s) => `${seatLabel(s as Seat)} ${summary.queensBy[s]}`).join(' · ') });
  }
  if (summary.contract === 'diamonds') {
    rows.push({ key: 'd', label: 'الديناري (لكل لاعب)', value: [0, 1, 2, 3].map((s) => `${seatLabel(s as Seat)} ${summary.diamondsBy[s]}`).join(' · ') });
  }
  if (summary.contract === 'collections') {
    rows.push({ key: 't', label: 'الأكَلات (لكل لاعب)', value: [0, 1, 2, 3].map((s) => `${seatLabel(s as Seat)} ${summary.tricksBy[s]}`).join(' · ') });
  }
  if (summary.contract === 'trix' && summary.trixOrder) {
    rows.push({
      key: 'o',
      label: 'ترتيب الخلاص',
      value: summary.trixOrder.map((s, i) => `${i + 1}. ${seatLabel(s)} (${deltaText(summary.delta[s])})`).join(' · '),
    });
  }
  return (
    <>
      <p className="modal-sub">{info.hintAr}</p>
      <div className="trix-summary">
        {[0, 1, 2, 3].map((s) => (
          <div key={s} className={cx('trix-sum-row', s === 0 && 'trix-sum-me', scoreTone(summary.delta[s]))}>
            <span>{seatLabel(s as Seat)}</span>
            <b>{deltaText(summary.delta[s])}</b>
            <i>{summary.scores[s]}</i>
          </div>
        ))}
      </div>
      {rows.length > 0 && (
        <div className="summary-grid">
          {rows.map((r) => (
            <div key={r.key} style={{ gridColumn: '1 / -1' }}>
              <span>{r.label}</span>
              <b>{r.value}</b>
            </div>
          ))}
        </div>
      )}
      {summary.doubled.kingOfHearts && <p className="modal-note">شيخ الكبة كان مدبّل — الحساب مضاعف.</p>}
      {summary.doubled.queens.length > 0 && <p className="modal-note">بنات مدبّلة: {summary.doubled.queens.map((id) => cardText(id[0] as Suit, Number(id.slice(1)))).join('، ')}</p>}
      <p className="modal-note">
        الممالك: {state.variant.kingdoms} · المجموع الكلي للطاولة: {state.scores.reduce((a, b) => a + b, 0)}
      </p>
      <button type="button" className="btn btn-gold btn-block" onClick={onNext}>
        {state.deal >= state.variant.kingdoms * 5 ? 'شوف النتيجة' : 'الطلب الجاي'}
      </button>
    </>
  );
}

export function TrixTableScreen({
  variantId = 'classic',
  seatNames,
  code,
  mode = 'solo',
}: {
  variantId?: string;
  seatNames?: Partial<Record<Seat, string>>;
  code?: string;
  mode?: 'solo' | 'party';
}) {
  const { data, back, update, updateProfile, updateSettings } = useApp();
  const animationsOn = data.settings.animations !== false && !data.settings.reduceMotion;
  const game = useTrixGame({ variantId, seatNames: seatNames ?? {}, botDelayMs: 760, animations: animationsOn });
  const startedRef = useRef(false);
  const scoredRef = useRef<string>('');
  const [picked, setPicked] = useState<string | null>(null);
  const [doublePick, setDoublePick] = useState<string[]>([]);
  const [panel, setPanel] = useState<'none' | 'log' | 'chat' | 'settings'>('none');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [chat, setChat] = useState<{ id: number; text: string; who: string }[]>([]);
  const [showFloater, setShowFloater] = useState(false);
  const chatId = useRef(0);

  const names: Partial<Record<Seat, string>> = seatNames ?? {};

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    game.start(variantId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { state } = game;

  useEffect(() => {
    setPicked(null);
    setDoublePick([]);
  }, [state?.seq]);

  // تسجيل نتيجة اللعبة مرة وحدة (تجريبي — محلي)
  useEffect(() => {
    if (!state || state.phase !== 'gameEnd' || state.winner === null) return;
    const key = `${state.deal}:${state.seq}`;
    if (scoredRef.current === key) return;
    scoredRef.current = key;
    const won = state.winner === 0 && !state.tie;
    update({
      matchesPlayed: data.matchesPlayed + 1,
      wins: data.wins + (won ? 1 : 0),
      recent: ['terks', ...data.recent].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6),
    });
    updateProfile({
      xp: data.profile.xp + (won ? 60 : 20),
      coins: data.profile.coins + (won ? 40 : 10),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.phase]);

  const sortedHand = useMemo(() => {
    if (!state) return [];
    return sortHand(state.hands[0] ?? [], null);
  }, [state]);

  const legalIds = useMemo(() => {
    if (!state || state.phase !== 'playing' || state.turn !== 0 || game.collecting) return null;
    return new Set(legalPlays(state, 0).map(cardId));
  }, [state, game.collecting]);

  if (!state) {
    return (
      <div className="table-screen">
        <div className="table-loading">جاري التوزيع…</div>
      </div>
    );
  }

  const totalDeals = state.variant.kingdoms * 5;
  const active = activePhase(state);
  const yourTurn = active && state.turn === 0 && !game.collecting;
  const waitingOnBot = active && !yourTurn;
  const nm = (s: Seat) => seatLabel(s, names);
  const contract = state.contract;
  const mustPassNow = state.phase === 'playing' && state.turn === 0 && contract === 'trix' && mustPass(state, 0) && !game.collecting;

  let status = '';
  if (game.collectFx) status = `${nm(game.collectFx.winner)} أخذ الأكلة…`;
  else if (state.phase === 'choosing') status = state.turn === 0 ? 'أنت الملك — اختر الطلب' : `${nm(state.king)} (الملك) يختار الطلب…`;
  else if (state.phase === 'doubling') status = state.turn === 0 ? 'دورك — قرر التدبيل' : `${nm(state.turn)} يقرر التدبيل…`;
  else if (state.phase === 'playing') {
    if (state.turn === 0) status = contract === 'trix' ? (mustPassNow ? 'ما عندك ورقة قانونية — اضغط «باص»' : 'دورك — نزّل ورقة على المكشوف') : 'دورك — العب ورقة';
    else status = `دور ${nm(state.turn)}…`;
  } else if (state.phase === 'dealEnd') status = 'انتهى الطلب';
  else status = 'انتهت اللعبة';

  const playCard = (id: string) => {
    if (game.collecting) return;
    if (picked === id) {
      game.humanPlay(id);
      setPicked(null);
    } else {
      setPicked(id);
      sfx.tap();
    }
  };

  const leave = () => {
    game.quit();
    back();
  };

  const sendQuick = (text: string) => {
    chatId.current += 1;
    setChat((prev) => [...prev.slice(-30), { id: chatId.current, text, who: data.profile.name }]);
    setShowFloater(true);
    window.setTimeout(() => setShowFloater(false), 2200);
  };

  const toggleDoublePick = (id: string) => {
    setDoublePick((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    sfx.tap();
  };

  const contractsLeft: TrixContract[] = state.phase === 'choosing' ? legalContracts(state) : [];
  const doubleChoices = state.phase === 'doubling' && state.turn === 0 ? doublableCards(state, 0) : [];

  return (
    <div className="table-screen trix-screen">
      <header className="table-top">
        <button type="button" className="icon-btn" aria-label="مغادرة" onClick={() => setConfirmLeave(true)}>
          <Icon name="back" />
        </button>
        <div className="table-title">
          <b>تركس</b>
          <span>
            {mode === 'party' && code ? `غرفة ${code} · ` : ''}
            جولة {state.deal} من {totalDeals} · مملكة {state.kingdom + 1}/{state.variant.kingdoms}
          </span>
        </div>
        <div className="trix-scores" aria-label="النقاط">
          {[0, 1, 2, 3].map((s) => (
            <div key={s} className={cx('trix-score-box', s === 0 && 'trix-score-me', state.king === s && 'trix-score-king')}>
              <span>{s === 0 ? 'أنت' : names[s as Seat] ?? DEFAULT_SEAT_NAMES[s as Seat]}</span>
              <b className={scoreTone(state.scores[s])}>{deltaText(state.scores[s])}</b>
            </div>
          ))}
        </div>
      </header>

      <div className={cx('table-status', yourTurn && 'table-status-your')}>
        <span>{status}</span>
        {waitingOnBot && <span className="turn-timer" key={state.seq} style={{ animationDuration: '0.76s' }} />}
      </div>

      <main className="felt">
        <div className="felt-vignette" aria-hidden="true" />
        <div className="felt-ring" aria-hidden="true" />

        <TrixSeatPanel state={state} seat={2} pos="top" names={names} collectWin={game.collectFx?.winner === 2} />
        <TrixSeatPanel state={state} seat={1} pos="right" names={names} collectWin={game.collectFx?.winner === 1} />
        <TrixSeatPanel state={state} seat={3} pos="left" names={names} collectWin={game.collectFx?.winner === 3} />

        <div className="table-center">
          {contract && (
            <div className={cx('trump-chip', 'trix-contract-chip', CONTRACT_INFO[contract].sign === 'plus' && 'trix-contract-plus')}>
              <span>الطلب</span>
              <b>{contractNameAr(contract)}</b>
              <i>{CONTRACT_INFO[contract].hintAr}</i>
            </div>
          )}

          {contract === 'trix' ? (
            <TrixBoard state={state} />
          ) : (
            <>
              <div className="trick-area">
                {game.collectFx
                  ? game.collectFx.cards.map((pc, i) => (
                      <TrickCard key={`collect-${game.collectFx!.id}-${pc.seat}`} pc={pc} seat={pc.seat} order={i} collecting winner={game.collectFx!.winner} />
                    ))
                  : state.trick.map((pc, i) => <TrickCard key={`${state.deal}-${state.seq}-${pc.seat}`} pc={pc} seat={pc.seat} order={i} />)}
                {game.collectFx && (
                  <div
                    className="collect-pouch"
                    key={`pouch-${game.collectFx.id}`}
                    style={{ left: `${COLLECT_TARGET[game.collectFx.winner].left}%`, top: `${COLLECT_TARGET[game.collectFx.winner].top}%` }}
                  >
                    <b>{nm(game.collectFx.winner)}</b>
                    <span>{game.collectFx.penalty > 0 ? `${game.collectFx.penalty}−` : 'أخذ الأكلة'}</span>
                  </div>
                )}
              </div>
              {state.trick.length === 0 && !game.collectFx && state.phase === 'playing' && state.lastTrick && (
                <div className="center-note" key={`lt-${state.seq}`}>
                  الأكلة الأخيرة لـ <b>{nm(state.lastTrick.winner)}</b>
                </div>
              )}
              {contract === 'kingOfHearts' && state.phase === 'playing' && state.kingTaker === null && state.trick.length === 0 && (
                <div className="center-note">شيخ الكبة (K♥) لسا ما انأخذ — انتبه!</div>
              )}
            </>
          )}
        </div>

        <div className="table-tools">
          <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'log' ? 'none' : 'log')} aria-label="سجل اللعب">
            <Icon name="log" size={18} />
          </button>
          <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'chat' ? 'none' : 'chat')} aria-label="الدردشة">
            <Icon name="chat" size={18} />
          </button>
          <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')} aria-label="الإعدادات">
            <Icon name="settings" size={18} />
          </button>
        </div>
      </main>

      <footer className="table-bottom">
        {state.phase === 'playing' && state.turn === 0 && contract !== 'trix' && !game.collecting && <div className="wait-bar">العب ورقة من إيدك</div>}
        {state.phase === 'playing' && state.turn !== 0 && !game.collecting && <div className="wait-bar">دور {nm(state.turn)}…</div>}
        {state.phase === 'choosing' && state.turn === 0 && <div className="wait-bar">اختر الطلب من النافذة</div>}
        {state.phase === 'choosing' && state.turn !== 0 && <div className="wait-bar">{nm(state.king)} يختار الطلب…</div>}
        {state.phase === 'doubling' && <div className="wait-bar">{state.turn === 0 ? 'قرر التدبيل من النافذة' : `${nm(state.turn)} يفكر بالتدبيل…`}</div>}

        {mustPassNow && (
          <div className="bidding-bar">
            <button type="button" className="bid-btn bid-pass" style={{ flex: 1 }} onClick={() => game.humanPass()}>
              باص — ما عندي ورقة قانونية
            </button>
          </div>
        )}

        <div className="hand-area">
          <div className="hand-head">
            <span>أوراقك ({state.hands[0].length})</span>
            {picked && !game.collecting && (
              <button type="button" className="play-confirm" onClick={() => { game.humanPlay(picked); setPicked(null); }}>
                العب الورقة
              </button>
            )}
          </div>
          <div className="hand" role="group" aria-label="أوراقك">
            {sortedHand.map((card: Card, i) => {
              const id = cardId(card);
              const canPlay = legalIds ? legalIds.has(id) : false;
              const dim = state.phase === 'playing' && state.turn === 0 && !!legalIds && !canPlay;
              return (
                <div key={`${state.deal}-${id}`} className="hand-slot" style={{ zIndex: picked === id ? 60 : i + 1 }}>
                  <CardView
                    card={card}
                    size="md"
                    playable={canPlay}
                    dim={dim}
                    selected={picked === id}
                    onClick={canPlay ? () => playCard(id) : undefined}
                    className="hand-card deal-in"
                    style={{ animationDelay: `${Math.min(i, 13) * 32}ms` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </footer>

      {state.phase === 'choosing' && state.turn === 0 && (
        <Modal
          open
          kicker={`مملكتك — ${state.kingdom + 1}/${state.variant.kingdoms}`}
          title="اختر الطلب"
          wide
        >
          <p className="modal-sub">كل طلب بينلعب مرة وحدة بهالمملكة. النقاط بتنحسب على الطاولة كلها فوراً.</p>
          <div className="contract-list">
            {contractsLeft.map((c) => {
              const info = CONTRACT_INFO[c];
              return (
                <button
                  key={c}
                  type="button"
                  className={cx('contract-btn', info.sign === 'plus' ? 'contract-plus' : 'contract-minus')}
                  onClick={() => { sfx.bid(); game.humanChooseContract(c); }}
                >
                  <span className="contract-glyph">{info.sign === 'plus' ? '♛' : '✕'}</span>
                  <span className="contract-text">
                    <b>{info.nameAr}</b>
                    <i>{info.hintAr}</i>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="modal-note">طلب «التركس» = سباق: أول واحد يخلّص أوراقه ياخد ٢٠٠+.</p>
        </Modal>
      )}

      {state.phase === 'doubling' && state.turn === 0 && (
        <Modal open kicker={contract ? contractNameAr(contract) : ''} title="بدك تدبّل؟">
          <p className="modal-sub">
            التدبيل بيضاعف العقوبة على اللي بياخد الورقة (لـ{contract === 'kingOfHearts' ? '١٥٠−' : '٥٠−'}) وبيرجّع لصاحب الورقة نصها.
          </p>
          <div className="double-grid">
            {doubleChoices.map((c) => {
              const id = cardId(c);
              const on = doublePick.includes(id);
              return (
                <button key={id} type="button" className={cx('double-card', on && 'double-card-on')} onClick={() => toggleDoublePick(id)}>
                  <CardView card={c} size="md" selected={on} />
                </button>
              );
            })}
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-danger" disabled={doublePick.length === 0} onClick={() => { game.humanDouble(doublePick); setDoublePick([]); }}>
              دبّل المختار
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => game.humanDouble([])}>
              بلا تدبيل
            </button>
          </div>
        </Modal>
      )}

      {state.phase === 'dealEnd' && state.dealSummary && !game.collecting && (
        <Modal
          open
          kicker={`الطلب ${state.dealSummary.deal} — ${contractNameAr(state.dealSummary.contract)}`}
          title={`نتيجة ${contractNameAr(state.dealSummary.contract)}`}
          tone={state.dealSummary.delta[0] > 0 ? 'good' : state.dealSummary.delta[0] < 0 ? 'bad' : undefined}
          wide
        >
          <DealSummaryBody state={state} summary={state.dealSummary} onNext={() => game.nextDeal()} />
        </Modal>
      )}

      {state.phase === 'gameEnd' && !game.collecting && state.winner !== null && (
        <Modal
          open
          kicker={`${state.history.length} طلب · ${state.variant.kingdoms} ممالك`}
          title={state.tie ? 'تعادل بالصدارة!' : state.winner === 0 ? 'فزت يا بطل!' : `${nm(state.winner)} فاز`}
          tone={state.tie ? undefined : state.winner === 0 ? 'good' : 'bad'}
        >
          <div className="trix-standings">
            {[0, 1, 2, 3]
              .slice()
              .sort((a, b) => state.scores[b] - state.scores[a])
              .map((s, i) => (
                <div key={s} className={cx('trix-stand-row', s === 0 && 'trix-sum-me', i === 0 && 'trix-stand-top')}>
                  <span className="trix-stand-place">{i + 1}</span>
                  <Avatar name={s === 0 ? 'أنت' : nm(s as Seat)} size={30} />
                  <b>{s === 0 ? 'أنت' : nm(s as Seat)}</b>
                  <em className={scoreTone(state.scores[s])}>{deltaText(state.scores[s])}</em>
                </div>
              ))}
          </div>
          <p className="modal-sub">جائزة تجريبية: {state.winner === 0 && !state.tie ? '+40 دينار و +60 XP' : '+10 دنانير و +20 XP'}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-gold" onClick={() => game.start(variantId)}>
              لعبة جديدة
            </button>
            <button type="button" className="btn btn-ghost" onClick={leave}>
              الرئيسية
            </button>
          </div>
        </Modal>
      )}

      <Modal open={confirmLeave} onClose={() => setConfirmLeave(false)} kicker="مغادرة الطاولة" title="بدك تطلع من اللعبة؟">
        <p className="modal-sub">اللعبة الحالية رح تنلغى.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-danger" onClick={leave}>
            اطلع
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmLeave(false)}>
            كمّل اللعب
          </button>
        </div>
      </Modal>

      <Modal open={panel !== 'none'} onClose={() => setPanel('none')} wide title={panel === 'log' ? 'سجل اللعب' : panel === 'chat' ? 'الدردشة' : 'إعدادات الطاولة'}>
        {panel === 'log' && (
          <ul className="log-list">
            {game.log
              .slice()
              .reverse()
              .map((l) => (
                <li key={l.id} className={`log-${l.kind}`}>
                  <span className="log-round">ط{l.deal}</span>
                  <span>{l.text}</span>
                </li>
              ))}
          </ul>
        )}
        {panel === 'chat' && (
          <>
            <ul className="chat-list">
              {chat.length === 0 && <li className="chat-empty">ابعت رسالة سريعة للطاولة (تجريبي — اللاعبين التانيين بوتات).</li>}
              {chat.map((m) => (
                <li key={m.id}>
                  <b>{m.who}</b>
                  <span>{m.text}</span>
                </li>
              ))}
            </ul>
            <div className="quick-chat">
              {QUICK_CHAT.map((q) => (
                <button key={q.id} type="button" className="quick-chat-btn" onClick={() => sendQuick(q.text)}>
                  <span>{q.glyph}</span>
                  {q.text}
                </button>
              ))}
            </div>
          </>
        )}
        {panel === 'settings' && (
          <div className="settings-list">
            <div className="setting-row">
              <span>الأصوات</span>
              <Toggle on={data.settings.sound} onChange={(v) => updateSettings({ sound: v })} label="الأصوات" />
            </div>
            <div className="setting-row">
              <span>تقليل الحركة</span>
              <Toggle on={data.settings.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} label="تقليل الحركة" />
            </div>
            <div className="setting-row">
              <span>أنيميشن جمع الورق</span>
              <Toggle on={data.settings.animations !== false} onChange={(v) => updateSettings({ animations: v })} label="أنيميشن جمع الورق" />
            </div>
            <div className="setting-row">
              <span>سرعة البوتات</span>
              <div className="seg">
                {[1400, 760, 350].map((ms) => (
                  <button key={ms} type="button" className={cx('seg-btn', game.botDelay === ms && 'seg-on')} onClick={() => game.setBotDelay(ms)}>
                    {ms === 1400 ? 'هدوء' : ms === 760 ? 'عادي' : 'سريع'}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="btn btn-danger btn-block" onClick={() => { setPanel('none'); setConfirmLeave(true); }}>
              مغادرة الطاولة
            </button>
          </div>
        )}
      </Modal>

      {showFloater && chat.length > 0 && (
        <div className="chat-floater" role="status">
          <b>{chat[chat.length - 1].who}:</b> {chat[chat.length - 1].text}
        </div>
      )}
    </div>
  );
}
