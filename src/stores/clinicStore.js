import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { apiClient } from '../services/apiClient';
import { computePermissions } from '../services/permissions';
import { useAppointmentEventsStore } from './appointmentEventsStore';

// Separado de authStore a propósito: un mismo usuario autenticado puede
// pertenecer a varios consultorios y cambiar de consultorio activo sin
// re-autenticarse (POST /api/auth/clinic, ver src/modules/auth/auth.routes.js
// del backend) — es estado compartido distinto, con su propio ciclo de vida.
export const useClinicStore = defineStore('clinic', () => {
  const clinics = ref([]);
  const activeClinicId = ref(null);
  // Se incrementa cada vez que cambia el consultorio activo (login,
  // selectClinic, logout). Las vistas de pacientes/citas lo observan para
  // descartar datos del consultorio anterior y volver a cargar — nunca se
  // "mezclan" registros de dos consultorios distintos (sección 10).
  const version = ref(0);

  const activeClinic = computed(
    () => clinics.value.find((clinic) => clinic.clinic_id === activeClinicId.value) || null,
  );
  const hasMultipleClinics = computed(() => clinics.value.length > 1);
  // Espejo de la matriz RBAC del backend (services/permissions.js) sobre
  // los roles del usuario EN EL CONSULTORIO ACTIVO — nunca sobre roles de
  // otro consultorio ni sobre algo que el cliente decida por su cuenta.
  const permissions = computed(() => computePermissions(activeClinic.value?.roles || []));

  // Abre/cierra la conexión SSE según el consultorio activo y sus
  // permisos (sección 11: una sola conexión por sesión+consultorio;
  // reiniciar al cambiar de consultorio). Se llama desde setClinics,
  // selectClinic y reset — nunca queda a cargo de cada vista por separado.
  function syncAppointmentEvents() {
    const sse = useAppointmentEventsStore();
    sse.disconnect();
    if (activeClinicId.value && permissions.value.has('appointments:read')) {
      sse.connect();
    }
  }

  function setClinics(nextClinics, nextActiveClinicId) {
    clinics.value = nextClinics || [];
    activeClinicId.value = nextActiveClinicId ?? null;
    version.value += 1;
    syncAppointmentEvents();
  }

  async function selectClinic(clinicId) {
    await apiClient.post('/auth/clinic', { clinic_id: clinicId });
    activeClinicId.value = clinicId;
    version.value += 1;
    syncAppointmentEvents();
  }

  function reset() {
    clinics.value = [];
    activeClinicId.value = null;
    version.value += 1;
    useAppointmentEventsStore().disconnect();
  }

  return {
    clinics,
    activeClinicId,
    version,
    activeClinic,
    hasMultipleClinics,
    permissions,
    setClinics,
    selectClinic,
    reset,
  };
});
