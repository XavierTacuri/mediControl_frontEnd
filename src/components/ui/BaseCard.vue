<script setup>
defineProps({
  title: { type: String, default: '' },
});
</script>

<template>
  <section class="base-card">
    <header v-if="title || $slots.actions" class="base-card__header">
      <h2 v-if="title" class="base-card__title">{{ title }}</h2>
      <div v-if="$slots.actions" class="base-card__actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="base-card__body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.base-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.base-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.base-card__title {
  font-size: 1.05rem;
}
</style>
