import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessagesStore } from '../messages.store';
import { MessageComposer } from './message-composer';

describe('MessageComposer', () => {
  it('sends the typed message to its phone number', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), MessagesStore],
    });
    const fixture = TestBed.createComponent(MessageComposer);
    fixture.componentRef.setInput('phoneNumber', '+18777804236');
    await fixture.whenStable();

    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    textarea.value = 'Hello';
    textarea.dispatchEvent(new Event('input'));
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    const request = TestBed.inject(HttpTestingController).expectOne('http://localhost:3000/messages');
    expect(request.request.body).toEqual({ message: { phone_number: '+18777804236', body: 'Hello' } });
  });
});
