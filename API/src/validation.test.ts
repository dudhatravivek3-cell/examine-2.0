import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { validateRequest } from './middleware/validate.middleware.js';
import { sendSuccess } from './utils/api-response.js';
import { asyncHandler } from './utils/async-handler.js';

describe('Validation, Async Handler & Error Standards', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const testApp = express();
    testApp.use(express.json());

    testApp.post(
      '/test/:id',
      validateRequest({
        params: {
          id: { type: 'objectId', required: true },
        },
        query: {
          limit: { type: 'number', integer: true, min: 1, max: 50 },
        },
        body: {
          email: { type: 'email', required: true },
          category: { type: 'string', required: true, enumValues: ['metals', 'grains'] },
          quantity: { type: 'number', required: true, min: 1 },
        },
      }),
      (req, res) => {
        sendSuccess(res, {
          statusCode: 201,
          message: 'Validated',
          data: {
            body: req.body,
            validated: res.locals['validated'],
          },
        });
      },
    );

    testApp.get(
      '/boom',
      asyncHandler(async () => {
        throw new Error('Database failure secret details');
      }),
    );

    testApp.use(notFoundHandler);
    testApp.use(errorHandler);

    server = http.createServer(testApp);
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

  it('should return field-level validation errors for invalid params, query, and body', async () => {
    const response = await fetch(`${baseUrl}/test/not-an-id?limit=999`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'bad-email', category: 'invalid', quantity: 0 }),
    });

    assert.equal(response.status, 400);
    const body = (await response.json()) as {
      success: boolean;
      error: { code: string; details: Array<{ field: string; message: string }> };
    };

    assert.equal(body.success, false);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    const fields = body.error.details.map((d) => d.field);
    assert.deepEqual(fields, ['params.id', 'query.limit', 'email', 'category', 'quantity']);
  });

  it('should sanitize and pass valid payloads through validateRequest', async () => {
    const response = await fetch(`${baseUrl}/test/507f1f77bcf86cd799439011?limit=10`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: '  trader@example.com  ',
        category: 'metals',
        quantity: '25',
      }),
    });

    assert.equal(response.status, 201);
    const body = (await response.json()) as {
      success: boolean;
      data: { body: { email: string; category: string; quantity: number } };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.body.email, 'trader@example.com');
    assert.equal(body.data.body.quantity, 25);
  });

  it('should catch unexpected async errors without exposing stack traces', async () => {
    const response = await fetch(`${baseUrl}/boom`);
    assert.equal(response.status, 500);

    const body = (await response.json()) as {
      success: boolean;
      error: Record<string, unknown>;
    };
    assert.equal(body.success, false);
    assert.equal(body.error['code'], 'INTERNAL_SERVER_ERROR');
    assert.equal(body.error['stack'], undefined);
  });
});
