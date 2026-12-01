import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Message } from '../message';
import { MessageBubble } from '../message-bubble/message-bubble';

@Component({
  selector: 'app-message-list',
  imports: [MessageBubble],
  templateUrl: './message-list.html',
  styleUrl: './message-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageList {
  readonly messages = input.required<Message[]>();
}
