import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from './config/database.js';
import { maskMongoUri, validateMongoUri } from './config/env.config.js';

describe('Database Configuration & Lifecycle', () => {
  it('validateMongoUri should accept valid mongodb and mongodb+srv URIs', () => {
    assert.equal(
      validateMongoUri('mongodb://127.0.0.1:27017/examine_v2'),
      'mongodb://127.0.0.1:27017/examine_v2',
    );
    assert.equal(
      validateMongoUri('  mongodb+srv://cluster.example.net/examine_v2  '),
      'mongodb+srv://cluster.example.net/examine_v2',
    );
  });

  it('validateMongoUri should reject empty or malformed URIs safely', () => {
    assert.throws(() => validateMongoUri(''), /required/i);
    assert.throws(() => validateMongoUri('http://localhost:27017/db'), /Invalid MONGODB_URI/);
    assert.throws(() => validateMongoUri('mongodb://'), /Invalid MONGODB_URI/);
  });

  it('maskMongoUri should redact credentials before logging', () => {
    const masked = maskMongoUri('mongodb+srv://admin:supersecret@cluster.example.net/db');
    assert.equal(masked, 'mongodb+srv://admin:***@cluster.example.net/db');
  });

  it('connectDatabase should reject invalid config without hanging', async () => {
    await assert.rejects(() => connectDatabase('invalid-uri'), /Invalid MONGODB_URI/);
    assert.equal(getDatabaseStatus().state, 'disconnected');
  });

  it('disconnectDatabase should resolve safely when already disconnected', async () => {
    await disconnectDatabase();
    assert.equal(getDatabaseStatus().readyState, 0);
  });
});
