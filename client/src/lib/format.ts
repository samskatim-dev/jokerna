import type { Seat, Suit, TarneebState, Team, Trump } from '@shared/index.ts';

export const SUIT_NAMES: Record<Suit, string> = {
  s: 'بستوني',
  h: 'كبة',
  d: 'ديناري',
  c: 'سباتي',
};

export const SUIT_GLYPH: Record<Suit, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };

export const DEFAULT_SEAT_NAMES: Record<Seat, string> = {
  0: 'أنت',
  1: 'فادي',
  2: 'سامر',
  3: 'رامي',
};

export function trumpLabel(trump: Trump): string {
  if (trump === 'NT') return 'بلا حكم';
  return `${SUIT_NAMES[trump]} ${SUIT_GLYPH[trump]}`;
}

export function teamLabel(team: Team): string {
  return team === 0 ? 'فريقنا' : 'الخصم';
}

export function seatRole(seat: Seat): string {
  if (seat === 0) return 'أنت';
  if (seat === 2) return 'شريكك';
  return 'خصم';
}

export function seatLabel(seat: Seat, names?: Partial<Record<Seat, string>>): string {
  if (seat === 0) return 'أنت';
  return names?.[seat] ?? DEFAULT_SEAT_NAMES[seat];
}

export function statusLine(state: TarneebState, names?: Partial<Record<Seat, string>>): string {
  if (state.phase === 'bidding') {
    if (state.turn === 0) {
      return state.highestBid > 0
        ? `دورك — أعلى مزايدة ${state.highestBid} لـ${seatLabel(state.highestBidder as Seat, names)}`
        : 'دورك — نادي أو بسّ';
    }
    return `دور ${seatLabel(state.turn, names)} بالمزايدة…`;
  }
  if (state.phase === 'trump') {
    return state.turn === 0 ? 'اختر الحكم' : `${seatLabel(state.turn, names)} يختار الحكم…`;
  }
  if (state.phase === 'playing') {
    if (state.turn === 0) return 'دورك — العب ورقة';
    return `دور ${seatLabel(state.turn, names)}…`;
  }
  if (state.phase === 'roundEnd') return 'انتهت الجولة';
  return 'انتهت اللعبة';
}

/** "07:42" style mm:ss */
export function mmss(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diff = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (diff < 60) return 'الآن';
  if (diff < 3600) return `قبل ${Math.floor(diff / 60)} د`;
  if (diff < 86400) return `قبل ${Math.floor(diff / 3600)} س`;
  return `قبل ${Math.floor(diff / 86400)} ي`;
}
