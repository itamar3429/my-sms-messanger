export const MESSAGE_BODY_MAX_LENGTH = 250;

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'failed' | 'received';

export interface Message {
  _id: string;
  phone_number: string;
  body: string;
  status: MessageStatus;
  twilio_sid: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageCableEvent {
  type: 'new_message' | 'message_update';
  message: Message;
}

export interface MessageDraft {
  phone_number: string;
  body: string;
}
