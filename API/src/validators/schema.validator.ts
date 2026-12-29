import { FieldError } from '../utils/api-response.js';

export type FieldType = 'string' | 'number' | 'boolean' | 'email' | 'objectId' | 'array' | 'object';

export interface FieldRule {
  readonly type: FieldType;
  readonly required?: boolean;
  readonly trim?: boolean;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly min?: number;
  readonly max?: number;
  readonly integer?: boolean;
  readonly pattern?: RegExp;
  readonly enumValues?: readonly string[];
  readonly message?: string;
  readonly custom?: (value: unknown) => string | null;
}

export type ObjectSchema = Readonly<Record<string, FieldRule>>;

export interface ValidationResult {
  readonly valid: boolean;
  readonly data: Record<string, unknown>;
  readonly errors: readonly FieldError[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

function isMissing(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

function validateStringLike(
  field: string,
  raw: unknown,
  rule: FieldRule,
): { value: string | null; error: string | null } {
  if (typeof raw !== 'string') {
    return { value: null, error: rule.message ?? `${field} must be a string` };
  }

  const normalized = rule.trim === false ? raw : raw.trim();

  if (rule.type === 'email' && !EMAIL_REGEX.test(normalized)) {
    return { value: null, error: rule.message ?? `${field} must be a valid email address` };
  }

  if (rule.type === 'objectId' && !OBJECT_ID_REGEX.test(normalized)) {
    return { value: null, error: rule.message ?? `${field} must be a valid identifier` };
  }

  if (rule.minLength !== undefined && normalized.length < rule.minLength) {
    return {
      value: null,
      error: rule.message ?? `${field} must be at least ${rule.minLength} characters`,
    };
  }

  if (rule.maxLength !== undefined && normalized.length > rule.maxLength) {
    return {
      value: null,
      error: rule.message ?? `${field} must be at most ${rule.maxLength} characters`,
    };
  }

  if (rule.enumValues && !rule.enumValues.includes(normalized)) {
    return {
      value: null,
      error: rule.message ?? `${field} must be one of: ${rule.enumValues.join(', ')}`,
    };
  }

  if (rule.pattern && !rule.pattern.test(normalized)) {
    return { value: null, error: rule.message ?? `${field} has an invalid format` };
  }

  return { value: normalized, error: null };
}

function validateNumber(
  field: string,
  raw: unknown,
  rule: FieldRule,
): { value: number | null; error: string | null } {
  const num =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw)
        : Number.NaN;

  if (!Number.isFinite(num)) {
    return { value: null, error: rule.message ?? `${field} must be a valid number` };
  }

  if (rule.integer && !Number.isInteger(num)) {
    return { value: null, error: rule.message ?? `${field} must be an integer` };
  }

  if (rule.min !== undefined && num < rule.min) {
    return { value: null, error: rule.message ?? `${field} must be at least ${rule.min}` };
  }

  if (rule.max !== undefined && num > rule.max) {
    return { value: null, error: rule.message ?? `${field} must be at most ${rule.max}` };
  }

  return { value: num, error: null };
}

function validateBoolean(
  field: string,
  raw: unknown,
  rule: FieldRule,
): { value: boolean | null; error: string | null } {
  if (typeof raw === 'boolean') {
    return { value: raw, error: null };
  }
  if (raw === 'true' || raw === 'false') {
    return { value: raw === 'true', error: null };
  }
  return { value: null, error: rule.message ?? `${field} must be a boolean` };
}

function validateField(
  field: string,
  raw: unknown,
  rule: FieldRule,
): { value: unknown; error: string | null } {
  if (rule.type === 'string' || rule.type === 'email' || rule.type === 'objectId') {
    return validateStringLike(field, raw, rule);
  }
  if (rule.type === 'number') {
    return validateNumber(field, raw, rule);
  }
  if (rule.type === 'boolean') {
    return validateBoolean(field, raw, rule);
  }
  if (rule.type === 'array') {
    if (!Array.isArray(raw)) {
      return { value: null, error: rule.message ?? `${field} must be an array` };
    }
    if (rule.minLength !== undefined && raw.length < rule.minLength) {
      return {
        value: null,
        error: rule.message ?? `${field} must contain at least ${rule.minLength} item(s)`,
      };
    }
    if (rule.maxLength !== undefined && raw.length > rule.maxLength) {
      return {
        value: null,
        error: rule.message ?? `${field} must contain at most ${rule.maxLength} item(s)`,
      };
    }
    return { value: raw, error: null };
  }
  if (rule.type === 'object') {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return { value: null, error: rule.message ?? `${field} must be an object` };
    }
    return { value: raw, error: null };
  }
  return { value: raw, error: null };
}

export function validateSchema(
  input: unknown,
  schema: ObjectSchema,
  prefix?: string,
): ValidationResult {
  const source =
    input !== null && typeof input === 'object' && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};

  const sanitized: Record<string, unknown> = {};
  const errors: FieldError[] = [];

  for (const [key, rule] of Object.entries(schema)) {
    const fieldPath = prefix ? `${prefix}.${key}` : key;
    const raw = source[key];

    if (isMissing(raw)) {
      if (rule.required) {
        errors.push({ field: fieldPath, message: rule.message ?? `${key} is required` });
      }
      continue;
    }

    const result = validateField(key, raw, rule);
    if (result.error) {
      errors.push({ field: fieldPath, message: result.error });
      continue;
    }

    if (rule.custom) {
      const customErr = rule.custom(result.value);
      if (customErr) {
        errors.push({ field: fieldPath, message: customErr });
        continue;
      }
    }

    sanitized[key] = result.value;
  }

  return {
    valid: errors.length === 0,
    data: sanitized,
    errors,
  };
}
