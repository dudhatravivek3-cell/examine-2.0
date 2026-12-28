import { AdminUser } from '../models/admin-user.model.js';
import { AppError } from '../utils/app-error.js';
import { hashPassword } from '../utils/password.util.js';
import { validateSchema } from '../validators/schema.validator.js';

export interface BootstrapAdminInput {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

export interface BootstrapAdminResult {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: 'super_admin';
  readonly isActive: true;
}

export interface BootstrapAdminRepository {
  existsByEmail(email: string): Promise<boolean>;
  createSuperAdmin(data: {
    readonly name: string;
    readonly email: string;
    readonly passwordHash: string;
  }): Promise<BootstrapAdminResult>;
}

const defaultRepository: BootstrapAdminRepository = {
  async existsByEmail(email: string): Promise<boolean> {
    const existing = await AdminUser.exists({ email }).exec();
    return existing !== null;
  },

  async createSuperAdmin(data): Promise<BootstrapAdminResult> {
    const created = await AdminUser.create({
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: 'super_admin',
      isActive: true,
    });

    return {
      id: String(created._id),
      name: created.name,
      email: created.email,
      role: 'super_admin',
      isActive: true,
    };
  },
};

export async function bootstrapSuperAdmin(
  input: BootstrapAdminInput,
  repository: BootstrapAdminRepository = defaultRepository,
): Promise<BootstrapAdminResult> {
  const validation = validateSchema(input, {
    name: { type: 'string', required: true, minLength: 2, maxLength: 100 },
    email: { type: 'email', required: true },
    password: {
      type: 'string',
      required: true,
      trim: false,
      minLength: 8,
      maxLength: 128,
      message: 'password must be between 8 and 128 characters',
    },
  });

  if (!validation.valid) {
    throw AppError.validation('Invalid super admin bootstrap input', validation.errors);
  }

  const name = validation.data['name'] as string;
  const email = (validation.data['email'] as string).toLowerCase();
  const password = validation.data['password'] as string;

  if (password.trim().length === 0) {
    throw AppError.validation('Invalid super admin bootstrap input', [
      { field: 'password', message: 'password cannot be whitespace only' },
    ]);
  }

  const duplicate = await repository.existsByEmail(email);
  if (duplicate) {
    throw AppError.conflict(`An admin account already exists for email: ${email}`);
  }

  const passwordHash = await hashPassword(password);

  try {
    return await repository.createSuperAdmin({ name, email, passwordHash });
  } catch (error) {
    const mongoErr = error as { code?: number };
    if (mongoErr?.code === 11000) {
      throw AppError.conflict(`An admin account already exists for email: ${email}`);
    }
    throw error;
  }
}
