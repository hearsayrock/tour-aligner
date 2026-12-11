import { useRef } from 'react';
import { randomUUID } from 'expo-crypto';

// Retain the ID after a timeout. Two intentional sends of the same text get distinct IDs.
export function useChatSend() {
  const intent = useRef<{ body: string; id: string } | null>(null);
  return async (body: string, send: (id: string) => Promise<unknown>) => {
    if (intent.current?.body !== body) intent.current = { body, id: randomUUID() };
    await send(intent.current.id);
    intent.current = null;
  };
}
