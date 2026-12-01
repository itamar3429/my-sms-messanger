import { TestBed } from '@angular/core/testing';
import { Message, MessageStatus } from '../message';
import { MessageBubble } from './message-bubble';

describe('MessageBubble', () => {
  function render(status: MessageStatus): HTMLElement {
    const message: Message = {
      _id: '1',
      phone_number: '+18777804236',
      body: 'Hello',
      status,
      twilio_sid: null,
      created_at: '2026-12-01T12:00:00.000Z',
      updated_at: '2026-12-01T12:00:00.000Z',
    };
    const fixture = TestBed.createComponent(MessageBubble);
    fixture.componentRef.setInput('message', message);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('shows sent messages as sent', () => {
    expect(render('delivered').classList).toContain('sent');
  });

  it('shows received messages as received', () => {
    expect(render('received').classList).not.toContain('sent');
  });
});
