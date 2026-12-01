import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserStore } from './user.store';

export const authenticatedGuard: CanActivateFn = () =>
  inject(UserStore).isAuthenticated() || inject(Router).createUrlTree(['/login']);

export const guestGuard: CanActivateFn = () =>
  !inject(UserStore).isAuthenticated() || inject(Router).createUrlTree(['/']);
