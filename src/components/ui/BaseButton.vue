<script setup>
// Botón real (sección 14: "botones reales", nunca un <div> con click) que
// cubre las variantes visuales que necesita el resto de la app. Usa
// $attrs para que cualquier atributo nativo (type, aria-*, title...) pase
// directo al <button>, sin que cada caso de uso tenga que redeclararlo.
defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'secondary', 'danger', 'ghost'].includes(value),
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md'].includes(value),
  },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  type: { type: String, default: 'button' },
});

defineEmits(['click']);
</script>

<template>
  <button
    class="base-button"
    :class="[`base-button--${variant}`, `base-button--${size}`]"
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    v-bind="$attrs"
    @click="(event) => $emit('click', event)"
  >
    <span v-if="loading" class="base-button__spinner" aria-hidden="true"></span>
    <slot />
  </button>
</template>

<style scoped>
.base-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  border-radius: var(--radius-md);
  border: 1px solid transparent;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  /* Área táctil mínima adecuada en móvil (sección 13). */
  min-height: 40px;
  padding: 0 var(--space-4);
  white-space: nowrap;
}

.base-button--sm {
  min-height: 34px;
  padding: 0 var(--space-3);
  font-size: 0.875rem;
}

.base-button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.base-button--primary {
  background: var(--color-primary);
  color: #fff;
}

.base-button--primary:hover:not(:disabled) {
  background: var(--color-primary-dark);
}

.base-button--secondary {
  background: var(--color-surface);
  color: var(--color-text);
  border-color: var(--color-border);
}

.base-button--secondary:hover:not(:disabled) {
  background: var(--color-bg);
}

.base-button--danger {
  background: var(--color-danger-bg);
  color: var(--color-danger);
  border-color: var(--color-danger-bg);
}

.base-button--danger:hover:not(:disabled) {
  background: #fde2e2;
}

.base-button--ghost {
  background: transparent;
  color: var(--color-text-muted);
}

.base-button--ghost:hover:not(:disabled) {
  background: var(--color-bg);
  color: var(--color-text);
}

.base-button__spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: base-button-spin 0.6s linear infinite;
}

@keyframes base-button-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
