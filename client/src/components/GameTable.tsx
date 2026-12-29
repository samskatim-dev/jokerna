import { useEffect, useMemo, useRef } from 'react';
import {
  cardId,
  legalBids,
  legalCards,
  legalTrumps,
  sortHand,
  type Seat,
  type TarneebState,
} from '@shared/index.ts';
import type { TarneebGame } from '../game/useTarneebGame.ts';
import { CardView } from './CardView.tsx';
import { GameOverModal, RoundSummaryModal, TrumpPickerModal } from './Modals.tsx';
import { SEAT_NAMES, statusLine, trumpLabel } from '../lib/format.ts';
import { sfx } from '../lib/sfx.ts';

function isActivePhase(state: TarneebState): boolean {
  return state.phase === 'bidding' || state.phase === 'trump' || state.phase === 'playing';
}

function lastBidOf(state: TarneebState, seat: Seat): number | 'pass' | null {
  for (let i = state.bids.length - 1; i >= 0; i--) {
    if (state.bids[i].seat === seat) return state.bids[i].value;
  }
  return null;
}

function SeatBadge({
  state,
  seat,
  className,
}: {
  state: TarneebState;
  seat: Seat;
  className: string;
}) {
  const active = isActivePhase(state);
  const isTurn = active && state.turn === seat;
  const bid = lastBidOf(state, seat);
  const showBid = bid !== null;
  const role = seat === 0 ? 'أنت' : seat === 2 ? 'شريكك' : 'خصم';
  const isDeclarer = state.declarer === seat;
  return (
    <div className={`seat-badge ${className} ${isTurn ? 'seat-turn' : ''} ${seat === 0 ? 'seat-you' : ''}`}>
      <div className={`avatar ${seat === 0 ? 'avatar-you' : seat === 2 ? 'avatar-partner' : 'avatar-opp'}`}>
        {seat === 0 ? 'أ' : SEAT_NAMES[seat].slice(0, 1)}
      </div>
      <div className="seat-info">
        <span className="seat-name">{SEAT_NAMES[seat]}</span>
        <span className="seat-role">{role}</span>
      </div>
      <div className="seat-badges">
        {showBid && (
          <span className={`bid-badge ${bid === 'pass' ? 'bid-pass' : 'bid-value'}`}>
            {bid === 'pass' ? 'بسّ' : `نادى ${bid}`}
          </span>
        )}
        {isDeclarer && state.trump && (
          <span className="declarer-badge">الحكم {trumpLabel(state.trump)}</span>
        )}
        {state.phase === 'playing' && (
          <span className="tricks-badge">{state.tricksWon[seat]} أكلات</span>
        )}
      </div>
      {state.phase !== 'playing' && seat !== 0 && (
        <div className="seat-cards-left">{state.hands[seat].length} ورقة</div>
      )}
    </div>
  );
}

export function GameTable({ game }: { game: TarneebGame }) {
  const { state } = game;
  const prevSummary = useRef<string>('');

  useEffect(() => {
    if (!state?.roundSummary) return;
    const s = state.roundSummary;
    const key = `${state.round}-${s.totals[0]}-${s.totals[1]}`;
    if (prevSummary.current === key) return;
    prevSummary.current = key;
    if (s.scored[0] > s.scored[1]) sfx.win();
    else sfx.lose();
  }, [state]);

  const sortedHand = useMemo(() => {
    if (!state) return [];
    const trumpSuit = state.trump && state.trump !== 'NT' ? state.trump : null;
    return sortHand(state.hands[0], trumpSuit);
  }, [state]);

  const legalCardIds = useMemo(() => {
    if (!state || state.phase !== 'playing' || state.turn !== 0) return null;
    return new Set(legalCards(state, 0).map(cardId));
  }, [state]);

  if (!state) return null;

  const active = isActivePhase(state);
  const yourTurn = active && state.turn === 0;
  const trumpSuit = state.trump && state.trump !== 'NT' ? state.trump : null;
  const bids = state.phase === 'bidding' && state.turn === 0 ? legalBids(state) : [];
  const trumps = state.phase === 'trump' && state.turn === 0 ? legalTrumps(state) : [];
  const youHaveHighestBid = state.phase === 'bidding' && state.highestBidder === 0;

  return (
    <div className="table-screen">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={game.quit} aria-label="رجوع للرئيسية">
          ‹
        </button>
        <div className="topbar-title">
          <b>طرنيب</b>
          <span className="muted">جولة {state.round}</span>
        </div>
        <div className="score-pills">
          <div className="score-pill score-us">
            <span>فريقنا</span>
            <b>{state.teamScores[0]}</b>
          </div>
          <div className="score-pill score-them">
            <span>الخصم</span>
            <b>{state.teamScores[1]}</b>
          </div>
          <div className="score-target">حتى {state.variant.targetScore}</div>
        </div>
      </header>

      <div className={`status-line ${yourTurn ? 'status-your-turn' : ''}`}>{statusLine(state)}</div>

      <main className="felt">
        <div className="felt-glow" aria-hidden="true" />
        <SeatBadge state={state} seat={2} className="seat-top" />
        <SeatBadge state={state} seat={1} className="seat-left" />
        <SeatBadge state={state} seat={3} className="seat-right" />

        <div className="trick-board">
          {state.trump && (
            <div className="trump-chip">
              الحكم: <b>{trumpLabel(state.trump)}</b>
            </div>
          )}
          {state.trick.map(({ seat, card }) => (
            <div key={`${seat}-${cardId(card)}`} className={`trick-slot trick-pos-${seat}`}>
              <CardView card={card} small isTrump={!!trumpSuit && card.suit === trumpSuit} />
            </div>
          ))}
          {state.trick.length === 0 && state.phase === 'playing' && state.lastTrick && (
            <div className="trick-note">
              الكبّوس الأخير لـ <b>{SEAT_NAMES[state.lastTrick.winner]}</b>
            </div>
          )}
          {state.phase === 'bidding' && state.highestBid > 0 && state.trick.length === 0 && (
            <div className="trick-note">
              أعلى مزايدة: <b>{state.highestBid}</b> لـ <b>{SEAT_NAMES[state.highestBidder as Seat]}</b>
            </div>
          )}
          {state.phase === 'trump' && state.turn !== 0 && (
            <div className="trick-note">{SEAT_NAMES[state.turn]} يختار الحكم…</div>
          )}
        </div>
      </main>

      <footer className="bottom-area">
        {state.phase === 'bidding' && state.turn === 0 && (
          <div className="bidding-bar" role="group" aria-label="المزايدة">
            <button
              type="button"
              className="bid-btn bid-pass-btn"
              onClick={() => {
                sfx.bid();
                game.humanBid('pass');
              }}
            >
              بسّ
            </button>
            <div className="bid-options">
              {bids.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="bid-btn"
                  onClick={() => {
                    sfx.bid();
                    game.humanBid(n);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        {state.phase === 'bidding' && state.turn !== 0 && (
          <div className="waiting-bar">استنى دورك…</div>
        )}

        <div className="hand-wrap">
          <div className="hand-label">
            <span>أوراقك ({state.hands[0].length})</span>
            {youHaveHighestBid && state.phase === 'bidding' && (
              <span className="tip">إنت الأعلى — إذا بسّ الكل بتصير الحكم</span>
            )}
            {state.trump && state.phase === 'playing' && <span className="tip">الحكم: {trumpLabel(state.trump)}</span>}
          </div>
          <div className="hand" role="group" aria-label="أوراقك">
            {sortedHand.map((card) => {
              const id = cardId(card);
              const canPlay = legalCardIds ? legalCardIds.has(id) : false;
              const dim = state.phase === 'playing' && state.turn === 0 && !!legalCardIds && !canPlay;
              return (
                <CardView
                  key={id}
                  card={card}
                  isTrump={!!trumpSuit && card.suit === trumpSuit}
                  playable={canPlay}
                  dim={dim}
                  onClick={
                    canPlay
                      ? () => {
                          sfx.card();
                          game.humanPlay(id);
                        }
                      : undefined
                  }
                  className="hand-card"
                />
              );
            })}
          </div>
        </div>
      </footer>

      {state.phase === 'trump' && state.turn === 0 && (
        <TrumpPickerModal
          trumps={trumps}
          onPick={(t) => {
            sfx.bid();
            game.humanTrump(t);
          }}
        />
      )}

      {state.phase === 'roundEnd' && state.roundSummary && (
        <RoundSummaryModal
          summary={state.roundSummary}
          target={state.variant.targetScore}
          onNext={() => {
            sfx.card();
            game.nextRound();
          }}
        />
      )}

      {state.phase === 'gameEnd' && (
        <GameOverModal state={state} onRestart={() => game.start(game.variantId)} onHome={game.quit} />
      )}
    </div>
  );
}
