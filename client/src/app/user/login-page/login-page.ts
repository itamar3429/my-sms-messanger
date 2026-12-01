import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Credentials } from '../user';
import { UserStore } from '../user.store';
import { AuthForm, AuthMode } from '../auth-form/auth-form';

@Component({
  selector: 'app-login-page',
  imports: [MatCardModule, MatButtonModule, AuthForm],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  protected readonly userStore = inject(UserStore);
  protected readonly mode = signal<AuthMode>('login');

  protected toggleMode(): void {
    this.mode.update((mode) => (mode === 'login' ? 'register' : 'login'));
    this.userStore.clearError();
  }

  protected submit(credentials: Credentials): void {
    if (this.mode() === 'login') this.userStore.login(credentials);
    else this.userStore.register(credentials);
  }
}
