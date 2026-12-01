import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MESSAGE_BODY_MAX_LENGTH } from '../message';
import { MessagesStore } from '../messages.store';

@Component({
  selector: 'app-message-composer',
  imports: [ReactiveFormsModule, MatButtonModule, MatIconModule],
  templateUrl: './message-composer.html',
  styleUrl: './message-composer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageComposer {
  readonly phoneNumber = input.required<string>();

  protected readonly store = inject(MessagesStore);
  protected readonly maxLength = MESSAGE_BODY_MAX_LENGTH;
  protected readonly body = inject(NonNullableFormBuilder).control('', [
    Validators.required,
    Validators.maxLength(MESSAGE_BODY_MAX_LENGTH),
  ]);

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    if (this.body.invalid || this.store.sending()) return;
    const body = this.body.value;
    this.body.reset();
    if (!(await this.store.sendMessage({ phone_number: this.phoneNumber(), body }))) this.body.setValue(body);
  }
}
