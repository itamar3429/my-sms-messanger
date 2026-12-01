import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MessagesStore } from '../messages.store';
import { PhoneNumberListItem } from '../phone-number-list-item/phone-number-list-item';

@Component({
  selector: 'app-phone-number-list',
  imports: [PhoneNumberListItem],
  templateUrl: './phone-number-list.html',
  styleUrl: './phone-number-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhoneNumberList {
  protected readonly store = inject(MessagesStore);
}
