import { EventEmitter } from 'node:events';

/**
 * In-process notification bus. Domain code calls notify(); the Socket.io layer (and tests)
 * subscribe. Keeps the dispatch engine independent of the transport.
 */
export interface Notification {
  userId: string;
  event: string;
  payload: unknown;
}

const emitter = new EventEmitter();
emitter.setMaxListeners(50);

export function notify(userId: string, event: string, payload: unknown) {
  emitter.emit('notify', { userId, event, payload } satisfies Notification);
}

export function onNotify(listener: (n: Notification) => void): () => void {
  emitter.on('notify', listener);
  return () => emitter.off('notify', listener);
}
