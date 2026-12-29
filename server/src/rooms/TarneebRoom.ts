import { Room, Client } from 'colyseus';
import { JokernaRoomState, SeatState } from '../room-state.ts';
import {
  applyAction,
  createGame,
  getVariant,
  botAction,
  legalBids,
  legalCards,
  legalTrumps,
  nextSeat,
  VARIANTS,
  type Seat,
  type TarneebAction,
  type TarneebState,
} from '@jokerna/shared';

export interface JoinOptions {
  name?: string;
  userId?: string;
  variant?: string;
  seed?: string;
  /** Fill empty seats with bots and start immediately (single-player vs 3 bots). */
  withBots?: boolean;
}

const BOT_NAMES = ['فادي', 'سامر', 'رامي', 'ليلى', 'كرم'];
/** Delay between bot actions so humans can follow the table. */
const BOT_DELAY_MS = 850;

/**
 * Lobby fills seats 0..3. The room owns one authoritative TarneebState and
 * broadcasts a per-seat view (a player only ever receives their own hand).
 */
export class TarneebRoom extends Room<{ state: JokernaRoomState }> {
  override maxClients = 4;
  private game: TarneebState | null = null;
  private seatOf = new Map<string, Seat>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private botSeats = new Set<Seat>();

  override onCreate(options: JoinOptions = {}) {
    this.state = new JokernaRoomState();
    const variantId = options.variant && VARIANTS[options.variant] ? options.variant : 'classic';
    this.state.variantId = variantId;
    this.state.roomPhase = 'lobby';
    this.autoDispose = true;

    this.onMessage('start', (client) => {
      if (this.state.roomPhase !== 'lobby') return;
      // Only the host (first seated client) may start.
      if (this.seatOf.get(client.sessionId) !== 0) return;
      this.startGame(options);
    });

    this.onMessage('action', (client, action: TarneebAction) => {
      const seat = this.seatOf.get(client.sessionId);
      if (seat === undefined || !this.game) return;
      this.handleAction(seat, action);
    });

    this.onMessage('rematch', (client) => {
      if (this.seatOf.get(client.sessionId) !== 0) return;
      if (!this.game || (this.game.phase !== 'gameEnd' && this.game.phase !== 'roundEnd')) return;
      this.startGame({ ...options, seed: `${options.seed ?? 'room'}-${Date.now()}` });
    });
  }

  override onJoin(client: Client, options: JoinOptions = {}) {
    const seat = this.firstFreeSeat();
    if (seat === undefined) {
      client.leave(4000);
      return;
    }
    this.seatOf.set(client.sessionId, seat);
    const info = new SeatState();
    info.seat = seat;
    info.name = options.name?.slice(0, 24) || `لاعب ${seat + 1}`;
    info.userId = options.userId ?? '';
    info.connected = true;
    this.state.seats.set(client.sessionId, info);

    if (this.game) {
      this.sendView(client);
    } else if (options.withBots && seat === 0) {
      this.fillBotsAndStart(options);
    }
  }

  override onLeave(client: Client) {
    const seat = this.seatOf.get(client.sessionId);
    this.state.seats.delete(client.sessionId);
    this.seatOf.delete(client.sessionId);
    if (seat !== undefined) {
      // Hand the seat to a bot so the remaining humans can finish the game.
      this.convertSeatToBot(seat, `بوت ${BOT_NAMES[seat % BOT_NAMES.length]}`);
    }
  }

  override onDispose() {
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = null;
  }

  private firstFreeSeat(): Seat | undefined {
    for (const s of [0, 1, 2, 3] as Seat[]) {
      if (!this.usedSeats().has(s)) return s;
    }
    return undefined;
  }

  private usedSeats(): Set<Seat> {
    const used = new Set<Seat>(this.botSeats);
    for (const seat of this.seatOf.values()) used.add(seat);
    return used;
  }

  private convertSeatToBot(seat: Seat, name: string) {
    // Drop any client mapping for this seat (including a disconnected one).
    for (const [sid, s] of this.seatOf) {
      if (s === seat) {
        this.seatOf.delete(sid);
        this.state.seats.delete(sid);
      }
    }
    this.botSeats.add(seat);
    this.state.seats.set(
      `bot-${seat}`,
      Object.assign(new SeatState(), {
        seat,
        name,
        isBot: true,
        connected: true,
        userId: '',
      }),
    );
    this.scheduleBots();
  }

  private fillBotsAndStart(options: JoinOptions) {
    for (const seat of [1, 2, 3] as Seat[]) {
      if (!this.usedSeats().has(seat)) {
        this.botSeats.add(seat);
        this.state.seats.set(
          `bot-${seat}`,
          Object.assign(new SeatState(), {
            seat,
            name: `بوت ${BOT_NAMES[seat]}`,
            isBot: true,
            connected: true,
            userId: '',
          }),
        );
      }
    }
    this.startGame(options);
  }

  private startGame(options: JoinOptions) {
    const variant = VARIANTS[this.state.variantId] ?? getVariant('classic');
    const seed = options.seed ?? `${this.roomId}-${Date.now()}`;
    this.game = createGame({ seed, variant, dealer: 0 });
    this.state.roomPhase = this.game.phase;
    this.state.round = this.game.round;
    this.state.teamScoreA = 0;
    this.state.teamScoreB = 0;
    this.state.startedAt = Date.now();
    this.syncMeta();
    this.broadcastViews();
    this.scheduleBots();
  }

  private handleAction(seat: Seat, action: TarneebAction) {
    if (!this.game) return;
    if (this.botSeats.has(seat)) return;
    let next: TarneebState;
    try {
      if (action.type === 'bid' || action.type === 'chooseTrump' || action.type === 'play') {
        next = applyAction(this.game, { ...action, seat }).state;
      } else if (action.type === 'nextRound') {
        if (this.game.phase !== 'roundEnd') return;
        next = applyAction(this.game, { type: 'nextRound' }).state;
      } else {
        return;
      }
    } catch (err) {
      const code = (err as { code?: string }).code ?? 'invalid';
      const client = this.clientForSeat(seat);
      client?.send('error', { code, message: (err as Error).message });
      return;
    }
    this.game = next;
    this.syncMeta();
    this.broadcastViews();
    this.scheduleBots();
  }

  private scheduleBots() {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (!this.game) return;
    const game = this.game;
    if (game.phase === 'gameEnd') {
      this.state.roomPhase = 'gameEnd';
      return;
    }
    if (game.phase === 'roundEnd') {
      // Wait for the host to call nextRound (or auto-advance if all seats are bots).
      if ([0, 1, 2, 3].every((s) => this.botSeats.has(s as Seat))) {
        this.botTimer = setTimeout(() => this.botStep(), BOT_DELAY_MS);
      }
      return;
    }
    if (this.botSeats.has(game.turn)) {
      this.botTimer = setTimeout(() => this.botStep(), BOT_DELAY_MS);
    }
  }

  private botStep() {
    this.botTimer = null;
    if (!this.game) return;
    const seat = this.game.turn;
    if (this.game.phase === 'roundEnd') {
      this.game = applyAction(this.game, { type: 'nextRound' }).state;
    } else {
      const action = botAction(this.game, seat);
      if (!action) return;
      this.game = applyAction(this.game, action).state;
    }
    this.syncMeta();
    this.broadcastViews();
    this.scheduleBots();
  }

  private syncMeta() {
    if (!this.game) return;
    this.state.roomPhase = this.game.phase;
    this.state.round = this.game.round;
    this.state.teamScoreA = this.game.teamScores[0];
    this.state.teamScoreB = this.game.teamScores[1];
  }

  private clientForSeat(seat: Seat): Client | undefined {
    for (const client of this.clients) {
      if (this.seatOf.get(client.sessionId) === seat) return client;
    }
    return undefined;
  }

  /** Send each connected client the state filtered to their own hand. */
  private broadcastViews() {
    for (const client of this.clients) {
      const seat = this.seatOf.get(client.sessionId);
      if (seat === undefined) continue;
      this.sendView(client, seat);
    }
  }

  private sendView(client: Client, seatArg?: Seat) {
    if (!this.game) return;
    const seat = seatArg ?? this.seatOf.get(client.sessionId);
    if (seat === undefined) return;
    const view = viewFor(this.game, seat);
    client.send('state', view);
  }
}

/** Player-safe snapshot: own hand only, plus what is legal right now. */
export function viewFor(game: TarneebState, seat: Seat) {
  const hands = game.hands.map((h, i) => (i === seat ? h.slice() : []));
  const handCounts = game.hands.map((h) => h.length);
  const yourTurn =
    game.turn === seat && (game.phase === 'bidding' || game.phase === 'trump' || game.phase === 'playing');
  return {
    seat,
    state: { ...game, hands, rng: { s: 0 } },
    handCounts,
    yourTurn,
    legal: yourTurn
      ? {
          bids: game.phase === 'bidding' ? legalBids(game) : [],
          trumps: game.phase === 'trump' ? legalTrumps(game) : [],
          cards:
            game.phase === 'playing'
              ? legalCards(game, seat).map((c) => `${c.suit}${c.rank}`)
              : [],
        }
      : { bids: [], trumps: [], cards: [] },
    nextSeat: nextSeat(seat),
  };
}
