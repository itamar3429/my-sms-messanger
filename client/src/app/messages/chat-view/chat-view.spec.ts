import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CABLE_CONSUMER } from '../../core/cable-consumer';
import { MessagesStore } from '../messages.store';
import { ChatView } from './chat-view';

describe('ChatView', () => {
  it('goes back to the conversations by clearing the selected phone number', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: CABLE_CONSUMER,
          useValue: { subscriptions: { create: () => ({ unsubscribe: () => undefined }) }, disconnect: () => undefined },
        },
        MessagesStore,
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigate([], { queryParams: { phone: '+18777804236' } });
    const fixture = TestBed.createComponent(ChatView);
    await fixture.whenStable();

    fixture.nativeElement.querySelector('button[aria-label="Back to conversations"]').click();
    await fixture.whenStable();

    expect(router.url).toBe('/');
    expect(TestBed.inject(MessagesStore).selectedPhoneNumber()).toBeNull();
  });
});
