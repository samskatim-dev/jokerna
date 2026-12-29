import type { Seat, Suit, TarneebState, Team, Trump } from '@shared/index.ts';

export const SUIT_NAMES: Record<Suit, string> = {
  s: 'بستوني',
  h: 'كبة',
  d: 'ديناري',
  c: 'سباتي',
};

export const SUIT_GLYPH: Record<Suit, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };

export const SEAT_NAMES: Record<Seat, string> = {
  0: 'أنت',
  1: 'فادي',
  2: 'سامر',
  3: 'رامي',
};

export const SEAT_ROLES: Record<Seat, string> = {
  0: 'أنت',
  1: 'خصم',
  2: 'شريكك',
  3: 'خصم',
};

export function trumpLabel(trump: Trump): string {
  if (trump === 'NT') return 'بلا حكم';
  return `${SUIT_NAMES[trump]} ${SUIT_GLYPH[trump]}`;
}

export function teamLabel(team: Team): string {
  return team === 0 ? 'فريقنا' : 'الخصم';
}

export function seatName(state: TarneebState, seat: Seat): string {
  if (seat === 0) return 'أنت';
  if (state.declarer === seat) return `${SEAT_NAMES[seat]} (الحكم)`;
  return SEAT_NAMES[seat];
}

/** The message shown above the table describing what is happening. */
export function statusLine(state: TarneebState): string {
  if (state.phase === 'bidding') {
    if (state.turn === 0) {
      return state.highestBid > 0
        ? `دورك — أعلى مزايدة ${state.highestBid} لـ${SEAT_NAMES[state.highestBidder as Seat]}`
        : 'دورك — نادي أو بسّ';
    }
    return `دور ${SEAT_NAMES[state.turn]} بالمزايدة…`;
  }
  if (state.phase === 'trump') {
    return state.turn === 0 ? 'اختر الحكم' : `${SEAT_NAMES[state.turn]} يختار الحكم…`;
  }
  if (state.phase === 'playing') {
    if (state.turn === 0) return 'دورك — العب ورقة';
    return `دور ${SEAT_NAMES[state.turn]}…`;
  }
  return '';
}
