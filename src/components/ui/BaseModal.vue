<script setup>
// Diálogo accesible (sección 13 — WCAG 2.2 AA): role="dialog" + aria-modal,
// título anunciado vía aria-labelledby, cierre con Escape y con click en
// el overlay, el foco se mueve al diálogo al abrirse, SE DEVUELVE al
// elemento que lo abrió al cerrarse, y Tab queda atrapado dentro del
// diálogo mientras está abierto (nunca se "escapa" hacia el contenido de
// detrás, que sigue siendo parte del DOM aunque esté visualmente oculto
// por el overlay).
import { nextTick, useId, watch } from 'vue';
import { X } from 'lucide-vue-next';

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  title: { type: String, required: true },
});

const emit = defineEmits(['update:modelValue']);

const titleId = useId();
let dialogEl = null;
let previouslyFocusedElement = null;

function close() {
  emit('update:modelValue', false);
}

function focusableElements() {
  if (!dialogEl) return [];
  return Array.from(
    dialogEl.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  );
}

function trapTab(event) {
  const elements = focusableElements();
  if (elements.length === 0) return;

  const first = elements[0];
  const last = elements[elements.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    close();
  } else if (event.key === 'Tab') {
    trapTab(event);
  }
}

watch(
  () => props.modelValue,
  async (isOpen) => {
    if (isOpen) {
      previouslyFocusedElement = document.activeElement;
      await nextTick();
      dialogEl?.focus();
    } else if (previouslyFocusedElement) {
      await nextTick();
      previouslyFocusedElement.focus?.();
      previouslyFocusedElement = null;
    }
  },
);
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="base-modal__overlay" @mousedown.self="close">
      <div
        :ref="(el) => (dialogEl = el)"
        class="base-modal"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
        @keydown="onKeydown"
      >
        <header class="base-modal__header">
          <h2 :id="titleId" class="base-modal__title">{{ title }}</h2>
          <button type="button" class="base-modal__close" aria-label="Cerrar" @click="close">
            <X :size="18" aria-hidden="true" />
          </button>
        </header>
        <div class="base-modal__body">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.base-modal__overlay {
  position: fixed;
  inset: 0;
  background: rgb(15 23 42 / 0.45);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--space-5) var(--space-4);
  overflow-y: auto;
  z-index: 50;
}

.base-modal {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  width: 100%;
  max-width: 560px;
  margin-top: var(--space-6);
}

.base-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--color-border);
}

.base-modal__title {
  font-size: 1.1rem;
}

.base-modal__close {
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--color-text-muted);
  padding: var(--space-1);
  border-radius: var(--radius-sm);
}

.base-modal__body {
  padding: var(--space-5);
}
</style>
