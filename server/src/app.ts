import { createEndpoint, createRouter, defineRoom, defineServer } from '@colyseus/core';
import { TarneebRoom } from './rooms/TarneebRoom.ts';
import { TrixRoom } from './rooms/TrixRoom.ts';
import { EstimationRoom } from './rooms/EstimationRoom.ts';
import { LeekhaRoom } from './rooms/LeekhaRoom.ts';
import { FourHundredRoom } from './rooms/FourHundredRoom.ts';
import { VARIANTS, TRIX_VARIANTS, ESTIMATION_VARIANTS, LEEKHA_VARIANTS, FOUR_HUNDRED_VARIANTS, SEATS } from '@jokerna/shared';

export const SERVICE_NAME = 'jokerna-server';
export const SERVICE_VERSION = '0.1.0';
const startedAt = Date.now();

export interface ServerOptions {
  /** Disable Colyseus playground/logs in production. */
  quiet?: boolean;
}

/**
 * Builds the JOKERNA game server: Express routes (health, variants, rooms
 * info) plus Colyseus matchmaking with the `tarneeb` room type.
 * Works both when hosted (Render/Fly/any Node host) and locally.
 */
export function createJokernaServer(opts: ServerOptions = {}) {
  const health = createEndpoint('/health', { method: 'GET' }, async () => ({
    ok: true,
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    now: new Date().toISOString(),
    games: Object.keys(VARIANTS),
    seats: SEATS.length,
  }));

  const variants = createEndpoint('/api/variants', { method: 'GET' }, async () => ({
    variants: Object.values(VARIANTS),
  }));

  const trixVariants = createEndpoint('/api/trix-variants', { method: 'GET' }, async () => ({
    variants: Object.values(TRIX_VARIANTS),
  }));

  const estimationVariants = createEndpoint('/api/estimation-variants', { method: 'GET' }, async () => ({
    variants: Object.values(ESTIMATION_VARIANTS),
  }));

  const leekhaVariants = createEndpoint('/api/leekha-variants', { method: 'GET' }, async () => ({
    variants: Object.values(LEEKHA_VARIANTS),
  }));

  const fourHundredVariants = createEndpoint('/api/fourhundred-variants', { method: 'GET' }, async () => ({
    variants: Object.values(FOUR_HUNDRED_VARIANTS),
  }));

  const gameServer = defineServer({
    greet: !opts.quiet,
    rooms: {
      tarneeb: defineRoom(TarneebRoom),
      trix: defineRoom(TrixRoom),
      estimation: defineRoom(EstimationRoom),
      leekha: defineRoom(LeekhaRoom),
      fourhundred: defineRoom(FourHundredRoom),
    },
    routes: createRouter({ health, variants, trixVariants, estimationVariants, leekhaVariants, fourHundredVariants }),
    express: (app) => {
      // CORS for the static GitHub Pages client.
      app.use((req, res, next) => {
        res.header('Access-Control-Allow-Origin', process.env.CORS_ORIGIN ?? '*');
        res.header('Access-Control-Allow-Headers', 'Content-Type');
        if (req.method === 'OPTIONS') {
          res.sendStatus(204);
          return;
        }
        next();
      });
      app.get('/', (_req, res) => {
        res.json({
          name: 'JOKERNA | جوكرنا API',
          health: '/health',
          variants: '/api/variants',
          trixVariants: '/api/trix-variants',
          estimationVariants: '/api/estimation-variants',
          leekhaVariants: '/api/leekha-variants',
          fourHundredVariants: '/api/fourhundred-variants',
          roomType: 'tarneeb',
          roomTypes: ['tarneeb', 'trix', 'estimation', 'leekha', 'fourhundred'],
          builtWith: 'Colyseus + Express',
        });
      });
    },
  });

  return gameServer;
}
