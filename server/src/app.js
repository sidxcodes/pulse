import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from './config.js';
import { errorHandler } from './utils/http.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import clubRoutes from './routes/clubs.js';
import gameRoutes from './routes/games.js';
import communityRoutes from './routes/community.js';
import notificationRoutes from './routes/notifications.js';
import demoRoutes from './routes/demo.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      // The map's OpenStreetMap tiles are refused without a Referer, so don't strip it entirely.
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  // Read NODE_ENV at call time so tests that set it after importing config stay quiet.
  if ((process.env.NODE_ENV || config.env) !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) =>
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
  );

  // Fail fast with a clear message instead of hanging when MongoDB is down.
  app.use('/api', (req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database is not connected. Start MongoDB. The server reconnects on its own.' });
    }
    next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/clubs', clubRoutes);
  app.use('/api/games', gameRoutes);
  app.use('/api/community', communityRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/demo', demoRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));

  // In production, serve the built React app from the same server.
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
