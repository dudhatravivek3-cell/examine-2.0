import jwt, { SignOptions } from 'jsonwebtoken';
import { envConfig, validateJwtExpiresIn, validateJwtSecret } from '../config/env.config.js';
import type { AdminRole } from '../models/admin-user.model.js';
import { AppError } from './app-error.js';

export interface AdminTokenPayload {
  readonly sub: string;
  readonly email: string;
  readonly role: AdminRole;
  readonly type: 'access';
}

export interface SignTokenOptions {
  readonly secret?: string;
  readonly expiresIn?: string | number;
}

function getActiveSecret(override?: string): string {
  return validateJwtSecret(override ?? process.env['JWT_SECRET'] ?? envConfig.jwtSecret);
}

function getActiveExpiresIn(override?: string | number): SignOptions['expiresIn'] {
  if (typeof override === 'number') {
    return override;
  }
  return validateJwtExpiresIn(
    override ?? process.env['JWT_EXPIRES_IN'] ?? envConfig.jwtExpiresIn,
  ) as SignOptions['expiresIn'];
}

export function signAccessToken(
  payload: Omit<AdminTokenPayload, 'type'>,
  options?: SignTokenOptions,
): string {
  const secret = getActiveSecret(options?.secret);
  const expiresIn = getActiveExpiresIn(options?.expiresIn);

  const tokenPayload: AdminTokenPayload = {
    ...payload,
    type: 'access',
  };

  return jwt.sign(tokenPayload, secret, {
    algorithm: 'HS256',
    expiresIn,
  });
}

export function verifyAccessToken(token: string, secretOverride?: string): AdminTokenPayload {
  const secret = getActiveSecret(secretOverride);

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
    });

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof decoded['email'] !== 'string' ||
      typeof decoded['role'] !== 'string' ||
      decoded['type'] !== 'access'
    ) {
      throw AppError.unauthorized('Invalid authentication token');
    }

    return {
      sub: decoded.sub,
      email: decoded['email'],
      role: decoded['role'] as AdminRole,
      type: 'access',
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw AppError.unauthorized('Authentication token has expired', 'TOKEN_EXPIRED');
    }
    throw AppError.unauthorized('Invalid authentication token');
  }
}
