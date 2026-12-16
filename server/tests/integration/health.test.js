import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../../src/app.js';
import { startTestDatabase, stopTestDatabase } from '../setup/testDb.js';

describe('Health Endpoint & Express Core Integration', () => {
  it('returns 200 OK on GET /api/health with security headers before DB connection', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('smart-task-management-api');
    expect(response.body.database).toEqual({
      readyState: 0,
      status: 'disconnected',
      name: null,
    });
  });

  it('returns normalized 404 JSON from centralized error middleware for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.status).toBe('fail');
    expect(response.body.message).toContain('Route not found');
  });

  describe('With In-Memory MongoDB Connected', () => {
    beforeAll(async () => {
      await startTestDatabase();
    });

    afterAll(async () => {
      await stopTestDatabase();
    });

    it('reports live database status as connected on GET /api/health', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body.database.readyState).toBe(1);
      expect(response.body.database.status).toBe('connected');
      expect(typeof response.body.database.name).toBe('string');
    });
  });
});
