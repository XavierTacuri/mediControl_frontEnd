import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';
import PublicLayout from '../../components/layout/PublicLayout.vue';
import AppLayout from '../../components/layout/AppLayout.vue';
import LoginView from '../../views/LoginView.vue';
import DashboardView from '../../views/DashboardView.vue';
import PatientsView from '../../views/PatientsView.vue';
import AppointmentsView from '../../views/AppointmentsView.vue';
import NotFoundView from '../../views/NotFoundView.vue';

// Solo las rutas que el backend ya soporta (dashboard, pacientes, citas) +
// login y 404 (sección 9). Nada de historias clínicas, recetas, etc.
//
// IMPORTANTE: '/' solo puede ser el path propio de UN registro de ruta.
// Antes había dos registros de nivel superior con path: '/' (este layout
// público y el AppLayout de abajo, cuyo hijo '' redirige a /dashboard):
// el matcher de Vue Router resuelve '/' contra el PRIMERO que lo declara
// y nunca llega al segundo, así que /dashboard, /patients y /appointments
// seguían funcionando por su propio path explícito, pero la URL raíz
// ('/', es decir http://localhost:5174 sin ruta) montaba este layout
// público con su <router-view> interno vacío — una pantalla en blanco,
// sin ningún error en consola. Por eso el layout público usa '/login'
// como su propio path (con un hijo de path vacío), dejando '/' como
// dueño único del AppLayout y su redirect a /dashboard.
export const routes = [
  {
    path: '/login',
    component: PublicLayout,
    children: [{ path: '', name: 'login', component: LoginView, meta: { public: true } }],
  },
  {
    path: '/',
    component: AppLayout,
    meta: { requiresAuth: true },
    children: [
      { path: '', redirect: '/dashboard' },
      { path: 'dashboard', name: 'dashboard', component: DashboardView },
      { path: 'patients', name: 'patients', component: PatientsView },
      { path: 'appointments', name: 'appointments', component: AppointmentsView },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    component: PublicLayout,
    children: [{ path: '', name: 'not-found', component: NotFoundView }],
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Guard de autenticación (sección 9). Antes de decidir nada, espera a que
// la sesión se haya restaurado (GET /api/auth/me, ver authStore.bootstrap)
// — si no, la PRIMERA navegación de una recarga de página vería siempre
// `isAuthenticated === false` (el store empieza vacío) y mandaría al login
// a un usuario con una sesión perfectamente válida. bootstrap() es
// idempotente: solo la primera llamada dispara la petición real, el resto
// (si el guard corre de nuevo antes de que termine) esperan la misma
// promesa — así tampoco hay una "ventana" en la que una navegación
// más rápida que /api/auth/me decida antes de tiempo.
//
// Exportado por separado (en vez de solo pasarlo a router.beforeEach) para
// que router.spec.js pueda probar la MISMA función, montada sobre la MISMA
// tabla `routes` de arriba, en vez de retipearla — así un futuro cambio en
// las rutas reales (p. ej. otro choque de paths como el corregido en la
// Fase 1) vuelve a fallar en las pruebas en lugar de pasar inadvertido.
export async function authGuard(to) {
  const authStore = useAuthStore();

  if (!authStore.isBootstrapped) {
    await authStore.bootstrap();
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }

  if (to.name === 'login' && authStore.isAuthenticated) {
    return { name: 'dashboard' };
  }

  return true;
}

router.beforeEach(authGuard);

export default router;
