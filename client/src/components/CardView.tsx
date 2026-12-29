import type { Card, Suit } from '@shared/index.ts';
import { rankLabel, isRedSuit, SUIT_SYMBOL, cardId } from '@shared/index.ts';

interface CardViewProps {
  card?: Card;
  faceDown?: boolean;
  small?: boolean;
  dim?: boolean;
  playable?: boolean;
  isTrump?: boolean;
  onClick?: () => void;
  className?: string;
}

export function CardView({
  card,
  faceDown = false,
  small = false,
  dim = false,
  playable = false,
  isTrump = false,
  onClick,
  className = '',
}: CardViewProps) {
  const classes = [
    'card',
    small ? 'card-sm' : '',
    faceDown ? 'card-back' : '',
    dim ? 'card-dim' : '',
    playable ? 'card-playable' : '',
    isTrump ? 'card-trump' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (faceDown || !card) {
    return (
      <div className={classes} aria-hidden="true">
        <div className="card-back-pattern" />
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const label = `${rankLabel(card.rank)} ${card.suit === 's' ? 'بستوني' : card.suit === 'h' ? 'كبة' : card.suit === 'd' ? 'ديناري' : 'سباتي'}`;

  if (onClick) {
    return (
      <button
        type="button"
        className={classes + (red ? ' card-red' : ' card-black')}
        onClick={onClick}
        disabled={dim}
        aria-label={label}
        data-card={cardId(card)}
      >
        <span className="card-rank">{rankLabel(card.rank)}</span>
        <span className="card-suit-big">{SUIT_SYMBOL[card.suit as Suit]}</span>
        <span className="card-suit-small">{SUIT_SYMBOL[card.suit as Suit]}</span>
      </button>
    );
  }

  return (
    <div className={classes + (red ? ' card-red' : ' card-black')} aria-label={label} data-card={cardId(card)}>
      <span className="card-rank">{rankLabel(card.rank)}</span>
      <span className="card-suit-big">{SUIT_SYMBOL[card.suit as Suit]}</span>
      <span className="card-suit-small">{SUIT_SYMBOL[card.suit as Suit]}</span>
    </div>
  );
}
