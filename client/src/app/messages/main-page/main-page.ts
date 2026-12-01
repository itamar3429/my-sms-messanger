import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UserHeader } from '../../user/user-header/user-header';
import { ChatView } from '../chat-view/chat-view';
import { ContactSearch } from '../contact-search/contact-search';
import { MessagesStore } from '../messages.store';
import { NewMessageButton } from '../new-message-button/new-message-button';
import { PhoneNumberList } from '../phone-number-list/phone-number-list';

@Component({
  selector: 'app-main-page',
  imports: [UserHeader, PhoneNumberList, ContactSearch, NewMessageButton, ChatView],
  providers: [MessagesStore],
  templateUrl: './main-page.html',
  styleUrl: './main-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.chat-open]': 'store.selectedPhoneNumber() !== null' },
})
export class MainPage {
  protected readonly store = inject(MessagesStore);
}
