import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { tapResponse } from '@ngrx/operators';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, firstValueFrom, map, pipe, switchMap, tap } from 'rxjs';
import { apiErrorMessage } from '../core/api-error-message';
import { Message, MessageDraft } from './message';

interface MessagesState {
  phoneNumbers: string[];
  messages: Message[];
  searchTerm: string;
  loadingMessages: boolean;
  sending: boolean;
  error: string | null;
  sendError: string | null;
}

const initialState: MessagesState = {
  phoneNumbers: [],
  messages: [],
  searchTerm: '',
  loadingMessages: false,
  sending: false,
  error: null,
  sendError: null,
};

const messagesUrl = `${API_URL}/messages`;

export const MessagesStore = signalStore(
  withState(initialState),
  withProps(() => ({
    selectedPhoneNumber: toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('phone'))), {
      initialValue: null,
    }),
    _http: inject(HttpClient),
    _router: inject(Router),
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
        tap((phoneNumber) => patchState(store, { messages: [], loadingMessages: phoneNumber !== null, error: null })),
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
    setSearchTerm(searchTerm: string): void {
      patchState(store, { searchTerm });
    },
    clearSendError(): void {
      patchState(store, { sendError: null });
    },
  })),
  withMethods(({ _http, ...store }) => ({
    async sendMessage(draft: MessageDraft): Promise<boolean> {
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
        sendError: null,
        messages: showsPending ? [pendingMessage, ...store.messages()] : store.messages(),
      });
      const message = await firstValueFrom(_http.post<Message>(messagesUrl, { message: draft })).catch(
        (response: HttpErrorResponse): Message | undefined => {
          patchState(store, { sendError: apiErrorMessage(response) });
          return response.error?.message;
        },
      );
      const messages = store.messages().filter((existing) => existing !== pendingMessage);
      const inSelectedChat = message && message.phone_number === store.selectedPhoneNumber();
      patchState(store, { sending: false, messages: inSelectedChat ? [message, ...messages] : messages });
      if (!message) return false;
      const phoneNumbers = store.phoneNumbers();
      if (!phoneNumbers.includes(message.phone_number)) {
        patchState(store, { phoneNumbers: [message.phone_number, ...phoneNumbers] });
      }
      if (!inSelectedChat) await store.selectPhoneNumber(message.phone_number);
      return true;
    },
  })),
  withHooks({
    onInit(store) {
      store.loadPhoneNumbers();
      store.loadMessages(store.selectedPhoneNumber);
    },
  }),
);
