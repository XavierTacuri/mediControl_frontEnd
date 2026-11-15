<script setup>
// Input con label real asociado (sección 14: "labels asociados a
// formularios") y mensajes de error/ayuda enlazados vía aria-describedby,
// para que un lector de pantalla los anuncie sin depender solo del color.
import { computed, useId } from 'vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, required: true },
  type: { type: String, default: 'text' },
  placeholder: { type: String, default: '' },
  hint: { type: String, default: '' },
  error: { type: String, default: '' },
  required: { type: Boolean, default: false },
  autocomplete: { type: String, default: 'off' },
});

defineEmits(['update:modelValue']);

const inputId = useId();
const hintId = computed(() => `${inputId}-hint`);
const errorId = computed(() => `${inputId}-error`);
const describedBy = computed(() => {
  const ids = [];
  if (props.hint) ids.push(hintId.value);
  if (props.error) ids.push(errorId.value);
  return ids.length ? ids.join(' ') : undefined;
});
</script>

<template>
  <div class="base-field">
    <label :for="inputId" class="base-field__label">
      {{ label }}
      <span v-if="required" aria-hidden="true" class="base-field__required">*</span>
    </label>
    <input
      :id="inputId"
      class="base-field__input"
      :class="{ 'base-field__input--invalid': !!error }"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :required="required"
      :autocomplete="autocomplete"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="$emit('update:modelValue', $event.target.value)"
    />
    <p v-if="hint && !error" :id="hintId" class="base-field__hint">{{ hint }}</p>
    <p v-if="error" :id="errorId" class="base-field__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.base-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.base-field__label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text);
}

.base-field__required {
  color: var(--color-danger);
}

.base-field__input {
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.base-field__input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.base-field__input--invalid {
  border-color: var(--color-danger);
}

.base-field__hint {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.base-field__error {
  font-size: 0.8rem;
  color: var(--color-danger);
}
</style>
