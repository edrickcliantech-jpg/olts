"use client";

import { createContext, useContext, useEffect, useRef, useCallback } from "react";

type Listener = (event: string) => void;

interface UpdatesContextValue {
  subscribe: (listener: Listener) => () => void;
}

const UpdatesContext = createContext<UpdatesContextValue | undefined>(undefined);

export function UpdatesProvider({ children }: { children: React.ReactNode }) {
  const listenersRef = useRef(new Set<Listener>());

  const subscribe = useCallback((listener: Listener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${protocol}://${window.location.host}/ws/updates`);
    ws.onopen = () => {};
    ws.onmessage = (event) => {
      const message = typeof event.data === "string" ? event.data : "";
      listenersRef.current.forEach((listener) => {
        try {
          listener(message);
        } catch {
          // ignore listener errors
        }
      });
    };
    ws.onclose = () => {};
    ws.onerror = () => {};
    return () => {
      ws.close();
    };
  }, []);

  return (
    <UpdatesContext.Provider value={{ subscribe }}>
      {children}
    </UpdatesContext.Provider>
  );
}

export function useRealtimeSync(onEvent?: (event: string) => void) {
  const ctx = useContext(UpdatesContext);
  if (!ctx) {
    throw new Error("useRealtimeSync must be used within UpdatesProvider");
  }

  useEffect(() => {
    if (!onEvent) return;
    const unsubscribe = ctx.subscribe(onEvent);
    return unsubscribe;
  }, [ctx, onEvent]);
}
