import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { apiErrorMessage } from '../core/api-error-message';
import { Credentials, User } from './user';

interface UserState {
  user: User | null;
  pending: boolean;
  error: string | null;
}

const authUrl = `${environment.apiUrl}/auth`;

export const UserStore = signalStore(
  { providedIn: 'root' },
  withState<UserState>({ user: null, pending: false, error: null }),
  withComputed(({ user }) => ({
    isAuthenticated: computed(() => user() !== null),
  })),
  withMethods((store, http = inject(HttpClient), router = inject(Router)) => {
    async function authenticate(url: string, credentials: Credentials): Promise<void> {
      patchState(store, { pending: true, error: null });
      try {
        const user = await firstValueFrom(http.post<User>(url, { user: credentials }));
        patchState(store, { user, pending: false });
        await router.navigate(['/']);
      } catch (error) {
        patchState(store, { pending: false, error: apiErrorMessage(error as HttpErrorResponse) });
      }
    }

    return {
      async loadCurrentUser(): Promise<void> {
        try {
          patchState(store, { user: await firstValueFrom(http.get<User>(`${authUrl}/me`)) });
        } catch {
          patchState(store, { user: null });
        }
      },
      login(credentials: Credentials): Promise<void> {
        return authenticate(`${authUrl}/sign_in`, credentials);
      },
      register(credentials: Credentials): Promise<void> {
        return authenticate(authUrl, credentials);
      },
      async logout(): Promise<void> {
        await firstValueFrom(http.delete(`${authUrl}/sign_out`));
        patchState(store, { user: null });
        await router.navigate(['/login']);
      },
      clearError(): void {
        patchState(store, { error: null });
      },
    };
  }),
);
