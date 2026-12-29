import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createJokernaServer, SERVICE_NAME, SERVICE_VERSION } from '../src/app.ts';

const PORT = 27361;
let gameServer: ReturnType<typeof createJokernaServer>;

before(async () => {
  gameServer = createJokernaServer({ quiet: true });
  await gameServer.listen(PORT, '127.0.0.1');
});

after(async () => {
  await gameServer.gracefullyShutdown(false);
});

test('GET /health returns ok with service metadata', async () => {
  const res = await fetch(`http://127.0.0.1:${PORT}/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service, SERVICE_NAME);
  assert.equal(body.version, SERVICE_VERSION);
  assert.ok(typeof body.uptimeSec === 'number');
  assert.ok(Array.isArray(body.games) && (body.games as string[]).includes('classic'));
  assert.equal(body.seats, 4);
  assert.ok(!Number.isNaN(Date.parse(String(body.now))));
});

test('GET /api/variants lists the Tarneeb presets', async () => {
  const res = await fetch(`http://127.0.0.1:${PORT}/api/variants`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { variants: { id: string; targetScore: number }[] };
  assert.ok(body.variants.length >= 5);
  assert.ok(body.variants.some((v) => v.id === 'classic' && v.targetScore === 41));
});

test('GET / describes the API', async () => {
  const res = await fetch(`http://127.0.0.1:${PORT}/`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { roomType: string };
  assert.equal(body.roomType, 'tarneeb');
});
