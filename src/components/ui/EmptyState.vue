<script setup>
import { Inbox } from 'lucide-vue-next';

defineProps({
  title: { type: String, required: true },
  message: { type: String, default: '' },
  icon: { type: Object, default: () => Inbox },
});
</script>

<template>
  <div class="empty-state">
    <component :is="icon" class="empty-state__icon" aria-hidden="true" :size="32" />
    <h3 class="empty-state__title">{{ title }}</h3>
    <p v-if="message" class="empty-state__message">{{ message }}</p>
    <div v-if="$slots.action" class="empty-state__action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-2);
  padding: var(--space-6) var(--space-4);
  color: var(--color-text-muted);
}

.empty-state__icon {
  color: var(--color-text-muted);
}

.empty-state__title {
  color: var(--color-text);
  font-size: 1rem;
}

.empty-state__action {
  margin-top: var(--space-2);
}
</style>
