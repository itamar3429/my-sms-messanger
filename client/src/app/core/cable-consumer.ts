import { InjectionToken } from '@angular/core';
import { Consumer, createConsumer } from '@rails/actioncable';

export const CABLE_CONSUMER = new InjectionToken<Consumer>('CABLE_CONSUMER', {
  factory: () => createConsumer(`${API_URL.replace(/^http/, 'ws')}/cable`),
});
