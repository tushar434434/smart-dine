export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export const Errors = {
  unauthorized: (msg = 'Authentication required') => new AppError(msg, 401, 'UNAUTHORIZED'),
  forbidden: (msg = 'Insufficient permissions') => new AppError(msg, 403, 'FORBIDDEN'),
  notFound: (msg = 'Resource not found') => new AppError(msg, 404, 'NOT_FOUND'),
  conflict: (msg: string, code = 'CONFLICT') => new AppError(msg, 409, code),
  badRequest: (msg: string, code = 'BAD_REQUEST') => new AppError(msg, 400, code),
};
