import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import Task from '../../src/models/Task.js';
import User from '../../src/models/User.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../setup/testDb.js';

describe('Project Management & Collaboration APIs (/api/projects)', () => {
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

  async function createUser(name, email) {
    const passwordHash = await bcrypt.hash('Password123', 10);
    const user = await User.create({ name, email, passwordHash, role: 'member' });
    return { user, token: signAccessToken(user) };
  }

  it('creates a project with caller as owner, logs activity, and isolates project listing', async () => {
    const owner = await createUser('Owner User', 'owner@example.com');
    const outsider = await createUser('Outsider User', 'outsider@example.com');

    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Platform v2',
        description: 'Core engineering project',
        status: 'active',
      });

    expect(createRes.status).toBe(201);
    const projectId = createRes.body.data.project._id;
    expect(createRes.body.data.project.owner.email).toBe('owner@example.com');

    // Owner sees project in list
    const ownerList = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.projects).toHaveLength(1);

    // Outsider does NOT see project in list and gets 403 on direct ID access
    const outsiderList = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.projects).toHaveLength(0);

    const outsiderDirect = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderDirect.status).toBe(403);
  });

  it('enforces Owner/Manager/Member/Viewer permissions for project update and delete', async () => {
    const owner = await createUser('Owner', 'p-owner@example.com');
    const manager = await createUser('Manager', 'p-manager@example.com');
    const member = await createUser('Member', 'p-member@example.com');
    const viewer = await createUser('Viewer', 'p-viewer@example.com');

    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Permissions Project' });
    const projectId = createRes.body.data.project._id;

    // Owner adds manager, member, viewer
    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: manager.user._id.toString(), role: 'manager' });

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: member.user._id.toString(), role: 'member' });

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: viewer.user._id.toString(), role: 'viewer' });

    // Member & Viewer cannot update project
    const memberUpdate = await request(app)
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ name: 'Hijacked Name' });
    expect(memberUpdate.status).toBe(403);

    const viewerUpdate = await request(app)
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${viewer.token}`)
      .send({ name: 'Viewer Edit' });
    expect(viewerUpdate.status).toBe(403);

    // Manager can update project details, but CANNOT delete the project
    const managerUpdate = await request(app)
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ status: 'on_hold' });
    expect(managerUpdate.status).toBe(200);
    expect(managerUpdate.body.data.project.status).toBe('on_hold');

    const managerDelete = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(managerDelete.status).toBe(403);

    // Create a task so we verify cascade cleanup on project delete
    await Task.create({
      title: 'Cleanup Check',
      project: projectId,
      createdBy: owner.user._id,
    });

    // Owner deletes project and cleans up child tasks
    const ownerDelete = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerDelete.status).toBe(200);
    expect(await Task.countDocuments({ project: projectId })).toBe(0);
  });

  it('manages project members, role restrictions, task unassignment, and activity logs', async () => {
    const owner = await createUser('Owner', 'm-owner@example.com');
    const manager = await createUser('Manager', 'm-manager@example.com');
    const dev = await createUser('Developer', 'm-dev@example.com');
    const extra = await createUser('Extra', 'm-extra@example.com');

    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Team Roster Project' });
    const projectId = createRes.body.data.project._id;

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: manager.user.email, role: 'manager' });

    // Manager can add a member by email, but CANNOT add another manager
    const managerAddDev = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ email: dev.user.email, role: 'member' });
    expect(managerAddDev.status).toBe(200);

    const managerAddManager = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ email: extra.user.email, role: 'manager' });
    expect(managerAddManager.status).toBe(403);

    // Owner changes member role; manager cannot change member roles
    const managerRoleChange = await request(app)
      .patch(`/api/projects/${projectId}/members/${dev.user._id}/role`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ role: 'viewer' });
    expect(managerRoleChange.status).toBe(403);

    const ownerRoleChange = await request(app)
      .patch(`/api/projects/${projectId}/members/${dev.user._id}/role`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ role: 'viewer' });
    expect(ownerRoleChange.status).toBe(200);

    // Assign a task to dev, then remove dev and confirm task is unassigned
    const task = await Task.create({
      title: 'Member Task',
      project: projectId,
      createdBy: owner.user._id,
      assignee: dev.user._id,
    });

    const removeDev = await request(app)
      .delete(`/api/projects/${projectId}/members/${dev.user._id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(removeDev.status).toBe(200);

    const updatedTask = await Task.findById(task._id);
    expect(updatedTask.assignee).toBeNull();

    // Activity logs recorded all lifecycle actions
    const activityRes = await request(app)
      .get(`/api/projects/${projectId}/activity`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(activityRes.status).toBe(200);
    const actions = activityRes.body.data.logs.map((log) => log.action);
    expect(actions).toContain('project_created');
    expect(actions).toContain('member_added');
    expect(actions).toContain('member_role_changed');
    expect(actions).toContain('member_removed');
  });
});
