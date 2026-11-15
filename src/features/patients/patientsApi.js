// Envuelve apiClient con el contrato REAL de /api/patients (sección 6),
// ver src/modules/patients/{patients.controller,patients.schema}.js del
// backend. No agrega reglas de negocio propias: el backend sigue siendo
// la autoridad (longitudes, formato de teléfono/correo, si se puede
// borrar un paciente con citas, etc.) — aquí solo se da forma a la
// petición/respuesta.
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

// GET /api/patients — el consultorio se resuelve en el backend a partir
// de la sesión (req.context.clinicId); nunca se envía un clinic_id desde
// aquí (sección 6: "no enviar clinic_id arbitrario").
export function listPatients({ search, page, limit, signal } = {}) {
  return apiClient.get(`/patients${toQueryString({ search, page, limit })}`, { signal });
}

export function getPatient(id, { signal } = {}) {
  return apiClient.get(`/patients/${id}`, { signal });
}

export function createPatient(data) {
  return apiClient.post('/patients', data);
}

export function updatePatient(id, data) {
  return apiClient.patch(`/patients/${id}`, data);
}

// DELETE /api/patients/:id responde 204 sin cuerpo; puede responder 409 si
// el paciente tiene citas registradas (ver patients.service.js) — la vista
// que llama a esto decide cómo mostrar ese conflicto, esta capa no lo oculta.
export function deletePatient(id) {
  return apiClient.delete(`/patients/${id}`);
}
