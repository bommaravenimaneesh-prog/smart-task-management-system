import { describe, expect, it } from 'vitest';
import { connectDatabase, getDatabaseStatus } from '../../src/config/db.js';
import { validateMongoUri } from '../../src/config/env.js';

describe('Database Configuration Handling', () => {
  it('throws a clear error when MONGO_URI is missing', () => {
    expect(() => validateMongoUri('')).toThrow(
      'MONGO_URI environment variable is missing.'
    );
  });

  it('rejects malformed database URI schemes', () => {
    expect(() => validateMongoUri('https://example.com/db')).toThrow(
      'MONGO_URI must start with mongodb:// or mongodb+srv://.'
    );
  });

  it('accepts valid mongodb:// and mongodb+srv:// connection strings', () => {
    const atlasUri = 'mongodb+srv://demo:secret@cluster.mongodb.net/smart_tasks';
    const localUri = 'mongodb://127.0.0.1:27017/smart_tasks';

    expect(validateMongoUri(atlasUri)).toBe(atlasUri);
    expect(validateMongoUri(localUri)).toBe(localUri);
  });

  it('rejects connectDatabase cleanly when URI is missing without crashing process', async () => {
    await expect(connectDatabase('')).rejects.toThrow(
      'MONGO_URI environment variable is missing.'
    );
    expect(getDatabaseStatus().status).toBe('disconnected');
  });
});
