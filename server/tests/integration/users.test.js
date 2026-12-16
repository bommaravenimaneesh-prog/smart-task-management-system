import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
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

describe('JWT Middleware, RBAC & User Profile (/api/users)', () => {
  const JWT_SECRET = 'integration-test-jwt-secret-key-2026';

  beforeAll(async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    await startTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  async function createTestUser({ name, email, role = 'member', password = 'Password123' }) {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
    });
    const token = signAccessToken(user);
    return { user, token };
  }

  describe('JWT Authentication Protection', () => {
    it('rejects missing, malformed, tampered, and expired JWT tokens', async () => {
      const { user } = await createTestUser({
        name: 'Member User',
        email: 'member@example.com',
      });

      const missingRes = await request(app).get('/api/users/me');
      expect(missingRes.status).toBe(401);

      const malformedRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Basic abc123');
      expect(malformedRes.status).toBe(401);

      const invalidRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(invalidRes.status).toBe(401);
      expect(invalidRes.body.message).toBe('Invalid authentication token');

      const expiredToken = jwt.sign(
        { sub: user._id.toString(), role: user.role },
        JWT_SECRET,
        { expiresIn: -10, issuer: 'smart-task-management-api' }
      );
      const expiredRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.message).toBe('Authentication token has expired');
    });
  });

  describe('Current User Profile & Password Management', () => {
    it('reads and updates permitted profile fields without exposing passwordHash', async () => {
      const { token } = await createTestUser({
        name: 'Original Name',
        email: 'profile@example.com',
      });

      const getRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${token}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.user.email).toBe('profile@example.com');
      expect(getRes.body.data.user.passwordHash).toBeUndefined();

      const updateRes = await request(app)
        .patch('/api/users/me')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Updated Name',
          avatarUrl: 'https://example.com/avatar.png',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.user.name).toBe('Updated Name');
      expect(updateRes.body.data.user.avatarUrl).toBe('https://example.com/avatar.png');
      expect(updateRes.body.data.user.passwordHash).toBeUndefined();

      // Rejects disallowed fields like role escalation on profile update
      const forbiddenFieldRes = await request(app)
        .patch('/api/users/me')
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'admin' });
      expect(forbiddenFieldRes.status).toBe(400);
    });

    it('changes password securely after verifying currentPassword', async () => {
      const { token } = await createTestUser({
        name: 'Password User',
        email: 'pwuser@example.com',
        password: 'OldPassword1',
      });

      const wrongCurrent = await request(app)
        .patch('/api/users/me/password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: 'WrongPassword1',
          newPassword: 'NewPassword2',
          confirmNewPassword: 'NewPassword2',
        });
      expect(wrongCurrent.status).toBe(401);

      const changeRes = await request(app)
        .patch('/api/users/me/password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: 'OldPassword1',
          newPassword: 'NewPassword2',
          confirmNewPassword: 'NewPassword2',
        });
      expect(changeRes.status).toBe(200);

      // Old password must no longer work; new password must work
      const oldLogin = await request(app).post('/api/auth/login').send({
        email: 'pwuser@example.com',
        password: 'OldPassword1',
      });
      expect(oldLogin.status).toBe(401);

      const newLogin = await request(app).post('/api/auth/login').send({
        email: 'pwuser@example.com',
        password: 'NewPassword2',
      });
      expect(newLogin.status).toBe(200);
    });
  });

  describe('Role-Based Access Control (Admin / Manager / Member)', () => {
    it('allows Admin and Manager to list users, while denying Members with 403', async () => {
      const admin = await createTestUser({
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
      });
      const manager = await createTestUser({
        name: 'Manager User',
        email: 'manager@example.com',
        role: 'manager',
      });
      const member = await createTestUser({
        name: 'Member User',
        email: 'member@example.com',
        role: 'member',
      });

      const adminList = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(adminList.status).toBe(200);
      expect(adminList.body.data.users).toHaveLength(3);

      const managerList = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${manager.token}`);
      expect(managerList.status).toBe(200);

      const memberList = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${member.token}`);
      expect(memberList.status).toBe(403);
    });

    it('prevents non-admins from reading another user private profile by ID', async () => {
      const admin = await createTestUser({
        name: 'Admin',
        email: 'admin2@example.com',
        role: 'admin',
      });
      const memberA = await createTestUser({
        name: 'Member A',
        email: 'a@example.com',
        role: 'member',
      });
      const memberB = await createTestUser({
        name: 'Member B',
        email: 'b@example.com',
        role: 'member',
      });

      // Member A can read own ID
      const selfRes = await request(app)
        .get(`/api/users/${memberA.user._id}`)
        .set('Authorization', `Bearer ${memberA.token}`);
      expect(selfRes.status).toBe(200);

      // Member A cannot read Member B
      const crossRes = await request(app)
        .get(`/api/users/${memberB.user._id}`)
        .set('Authorization', `Bearer ${memberA.token}`);
      expect(crossRes.status).toBe(403);

      // Admin can read Member B
      const adminReadRes = await request(app)
        .get(`/api/users/${memberB.user._id}`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(adminReadRes.status).toBe(200);
      expect(adminReadRes.body.data.user.passwordHash).toBeUndefined();
    });

    it('restricts role updates strictly to Admins and prevents self-demotion', async () => {
      const admin = await createTestUser({
        name: 'Admin',
        email: 'admin3@example.com',
        role: 'admin',
      });
      const manager = await createTestUser({
        name: 'Manager',
        email: 'manager3@example.com',
        role: 'manager',
      });
      const member = await createTestUser({
        name: 'Member',
        email: 'member3@example.com',
        role: 'member',
      });

      const managerAttempt = await request(app)
        .patch(`/api/users/${member.user._id}/role`)
        .set('Authorization', `Bearer ${manager.token}`)
        .send({ role: 'manager' });
      expect(managerAttempt.status).toBe(403);

      const memberAttempt = await request(app)
        .patch(`/api/users/${manager.user._id}/role`)
        .set('Authorization', `Bearer ${member.token}`)
        .send({ role: 'admin' });
      expect(memberAttempt.status).toBe(403);

      const selfDemote = await request(app)
        .patch(`/api/users/${admin.user._id}/role`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ role: 'member' });
      expect(selfDemote.status).toBe(400);

      const validPromote = await request(app)
        .patch(`/api/users/${member.user._id}/role`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ role: 'manager' });
      expect(validPromote.status).toBe(200);
      expect(validPromote.body.data.user.role).toBe('manager');
    });
  });
});
