import { NextFunction, Request, Response } from 'express';
import { Errors } from '../errors/AppError';
import { verifyAccessToken } from '../utils/jwt';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(Errors.unauthorized('Missing bearer token'));
  }

  try {
    const token = header.slice(7);
    const payload = verifyAccessToken(token);
    req.user = {
      userId: payload.sub,
      email: payload.email,
      globalRole: payload.globalRole,
    };
    return next();
  } catch {
    return next(Errors.unauthorized('Invalid or expired access token'));
  }
}

export function requirePlatformAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user || req.user.globalRole !== 'PLATFORM_SUPER_ADMIN') {
    return next(Errors.forbidden('Platform Super Admin privileges required'));
  }
  return next();
}
