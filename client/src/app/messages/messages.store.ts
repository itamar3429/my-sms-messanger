import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { tapResponse } from '@ngrx/operators';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, firstValueFrom, map, pipe, switchMap, tap } from 'rxjs';
import { apiErrorMessage } from '../core/api-error-message';
import { CABLE_CONSUMER } from '../core/cable-consumer';
import { Message, MessageCableEvent, MessageDraft } from './message';

interface MessagesState {
  phoneNumbers: string[];
  unreadPhoneNumbers: string[];
  messages: Message[];
  searchTerm: string;
  loadingMessages: boolean;
  sending: boolean;
  error: string | null;
  sendError: string | null;
  dialogSendError: string | null;
}

const initialState: MessagesState = {
  phoneNumbers: [],
  unreadPhoneNumbers: [],
  messages: [],
  searchTerm: '',
  loadingMessages: false,
  sending: false,
  error: null,
  sendError: null,
  dialogSendError: null,
};

const messagesUrl = `${API_URL}/api/messages`;

function withPhoneNumberOnTop(phoneNumbers: string[], phoneNumber: string): string[] {
  return [phoneNumber, ...phoneNumbers.filter((existing) => existing !== phoneNumber)];
}

export const MessagesStore = signalStore(
  withState(initialState),
  withProps(() => ({
    selectedPhoneNumber: toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('phone'))), {
      initialValue: null,
    }),
    _http: inject(HttpClient),
    _router: inject(Router),
    _cable: inject(CABLE_CONSUMER),
  })),
  withComputed(({ phoneNumbers, searchTerm }) => ({
    filteredPhoneNumbers: computed(() => phoneNumbers().filter((phoneNumber) => phoneNumber.includes(searchTerm().trim()))),
  })),
  withMethods(({ _http, _router, ...store }) => ({
    loadPhoneNumbers: rxMethod<void>(
      pipe(
        switchMap(() =>
          _http.get<string[]>(`${messagesUrl}/phone_numbers`).pipe(
            tapResponse({
              next: (phoneNumbers) => patchState(store, { phoneNumbers }),
              error: (error: HttpErrorResponse) => patchState(store, { error: apiErrorMessage(error) }),
            }),
          ),
        ),
      ),
    ),
    loadMessages: rxMethod<string | null>(
      pipe(
        tap((phoneNumber) =>
          patchState(store, {
            messages: [],
            loadingMessages: phoneNumber !== null,
            error: null,
            sendError: null,
            unreadPhoneNumbers: store.unreadPhoneNumbers().filter((unread) => unread !== phoneNumber),
          }),
        ),
        switchMap((phoneNumber) =>
          phoneNumber
            ? _http.get<Message[]>(messagesUrl, { params: { phone_number: phoneNumber } }).pipe(
                tapResponse({
                  next: (messages) => patchState(store, { messages, loadingMessages: false }),
                  error: (error: HttpErrorResponse) =>
                    patchState(store, { loadingMessages: false, error: apiErrorMessage(error) }),
                }),
              )
            : EMPTY,
        ),
      ),
    ),
    selectPhoneNumber(phoneNumber: string): Promise<boolean> {
      return _router.navigate([], { queryParams: { phone: phoneNumber }, queryParamsHandling: 'merge' });
    },
    clearSelection(): Promise<boolean> {
      return _router.navigate([], { queryParams: { phone: null }, queryParamsHandling: 'merge' });
    },
    setSearchTerm(searchTerm: string): void {
      patchState(store, { searchTerm });
    },
    clearDialogSendError(): void {
      patchState(store, { dialogSendError: null });
    },
  })),
  withMethods(({ _http, ...store }) => ({
    async sendMessage(draft: MessageDraft, source: 'chat' | 'dialog' = 'chat'): Promise<boolean> {
      const now = new Date().toISOString();
      const pendingMessage: Message = {
        ...draft,
        _id: crypto.randomUUID(),
        status: 'pending',
        twilio_sid: null,
        created_at: now,
        updated_at: now,
      };
      const showsPending = draft.phone_number === store.selectedPhoneNumber();
      patchState(store, {
        sending: true,
        ...(source === 'chat' ? { error: null, sendError: null } : { dialogSendError: null }),
        messages: showsPending ? [pendingMessage, ...store.messages()] : store.messages(),
      });
      const message = await firstValueFrom(_http.post<Message>(messagesUrl, { message: draft })).catch(
        (response: HttpErrorResponse): Message | undefined => {
          const error = apiErrorMessage(response);
          patchState(store, source === 'chat' ? { sendError: error } : { dialogSendError: error });
          return response.error?.message;
        },
      );
      const messages = store.messages().filter((existing) => existing !== pendingMessage);
      const inSelectedChat = message && message.phone_number === store.selectedPhoneNumber();
      patchState(store, { sending: false, messages: inSelectedChat ? [message, ...messages] : messages });
      if (!message) return false;
      patchState(store, { phoneNumbers: withPhoneNumberOnTop(store.phoneNumbers(), message.phone_number) });
      if (!inSelectedChat) await store.selectPhoneNumber(message.phone_number);
      return true;
    },
    _receive({ type, message }: MessageCableEvent): void {
      patchState(store, { phoneNumbers: withPhoneNumberOnTop(store.phoneNumbers(), message.phone_number) });
      if (message.phone_number !== store.selectedPhoneNumber()) {
        if (type === 'new_message') {
          patchState(store, { unreadPhoneNumbers: withPhoneNumberOnTop(store.unreadPhoneNumbers(), message.phone_number) });
        }
        return;
      }
      patchState(store, {
        messages:
          type === 'new_message'
            ? [message, ...store.messages()]
            : store.messages().map((existing) => (existing._id === message._id ? message : existing)),
      });
    },
  })),
  withHooks((store) => {
    const subscription = store._cable.subscriptions.create('MessagesChannel', {
      received: (event: MessageCableEvent) => store._receive(event),
    });
    return {
      onInit() {
        store.loadPhoneNumbers();
        store.loadMessages(store.selectedPhoneNumber);
      },
      onDestroy() {
        subscription.unsubscribe();
        store._cable.disconnect();
      },
    };
  }),
);
