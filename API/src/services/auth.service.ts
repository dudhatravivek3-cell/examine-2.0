import { envConfig } from '../config/env.config.js';
import { AdminRole, AdminUser } from '../models/admin-user.model.js';
import { AppError } from '../utils/app-error.js';
import { signAccessToken } from '../utils/jwt.util.js';
import { verifyPassword } from '../utils/password.util.js';

export interface AdminRecordForAuth {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly role: AdminRole;
  readonly isActive: boolean;
  lastLoginAt?: Date;
  save?: () => Promise<unknown>;
}

export interface LoginResult {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: string;
  readonly user: {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    readonly role: AdminRole;
  };
}

export type FindAdminByEmailFn = (email: string) => Promise<AdminRecordForAuth | null>;

const defaultFindAdminByEmail: FindAdminByEmailFn = async (email: string) => {
  const doc = await AdminUser.findOne({ email }).select('+passwordHash').exec();
  if (!doc) {
    return null;
  }
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    role: doc.role,
    isActive: doc.isActive,
    get lastLoginAt() {
      return doc.lastLoginAt;
    },
    set lastLoginAt(value: Date | undefined) {
      doc.lastLoginAt = value;
    },
    save: () => doc.save(),
  };
};

export async function loginAdmin(
  email: string,
  password: string,
  findAdminByEmail: FindAdminByEmailFn = defaultFindAdminByEmail,
): Promise<LoginResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const admin = await findAdminByEmail(normalizedEmail);

  if (!admin || !admin.isActive) {
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await verifyPassword(password, admin.passwordHash);
  if (!passwordMatches) {
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (admin.save) {
    admin.lastLoginAt = new Date();
    await admin.save();
  }

  const expiresIn = process.env['JWT_EXPIRES_IN']?.trim() || envConfig.jwtExpiresIn;
  const accessToken = signAccessToken(
    {
      sub: admin.id,
      email: admin.email,
      role: admin.role,
    },
    { expiresIn },
  );

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn,
    user: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    },
  };
}
