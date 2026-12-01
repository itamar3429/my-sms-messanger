import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-empty-chat',
  templateUrl: './empty-chat.html',
  styleUrl: './empty-chat.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyChat {}
