import express from 'express';
import cors from 'cors';

import ticketRoutes from './routes/ticketRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import authRoutes from './routes/authRoutes.js';

export function createApp(env) {
  const secure = env.NODE_ENV === 'production';
  const origins = (env.CLIENT_ORIGINS ?? (secure ? '' : 'http://localhost:5173'))
    .split(',').map(value => value.trim());
  if (!env.JWT_SECRET || env.JWT_SECRET.trim().length < 32 ||
      origins.some(origin => !origin.startsWith(secure ? 'https://' : 'http') ||
        !/^https?:\/\//.test(origin) || new URL(origin).origin !== origin))
    throw new Error('Invalid JWT_SECRET or CLIENT_ORIGINS');

  const app = express();
  app.disable('x-powered-by');
  app.locals.secret = env.JWT_SECRET;
  app.locals.cookie = { httpOnly: true, secure, sameSite: secure ? 'none' : 'lax', path: '/' };
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const origin = req.get('Origin');
    const write = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if ((origin && !origins.includes(origin)) ||
        (write && (!origin || req.get('X-OpsDesk') !== '1')))
      return res.status(403).json({ message: 'Request origin or CSRF header rejected' });
    next();
  });
  app.use(cors({ origin: origins, credentials: true, allowedHeaders: ['Content-Type', 'X-OpsDesk'] }));
  app.use(express.json({ limit: '32kb' }));
  const attempts = new Map();
  app.use(['/api/auth/login', '/api/auth/register'], (req, res, next) => {
    const now = Date.now();
    let bucket = attempts.get(req.ip);
    if (!bucket || now >= bucket.until) {
      for (const [ip, entry] of attempts) if (now >= entry.until) attempts.delete(ip);
      bucket = { count: 0, until: now + 15 * 60 * 1000 };
      attempts.set(req.ip, bucket);
    }
    if (bucket.count >= 10) {
      res.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
      return res.status(429).json({ message: 'Too many attempts. Try again later.' });
    }
    bucket.count++;
    res.once('finish', () => { if (res.statusCode < 400) bucket.count--; });
    next();
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/tickets', ticketRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.get('/api/health', (req, res) => res.json({ success: true, message: 'OpsDesk API is running' }));
  app.use((req, res) => res.status(404).json({ message: 'Not found' }));
  app.use((error, req, res, next) => {
    if (error.code === 11000) return res.status(409).json({ message: 'Email already registered' });
    if (error.name === 'ValidationError') {
      const errors = Object.fromEntries(Object.entries(error.errors).map(([field, issue]) => [field, issue.message]));
      return res.status(400).json({ message: Object.values(errors).join(', '), errors });
    }
    const status = [400, 413, 415].includes(error.status) ? error.status : 500;
    res.status(status).json({ message: status === 500 ? 'Internal server error' : 'Invalid request body' });
  });
  return app;
}
