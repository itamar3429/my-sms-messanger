import { ChangeDetectionStrategy, Component, inject, Injector } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { NewMessageDialog } from '../new-message-dialog/new-message-dialog';

@Component({
  selector: 'app-new-message-button',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './new-message-button.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewMessageButton {
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  protected open(): void {
    this.dialog.open(NewMessageDialog, { injector: this.injector, width: '420px' });
  }
}
