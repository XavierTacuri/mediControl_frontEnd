import { vi } from 'vitest';

export function jsonResponse(body, status = 200) {
  return new Response(body === null || body === undefined ? null : JSON.stringify(body), { status });
}

export function errorResponse(message, status, details) {
  return jsonResponse({ status: 'error', message, ...(details ? { details } : {}) }, status);
}

// Simula `fetch` dirigiendo cada llamada al primer handler que coincida
// (en orden), igual que una tabla de rutas real. `routes` es un array de
// { method, test: (url) => boolean, handler: (url, options) => Response }.
// Usarlo evita reescribir, en cada spec de vista, el mismo switch sobre
// método+URL para simular varios endpoints a la vez (p. ej. una vista que
// pide pacientes Y médicos Y citas en el mismo montaje).
export function createFetchMock(routes) {
  const fn = vi.fn((url, options = {}) => {
    const method = options.method || 'GET';
    const route = routes.find((r) => r.method === method && r.test(url));
    if (!route) {
      throw new Error(`No mock handler for ${method} ${url}`);
    }
    return Promise.resolve(route.handler(url, options));
  });
  // Derivado de fn.mock.calls (no de un array propio) para que
  // fn.mockClear() también lo "limpie" — si no, un test que hace
  // mockClear() a mitad de camino seguiría viendo llamadas de antes.
  Object.defineProperty(fn, 'calls', {
    get() {
      return fn.mock.calls.map(([url, options = {}]) => ({ url, method: options.method || 'GET', options }));
    },
  });
  return fn;
}
