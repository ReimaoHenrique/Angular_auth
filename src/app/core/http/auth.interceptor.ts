import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { API_ENDPOINTS } from '../api/api-endpoints';
import { SKIP_AUTH } from './auth-http-context';

function withAuthorization(request: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return request.clone({
    setHeaders: { Authorization: `Bearer ${token}` },
  });
}

export const authInterceptor: HttpInterceptorFn = (
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> => {
  const isAelApiRequest =
    request.url.startsWith(API_ENDPOINTS.auth) || request.url.startsWith(API_ENDPOINTS.perfil);

  if (request.context.get(SKIP_AUTH) || !isAelApiRequest) {
    return next(request);
  }

  const auth = inject(AuthService);
  const accessToken = auth.getAccessToken();
  const initialRequest = accessToken ? withAuthorization(request, accessToken) : request;

  return next(initialRequest).pipe(
    catchError((error: unknown) => {
      const shouldTryRefresh = error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403);
      if (!shouldTryRefresh || auth.isRefreshRequest(request.url)) {
        return throwError(() => error);
      }

      return auth.refresh().pipe(
        switchMap((authState) => next(withAuthorization(request, authState.accessToken))),
        catchError((refreshError) => {
          auth.signOut();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
