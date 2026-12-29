import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  cardId,
  isLeekhaHonour,
  leekhaPartnerOf,
  leekhaTeamTotals,
  legalLeekhaPlays,
  parseCard,
  passRecipient,
  sortHand,
  type Card,
  type LeekhaDealSummary,
  type LeekhaState,
  type PlayedCard,
  type Seat,
} from '@shared/index.ts';
import { useApp } from '../state/app.tsx';
import { useLeekhaGame } from '../game/useLeekhaGame.ts';
import { CardView } from '../components/CardView.tsx';
import { Avatar } from '../ui/Art.tsx';
import { Icon, Modal, Toggle, cx } from '../ui/kit.tsx';
import { DEFAULT_SEAT_NAMES, SUIT_GLYPH, seatLabel } from '../lib/format.ts';
import { sfx } from '../lib/sfx.ts';
import { APP_VERSION, BUILD_STAMP } from '../lib/version.ts';
import { CollectBanner, SeatWinFlag, collectCardStyle } from '../components/CollectFx.tsx';
import { StickerBurst, TableChatPanel, useTableChat } from '../components/TableChat.tsx';

function activePhase(state: LeekhaState): boolean {
  return state.phase === 'passing' || state.phase === 'playing';
}

function scoreTone(n: number): string {
  return n >= 100 ? 'trix-neg' : '';
}

function dangerText(card: Card): string {
  if (card.suit === 's' && card.rank === 12) return 'Q♠ · ١٣ نقطة';
  if (card.suit === 'd' && card.rank === 10) return '10♦ · ١٠ نقاط';
  if (card.suit === 'h') return 'كبة · نقطة';
  return '';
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

function LeekhaSeatPanel({
  state,
  seat,
  pos,
  names,
  collectWin,
  collecting,
  teams,
}: {
  state: LeekhaState;
  seat: Seat;
  pos: 'top' | 'left' | 'right';
  names: Partial<Record<Seat, string>>;
  collectWin?: boolean;
  collecting?: boolean;
  teams?: boolean;
}) {
  const nm = seat === 0 ? 'أنت' : names[seat] ?? DEFAULT_SEAT_NAMES[seat];
  const isTurn = activePhase(state) && state.turn === seat && !collectWin;
  const cardsLeft = state.hands[seat]?.length ?? 0;
  const teamClass = teams ? (seat % 2 === 0 ? 'seat-team-us' : 'seat-team-them') : '';
  const pass = state.passes[seat];
  const dealPts = state.trickPoints[seat];
  const total = state.seatScores[seat];
  return (
    <div className={cx('seat', `seat-${pos}`, isTurn && 'seat-turn', collectWin && 'seat-collect', teamClass)}>
      {collectWin && <SeatWinFlag />}
      <span className="seat-avatar-wrap">
        <Avatar name={nm} size={pos === 'top' ? 44 : 38} ring={isTurn} />
      </span>
      <span className="seat-meta">
        <b>{nm}</b>
        <i>{seat === 0 ? 'أنت' : seat === leekhaPartnerOf(0) ? 'شريكك' : 'خصم'}</i>
      </span>
      <span className="seat-chips">
        {collectWin && <span className="pill pill-win">أخذ الأكلة</span>}
        {state.phase === 'passing' && (
          <span className={cx('pill', pass ? 'pill-bid' : 'pill-pass')}>
            {pass ? 'مرّر ✓' : seat === state.turn ? 'يمرّر…' : 'مستني'}
          </span>
        )}
        {dealPts > 0 && state.phase === 'playing' && (
          <span className="pill pill-tricks">+{dealPts} هالجولة</span>
        )}
        <span className={cx('pill', 'pill-score', scoreTone(total))}>{total}</span>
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

function DealSummaryBody({ state, summary, onNext }: { state: LeekhaState; summary: LeekhaDealSummary; onNext: () => void }) {
  const last = state.phase === 'gameEnd';
  return (
    <>
      <p className="modal-sub">
        الجولة {summary.deal} — التمرير كان عال{summary.passDirection === 'right' ? 'يمين' : 'يسار'} · مجموع نقاط الجولة ٣٦
      </p>
      <div className="est-summary-head">
        <span>اللاعب</span>
        <span>هالجولة</span>
        <span>المجموع</span>
      </div>
      <div className="est-summary">
        {[0, 1, 2, 3].map((s) => (
          <div key={s} className={cx('est-sum-row', s === 0 && 'trix-sum-me', s % 2 === 0 && 'lk-row-us')}>
            <span>{seatLabel(s as Seat)}</span>
            <b>+{summary.trickPoints[s]}</b>
            <em className={scoreTone(summary.seatScores[s])}>{summary.seatScores[s]}</em>
          </div>
        ))}
      </div>
      <div className="summary-grid">
        <div>
          <span>فريقنا</span>
          <b className={scoreTone(summary.teamScores[0])}>{summary.teamScores[0]}</b>
        </div>
        <div>
          <span>الخصم</span>
          <b className={scoreTone(summary.teamScores[1])}>{summary.teamScores[1]}</b>
        </div>
      </div>
      <p className="modal-note">
        الهدف {state.variant.targetScore} — أول لاعب يوصل الهدف فريقه بيخسر. الأقل نقاطاً هو الرابح.
        {summary.loserTeam !== null ? ` الفريق الخاسر: ${summary.loserTeam === 0 ? 'فريقنا' : 'الخصم'}` : ''}
      </p>
      <button type="button" className="btn btn-gold btn-block" onClick={onNext}>
        {last ? 'شوف النتيجة' : 'الجولة الجاية'}
      </button>
    </>
  );
}

export function LeekhaTableScreen({
  variantId = 'target101',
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
  const game = useLeekhaGame({ variantId, seatNames: seatNames ?? {}, botDelayMs: 760, animations: animationsOn });
  const startedRef = useRef(false);
  const scoredRef = useRef<string>('');
  const [picked, setPicked] = useState<string | null>(null);
  const [passPicked, setPassPicked] = useState<string[]>([]);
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
    setPassPicked([]);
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
      recent: ['leekha', ...data.recent].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6),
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
    return new Set(legalLeekhaPlays(state, 0).map(cardId));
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
  const totals = leekhaTeamTotals(state);
  const passCount = state.variant.passCards;
  const passingNow = state.phase === 'passing' && state.turn === 0 && !game.collecting;
  const passTarget = passRecipient(0, state.passDirection);

  let status = '';
  if (game.collectFx) {
    status = game.collectFx.penalty > 0
      ? `${nm(game.collectFx.winner)} أخذ الأكلة — ${game.collectFx.penalty} ${game.collectFx.penalty === 1 ? 'نقطة' : 'نقاط'}`
      : `${nm(game.collectFx.winner)} أخذ الأكلة`;
  } else if (state.phase === 'passing') {
    status = state.turn === 0
      ? `اختر ${passCount} أوراق تمرّرها عال${state.passDirection === 'right' ? 'يمين' : 'يسار'}`
      : `دور ${nm(state.turn)} بالتمرير…`;
  } else if (state.phase === 'playing') {
    const led = state.trick.length > 0;
    status = state.turn === 0
      ? led
        ? 'دورك — اتبع اللون أو لعّخ'
        : 'دورك — نزّل أول ورقة'
      : `دور ${nm(state.turn)}…`;
  } else if (state.phase === 'dealEnd') status = 'انتهت الجولة';
  else status = 'انتهت اللعبة';

  const togglePass = (id: string) => {
    if (game.collecting || !passingNow) return;
    setPassPicked((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= passCount) return prev;
      sfx.tap();
      return [...prev, id];
    });
  };

  const confirmPass = () => {
    if (passPicked.length !== passCount) return;
    game.humanPass(passPicked);
    setPassPicked([]);
  };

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

  const dirLabel = state.passDirection === 'right' ? 'يمين' : 'يسار';
  const dirArrow = state.passDirection === 'right' ? '→' : '←';

  return (
    <div className="table-screen trix-screen est-screen leekha-screen">
      <header className="table-top">
        <button type="button" className="icon-btn" aria-label="مغادرة" onClick={() => setConfirmLeave(true)}>
          <Icon name="back" />
        </button>
        <div className="table-title">
          <b>ليخة</b>
          <span>
            {mode === 'party' && code ? `غرفة ${code} · ` : ''}
            جولة {state.deal} · هدف {state.variant.targetScore}
          </span>
        </div>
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
      </header>

      <div className={cx('table-status', yourTurn && 'table-status-your')}>
        <span>{status}</span>
        {waitingOnBot && <span className="turn-timer" key={state.seq} style={{ animationDuration: '0.76s' }} />}
      </div>

      <main className="felt">
        <div className="felt-vignette" aria-hidden="true" />
        <div className="felt-ring" aria-hidden="true" />

        <LeekhaSeatPanel state={state} seat={2} pos="top" names={names} collectWin={game.collectFx?.winner === 2} collecting={game.collecting} teams />
        <LeekhaSeatPanel state={state} seat={1} pos="right" names={names} collectWin={game.collectFx?.winner === 1} collecting={game.collecting} teams />
        <LeekhaSeatPanel state={state} seat={3} pos="left" names={names} collectWin={game.collectFx?.winner === 3} collecting={game.collecting} teams />

        {game.collectFx && (
          <CollectBanner
            name={nm(game.collectFx.winner)}
            note={game.collectFx.penalty > 0 ? `أخذ الأكلة — ${game.collectFx.penalty} ${game.collectFx.penalty === 1 ? 'نقطة' : 'نقاط'}` : 'أخذ الأكلة بلا نقاط'}
            tone={game.collectFx.winner === 0 || game.collectFx.winner === 2 ? 'bad' : 'good'}
          />
        )}

        <div className="table-center">
          {state.phase === 'passing' && (
            <div className="trump-chip trix-contract-chip">
              <span>التمرير</span>
              <b>
                {passCount} أوراق {dirArrow} {dirLabel}
              </b>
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

          {state.phase === 'passing' && (
            <div className="center-note">
              كل واحد يمرّر {passCount} أوراق عال{dirLabel} — بعدها اللعب يبدأ من يمين الموزّع
            </div>
          )}
          {state.phase === 'playing' && state.trick.length === 0 && (
            <div className="center-note">بلا حكم — تبع اللون النازل · تلييخ إجباري بـ Q♠ أو 10♦</div>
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
        {state.phase === 'passing' && !yourTurn && !game.collecting && (
          <div className="wait-bar">دور {nm(state.turn)} بالتمرير…</div>
        )}
        {state.phase === 'playing' && state.turn !== 0 && !game.collecting && (
          <div className="wait-bar">دور {nm(state.turn)}…</div>
        )}
        {state.phase === 'playing' && state.turn === 0 && !game.collecting && (
          <div className="wait-bar">العب ورقة من إيدك</div>
        )}

        {passingNow && (
          <div className="lk-pass-bar">
            <div className="lk-pass-info">
              <span>
                اختر {passCount} أوراق للتمرير {dirArrow} {dirLabel}
                {passedToLabel(passTarget, names)}
              </span>
              <b>
                {passPicked.length}/{passCount}
              </b>
            </div>
            <button
              type="button"
              className="btn btn-gold"
              disabled={passPicked.length !== passCount}
              onClick={confirmPass}
            >
              مرّر {passCount} أوراق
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
              const danger = isLeekhaHonour(card) || card.suit === 'h';
              const inPass = passPicked.includes(id);
              return (
                <div key={`${state.deal}-${id}`} className="hand-slot" style={{ zIndex: picked === id || inPass ? 60 : i + 1 }}>
                  <CardView
                    card={card}
                    size="md"
                    playable={passingNow ? !inPass : canPlay}
                    dim={passingNow ? false : dim}
                    selected={picked === id || inPass}
                    onClick={
                      passingNow
                        ? () => togglePass(id)
                        : canPlay
                          ? () => playCard(id)
                          : undefined
                    }
                    className={cx('hand-card deal-in', danger && 'lk-danger')}
                    style={{ animationDelay: `${Math.min(i, 13) * 32}ms` }}
                  />
                </div>
              );
            })}
          </div>
          {state.phase === 'passing' && (
            <p className="lk-note">
              ورق الليخة: Q♠ ١٣ · 10♦ ١٠ · كل كبة ١ — {passPicked.map((id) => dangerLabelForId(id)).filter(Boolean).join(' · ') || ' '}
            </p>
          )}
        </div>
      </footer>

      {state.phase === 'dealEnd' && state.dealSummary && !game.collecting && (
        <Modal
          open
          kicker={`الجولة ${state.dealSummary.deal}`}
          title="نتيجة الجولة"
          tone={state.dealSummary.teamDealPoints[0] < state.dealSummary.teamDealPoints[1] ? 'good' : state.dealSummary.teamDealPoints[0] > state.dealSummary.teamDealPoints[1] ? 'bad' : undefined}
          wide
        >
          <DealSummaryBody state={state} summary={state.dealSummary} onNext={() => game.nextDeal()} />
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
              <em className={scoreTone(totals[0])}>{totals[0]}</em>
            </div>
            <div className={cx('trix-stand-row', state.winnerTeam === 1 && 'trix-stand-top')}>
              <span className="trix-stand-place">2</span>
              <b>الخصم ({nm(1)} و{nm(3)})</b>
              <em className={scoreTone(totals[1])}>{totals[1]}</em>
            </div>
            <div className="est-individual">
              {[0, 1, 2, 3].map((s) => (
                <span key={s} className={cx('pill', 'pill-score', scoreTone(state.seatScores[s]))}>
                  {s === 0 ? 'أنت' : nm(s as Seat)} {state.seatScores[s]}
                </span>
              ))}
            </div>
          </div>
          <p className="modal-sub">
            {state.tie
              ? 'المجموع متساوي — ما في فايز.'
              : `الفريق اللي وصل لاعب من لاعبيه ${state.variant.targetScore} خسر. جائزة تجريبية: ${state.winnerTeam === 0 ? '+40 دينار و +60 XP' : '+10 دنانير و +20 XP'}`}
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

function passedToLabel(seat: Seat, names: Partial<Record<Seat, string>>): string {
  return seat === 0 ? '' : ` إلى ${seatLabel(seat, names)}`;
}

function dangerLabelForId(id: string): string {
  let c: Card;
  try {
    c = parseCard(id);
  } catch {
    return '';
  }
  const label = `${c.rank === 14 ? 'A' : c.rank === 13 ? 'K' : c.rank === 12 ? 'Q' : c.rank === 11 ? 'J' : c.rank}${SUIT_GLYPH[c.suit]}`;
  const t = dangerText(c);
  return t ? `${label} (${t})` : label;
}
