import type { RoundSummary, TarneebState, Trump } from '@shared/index.ts';
import { SUIT_GLYPH, SUIT_NAMES, SEAT_NAMES, teamLabel, trumpLabel } from '../lib/format.ts';
import { CardView } from './CardView.tsx';

interface SummaryProps {
  summary: RoundSummary;
  target: number;
  onNext: () => void;
}

export function RoundSummaryModal({ summary, target, onNext }: SummaryProps) {
  const weDeclared = summary.declarerTeam === 0;
  const madeText = summary.made
    ? `نجح الطلب: ${teamLabel(summary.declarerTeam)} أخدوا ${summary.teamTricks[summary.declarerTeam]} أكلات`
    : `فشل الطلب: ${teamLabel(summary.declarerTeam)} أخدوا ${summary.teamTricks[summary.declarerTeam]} أكلات بس`;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="نتيجة الجولة">
      <div className="modal-card">
        <div className="modal-kicker">نتيجة الجولة {summary.round}</div>
        <h2 className={`modal-title ${summary.made ? (weDeclared ? 'good' : 'bad') : weDeclared ? 'bad' : 'good'}`}>
          {madeText}
        </h2>
        <div className="summary-grid">
          <div>
            <span>المعلن</span>
            <b>
              {summary.declarer === 0 ? 'أنت' : SEAT_NAMES[summary.declarer]} — {teamLabel(summary.declarerTeam)}
            </b>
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
            <b>
              فريقنا {summary.teamTricks[0]} — الخصم {summary.teamTricks[1]}
            </b>
          </div>
          <div>
            <span>نقاط الجولة</span>
            <b>
              فريقنا +{summary.scored[0]} — الخصم +{summary.scored[1]}
            </b>
          </div>
          <div>
            <span>المجموع (حتى {target})</span>
            <b>
              فريقنا {summary.totals[0]} — الخصم {summary.totals[1]}
            </b>
          </div>
        </div>
        <button type="button" className="btn btn-gold" onClick={onNext}>
          الجولة التالية
        </button>
      </div>
    </div>
  );
}

interface GameOverProps {
  state: TarneebState;
  onRestart: () => void;
  onHome: () => void;
}

export function GameOverModal({ state, onRestart, onHome }: GameOverProps) {
  const winner = state.winnerTeam;
  const weWon = winner === 0;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="نهاية اللعبة">
      <div className="modal-card">
        <div className="modal-kicker">نهاية اللعبة — {state.history.length} جولات</div>
        <h2 className={`modal-title ${weWon ? 'good' : 'bad'}`}>{weWon ? 'فزتوا يا بطل!' : 'الخصم ربح هالمرة'}</h2>
        <div className="final-score">
          <div className={weWon ? 'final-us win' : 'final-us'}>
            <span>فريقنا</span>
            <b>{state.teamScores[0]}</b>
          </div>
          <div className="final-vs">—</div>
          <div className={!weWon ? 'final-them win' : 'final-them'}>
            <span>الخصم</span>
            <b>{state.teamScores[1]}</b>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-gold" onClick={onRestart}>
            لعبة جديدة
          </button>
          <button type="button" className="btn btn-ghost" onClick={onHome}>
            الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
}

interface TrumpPickerProps {
  trumps: Trump[];
  onPick: (t: Trump) => void;
}

export function TrumpPickerModal({ trumps, onPick }: TrumpPickerProps) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="اختيار الحكم">
      <div className="modal-card">
        <div className="modal-kicker">فزت بالمزايدة</div>
        <h2 className="modal-title">اختر الحكم</h2>
        <p className="modal-sub">الحكم بيغلب كل الألوان التانية. اختر اللون الأطول والأقوى عندك.</p>
        <div className="trump-grid">
          {trumps.map((t) => {
            if (t === 'NT') {
              return (
                <button key={t} type="button" className="trump-btn trump-nt" onClick={() => onPick(t)}>
                  <span className="trump-glyph">✦</span>
                  <span>بلا حكم</span>
                </button>
              );
            }
            const red = t === 'h' || t === 'd';
            return (
              <button
                key={t}
                type="button"
                className={`trump-btn ${red ? 'trump-red' : 'trump-black'}`}
                onClick={() => onPick(t)}
              >
                <span className="trump-glyph">{SUIT_GLYPH[t]}</span>
                <span>{SUIT_NAMES[t]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Small card row used in the home screen rules preview. */
export function MiniHand() {
  return (
    <div className="mini-hand" aria-hidden="true">
      <CardView card={{ suit: 's', rank: 14 }} small />
      <CardView card={{ suit: 'h', rank: 13 }} small />
      <CardView card={{ suit: 'd', rank: 12 }} small />
      <CardView card={{ suit: 'c', rank: 11 }} small />
    </div>
  );
}
