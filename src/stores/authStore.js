import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { apiClient, ApiError, setCsrfToken } from '../services/apiClient';
import { useClinicStore } from './clinicStore';
import { useNotificationStore } from './notificationStore';

// Estado de sesión compartido entre TODA la app (sidebar, header, guards de
// ruta, vistas protegidas) — por eso vive en Pinia y no en un componente
// (sección 10/13: "Pinia únicamente para estado compartido real").
export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);
  const status = ref('idle'); // idle | loading | success | error (del formulario de login)
  const error = ref(null);

  // Se vuelve true una sola vez, cuando GET /api/auth/me ya respondió (con
  // o sin sesión) al arrancar la app. El guard de rutas (src/app/router/
  // index.js) espera esto antes de decidir — así nunca se decide "no hay
  // sesión" solo porque todavía no se preguntó.
  const isBootstrapped = ref(false);
  let bootstrapPromise = null;

  const isAuthenticated = computed(() => user.value !== null);

  function applySession(data) {
    user.value = data.user;
    setCsrfToken(data.csrfToken);
    useClinicStore().setClinics(data.clinics, data.activeClinicId);
  }

  function clearSession() {
    user.value = null;
    setCsrfToken(null);
    useClinicStore().reset();
  }

  // Restaura la sesión al arrancar la app (sección 4): GET /api/auth/me
  // usa la cookie HttpOnly ya existente en el navegador, así que una
  // sesión sigue activa después de recargar la página sin que el usuario
  // tenga que volver a escribir sus credenciales. Idempotente: si ya se
  // llamó (o está en curso), devuelve la misma promesa en vez de repetir
  // la petición — el guard de ruta puede llamarla en cada navegación sin
  // disparar GET /api/auth/me más de una vez.
  async function bootstrap() {
    if (bootstrapPromise) return bootstrapPromise;

    bootstrapPromise = (async () => {
      try {
        const data = await apiClient.get('/auth/me');
        applySession(data);
      } catch (err) {
        // 401 (no había sesión) es el caso normal y no se anuncia. Un
        // error de red o 5xx también deja al usuario como "no
        // autenticado" (nunca se asume una sesión que no se pudo
        // confirmar — sección 4: "no mostrar brevemente contenido
        // protegido"), pero sí se avisa, porque no es lo mismo que "no
        // tenías sesión".
        clearSession();
        if (!(err instanceof ApiError) || err.status === undefined) {
          useNotificationStore().push({
            type: 'warning',
            message: 'No se pudo verificar tu sesión (sin conexión con el servidor). Inicia sesión de nuevo cuando se restablezca.',
          });
        } else if (err.status >= 500) {
          useNotificationStore().push({
            type: 'warning',
            message: 'No se pudo verificar tu sesión en este momento. Inicia sesión de nuevo.',
          });
        }
      } finally {
        isBootstrapped.value = true;
      }
    })();

    return bootstrapPromise;
  }

  async function login({ email, password }) {
    status.value = 'loading';
    error.value = null;
    try {
      const data = await apiClient.post('/auth/login', { email, password });
      applySession(data);
      status.value = 'success';
      return data;
    } catch (err) {
      status.value = 'error';
      error.value = err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.';
      throw err;
    }
  }

  async function logout() {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Si la petición falla (p. ej. la sesión ya había expirado), igual
      // limpiamos el estado local: el objetivo de logout es que el
      // usuario quede fuera, en el cliente, sin importar la causa.
    } finally {
      clearSession();
      status.value = 'idle';
      error.value = null;
    }
  }

  // Sesión expirada A MITAD DE USO (sección 4): cualquier petición (no
  // solo el login o el bootstrap) puede recibir un 401 porque la sesión
  // venció, se cerró en otra pestaña, o la cuenta se desactivó. Esto lo
  // dispara apiClient (ver setUnauthorizedHandler) — nunca se llama si ya
  // no había sesión (evita confundir "sesión expirada" con "no habías
  // iniciado sesión"). Solo limpia estado; redirigir a /login y mostrar
  // el aviso es responsabilidad de quien registra el handler (main.js),
  // que es quien tiene acceso al router.
  function handleSessionExpired() {
    if (!isAuthenticated.value) return;
    clearSession();
    status.value = 'idle';
    error.value = null;
  }

  return { user, status, error, isAuthenticated, isBootstrapped, bootstrap, login, logout, handleSessionExpired };
});
