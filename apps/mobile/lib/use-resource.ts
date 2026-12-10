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
    if (!mounted.current) return false;
    const version = ++sequence.current;
    return Promise.resolve().then(load).then(result => {
      if (!mounted.current || sequence.current !== version) return false;
      setData(result);
      setError('');
      return true;
    }, err => {
      if (!mounted.current || sequence.current !== version) return false;
      if (err instanceof ApiError && err.status === 404) setData(null);
      if (err instanceof ApiError && [401, 403, 428].includes(err.status)) {
        setData(null);
        onDenied?.();
      }
      setError(errorText(err));
      return false;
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

export function useProfileAction(onDenied: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) {
      if (mounted.current) {
        if (err instanceof ApiError && [401, 403, 428].includes(err.status)) onDenied();
        else setError(errorText(err));
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return { busy, error, run };
}
