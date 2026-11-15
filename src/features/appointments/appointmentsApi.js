// Envuelve apiClient con el contrato REAL de /api/appointments (sección
// 7), ver src/modules/appointments/{appointments.controller,
// appointments.schema}.js del backend. El alcance por médico (un doctor
// "puro" solo ve/gestiona sus propias citas) y las transiciones de estado
// válidas los decide el backend (appointments.service.js); esta capa no
// los reimplementa, solo da forma a la petición/respuesta.
import { apiClient } from '../../services/apiClient';

function toQueryString(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, value);
    }
  }
  const string = query.toString();
  return string ? `?${string}` : '';
}

export function listAppointments({ status, doctor_id, patient_id, from, to, page, limit, signal } = {}) {
  return apiClient.get(
    `/appointments${toQueryString({ status, doctor_id, patient_id, from, to, page, limit })}`,
    { signal },
  );
}

export function getAppointment(id, { signal } = {}) {
  return apiClient.get(`/appointments/${id}`, { signal });
}

// GET /api/appointments/doctors — { doctors: [{ id, name }] }. Solo
// médicos activos con rol 'doctor' en el consultorio activo (ver
// appointments.repository.js / listDoctorsInClinic).
export function listDoctors({ signal } = {}) {
  return apiClient.get('/appointments/doctors', { signal });
}

export function createAppointment(data) {
  return apiClient.post('/appointments', data);
}

// PATCH /api/appointments/:id — reprogramar (starts_at/ends_at) y/o
// cambiar de estado (status) en la misma llamada; el backend valida la
// transición completa (ver appointments.service.js, TRANSITIONS).
export function updateAppointment(id, data) {
  return apiClient.patch(`/appointments/${id}`, data);
}

// DELETE /api/appointments/:id — cancelación lógica (204 sin cuerpo).
export function cancelAppointment(id) {
  return apiClient.delete(`/appointments/${id}`);
}
