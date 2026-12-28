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

  it('GET /api/health should return standard success envelope', async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);

    const body = (await response.json()) as {
      success: boolean;
      message: string;
      data: Record<string, unknown>;
    };
    assert.equal(body.success, true);
    assert.equal(body.message, 'Service is healthy');
    assert.equal(body.data['status'], 'ok');
    assert.equal(body.data['service'], 'examine-v2-api');
    assert.equal(body.data['database'], 'disconnected');
    assert.ok(typeof body.data['timestamp'] === 'string');
  });

  it('unknown route should return 404 standard error envelope', async () => {
    const response = await fetch(`${baseUrl}/api/non-existent`);
    assert.equal(response.status, 404);

    const body = (await response.json()) as {
      success: boolean;
      error: { code: string; message: string };
    };
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.match(body.error.message, /Route not found/);
  });

  it('malformed JSON payload should return 400 INVALID_JSON error envelope', async () => {
    const response = await fetch(`${baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"broken": ',
    });
    assert.equal(response.status, 400);

    const body = (await response.json()) as {
      success: boolean;
      error: { code: string; message: string };
    };
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'INVALID_JSON');
  });

  it('should allow CORS preflight from configured localhost:4201 origin', async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:4201',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,authorization',
      },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:4201');
  });
});
