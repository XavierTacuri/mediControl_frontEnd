<script setup>
// Dashboard con datos reales (sección 8). No existe un endpoint de
// estadísticas en el backend — tampoco se crea uno nuevo: los totales se
// derivan de los mismos GET /api/patients y GET /api/appointments que ya
// usan PatientsView/AppointmentsView, pidiendo limit=1 (el campo `total`
// de la respuesta ya es el conteo real, independiente de cuántos
// elementos se devuelvan — ver patients.service.js/appointments.service.js).
//
// Cada consulta se intenta SOLO si el rol activo tiene el permiso de
// lectura correspondiente (sección 9): un admin puro o una enfermera ven
// "Sin acceso" en vez de disparar una petición que el backend rechazaría
// con 403 de todas formas.
import { computed, onMounted, watch } from 'vue';
import { CalendarCheck, CalendarClock, CheckCircle2, Users } from 'lucide-vue-next';
import { useAsyncResource } from '../composables/useAsyncResource';
import { usePeopleDirectory } from '../composables/usePeopleDirectory';
import { useClinicStore } from '../stores/clinicStore';
import { useAppointmentEventsStore } from '../stores/appointmentEventsStore';
import * as patientsApi from '../features/patients/patientsApi';
import * as appointmentsApi from '../features/appointments/appointmentsApi';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import LoadingState from '../components/ui/LoadingState.vue';
import ErrorState from '../components/ui/ErrorState.vue';
import EmptyState from '../components/ui/EmptyState.vue';

const clinicStore = useClinicStore();
const sse = useAppointmentEventsStore();
const directory = usePeopleDirectory();

async function fetchSummary(options) {
  const canReadPatients = clinicStore.permissions.has('patients:read');
  const canReadAppointments = clinicStore.permissions.has('appointments:read');

  const countByStatus = (status) =>
    canReadAppointments
      ? appointmentsApi.listAppointments({ status, page: 1, limit: 1 }, options).then((r) => r.total)
      : Promise.resolve(null);

  const upcomingByStatus = (status) =>
    canReadAppointments
      ? appointmentsApi.listAppointments({ status, page: 1, limit: 5 }, options).then((r) => r.appointments)
      : Promise.resolve([]);

  const [totalPatients, scheduled, confirmed, completed, upcomingScheduled, upcomingConfirmed] = await Promise.all([
    canReadPatients ? patientsApi.listPatients({ page: 1, limit: 1 }, options).then((r) => r.total) : Promise.resolve(null),
    countByStatus('scheduled'),
    countByStatus('confirmed'),
    countByStatus('completed'),
    upcomingByStatus('scheduled'),
    upcomingByStatus('confirmed'),
  ]);

  const upcoming = [...upcomingScheduled, ...upcomingConfirmed]
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
    .slice(0, 5);

  return { totalPatients, scheduled, confirmed, completed, upcoming, canReadPatients, canReadAppointments };
}

// El dashboard siempre tiene "algo" que mostrar (números, o "sin acceso")
// — nunca pasa por el estado "vacío", solo carga/éxito/error.
const summary = useAsyncResource(fetchSummary, { isEmpty: () => false });

function reload() {
  summary.load();
}

onMounted(async () => {
  await directory.load();
  reload();
});

// Cambiar de consultorio invalida los indicadores anteriores (sección 10).
watch(() => clinicStore.version, async () => {
  await directory.load();
  reload();
});
// Una notificación SSE actualiza los indicadores y la lista de próximas
// citas sin que el usuario tenga que recargar la página (sección 11).
watch(() => sse.lastEvent, reload);

const hasAnyClinicalAccess = computed(
  () => summary.data.value?.canReadPatients || summary.data.value?.canReadAppointments,
);

function formatDateTime(isoString) {
  return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(isoString));
}
</script>

<template>
  <div class="view">
    <header class="view-header">
      <div>
        <h1>Dashboard</h1>
        <p>Resumen de pacientes y citas del consultorio activo.</p>
      </div>
    </header>

    <LoadingState v-if="summary.isLoading.value" label="Cargando indicadores…" />
    <ErrorState v-else-if="summary.isError.value" :message="summary.error.value" @retry="reload" />

    <template v-else-if="summary.isSuccess.value">
      <BaseAlert
        v-if="!hasAnyClinicalAccess"
        type="info"
        message="Tu rol actual no tiene acceso a pacientes ni citas en este consultorio."
      />

      <div class="stat-grid">
        <BaseCard>
          <div class="stat-card">
            <Users class="stat-card__icon" aria-hidden="true" :size="22" />
            <div>
              <p class="stat-card__value">{{ summary.data.value.canReadPatients ? summary.data.value.totalPatients : 'Sin acceso' }}</p>
              <p class="stat-card__label">Pacientes</p>
            </div>
          </div>
        </BaseCard>
        <BaseCard>
          <div class="stat-card">
            <CalendarClock class="stat-card__icon" aria-hidden="true" :size="22" />
            <div>
              <p class="stat-card__value">{{ summary.data.value.canReadAppointments ? summary.data.value.scheduled : 'Sin acceso' }}</p>
              <p class="stat-card__label">Citas programadas</p>
            </div>
          </div>
        </BaseCard>
        <BaseCard>
          <div class="stat-card">
            <CalendarCheck class="stat-card__icon" aria-hidden="true" :size="22" />
            <div>
              <p class="stat-card__value">{{ summary.data.value.canReadAppointments ? summary.data.value.confirmed : 'Sin acceso' }}</p>
              <p class="stat-card__label">Citas confirmadas</p>
            </div>
          </div>
        </BaseCard>
        <BaseCard>
          <div class="stat-card">
            <CheckCircle2 class="stat-card__icon" aria-hidden="true" :size="22" />
            <div>
              <p class="stat-card__value">{{ summary.data.value.canReadAppointments ? summary.data.value.completed : 'Sin acceso' }}</p>
              <p class="stat-card__label">Citas completadas</p>
            </div>
          </div>
        </BaseCard>
      </div>

      <BaseCard v-if="summary.data.value.canReadAppointments" title="Próximas citas">
        <EmptyState
          v-if="summary.data.value.upcoming.length === 0"
          title="No hay próximas citas"
          message="Las citas programadas o confirmadas aparecerán aquí."
        />
        <ul v-else class="upcoming-list">
          <li v-for="appointment in summary.data.value.upcoming" :key="appointment.id" class="upcoming-list__item">
            <span>{{ directory.patientName(appointment.patient_id) }} · {{ directory.doctorName(appointment.doctor_id) }}</span>
            <span class="upcoming-list__time">{{ formatDateTime(appointment.starts_at) }}</span>
          </li>
        </ul>
      </BaseCard>
    </template>
  </div>
</template>

<style scoped>
.stat-card {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.stat-card__icon {
  color: var(--color-primary);
  flex-shrink: 0;
}

.stat-card__value {
  font-size: 1.5rem;
  font-weight: 700;
}

.stat-card__label {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.upcoming-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.upcoming-list__item {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-border);
}

.upcoming-list__item:last-child {
  border-bottom: none;
}

.upcoming-list__time {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}
</style>
