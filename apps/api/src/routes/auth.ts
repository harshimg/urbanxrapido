import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config';
import { pool } from '../db/pool';
import { requestOtp, verifyOtp } from '../auth/otp';
import { me, requireAuth, signToken } from '../auth/jwt';
import { HttpError } from '../lib/http';

export const authRouter = Router();

const phone = z.string().regex(/^\+\d{10,15}$/, 'Use international format, e.g. +919876543210');
const role = z.enum(['customer', 'provider', 'admin']);

const otpLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: config.NODE_ENV === 'test' ? 1000 : 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

authRouter.post('/otp/request', otpLimiter, async (req, res) => {
  const body = z.object({ phone, role }).parse(req.body);
  const result = await requestOtp(body.phone, body.role);
  res.json({ sent: true, ...result });
});

authRouter.post('/otp/verify', otpLimiter, async (req, res) => {
  const body = z
    .object({ phone, role, code: z.string().regex(/^\d{6}$/), name: z.string().trim().min(1).max(60).optional() })
    .parse(req.body);
  await verifyOtp(body.phone, body.role, body.code);

  // Customers and providers sign up on first login; admins must already exist.
  const { rows } = await pool.query(
    `INSERT INTO users (phone, role, name) VALUES ($1, $2, $3)
     ON CONFLICT (phone, role) DO UPDATE SET name = COALESCE(users.name, EXCLUDED.name)
     RETURNING id, phone, role, name`,
    [body.phone, body.role, body.name ?? null],
  );
  const user = rows[0];
  res.json({ token: signToken({ id: user.id, role: user.role }), user });
});

authRouter.get('/me', requireAuth(), async (req, res) => {
  const { rows } = await pool.query('SELECT id, phone, role, name FROM users WHERE id = $1', [me(req).id]);
  if (!rows[0]) throw new HttpError(404, 'user_not_found');
  res.json(rows[0]);
});

authRouter.patch('/me', requireAuth(), async (req, res) => {
  const body = z.object({ name: z.string().trim().min(1).max(60) }).parse(req.body);
  const { rows } = await pool.query('UPDATE users SET name = $2 WHERE id = $1 RETURNING id, phone, role, name', [
    me(req).id,
    body.name,
  ]);
  res.json(rows[0]);
});
