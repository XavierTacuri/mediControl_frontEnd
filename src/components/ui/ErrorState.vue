<script setup>
import { AlertTriangle } from 'lucide-vue-next';
import BaseButton from './BaseButton.vue';

defineProps({
  message: { type: String, default: 'Ocurrió un error inesperado.' },
});

defineEmits(['retry']);
</script>

<template>
  <div class="error-state" role="alert">
    <AlertTriangle class="error-state__icon" aria-hidden="true" :size="32" />
    <p class="error-state__message">{{ message }}</p>
    <BaseButton variant="secondary" size="sm" @click="$emit('retry')">Reintentar</BaseButton>
  </div>
</template>

<style scoped>
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-3);
  padding: var(--space-6) var(--space-4);
}

.error-state__icon {
  color: var(--color-danger);
}

.error-state__message {
  color: var(--color-text);
}
</style>
