import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { envConfig } from '../config/env.config.js';
import { FieldError, sendError } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';

export { AppError as HttpError } from '../utils/app-error.js';

interface BodyParserError extends Error {
  type?: string;
  status?: number;
}

interface MongoLikeError extends Error {
  code?: number;
  path?: string;
  errors?: Record<string, { message: string }>;
  keyValue?: Record<string, unknown>;
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) {
    return;
  }

  const bodyErr = err as BodyParserError;
  if (bodyErr instanceof SyntaxError && bodyErr.type === 'entity.parse.failed') {
    sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON payload in request body',
    });
    return;
  }

  if (bodyErr.type === 'entity.too.large') {
    sendError(res, {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload exceeds the allowed size limit',
    });
    return;
  }

  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      sendError(res, {
        statusCode: 413,
        code: 'FILE_TOO_LARGE',
        message: 'Uploaded file exceeds the maximum allowed size limit',
        details: [{ field: 'file', message: 'File exceeds maximum allowed size' }],
      });
      return;
    }

    sendError(res, {
      statusCode: 400,
      code: 'INVALID_UPLOAD',
      message: err.message || 'Invalid file upload request',
      details: [{ field: err.field || 'file', message: err.message }],
    });
    return;
  }

  if (err instanceof AppError) {
    sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
    return;
  }

  if (err.name === 'CastError') {
    const castErr = err as MongoLikeError;
    const field = castErr.path || 'id';
    sendError(res, {
      statusCode: 400,
      code: 'INVALID_ID',
      message: `Invalid value provided for ${field}`,
      details: [{ field, message: `Invalid format for ${field}` }],
    });
    return;
  }

  if (err.name === 'ValidationError') {
    const mongooseErr = err as MongoLikeError;
    const details: FieldError[] = Object.entries(mongooseErr.errors ?? {}).map(([field, item]) => ({
      field,
      message: item.message,
    }));
    sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details,
    });
    return;
  }

  const mongoErr = err as MongoLikeError;
  if (mongoErr.code === 11000) {
    const duplicateFields = Object.keys(mongoErr.keyValue ?? {});
    const details: FieldError[] = duplicateFields.map((field) => ({
      field,
      message: `${field} already exists`,
    }));
    sendError(res, {
      statusCode: 409,
      code: 'CONFLICT',
      message: 'Duplicate resource conflict',
      details,
    });
    return;
  }

  if (err.message.includes('not allowed by CORS')) {
    sendError(res, {
      statusCode: 403,
      code: 'CORS_FORBIDDEN',
      message: 'Origin is not allowed by CORS',
    });
    return;
  }

  console.error(`[${envConfig.appName}] Unexpected error:`, err.message);

  sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message:
      envConfig.nodeEnv === 'production'
        ? 'Internal server error'
        : err.message || 'Internal server error',
  });
}
