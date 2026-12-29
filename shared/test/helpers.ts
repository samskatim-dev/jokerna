// Re-exports for tests plus test-only state helpers.
export * from '../src/index.ts';
import type { Card, Seat, TarneebState } from '../src/index.ts';

/** Replace hands using compact ids like 's14'. Test-only helper. */
export function writeHands(state: TarneebState, hands: Record<number, string[]>): TarneebState {
  const copy: TarneebState = structuredClone(state);
  for (const key of Object.keys(hands)) {
    const seat = Number(key) as Seat;
    copy.hands[seat] = hands[seat].map((id) => ({ suit: id[0] as Card['suit'], rank: Number(id.slice(1)) }));
  }
  return copy;
}
