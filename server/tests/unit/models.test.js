import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import {
  ActivityLog,
  Comment,
  Notification,
  Project,
  Task,
  User,
} from '../../src/models/index.js';

describe('Mongoose Schemas & Relationships', () => {
  it('validates User schema, role enum, and hides passwordHash on toJSON', async () => {
    const user = new User({
      name: 'Maneesh',
      email: 'maneesh@example.com',
      passwordHash: 'hashed-secret-value',
      role: 'manager',
    });

    await expect(user.validate()).resolves.toBeUndefined();
    const serialized = user.toJSON();
    expect(serialized.passwordHash).toBeUndefined();
    expect(serialized.email).toBe('maneesh@example.com');

    const invalidUser = new User({
      name: 'A',
      email: 'not-an-email',
      passwordHash: 'hash',
      role: 'superuser',
    });

    await expect(invalidUser.validate()).rejects.toMatchObject({
      name: 'ValidationError',
      errors: {
        name: expect.any(Object),
        email: expect.any(Object),
        role: expect.any(Object),
      },
    });
  });

  it('validates Project schema with owner and member role references', async () => {
    const ownerId = new mongoose.Types.ObjectId();
    const memberId = new mongoose.Types.ObjectId();

    const project = new Project({
      name: 'Core Task Engine',
      description: 'Relational task management workspace',
      status: 'active',
      owner: ownerId,
      members: [{ user: memberId, role: 'member' }],
    });

    await expect(project.validate()).resolves.toBeUndefined();
    expect(project.members).toHaveLength(1);
    expect(project.members[0].role).toBe('member');
  });

  it('validates Task schema and computes isOverdue virtual accurately', async () => {
    const projectId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();

    const pastTask = new Task({
      title: 'Verify deadline detection',
      project: projectId,
      createdBy: userId,
      status: 'in_progress',
      priority: 'critical',
      deadline: new Date('2020-01-01T00:00:00.000Z'),
    });

    await expect(pastTask.validate()).resolves.toBeUndefined();
    expect(pastTask.isOverdue).toBe(true);

    pastTask.status = 'completed';
    expect(pastTask.isOverdue).toBe(false);
  });

  it('validates Comment, Notification, and ActivityLog schemas', async () => {
    const userId = new mongoose.Types.ObjectId();
    const projectId = new mongoose.Types.ObjectId();
    const taskId = new mongoose.Types.ObjectId();

    const comment = new Comment({
      task: taskId,
      project: projectId,
      author: userId,
      content: 'Ready for code review',
    });
    await expect(comment.validate()).resolves.toBeUndefined();

    const notification = new Notification({
      recipient: userId,
      actor: userId,
      type: 'task_assigned',
      title: 'New task assigned',
      message: 'You were assigned to Verify deadline detection',
      project: projectId,
      task: taskId,
    });
    await expect(notification.validate()).resolves.toBeUndefined();

    const activity = new ActivityLog({
      project: projectId,
      task: taskId,
      actor: userId,
      action: 'task_created',
      summary: 'Created task Verify deadline detection',
    });
    await expect(activity.validate()).resolves.toBeUndefined();
  });
});
