<script setup>
// Punto de entrada visual de la SPA. Toda la navegación vive en el router
// (sección 9).
//
// `ready` solo se vuelve true cuando la navegación inicial terminó de
// resolverse — y eso incluye esperar authGuard, que a su vez espera
// authStore.bootstrap() (GET /api/auth/me). Mientras tanto se muestra un
// estado de carga en vez de montar cualquier vista: así nunca se ve, ni
// un instante, el layout autenticado (o el de login) antes de saber si
// hay sesión real (sección 4: "no mostrar brevemente contenido
// protegido").
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import LoadingState from './components/ui/LoadingState.vue';
import NotificationsTray from './components/layout/NotificationsTray.vue';
import OfflineBanner from './components/pwa/OfflineBanner.vue';
import PwaUpdatePrompt from './components/pwa/PwaUpdatePrompt.vue';

const router = useRouter();
const ready = ref(false);
router.isReady().then(() => {
  ready.value = true;
});
</script>

<template>
  <OfflineBanner />
  <NotificationsTray />
  <PwaUpdatePrompt />
  <LoadingState v-if="!ready" label="Verificando sesión…" />
  <RouterView v-else />
</template>
