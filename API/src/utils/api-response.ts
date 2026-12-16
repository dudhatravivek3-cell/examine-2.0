import { Response } from 'express';

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

export interface ApiSuccessResponse<T> {
  readonly success: true;
  readonly message: string;
  readonly data: T;
  readonly meta?: Record<string, unknown>;
}

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly FieldError[];
}

export interface ApiErrorResponse {
  readonly success: false;
  readonly error: ApiErrorBody;
}

export interface SendSuccessOptions<T> {
  readonly statusCode?: number;
  readonly message?: string;
  readonly data: T;
  readonly meta?: Record<string, unknown>;
}

export interface SendErrorOptions {
  readonly statusCode?: number;
  readonly code: string;
  readonly message: string;
  readonly details?: readonly FieldError[];
}

export function sendSuccess<T>(res: Response, options: SendSuccessOptions<T>): void {
  const { statusCode = 200, message = 'OK', data, meta } = options;
  const payload: ApiSuccessResponse<T> = meta
    ? { success: true, message, data, meta }
    : { success: true, message, data };

  res.status(statusCode).json(payload);
}

export function sendError(res: Response, options: SendErrorOptions): void {
  const { statusCode = 500, code, message, details } = options;
  const errorBody: ApiErrorBody =
    details && details.length > 0 ? { code, message, details } : { code, message };

  const payload: ApiErrorResponse = {
    success: false,
    error: errorBody,
  };

  res.status(statusCode).json(payload);
}
