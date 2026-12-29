import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  cardId,
  fourHundredBidValue,
  fourHundredMinBid,
  fourHundredPartnerOf,
  legalFourHundredBids,
  legalFourHundredPlays,
  sortHand,
  type Card,
  type FourHundredDealSummary,
  type FourHundredState,
  type PlayedCard,
  type Seat,
} from '@shared/index.ts';
import { useApp } from '../state/app.tsx';
import { useFourHundredGame } from '../game/useFourHundredGame.ts';
import { CardView } from '../components/CardView.tsx';
import { Avatar } from '../ui/Art.tsx';
import { Icon, Modal, Toggle, cx } from '../ui/kit.tsx';
import { DEFAULT_SEAT_NAMES, seatLabel } from '../lib/format.ts';
import { sfx } from '../lib/sfx.ts';
import { APP_VERSION, BUILD_STAMP } from '../lib/version.ts';
import { CollectBanner, SeatWinFlag, collectCardStyle } from '../components/CollectFx.tsx';
import { StickerBurst, TableChatPanel, useTableChat } from '../components/TableChat.tsx';

function activePhase(state: FourHundredState): boolean {
  return state.phase === 'bidding' || state.phase === 'playing';
}

function teamTotals(state: FourHundredState): [number, number] {
  return [
    state.seatScores[0] + state.seatScores[2],
    state.seatScores[1] + state.seatScores[3],
  ];
}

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
  const style: CSSProperties = collecting && winner !== undefined ? collectCardStyle(winner, order) : { animationDelay: `${order * 10}ms` };
  return (
    <div className={cx('trick-card', `trick-pos-${seat}`, collecting && 'trick-collecting')} style={style}>
      <CardView card={pc.card} size="lg" />
    </div>
  );
}

function SeatPanel({
  state,
  seat,
  pos,
  names,
  collectWin,
  collecting,
}: {
  state: FourHundredState;
  seat: Seat;
  pos: 'top' | 'left' | 'right';
  names: Partial<Record<Seat, string>>;
  collectWin?: boolean;
  collecting?: boolean;
}) {
  const nm = seat === 0 ? 'أنت' : names[seat] ?? DEFAULT_SEAT_NAMES[seat];
  const isTurn = activePhase(state) && state.turn === seat && !collectWin;
  const cardsLeft = state.hands[seat]?.length ?? 0;
  const teamClass = seat % 2 === 0 ? 'seat-team-us' : 'seat-team-them';
  const bid = state.bids[seat];
  const tricks = state.tricks[seat];
  const total = state.seatScores[seat];
  const bidMade = bid !== null && state.phase !== 'bidding' && tricks >= bid;
  return (
    <div className={cx('seat', `seat-${pos}`, isTurn && 'seat-turn', collectWin && 'seat-collect', teamClass)}>
      {collectWin && <SeatWinFlag />}
      <span className="seat-avatar-wrap">
        <Avatar name={nm} size={pos === 'top' ? 44 : 38} ring={isTurn} />
      </span>
      <span className="seat-meta">
        <b>{nm}</b>
        <i>{seat === 0 ? 'أنت' : seat === fourHundredPartnerOf(0) ? 'شريكك' : 'خصم'}</i>
      </span>
      <span className="seat-chips">
        {collectWin && <span className="pill pill-win">أخذ الأكلة</span>}
        {state.phase === 'bidding' && (
          <span className={cx('pill', bid !== null ? 'pill-bid' : 'pill-pass')}>
            {bid !== null ? `طلب ${bid}` : seat === state.turn ? 'بيطلب…' : 'مستني'}
          </span>
        )}
        {state.phase !== 'bidding' && bid !== null && (
          <span className={cx('pill', 'fh-bid-pill', bidMade ? 'fh-bid-made' : 'fh-bid-miss')}>
            طلب {bid} · أخذ {tricks}
          </span>
        )}
        <span className={cx('pill', 'pill-score')}>{total}</span>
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

function DealSummaryBody({ summary, state, onNext }: { summary: FourHundredDealSummary; state: FourHundredState; onNext: () => void }) {
  const last = state.phase === 'gameEnd';
  const instantNote =
    summary.instant === 'win'
      ? `طلب ١٣ ونجح — فريق ${summary.instantSeat !== null && summary.instantSeat % 2 === 0 ? 'فريقنا' : 'الخصم'} فاز باللعبة فوراً`
      : summary.instant === 'lose'
        ? `طلب ١٣ وفشل — فريق ${summary.instantSeat !== null && summary.instantSeat % 2 === 0 ? 'فريقنا' : 'الخصم'} خسر اللعبة فوراً`
        : null;
  return (
    <>
      <p className="modal-sub">
        الجولة {summary.deal} · مجموع الطلبات {summary.bids.reduce((a, b) => a + b, 0)} · الموزّع {summary.dealer === 0 ? 'أنت' : seatLabel(summary.dealer)}
      </p>
      <div className="fh-summary-head">
        <span>اللاعب</span>
        <span>طلب</span>
        <span>أخذ</span>
        <span>النقاط</span>
        <span>المجموع</span>
      </div>
      <div className="est-summary">
        {[0, 1, 2, 3].map((s) => (
          <div key={s} className={cx('est-sum-row', 'fh-sum-row', s === 0 && 'trix-sum-me', s % 2 === 0 && 'lk-row-us')}>
            <span>{s === 0 ? 'أنت' : seatLabel(s as Seat)}</span>
            <b>{summary.bids[s]}</b>
            <b>{summary.tricks[s]}</b>
            <b className={summary.deltas[s] >= 0 ? 'fh-plus' : 'fh-minus'}>
              {summary.deltas[s] >= 0 ? '+' : ''}
              {summary.deltas[s]}
            </b>
            <em>{summary.seatScores[s]}</em>
          </div>
        ))}
      </div>
      <div className="summary-grid">
        <div>
          <span>فريقنا</span>
          <b>{summary.teamScores[0]}</b>
        </div>
        <div>
          <span>الخصم</span>
          <b>{summary.teamScores[1]}</b>
        </div>
      </div>
      <p className="modal-note">
        {instantNote ?? `الهدف ${state.variant.targetScore} — واحد من الشريكين يوصل ${state.variant.targetScore} والتاني فوق الصفر = فوز.`}
      </p>
      <button type="button" className="btn btn-gold btn-block" onClick={onNext}>
        {last ? 'شوف النتيجة' : 'الجولة الجاية'}
      </button>
    </>
  );
}

export function FourHundredTableScreen({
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
  const game = useFourHundredGame({ variantId, seatNames: seatNames ?? {}, botDelayMs: 760, animations: animationsOn });
  const startedRef = useRef(false);
  const scoredRef = useRef<string>('');
  const [picked, setPicked] = useState<string | null>(null);
  const [bidPick, setBidPick] = useState<number | null>(null);
  const [panel, setPanel] = useState<'none' | 'log' | 'chat' | 'settings'>('none');
  const [confirmLeave, setConfirmLeave] = useState(false);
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
    setBidPick(null);
  }, [state?.seq]);

  // تسجيل نتيجة اللعبة مرة وحدة
  useEffect(() => {
    if (!state || state.phase !== 'gameEnd') return;
    const key = `${state.deal}:${state.seq}`;
    if (scoredRef.current === key) return;
    scoredRef.current = key;
    const won = state.winnerTeam === 0;
    update({
      matchesPlayed: data.matchesPlayed + 1,
      wins: data.wins + (won ? 1 : 0),
      recent: ['tarneeb400', ...data.recent].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6),
    });
    updateProfile({
      xp: data.profile.xp + (won ? 60 : 20),
      coins: data.profile.coins + (won ? 40 : 10),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.phase]);

  const sortedHand = useMemo(() => {
    if (!state) return [];
    return sortHand(state.hands[0] ?? [], 'h');
  }, [state]);

  const legalIds = useMemo(() => {
    if (!state || state.phase !== 'playing' || state.turn !== 0 || game.collecting) return null;
    return new Set(legalFourHundredPlays(state, 0).map(cardId));
  }, [state, game.collecting]);

  const legalBids = useMemo(() => {
    if (!state || state.phase !== 'bidding' || state.turn !== 0) return null;
    return new Set(legalFourHundredBids(state, 0));
  }, [state]);

  const bidOptions = useMemo(() => {
    if (!state) return [];
    const min = fourHundredMinBid(state, 0);
    const out: number[] = [];
    for (let b = min; b <= state.variant.maxBid; b++) out.push(b);
    return out;
  }, [state]);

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
  const totals = teamTotals(state);
  const biddingNow = state.phase === 'bidding' && state.turn === 0 && !game.collecting;
  const requiredTotal = game.minTotal;
  const totalSoFar = state.bidTotal;

  let status = '';
  if (game.collectFx) {
    status = `${nm(game.collectFx.winner)} أخذ الأكلة`;
  } else if (state.phase === 'bidding') {
    status = state.turn === 0
      ? `دورك — اطلب عدد الأكلات (الحد الأدنى ${fourHundredMinBid(state, 0)})`
      : `دور ${nm(state.turn)} بالطلب…`;
  } else if (state.phase === 'playing') {
    const led = state.trick.length > 0;
    status = state.turn === 0
      ? led
        ? 'دورك — اتبع اللون أو اقطع بالكبة'
        : 'دورك — نزّل أول ورقة'
      : `دور ${nm(state.turn)}…`;
  } else if (state.phase === 'dealEnd') status = 'انتهت الجولة';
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

  const confirmBid = () => {
    if (bidPick === null || !legalBids || !legalBids.has(bidPick)) return;
    game.humanBid(bidPick);
    setBidPick(null);
  };

  const leave = () => {
    game.quit();
    back();
  };

  const bidValuePreview = bidPick !== null ? fourHundredBidValue(state, 0, bidPick) : 0;

  return (
    <div className="table-screen trix-screen est-screen leekha-screen fh-screen">
      <header className="table-top">
        <button type="button" className="icon-btn" aria-label="مغادرة" onClick={() => setConfirmLeave(true)}>
          <Icon name="back" />
        </button>
        <div className="table-title">
          <b>٤٠٠</b>
          <span>
            {mode === 'party' && code ? `غرفة ${code} · ` : ''}
            جولة {state.deal} · هدف {state.variant.targetScore} · الحكم ♥
          </span>
        </div>
        <div className="trix-scores" aria-label="النقاط">
          <div className="trix-score-box trix-score-me">
            <span>فريقنا</span>
            <b>{totals[0]}</b>
          </div>
          <div className="trix-score-box">
            <span>الخصم</span>
            <b>{totals[1]}</b>
          </div>
        </div>
      </header>

      <div className={cx('table-status', yourTurn && 'table-status-your')}>
        <span>{status}</span>
        {waitingOnBot && <span className="turn-timer" key={state.seq} style={{ animationDuration: '0.76s' }} />}
      </div>

      <main className="felt">
        <div className="felt-vignette" aria-hidden="true" />
        <div className="felt-ring" aria-hidden="true" />

        <SeatPanel state={state} seat={2} pos="top" names={names} collectWin={game.collectFx?.winner === 2} collecting={game.collecting} />
        <SeatPanel state={state} seat={1} pos="right" names={names} collectWin={game.collectFx?.winner === 1} collecting={game.collecting} />
        <SeatPanel state={state} seat={3} pos="left" names={names} collectWin={game.collectFx?.winner === 3} collecting={game.collecting} />

        {game.collectFx && (
          <CollectBanner
            name={nm(game.collectFx.winner)}
            note="أخذ الأكلة"
            tone={game.collectFx.winner === 0 || game.collectFx.winner === 2 ? 'good' : 'bad'}
          />
        )}

        <div className="table-center">
          <div className="trump-chip trix-contract-chip fh-trump-chip">
            <span>الحكم</span>
            <b>♥ كبة</b>
          </div>

          {state.phase === 'bidding' && (
            <div className="center-note fh-bid-note">
              مجموع الطلبات {totalSoFar} / الحد الأدنى {requiredTotal}
              {state.redeals > 0 ? ` · انلغت ${state.redeals} جولة` : ''}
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
                  />
                ))
              : state.trick.map((pc, i) => (
                  <TrickCard key={`${state.deal}-${state.seq}-${pc.seat}`} pc={pc} seat={pc.seat} order={i} />
                ))}
          </div>

          {state.phase === 'playing' && state.trick.length === 0 && (
            <div className="center-note">الكبة حكم دائم — اتبع اللون النازل إذا عندك منه</div>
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
        {state.phase === 'bidding' && !yourTurn && !game.collecting && (
          <div className="wait-bar">دور {nm(state.turn)} بالطلب…</div>
        )}
        {state.phase === 'playing' && state.turn !== 0 && !game.collecting && (
          <div className="wait-bar">دور {nm(state.turn)}…</div>
        )}
        {state.phase === 'playing' && state.turn === 0 && !game.collecting && (
          <div className="wait-bar">العب ورقة من إيدك</div>
        )}

        {biddingNow && (
          <div className="lk-pass-bar fh-bid-bar">
            <div className="lk-pass-info">
              <span>
                اطلب عدد الأكلات اللي بتاخدهن لحالك
                {bidPick !== null ? ` — ${bidPick} ${bidPick === 1 ? 'أكلة' : 'أكلات'} = ${bidValuePreview} نقطة` : ''}
              </span>
              <b>{bidPick ?? '—'}</b>
            </div>
            <div className="fh-bid-options" role="group" aria-label="خيارات الطلب">
              {bidOptions.map((b) => {
                const allowed = !legalBids || legalBids.has(b);
                return (
                  <button
                    key={b}
                    type="button"
                    className={cx('fh-bid-chip', bidPick === b && 'fh-bid-on')}
                    disabled={!allowed}
                    onClick={() => { sfx.tap(); setBidPick(b); }}
                  >
                    {b}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn btn-gold"
              disabled={bidPick === null || !legalBids?.has(bidPick)}
              onClick={confirmBid}
            >
              اطلب {bidPick ?? ''}
            </button>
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
                    className={cx('hand-card deal-in', card.suit === 'h' && 'fh-trump-card')}
                    style={{ animationDelay: `${Math.min(i, 13) * 32}ms` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </footer>

      {state.phase === 'dealEnd' && state.dealSummary && !game.collecting && (
        <Modal
          open
          kicker={`الجولة ${state.dealSummary.deal}`}
          title="نتيجة الجولة"
          tone={state.dealSummary.teamScores[0] > state.dealSummary.teamScores[1] ? 'good' : state.dealSummary.teamScores[0] < state.dealSummary.teamScores[1] ? 'bad' : undefined}
          wide
        >
          <DealSummaryBody summary={state.dealSummary} state={state} onNext={() => game.nextDeal()} />
        </Modal>
      )}

      {state.phase === 'gameEnd' && !game.collecting && (
        <Modal
          open
          kicker={`${state.history.length} جولة`}
          title={state.tie ? 'تعادل!' : state.winnerTeam === 0 ? 'فزتوا يا بطل!' : 'الخصم فاز'}
          tone={state.tie ? undefined : state.winnerTeam === 0 ? 'good' : 'bad'}
        >
          <div className="trix-standings">
            <div className={cx('trix-stand-row', state.winnerTeam === 0 && 'trix-stand-top')}>
              <span className="trix-stand-place">1</span>
              <b>فريقنا (أنت و{nm(2)})</b>
              <em>{totals[0]}</em>
            </div>
            <div className={cx('trix-stand-row', state.winnerTeam === 1 && 'trix-stand-top')}>
              <span className="trix-stand-place">2</span>
              <b>الخصم ({nm(1)} و{nm(3)})</b>
              <em>{totals[1]}</em>
            </div>
            <div className="est-individual">
              {[0, 1, 2, 3].map((s) => (
                <span key={s} className="pill pill-score">
                  {s === 0 ? 'أنت' : nm(s as Seat)} {state.seatScores[s]}
                </span>
              ))}
            </div>
          </div>
          <p className="modal-sub">
            {state.tie
              ? 'المجموع متساوي — ما في فايز.'
              : `واحد من الشريكين وصل ${state.variant.targetScore} والتاني فوق الصفر. جائزة تجريبية: ${state.winnerTeam === 0 ? '+40 دينار و +60 XP' : '+10 دنانير و +20 XP'}`}
          </p>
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
