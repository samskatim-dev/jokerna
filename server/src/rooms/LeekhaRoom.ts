import { Room, Client } from 'colyseus';
import { JokernaRoomState, SeatState } from '../room-state.ts';
import {
  applyLeekhaAction,
  createLeekhaGame,
  LEEKHA_VARIANTS,
  leekhaBotAction,
  leekhaTeamTotals,
  getLeekhaVariant,
  legalLeekhaPlays,
  nextLeekhaSeat,
  cardId,
  type LeekhaAction,
  type LeekhaState,
  type Seat,
} from '@jokerna/shared';

export interface LeekhaJoinOptions {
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
 * Authoritative Leekha room: the server owns the whole LeekhaState,
 * validates every action with the shared engine, and sends each player a filtered view
 * (own hand only; other players' passed cards are hidden).
 */
export class LeekhaRoom extends Room<{ state: JokernaRoomState }> {
  override maxClients = 4;
  private game: LeekhaState | null = null;
  private seatOf = new Map<string, Seat>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private botSeats = new Set<Seat>();

  override onCreate(options: LeekhaJoinOptions = {}) {
    this.state = new JokernaRoomState();
    const variantId = options.variant && LEEKHA_VARIANTS[options.variant] ? options.variant : 'target101';
    this.state.variantId = variantId;
    this.state.roomPhase = 'lobby';
    this.autoDispose = true;

    this.onMessage('start', (client) => {
      if (this.state.roomPhase !== 'lobby') return;
      if (this.seatOf.get(client.sessionId) !== 0) return;
      this.startGame(options);
    });

    this.onMessage('action', (client, action: LeekhaAction) => {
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

  override onJoin(client: Client, options: LeekhaJoinOptions = {}) {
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

  private fillBotsAndStart(options: LeekhaJoinOptions) {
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

  private startGame(options: LeekhaJoinOptions) {
    const variant = LEEKHA_VARIANTS[this.state.variantId] ?? getLeekhaVariant('target101');
    const seed = options.seed ?? `${this.roomId}-${Date.now()}`;
    this.game = createLeekhaGame({ seed, variant });
    this.state.startedAt = Date.now();
    this.syncMeta();
    this.broadcastViews();
    this.scheduleBots();
  }

  private handleAction(seat: Seat, action: LeekhaAction) {
    if (!this.game) return;
    if (this.botSeats.has(seat)) return;
    let next: LeekhaState;
    try {
      switch (action.type) {
        case 'pass':
        case 'play':
          next = applyLeekhaAction(this.game, { ...action, seat }).state;
          break;
        case 'nextDeal':
          if (this.game.phase !== 'dealEnd') return;
          if (seat !== 0) return; // host starts the next deal
          next = applyLeekhaAction(this.game, { type: 'nextDeal' }).state;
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
      // الملخص بينعرض للاعبين؛ إذا المقعد ٠ صار بوت منكمّل تلقائياً
      if (this.botSeats.has(0)) this.botTimer = setTimeout(() => this.botStep(), BOT_DELAY_MS);
      return;
    }
    if (this.botSeats.has(game.turn)) {
      this.botTimer = setTimeout(() => this.botStep(), BOT_DELAY_MS);
    }
  }

  private botStep() {
    this.botTimer = null;
    if (!this.game) return;
    try {
      if (this.game.phase === 'dealEnd') {
        this.game = applyLeekhaAction(this.game, { type: 'nextDeal' }).state;
      } else {
        const action = leekhaBotAction(this.game, this.game.turn);
        if (!action) return;
        this.game = applyLeekhaAction(this.game, action).state;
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
    this.state.scoresJson = JSON.stringify(leekhaTeamTotals(this.game));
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
    client.send('state', leekhaViewFor(this.game, seat));
  }
}

/** Player-safe snapshot: own hand only, own passed cards only, plus what is legal right now. */
export function leekhaViewFor(game: LeekhaState, seat: Seat) {
  const hands = game.hands.map((h, i) => (i === seat ? h.slice() : []));
  const handCounts = game.hands.map((h) => h.length);
  // أوراق التمرير: بس أوراق اللاعب نفسه؛ الباقي نعرف بس إذا مرّروا أو لا (بدون كشف الورق).
  const passes = game.passes.map((p, i) => (i === seat ? p : p === null ? null : []));
  const yourTurn = game.turn === seat && (game.phase === 'passing' || game.phase === 'playing');
  return {
    seat,
    state: { ...game, hands, passes, rng: { s: 0 } },
    handCounts,
    yourTurn,
    legal: {
      passCards: game.variant.passCards,
      canPass: yourTurn && game.phase === 'passing',
      cards: yourTurn && game.phase === 'playing' ? legalLeekhaPlays(game, seat).map(cardId) : [],
    },
    nextSeat: nextLeekhaSeat(seat),
  };
}
