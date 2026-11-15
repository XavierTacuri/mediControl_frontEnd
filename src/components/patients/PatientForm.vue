<script setup>
// Formulario de alta/edición de pacientes. Recibe el paciente a editar (o
// null para "crear") por prop y SOLO emite el payload al padre — nunca
// muta la prop directamente (sección 5).
import { reactive, watch } from 'vue';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseAlert from '../ui/BaseAlert.vue';

const props = defineProps({
  patient: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  serverError: { type: String, default: '' },
});

const emit = defineEmits(['submit', 'cancel']);

// Espejo local editable: así nunca se escribe sobre `props.patient`.
const form = reactive({ first_name: '', last_name: '', phone: '', email: '' });
const errors = reactive({ first_name: '', last_name: '', phone: '', email: '' });

function resetFromProp() {
  form.first_name = props.patient?.first_name || '';
  form.last_name = props.patient?.last_name || '';
  form.phone = props.patient?.phone || '';
  form.email = props.patient?.email || '';
  errors.first_name = '';
  errors.last_name = '';
  errors.phone = '';
  errors.email = '';
}

watch(() => props.patient, resetFromProp, { immediate: true });

// Validación visual básica (sección 8); las reglas de negocio completas
// (longitudes, formato exacto) las impone el backend con zod — ver
// src/modules/patients/patients.schema.js.
const PHONE_PATTERN = /^[+]?[0-9\s\-()]{6,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate() {
  errors.first_name = form.first_name.trim().length >= 2 ? '' : 'El nombre debe tener al menos 2 caracteres.';
  errors.last_name = form.last_name.trim().length >= 2 ? '' : 'El apellido debe tener al menos 2 caracteres.';
  errors.phone = !form.phone || PHONE_PATTERN.test(form.phone) ? '' : 'Ingresa un teléfono válido.';
  errors.email = !form.email || EMAIL_PATTERN.test(form.email) ? '' : 'Ingresa un correo válido.';
  return !errors.first_name && !errors.last_name && !errors.phone && !errors.email;
}

function handleSubmit() {
  // Guarda extra contra envíos duplicados (sección 14): el botón ya
  // queda disabled mientras `loading`, pero el evento `submit` del
  // formulario también puede llegar por Enter en un campo, no solo por
  // click en el botón.
  if (props.loading) return;
  if (!validate()) return;
  emit('submit', {
    first_name: form.first_name.trim(),
    last_name: form.last_name.trim(),
    phone: form.phone.trim() || undefined,
    email: form.email.trim() || undefined,
  });
}
</script>

<template>
  <form class="patient-form" novalidate @submit.prevent="handleSubmit">
    <BaseAlert v-if="serverError" type="error" :message="serverError" />
    <div class="form-grid form-grid--2col">
      <BaseInput v-model="form.first_name" label="Nombre" required autocomplete="given-name" :error="errors.first_name" />
      <BaseInput v-model="form.last_name" label="Apellido" required autocomplete="family-name" :error="errors.last_name" />
      <BaseInput v-model="form.phone" label="Teléfono" autocomplete="tel" hint="Opcional" :error="errors.phone" />
      <BaseInput v-model="form.email" label="Correo" type="email" autocomplete="email" hint="Opcional" :error="errors.email" />
    </div>
    <div class="form-actions">
      <BaseButton variant="secondary" type="button" @click="$emit('cancel')">Cancelar</BaseButton>
      <BaseButton type="submit" :loading="loading">{{ patient ? 'Guardar cambios' : 'Registrar paciente' }}</BaseButton>
    </div>
  </form>
</template>
