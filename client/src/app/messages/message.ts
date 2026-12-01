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

export interface MessageDraft {
  phone_number: string;
  body: string;
}
