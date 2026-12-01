import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Message } from './message';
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

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), MessagesStore],
    });
    store = TestBed.inject(MessagesStore);
    http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:3000/messages/phone_numbers').flush(['+14155552671']);
  });

  it('selects the phone number from the query param and loads its messages', async () => {
    await TestBed.inject(Router).navigate([], { queryParams: { phone: phoneNumber } });
    TestBed.tick();

    expect(store.selectedPhoneNumber()).toBe(phoneNumber);
    http.expectOne(`http://localhost:3000/messages?phone_number=%2B18777804236`).flush([message]);
    expect(store.messages()).toEqual([message]);
  });

  it('sends a message, adds its phone number and selects it', async () => {
    const sent = store.sendMessage({ phone_number: '+1 (877) 780-4236', body: 'Hello' });

    const request = http.expectOne('http://localhost:3000/messages');
    expect(request.request.body).toEqual({ message: { phone_number: '+1 (877) 780-4236', body: 'Hello' } });
    request.flush(message);

    expect(await sent).toBe(true);
    expect(store.phoneNumbers()).toEqual([phoneNumber, '+14155552671']);
    expect(store.selectedPhoneNumber()).toBe(phoneNumber);
  });
});
