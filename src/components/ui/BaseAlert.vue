<script setup>
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from 'lucide-vue-next';
import { computed } from 'vue';

const props = defineProps({
  type: {
    type: String,
    default: 'info',
    validator: (value) => ['info', 'success', 'warning', 'error'].includes(value),
  },
  message: { type: String, required: true },
  dismissible: { type: Boolean, default: false },
});

defineEmits(['dismiss']);

const icon = computed(() => ({ info: Info, success: CheckCircle2, warning: AlertTriangle, error: XCircle })[props.type]);

// Los errores se anuncian de inmediato (assertive); el resto puede
// esperar a que el lector de pantalla termine lo que estaba leyendo
// (sección 14: "mensajes con aria-live cuando corresponda").
const ariaLive = computed(() => (props.type === 'error' ? 'assertive' : 'polite'));
</script>

<template>
  <div class="base-alert" :class="`base-alert--${type}`" role="status" :aria-live="ariaLive">
    <component :is="icon" class="base-alert__icon" aria-hidden="true" :size="18" />
    <div class="base-alert__body">
      <p class="base-alert__message">{{ message }}</p>
      <div v-if="$slots.actions" class="base-alert__actions">
        <slot name="actions" />
      </div>
    </div>
    <button
      v-if="dismissible"
      type="button"
      class="base-alert__dismiss"
      aria-label="Cerrar aviso"
      @click="$emit('dismiss')"
    >
      <X :size="16" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.base-alert {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  border: 1px solid transparent;
}

.base-alert__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.base-alert__actions {
  display: flex;
  gap: var(--space-2);
}

.base-alert__icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.base-alert__dismiss {
  background: transparent;
  border: none;
  cursor: pointer;
  color: inherit;
  display: inline-flex;
  padding: var(--space-1);
  border-radius: var(--radius-sm);
}

.base-alert--info {
  background: var(--color-info-bg);
  color: var(--color-primary-dark);
}

.base-alert--success {
  background: var(--color-success-bg);
  color: var(--color-success);
}

.base-alert--warning {
  background: var(--color-warning-bg);
  color: var(--color-warning);
}

.base-alert--error {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
</style>
