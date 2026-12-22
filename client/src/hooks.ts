import { useCallback, useEffect, useRef, useState } from 'react';

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Grievance Desk`;
  }, [title]);
}

/** Loads data when `key` changes. Previous data stays visible while reloading; stale responses are dropped. */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const run = ++latest.current;
    setLoading(true);
    try {
      const result = await loadRef.current();
      if (run === latest.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (run === latest.current) setError((err as Error).message);
    } finally {
      if (run === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    return () => {
      latest.current++;
    };
  }, [key, reload]);

  return { data, setData, error, loading, reload };
}
