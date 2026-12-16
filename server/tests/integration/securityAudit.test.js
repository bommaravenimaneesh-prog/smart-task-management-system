import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../setup/testDb.js';

describe('Security Audit & Edge-Case Hardening', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = 'integration-test-jwt-secret-key-2026';
    process.env.JWT_EXPIRES_IN = '1h';
    await startTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  it('returns clean 400 error for malformed JSON payloads without leaking stack traces', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "bad-json"');

    expect(res.status).toBe(400);
    expect(res.body.status).toBe('fail');
    expect(res.body.message).toBe('Invalid JSON request payload.');
    expect(res.body.stack).toBeUndefined();
  });

  it('rejects invalid ObjectId formats on /api/users/:id cleanly with 400', async () => {
    const passwordHash = await bcrypt.hash('Password123', 10);
    const admin = await User.create({
      name: 'Admin',
      email: 'sec-admin@example.com',
      passwordHash,
      role: 'admin',
    });
    const token = signAccessToken(admin);

    const res = await request(app)
      .get('/api/users/not-a-valid-objectid')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Invalid id format');
  });
});
