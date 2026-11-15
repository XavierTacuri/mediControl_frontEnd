import { describe, expect, it, vi } from 'vitest';
import { useAsyncResource } from './useAsyncResource';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useAsyncResource', () => {
  it('goes loading -> success and stores the resolved data', async () => {
    const resource = useAsyncResource(() => Promise.resolve([{ id: 1 }]));
    const loadPromise = resource.load();
    expect(resource.isLoading.value).toBe(true);
    await loadPromise;
    expect(resource.isSuccess.value).toBe(true);
    expect(resource.data.value).toEqual([{ id: 1 }]);
  });

  it('goes loading -> empty when the fetcher resolves an empty array', async () => {
    const resource = useAsyncResource(() => Promise.resolve([]));
    await resource.load();
    expect(resource.isEmptyState.value).toBe(true);
  });

  it('goes loading -> error and stores the error message', async () => {
    const resource = useAsyncResource(() => Promise.reject(new Error('Falló la carga')));
    await resource.load();
    expect(resource.isError.value).toBe(true);
    expect(resource.error.value).toBe('Falló la carga');
  });

  it('discards a stale response when a newer load() call wins the race', async () => {
    const first = deferred();
    const second = deferred();
    const fetcher = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const resource = useAsyncResource(fetcher);

    const firstLoad = resource.load();
    const secondLoad = resource.load();

    // La primera respuesta llega TARDE (después de la segunda) pero no
    // debe pisar el resultado de la petición más reciente.
    second.resolve(['fresh']);
    await secondLoad;
    first.resolve(['stale']);
    await firstLoad;

    expect(resource.data.value).toEqual(['fresh']);
  });

  it('passes an AbortSignal to the fetcher on every call', async () => {
    const fetcher = vi.fn().mockResolvedValue([]);
    const resource = useAsyncResource(fetcher);
    await resource.load();

    expect(fetcher).toHaveBeenCalledTimes(1);
    const options = fetcher.mock.calls[0][0];
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });
});
