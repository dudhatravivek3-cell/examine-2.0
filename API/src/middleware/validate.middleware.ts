import { NextFunction, Request, RequestHandler, Response } from 'express';
import { FieldError } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import { ObjectSchema, validateSchema } from '../validators/schema.validator.js';

export interface RequestValidationSchemas {
  readonly body?: ObjectSchema;
  readonly query?: ObjectSchema;
  readonly params?: ObjectSchema;
}

export function validateRequest(schemas: RequestValidationSchemas): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const allErrors: FieldError[] = [];
    const validated: Record<string, Record<string, unknown>> = {};

    if (schemas.params) {
      const result = validateSchema(req.params, schemas.params, 'params');
      allErrors.push(...result.errors);
      validated['params'] = result.data;
    }

    if (schemas.query) {
      const result = validateSchema(req.query, schemas.query, 'query');
      allErrors.push(...result.errors);
      validated['query'] = result.data;
    }

    if (schemas.body) {
      const result = validateSchema(req.body, schemas.body);
      allErrors.push(...result.errors);
      validated['body'] = result.data;
      if (result.valid) {
        req.body = result.data;
      }
    }

    if (allErrors.length > 0) {
      next(AppError.validation('Request validation failed', allErrors));
      return;
    }

    res.locals['validated'] = validated;
    next();
  };
}
