import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { EmptyChat } from '../empty-chat/empty-chat';
import { MessageComposer } from '../message-composer/message-composer';
import { MessageList } from '../message-list/message-list';
import { MessagesStore } from '../messages.store';

@Component({
  selector: 'app-chat-view',
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, MessageList, MessageComposer, EmptyChat],
  templateUrl: './chat-view.html',
  styleUrl: './chat-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatView {
  protected readonly store = inject(MessagesStore);
}
