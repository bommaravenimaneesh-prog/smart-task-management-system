import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import Project from '../../src/models/Project.js';
import Task from '../../src/models/Task.js';
import User from '../../src/models/User.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../setup/testDb.js';

describe('Database-Driven Analytics API (/api/analytics/overview)', () => {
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

  it('returns clean empty analytics for users with no projects or tasks', async () => {
    const user = await createUser('Empty User', 'empty-analytics@example.com');

    const res = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toEqual({
      totalProjects: 0,
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      todoTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
      completionRate: 0,
    });
    expect(res.body.data.onTimeVsLate).toEqual({
      onTime: 0,
      late: 0,
      rate: null,
    });
    expect(res.body.data.statusDistribution).toEqual([]);
    expect(res.body.data.priorityDistribution).toEqual([]);
    expect(res.body.data.completionTrends).toEqual([]);
  });

  it('aggregates >100 tasks accurately, enforces project permissions, and supports filters', async () => {
    const owner = await createUser('Owner', 'a-owner@example.com');
    const outsider = await createUser('Outsider', 'a-outsider@example.com');

    const projectA = await Project.create({
      name: 'Analytics Alpha',
      owner: owner.user._id,
      members: [{ user: owner.user._id, role: 'owner' }],
    });
    const projectB = await Project.create({
      name: 'Analytics Beta',
      owner: owner.user._id,
      members: [{ user: owner.user._id, role: 'owner' }],
    });
    const outsiderProject = await Project.create({
      name: 'Private Outsider Project',
      owner: outsider.user._id,
      members: [{ user: outsider.user._id, role: 'owner' }],
    });

    const tasksToInsert = [];

    // 60 completed tasks in Project A: 40 on-time (2026-06-05), 20 late (2026-06-06)
    for (let i = 0; i < 40; i++) {
      tasksToInsert.push({
        title: `On-time Task ${i}`,
        project: projectA._id,
        createdBy: owner.user._id,
        status: 'completed',
        priority: 'high',
        deadline: new Date('2026-06-10T00:00:00.000Z'),
        completedAt: new Date('2026-06-05T12:00:00.000Z'),
        createdAt: new Date('2026-06-01T10:00:00.000Z'),
      });
    }
    for (let i = 0; i < 20; i++) {
      tasksToInsert.push({
        title: `Late Task ${i}`,
        project: projectA._id,
        createdBy: owner.user._id,
        status: 'completed',
        priority: 'medium',
        deadline: new Date('2026-06-02T00:00:00.000Z'),
        completedAt: new Date('2026-06-06T12:00:00.000Z'),
        createdAt: new Date('2026-06-01T10:00:00.000Z'),
      });
    }

    // 35 todo tasks in Project B (25 overdue, 10 future)
    for (let i = 0; i < 25; i++) {
      tasksToInsert.push({
        title: `Overdue Todo ${i}`,
        project: projectB._id,
        createdBy: owner.user._id,
        status: 'todo',
        priority: 'critical',
        deadline: new Date('2020-01-01T00:00:00.000Z'),
        createdAt: new Date('2026-06-10T10:00:00.000Z'),
      });
    }
    for (let i = 0; i < 10; i++) {
      tasksToInsert.push({
        title: `Upcoming Todo ${i}`,
        project: projectB._id,
        createdBy: owner.user._id,
        status: 'todo',
        priority: 'low',
        deadline: new Date('2099-01-01T00:00:00.000Z'),
        createdAt: new Date('2026-06-10T10:00:00.000Z'),
      });
    }

    // 30 in_progress tasks in Project B (not overdue, no deadline)
    for (let i = 0; i < 30; i++) {
      tasksToInsert.push({
        title: `Active Task ${i}`,
        project: projectB._id,
        createdBy: owner.user._id,
        status: 'in_progress',
        priority: 'low',
        createdAt: new Date('2026-06-12T10:00:00.000Z'),
      });
    }

    // 15 outsider tasks that MUST NEVER appear in Owner's analytics
    for (let i = 0; i < 15; i++) {
      tasksToInsert.push({
        title: `Outsider Task ${i}`,
        project: outsiderProject._id,
        createdBy: outsider.user._id,
        status: 'completed',
        priority: 'critical',
        completedAt: new Date('2026-06-07T12:00:00.000Z'),
      });
    }

    await Task.insertMany(tasksToInsert);

    // Total for Owner = 60 + 35 + 30 = 125 tasks (>100!)
    const overviewRes = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${owner.token}`);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.summary).toEqual({
      totalProjects: 2,
      totalTasks: 125,
      completedTasks: 60,
      pendingTasks: 65,
      todoTasks: 35,
      inProgressTasks: 30,
      overdueTasks: 25,
      completionRate: 48,
    });
    expect(overviewRes.body.data.onTimeVsLate).toEqual({
      onTime: 40,
      late: 20,
      rate: 66.7,
    });
    expect(overviewRes.body.data.completionTrends).toEqual([
      { date: '2026-06-05', label: '2026-06-05', count: 40 },
      { date: '2026-06-06', label: '2026-06-06', count: 20 },
    ]);

    const priorityMap = Object.fromEntries(
      overviewRes.body.data.priorityDistribution.map((p) => [p.key, p.count])
    );
    expect(priorityMap).toEqual({
      low: 40,
      medium: 20,
      high: 40,
      critical: 25,
    });

    // Project filter works and enforces permission
    const projectARes = await request(app)
      .get(`/api/analytics/overview?project=${projectA._id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(projectARes.status).toBe(200);
    expect(projectARes.body.data.summary.totalProjects).toBe(1);
    expect(projectARes.body.data.summary.totalTasks).toBe(60);
    expect(projectARes.body.data.summary.completionRate).toBe(100);

    const unauthorizedProjectRes = await request(app)
      .get(`/api/analytics/overview?project=${outsiderProject._id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(unauthorizedProjectRes.status).toBe(403);

    // Date range + priority filter
    const dateRangeRes = await request(app)
      .get(
        '/api/analytics/overview?startDate=2026-06-09&endDate=2026-06-15&priority=critical'
      )
      .set('Authorization', `Bearer ${owner.token}`);
    expect(dateRangeRes.status).toBe(200);
    expect(dateRangeRes.body.data.summary.totalTasks).toBe(25);
    expect(dateRangeRes.body.data.summary.overdueTasks).toBe(25);
  });
});
