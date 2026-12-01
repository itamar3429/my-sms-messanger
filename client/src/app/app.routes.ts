import { Routes } from '@angular/router';
import { authenticatedGuard, guestGuard } from './user/user.guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./user/login-page/login-page').then((m) => m.LoginPage),
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [authenticatedGuard],
    loadComponent: () => import('./messages/main-page/main-page').then((m) => m.MainPage),
  },
  { path: '**', redirectTo: '' },
];
