import { Injectable, computed, signal } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable, finalize, map, shareReplay, tap, throwError } from 'rxjs';
import { API_ENDPOINTS } from '../core/api/api-endpoints';
import { SKIP_AUTH } from '../core/http/auth-http-context';

export type AuthState = {
  accessToken: string;
  refreshToken: string;
  email: string;
};

const STORAGE_KEY = 'portal_auth';

function getStorage(): Storage | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  if (typeof localStorage.getItem !== 'function') {
    return null;
  }
  return localStorage;
}

function readStoredAuth(): AuthState | null {
  const storage = getStorage();
  if (!storage) {
    return null;
  }

  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as AuthState;
    if (!parsed?.accessToken || !parsed?.refreshToken || !parsed?.email) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly state = signal<AuthState | null>(readStoredAuth());
  readonly authState = this.state.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.state()?.accessToken));
  private refreshInFlight$: Observable<AuthState> | null = null;

  constructor(private readonly http: HttpClient) {}

  signIn(email: string, password: string): Observable<AuthState> {
    return this.http
      .post<{ accessToken: string; refreshToken: string }>(
        `${API_ENDPOINTS.auth}/auth/login`,
        {
          email,
          password,
        },
        { context: new HttpContext().set(SKIP_AUTH, true) },
      )
      .pipe(
        map((response) => ({
          email,
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
        })),
        tap((auth) => this.persist(auth)),
      );
  }

  refresh(): Observable<AuthState> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const refreshToken = this.state()?.refreshToken;
    if (!refreshToken) {
      return throwError(() => new Error('Refresh token ausente.'));
    }

    this.refreshInFlight$ = this.http
      .post<{
        accessToken: string;
        refreshToken: string;
      }>(`${API_ENDPOINTS.auth}/auth/refresh`, { refreshToken }, {
        context: new HttpContext().set(SKIP_AUTH, true),
      })
      .pipe(
        map((response) => ({
          email: this.state()?.email ?? '',
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
        })),
        tap((auth) => this.persist(auth)),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay(1),
      );

    return this.refreshInFlight$;
  }

  signOut(): void {
    this.refreshInFlight$ = null;
    this.state.set(null);
    const storage = getStorage();
    storage?.removeItem(STORAGE_KEY);
  }

  getAccessToken(): string | null {
    return this.state()?.accessToken ?? null;
  }

  isRefreshRequest(url: string): boolean {
    return url.startsWith(`${API_ENDPOINTS.auth}/auth/refresh`);
  }

  private persist(auth: AuthState): void {
    this.state.set(auth);
    const storage = getStorage();
    storage?.setItem(STORAGE_KEY, JSON.stringify(auth));
  }
}
