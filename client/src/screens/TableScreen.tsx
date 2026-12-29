import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  cardId,
  legalBids,
  legalCards,
  legalTrumps,
  sortHand,
  type PlayedCard,
  type RoundSummary,
  type Seat,
  type TarneebState,
  type Trump,
} from '@shared/index.ts';
import { useApp } from '../state/app.tsx';
import { useTarneebGame } from '../game/useTarneebGame.ts';
import { CardView } from '../components/CardView.tsx';
import { Avatar } from '../ui/Art.tsx';
import { Icon, Modal, Toggle, cx } from '../ui/kit.tsx';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, SUIT_NAMES, seatLabel, seatRole, statusLine, trumpLabel } from '../lib/format.ts';
import { sfx } from '../lib/sfx.ts';
import { QUICK_CHAT } from '../data/demo.ts';
import { toast } from '../lib/toast.ts';

function activePhase(state: TarneebState): boolean {
  return state.phase === 'bidding' || state.phase === 'trump' || state.phase === 'playing';
}

function lastBidOf(state: TarneebState, seat: Seat): number | 'pass' | null {
  for (let i = state.bids.length - 1; i >= 0; i--) if (state.bids[i].seat === seat) return state.bids[i].value;
  return null;
}

function SeatPanel({ state, seat, pos, names, collectWin }: { state: TarneebState; seat: Seat; pos: 'top' | 'left' | 'right' | 'bottom'; names: Partial<Record<Seat, string>>; collectWin?: boolean }) {
  const isTurn = activePhase(state) && state.turn === seat;
  const bid = lastBidOf(state, seat);
  const isDeclarer = state.declarer === seat;
  const name = seat === 0 ? 'أنت' : names[seat] ?? DEFAULT_SEAT_NAMES[seat];
  const cardsLeft = state.hands[seat]?.length ?? 0;
  return (
    <div className={cx('seat', `seat-${pos}`, isTurn && 'seat-turn', isDeclarer && 'seat-declarer', collectWin && 'seat-collect')}>
      <span className="seat-avatar-wrap">
        <Avatar name={name} size={pos === 'top' ? 44 : 38} ring={isTurn} />
        {isDeclarer && (
          <span className="seat-crown" title="صاحب الطلب">
            <Icon name="crown" size={12} />
          </span>
        )}
      </span>
      <span className="seat-meta">
        <b>{name}</b>
        <i>{seatRole(seat)}</i>
      </span>
      <span className="seat-chips">
        {collectWin && <span className="pill pill-win">فائز</span>}
        {bid !== null && <span className={cx('pill', bid === 'pass' ? 'pill-pass' : 'pill-bid')}>{bid === 'pass' ? 'بسّ' : `نادى ${bid}`}</span>}
        {state.phase === 'playing' && <span className="pill pill-tricks">{state.tricksWon[seat]} أكلات</span>}
        {isDeclarer && state.trump && <span className="pill pill-trump">{trumpLabel(state.trump)}</span>}
      </span>
      {seat !== 0 && cardsLeft > 0 && (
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

/** وين بتروح الأوراق عند الجمع — لمقعد الفائز. */
const COLLECT_TARGET: Record<Seat, { left: number; top: number }> = {
  0: { left: 50, top: 138 },
  1: { left: 100, top: 50 },
  2: { left: 50, top: -34 },
  3: { left: 0, top: 50 },
};

function TrickCard({
  pc,
  seat,
  trumpSuit,
  order,
  collecting,
  winner,
}: {
  pc: PlayedCard;
  seat: Seat;
  trumpSuit: string | null;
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
      <CardView card={pc.card} size="lg" isTrump={!!trumpSuit && pc.card.suit === trumpSuit} />
    </div>
  );
}

function RoundSummaryBody({ summary, target, onNext }: { summary: RoundSummary; target: number; onNext: () => void }) {
  const weDeclared = summary.declarerTeam === 0;
  const good = summary.made ? weDeclared : !weDeclared;
  return (
    <>
      <div className="summary-grid">
        <div>
          <span>المعلن</span>
          <b>{summary.declarer === 0 ? 'أنت' : DEFAULT_SEAT_NAMES[summary.declarer]} — {summary.declarerTeam === 0 ? 'فريقنا' : 'الخصم'}</b>
        </div>
        <div>
          <span>الطلب</span>
          <b>{summary.bid} أكلات</b>
        </div>
        <div>
          <span>الحكم</span>
          <b>{trumpLabel(summary.trump)}</b>
        </div>
        <div>
          <span>الأكلات</span>
          <b>فريقنا {summary.teamTricks[0]} — الخصم {summary.teamTricks[1]}</b>
        </div>
        <div>
          <span>نقاط الجولة</span>
          <b>فريقنا +{summary.scored[0]} — الخصم +{summary.scored[1]}</b>
        </div>
        <div>
          <span>المجموع (حتى {target})</span>
          <b>فريقنا {summary.totals[0]} — الخصم {summary.totals[1]}</b>
        </div>
      </div>
      <button type="button" className={cx('btn', good ? 'btn-gold' : 'btn-ghost')} onClick={onNext}>
        الجولة التالية
      </button>
    </>
  );
}

export function TableScreen({
  variantId = 'classic',
  code,
  seatNames,
  mode = 'solo',
}: {
  variantId?: string;
  code?: string;
  seatNames?: Partial<Record<Seat, string>>;
  mode?: 'solo' | 'party';
}) {
  const { data, back, update, updateProfile, updateSettings } = useApp();
  const animationsOn = data.settings.animations !== false && !data.settings.reduceMotion;
  const game = useTarneebGame({ variantId, seatNames: seatNames ?? {}, botDelayMs: 800, animations: animationsOn });
  const startedRef = useRef(false);
  const scoredRef = useRef<string>('');
  const [picked, setPicked] = useState<string | null>(null);
  const [panel, setPanel] = useState<'none' | 'log' | 'chat' | 'settings'>('none');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [chat, setChat] = useState<{ id: number; text: string; who: string }[]>([]);
  const [showFloater, setShowFloater] = useState(false);
  const chatId = useRef(0);

  const names: Partial<Record<Seat, string>> = seatNames ?? {};

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    game.start(variantId, code ? `room-${code}-${Date.now().toString(36)}` : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { state } = game;

  // تسجيل نتيجة اللعبة مرة وحدة (تجريبي — محلي)
  useEffect(() => {
    if (!state || state.phase !== 'gameEnd' || state.winnerTeam === null) return;
    const key = `${state.seq}`;
    if (scoredRef.current === key) return;
    scoredRef.current = key;
    const won = state.winnerTeam === 0;
    update({
      matchesPlayed: data.matchesPlayed + 1,
      wins: data.wins + (won ? 1 : 0),
      recent: ['tarneeb', ...data.recent].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6),
    });
    updateProfile({
      xp: data.profile.xp + (won ? 30 : 10),
      coins: data.profile.coins + (won ? 25 : 5),
    });
    if (won) sfx.win();
    else sfx.lose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.phase]);

  useEffect(() => {
    setPicked(null);
  }, [state?.seq]);

  const sortedHand = useMemo(() => {
    if (!state) return [];
    const trumpSuit = state.trump && state.trump !== 'NT' ? state.trump : null;
    return sortHand(state.hands[0] ?? [], trumpSuit);
  }, [state]);

  const legalIds = useMemo(() => {
    if (!state || state.phase !== 'playing' || state.turn !== 0) return null;
    return new Set(legalCards(state, 0).map(cardId));
  }, [state]);

  if (!state) {
    return (
      <div className="table-screen">
        <div className="table-loading">جاري التوزيع…</div>
      </div>
    );
  }

  const active = activePhase(state);
  const yourTurn = active && state.turn === 0;
  const trumpSuit = state.trump && state.trump !== 'NT' ? state.trump : null;
  const bids = state.phase === 'bidding' && state.turn === 0 ? legalBids(state) : [];
  const trumps = state.phase === 'trump' && state.turn === 0 ? legalTrumps(state) : [];
  const waitingOnBot = active && !yourTurn;
  const status = game.collectFx
    ? `${seatLabel(game.collectFx.winner, names)} أخذ الأكلة…`
    : statusLine(state, names);

  const playCard = (id: string) => {
    if (game.collecting) return; // استنى جمع الورق يخلص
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

  return (
    <div className="table-screen">
      <header className="table-top">
        <button type="button" className="icon-btn" aria-label="مغادرة" onClick={() => setConfirmLeave(true)}>
          <Icon name="back" />
        </button>
        <div className="table-title">
          <b>طرنيب</b>
          <span>
            {mode === 'party' && code ? `غرفة ${code} · ` : ''}
            جولة {state.round}
          </span>
        </div>
        <div className="scoreboard">
          <div className={cx('score-box', 'score-us', state.winnerTeam === 0 && 'score-win')}>
            <span>فريقنا</span>
            <b>{state.teamScores[0]}</b>
          </div>
          <div className="score-vs">:</div>
          <div className={cx('score-box', 'score-them', state.winnerTeam === 1 && 'score-win')}>
            <b>{state.teamScores[1]}</b>
            <span>الخصم</span>
          </div>
          <div className="score-target">حتى {state.variant.targetScore}</div>
        </div>
      </header>

      <div className={cx('table-status', yourTurn && 'table-status-your')}>
        <span>{status}</span>
        {waitingOnBot && <span className="turn-timer" key={state.seq} style={{ animationDuration: '0.8s' }} />}
      </div>

      <main className="felt">
        <div className="felt-vignette" aria-hidden="true" />
        <div className="felt-ring" aria-hidden="true" />

        <SeatPanel state={state} seat={2} pos="top" names={names} collectWin={game.collectFx?.winner === 2} />
        <SeatPanel state={state} seat={1} pos="right" names={names} collectWin={game.collectFx?.winner === 1} />
        <SeatPanel state={state} seat={3} pos="left" names={names} collectWin={game.collectFx?.winner === 3} />

        <div className="table-center">
          {state.trump && (
            <div className="trump-chip">
              <span>الحكم</span>
              <b>{trumpLabel(state.trump)}</b>
            </div>
          )}
          <div className="trick-area">
            {game.collectFx
              ? game.collectFx.cards.map((pc, i) => (
                  <TrickCard
                    key={`collect-${game.collectFx!.id}-${pc.seat}`}
                    pc={pc}
                    seat={pc.seat}
                    trumpSuit={trumpSuit}
                    order={i}
                    collecting
                    winner={game.collectFx!.winner}
                  />
                ))
              : state.trick.map((pc, i) => (
                  <TrickCard key={`${state.round}-${state.seq}-${pc.seat}`} pc={pc} seat={pc.seat} trumpSuit={trumpSuit} order={i} />
                ))}
            {game.collectFx && (
              <div
                className="collect-pouch"
                key={`pouch-${game.collectFx.id}`}
                style={{ left: `${COLLECT_TARGET[game.collectFx.winner].left}%`, top: `${COLLECT_TARGET[game.collectFx.winner].top}%` }}
              >
                <b>{seatLabel(game.collectFx.winner, names)}</b>
                <span>أخذ الأكلة</span>
              </div>
            )}
          </div>
          {state.trick.length === 0 && state.phase === 'playing' && state.lastTrick && (
            <div className="center-note" key={`lt-${state.seq}`}>
              الكبّوس الأخير لـ <b>{state.lastTrick.winner === 0 ? 'أنت' : names[state.lastTrick.winner] ?? DEFAULT_SEAT_NAMES[state.lastTrick.winner]}</b>
            </div>
          )}
          {state.phase === 'bidding' && state.highestBid === 0 && state.trick.length === 0 && (
            <div className="center-note">المزايدة مفتوحة — أقل طلب {state.variant.minBid}</div>
          )}
          {state.phase === 'bidding' && state.highestBid > 0 && (
            <div className="center-note">
              أعلى مزايدة <b>{state.highestBid}</b> لـ <b>{state.highestBidder === 0 ? 'أنت' : names[state.highestBidder as Seat] ?? DEFAULT_SEAT_NAMES[state.highestBidder as Seat]}</b>
            </div>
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
        {state.phase === 'bidding' && state.turn === 0 && (
          <div className="bidding-bar" role="group" aria-label="المزايدة">
            <button type="button" className="bid-btn bid-pass" onClick={() => { sfx.bid(); game.humanBid('pass'); }}>
              بسّ
            </button>
            <div className="bid-options">
              {bids.map((n) => (
                <button key={n} type="button" className="bid-btn" onClick={() => { sfx.bid(); game.humanBid(n); }}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        {state.phase === 'bidding' && state.turn !== 0 && <div className="wait-bar">استنى دورك بالمزايدة…</div>}
        {state.phase === 'trump' && state.turn !== 0 && <div className="wait-bar">{names[state.turn] ?? DEFAULT_SEAT_NAMES[state.turn]} يختار الحكم…</div>}
        {state.phase === 'playing' && state.turn !== 0 && <div className="wait-bar">دور {names[state.turn] ?? DEFAULT_SEAT_NAMES[state.turn]}…</div>}

        <div className="hand-area">
          <div className="hand-head">
            <span>أوراقك ({state.hands[0].length})</span>
            {state.trump && state.phase === 'playing' && <span className="hand-trump">الحكم: {trumpLabel(state.trump)}</span>}
            {picked && !game.collecting && <button type="button" className="play-confirm" onClick={() => { game.humanPlay(picked); setPicked(null); }}>العب الورقة</button>}
          </div>
          <div className="hand" role="group" aria-label="أوراقك">
            {sortedHand.map((card, i) => {
              const id = cardId(card);
              const canPlay = (legalIds ? legalIds.has(id) : false) && !game.collecting;
              const dim = state.phase === 'playing' && state.turn === 0 && !!legalIds && !canPlay;
              return (
                <div key={`${state.round}-${id}`} className="hand-slot" style={{ zIndex: picked === id ? 60 : i + 1 }}>
                  <CardView
                    card={card}
                    size="md"
                    isTrump={!!trumpSuit && card.suit === trumpSuit}
                    playable={canPlay}
                    dim={dim}
                    selected={picked === id}
                    onClick={canPlay ? () => playCard(id) : undefined}
                    className="hand-card deal-in"
                    style={{ animationDelay: `${Math.min(i, 13) * 35}ms` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </footer>

      {state.phase === 'trump' && state.turn === 0 && (
        <Modal open kicker="فزت بالمزايدة" title="اختر الحكم">
          <p className="modal-sub">الحكم بيغلب كل الألوان التانية. اختر اللون الأطول والأقوى عندك.</p>
          <div className="trump-grid">
            {trumps.map((t: Trump) => {
              if (t === 'NT') {
                return (
                  <button key={t} type="button" className="trump-btn trump-nt" onClick={() => { sfx.bid(); game.humanTrump(t); }}>
                    <span className="trump-glyph">✦</span>
                    <span>بلا حكم</span>
                  </button>
                );
              }
              const red = t === 'h' || t === 'd';
              return (
                <button key={t} type="button" className={cx('trump-btn', red ? 'trump-red' : 'trump-black')} onClick={() => { sfx.bid(); game.humanTrump(t); }}>
                  <span className="trump-glyph">{SUIT_GLYPH[t]}</span>
                  <span>{SUIT_NAMES[t]}</span>
                </button>
              );
            })}
          </div>
        </Modal>
      )}

      {state.phase === 'roundEnd' && state.roundSummary && !game.collecting && (
        <Modal
          open
          kicker={`نتيجة الجولة ${state.roundSummary.round}`}
          title={state.roundSummary.made ? 'نجح الطلب' : 'فشل الطلب'}
          tone={(state.roundSummary.made ? state.roundSummary.declarerTeam === 0 : state.roundSummary.declarerTeam !== 0) ? 'good' : 'bad'}
        >
          <RoundSummaryBody summary={state.roundSummary} target={state.variant.targetScore} onNext={() => game.nextRound()} />
        </Modal>
      )}

      {state.phase === 'gameEnd' && !game.collecting && (
        <Modal
          open
          kicker={`نهاية اللعبة — ${state.history.length} جولات`}
          title={state.winnerTeam === 0 ? 'فزتوا يا بطل!' : 'الخصم ربح هالمرة'}
          tone={state.winnerTeam === 0 ? 'good' : 'bad'}
        >
          <div className="final-score">
            <div className={cx('final-box', state.winnerTeam === 0 && 'win')}>
              <span>فريقنا</span>
              <b>{state.teamScores[0]}</b>
            </div>
            <span className="final-dash">—</span>
            <div className={cx('final-box', state.winnerTeam === 1 && 'win')}>
              <span>الخصم</span>
              <b>{state.teamScores[1]}</b>
            </div>
          </div>
          <p className="modal-sub">مكسب هالمباراة (تجريبي): {state.winnerTeam === 0 ? '+25 دينار و +30 XP' : '+5 دنانير و +10 XP'}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-gold" onClick={() => game.start(variantId)}>لعبة جديدة</button>
            <button type="button" className="btn btn-ghost" onClick={leave}>الرئيسية</button>
          </div>
        </Modal>
      )}

      <Modal open={confirmLeave} onClose={() => setConfirmLeave(false)} kicker="مغادرة الطاولة" title="بدك تطلع من اللعبة؟">
        <p className="modal-sub">اللعبة الحالية رح تنلغى.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-danger" onClick={leave}>اطلع</button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmLeave(false)}>كمّل اللعب</button>
        </div>
      </Modal>

      <Modal open={panel !== 'none'} onClose={() => setPanel('none')} wide title={panel === 'log' ? 'سجل اللعب' : panel === 'chat' ? 'الدردشة' : 'إعدادات الطاولة'}>
        {panel === 'log' && (
          <ul className="log-list">
            {game.log.slice().reverse().map((l) => (
              <li key={l.id} className={`log-${l.kind}`}>
                <span className="log-round">ج{l.round}</span>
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
                {[1400, 800, 350].map((ms) => (
                  <button key={ms} type="button" className={cx('seg-btn', game.botDelay === ms && 'seg-on')} onClick={() => game.setBotDelay(ms)}>
                    {ms === 1400 ? 'هدوء' : ms === 800 ? 'عادي' : 'سريع'}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="btn btn-danger btn-block" onClick={() => { setPanel('none'); setConfirmLeave(true); }}>مغادرة الطاولة</button>
          </div>
        )}
      </Modal>

      {showFloater && chat.length > 0 && (
        <div className="chat-floater" role="status">
          <b>{chat[chat.length - 1].who}:</b> {chat[chat.length - 1].text}
        </div>
      )}

      {state.phase === 'gameEnd' && yourTurn === false && (
        <span className="sr-only" aria-live="polite">
          {state.winnerTeam === 0 ? 'فزت' : 'خسرت'}
        </span>
      )}
    </div>
  );
}
