import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import { listTasks } from '../../src/services/taskService.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../setup/testDb.js';

describe('Tasks, Filtering, Comments & Activity APIs', () => {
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

  async function setupProjectWorkspace() {
    const owner = await createUser('Owner', 't-owner@example.com');
    const manager = await createUser('Manager', 't-manager@example.com');
    const memberA = await createUser('Member A', 't-membera@example.com');
    const memberB = await createUser('Member B', 't-memberb@example.com');
    const viewer = await createUser('Viewer', 't-viewer@example.com');
    const outsider = await createUser('Outsider', 't-outsider@example.com');

    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Alpha Sprint' });
    const projectId = projectRes.body.data.project._id;

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: manager.user._id.toString(), role: 'manager' });
    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: memberA.user._id.toString(), role: 'member' });
    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: memberB.user._id.toString(), role: 'member' });
    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: viewer.user._id.toString(), role: 'viewer' });

    return { owner, manager, memberA, memberB, viewer, outsider, projectId };
  }

  async function setupTaskFilterFixtures() {
    const workspace = await setupProjectWorkspace();
    const { owner, memberA, projectId } = workspace;

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Past Todo',
        status: 'todo',
        priority: 'high',
        deadline: '2020-01-10T00:00:00.000Z',
        assignee: memberA.user._id.toString(),
      });

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Past In Progress',
        status: 'in_progress',
        priority: 'low',
        deadline: '2020-02-10T00:00:00.000Z',
      });

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Past Completed',
        status: 'completed',
        priority: 'medium',
        deadline: '2020-03-10T00:00:00.000Z',
      });

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Future Todo',
        status: 'todo',
        priority: 'high',
        deadline: '2099-01-10T00:00:00.000Z',
      });

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'No Deadline',
        status: 'in_progress',
        priority: 'medium',
      });

    return workspace;
  }

  it('creates tasks, validates project member assignees, and updates status/priority/completedAt', async () => {
    const { owner, manager, memberA, viewer, outsider, projectId } =
      await setupProjectWorkspace();

    // Viewer cannot create tasks
    const viewerCreate = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${viewer.token}`)
      .send({ title: 'Viewer Task' });
    expect(viewerCreate.status).toBe(403);

    // Rejects assigning a user who is NOT a member of the project
    const invalidAssigneeCreate = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        title: 'Invalid Assignee Task',
        assignee: outsider.user._id.toString(),
      });
    expect(invalidAssigneeCreate.status).toBe(400);
    expect(invalidAssigneeCreate.body.message).toContain('member of this project');

    // Manager creates task assigned to Member A with past deadline (overdue)
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        title: 'Implement OAuth Flow',
        description: 'Build secure auth',
        priority: 'high',
        deadline: '2020-05-01T00:00:00.000Z',
        assignee: memberA.user._id.toString(),
      });

    expect(createRes.status).toBe(201);
    const taskId = createRes.body.data.task._id;
    expect(createRes.body.data.task.isOverdue).toBe(true);
    expect(createRes.body.data.task.completedAt).toBeNull();

    // Reassigning via /assign to non-member is also rejected
    const badReassign = await request(app)
      .patch(`/api/tasks/${taskId}/assign`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ assignee: outsider.user._id.toString() });
    expect(badReassign.status).toBe(400);

    // Member A moves their assigned task to completed -> sets completedAt & clears isOverdue
    const completeRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${memberA.token}`)
      .send({ status: 'completed', position: 0 });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.task.status).toBe('completed');
    expect(completeRes.body.data.task.completedAt).not.toBeNull();
    expect(completeRes.body.data.task.isOverdue).toBe(false);

    // Manager changes priority to critical and moves task back to in_progress -> clears completedAt
    const priorityRes = await request(app)
      .patch(`/api/tasks/${taskId}/priority`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ priority: 'critical' });
    expect(priorityRes.status).toBe(200);
    expect(priorityRes.body.data.task.priority).toBe('critical');

    const reopenRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ status: 'in_progress' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.task.completedAt).toBeNull();
  });

  it('prevents cross-project access and enforces member ownership on task updates/deletes', async () => {
    const { manager, memberA, memberB, outsider, projectId } =
      await setupProjectWorkspace();

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        title: 'Member A Task',
        projectId,
        assignee: memberA.user._id.toString(),
      });
    const taskId = taskRes.body.data.task._id;

    // Outsider cannot read task or filter by that project
    const outsiderGet = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderGet.status).toBe(403);

    const outsiderFilter = await request(app)
      .get(`/api/tasks?project=${projectId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderFilter.status).toBe(403);

    // Member B cannot modify a task assigned to Member A
    const memberBUpdate = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${memberB.token}`)
      .send({ status: 'completed' });
    expect(memberBUpdate.status).toBe(403);

    // Member A cannot delete the task (only owner/manager can delete tasks)
    const memberADelete = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${memberA.token}`);
    expect(memberADelete.status).toBe(403);
  });

  it('filters and searches tasks by status, priority, assignee, overdue, title search, and pagination', async () => {
    const { owner, memberA, projectId } = await setupProjectWorkspace();

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Audit JWT Security',
        status: 'todo',
        priority: 'critical',
        deadline: '2020-01-10T00:00:00.000Z',
        assignee: memberA.user._id.toString(),
      });

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Design Dashboard Layout',
        status: 'completed',
        priority: 'low',
        deadline: '2020-01-10T00:00:00.000Z',
      });

    await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Write JWT Unit Tests',
        status: 'in_progress',
        priority: 'high',
        deadline: '2099-01-10T00:00:00.000Z',
      });

    // Overdue filter excludes completed and future tasks
    const overdueRes = await request(app)
      .get('/api/tasks?overdue=true')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.data.tasks).toHaveLength(1);
    expect(overdueRes.body.data.tasks[0].title).toBe('Audit JWT Security');

    // Search by title + pagination
    const searchRes = await request(app)
      .get('/api/tasks?search=JWT&page=1&limit=1')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.tasks).toHaveLength(1);
    expect(searchRes.body.data.pagination.total).toBe(2);
    expect(searchRes.body.data.pagination.totalPages).toBe(2);

    // Priority + assignee filter
    const assigneeRes = await request(app)
      .get(`/api/tasks?priority=critical&assignee=${memberA.user._id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(assigneeRes.status).toBe(200);
    expect(assigneeRes.body.data.tasks).toHaveLength(1);
  });

  it('validates sort fields and pagination limits through the HTTP API', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();
    const auth = `Bearer ${owner.token}`;

    const defaultSort = await request(app)
      .get(`/api/tasks?project=${projectId}`)
      .set('Authorization', auth);
    expect(defaultSort.status).toBe(200);

    for (const sortBy of [
      'createdAt',
      'updatedAt',
      'title',
      'status',
      'priority',
      'deadline',
      'position',
    ]) {
      const validSort = await request(app)
        .get(`/api/tasks?project=${projectId}&sortBy=${sortBy}`)
        .set('Authorization', auth);
      expect(validSort.status).toBe(200);
    }

    const invalidSort = await request(app)
      .get(`/api/tasks?project=${projectId}&sortBy=not_a_sort_field`)
      .set('Authorization', auth);
    expect(invalidSort.status).toBe(200);

    const limit20 = await request(app)
      .get(`/api/tasks?project=${projectId}&limit=20`)
      .set('Authorization', auth);
    expect(limit20.status).toBe(200);
    expect(limit20.body.data.pagination.limit).toBe(20);

    const limit100 = await request(app)
      .get(`/api/tasks?project=${projectId}&limit=100`)
      .set('Authorization', auth);
    expect(limit100.status).toBe(200);
    expect(limit100.body.data.pagination.limit).toBe(100);

    const limit99999 = await request(app)
      .get(`/api/tasks?project=${projectId}&limit=99999`)
      .set('Authorization', auth);
    expect(limit99999.status).toBe(200);
    expect(limit99999.body.data.pagination.limit).toBe(100);

    const limit0 = await request(app)
      .get(`/api/tasks?project=${projectId}&limit=0`)
      .set('Authorization', auth);
    expect(limit0.status).toBe(400);

    const page1 = await request(app)
      .get(`/api/tasks?project=${projectId}&page=1&limit=2`)
      .set('Authorization', auth);
    expect(page1.status).toBe(200);
    expect(page1.body.data.tasks).toHaveLength(2);
    expect(page1.body.data.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 5,
      totalPages: 3,
    });

    const page2 = await request(app)
      .get(`/api/tasks?project=${projectId}&page=2&limit=2`)
      .set('Authorization', auth);
    expect(page2.status).toBe(200);
    expect(page2.body.data.tasks).toHaveLength(2);
    expect(page2.body.data.pagination).toMatchObject({
      page: 2,
      limit: 2,
      total: 5,
      totalPages: 3,
    });
  });

  it('combines overdue=true with status filters', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();

    const result = await listTasks(
      { project: projectId, overdue: true, status: 'todo', page: 1, limit: 20 },
      owner.user._id
    );

    expect(result.tasks.map((task) => task.title)).toEqual(['Past Todo']);
  });

  it('combines overdue=true with deadlineFrom and deadlineTo', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();

    const result = await listTasks(
      {
        project: projectId,
        overdue: true,
        deadlineFrom: '2019-01-01T00:00:00.000Z',
        deadlineTo: '2021-01-01T00:00:00.000Z',
        page: 1,
        limit: 20,
      },
      owner.user._id
    );

    expect(result.tasks.map((task) => task.title).sort()).toEqual([
      'Past In Progress',
      'Past Todo',
    ]);
  });

  it('combines overdue=false with status filters', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();

    const result = await listTasks(
      { project: projectId, overdue: false, status: 'todo', page: 1, limit: 20 },
      owner.user._id
    );

    expect(result.tasks.map((task) => task.title)).toEqual(['Future Todo']);
  });

  it('combines overdue=false with deadline filters', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();

    const result = await listTasks(
      {
        project: projectId,
        overdue: false,
        deadlineFrom: '2098-01-01T00:00:00.000Z',
        deadlineTo: '2100-01-01T00:00:00.000Z',
        page: 1,
        limit: 20,
      },
      owner.user._id
    );

    expect(result.tasks.map((task) => task.title)).toEqual(['Future Todo']);
  });

  it('accepts overdue as the string values "true" and "false"', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();

    const overdueTrue = await listTasks(
      { project: projectId, overdue: 'true', page: 1, limit: 20 },
      owner.user._id
    );
    expect(overdueTrue.tasks.map((task) => task.title).sort()).toEqual([
      'Past In Progress',
      'Past Todo',
    ]);

    const overdueFalse = await listTasks(
      { project: projectId, overdue: 'false', page: 1, limit: 20 },
      owner.user._id
    );
    expect(overdueFalse.tasks.map((task) => task.title).sort()).toEqual([
      'Future Todo',
      'No Deadline',
      'Past Completed',
    ]);
  });

  it('falls back invalid sortBy values to createdAt', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();

    const fallback = await listTasks(
      { project: projectId, sortBy: 'not_a_sort_field', page: 1, limit: 20 },
      owner.user._id
    );
    const createdAt = await listTasks(
      { project: projectId, sortBy: 'createdAt', page: 1, limit: 20 },
      owner.user._id
    );

    expect(fallback.tasks.map((task) => task._id.toString())).toEqual(
      createdAt.tasks.map((task) => task._id.toString())
    );
  });

  it('caps pagination limits greater than 100 at 100', async () => {
    const { owner, projectId } = await setupTaskFilterFixtures();

    const result = await listTasks(
      { project: projectId, page: 1, limit: 99999 },
      owner.user._id
    );

    expect(result.pagination.limit).toBe(100);
  });

  it('continues to enforce project authorization', async () => {
    const { outsider, projectId } = await setupTaskFilterFixtures();

    await expect(
      listTasks({ project: projectId, page: 1, limit: 20 }, outsider.user._id)
    ).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it('supports task comments, ownership edits, manager moderation, and activity logs', async () => {
    const { owner, manager, memberA, memberB, viewer, outsider, projectId } =
      await setupProjectWorkspace();

    const taskRes = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Comment Collaboration Task' });
    const taskId = taskRes.body.data.task._id;

    // Viewer and outsider cannot add comments
    const viewerComment = await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${viewer.token}`)
      .send({ content: 'Viewer trying to post' });
    expect(viewerComment.status).toBe(403);

    const outsiderComment = await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ content: 'Outsider trying to post' });
    expect(outsiderComment.status).toBe(403);

    // Member A adds a comment and edits it
    const addRes = await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${memberA.token}`)
      .send({ content: 'Initial draft ready' });
    expect(addRes.status).toBe(201);
    const memberCommentId = addRes.body.data.comment._id;

    // Member B cannot edit or delete Member A's comment
    const memberBEdit = await request(app)
      .patch(`/api/comments/${memberCommentId}`)
      .set('Authorization', `Bearer ${memberB.token}`)
      .send({ content: 'Tampered comment' });
    expect(memberBEdit.status).toBe(403);

    const memberBDelete = await request(app)
      .delete(`/api/comments/${memberCommentId}`)
      .set('Authorization', `Bearer ${memberB.token}`);
    expect(memberBDelete.status).toBe(403);

    // Member A edits own comment
    const editRes = await request(app)
      .patch(`/api/comments/${memberCommentId}`)
      .set('Authorization', `Bearer ${memberA.token}`)
      .send({ content: 'Updated comment text' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.comment.isEdited).toBe(true);

    // Owner posts a comment; Manager CANNOT delete Owner's comment, but CAN moderate Member A's
    const ownerCommentRes = await request(app)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ content: 'Owner guideline note' });
    const ownerCommentId = ownerCommentRes.body.data.comment._id;

    const managerDeleteOwner = await request(app)
      .delete(`/api/comments/${ownerCommentId}`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(managerDeleteOwner.status).toBe(403);

    const managerModerate = await request(app)
      .delete(`/api/comments/${memberCommentId}`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(managerModerate.status).toBe(200);

    // Verify comment listing & activity logs
    const commentsList = await request(app)
      .get(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${viewer.token}`);
    expect(commentsList.status).toBe(200);
    expect(commentsList.body.data.comments).toHaveLength(1);

    const activityRes = await request(app)
      .get(`/api/projects/${projectId}/activity`)
      .set('Authorization', `Bearer ${owner.token}`);
    const actions = activityRes.body.data.logs.map((l) => l.action);
    expect(actions).toContain('task_created');
    expect(actions).toContain('comment_added');
    expect(actions).toContain('comment_deleted');
  });
});
