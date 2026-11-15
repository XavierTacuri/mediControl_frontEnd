<script setup>
// Lista de citas. `appointments` ya llega "enriquecida" con patient_name/
// doctor_name (la API real no los incluye — solo ids, ver
// appointments.controller.js/serializeAppointment — así que
// AppointmentsView.vue los resuelve cruzando con las listas de pacientes
// y médicos antes de pasarlos aquí).
//
// canUpdate/canCancel reflejan los permisos reales del consultorio activo
// (appointments:update / appointments:cancel); las transiciones ofrecidas
// por estado son un espejo de TRANSITIONS en appointments.service.js —
// completed y cancelled son terminales, scheduled puede confirmarse o
// cancelarse, confirmed puede completarse o cancelarse.
import { CalendarCheck, CalendarClock, CheckCircle2, XCircle } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';

defineProps({
  appointments: { type: Array, required: true },
  canUpdate: { type: Boolean, default: false },
  canCancel: { type: Boolean, default: false },
});

defineEmits(['confirm', 'complete', 'reschedule', 'cancel']);

const STATUS_LABELS = {
  scheduled: 'Programada',
  confirmed: 'Confirmada',
  completed: 'Completada',
  cancelled: 'Cancelada',
};

function formatDateTime(isoString) {
  return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(isoString));
}
</script>

<template>
  <div class="data-table-wrapper">
    <table class="data-table">
      <caption class="sr-only">Listado de citas médicas</caption>
      <thead>
        <tr>
          <th scope="col">Paciente</th>
          <th scope="col">Médico</th>
          <th scope="col">Fecha y hora</th>
          <th scope="col">Estado</th>
          <th v-if="canUpdate || canCancel" scope="col"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="appointment in appointments" :key="appointment.id">
          <td data-label="Paciente">{{ appointment.patient_name }}</td>
          <td data-label="Médico">{{ appointment.doctor_name }}</td>
          <td data-label="Fecha y hora">{{ formatDateTime(appointment.starts_at) }}</td>
          <td data-label="Estado">
            <span class="badge" :class="`badge--${appointment.status}`">{{ STATUS_LABELS[appointment.status] }}</span>
          </td>
          <td v-if="canUpdate || canCancel" data-label="Acciones">
            <div class="row-actions">
              <BaseButton
                v-if="canUpdate && appointment.status === 'scheduled'"
                variant="secondary"
                size="sm"
                @click="$emit('confirm', appointment)"
              >
                <CalendarCheck :size="16" aria-hidden="true" />
                Confirmar
              </BaseButton>
              <BaseButton
                v-if="canUpdate && appointment.status === 'confirmed'"
                variant="secondary"
                size="sm"
                @click="$emit('complete', appointment)"
              >
                <CheckCircle2 :size="16" aria-hidden="true" />
                Completar
              </BaseButton>
              <BaseButton
                v-if="canUpdate && ['scheduled', 'confirmed'].includes(appointment.status)"
                variant="secondary"
                size="sm"
                @click="$emit('reschedule', appointment)"
              >
                <CalendarClock :size="16" aria-hidden="true" />
                Reprogramar
              </BaseButton>
              <BaseButton
                v-if="canCancel && ['scheduled', 'confirmed'].includes(appointment.status)"
                variant="danger"
                size="sm"
                @click="$emit('cancel', appointment)"
              >
                <XCircle :size="16" aria-hidden="true" />
                Cancelar
              </BaseButton>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
