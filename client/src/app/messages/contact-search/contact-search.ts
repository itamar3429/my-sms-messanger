import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MessagesStore } from '../messages.store';

@Component({
  selector: 'app-contact-search',
  imports: [MatFormFieldModule, MatInputModule, MatIconModule],
  templateUrl: './contact-search.html',
  styleUrl: './contact-search.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactSearch {
  protected readonly store = inject(MessagesStore);
}
