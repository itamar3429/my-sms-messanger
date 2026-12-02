import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CABLE_CONSUMER } from '../../core/cable-consumer';
import { MESSAGE_BODY_MAX_LENGTH } from '../message';
import { MessagesStore } from '../messages.store';
import { MessageComposer } from './message-composer';

describe('MessageComposer', () => {
  let fixture: ComponentFixture<MessageComposer>;

  async function type(body: string): Promise<void> {
    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    textarea.value = body;
    textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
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
    fixture = TestBed.createComponent(MessageComposer);
    fixture.componentRef.setInput('phoneNumber', '+18777804236');
    await fixture.whenStable();
  });

  it.each([
    ['pressing Enter', (element: HTMLElement) => element.querySelector('textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))],
    ['clicking send', (element: HTMLElement) => element.querySelector('button')!.click()],
  ])('sends the typed message to its phone number by %s', async (_, send) => {
    await type('Hello');
    send(fixture.nativeElement);

    const request = TestBed.inject(HttpTestingController).expectOne('http://localhost:3000/api/messages');
    expect(request.request.body).toEqual({ message: { phone_number: '+18777804236', body: 'Hello' } });
  });

  it('disables sending when the message is over the length limit', async () => {
    await type('a'.repeat(MESSAGE_BODY_MAX_LENGTH + 1));

    expect(fixture.nativeElement.querySelector('button').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.counter').textContent).toBe(`${MESSAGE_BODY_MAX_LENGTH + 1}/${MESSAGE_BODY_MAX_LENGTH}`);
  });
});
