import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  cardId,
  legalEstimationBids,
  legalEstimates,
  legalEstimationPlays,
  isRedSuit,
  rankLabel,
  sortHand,
  TRUMP_INFO,
  TRUMP_STRENGTH,
  teamTotals,
  estTeamOf,
  type Card,
  type EstimationDealSummary,
  type EstimationState,
  type EstimationTrump,
  type PlayedCard,
  type Seat,
  type Suit,
} from '@shared/index.ts';
import { useApp } from '../state/app.tsx';
import { useEstimationGame } from '../game/useEstimationGame.ts';
import { CardView } from '../components/CardView.tsx';
import { Avatar } from '../ui/Art.tsx';
import { Icon, Modal, Toggle, cx } from '../ui/kit.tsx';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, seatLabel } from '../lib/format.ts';
import { sfx } from '../lib/sfx.ts';
import { APP_VERSION, BUILD_STAMP } from '../lib/version.ts';
import { CollectBanner, SeatWinFlag, collectCardStyle } from '../components/CollectFx.tsx';
import { StickerBurst, TableChatPanel, useTableChat } from '../components/TableChat.tsx';

const TRUMP_ORDER: EstimationTrump[] = ['s', 'h', 'd', 'c', 'NT'];

function activePhase(state: EstimationState): boolean {
  return state.phase === 'bidding' || state.phase === 'estimating' || state.phase === 'playing';
}

function cardText(suit: Suit, rank: number): string {
  const r = rank === 14 ? 'A' : rank === 13 ? 'K' : rank === 12 ? 'Q' : rank === 11 ? 'J' : String(rank);
  return `${r}${SUIT_GLYPH[suit]}`;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function scoreTone(n: number): string {
  return n > 0 ? 'trix-pos' : n < 0 ? 'trix-neg' : '';
}

function trumpLabel(t: EstimationTrump): string {
  return `${TRUMP_INFO[t].nameAr} ${TRUMP_INFO[t].glyph}`;
}

function TrickCard({
  pc,
  seat,
  order,
  collecting,
  winner,
  trump,
}: {
  pc: PlayedCard;
  seat: Seat;
  order: number;
  collecting?: boolean;
  winner?: Seat;
  trump: EstimationTrump | null;
}) {
  const style: CSSProperties = collecting && winner !== undefined ? collectCardStyle(winner, order) : { animationDelay: `${order * 10}ms` };
  return (
    <div className={cx('trick-card', `trick-pos-${seat}`, collecting && 'trick-collecting')} style={style}>
      <CardView card={pc.card} size="lg" isTrump={!!trump && trump !== 'NT' && pc.card.suit === trump} />
    </div>
  );
}

function EstimationSeatPanel({
  state,
  seat,
  pos,
  names,
  collectWin,
  collecting,
  partnerSeat,
}: {
  state: EstimationState;
  seat: Seat;
  pos: 'top' | 'left' | 'right';
  names: Partial<Record<Seat, string>>;
  collectWin?: boolean;
  collecting?: boolean;
  partnerSeat?: boolean;
}) {
  const nm = seat === 0 ? 'أنت' : names[seat] ?? DEFAULT_SEAT_NAMES[seat];
  const isTurn = activePhase(state) && state.turn === seat && !collectWin;
  const isCaller = state.caller === seat;
  const cardsLeft = state.hands[seat]?.length ?? 0;
  const est = state.estimates[seat];
  const dash = state.dashSeats.includes(seat);
  const shownTricks = Math.max(0, state.tricksWon[seat] - (collecting && collectWin ? 1 : 0));
  const teamClass = state.variant.teams ? (estTeamOf(seat) === estTeamOf(0) ? 'seat-team-us' : 'seat-team-them') : '';
  return (
    <div className={cx('seat', `seat-${pos}`, isTurn && 'seat-turn', isCaller && 'seat-declarer', collectWin && 'seat-collect', teamClass)}>
      {collectWin && <SeatWinFlag />}
      <span className="seat-avatar-wrap">
        <Avatar name={nm} size={pos === 'top' ? 44 : 38} ring={isTurn} />
        {isCaller && (
          <span className="seat-crown" title="الكول">
            <Icon name="crown" size={12} />
          </span>
        )}
      </span>
      <span className="seat-meta">
        <b>{nm}</b>
        <i>{partnerSeat ? 'شريكك' : isCaller ? 'الكول' : seat === 0 ? 'أنت' : 'خصم'}</i>
      </span>
      <span className="seat-chips">
        {collectWin && <span className="pill pill-win">أخذ الفتة</span>}
        <span className={cx('pill', 'pill-score', scoreTone(state.scores[seat]))}>{signed(state.scores[seat])}</span>
        {state.phase === 'playing' && (
          <span className={cx('pill', 'pill-tricks', est !== null && shownTricks > (est ?? 0) && 'pill-over', !collecting && 'pill-pop')} key={`tw-${shownTricks}`}>
            {shownTricks}{est !== null ? ` / ${est}` : ''}
          </span>
        )}
        {dash && state.phase !== 'playing' && <span className="pill pill-pass">داش</span>}
        {state.phase === 'estimating' && est !== null && !dash && <span className="pill pill-bid">قدّر {est}</span>}
      </span>
      {cardsLeft > 0 && state.phase === 'playing' && (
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

function DealSummaryBody({ state, summary, onNext }: { state: EstimationState; summary: EstimationDealSummary; onNext: () => void }) {
  const teams = state.variant.teams;
  const last = state.phase === 'gameEnd';
  return (
    <>
      <p className="modal-sub">
        الكول: <b>{seatLabel(summary.caller)}</b> — طلب {summary.bid} {trumpLabel(summary.trump)}
        {summary.dashSeats.length > 0 ? ` · داش: ${summary.dashSeats.map((s) => seatLabel(s)).join('، ')}` : ''}
      </p>
      <div className="est-summary-head">
        <span>اللاعب</span>
        <span>قدّر</span>
        <span>أخذ</span>
        <span>النقاط</span>
      </div>
      <div className="est-summary">
        {[0, 1, 2, 3].map((s) => {
          const exact = summary.estimates[s] === summary.tricks[s];
          return (
            <div key={s} className={cx('est-sum-row', s === 0 && 'trix-sum-me', exact ? 'est-exact' : 'est-miss')}>
              <span>{seatLabel(s as Seat)}</span>
              <b>{summary.estimates[s]}</b>
              <b>{summary.tricks[s]}</b>
              <em className={scoreTone(summary.delta[s])}>{signed(summary.delta[s])}</em>
            </div>
          );
        })}
      </div>
      <p className="modal-note">
        مجموع التقديرات {summary.estimateSum} ({summary.over ? 'أوفر' : 'أندر'})
        {summary.riskSeat !== null ? ` · ${seatLabel(summary.riskSeat)} ريسك ×${summary.riskLevel + 1}` : ''}
        {summary.withSeat !== null ? ` · ${seatLabel(summary.withSeat)} كول وز` : ''}
        {state.multiplier > 1 ? ` · الجولة ×${state.multiplier}` : ''}
      </p>
      {summary.noExact && summary.nextMultiplier > 1 && (
        <p className="modal-note est-carry">ما حدا أصاب تقديره بالضبط — الجولة الجاية مضاعفة ×{summary.nextMultiplier}</p>
      )}
      {teams ? (
        <div className="summary-grid">
          <div>
            <span>فريقنا</span>
            <b>{summary.teamTotals[0]}</b>
          </div>
          <div>
            <span>الخصم</span>
            <b>{summary.teamTotals[1]}</b>
          </div>
        </div>
      ) : null}
      <button type="button" className="btn btn-gold btn-block" onClick={onNext}>
        {last ? 'شوف النتيجة' : 'الجولة الجاية'}
      </button>
    </>
  );
}

export function EstimationTableScreen({
  variantId = 'teams30',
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
  const game = useEstimationGame({ variantId, seatNames: seatNames ?? {}, botDelayMs: 760, animations: animationsOn });
  const startedRef = useRef(false);
  const scoredRef = useRef<string>('');
  const [picked, setPicked] = useState<string | null>(null);
  const [panel, setPanel] = useState<'none' | 'log' | 'chat' | 'settings'>('none');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [bidTricks, setBidTricks] = useState(4);
  const [bidTrump, setBidTrump] = useState<EstimationTrump>('s');
  const chat = useTableChat(data.profile.name);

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
  }, [state?.seq]);

  // اقتراح طلب مناسب أول ما يبدأ الدور
  useEffect(() => {
    if (!state || state.phase !== 'bidding' || state.turn !== 0) return;
    const legal = legalEstimationBids(state);
    if (legal.length === 0) return;
    setBidTricks(legal[0].tricks);
    setBidTrump(legal[0].trump);
  }, [state?.phase, state?.turn, state?.deal]);

  // تسجيل نتيجة اللعبة مرة وحدة
  useEffect(() => {
    if (!state || state.phase !== 'gameEnd' || state.winner === null) return;
    const key = `${state.deal}:${state.seq}`;
    if (scoredRef.current === key) return;
    scoredRef.current = key;
    const won = state.variant.teams ? state.winnerTeam === 0 : state.winner === 0;
    update({
      matchesPlayed: data.matchesPlayed + 1,
      wins: data.wins + (won ? 1 : 0),
      recent: ['estimation', ...data.recent].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6),
    });
    updateProfile({
      xp: data.profile.xp + (won ? 60 : 20),
      coins: data.profile.coins + (won ? 40 : 10),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.phase]);

  const sortedHand = useMemo(() => {
    if (!state) return [];
    return sortHand(state.hands[0] ?? [], state.trump && state.trump !== 'NT' ? state.trump : null);
  }, [state]);

  const legalIds = useMemo(() => {
    if (!state || state.phase !== 'playing' || state.turn !== 0 || game.collecting) return null;
    return new Set(legalEstimationPlays(state, 0).map(cardId));
  }, [state, game.collecting]);

  if (!state) {
    return (
      <div className="table-screen">
        <div className="table-loading">جاري التوزيع…</div>
      </div>
    );
  }

  const nm = (s: Seat) => seatLabel(s, names);
  const active = activePhase(state);
  const yourTurn = active && state.turn === 0 && !game.collecting;
  const waitingOnBot = active && !yourTurn;
  const legalBids = state.phase === 'bidding' && state.turn === 0 ? legalEstimationBids(state) : [];
  const canBidNow = (tricks: number, trump: EstimationTrump) =>
    legalBids.some((b) => b.tricks === tricks && b.trump === trump);
  const bidRange = useMemo(() => {
    const out: number[] = [];
    if (!state) return out;
    const low = Math.max(state.variant.minBid, state.highest ? state.highest.tricks : state.variant.minBid);
    for (let t = low; t <= 13; t++) out.push(t);
    return out;
  }, [state?.phase, state?.highest?.tricks, state?.variant.minBid]);
  const canDash =
    state.phase === 'bidding' &&
    state.turn === 0 &&
    state.variant.allowDashCoul &&
    state.highest === null &&
    state.passesSinceBid === 0 &&
    state.dashSeats.length < 2;

  let status = '';
  if (game.collectFx) status = `${nm(game.collectFx.winner)} أخذ الفتة…`;
  else if (state.phase === 'bidding') status = state.turn === 0 ? 'دورك — اطلب أو باص' : `دور ${nm(state.turn)} بالمزايدة…`;
  else if (state.phase === 'estimating') status = state.turn === 0 ? 'قدّر كم أكلة رح تاخد بالضبط' : `${nm(state.turn)} يقدّر أكلاته…`;
  else if (state.phase === 'playing') status = state.turn === 0 ? 'دورك — العب ورقة' : `دور ${nm(state.turn)}…`;
  else if (state.phase === 'roundEnd') status = 'انتهت الجولة';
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

  const totals = teamTotals(state);
  const roundsTotal = state.variant.rounds;
  const target = state.variant.targetScore;
  const titleSub = roundsTotal !== null
    ? `جولة ${Math.min(state.deal, roundsTotal)} من ${roundsTotal}`
    : target !== null
      ? `جولة ${state.deal} · هدف ${target} نقطة`
      : `جولة ${state.deal}`;

  const estOptions = state.phase === 'estimating' && state.turn === 0 ? legalEstimates(state, 0) : [];
  const bidMax = state.bid ?? 13;

  return (
    <div className="table-screen trix-screen est-screen">
      <header className="table-top">
        <button type="button" className="icon-btn" aria-label="مغادرة" onClick={() => setConfirmLeave(true)}>
          <Icon name="back" />
        </button>
        <div className="table-title">
          <b>استيميشن</b>
          <span>
            {mode === 'party' && code ? `غرفة ${code} · ` : ''}
            {titleSub}
          </span>
        </div>
        {state.variant.teams ? (
          <div className="trix-scores" aria-label="النقاط">
            <div className="trix-score-box trix-score-me">
              <span>فريقنا</span>
              <b className={scoreTone(totals[0])}>{totals[0]}</b>
            </div>
            <div className="trix-score-box">
              <span>الخصم</span>
              <b className={scoreTone(totals[1])}>{totals[1]}</b>
            </div>
          </div>
        ) : (
          <div className="trix-scores" aria-label="النقاط">
            {[0, 1, 2, 3].map((s) => (
              <div key={s} className={cx('trix-score-box', s === 0 && 'trix-score-me')}>
                <span>{s === 0 ? 'أنت' : nm(s as Seat)}</span>
                <b className={scoreTone(state.scores[s])}>{state.scores[s]}</b>
              </div>
            ))}
          </div>
        )}
      </header>

      <div className={cx('table-status', yourTurn && 'table-status-your')}>
        <span>{status}</span>
        {waitingOnBot && <span className="turn-timer" key={state.seq} style={{ animationDuration: '0.76s' }} />}
      </div>

      <main className="felt">
        <div className="felt-vignette" aria-hidden="true" />
        <div className="felt-ring" aria-hidden="true" />

        <EstimationSeatPanel state={state} seat={2} pos="top" names={names} collectWin={game.collectFx?.winner === 2} collecting={game.collecting} partnerSeat={state.variant.teams} />
        <EstimationSeatPanel state={state} seat={1} pos="right" names={names} collectWin={game.collectFx?.winner === 1} collecting={game.collecting} />
        <EstimationSeatPanel state={state} seat={3} pos="left" names={names} collectWin={game.collectFx?.winner === 3} collecting={game.collecting} />

        {game.collectFx && (
          <CollectBanner
            name={nm(game.collectFx.winner)}
            note={`أكلته رقم ${state.tricksWon[game.collectFx.winner]}${state.estimates[game.collectFx.winner] !== null ? ` من ${state.estimates[game.collectFx.winner]}` : ''}`}
            tone="good"
          />
        )}

        <div className="table-center">
          {state.bid !== null && state.trump && (
            <div className="trump-chip trix-contract-chip trix-contract-plus">
              <span>الكول {state.caller !== null ? nm(state.caller) : ''}</span>
              <b>{state.bid} · {trumpLabel(state.trump)}</b>
            </div>
          )}

          <div className="trick-area">
            {game.collectFx
              ? game.collectFx.cards.map((pc, i) => (
                  <TrickCard
                    key={`collect-${game.collectFx!.id}-${pc.seat}`}
                    pc={pc}
                    seat={pc.seat}
                    order={i}
                    collecting
                    winner={game.collectFx!.winner}
                    trump={state.trump}
                  />
                ))
              : state.trick.map((pc, i) => (
                  <TrickCard key={`${state.deal}-${state.seq}-${pc.seat}`} pc={pc} seat={pc.seat} order={i} trump={state.trump} />
                ))}
          </div>

          {state.phase === 'bidding' && state.highest && (
            <div className="center-note">
              أعلى طلب <b>{state.highest.tricks}</b> {trumpLabel(state.highest.trump)} لـ <b>{nm(state.highest.seat)}</b>
            </div>
          )}
          {state.phase === 'bidding' && !state.highest && (
            <div className="center-note">المزايدة مفتوحة — أقل طلب {state.variant.minBid} أكلات</div>
          )}
          {state.phase === 'estimating' && (
            <div className="center-note">التقدير: كل واحد بيقول كم أكلة رح ياخد بالظبط — المجموع ما يكون ١٣</div>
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
        {state.phase === 'bidding' && !yourTurn && <div className="wait-bar">دور {nm(state.turn)} بالمزايدة…</div>}
        {state.phase === 'bidding' && state.turn === 0 && <div className="wait-bar">اطلب من النافذة أو اضغط باص</div>}
        {state.phase === 'estimating' && !yourTurn && <div className="wait-bar">{nm(state.turn)} يقدّر أكلاته…</div>}
        {state.phase === 'playing' && state.turn !== 0 && !game.collecting && <div className="wait-bar">دور {nm(state.turn)}…</div>}
        {state.phase === 'playing' && state.turn === 0 && !game.collecting && <div className="wait-bar">العب ورقة من إيدك</div>}

        {state.phase === 'bidding' && state.turn === 0 && (
          <div className="bidding-bar">
            <button type="button" className="bid-btn bid-pass" style={{ flex: 1 }} onClick={() => game.humanPass()}>
              باص
            </button>
            {canDash && (
              <button type="button" className="bid-btn bid-pass" style={{ flex: 1 }} onClick={() => game.humanDash()}>
                داش كول (٠)
              </button>
            )}
          </div>
        )}

        <div className="hand-area">
          <div className="hand-head">
            <span>أوراقك ({state.hands[0].length})</span>
            {picked && !game.collecting && state.phase === 'playing' && state.turn === 0 && (
              <button type="button" className="play-confirm" onClick={() => { game.humanPlay(picked); setPicked(null); }}>
                العب الورقة
              </button>
            )}
          </div>
          <div className="hand" role="group" aria-label="أوراقك">
            {sortedHand.map((card: Card, i) => {
              const id = cardId(card);
              const canPlay = !!legalIds && legalIds.has(id) && !game.collecting;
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

      {state.phase === 'bidding' && state.turn === 0 && (
        <Modal open kicker="المزايدة" title="شو طلبك؟" wide>
          <p className="modal-sub">أقل طلب {state.variant.minBid} أكلات. الطلب لازم يكون أعلى من الطلب الحالي؛ نفس العدد بيغلب إذا الحكم أقوى (✦ ثم ♠ ♥ ♦ ♣).</p>
          <div className="est-bid-tricks">
            {bidRange.map((t) => (
              <button
                key={t}
                type="button"
                className={cx('est-bid-num', bidTricks === t && 'est-bid-num-on')}
                onClick={() => { setBidTricks(t); sfx.tap(); }}
                disabled={!TRUMP_ORDER.some((tr) => canBidNow(t, tr))}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="est-bid-trumps">
            {TRUMP_ORDER.map((tr) => {
              const ok = canBidNow(bidTricks, tr);
              return (
                <button
                  key={tr}
                  type="button"
                  className={cx('est-bid-trump', bidTrump === tr && 'est-bid-trump-on', isRedSuit(tr as Suit) && 'est-trump-red')}
                  disabled={!ok}
                  onClick={() => { setBidTrump(tr); sfx.tap(); }}
                >
                  <b>{TRUMP_INFO[tr].glyph}</b>
                  <i>{TRUMP_INFO[tr].nameAr}</i>
                </button>
              );
            })}
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-gold"
              disabled={!canBidNow(bidTricks, bidTrump)}
              onClick={() => { sfx.bid(); game.humanBid(bidTricks, bidTrump); }}
            >
              اطلب {bidTricks} {trumpLabel(bidTrump)}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => game.humanPass()}>
              باص
            </button>
          </div>
          {canDash && (
            <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => game.humanDash()}>
              داش كول — وعد إنك ما تاخد ولا أكلة
            </button>
          )}
        </Modal>
      )}

      {state.phase === 'estimating' && state.turn === 0 && (
        <Modal open kicker={`الكول ${state.caller !== null ? nm(state.caller) : ''} · ${state.bid ?? 0} ${state.trump ? trumpLabel(state.trump) : ''}`} title="كم أكلة رح تاخد؟" wide>
          <p className="modal-sub">
            لازم تقدّر عدد أكلاتك بالظبط — لا أكتر ولا أقل. التقدير من ٠ لـ{bidMax}؛ آخر واحد ما بيقدر يخلّي المجموع ١٣.
          </p>
          <div className="est-estimate-grid">
            {Array.from({ length: bidMax + 1 }, (_, v) => v).map((v) => {
              const ok = estOptions.includes(v);
              return (
                <button
                  key={v}
                  type="button"
                  className={cx('est-estimate-btn', !ok && 'est-estimate-off')}
                  disabled={!ok}
                  onClick={() => { sfx.tap(); game.humanEstimate(v); }}
                >
                  {v}
                </button>
              );
            })}
          </div>
          <p className="modal-note">الإصابة بالظبط = ١٠ + عدد الأكلات (+١٠ للكول/الوز، +١٠ لو كنت الوحيد اللي أصاب). الخطأ = خسارة الفرق.</p>
        </Modal>
      )}

      {state.phase === 'roundEnd' && state.dealSummary && !game.collecting && (
        <Modal
          open
          kicker={`الجولة ${state.dealSummary.deal}`}
          title="نتيجة الجولة"
          tone={state.dealSummary.delta[0] > 0 ? 'good' : state.dealSummary.delta[0] < 0 ? 'bad' : undefined}
          wide
        >
          <DealSummaryBody state={state} summary={state.dealSummary} onNext={() => game.nextDeal()} />
        </Modal>
      )}

      {state.phase === 'gameEnd' && !game.collecting && (
        <Modal
          open
          kicker={`${state.history.length} جولة`}
          title={
            state.tie
              ? 'تعادل!'
              : state.variant.teams
                ? state.winnerTeam === 0
                  ? 'فزتوا يا بطل!'
                  : 'الخصم فاز'
                : state.winner === 0
                  ? 'فزت يا بطل!'
                  : `${state.winner !== null ? nm(state.winner) : ''} فاز`
          }
          tone={state.tie ? undefined : state.variant.teams ? (state.winnerTeam === 0 ? 'good' : 'bad') : state.winner === 0 ? 'good' : 'bad'}
        >
          {state.variant.teams ? (
            <div className="trix-standings">
              <div className={cx('trix-stand-row', 'trix-stand-top')}>
                <span className="trix-stand-place">1</span>
                <b>فريقنا (أنت و{nm(2)})</b>
                <em className={scoreTone(totals[0])}>{totals[0]}</em>
              </div>
              <div className="trix-stand-row">
                <span className="trix-stand-place">2</span>
                <b>الخصم ({nm(1)} و{nm(3)})</b>
                <em className={scoreTone(totals[1])}>{totals[1]}</em>
              </div>
              <div className="est-individual">
                {[0, 1, 2, 3].map((s) => (
                  <span key={s} className={cx('pill', 'pill-score', scoreTone(state.scores[s]))}>
                    {s === 0 ? 'أنت' : nm(s as Seat)} {signed(state.scores[s])}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="trix-standings">
              {[0, 1, 2, 3]
                .slice()
                .sort((a, b) => state.scores[b] - state.scores[a])
                .map((s, i) => (
                  <div key={s} className={cx('trix-stand-row', s === 0 && 'trix-sum-me', i === 0 && 'trix-stand-top')}>
                    <span className="trix-stand-place">{i + 1}</span>
                    <Avatar name={s === 0 ? 'أنت' : nm(s as Seat)} size={30} />
                    <b>{s === 0 ? 'أنت' : nm(s as Seat)}</b>
                    <em className={scoreTone(state.scores[s])}>{signed(state.scores[s])}</em>
                  </div>
                ))}
            </div>
          )}
          <p className="modal-sub">جائزة تجريبية: {state.variant.teams ? (state.winnerTeam === 0 ? '+40 دينار و +60 XP' : '+10 دنانير و +20 XP') : state.winner === 0 ? '+40 دينار و +60 XP' : '+10 دنانير و +20 XP'}</p>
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
                  <span className="log-round">ج{l.deal}</span>
                  <span>{l.text}</span>
                </li>
              ))}
          </ul>
        )}
        {panel === 'chat' && <TableChatPanel messages={chat.messages} onText={chat.sendText} onSticker={chat.sendSticker} />}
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
            <p className="modal-note">نسخة التطبيق: {APP_VERSION} · {BUILD_STAMP}</p>
            <button type="button" className="btn btn-danger btn-block" onClick={() => { setPanel('none'); setConfirmLeave(true); }}>
              مغادرة الطاولة
            </button>
          </div>
        )}
      </Modal>

      <StickerBurst burst={chat.burst} />

      {chat.notice && (
        <div className="chat-floater" role="status" key={`floater-${chat.notice.key}`}>
          {chat.notice.text}
        </div>
      )}
    </div>
  );
}

export { cardText, rankLabel, TRUMP_STRENGTH };
