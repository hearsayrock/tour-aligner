import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ApiError, errorText } from './api';

// Screens are keyed by account, profile and room. Ignore superseded responses
// (including a poll started just before the sender refreshed the conversation).
export function useResource<T>(load: () => Promise<T>, onDenied?: () => void, poll = false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const mounted = useRef(false);
  const refresh = useCallback(async () => {
    if (!mounted.current) return;
    const version = ++sequence.current;
    await Promise.resolve().then(load).then(result => {
      if (!mounted.current || sequence.current !== version) return;
      setData(result);
      setError('');
    }, err => {
      if (!mounted.current || sequence.current !== version) return;
      if (err instanceof ApiError && [401, 403, 428].includes(err.status)) {
        setData(null);
        onDenied?.();
      }
      setError(errorText(err));
    });
  }, [load, onDenied]);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    const schedule = () => {
      clearTimeout(timer);
      if (poll && active && AppState.currentState === 'active')
        timer = setTimeout(async () => { await refresh(); schedule(); }, 6000);
    };
    schedule();
    const subscription = AppState.addEventListener('change', state => {
      clearTimeout(timer);
      if (state === 'active') void refresh().then(schedule);
    });
    return () => {
      active = false;
      mounted.current = false;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [poll, refresh]);
  return { data, error, refresh };
}
