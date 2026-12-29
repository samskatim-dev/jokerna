import type { CSSProperties, ReactNode } from 'react';
import type { Card, Suit } from '@shared/index.ts';
import { cardId, isRedSuit, rankLabel, SUIT_NAME_AR } from '@shared/index.ts';

interface CardViewProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  dim?: boolean;
  playable?: boolean;
  isTrump?: boolean;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
  style?: CSSProperties;
}

const GLYPH: Record<Suit, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };

/** مواضع النقاط على شبكة ٣ أعمدة × ٥ صفوف (عمود، صف) — البداية من ٠. */
const PIPS: Record<number, [number, number][]> = {
  2: [[1, 1], [1, 3]],
  3: [[1, 0], [1, 2], [1, 4]],
  4: [[0, 0], [2, 0], [0, 4], [2, 4]],
  5: [[0, 0], [2, 0], [1, 2], [0, 4], [2, 4]],
  6: [[0, 0], [2, 0], [0, 2], [2, 2], [0, 4], [2, 4]],
  7: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [0, 4], [2, 4]],
  8: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [1, 3], [0, 4], [2, 4]],
  9: [[0, 0], [2, 0], [0, 1], [2, 1], [1, 2], [0, 3], [2, 3], [0, 4], [2, 4]],
  10: [[0, 0], [2, 0], [1, 1], [0, 1], [2, 1], [0, 3], [2, 3], [1, 3], [0, 4], [2, 4]],
};

const FACE_LETTER: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K' };

export function CardView({
  card,
  faceDown = false,
  size = 'md',
  dim = false,
  playable = false,
  isTrump = false,
  selected = false,
  onClick,
  className = '',
  style,
}: CardViewProps) {
  const cls = [
    'card',
    `card-${size}`,
    faceDown || !card ? 'card-back' : '',
    dim ? 'card-dim' : '',
    playable ? 'card-playable' : '',
    isTrump ? 'card-trump' : '',
    selected ? 'card-selected' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (faceDown || !card) {
    const inner = (
      <span className="card-back-face" aria-hidden="true">
        <span className="card-back-emblem">J</span>
      </span>
    );
    return onClick ? (
      <button type="button" className={cls} style={style} onClick={onClick} aria-label="ورقة مقلوبة">
        {inner}
      </button>
    ) : (
      <div className={cls} style={style} aria-hidden="true">
        {inner}
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const glyph = GLYPH[card.suit];
  const letter = rankLabel(card.rank);
  const label = `${letter} ${SUIT_NAME_AR[card.suit]}`;
  const rank = card.rank;
  const pips = PIPS[rank];

  let body: ReactNode;
  if (rank === 14) {
    body = <span className="card-ace">{glyph}</span>;
  } else if (pips) {
    body = (
      <span className="card-pips">
        {pips.map(([c, r], i) => (
          <i key={i} style={{ gridColumn: c + 1, gridRow: r + 1 }}>
            {glyph}
          </i>
        ))}
      </span>
    );
  } else {
    body = (
      <span className="card-face">
        <b>{FACE_LETTER[rank]}</b>
        <i>{glyph}</i>
      </span>
    );
  }

  const inner = (
    <>
      <span className="card-corner card-corner-tl">
        <b>{letter}</b>
        <i>{glyph}</i>
      </span>
      <span className="card-center">{body}</span>
      <span className="card-corner card-corner-br">
        <b>{letter}</b>
        <i>{glyph}</i>
      </span>
    </>
  );

  const full = `${cls} ${red ? 'card-red' : 'card-black'}`;
  if (onClick) {
    return (
      <button
        type="button"
        className={full}
        style={style}
        onClick={onClick}
        disabled={dim}
        aria-label={label}
        data-card={cardId(card)}
      >
        {inner}
      </button>
    );
  }
  return (
    <div className={full} style={style} aria-label={label} data-card={cardId(card)}>
      {inner}
    </div>
  );
}
