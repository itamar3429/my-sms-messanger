import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CABLE_CONSUMER } from '../core/cable-consumer';
import { Message, MessageCableEvent } from './message';
import { MessagesStore } from './messages.store';

describe('MessagesStore', () => {
  const phoneNumber = '+18777804236';
  const message: Message = {
    _id: '1',
    phone_number: phoneNumber,
    body: 'Hello',
    status: 'sent',
    twilio_sid: 'SM1',
    created_at: '2026-12-01T12:00:00.000Z',
    updated_at: '2026-12-01T12:00:00.000Z',
  };

  let store: InstanceType<typeof MessagesStore>;
  let http: HttpTestingController;
  let receive: (event: MessageCableEvent) => void;

  beforeEach(() => {
    const consumer = {
      subscriptions: {
        create: (_channel: string, mixin: { received: typeof receive }) => {
          receive = mixin.received;
          return { unsubscribe: () => undefined };
        },
      },
      disconnect: () => undefined,
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CABLE_CONSUMER, useValue: consumer },
        MessagesStore,
      ],
    });
    store = TestBed.inject(MessagesStore);
    http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:3000/api/messages/phone_numbers').flush(['+14155552671']);
  });

  it('selects the phone number from the query param and loads its messages', async () => {
    await TestBed.inject(Router).navigate([], { queryParams: { phone: phoneNumber } });
    TestBed.tick();

    expect(store.selectedPhoneNumber()).toBe(phoneNumber);
    http.expectOne(`http://localhost:3000/api/messages?phone_number=%2B18777804236`).flush([message]);
    expect(store.messages()).toEqual([message]);
  });

  it('sends a message, adds its phone number and selects it', async () => {
    const sent = store.sendMessage({ phone_number: '+1 (877) 780-4236', body: 'Hello' });

    const request = http.expectOne('http://localhost:3000/api/messages');
    expect(request.request.body).toEqual({ message: { phone_number: '+1 (877) 780-4236', body: 'Hello' } });
    request.flush(message);

    expect(await sent).toBe(true);
    expect(store.phoneNumbers()).toEqual([phoneNumber, '+14155552671']);
    expect(store.selectedPhoneNumber()).toBe(phoneNumber);
  });

  it('shows a pending message in the selected chat and replaces it with the response', async () => {
    await TestBed.inject(Router).navigate([], { queryParams: { phone: phoneNumber } });
    TestBed.tick();
    http.expectOne('http://localhost:3000/api/messages?phone_number=%2B18777804236').flush([]);

    const sent = store.sendMessage({ phone_number: phoneNumber, body: 'Hello' });
    expect(store.messages().map(({ body, status }) => ({ body, status }))).toEqual([{ body: 'Hello', status: 'pending' }]);

    http.expectOne('http://localhost:3000/api/messages').flush(message);
    await sent;
    expect(store.messages()).toEqual([message]);
    http.verify();
  });

  it('removes the pending message and keeps the error when nothing was saved', async () => {
    await TestBed.inject(Router).navigate([], { queryParams: { phone: phoneNumber } });
    TestBed.tick();
    http.expectOne('http://localhost:3000/api/messages?phone_number=%2B18777804236').flush([]);

    const sent = store.sendMessage({ phone_number: phoneNumber, body: 'Hello' });
    http
      .expectOne('http://localhost:3000/api/messages')
      .flush({ errors: { phone_number: ['is invalid'] } }, { status: 422, statusText: 'Unprocessable Content' });

    expect(await sent).toBe(false);
    expect(store.messages()).toEqual([]);
    expect(store.sendError()).toBe('phone number is invalid');
  });

  it('opens the chat of a message that failed to send and keeps the error', async () => {
    const sent = store.sendMessage({ phone_number: phoneNumber, body: 'Hello' });

    http
      .expectOne('http://localhost:3000/api/messages')
      .flush({ error: 'Twilio is down', message: { ...message, status: 'failed' } }, { status: 502, statusText: 'Bad Gateway' });

    expect(await sent).toBe(true);
    expect(store.selectedPhoneNumber()).toBe(phoneNumber);
    expect(store.sendError()).toBe('Twilio is down');
  });

  it('keeps a send error from the dialog out of the chat', async () => {
    const sent = store.sendMessage({ phone_number: 'invalid', body: 'Hello' }, 'dialog');
    http
      .expectOne('http://localhost:3000/api/messages')
      .flush({ errors: { phone_number: ['is invalid'] } }, { status: 422, statusText: 'Unprocessable Content' });
    await sent;

    expect(store.dialogSendError()).toBe('phone number is invalid');
    expect(store.sendError()).toBeNull();
  });

  it('clears the send error when the selected phone number changes', async () => {
    const failed = store.sendMessage({ phone_number: phoneNumber, body: 'Hello' });
    http.expectOne('http://localhost:3000/api/messages').flush({ error: 'Twilio is down' }, { status: 502, statusText: 'Bad Gateway' });
    await failed;

    await store.selectPhoneNumber('+14155552671');
    TestBed.tick();

    expect(store.sendError()).toBeNull();
  });

  it('clears the send error when a new send starts', async () => {
    const failed = store.sendMessage({ phone_number: phoneNumber, body: 'Hello' });
    http.expectOne('http://localhost:3000/api/messages').flush({ error: 'Twilio is down' }, { status: 502, statusText: 'Bad Gateway' });
    await failed;

    store.sendMessage({ phone_number: phoneNumber, body: 'Hello again' });

    expect(store.sendError()).toBeNull();
  });

  it('adds an incoming message to the selected chat and moves its number to the top', async () => {
    await TestBed.inject(Router).navigate([], { queryParams: { phone: phoneNumber } });
    TestBed.tick();
    http.expectOne('http://localhost:3000/api/messages?phone_number=%2B18777804236').flush([]);

    receive({ type: 'new_message', message });

    expect(store.messages()).toEqual([message]);
    expect(store.phoneNumbers()).toEqual([phoneNumber, '+14155552671']);
    expect(store.unreadPhoneNumbers()).toEqual([]);
  });

  it('marks an incoming message for another chat as unread until it is selected', async () => {
    receive({ type: 'new_message', message });

    expect(store.unreadPhoneNumbers()).toEqual([phoneNumber]);

    await store.selectPhoneNumber(phoneNumber);
    TestBed.tick();

    expect(store.unreadPhoneNumbers()).toEqual([]);
  });

  it('replaces an updated message in the selected chat', async () => {
    await TestBed.inject(Router).navigate([], { queryParams: { phone: phoneNumber } });
    TestBed.tick();
    http.expectOne('http://localhost:3000/api/messages?phone_number=%2B18777804236').flush([message]);

    receive({ type: 'message_update', message: { ...message, status: 'delivered' } });

    expect(store.messages()).toEqual([{ ...message, status: 'delivered' }]);
  });
});
