<script setup>
// Vista de pacientes conectada a la API real (sección 6). Búsqueda y
// paginación las resuelve el backend (GET /api/patients?search=&page=&
// limit=); el consultorio se resuelve siempre desde la sesión, nunca se
// envía un clinic_id desde aquí.
import { computed, onMounted, ref, watch } from 'vue';
import { Plus } from 'lucide-vue-next';
import { useAsyncResource } from '../composables/useAsyncResource';
import { useDisclosure } from '../composables/useDisclosure';
import { useDebouncedRef } from '../composables/useDebouncedRef';
import { useNetworkStatus } from '../composables/useNetworkStatus';
import { useNotificationStore } from '../stores/notificationStore';
import { useClinicStore } from '../stores/clinicStore';
import * as patientsApi from '../features/patients/patientsApi';
import { friendlyErrorMessage } from '../services/errorMessages';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseModal from '../components/ui/BaseModal.vue';
import LoadingState from '../components/ui/LoadingState.vue';
import ErrorState from '../components/ui/ErrorState.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import Pagination from '../components/ui/Pagination.vue';
import PatientList from '../components/patients/PatientList.vue';
import PatientForm from '../components/patients/PatientForm.vue';

const PAGE_LIMIT = 10;

const notificationStore = useNotificationStore();
const clinicStore = useClinicStore();

const searchInput = ref('');
const search = useDebouncedRef(searchInput, 300); // sección 14: no una petición por tecla
const page = ref(1);

const resource = useAsyncResource(
  (options) => patientsApi.listPatients({ search: search.value, page: page.value, limit: PAGE_LIMIT, ...options }),
  { isEmpty: (data) => !data || data.patients.length === 0 },
);

onMounted(() => resource.load());

watch(search, () => {
  page.value = 1;
  resource.load();
});
watch(page, () => resource.load());
// Cambiar de consultorio invalida cualquier dato en pantalla: nunca se
// mezclan pacientes de dos consultorios distintos (sección 10).
watch(
  () => clinicStore.version,
  () => {
    page.value = 1;
    resource.load();
  },
);

const { isOnline } = useNetworkStatus();

// Permisos "puros" (según el rol, sin importar la red) — solo para
// decidir el aviso informativo de abajo, que no debe confundirse con
// estar offline (el OfflineBanner global ya cubre ese caso).
const hasAnyWriteRole = computed(
  () =>
    clinicStore.permissions.has('patients:create') ||
    clinicStore.permissions.has('patients:update') ||
    clinicStore.permissions.has('patients:delete'),
);

// Sin conexión, ninguna escritura puede llegar al servidor (sección 8:
// "deshabilitar operaciones que requieran servidor", "evitar formularios
// que aparenten guardar datos") — no tiene sentido ofrecer un botón que
// solo abriría un formulario condenado a fallar.
const canCreate = computed(() => clinicStore.permissions.has('patients:create') && isOnline.value);
const canEdit = computed(() => clinicStore.permissions.has('patients:update') && isOnline.value);
const canDelete = computed(() => clinicStore.permissions.has('patients:delete') && isOnline.value);

const modal = useDisclosure(false);
const editingPatient = ref(null);
const formLoading = ref(false);
const formError = ref('');

function openCreate() {
  editingPatient.value = null;
  formError.value = '';
  modal.open();
}

function openEdit(patient) {
  editingPatient.value = patient;
  formError.value = '';
  modal.open();
}

async function handleSubmit(payload) {
  if (formLoading.value) return; // sección 14: nunca un segundo envío mientras el primero está en vuelo
  formLoading.value = true;
  formError.value = '';
  try {
    if (editingPatient.value) {
      await patientsApi.updatePatient(editingPatient.value.id, payload);
      notificationStore.push({ type: 'success', message: 'Paciente actualizado.' });
    } else {
      await patientsApi.createPatient(payload);
      notificationStore.push({ type: 'success', message: 'Paciente registrado.' });
    }
    modal.close();
    await resource.load();
  } catch (err) {
    formError.value = friendlyErrorMessage(err);
  } finally {
    formLoading.value = false;
  }
}

const deletingId = ref(null);

async function handleDelete(patient) {
  if (deletingId.value) return;
  const confirmed = window.confirm(`¿Eliminar a ${patient.first_name} ${patient.last_name}? Esta acción no se puede deshacer.`);
  if (!confirmed) return;

  deletingId.value = patient.id;
  try {
    await patientsApi.deletePatient(patient.id);
    notificationStore.push({ type: 'success', message: 'Paciente eliminado.' });
    // Si era el último registro de una página distinta de la primera,
    // retrocede en vez de quedar mirando una página vacía.
    if (resource.data.value?.patients.length === 1 && page.value > 1) {
      page.value -= 1;
    } else {
      await resource.load();
    }
  } catch (err) {
    // 409: el paciente tiene citas registradas (ver patients.service.js) —
    // se muestra tal cual, con el mensaje claro que ya traduce errorMessages.js.
    notificationStore.push({ type: 'error', message: friendlyErrorMessage(err) });
  } finally {
    deletingId.value = null;
  }
}
</script>

<template>
  <div class="view">
    <header class="view-header">
      <div>
        <h1>Pacientes</h1>
        <p>Consulta, registra y edita la información básica de tus pacientes.</p>
      </div>
      <BaseButton v-if="canCreate" @click="openCreate">
        <Plus :size="16" aria-hidden="true" />
        Nuevo paciente
      </BaseButton>
    </header>

    <BaseCard>
      <div class="toolbar">
        <label for="patient-search" class="sr-only">Buscar paciente</label>
        <input
          id="patient-search"
          v-model="searchInput"
          type="search"
          class="patients-view__search"
          placeholder="Buscar por nombre o apellido…"
        />
      </div>

      <LoadingState v-if="resource.isLoading.value" label="Cargando pacientes…" />
      <ErrorState v-else-if="resource.isError.value" :message="resource.error.value" @retry="resource.load()" />
      <EmptyState
        v-else-if="resource.isEmptyState.value"
        title="No se encontraron pacientes"
        message="Prueba con otro término de búsqueda o registra un paciente nuevo."
      />

      <template v-else-if="resource.isSuccess.value">
        <PatientList
          :patients="resource.data.value.patients"
          :can-edit="canEdit"
          :can-delete="canDelete"
          @edit="openEdit"
          @delete="handleDelete"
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
      message="Tu rol actual solo permite consultar pacientes."
    />

    <BaseModal v-model="modal.isOpen.value" :title="editingPatient ? 'Editar paciente' : 'Registrar paciente'">
      <PatientForm
        :patient="editingPatient"
        :loading="formLoading"
        :server-error="formError"
        @submit="handleSubmit"
        @cancel="modal.close"
      />
    </BaseModal>
  </div>
</template>

<style scoped>
.patients-view__search {
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  width: 100%;
  max-width: 320px;
}
</style>
