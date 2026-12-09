import jwt from 'jsonwebtoken';
import type { RequestHandler } from 'express';
import type { Role } from '@uxr/shared/types';
import { config } from '../config';
import { HttpError } from '../lib/http';

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ role: user.role }, config.JWT_SECRET, {
    subject: user.id,
    expiresIn: config.jwtTtl,
    algorithm: 'HS256',
  } as jwt.SignOptions);
}

export function verifyToken(token: string): AuthUser {
  const payload = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  if (!payload.sub || !payload.role) throw new Error('bad token');
  return { id: payload.sub, role: payload.role as Role };
}

/** Requires a valid Bearer token whose role is one of `roles`. */
export function requireAuth(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next(new HttpError(401, 'unauthenticated', 'Missing bearer token'));
    try {
      req.user = verifyToken(token);
    } catch {
      return next(new HttpError(401, 'unauthenticated', 'Invalid or expired token'));
    }
    if (roles.length && !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'forbidden', 'Not allowed for your role'));
    }
    next();
  };
}

export function me(req: Express.Request): AuthUser {
  if (!req.user) throw new HttpError(401, 'unauthenticated');
  return req.user;
}
