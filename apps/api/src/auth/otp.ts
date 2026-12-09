import crypto from 'node:crypto';
import type { Role } from '@uxr/shared/types';
import { config } from '../config';
import { pool } from '../db/pool';
import { HttpError } from '../lib/http';

// Login OTPs. In development the code is echoed back (OTP_DEV_ECHO) so you can test
// without an SMS provider. For production, plug an SMS sender (MSG91, Twilio, Firebase) into sendSms().

function hash(phone: string, role: Role, code: string) {
  return crypto.createHmac('sha256', config.JWT_SECRET).update(`${phone}|${role}|${code}`).digest('hex');
}

async function sendSms(phone: string, code: string) {
  if (config.NODE_ENV !== 'test') console.log(`[otp] ${phone} -> ${code}`);
}

export async function requestOtp(phone: string, role: Role): Promise<{ devCode?: string }> {
  if (role === 'admin') {
    const { rowCount } = await pool.query(`SELECT 1 FROM users WHERE phone = $1 AND role = 'admin'`, [phone]);
    if (!rowCount) throw new HttpError(403, 'forbidden', 'Not an admin');
  }
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  await pool.query(
    `INSERT INTO otp_codes (phone, role, code_hash, expires_at, attempts)
     VALUES ($1, $2, $3, now() + make_interval(secs => $4), 0)
     ON CONFLICT (phone, role) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0`,
    [phone, role, hash(phone, role, code), config.otp.ttlSec],
  );
  await sendSms(phone, code);
  return config.OTP_DEV_ECHO ? { devCode: code } : {};
}

/** Verifies and consumes the OTP. Throws on failure. */
export async function verifyOtp(phone: string, role: Role, code: string): Promise<void> {
  const { rows } = await pool.query<{ code_hash: string; expired: boolean; attempts: number }>(
    `SELECT code_hash, expires_at < now() AS expired, attempts FROM otp_codes WHERE phone = $1 AND role = $2`,
    [phone, role],
  );
  const row = rows[0];
  if (!row || row.expired) throw new HttpError(400, 'otp_invalid', 'Code expired — request a new one');
  if (row.attempts >= config.otp.maxAttempts) throw new HttpError(429, 'otp_locked', 'Too many attempts — request a new code');

  const ok = crypto.timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(hash(phone, role, code)));
  if (!ok) {
    await pool.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = $1 AND role = $2', [phone, role]);
    throw new HttpError(400, 'otp_invalid', 'Wrong code');
  }
  await pool.query('DELETE FROM otp_codes WHERE phone = $1 AND role = $2', [phone, role]);
}
