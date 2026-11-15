<script setup>
// Filtros de citas (estado + rango de fechas, sección 7). Un solo
// v-model de objeto { status, from, to } — el padre decide cuándo volver
// a pedir datos a la API con esos valores; este componente no mantiene
// su propia copia.
const props = defineProps({
  modelValue: {
    type: Object,
    required: true,
    validator: (value) => 'status' in value && 'from' in value && 'to' in value,
  },
});

const emit = defineEmits(['update:modelValue']);

const statuses = [
  { value: '', label: 'Todos los estados' },
  { value: 'scheduled', label: 'Programadas' },
  { value: 'confirmed', label: 'Confirmadas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'cancelled', label: 'Canceladas' },
];

function update(field, value) {
  emit('update:modelValue', { ...props.modelValue, [field]: value });
}
</script>

<template>
  <div class="appointment-filters">
    <div class="appointment-filters__field">
      <label for="appointment-status-filter" class="sr-only">Filtrar por estado</label>
      <select
        id="appointment-status-filter"
        class="appointment-filters__select"
        :value="modelValue.status"
        @change="update('status', $event.target.value)"
      >
        <option v-for="status in statuses" :key="status.value" :value="status.value">{{ status.label }}</option>
      </select>
    </div>

    <div class="appointment-filters__field">
      <label for="appointment-from-filter" class="sr-only">Desde</label>
      <input
        id="appointment-from-filter"
        type="date"
        class="appointment-filters__select"
        :value="modelValue.from"
        @change="update('from', $event.target.value)"
      />
    </div>

    <div class="appointment-filters__field">
      <label for="appointment-to-filter" class="sr-only">Hasta</label>
      <input
        id="appointment-to-filter"
        type="date"
        class="appointment-filters__select"
        :value="modelValue.to"
        @change="update('to', $event.target.value)"
      />
    </div>
  </div>
</template>

<style scoped>
.appointment-filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.appointment-filters__select {
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}
</style>
