import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { CABLE_CONSUMER } from '../../core/cable-consumer';
import { MessagesStore } from '../messages.store';
import { NewMessageDialog } from './new-message-dialog';

describe('NewMessageDialog', () => {
  it('clears the phone number and message', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: CABLE_CONSUMER,
          useValue: { subscriptions: { create: () => ({ unsubscribe: () => undefined }) }, disconnect: () => undefined },
        },
        { provide: MatDialogRef, useValue: {} },
        MessagesStore,
      ],
    });
    const fixture = TestBed.createComponent(NewMessageDialog);
    await fixture.whenStable();
    const fields: HTMLInputElement[] = Array.from(fixture.nativeElement.querySelectorAll('input, textarea'));
    for (const field of fields) {
      field.value = 'something';
      field.dispatchEvent(new Event('input'));
    }

    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Clear')!
      .click();
    await fixture.whenStable();

    expect(fields.map((field) => field.value)).toEqual(['', '']);
  });
});
