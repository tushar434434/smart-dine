import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { Errors } from '../errors/AppError';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return next(Errors.badRequest(`${firstIssue.path.join('.')}: ${firstIssue.message}`, 'VALIDATION_ERROR'));
    }
    req.body = result.data;
    return next();
  };
}
