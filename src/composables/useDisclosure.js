import { ref } from 'vue';

// Pequeño helper local (abrir/cerrar modal, menú móvil, etc.) — estado que
// NO se comparte entre componentes y por eso vive aquí y no en Pinia
// (sección 10: "no duplicar estado que puede mantenerse localmente").
export function useDisclosure(initial = false) {
  const isOpen = ref(initial);

  function open() {
    isOpen.value = true;
  }

  function close() {
    isOpen.value = false;
  }

  function toggle() {
    isOpen.value = !isOpen.value;
  }

  return { isOpen, open, close, toggle };
}
