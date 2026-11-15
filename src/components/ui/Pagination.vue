<script setup>
// Paginación controlada por el backend (page/limit/total/totalPages en la
// respuesta de GET /api/patients y GET /api/appointments) — nunca se
// pagina en el cliente sobre una lista completa descargada de antemano.
import BaseButton from './BaseButton.vue';

const props = defineProps({
  page: { type: Number, required: true },
  totalPages: { type: Number, required: true },
  total: { type: Number, required: true },
});

defineEmits(['update:page']);
</script>

<template>
  <nav v-if="totalPages > 1" class="pagination" aria-label="Paginación">
    <BaseButton
      variant="secondary"
      size="sm"
      :disabled="page <= 1"
      @click="$emit('update:page', page - 1)"
    >
      Anterior
    </BaseButton>
    <span aria-live="polite">Página {{ page }} de {{ totalPages }} ({{ total }} en total)</span>
    <BaseButton
      variant="secondary"
      size="sm"
      :disabled="page >= totalPages"
      @click="$emit('update:page', page + 1)"
    >
      Siguiente
    </BaseButton>
  </nav>
</template>
