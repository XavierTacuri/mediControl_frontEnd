import { ref } from 'vue';
import * as patientsApi from '../features/patients/patientsApi';
import * as appointmentsApi from '../features/appointments/appointmentsApi';

// GET /api/appointments devuelve solo patient_id/doctor_id (ver
// appointments.controller.js/serializeAppointment) — nunca nombres. Este
// composable carga el directorio de pacientes y médicos del consultorio
// activo una vez, y lo usan AppointmentsView y DashboardView para
// resolver esos ids a nombres sin pedir cada cita individualmente.
//
// Tope = el máximo que admite la API (MAX_PAGE_LIMIT en
// patients.schema.js); un consultorio con más pacientes necesitaría
// búsqueda incremental en el selector — limitación documentada en el
// README, no un endpoint nuevo inventado aquí.
const PICKER_LIMIT = 100;

export function usePeopleDirectory() {
  const patients = ref([]);
  const doctors = ref([]);

  // Si el rol activo no tiene patients:read/appointments:read, estas
  // llamadas responden 403: se tragan aquí (nunca se decide un permiso
  // en el cliente) y los nombres simplemente caen al respaldo "#id" —
  // la vista que use este composable ya maneja por su cuenta el 403 de
  // su propio recurso principal.
  async function load() {
    const [patientsResult, doctorsResult] = await Promise.all([
      patientsApi.listPatients({ page: 1, limit: PICKER_LIMIT }).catch(() => ({ patients: [] })),
      appointmentsApi.listDoctors().catch(() => ({ doctors: [] })),
    ]);
    patients.value = patientsResult.patients;
    doctors.value = doctorsResult.doctors;
  }

  function patientName(id) {
    const patient = patients.value.find((p) => p.id === id);
    return patient ? `${patient.first_name} ${patient.last_name}` : `Paciente #${id}`;
  }

  function doctorName(id) {
    return doctors.value.find((d) => d.id === id)?.name || `Médico #${id}`;
  }

  return { patients, doctors, load, patientName, doctorName };
}
