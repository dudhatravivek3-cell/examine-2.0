import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { validateJwtExpiresIn, validateJwtSecret } from './config/env.config.js';
import { AdminUser } from './models/admin-user.model.js';
import { AdminRecordForAuth, loginAdmin } from './services/auth.service.js';
import { signAccessToken, verifyAccessToken } from './utils/jwt.util.js';
import { hashPassword, verifyPassword } from './utils/password.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

describe('Admin Authentication & Authorization', () => {
  let server: http.Server;
  let baseUrl: string;
  let previousSecret: string | undefined;

  before(async () => {
    previousSecret = process.env['JWT_SECRET'];
    process.env['JWT_SECRET'] = TEST_JWT_SECRET;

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
    if (previousSecret === undefined) {
      delete process.env['JWT_SECRET'];
    } else {
      process.env['JWT_SECRET'] = previousSecret;
    }

    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('should reject missing or weak JWT configuration', () => {
    assert.throws(() => validateJwtSecret(''), /required/i);
    assert.throws(() => validateJwtSecret('short-secret'), /at least 32 characters/i);
    assert.throws(() => validateJwtExpiresIn('invalid-expiry'), /Invalid JWT_EXPIRES_IN/);
    assert.equal(validateJwtSecret(TEST_JWT_SECRET), TEST_JWT_SECRET);
    assert.equal(validateJwtExpiresIn('1h'), '1h');
  });

  it('should hash passwords securely and verify matches without storing plain text', async () => {
    const plain = 'ExamineAdmin#2026';
    const hash = await hashPassword(plain);

    assert.notEqual(hash, plain);
    assert.ok(hash.startsWith('$2'));
    assert.equal(await verifyPassword(plain, hash), true);
    assert.equal(await verifyPassword('WrongPassword!', hash), false);
  });

  it('AdminUser.toJSON should never expose passwordHash', () => {
    const doc = new AdminUser({
      name: 'Admin Tester',
      email: 'admin@example.com',
      passwordHash: '$2a$12$fakehashvaluefakehashvaluefakehashvalue123456',
      role: 'admin',
    });
    const serialized = doc.toJSON() as unknown as Record<string, unknown>;
    assert.equal(serialized['passwordHash'], undefined);
    assert.equal(serialized['email'], 'admin@example.com');
    assert.ok(serialized['id']);
  });

  it('loginAdmin should authenticate valid user and return generic failures otherwise', async () => {
    const passwordHash = await hashPassword('StrongPass#2026');
    const mockAdmin: AdminRecordForAuth = {
      id: '507f1f77bcf86cd799439011',
      name: 'Primary Admin',
      email: 'admin@examine.example',
      passwordHash,
      role: 'admin',
      isActive: true,
    };
    const inactiveAdmin: AdminRecordForAuth = {
      ...mockAdmin,
      id: '507f1f77bcf86cd799439012',
      email: 'disabled@examine.example',
      isActive: false,
    };

    const lookup = async (email: string) => {
      if (email === mockAdmin.email) return mockAdmin;
      if (email === inactiveAdmin.email) return inactiveAdmin;
      return null;
    };

    const result = await loginAdmin('ADMIN@examine.example', 'StrongPass#2026', lookup);
    assert.equal(result.tokenType, 'Bearer');
    assert.equal(result.user.email, 'admin@examine.example');
    assert.equal((result.user as Record<string, unknown>)['passwordHash'], undefined);

    const decoded = verifyAccessToken(result.accessToken, TEST_JWT_SECRET);
    assert.equal(decoded.sub, mockAdmin.id);
    assert.equal(decoded.role, 'admin');

    await assert.rejects(
      () => loginAdmin('missing@examine.example', 'StrongPass#2026', lookup),
      /Invalid email or password/,
    );
    await assert.rejects(
      () => loginAdmin('admin@examine.example', 'WrongPass!', lookup),
      /Invalid email or password/,
    );
    await assert.rejects(
      () => loginAdmin('disabled@examine.example', 'StrongPass#2026', lookup),
      /Invalid email or password/,
    );
  });

  it('POST /api/auth/login should validate input with standard error envelope', async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });

    assert.equal(response.status, 400);
    const body = (await response.json()) as {
      success: boolean;
      error: { code: string; details: Array<{ field: string; message: string }> };
    };
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(
      body.error.details.map((d) => d.field),
      ['email', 'password'],
    );
  });

  it('protected admin endpoints should enforce valid, non-expired JWTs and role authorization', async () => {
    // 1. Missing token -> 401
    const unauthResp = await fetch(`${baseUrl}/api/admin/me`);
    assert.equal(unauthResp.status, 401);

    // 2. Invalid token -> 401
    const invalidResp = await fetch(`${baseUrl}/api/admin/me`, {
      headers: { authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(invalidResp.status, 401);

    // 3. Expired token -> 401 TOKEN_EXPIRED
    const expiredToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', email: 'a@b.com', role: 'admin', type: 'access' },
      TEST_JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -10 },
    );
    const expiredResp = await fetch(`${baseUrl}/api/admin/me`, {
      headers: { authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredResp.status, 401);
    const expiredBody = (await expiredResp.json()) as { error: { code: string } };
    assert.equal(expiredBody.error.code, 'TOKEN_EXPIRED');

    // 4. Valid 'admin' token -> 200 on /me, 403 on /restricted (requires super_admin)
    const adminToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439011', email: 'admin@examine.example', role: 'admin' },
      { secret: TEST_JWT_SECRET, expiresIn: '1h' },
    );
    const meResp = await fetch(`${baseUrl}/api/admin/me`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(meResp.status, 200);
    const meBody = (await meResp.json()) as {
      success: boolean;
      data: { admin: { email: string; role: string } };
    };
    assert.equal(meBody.success, true);
    assert.equal(meBody.data.admin.email, 'admin@examine.example');
    assert.equal(meBody.data.admin.role, 'admin');

    const forbiddenResp = await fetch(`${baseUrl}/api/admin/restricted`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(forbiddenResp.status, 403);

    // 5. Valid 'super_admin' token -> 200 on /restricted
    const superToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439099', email: 'super@examine.example', role: 'super_admin' },
      { secret: TEST_JWT_SECRET, expiresIn: '1h' },
    );
    const allowedResp = await fetch(`${baseUrl}/api/admin/restricted`, {
      headers: { authorization: `Bearer ${superToken}` },
    });
    assert.equal(allowedResp.status, 200);
    const allowedBody = (await allowedResp.json()) as {
      success: boolean;
      data: { access: string; role: string };
    };
    assert.equal(allowedBody.success, true);
    assert.equal(allowedBody.data.access, 'granted');
    assert.equal(allowedBody.data.role, 'super_admin');
  });
});
