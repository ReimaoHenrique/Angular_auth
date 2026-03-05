import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINTS } from '../core/api/api-endpoints';

export type ProfileUser = {
  id: string;
  email: string;
  name?: string;
  [key: string]: unknown;
};

@Injectable({ providedIn: 'root' })
export class ProfileApiService {
  constructor(private readonly http: HttpClient) {}

  getMe(): Observable<ProfileUser> {
    return this.http.get<ProfileUser>(`${API_ENDPOINTS.perfil}/users/me`);
  }
}
