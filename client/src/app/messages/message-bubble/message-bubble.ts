import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Message } from '../message';

@Component({
  selector: 'app-message-bubble',
  imports: [DatePipe],
  templateUrl: './message-bubble.html',
  styleUrl: './message-bubble.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.sent]': 'sent()' },
})
export class MessageBubble {
  readonly message = input.required<Message>();
  protected readonly sent = computed(() => this.message().status !== 'received');
}
