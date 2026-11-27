import { useEffect, useState } from 'react';

export async function api(path, { method = 'GET', body, signal } = {}) {
  const connectionError = 'KelasKu belum bisa terhubung. Coba lagi, ya.';
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      ...(body === undefined ? {} : {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(connectionError);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || (payload === null && response.status !== 204)) {
    const error = new Error(payload?.error || connectionError);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export function useApi(path) {
  const [result, setResult] = useState({});
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult((current) => current.path === path ? { ...current, error } : { path, error });
        }
      });
    return () => controller.abort();
  }, [path, revision]);

  return {
    ...(result.path === path ? result : {}),
    retry: () => {
      setResult({});
      setRevision((value) => value + 1);
    },
    refresh: () => setRevision((value) => value + 1),
  };
}
