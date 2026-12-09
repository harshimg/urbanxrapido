import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from './api';
import { useAuth } from './auth';

const SocketContext = createContext<Socket | null>(null);

/** One Socket.io connection per signed-in session; reconnects automatically. */
export function SocketProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!token) return;
    const s = io(API_URL, { auth: { token }, transports: ['websocket'] });
    setSocket(s);
    return () => {
      s.close();
      setSocket(null);
    };
  }, [token]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

/** Subscribe to a server event while the component is mounted. The handler can change freely. */
export function useSocketEvent<T = unknown>(event: string, handler: (payload: T) => void) {
  const socket = useContext(SocketContext);
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return;
    const fn = (p: T) => ref.current(p);
    socket.on(event, fn);
    // after a reconnect, let the screen refetch anything it may have missed
    const onReconnect = () => ref.current({ reconnected: true } as T);
    socket.io.on('reconnect', onReconnect);
    return () => {
      socket.off(event, fn);
      socket.io.off('reconnect', onReconnect);
    };
  }, [socket, event]);
}

/** The live socket (null until connected) — for emitting, e.g. provider location pings. */
export function useSocket() {
  return useContext(SocketContext);
}
