<script setup>
import { Menu, X } from 'lucide-vue-next';
import { useAuthStore } from '../../stores/authStore';
import { useClinicStore } from '../../stores/clinicStore';
import InstallPrompt from '../pwa/InstallPrompt.vue';

defineProps({
  sidebarOpen: { type: Boolean, default: false },
});

defineEmits(['toggle-sidebar']);

const authStore = useAuthStore();
const clinicStore = useClinicStore();
</script>

<template>
  <header class="app-header">
    <button
      type="button"
      class="app-header__menu-toggle"
      :aria-expanded="sidebarOpen"
      aria-controls="app-sidebar"
      aria-label="Abrir menú de navegación"
      @click="$emit('toggle-sidebar')"
    >
      <X v-if="sidebarOpen" :size="20" aria-hidden="true" />
      <Menu v-else :size="20" aria-hidden="true" />
    </button>

    <p class="app-header__title">MediControl</p>

    <InstallPrompt class="app-header__install" />

    <div class="app-header__user">
      <span v-if="authStore.user" class="app-header__user-name">
        {{ authStore.user.name }}
        <template v-if="clinicStore.activeClinic"> · {{ clinicStore.activeClinic.clinic_name }}</template>
      </span>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  height: var(--header-height);
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 0 var(--space-4);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  /* En 375px el menú + título + botón de instalar + usuario no siempre
     caben en una sola fila sin esto: evita el scroll horizontal del
     header (sección 12) dejando que el nombre de usuario sea quien se
     trunque (ver .app-header__user-name), no quien desborde. */
  min-width: 0;
  /* Por encima del sidebar móvil (z-index 40) y su scrim (30): el botón
     de menú debe seguir siendo clickeable para poder CERRAR el sidebar
     que él mismo abrió, sin importar qué más cambie debajo. */
  position: relative;
  z-index: 45;
}

.app-header__menu-toggle {
  display: inline-flex;
  flex-shrink: 0;
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--color-text);
  padding: var(--space-2);
  border-radius: var(--radius-sm);
}

.app-header__title {
  flex-shrink: 0;
  font-weight: 700;
  color: var(--color-primary-dark);
}

.app-header__install {
  flex-shrink: 0;
}

.app-header__user {
  margin-left: auto;
  min-width: 0;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.app-header__user-name {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}

@media (min-width: 768px) {
  .app-header__menu-toggle {
    display: none;
  }

  .app-header {
    padding: 0 var(--space-6);
  }
}
</style>
