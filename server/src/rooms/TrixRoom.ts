import { Room, Client } from 'colyseus';
import { JokernaRoomState, SeatState } from '../room-state.ts';
import {
  applyTrixAction,
  createTrixGame,
  doublableCards,
  getTrixVariant,
  legalContracts,
  legalPlays,
  mustPass,
  nextTrixSeat,
  trixBotAction,
  TRIX_VARIANTS,
  type Seat,
  type TrixAction,
  type TrixState,
} from '@jokerna/shared';

export interface TrixJoinOptions {
  name?: string;
  userId?: string;
  variant?: string;
  seed?: string;
  /** Fill empty seats with bots and start immediately. */
  withBots?: boolean;
}

const BOT_NAMES = ['فادي', 'سامر', 'رامي', 'ليلى', 'كرم'];
const BOT_DELAY_MS = 800;

/**
 * Authoritative Trix room: the server owns the whole TrixState, validates every
 * action with the shared engine, and sends each player a filtered view (own hand only).
 */
export class TrixRoom extends Room<{ state: JokernaRoomState }> {
  override maxClients = 4;
  private game: TrixState | null = null;
  private seatOf = new Map<string, Seat>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private botSeats = new Set<Seat>();

  override onCreate(options: TrixJoinOptions = {}) {
    this.state = new JokernaRoomState();
    const variantId = options.variant && TRIX_VARIANTS[options.variant] ? options.variant : 'classic';
    this.state.variantId = variantId;
    this.state.roomPhase = 'lobby';
    this.autoDispose = true;

    this.onMessage('start', (client) => {
      if (this.state.roomPhase !== 'lobby') return;
      if (this.seatOf.get(client.sessionId) !== 0) return;
      this.startGame(options);
    });

    this.onMessage('action', (client, action: TrixAction) => {
      const seat = this.seatOf.get(client.sessionId);
      if (seat === undefined || !this.game) return;
      this.handleAction(seat, action);
    });

    this.onMessage('rematch', (client) => {
      if (this.seatOf.get(client.sessionId) !== 0) return;
      if (!this.game || this.game.phase !== 'gameEnd') return;
      this.startGame({ ...options, seed: `${options.seed ?? 'room'}-${Date.now()}` });
    });
  }

  override onJoin(client: Client, options: TrixJoinOptions = {}) {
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
      this.sendView(client, seat);
    } else if (options.withBots && seat === 0) {
      this.fillBotsAndStart(options);
    }
  }

  override onLeave(client: Client) {
    const seat = this.seatOf.get(client.sessionId);
    this.state.seats.delete(client.sessionId);
    this.seatOf.delete(client.sessionId);
    if (seat !== undefined) {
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
    for (const [sid, s] of this.seatOf) {
      if (s === seat) {
        this.seatOf.delete(sid);
        this.state.seats.delete(sid);
      }
    }
    this.botSeats.add(seat);
    this.state.seats.set(`bot-${seat}`, Object.assign(new SeatState(), {
      seat,
      name,
      isBot: true,
      connected: true,
      userId: '',
    }));
    this.scheduleBots();
  }

  private fillBotsAndStart(options: TrixJoinOptions) {
    for (const seat of [1, 2, 3] as Seat[]) {
      if (!this.usedSeats().has(seat)) {
        this.botSeats.add(seat);
        this.state.seats.set(`bot-${seat}`, Object.assign(new SeatState(), {
          seat,
          name: `بوت ${BOT_NAMES[seat]}`,
          isBot: true,
          connected: true,
          userId: '',
        }));
      }
    }
    this.startGame(options);
  }

  private startGame(options: TrixJoinOptions) {
    const variant = TRIX_VARIANTS[this.state.variantId] ?? getTrixVariant('classic');
    const seed = options.seed ?? `${this.roomId}-${Date.now()}`;
    this.game = createTrixGame({ seed, variant });
    this.state.startedAt = Date.now();
    this.syncMeta();
    this.broadcastViews();
    this.scheduleBots();
  }

  private handleAction(seat: Seat, action: TrixAction) {
    if (!this.game) return;
    if (this.botSeats.has(seat)) return;
    let next: TrixState;
    try {
      switch (action.type) {
        case 'chooseContract':
        case 'decideDouble':
        case 'play':
        case 'pass':
          next = applyTrixAction(this.game, { ...action, seat }).state;
          break;
        case 'nextDeal':
          if (this.game.phase !== 'dealEnd') return;
          if (seat !== 0) return; // host only
          next = applyTrixAction(this.game, { type: 'nextDeal' }).state;
          break;
        default:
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
    if (game.phase === 'dealEnd') {
      // No seat owns "nextDeal" in a full bot table: advance automatically.
      if ([0, 1, 2, 3].every((s) => this.botSeats.has(s as Seat))) {
        this.botTimer = setTimeout(() => this.botStep(), BOT_DELAY_MS);
      }
      return;
    }
    if (game.turn !== undefined && this.botSeats.has(game.turn)) {
      this.botTimer = setTimeout(() => this.botStep(), BOT_DELAY_MS);
    }
  }

  private botStep() {
    this.botTimer = null;
    if (!this.game) return;
    try {
      if (this.game.phase === 'dealEnd') {
        this.game = applyTrixAction(this.game, { type: 'nextDeal' }).state;
      } else {
        const action = trixBotAction(this.game, this.game.turn);
        if (!action) return;
        this.game = applyTrixAction(this.game, action).state;
      }
    } catch {
      return;
    }
    this.syncMeta();
    this.broadcastViews();
    this.scheduleBots();
  }

  private syncMeta() {
    if (!this.game) return;
    this.state.roomPhase = this.game.phase;
    this.state.deal = this.game.deal;
    this.state.kingdom = this.game.kingdom;
    this.state.scoresJson = JSON.stringify(this.game.scores);
    this.state.round = this.game.deal;
  }

  private clientForSeat(seat: Seat): Client | undefined {
    for (const client of this.clients) {
      if (this.seatOf.get(client.sessionId) === seat) return client;
    }
    return undefined;
  }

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
    client.send('state', trixViewFor(this.game, seat));
  }
}

/** Player-safe snapshot: own hand only, plus what is legal right now. */
export function trixViewFor(game: TrixState, seat: Seat) {
  const hands = game.hands.map((h, i) => (i === seat ? h.slice() : []));
  const handCounts = game.hands.map((h) => h.length);
  const yourTurn =
    game.turn === seat && (game.phase === 'choosing' || game.phase === 'doubling' || game.phase === 'playing');
  return {
    seat,
    state: { ...game, hands, rng: { s: 0 } },
    handCounts,
    yourTurn,
    legal: yourTurn
      ? {
          contracts: game.phase === 'choosing' && seat === game.king ? legalContracts(game) : [],
          doubles: game.phase === 'doubling' ? doublableCards(game, seat).map((c) => `${c.suit}${c.rank}`) : [],
          cards: game.phase === 'playing' ? legalPlays(game, seat).map((c) => `${c.suit}${c.rank}`) : [],
          canPass: game.phase === 'playing' && mustPass(game, seat),
        }
      : { contracts: [], doubles: [], cards: [], canPass: false },
    nextSeat: nextTrixSeat(seat),
  };
}
