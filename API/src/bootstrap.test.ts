import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from './app.js';
import { loginAdmin } from './services/auth.service.js';
import {
  BootstrapAdminRepository,
  bootstrapSuperAdmin,
} from './services/bootstrap-admin.service.js';
import { AppError } from './utils/app-error.js';
import { signAccessToken } from './utils/jwt.util.js';
import { verifyPassword } from './utils/password.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

describe('Initial Super Admin Bootstrap', () => {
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
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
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

  it('should validate name, email, and password clearly', async () => {
    const unusedRepo: BootstrapAdminRepository = {
      existsByEmail: async () => false,
      createSuperAdmin: async () => {
        throw new Error('Should not be called');
      },
    };

    await assert.rejects(
      () =>
        bootstrapSuperAdmin(
          { name: 'A', email: 'bad-email', password: 'short' },
          unusedRepo,
        ),
      (err: unknown) => {
        assert.ok(err instanceof AppError);
        assert.equal(err.code, 'VALIDATION_ERROR');
        assert.deepEqual(
          err.details?.map((d) => d.field),
          ['name', 'email', 'password'],
        );
        return true;
      },
    );
  });

  it('should create super_admin with hashed password, prevent duplicates, and allow login', async () => {
    const store = new Map<
      string,
      { id: string; name: string; email: string; passwordHash: string; role: 'super_admin'; isActive: true }
    >();

    const repo: BootstrapAdminRepository = {
      existsByEmail: async (email) => store.has(email),
      createSuperAdmin: async (data) => {
        const record = {
          id: '507f1f77bcf86cd799439055',
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: 'super_admin' as const,
          isActive: true as const,
        };
        store.set(data.email, record);
        return {
          id: record.id,
          name: record.name,
          email: record.email,
          role: record.role,
          isActive: record.isActive,
        };
      },
    };

    const plainPassword = 'SuperAdmin#2026';
    const created = await bootstrapSuperAdmin(
      { name: '  Root Admin  ', email: '  Root@Examine.Example  ', password: plainPassword },
      repo,
    );

    assert.equal(created.name, 'Root Admin');
    assert.equal(created.email, 'root@examine.example');
    assert.equal(created.role, 'super_admin');
    assert.equal(created.isActive, true);
    assert.equal((created as unknown as Record<string, unknown>)['passwordHash'], undefined);
    assert.equal((created as unknown as Record<string, unknown>)['password'], undefined);

    const saved = store.get('root@examine.example');
    assert.ok(saved);
    assert.notEqual(saved.passwordHash, plainPassword);
    assert.equal(await verifyPassword(plainPassword, saved.passwordHash), true);

    // Duplicate email rejection
    await assert.rejects(
      () =>
        bootstrapSuperAdmin(
          { name: 'Duplicate', email: 'root@examine.example', password: plainPassword },
          repo,
        ),
      (err: unknown) => {
        assert.ok(err instanceof AppError);
        assert.equal(err.statusCode, 409);
        assert.equal(err.code, 'CONFLICT');
        return true;
      },
    );

    // Created super_admin can log in and access super_admin-restricted route
    const loginResult = await loginAdmin('root@examine.example', plainPassword, async (email) => {
      return store.get(email) ?? null;
    });
    assert.equal(loginResult.user.role, 'super_admin');

    const restrictedResp = await fetch(`${baseUrl}/api/admin/restricted`, {
      headers: { authorization: `Bearer ${loginResult.accessToken}` },
    });
    assert.equal(restrictedResp.status, 200);
  });

  it('should not expose any public registration or bootstrap HTTP endpoint', async () => {
    const regResp = await fetch(`${baseUrl}/api/auth/register`, { method: 'POST' });
    assert.equal(regResp.status, 404);

    const authBootResp = await fetch(`${baseUrl}/api/auth/bootstrap`, { method: 'POST' });
    assert.equal(authBootResp.status, 404);

    const token = signAccessToken(
      { sub: '507f1f77bcf86cd799439055', email: 'root@examine.example', role: 'super_admin' },
      { secret: TEST_JWT_SECRET, expiresIn: '1h' },
    );
    const adminBootResp = await fetch(`${baseUrl}/api/admin/bootstrap`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(adminBootResp.status, 404);
  });
});
