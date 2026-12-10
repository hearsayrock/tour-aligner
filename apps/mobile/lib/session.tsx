import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { staging } from './staging';
import type { Profile } from './api';

type Session = { userId: string | null | undefined; profile: Profile | null };
const Context = createContext<(Session & { select: (profile: Profile | null) => void }) | null>(null);

export function MobileSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ userId: undefined, profile: null });
  useEffect(() => {
    if (!staging) return;
    const auth = staging.auth;
    const { data } = auth.onAuthStateChange((event, session) => {
      if (__DEV__ && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT'))
        console.info('Staging auth', event);
      const id = session?.user.id ?? null;
      setSession(previous => previous.userId === id ? previous : { userId: id, profile: null });
    });
    const update = (state: string) => {
      if (state === 'active') void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    };
    update(AppState.currentState ?? 'inactive');
    const subscription = AppState.addEventListener('change', update);
    return () => { subscription.remove(); data.subscription.unsubscribe(); void auth.stopAutoRefresh(); };
  }, []);
  const select = useCallback((profile: Profile | null) => setSession(current => ({ ...current, profile })), []);
  return <Context.Provider value={{ ...session, select }}>{children}</Context.Provider>;
}

export function useMobileSession() {
  const value = useContext(Context);
  if (!value) throw new Error('MobileSessionProvider is missing.');
  return value;
}
