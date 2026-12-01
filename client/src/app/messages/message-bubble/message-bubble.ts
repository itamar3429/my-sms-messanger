import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Message, MessageStatus } from '../message';

const statusIcons: Record<MessageStatus, string | null> = {
  pending: 'schedule',
  failed: 'error',
  sent: 'check',
  delivered: 'done_all',
  received: null,
};

@Component({
  selector: 'app-message-bubble',
  imports: [DatePipe, MatIconModule],
  templateUrl: './message-bubble.html',
  styleUrl: './message-bubble.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.sent]': 'sent()' },
})
export class MessageBubble {
  readonly message = input.required<Message>();
  protected readonly sent = computed(() => this.message().status !== 'received');
  protected readonly statusIcon = computed(() => statusIcons[this.message().status]);
}
