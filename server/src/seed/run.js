// Usage: npm run seed            -> demo data around DEMO_LAT/DEMO_LNG (Mangaluru by default)
//        npm run seed -- 19.07 72.87  -> demo data around any lat/lng
import mongoose from 'mongoose';
import { config } from '../config.js';
import { connectMongo, disconnectMongo } from '../db.js';
import { seedDemo, ensureDemoAccount, DEMO_ACCOUNT } from './seed.js';

const [latArg, lngArg] = process.argv.slice(2).map(Number);
const center = Number.isFinite(latArg) && Number.isFinite(lngArg) ? { lat: latArg, lng: lngArg } : config.demoCenter;

try {
  await connectMongo();
  await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
  const demo = await ensureDemoAccount();
  const result = await seedDemo(center, { activeUserId: demo._id });
  console.log(`Seeded around ${center.lat}, ${center.lng}:`, result);
  console.log(`Log in with ${DEMO_ACCOUNT.email} / ${DEMO_ACCOUNT.password}`);
} catch (e) {
  console.error('Seed failed:', e.message);
  process.exitCode = 1;
} finally {
  await disconnectMongo();
}
