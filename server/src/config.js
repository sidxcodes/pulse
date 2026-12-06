import 'dotenv/config';

const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== '' && v !== undefined ? n : fallback;
};

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: num(process.env.PORT, 5050),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pulse',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  allowDemoSeed: process.env.ALLOW_DEMO_SEED !== 'false',
  // Check demo spots against the OpenStreetMap map so no pin lands on water (needs internet).
  demoLandCheck: process.env.DEMO_LAND_CHECK !== 'false',
  demoCenter: { lat: num(process.env.DEMO_LAT, 12.8698), lng: num(process.env.DEMO_LNG, 74.843) },
  checkinRadiusM: num(process.env.CHECKIN_RADIUS_M, 300),
  // Development only: start a built-in MongoDB when none is running on this machine.
  localDb: process.env.LOCAL_DB !== 'false',
  localDbPort: num(process.env.LOCAL_DB_PORT, 27018),
  freeHostLimit: 3,
};

if (config.env === 'production' && config.jwtSecret === 'dev-only-secret-change-me') {
  console.warn('[pulse] JWT_SECRET is not set. Set it before deploying.');
}
