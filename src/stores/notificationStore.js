import { ref } from 'vue';
import { defineStore } from 'pinia';

let nextId = 1;
const DEFAULT_TIMEOUT_MS = 5000;

// Notificaciones (toasts) disparadas desde cualquier parte de la app
// (logout, errores de guardado, etc.) y renderizadas una sola vez en
// AppLayout — de ahí que el estado viva en Pinia y no en el componente
// que las origina.
export const useNotificationStore = defineStore('notification', () => {
  const notifications = ref([]);

  function push({ type = 'info', message, timeout = DEFAULT_TIMEOUT_MS }) {
    const id = nextId++;
    notifications.value.push({ id, type, message });
    if (timeout) {
      setTimeout(() => dismiss(id), timeout);
    }
    return id;
  }

  function dismiss(id) {
    notifications.value = notifications.value.filter((notification) => notification.id !== id);
  }

  return { notifications, push, dismiss };
});
