import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';

let mongoServer;

export async function startTestDatabase() {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await connectDatabase(uri);
  return uri;
}

export async function clearTestDatabase() {
  const { collections } = mongoose.connection;
  await Promise.all(
    Object.values(collections).map((collection) => collection.deleteMany({}))
  );
}

export async function stopTestDatabase() {
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}
