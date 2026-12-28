import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AdminUserProfile,
  ApiErrorResponse,
  ApiSuccessResponse,
  LoginRequest,
  LoginResponseData,
} from '../models/auth.model';

interface StoredAdminSession {
  readonly accessToken: string;
  readonly expiresAtMs: number;
  readonly user: AdminUserProfile;
}

export type SessionEndReason = 'expired' | 'unauthorized';

const SESSION_STORAGE_KEY = 'examine_admin_session';

function decodeJwtExpiryMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sessionState = signal<StoredAdminSession | null>(this.loadInitialSession());

  readonly currentAdmin = computed<AdminUserProfile | null>(() => {
    const session = this.sessionState();
    if (!session || this.isSessionExpired(session)) {
      return null;
    }
    return session.user;
  });

  readonly isAuthenticated = computed<boolean>(() => this.currentAdmin() !== null);

  login(credentials: LoginRequest): Observable<LoginResponseData> {
    return this.http
      .post<ApiSuccessResponse<LoginResponseData>>(`${environment.apiBaseUrl}/auth/login`, {
        email: credentials.email.trim(),
        password: credentials.password,
      })
      .pipe(
        map((response) => response.data),
        tap((data) => {
          this.saveSession(data.accessToken, data.user);
        }),
      );
  }

  fetchCurrentAdmin(): Observable<AdminUserProfile> {
    return this.http
      .get<ApiSuccessResponse<{ admin: AdminUserProfile }>>(`${environment.apiBaseUrl}/admin/me`)
      .pipe(map((response) => response.data.admin));
  }

  getValidToken(): string | null {
    const session = this.sessionState();
    if (!session) {
      return null;
    }
    if (this.isSessionExpired(session)) {
      this.clearSessionStorage();
      this.sessionState.set(null);
      return null;
    }
    return session.accessToken;
  }

  hasExpiredSession(): boolean {
    const session = this.sessionState();
    return session !== null && this.isSessionExpired(session);
  }

  clearSession(): void {
    this.clearSessionStorage();
    this.sessionState.set(null);
  }

  logout(reason?: SessionEndReason, redirectUrl?: string): void {
    this.clearSession();
    const queryParams: Record<string, string> = {};
    if (reason) {
      queryParams['reason'] = reason;
    }
    if (redirectUrl && redirectUrl.startsWith('/admin') && !redirectUrl.startsWith('/admin/login')) {
      queryParams['redirect'] = redirectUrl;
    }

    void this.router.navigate(['/admin/login'], {
      queryParams: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
  }

  extractErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to reach the authentication server. Please verify the API is running.';
      }
      const apiBody = error.error as Partial<ApiErrorResponse> | null;
      const apiMsg = apiBody?.error?.message;
      if (error.status === 401) {
        return apiMsg || 'Invalid email or password.';
      }
      if (error.status === 403) {
        return apiMsg || 'You do not have permission to access this resource.';
      }
      if (error.status === 400 && apiBody?.error?.details?.length) {
        return apiBody.error.details.map((d) => d.message).join(' ');
      }
      if (typeof apiMsg === 'string' && apiMsg.length > 0) {
        return apiMsg;
      }
    }
    return 'Authentication request failed. Please try again.';
  }

  private saveSession(accessToken: string, user: AdminUserProfile): void {
    const decodedExp = decodeJwtExpiryMs(accessToken);
    const expiresAtMs = decodedExp ?? Date.now() + 60 * 60 * 1000;
    const session: StoredAdminSession = { accessToken, expiresAtMs, user };

    this.sessionState.set(session);
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // In-memory signal still preserves session for active tab if storage is restricted
      }
    }
  }

  private loadInitialSession(): StoredAdminSession | null {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<StoredAdminSession>;
      if (
        typeof parsed.accessToken !== 'string' ||
        typeof parsed.expiresAtMs !== 'number' ||
        !parsed.user ||
        typeof parsed.user.email !== 'string'
      ) {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        return null;
      }
      if (Date.now() >= parsed.expiresAtMs) {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        return null;
      }
      return parsed as StoredAdminSession;
    } catch {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
  }

  private clearSessionStorage(): void {
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }

  private isSessionExpired(session: StoredAdminSession): boolean {
    return Date.now() >= session.expiresAtMs;
  }
}
