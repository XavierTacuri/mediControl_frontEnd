import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './app/router';
import { setUnauthorizedHandler } from './services/apiClient';
import { useAuthStore } from './stores/authStore';
import { useNotificationStore } from './stores/notificationStore';
import './styles/global.css';

const pinia = createPinia();
const app = createApp(App).use(pinia).use(router);

// Sesión expirada en cualquier momento (sección 4): limpia el estado y
// manda al login con el motivo visible. Vive aquí (no en authStore.js)
// porque es el único lugar con acceso tanto al store como al router sin
// crear un import circular (router ya importa authStore para el guard).
setUnauthorizedHandler(() => {
  const authStore = useAuthStore(pinia);
  if (!authStore.isAuthenticated) return;
  authStore.handleSessionExpired();
  useNotificationStore(pinia).push({ type: 'warning', message: 'Tu sesión expiró. Inicia sesión de nuevo.' });
  if (router.currentRoute.value.name !== 'login') {
    router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
  }
});

app.mount('#app');
