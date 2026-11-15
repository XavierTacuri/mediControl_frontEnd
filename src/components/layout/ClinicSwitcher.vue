<script setup>
// Solo se muestra cuando el usuario pertenece a más de un consultorio
// (sección 10). Cambiar de selección llama a POST /api/auth/clinic de
// verdad (clinicStore.selectClinic); clinicStore es quien decide, a
// partir de eso, limpiar pacientes/citas y reiniciar la conexión SSE —
// este componente solo informa la intención del usuario.
import { ref } from 'vue';
import { useClinicStore } from '../../stores/clinicStore';
import { useNotificationStore } from '../../stores/notificationStore';

const clinicStore = useClinicStore();
const notificationStore = useNotificationStore();
const isSwitching = ref(false);

async function handleChange(event) {
  const clinicId = Number(event.target.value);
  if (clinicId === clinicStore.activeClinicId) return;

  const previousClinicId = clinicStore.activeClinicId;
  isSwitching.value = true;
  try {
    await clinicStore.selectClinic(clinicId);
  } catch {
    event.target.value = String(previousClinicId);
    notificationStore.push({ type: 'error', message: 'No se pudo cambiar de consultorio. Intenta de nuevo.' });
  } finally {
    isSwitching.value = false;
  }
}
</script>

<template>
  <div v-if="clinicStore.hasMultipleClinics" class="clinic-switcher">
    <label for="clinic-switcher-select" class="sr-only">Consultorio activo</label>
    <select
      id="clinic-switcher-select"
      class="clinic-switcher__select"
      :value="clinicStore.activeClinicId"
      :disabled="isSwitching"
      @change="handleChange"
    >
      <option v-for="clinic in clinicStore.clinics" :key="clinic.clinic_id" :value="clinic.clinic_id">
        {{ clinic.clinic_name }}
      </option>
    </select>
  </div>
</template>

<style scoped>
.clinic-switcher__select {
  min-height: 36px;
  padding: 0 var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  font-size: 0.85rem;
  max-width: 220px;
}
</style>
