import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from './app.js';

describe('EXAMINE V2 API Foundation', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /api/health should return 200 and service status', async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);

    const body = (await response.json()) as Record<string, unknown>;
    assert.equal(body['status'], 'ok');
    assert.equal(body['service'], 'examine-v2-api');
    assert.equal(body['database'], 'disconnected');
    assert.ok(typeof body['timestamp'] === 'string');
  });

  it('unknown route should return 404 JSON error', async () => {
    const response = await fetch(`${baseUrl}/api/non-existent`);
    assert.equal(response.status, 404);

    const body = (await response.json()) as Record<string, unknown>;
    assert.equal(body['status'], 'error');
  });
});
