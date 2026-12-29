import { Room, Client } from 'colyseus';
import { JokernaRoomState, SeatState } from '../room-state.ts';
import {
  applyEstimationAction,
  createEstimationGame,
  ESTIMATION_VARIANTS,
  estimationBotAction,
  getEstimationVariant,
  legalEstimationBids,
  legalEstimationPlays,
  legalEstimates,
  nextEstSeat,
  teamTotals,
  type EstimationAction,
  type EstimationState,
  type EstimationTrump,
  type Seat,
} from '@jokerna/shared';

export interface EstimationJoinOptions {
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
 * Authoritative Estimation room: the server owns the whole EstimationState,
 * validates every action with the shared engine, and sends each player a filtered view.
 */
export class EstimationRoom extends Room<{ state: JokernaRoomState }> {
  override maxClients = 4;
  private game: EstimationState | null = null;
  private seatOf = new Map<string, Seat>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private botSeats = new Set<Seat>();

  override onCreate(options: EstimationJoinOptions = {}) {
    this.state = new JokernaRoomState();
    const variantId = options.variant && ESTIMATION_VARIANTS[options.variant] ? options.variant : 'teams30';
    this.state.variantId = variantId;
    this.state.roomPhase = 'lobby';
    this.autoDispose = true;

    this.onMessage('start', (client) => {
      if (this.state.roomPhase !== 'lobby') return;
      if (this.seatOf.get(client.sessionId) !== 0) return;
      this.startGame(options);
    });

    this.onMessage('action', (client, action: EstimationAction) => {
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

  override onJoin(client: Client, options: EstimationJoinOptions = {}) {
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

  private fillBotsAndStart(options: EstimationJoinOptions) {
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

  private startGame(options: EstimationJoinOptions) {
    const variant = ESTIMATION_VARIANTS[this.state.variantId] ?? getEstimationVariant('teams30');
    const seed = options.seed ?? `${this.roomId}-${Date.now()}`;
    this.game = createEstimationGame({ seed, variant });
    this.state.startedAt = Date.now();
    this.syncMeta();
    this.broadcastViews();
    this.scheduleBots();
  }

  private handleAction(seat: Seat, action: EstimationAction) {
    if (!this.game) return;
    if (this.botSeats.has(seat)) return;
    let next: EstimationState;
    try {
      switch (action.type) {
        case 'bid':
        case 'pass':
        case 'dashCoul':
        case 'estimate':
        case 'play':
          next = applyEstimationAction(this.game, { ...action, seat }).state;
          break;
        case 'nextDeal':
          if (this.game.phase !== 'roundEnd') return;
          if (seat !== 0) return; // host only
          next = applyEstimationAction(this.game, { type: 'nextDeal' }).state;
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
    if (game.phase === 'roundEnd') {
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
      if (this.game.phase === 'roundEnd') {
        this.game = applyEstimationAction(this.game, { type: 'nextDeal' }).state;
      } else {
        const action = estimationBotAction(this.game, this.game.turn);
        if (!action) return;
        this.game = applyEstimationAction(this.game, action).state;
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
    this.state.kingdom = 0;
    this.state.round = this.game.deal;
    const teams = teamTotals(this.game);
    this.state.scoresJson = JSON.stringify(this.game.variant.teams ? teams : this.game.scores);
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
    client.send('state', estimationViewFor(this.game, seat));
  }
}

/** Player-safe snapshot: own hand only, plus what is legal right now. */
export function estimationViewFor(game: EstimationState, seat: Seat) {
  const hands = game.hands.map((h, i) => (i === seat ? h.slice() : []));
  const handCounts = game.hands.map((h) => h.length);
  const yourTurn =
    game.turn === seat && (game.phase === 'bidding' || game.phase === 'estimating' || game.phase === 'playing');
  return {
    seat,
    state: { ...game, hands, rng: { s: 0 } },
    handCounts,
    yourTurn,
    legal: yourTurn
      ? {
          bids: game.phase === 'bidding' ? (legalEstimationBids(game) as { tricks: number; trump: EstimationTrump }[]) : [],
          estimates: game.phase === 'estimating' ? legalEstimates(game, seat) : [],
          cards: game.phase === 'playing' ? legalEstimationPlays(game, seat).map((c) => `${c.suit}${c.rank}`) : [],
          canDash:
            game.phase === 'bidding' &&
            game.variant.allowDashCoul &&
            game.highest === null &&
            game.passesSinceBid === 0 &&
            game.dashSeats.length < 2,
        }
      : { bids: [], estimates: [], cards: [], canDash: false },
    nextSeat: nextEstSeat(seat),
  };
}
