<script setup>
import { Compass } from 'lucide-vue-next';
import BaseButton from '../components/ui/BaseButton.vue';
import { useRouter } from 'vue-router';

const router = useRouter();
</script>

<template>
  <main class="not-found-view">
    <Compass class="not-found-view__icon" aria-hidden="true" :size="48" />
    <h1>Página no encontrada</h1>
    <p>La página que buscas no existe o fue movida.</p>
    <BaseButton @click="router.push('/dashboard')">Volver al dashboard</BaseButton>
  </main>
</template>

<style scoped>
.not-found-view {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-3);
  max-width: 360px;
  padding: var(--space-6) var(--space-4);
}

.not-found-view__icon {
  color: var(--color-primary);
}
</style>
