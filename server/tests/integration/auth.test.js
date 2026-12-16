import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../setup/testDb.js';

describe('Authentication Workflows (/api/auth)', () => {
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

  const validRegistration = {
    name: 'Maneesh Dev',
    email: 'maneesh@example.com',
    password: 'StrongPassword1',
    confirmPassword: 'StrongPassword1',
  };

  it('registers a new user with bcrypt-hashed password, member role, and JWT token', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('success');
    expect(response.body.data.token).toBeTruthy();
    expect(response.body.data.user).toMatchObject({
      name: 'Maneesh Dev',
      email: 'maneesh@example.com',
      role: 'member',
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.user.password).toBeUndefined();

    // Verify password is stored hashed in MongoDB, never in plain text
    const storedUser = await User.findOne({ email: 'maneesh@example.com' }).select(
      '+passwordHash'
    );
    expect(storedUser).not.toBeNull();
    expect(storedUser.passwordHash).not.toBe(validRegistration.password);
    expect(storedUser.passwordHash.startsWith('$2')).toBe(true);
    expect(
      await bcrypt.compare(validRegistration.password, storedUser.passwordHash)
    ).toBe(true);
  });

  it('rejects duplicate email registration (case-insensitive) with 409', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const duplicateResponse = await request(app)
      .post('/api/auth/register')
      .send({
        ...validRegistration,
        email: '  MANEESH@EXAMPLE.COM ',
      });

    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body.status).toBe('fail');
    expect(duplicateResponse.body.message).toContain('already exists');
  });

  it('rejects invalid registration payloads and unexpected role injection', async () => {
    const weakPayload = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'invalid-email',
      password: 'weak',
      confirmPassword: 'different',
    });

    expect(weakPayload.status).toBe(400);
    expect(weakPayload.body.status).toBe('fail');
    expect(Array.isArray(weakPayload.body.errors)).toBe(true);

    const roleInjection = await request(app)
      .post('/api/auth/register')
      .send({
        ...validRegistration,
        role: 'admin',
      });

    expect(roleInjection.status).toBe(400);
  });

  it('logs in a registered user and returns JWT without passwordHash', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const response = await request(app).post('/api/auth/login').send({
      email: validRegistration.email,
      password: validRegistration.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('success');
    expect(response.body.data.token).toBeTruthy();
    expect(response.body.data.user.email).toBe('maneesh@example.com');
    expect(response.body.data.user.passwordHash).toBeUndefined();
  });

  it('returns generic 401 invalid-credential errors for wrong password or unknown email', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const wrongPasswordRes = await request(app).post('/api/auth/login').send({
      email: validRegistration.email,
      password: 'WrongPassword1',
    });

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'StrongPassword1',
    });

    expect(wrongPasswordRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(wrongPasswordRes.body.message).toBe('Invalid email or password.');
    expect(unknownEmailRes.body.message).toBe('Invalid email or password.');
  });

  it('rejects login for deactivated accounts with 403', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);
    await User.updateOne({ email: validRegistration.email }, { isActive: false });

    const response = await request(app).post('/api/auth/login').send({
      email: validRegistration.email,
      password: validRegistration.password,
    });

    expect(response.status).toBe(403);
    expect(response.body.message).toContain('inactive');
  });
});
