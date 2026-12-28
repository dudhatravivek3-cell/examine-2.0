export type AdminRole = 'super_admin' | 'admin' | 'editor';

export interface AdminUserProfile {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: AdminRole;
}

export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface LoginResponseData {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: string;
  readonly user: AdminUserProfile;
}

export interface ApiSuccessResponse<T, M = Record<string, unknown>> {
  readonly success: true;
  readonly message: string;
  readonly data: T;
  readonly meta?: M;
}

export interface ApiFieldError {
  readonly field: string;
  readonly message: string;
}

export interface ApiErrorResponse {
  readonly success: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: readonly ApiFieldError[];
  };
}
