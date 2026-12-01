import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CABLE_CONSUMER } from '../../core/cable-consumer';
import { MessagesStore } from '../messages.store';
import { MessageComposer } from './message-composer';

describe('MessageComposer', () => {
  it.each([
    ['pressing Enter', (element: HTMLElement) => element.querySelector('textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))],
    ['clicking send', (element: HTMLElement) => element.querySelector('button')!.click()],
  ])('sends the typed message to its phone number by %s', async (_, send) => {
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
    const fixture = TestBed.createComponent(MessageComposer);
    fixture.componentRef.setInput('phoneNumber', '+18777804236');
    await fixture.whenStable();

    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    textarea.value = 'Hello';
    textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    send(fixture.nativeElement);

    const request = TestBed.inject(HttpTestingController).expectOne('http://localhost:3000/messages');
    expect(request.request.body).toEqual({ message: { phone_number: '+18777804236', body: 'Hello' } });
  });
});
