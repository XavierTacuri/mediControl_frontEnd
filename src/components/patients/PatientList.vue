<script setup>
// Lista de pacientes (tabla en escritorio, tarjetas en móvil vía CSS —
// ver .data-table en global.css). Solo props y emits: la vista padre
// decide qué hacer con cada acción (sección 5).
//
// canEdit/canDelete: la vista los calcula a partir de los permisos
// reales del consultorio activo (clinicStore.permissions) — este
// componente solo oculta botones que el backend rechazaría de todas
// formas (sección 9: "no mostrar acciones sin permiso").
import { Pencil, Trash2 } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';

defineProps({
  patients: { type: Array, required: true },
  canEdit: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
});

defineEmits(['edit', 'delete']);
</script>

<template>
  <div class="data-table-wrapper">
    <table class="data-table">
      <caption class="sr-only">Listado de pacientes</caption>
      <thead>
        <tr>
          <th scope="col">Nombre</th>
          <th scope="col">Teléfono</th>
          <th scope="col">Correo</th>
          <th v-if="canEdit || canDelete" scope="col"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="patient in patients" :key="patient.id">
          <td data-label="Nombre">{{ patient.first_name }} {{ patient.last_name }}</td>
          <td data-label="Teléfono">{{ patient.phone || '—' }}</td>
          <td data-label="Correo">{{ patient.email || '—' }}</td>
          <td v-if="canEdit || canDelete" data-label="Acciones">
            <div class="row-actions">
              <BaseButton
                v-if="canEdit"
                variant="secondary"
                size="sm"
                :aria-label="`Editar a ${patient.first_name} ${patient.last_name}`"
                @click="$emit('edit', patient)"
              >
                <Pencil :size="16" aria-hidden="true" />
                Editar
              </BaseButton>
              <BaseButton
                v-if="canDelete"
                variant="danger"
                size="sm"
                :aria-label="`Eliminar a ${patient.first_name} ${patient.last_name}`"
                @click="$emit('delete', patient)"
              >
                <Trash2 :size="16" aria-hidden="true" />
                Eliminar
              </BaseButton>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
