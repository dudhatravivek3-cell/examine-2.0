import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { createApp } from './app.js';
import { envConfig } from './config/env.config.js';
import { errorHandler } from './middleware/error.middleware.js';
import { createUploadMiddleware } from './middleware/upload.middleware.js';
import { deleteStoredFile, resolveSafeFilePath } from './services/storage.service.js';
import { sendSuccess } from './utils/api-response.js';
import { signAccessToken } from './utils/jwt.util.js';

const TEST_JWT_SECRET = 'test-only-examine-v2-secret-key-at-least-32-chars';

function toBlob(buf: Buffer, type: string): Blob {
  return new Blob([new Uint8Array(buf)], { type });
}

function buildPngBuffer(extraBytes = 16): Buffer {
  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([header, Buffer.alloc(extraBytes, 0x41)]);
}

function buildPdfBuffer(): Buffer {
  return Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'ascii');
}

describe('Secure File & Image Upload', () => {
  let server: http.Server;
  let baseUrl: string;
  let adminToken: string;
  let previousSecret: string | undefined;
  const createdFiles: Array<{ category: 'images' | 'documents'; fileId: string }> = [];

  before(async () => {
    previousSecret = process.env['JWT_SECRET'];
    process.env['JWT_SECRET'] = TEST_JWT_SECRET;

    adminToken = signAccessToken(
      { sub: '507f1f77bcf86cd799439011', email: 'admin@examine.example', role: 'admin' },
      { secret: TEST_JWT_SECRET, expiresIn: '1h' },
    );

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
    for (const entry of createdFiles) {
      await deleteStoredFile(entry.category, entry.fileId);
    }
    await rm(envConfig.upload.storageDir, { recursive: true, force: true }).catch(() => undefined);

    if (previousSecret === undefined) {
      delete process.env['JWT_SECRET'];
    } else {
      process.env['JWT_SECRET'] = previousSecret;
    }

    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('should reject unauthenticated upload requests with 401', async () => {
    const form = new FormData();
    form.append('file', toBlob(buildPngBuffer(), 'image/png'), 'test.png');

    const resp = await fetch(`${baseUrl}/api/uploads/image`, {
      method: 'POST',
      body: form,
    });
    assert.equal(resp.status, 401);
  });

  it('should accept valid PNG image, ignore untrusted filename, and block public static access', async () => {
    const pngBytes = buildPngBuffer(32);
    const form = new FormData();
    form.append('file', toBlob(pngBytes, 'image/png'), '../../evil.php');

    const resp = await fetch(`${baseUrl}/api/uploads/image`, {
      method: 'POST',
      headers: { authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(resp.status, 201);

    const body = (await resp.json()) as {
      success: boolean;
      data: { fileId: string; category: string; mimeType: string; sizeBytes: number };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.category, 'images');
    assert.equal(body.data.mimeType, 'image/png');
    assert.equal(body.data.sizeBytes, pngBytes.length);
    assert.match(body.data.fileId, /^[0-9a-f-]+\.png$/);
    assert.ok(!body.data.fileId.includes('evil'));

    createdFiles.push({ category: 'images', fileId: body.data.fileId });

    const storedPath = resolveSafeFilePath('images', body.data.fileId);
    assert.equal(existsSync(storedPath), true);

    // Public static paths must not expose stored files
    const publicResp = await fetch(`${baseUrl}/uploads/images/${body.data.fileId}`);
    assert.equal(publicResp.status, 404);

    // Authenticated download returns exact bytes safely
    const authDownload = await fetch(`${baseUrl}/api/uploads/images/${body.data.fileId}`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(authDownload.status, 200);
    assert.equal(authDownload.headers.get('x-content-type-options'), 'nosniff');
    const downloaded = Buffer.from(await authDownload.arrayBuffer());
    assert.equal(Buffer.compare(downloaded, pngBytes), 0);
  });

  it('should accept valid PDF document upload', async () => {
    const pdfBytes = buildPdfBuffer();
    const form = new FormData();
    form.append('file', toBlob(pdfBytes, 'application/pdf'), 'contract.pdf');

    const resp = await fetch(`${baseUrl}/api/uploads/document`, {
      method: 'POST',
      headers: { authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(resp.status, 201);

    const body = (await resp.json()) as {
      success: boolean;
      data: { fileId: string; category: string; mimeType: string };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.category, 'documents');
    assert.equal(body.data.mimeType, 'application/pdf');
    assert.match(body.data.fileId, /^[0-9a-f-]+\.pdf$/);
    createdFiles.push({ category: 'documents', fileId: body.data.fileId });
  });

  it('should reject spoofed image content and binary payloads claiming text/plain', async () => {
    const spoofedForm = new FormData();
    spoofedForm.append(
      'file',
      new Blob([Buffer.from('MZ\x90\x00not-a-real-png')], { type: 'image/png' }),
      'fake.png',
    );
    const spoofedResp = await fetch(`${baseUrl}/api/uploads/image`, {
      method: 'POST',
      headers: { authorization: `Bearer ${adminToken}` },
      body: spoofedForm,
    });
    assert.equal(spoofedResp.status, 400);

    const binaryTxtForm = new FormData();
    binaryTxtForm.append(
      'file',
      new Blob([Buffer.from([0x48, 0x65, 0x00, 0x6c, 0x6f])], { type: 'text/plain' }),
      'binary.txt',
    );
    const binaryTxtResp = await fetch(`${baseUrl}/api/uploads/document`, {
      method: 'POST',
      headers: { authorization: `Bearer ${adminToken}` },
      body: binaryTxtForm,
    });
    assert.equal(binaryTxtResp.status, 400);
  });

  it('should prevent path traversal in storage path resolution and download route', async () => {
    assert.throws(() => resolveSafeFilePath('images', '../../package.json'), /Invalid file identifier/);
    assert.throws(() => resolveSafeFilePath('images', '../secret.png'), /Invalid file identifier/);

    const traversalResp = await fetch(`${baseUrl}/api/uploads/images/..%2F..%2Fpackage.json`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(traversalResp.status, 400);
  });

  it('should reject oversized files with 413 FILE_TOO_LARGE', async () => {
    const sizeApp = express();
    sizeApp.post('/limited', createUploadMiddleware('images', { maxSizeBytes: 64 }), (req, res) => {
      sendSuccess(res, { statusCode: 201, data: req.validatedUpload });
    });
    sizeApp.use(errorHandler);

    const limitedServer = http.createServer(sizeApp);
    await new Promise<void>((resolve) => limitedServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = limitedServer.address();
    assert.ok(addr && typeof addr === 'object');

    try {
      const form = new FormData();
      form.append('file', toBlob(buildPngBuffer(256), 'image/png'), 'big.png');

      const resp = await fetch(`http://127.0.0.1:${addr.port}/limited`, {
        method: 'POST',
        body: form,
      });
      assert.equal(resp.status, 413);
      const body = (await resp.json()) as { success: boolean; error: { code: string } };
      assert.equal(body.success, false);
      assert.equal(body.error.code, 'FILE_TOO_LARGE');
    } finally {
      await new Promise<void>((resolve, reject) =>
        limitedServer.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });
});
