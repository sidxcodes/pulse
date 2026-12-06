import http from 'node:http';
import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { attachSocket } from './socket.js';
import { connectMongo, disconnectMongo, describeUri, usingLocalServer } from './db.js';
import { Club } from './models/index.js';
import { seedDemo, ensureDemoAccount, DEMO_ACCOUNT } from './seed/seed.js';

const app = createApp();
const server = http.createServer(app);
attachSocket(server);

let connecting = false;
let shuttingDown = false;

async function connectDb() {
  if (connecting || shuttingDown) return;
  connecting = true;
  try {
    const uri = await connectMongo();
    await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
    console.log(`[pulse] MongoDB connected (${usingLocalServer() ? 'built-in local database' : describeUri(uri)})`);
    if (config.allowDemoSeed) {
      const demo = await ensureDemoAccount();
      if ((await Club.estimatedDocumentCount()) === 0) {
        const r = await seedDemo(config.demoCenter, { activeUserId: demo._id });
        console.log(`[pulse] Demo data created: ${r.clubs} clubs, ${r.games} games, ${r.players} players`);
      }
      console.log(`[pulse] Demo login: ${DEMO_ACCOUNT.email} / ${DEMO_ACCOUNT.password}`);
    }
    connecting = false;
  } catch (e) {
    await mongoose.disconnect().catch(() => {});
    connecting = false;
    console.error(`[pulse] Could not connect to MongoDB at ${describeUri(config.mongoUri)}`);
    console.error(`         ${e.message}`);
    console.error('         Start MongoDB (or set MONGO_URI in server/.env). Retrying in 5 seconds...');
    setTimeout(connectDb, 5000);
  }
}

// If we were using a built-in database that another PULSE process owned and it went away
// (for example that process was restarted), start our own instead of waiting forever.
mongoose.connection.on('disconnected', () => {
  if (shuttingDown || connecting || !usingLocalServer()) return;
  setTimeout(async () => {
    if (shuttingDown || mongoose.connection.readyState === 1) return;
    console.warn('[pulse] Lost the local database, reconnecting...');
    await mongoose.disconnect().catch(() => {});
    connectDb();
  }, 4000).unref();
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`[pulse] Port ${config.port} is already in use. Stop the other app or set PORT in server/.env.`);
    process.exit(1);
  }
  throw e;
});

server.listen(config.port, () => {
  console.log(`[pulse] API running on http://localhost:${config.port}`);
  connectDb();
});

const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  setTimeout(() => process.exit(0), 4000).unref();
  server.close();
  await disconnectMongo();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
