<script setup>
// Vista de citas conectada a la API real (sección 7). El backend NO
// denormaliza nombres en /api/appointments (solo ids, ver
// appointments.controller.js/serializeAppointment): se cargan pacientes y
// médicos del consultorio activo y se cruzan por id antes de mostrar la
// tabla. El alcance por médico ("un doctor puro solo ve sus propias
// citas") lo aplica el backend solo con la sesión — este frontend nunca
// decide eso, solo muestra lo que la API ya devolvió.
import { computed, onMounted, ref, watch } from 'vue';
import { Plus } from 'lucide-vue-next';
import { useAsyncResource } from '../composables/useAsyncResource';
import { useDisclosure } from '../composables/useDisclosure';
import { usePeopleDirectory } from '../composables/usePeopleDirectory';
import { useNetworkStatus } from '../composables/useNetworkStatus';
import { useNotificationStore } from '../stores/notificationStore';
import { useClinicStore } from '../stores/clinicStore';
import { useAppointmentEventsStore } from '../stores/appointmentEventsStore';
import * as appointmentsApi from '../features/appointments/appointmentsApi';
import { friendlyErrorMessage } from '../services/errorMessages';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseModal from '../components/ui/BaseModal.vue';
import LoadingState from '../components/ui/LoadingState.vue';
import ErrorState from '../components/ui/ErrorState.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import Pagination from '../components/ui/Pagination.vue';
import AppointmentFilters from '../components/appointments/AppointmentFilters.vue';
import AppointmentList from '../components/appointments/AppointmentList.vue';
import AppointmentForm from '../components/appointments/AppointmentForm.vue';

const PAGE_LIMIT = 10;

const notificationStore = useNotificationStore();
const clinicStore = useClinicStore();
const sse = useAppointmentEventsStore();
const directory = usePeopleDirectory();

const filters = ref({ status: '', from: '', to: '' });
const page = ref(1);

const resource = useAsyncResource(
  (options) =>
    appointmentsApi.listAppointments({
      status: filters.value.status,
      from: filters.value.from,
      to: filters.value.to,
      page: page.value,
      limit: PAGE_LIMIT,
      ...options,
    }),
  { isEmpty: (data) => !data || data.appointments.length === 0 },
);

const enrichedAppointments = computed(() => {
  if (!resource.data.value) return [];
  return resource.data.value.appointments.map((appointment) => ({
    ...appointment,
    patient_name: directory.patientName(appointment.patient_id),
    doctor_name: directory.doctorName(appointment.doctor_id),
  }));
});

onMounted(async () => {
  await directory.load();
  resource.load();
});

watch(filters, () => {
  page.value = 1;
  resource.load();
});
watch(page, () => resource.load());
// Cambiar de consultorio invalida cualquier dato en pantalla: nunca se
// mezclan citas de dos consultorios distintos (sección 10).
watch(
  () => clinicStore.version,
  async () => {
    page.value = 1;
    await directory.load();
    resource.load();
  },
);
// Una notificación SSE (cita creada/actualizada/cancelada/completada en
// este consultorio) refresca la lista — sección 11.
watch(
  () => sse.lastEvent,
  () => resource.load(),
);

const { isOnline } = useNetworkStatus();

const hasAnyWriteRole = computed(
  () =>
    clinicStore.permissions.has('appointments:create') ||
    clinicStore.permissions.has('appointments:update') ||
    clinicStore.permissions.has('appointments:cancel'),
);

// Sin conexión, ninguna escritura puede llegar al servidor (sección 8).
const canCreate = computed(() => clinicStore.permissions.has('appointments:create') && isOnline.value);
const canUpdate = computed(() => clinicStore.permissions.has('appointments:update') && isOnline.value);
const canCancel = computed(() => clinicStore.permissions.has('appointments:cancel') && isOnline.value);

const modal = useDisclosure(false);
const editingAppointment = ref(null);
const formLoading = ref(false);
const formError = ref('');

function openCreate() {
  editingAppointment.value = null;
  formError.value = '';
  modal.open();
}

function openReschedule(appointment) {
  editingAppointment.value = appointment;
  formError.value = '';
  modal.open();
}

async function handleSubmit(payload) {
  if (formLoading.value) return;
  formLoading.value = true;
  formError.value = '';
  try {
    if (editingAppointment.value) {
      await appointmentsApi.updateAppointment(editingAppointment.value.id, payload);
      notificationStore.push({ type: 'success', message: 'Cita reprogramada.' });
    } else {
      await appointmentsApi.createAppointment(payload);
      notificationStore.push({ type: 'success', message: 'Cita agendada.' });
    }
    modal.close();
    await resource.load();
  } catch (err) {
    // 409 (solapamiento de horario) o 422 (paciente/médico inválido,
    // fecha pasada) llegan aquí con un mensaje ya traducido.
    formError.value = friendlyErrorMessage(err);
  } finally {
    formLoading.value = false;
  }
}

const pendingActionId = ref(null);

async function runAction(appointment, action, successMessage) {
  if (pendingActionId.value) return; // sección 14: nunca dos acciones a la vez sobre la lista
  pendingActionId.value = appointment.id;
  try {
    await action();
    notificationStore.push({ type: 'success', message: successMessage });
    await resource.load();
  } catch (err) {
    notificationStore.push({ type: 'error', message: friendlyErrorMessage(err) });
  } finally {
    pendingActionId.value = null;
  }
}

const handleConfirm = (appointment) =>
  runAction(appointment, () => appointmentsApi.updateAppointment(appointment.id, { status: 'confirmed' }), 'Cita confirmada.');

const handleComplete = (appointment) =>
  runAction(appointment, () => appointmentsApi.updateAppointment(appointment.id, { status: 'completed' }), 'Cita marcada como completada.');

function handleCancel(appointment) {
  const confirmed = window.confirm('¿Cancelar esta cita? Esta acción no se puede deshacer.');
  if (!confirmed) return;
  return runAction(appointment, () => appointmentsApi.cancelAppointment(appointment.id), 'Cita cancelada.');
}
</script>

<template>
  <div class="view">
    <header class="view-header">
      <div>
        <h1>Citas médicas</h1>
        <p>Agenda, reprograma y cancela citas del consultorio activo.</p>
      </div>
      <BaseButton v-if="canCreate" @click="openCreate">
        <Plus :size="16" aria-hidden="true" />
        Agendar cita
      </BaseButton>
    </header>

    <BaseCard>
      <div class="toolbar">
        <AppointmentFilters v-model="filters" />
      </div>

      <LoadingState v-if="resource.isLoading.value" label="Cargando citas…" />
      <ErrorState v-else-if="resource.isError.value" :message="resource.error.value" @retry="resource.load()" />
      <EmptyState
        v-else-if="resource.isEmptyState.value"
        title="No hay citas para este filtro"
        message="Cambia el filtro de estado o agenda una nueva cita."
      />

      <template v-else-if="resource.isSuccess.value">
        <AppointmentList
          :appointments="enrichedAppointments"
          :can-update="canUpdate"
          :can-cancel="canCancel"
          @confirm="handleConfirm"
          @complete="handleComplete"
          @reschedule="openReschedule"
          @cancel="handleCancel"
        />
        <Pagination
          :page="resource.data.value.page"
          :total-pages="resource.data.value.totalPages"
          :total="resource.data.value.total"
          @update:page="(nextPage) => (page = nextPage)"
        />
      </template>
    </BaseCard>

    <BaseAlert
      v-if="!hasAnyWriteRole && resource.isSuccess.value"
      type="info"
      message="Tu rol actual solo permite consultar citas."
    />

    <BaseModal v-model="modal.isOpen.value" :title="editingAppointment ? 'Reprogramar cita' : 'Agendar cita'">
      <AppointmentForm
        :appointment="editingAppointment"
        :patients="directory.patients.value"
        :doctors="directory.doctors.value"
        :loading="formLoading"
        :server-error="formError"
        @submit="handleSubmit"
        @cancel="modal.close"
      />
    </BaseModal>
  </div>
</template>
