import http from 'node:http';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { io as createSocketClient } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import Notification from '../../src/models/Notification.js';
import User from '../../src/models/User.js';
import { initializeSocket } from '../../src/sockets/index.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../setup/testDb.js';

function connectClient(port, token) {
  return createSocketClient(`http://127.0.0.1:${port}`, {
    auth: token ? { token } : undefined,
    transports: ['websocket'],
    reconnection: false,
  });
}

function waitForEvent(socket, eventName, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);

    socket.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('Socket.IO Real-Time Notifications & REST APIs', () => {
  const JWT_SECRET = 'integration-test-jwt-secret-key-2026';
  let httpServer;
  let io;
  let serverPort;

  beforeAll(async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    await startTestDatabase();

    httpServer = http.createServer(app);
    io = initializeSocket(httpServer);

    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        serverPort = httpServer.address().port;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    if (io) {
      await io.close();
    }
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await stopTestDatabase();
  });

  async function createUser(name, email) {
    const passwordHash = await bcrypt.hash('Password123', 10);
    const user = await User.create({ name, email, passwordHash, role: 'member' });
    return { user, token: signAccessToken(user) };
  }

  it('rejects unauthenticated, invalid, and expired Socket.IO connections', async () => {
    const { user } = await createUser('Socket User', 'sock@example.com');

    const noTokenClient = connectClient(serverPort, null);
    const noTokenErr = await waitForEvent(noTokenClient, 'connect_error');
    expect(noTokenErr.message).toContain('Authentication required');
    noTokenClient.close();

    const invalidTokenClient = connectClient(serverPort, 'bad.jwt.token');
    const invalidErr = await waitForEvent(invalidTokenClient, 'connect_error');
    expect(invalidErr.message).toContain('Invalid or expired');
    invalidTokenClient.close();

    const expiredToken = jwt.sign(
      { sub: user._id.toString(), role: user.role },
      JWT_SECRET,
      { expiresIn: -10, issuer: 'smart-task-management-api' }
    );
    const expiredClient = connectClient(serverPort, expiredToken);
    const expiredErr = await waitForEvent(expiredClient, 'connect_error');
    expect(expiredErr.message).toContain('Invalid or expired');
    expiredClient.close();
  });

  it('delivers private real-time notifications only to intended recipients across project, task, and comment events', async () => {
    const owner = await createUser('Owner', 'n-owner@example.com');
    const assignee = await createUser('Assignee', 'n-assignee@example.com');
    const outsider = await createUser('Outsider', 'n-outsider@example.com');

    const ownerSocket = connectClient(serverPort, owner.token);
    const assigneeSocket = connectClient(serverPort, assignee.token);
    const outsiderSocket = connectClient(serverPort, outsider.token);

    await Promise.all([
      waitForEvent(ownerSocket, 'socket:ready'),
      waitForEvent(assigneeSocket, 'socket:ready'),
      waitForEvent(outsiderSocket, 'socket:ready'),
    ]);

    const outsiderReceived = [];
    outsiderSocket.on('notification:new', (payload) => {
      outsiderReceived.push(payload);
    });

    const ownerReceived = [];
    ownerSocket.on('notification:new', (payload) => {
      ownerReceived.push(payload);
    });

    try {
      // Create project
      const projectRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'Realtime Project' });
      const projectId = projectRes.body.data.project._id;

      // 1. Add member -> Assignee gets project_invited
      const invitePromise = waitForEvent(assigneeSocket, 'notification:new');
      await request(app)
        .post(`/api/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ userId: assignee.user._id.toString(), role: 'member' });
      const inviteEvent = await invitePromise;
      expect(inviteEvent.notification.type).toBe('project_invited');

      // 2. Create & assign task -> Assignee gets task_assigned
      const assignPromise = waitForEvent(assigneeSocket, 'notification:new');
      const taskRes = await request(app)
        .post(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Socket.IO Delivery Task',
          assignee: assignee.user._id.toString(),
        });
      const taskId = taskRes.body.data.task._id;
      const assignEvent = await assignPromise;
      expect(assignEvent.notification.type).toBe('task_assigned');

      // 3. Update task deadline -> Assignee gets task_deadline_updated
      const deadlinePromise = waitForEvent(assigneeSocket, 'notification:new');
      await request(app)
        .patch(`/api/tasks/${taskId}/deadline`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ deadline: '2027-02-01T00:00:00.000Z' });
      const deadlineEvent = await deadlinePromise;
      expect(deadlineEvent.notification.type).toBe('task_deadline_updated');

      // 4. Assignee changes status -> Owner (creator) gets task_status_changed
      const statusPromise = waitForEvent(ownerSocket, 'notification:new');
      await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${assignee.token}`)
        .send({ status: 'in_progress' });
      const statusEvent = await statusPromise;
      expect(statusEvent.notification.type).toBe('task_status_changed');

      // 5. Owner comments -> Assignee gets comment_added
      const commentPromise = waitForEvent(assigneeSocket, 'notification:new');
      await request(app)
        .post(`/api/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ content: 'Please check latest build' });
      const commentEvent = await commentPromise;
      expect(commentEvent.notification.type).toBe('comment_added');

      // 6. Owner updates project status -> Assignee gets project_updated
      const projectUpdatePromise = waitForEvent(assigneeSocket, 'notification:new');
      await request(app)
        .patch(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ status: 'on_hold' });
      const projectUpdateEvent = await projectUpdatePromise;
      expect(projectUpdateEvent.notification.type).toBe('project_updated');

      // 7. Owner removes Assignee -> Assignee gets project_removed
      const removePromise = waitForEvent(assigneeSocket, 'notification:new');
      await request(app)
        .delete(`/api/projects/${projectId}/members/${assignee.user._id}`)
        .set('Authorization', `Bearer ${owner.token}`);
      const removeEvent = await removePromise;
      expect(removeEvent.notification.type).toBe('project_removed');

      // Outsider NEVER received any private notification
      expect(outsiderReceived).toHaveLength(0);
      // Owner only received the status update triggered by Assignee (not own actions)
      expect(ownerReceived).toHaveLength(1);

      // Verify persistence in MongoDB
      const assigneeDbCount = await Notification.countDocuments({
        recipient: assignee.user._id,
      });
      expect(assigneeDbCount).toBe(6);
    } finally {
      ownerSocket.close();
      assigneeSocket.close();
      outsiderSocket.close();
    }
  });

  it('enforces notification ownership on list, unread-count, mark-read, read-all, and delete APIs', async () => {
    const owner = await createUser('Owner', 'api-owner@example.com');
    const member = await createUser('Member', 'api-member@example.com');

    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Notification API Project' });
    const projectId = projectRes.body.data.project._id;

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: member.user._id.toString(), role: 'member' });

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Notification Check Task',
        assignee: member.user._id.toString(),
      });

    // Member lists own notifications and checks unread count
    const listRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${member.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.notifications).toHaveLength(2);
    expect(listRes.body.data.unreadCount).toBe(2);

    const countRes = await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${member.token}`);
    expect(countRes.status).toBe(200);
    expect(countRes.body.data.unreadCount).toBe(2);

    const firstId = listRes.body.data.notifications[0]._id;

    // Owner cannot mark or delete Member's notification
    const crossRead = await request(app)
      .patch(`/api/notifications/${firstId}/read`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(crossRead.status).toBe(403);

    const crossDelete = await request(app)
      .delete(`/api/notifications/${firstId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(crossDelete.status).toBe(403);

    // Member marks one notification read
    const markOneRes = await request(app)
      .patch(`/api/notifications/${firstId}/read`)
      .set('Authorization', `Bearer ${member.token}`);
    expect(markOneRes.status).toBe(200);
    expect(markOneRes.body.data.notification.isRead).toBe(true);

    // Unread count is now 1
    const afterOneCount = await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${member.token}`);
    expect(afterOneCount.body.data.unreadCount).toBe(1);

    // Mark all read -> unread count becomes 0
    const markAllRes = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${member.token}`);
    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body.data.modifiedCount).toBe(1);

    // Delete notification
    const deleteRes = await request(app)
      .delete(`/api/notifications/${firstId}`)
      .set('Authorization', `Bearer ${member.token}`);
    expect(deleteRes.status).toBe(200);
    expect(await Notification.findById(firstId)).toBeNull();
  });
});
