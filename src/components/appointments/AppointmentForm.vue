<script setup>
// Agendamiento/reprogramación de citas. `patients` y `doctors` llegan por
// prop, ya desde la API real (sección 7); `appointment` es null al
// agendar o la cita existente al reprogramar.
//
// El formulario pide Fecha + Hora + Duración (en minutos) en vez de
// inicio/fin por separado: así el usuario nunca tiene que calcular la
// hora de fin a mano. `Date` interpreta "YYYY-MM-DDTHH:mm" (sin offset)
// como HORA LOCAL del navegador; `.toISOString()` la convierte a UTC —
// que es justo el formato que exige el backend (ver
// appointments.schema.js, `isoDateTime`). La interfaz solo trabaja en
// hora local; el UTC es un detalle de transporte hacia la API.
import { computed, reactive, watch } from 'vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseAlert from '../ui/BaseAlert.vue';

const props = defineProps({
  appointment: { type: Object, default: null },
  patients: { type: Array, required: true },
  doctors: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  serverError: { type: String, default: '' },
});

const emit = defineEmits(['submit', 'cancel']);

// PATCH /api/appointments/:id (ver appointments.schema.js,
// updateAppointmentSchema) es .strict() y SOLO admite starts_at/ends_at/
// status — patient_id y doctor_id no existen en ese contrato (sí en
// POST /api/appointments, createAppointmentSchema). Este formulario
// sirve para ambos casos, así que el modo "reprogramar" (appointment !=
// null) nunca debe tratarse como una variante del modo "agendar": el
// paciente y el médico quedan fijos (de solo lectura) y jamás se incluyen
// en el payload emitido, para no repetir el 400 "Unrecognized keys" que
// el backend ya rechaza.
const isRescheduling = computed(() => props.appointment != null);

const currentPatientName = computed(() => {
  const patient = props.patients.find((p) => p.id === props.appointment?.patient_id);
  return patient ? `${patient.first_name} ${patient.last_name}` : 'Paciente no disponible';
});

const currentDoctorName = computed(() => {
  const doctor = props.doctors.find((d) => d.id === props.appointment?.doctor_id);
  return doctor ? doctor.name : 'Médico no disponible';
});

function pad(n) {
  return String(n).padStart(2, '0');
}

function toDateInputValue(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toTimeInputValue(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const form = reactive({ patient_id: '', doctor_id: '', date: '', time: '', duration: 30 });
const errors = reactive({ patient_id: '', doctor_id: '', date: '', time: '', duration: '' });

function resetFromProp() {
  form.patient_id = props.appointment?.patient_id ? String(props.appointment.patient_id) : '';
  form.doctor_id = props.appointment?.doctor_id ? String(props.appointment.doctor_id) : '';

  if (props.appointment?.starts_at) {
    const startsAt = new Date(props.appointment.starts_at);
    const endsAt = new Date(props.appointment.ends_at);
    form.date = toDateInputValue(startsAt);
    form.time = toTimeInputValue(startsAt);
    form.duration = Math.max(5, Math.round((endsAt.getTime() - startsAt.getTime()) / 60000));
  } else {
    form.date = '';
    form.time = '';
    form.duration = 30;
  }

  errors.patient_id = '';
  errors.doctor_id = '';
  errors.date = '';
  errors.time = '';
  errors.duration = '';
}

watch(() => props.appointment, resetFromProp, { immediate: true });

const computedStartsAt = computed(() => {
  if (!form.date || !form.time) return null;
  const candidate = new Date(`${form.date}T${form.time}`);
  return Number.isNaN(candidate.getTime()) ? null : candidate;
});

function validate() {
  // Al reprogramar, patient_id/doctor_id ya están fijados por la cita
  // existente (ver computed de arriba) — no son campos del formulario en
  // ese modo, así que nunca deben bloquear el envío ni ser requeridos.
  errors.patient_id = !isRescheduling.value && !form.patient_id ? 'Selecciona un paciente.' : '';
  errors.doctor_id = !isRescheduling.value && !form.doctor_id ? 'Selecciona un médico.' : '';
  errors.date = form.date ? '' : 'Indica la fecha.';
  errors.time = form.time ? '' : 'Indica la hora.';
  errors.duration = Number(form.duration) > 0 ? '' : 'La duración debe ser mayor a 0.';

  // No permitir agendar en el pasado (sección 7): validación visual
  // inmediata; el backend igual lo revalida (422) como última palabra.
  if (!errors.date && !errors.time && computedStartsAt.value && computedStartsAt.value.getTime() < Date.now()) {
    errors.date = 'No se pueden agendar citas en el pasado.';
  }

  return !errors.patient_id && !errors.doctor_id && !errors.date && !errors.time && !errors.duration;
}

function handleSubmit() {
  if (props.loading) return; // sección 14: nunca un segundo envío mientras el primero está en vuelo
  if (!validate()) return;

  const startsAt = computedStartsAt.value;
  const endsAt = new Date(startsAt.getTime() + Number(form.duration) * 60000);

  // Dos contratos distintos a propósito (ver comentario de
  // isRescheduling): nunca se construye un único objeto con campos
  // "de más" que luego se omitirían condicionalmente — cada rama emite
  // exactamente las claves que su endpoint real admite.
  if (isRescheduling.value) {
    emit('submit', {
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
    });
  } else {
    emit('submit', {
      patient_id: Number(form.patient_id),
      doctor_id: Number(form.doctor_id),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
    });
  }
}
</script>

<template>
  <form class="appointment-form" novalidate @submit.prevent="handleSubmit">
    <BaseAlert v-if="serverError" type="error" :message="serverError" />
    <div class="form-grid form-grid--2col">
      <!-- Reprogramar: paciente/médico son de solo lectura (PATCH no los
           admite, ver isRescheduling más arriba) — se muestran como
           información fija, nunca como un control editable. Cada campo
           tiene su propio par v-if/v-else (Vue exige que sean adyacentes;
           dos v-if separados seguidos de dos v-else NO se emparejan como
           cabría esperar). -->
      <div v-if="isRescheduling" class="base-field">
        <span class="base-field__label">Paciente</span>
        <p id="appointment-patient-readonly" class="base-field__static">{{ currentPatientName }}</p>
      </div>
      <div v-else class="base-field">
        <label for="appointment-patient" class="base-field__label">Paciente<span aria-hidden="true"> *</span></label>
        <select id="appointment-patient" class="base-field__input" v-model="form.patient_id" :aria-invalid="errors.patient_id ? 'true' : undefined">
          <option value="" disabled>Selecciona un paciente</option>
          <option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">
            {{ patient.first_name }} {{ patient.last_name }}
          </option>
        </select>
        <p v-if="errors.patient_id" class="base-field__error" role="alert">{{ errors.patient_id }}</p>
      </div>

      <div v-if="isRescheduling" class="base-field">
        <span class="base-field__label">Médico</span>
        <p id="appointment-doctor-readonly" class="base-field__static">{{ currentDoctorName }}</p>
      </div>
      <div v-else class="base-field">
        <label for="appointment-doctor" class="base-field__label">Médico<span aria-hidden="true"> *</span></label>
        <select id="appointment-doctor" class="base-field__input" v-model="form.doctor_id" :aria-invalid="errors.doctor_id ? 'true' : undefined">
          <option value="" disabled>Selecciona un médico</option>
          <option v-for="doctor in doctors" :key="doctor.id" :value="String(doctor.id)">
            {{ doctor.name }}
          </option>
        </select>
        <p v-if="errors.doctor_id" class="base-field__error" role="alert">{{ errors.doctor_id }}</p>
      </div>

      <div class="base-field">
        <label for="appointment-date" class="base-field__label">Fecha<span aria-hidden="true"> *</span></label>
        <input id="appointment-date" type="date" class="base-field__input" v-model="form.date" :aria-invalid="errors.date ? 'true' : undefined" />
        <p v-if="errors.date" class="base-field__error" role="alert">{{ errors.date }}</p>
      </div>

      <div class="base-field">
        <label for="appointment-time" class="base-field__label">Hora<span aria-hidden="true"> *</span></label>
        <input id="appointment-time" type="time" class="base-field__input" v-model="form.time" :aria-invalid="errors.time ? 'true' : undefined" />
        <p v-if="errors.time" class="base-field__error" role="alert">{{ errors.time }}</p>
      </div>

      <div class="base-field">
        <label for="appointment-duration" class="base-field__label">Duración (minutos)<span aria-hidden="true"> *</span></label>
        <input
          id="appointment-duration"
          type="number"
          min="5"
          step="5"
          class="base-field__input"
          v-model.number="form.duration"
          :aria-invalid="errors.duration ? 'true' : undefined"
        />
        <p v-if="errors.duration" class="base-field__error" role="alert">{{ errors.duration }}</p>
      </div>
    </div>

    <div class="form-actions">
      <BaseButton variant="secondary" type="button" @click="$emit('cancel')">Cancelar</BaseButton>
      <BaseButton type="submit" :loading="loading">{{ appointment ? 'Reprogramar' : 'Agendar cita' }}</BaseButton>
    </div>
  </form>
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
}

.base-field__input {
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.base-field__error {
  font-size: 0.8rem;
  color: var(--color-danger);
}

.base-field__static {
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 0 var(--space-3);
  margin: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface-muted, var(--color-surface));
  color: var(--color-text-muted, inherit);
}
</style>
