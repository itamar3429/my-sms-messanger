import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { UserStore } from '../user.store';

@Component({
  selector: 'app-user-header',
  imports: [MatToolbarModule, MatButtonModule],
  templateUrl: './user-header.html',
  styleUrl: './user-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserHeader {
  protected readonly userStore = inject(UserStore);
}
