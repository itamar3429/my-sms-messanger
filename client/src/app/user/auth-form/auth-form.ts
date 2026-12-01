import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Credentials } from '../user';

export type AuthMode = 'login' | 'register';

@Component({
  selector: 'app-auth-form',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './auth-form.html',
  styleUrl: './auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthForm {
  readonly mode = input.required<AuthMode>();
  readonly pending = input(false);
  readonly submitted = output<Credentials>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  constructor() {
    effect(() => {
      const name = this.form.controls.name;
      if (this.mode() === 'register') name.enable();
      else name.disable();
    });
  }

  protected submit(): void {
    if (this.form.invalid) return;
    const { name, ...credentials } = this.form.getRawValue();
    this.submitted.emit(this.mode() === 'register' ? { ...credentials, name } : credentials);
  }
}
