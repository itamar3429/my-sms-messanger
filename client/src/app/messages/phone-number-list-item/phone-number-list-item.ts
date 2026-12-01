import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-phone-number-list-item',
  imports: [MatIconModule],
  templateUrl: './phone-number-list-item.html',
  styleUrl: './phone-number-list-item.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhoneNumberListItem {
  readonly phoneNumber = input.required<string>();
  readonly active = input(false);
  readonly unread = input(false);
  readonly selected = output();
}
