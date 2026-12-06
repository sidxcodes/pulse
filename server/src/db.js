import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from './config.js';

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.data/db');

let localServer = null;
let activeUri = null;

const isLocalUri = (uri) => /^mongodb:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(uri);

/**
 * The built-in database is only used in development, and only when MONGO_URI points at this
 * machine. If you set an Atlas (or other remote) URI and it fails, you get a clear error instead
 * of silently writing to a different database.
 */
export const canUseLocalFallback = () => config.localDb && config.env !== 'production' && isLocalUri(config.mongoUri);

const localUri = () => `mongodb://127.0.0.1:${config.localDbPort}/pulse`;

async function tryConnect(uri, timeoutMS) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: timeoutMS });
    activeUri = uri;
    return true;
  } catch {
    await mongoose.disconnect().catch(() => {});
    return false;
  }
}

async function startLocalServer(log) {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  log('[pulse] No MongoDB running, so PULSE is starting its own local database.');
  log('         The first time, this downloads MongoDB (a few hundred MB). Later starts take a second.');
  localServer = await MongoMemoryServer.create({
    instance: { port: config.localDbPort, dbPath: DATA_DIR, storageEngine: 'wiredTiger', dbName: 'pulse' },
  });
  return localServer.getUri('pulse');
}

/** Connects mongoose and returns the URI in use. Throws when no database can be reached. */
export async function connectMongo({ log = console.log } = {}) {
  if (mongoose.connection.readyState === 1) return activeUri;
  const fallback = canUseLocalFallback();

  if (await tryConnect(config.mongoUri, fallback ? 2500 : 5000)) return activeUri;
  if (!fallback) throw new Error(`Could not connect to MongoDB at ${config.mongoUri}`);

  // A built-in database from another PULSE process (server or seed script) may already be up.
  if (await tryConnect(localUri(), 1500)) return activeUri;

  const uri = await startLocalServer(log);
  if (!(await tryConnect(uri, 10000))) throw new Error('The built-in MongoDB started but could not be reached');
  return activeUri;
}

export async function disconnectMongo() {
  await mongoose.disconnect().catch(() => {});
  if (localServer) {
    await localServer.stop({ doCleanup: false }).catch(() => {});
    localServer = null;
  }
}

export const describeUri = (uri) => (uri ? uri.replace(/\/\/[^@/]+@/, '//***@') : '');
export const usingLocalServer = () => !!localServer || activeUri === localUri();
