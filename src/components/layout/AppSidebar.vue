<script setup>
import { computed } from 'vue';
import { LayoutDashboard, LogOut, Stethoscope, Users } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';
import { useClinicStore } from '../../stores/clinicStore';
import ClinicSwitcher from './ClinicSwitcher.vue';

// Navegación lateral (sección 7): solo los módulos que el backend ya
// implementa — dashboard, pacientes, citas — más cerrar sesión. No se
// añaden enlaces a módulos clínicos inexistentes (sección 18).
//
// Pacientes/Citas solo aparecen si el rol del usuario en el consultorio
// ACTIVO otorga el permiso de lectura correspondiente (sección 9: "no
// mostrar acciones sin permiso" — p. ej. nurse no tiene ninguno de los
// dos). Dashboard siempre se muestra: sus propias tarjetas ya manejan la
// ausencia de permiso caso por caso (ver DashboardView.vue).
defineProps({
  open: { type: Boolean, default: false },
});

const emit = defineEmits(['navigate']);

const router = useRouter();
const authStore = useAuthStore();
const clinicStore = useClinicStore();

const ALL_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: null },
  { to: '/patients', label: 'Pacientes', icon: Users, permission: 'patients:read' },
  { to: '/appointments', label: 'Citas médicas', icon: Stethoscope, permission: 'appointments:read' },
];

const links = computed(() =>
  ALL_LINKS.filter((link) => !link.permission || clinicStore.permissions.has(link.permission)),
);

async function handleLogout() {
  await authStore.logout();
  emit('navigate');
  router.push('/login');
}
</script>

<template>
  <aside class="app-sidebar" :class="{ 'app-sidebar--open': open }" aria-label="Navegación principal">
    <div class="app-sidebar__brand">
      <span class="app-sidebar__brand-mark" aria-hidden="true">MC</span>
      <span class="app-sidebar__brand-name">MediControl</span>
    </div>

    <ClinicSwitcher />

    <nav class="app-sidebar__nav">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="app-sidebar__link"
        @click="emit('navigate')"
      >
        <component :is="link.icon" :size="18" aria-hidden="true" />
        {{ link.label }}
      </RouterLink>
    </nav>

    <button type="button" class="app-sidebar__logout" @click="handleLogout">
      <LogOut :size="18" aria-hidden="true" />
      Cerrar sesión
    </button>
  </aside>
</template>

<style scoped>
.app-sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  width: var(--sidebar-width);
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
  padding: var(--space-5) var(--space-4);
  flex-shrink: 0;
}

.app-sidebar__brand {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: 700;
  color: var(--color-primary-dark);
}

.app-sidebar__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-md);
  background: var(--color-primary);
  color: #fff;
  font-size: 0.8rem;
}

.app-sidebar__nav {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  flex: 1;
}

.app-sidebar__link {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
  font-weight: 500;
  text-decoration: none;
  min-height: 40px;
}

.app-sidebar__link:hover {
  background: var(--color-bg);
  color: var(--color-text);
}

.app-sidebar__link.router-link-active {
  background: var(--color-info-bg);
  color: var(--color-primary-dark);
}

.app-sidebar__logout {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-2) var(--space-3);
  min-height: 40px;
  color: var(--color-danger);
  cursor: pointer;
  font-weight: 600;
}

.app-sidebar__logout:hover {
  background: var(--color-danger-bg);
}

/* Mobile first: la sidebar se oculta fuera de pantalla y AppHeader la
   despliega con un botón de menú (sección 13: "menú móvil accesible").
   Empieza DEBAJO del header (top: var(--header-height), no 0) a
   propósito: si cubriera también el header, el propio botón que la abre
   quedaría tapado por ella y no habría forma de volver a tocarlo para
   cerrarla (bug real encontrado con Playwright — ver scripts/
   verifyResponsiveE2E.mjs — el botón "Abrir menú" quedaba detrás del
   sidebar abierto e interceptaba el click). */
@media (max-width: 767px) {
  .app-sidebar {
    position: fixed;
    top: var(--header-height);
    right: 25%;
    bottom: 0;
    left: 0;
    min-width: 240px;
    transform: translateX(-100%);
    transition: transform 0.2s ease;
    z-index: 40;
    box-shadow: var(--shadow-md);
  }

  .app-sidebar--open {
    transform: translateX(0);
  }
}
</style>
