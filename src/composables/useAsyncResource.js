import { computed, ref, shallowRef } from 'vue';
import { friendlyErrorMessage } from '../services/errorMessages';

// Encapsula el ciclo carga -> éxito/vacío/error (sección 12) para
// cualquier recurso asíncrono consumido con apiClient (patientsApi,
// appointmentsApi, el dashboard...) — el componente que lo usa solo
// decide qué fetcher pasarle, nunca repite esta máquina de estados.
//
// Maneja condiciones de carrera (sección 14) con AbortController: si se
// llama a load() de nuevo antes de que la anterior termine, la respuesta
// de la petición vieja se descarta y JAMÁS sobrescribe el resultado de la
// más reciente, llegue en el orden que llegue.
export function useAsyncResource(fetcher, { isEmpty = (data) => Array.isArray(data) && data.length === 0 } = {}) {
  const data = shallowRef(null);
  const status = ref('idle'); // idle | loading | success | empty | error
  const error = ref(null);

  let activeController = null;

  async function load(...args) {
    const controller = new AbortController();
    activeController?.abort();
    activeController = controller;

    status.value = 'loading';
    error.value = null;

    try {
      const result = await fetcher(...args, { signal: controller.signal });
      if (controller.signal.aborted) return;
      data.value = result;
      status.value = isEmpty(result) ? 'empty' : 'success';
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      error.value = friendlyErrorMessage(err);
      status.value = 'error';
    }
  }

  const isLoading = computed(() => status.value === 'loading');
  const isError = computed(() => status.value === 'error');
  const isEmptyState = computed(() => status.value === 'empty');
  const isSuccess = computed(() => status.value === 'success');

  return { data, status, error, isLoading, isError, isEmptyState, isSuccess, load };
}
