import { ref, watch } from 'vue';

// Deriva un ref de solo lectura que sigue a `source` con `delay` ms de
// retraso (usado en la búsqueda de pacientes, sección 14: "manejo de
// búsquedas rápidas"). Deliberadamente NO retrasa `source` en sí —
// `source` suele ser el v-model de un <input>, que debe reflejar cada
// tecla al instante; lo único que se retrasa es CUÁNDO se dispara la
// búsqueda derivada de ese valor. La cancelación de la petición HTTP en
// vuelo (si la búsqueda anterior seguía resolviendo) la hace
// useAsyncResource con AbortController, no esto: son dos mecanismos
// complementarios, no el mismo.
export function useDebouncedRef(source, delay = 300) {
  const debounced = ref(source.value);
  let timer = null;

  watch(source, (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      debounced.value = value;
    }, delay);
  });

  return debounced;
}
