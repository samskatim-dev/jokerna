import { createJokernaServer } from './app.ts';

const port = Number(process.env.PORT ?? 2567);
const host = process.env.HOST ?? '0.0.0.0';

const server = createJokernaServer({ quiet: process.env.NODE_ENV === 'production' });

server
  .listen(port, host)
  .then(() => {
    console.log(`JOKERNA server listening on http://${host}:${port} (health: /health, ws rooms: tarneeb, trix)`);
  })
  .catch((err) => {
    console.error('Failed to start JOKERNA server', err);
    process.exit(1);
  });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server
      .gracefullyShutdown(false)
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });
}
