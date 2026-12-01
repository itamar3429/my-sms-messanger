import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MESSAGE_BODY_MAX_LENGTH } from '../message';
import { MessagesStore } from '../messages.store';

@Component({
  selector: 'app-new-message-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './new-message-dialog.html',
  styleUrl: './new-message-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewMessageDialog {
  protected readonly store = inject(MessagesStore);
  private readonly dialogRef = inject(MatDialogRef<NewMessageDialog>);
  protected readonly maxLength = MESSAGE_BODY_MAX_LENGTH;

  protected readonly form = inject(NonNullableFormBuilder).group({
    phone_number: ['', Validators.required],
    body: ['', [Validators.required, Validators.maxLength(MESSAGE_BODY_MAX_LENGTH)]],
  });

  constructor() {
    this.store.clearDialogSendError();
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) return;
    if (await this.store.sendMessage(this.form.getRawValue(), 'dialog')) this.dialogRef.close();
  }
}
