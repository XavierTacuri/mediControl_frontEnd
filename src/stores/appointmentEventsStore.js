import { ref } from 'vue';
import { defineStore } from 'pinia';
import { useNotificationStore } from './notificationStore';
import { API_BASE_URL } from '../config/apiBase';

// GET /api/appointments/events (src/modules/appointments/appointments.events.js)
// emite mensajes SSE con formato `event: <tipo>\ndata: <json>\n\n`, uno de
// estos cuatro tipos, con SOLO { appointment_id, patient_id, doctor_id,
// status, occurred_at } — nunca nombres ni ningún otro dato clínico. Por
// eso las notificaciones de aquí abajo son genéricas (sección 11: "no
// mostrar datos sensibles del evento").
const EVENT_TYPES = ['appointment.created', 'appointment.updated', 'appointment.cancelled', 'appointment.completed'];

const NOTIFICATION_MESSAGES = {
  'appointment.created': 'Se agendó una nueva cita.',
  'appointment.updated': 'Una cita fue reprogramada.',
  'appointment.cancelled': 'Una cita fue cancelada.',
  'appointment.completed': 'Una cita se marcó como completada.',
};

// Conexión SSE compartida (una sola por sesión + consultorio activo, ver
// clinicStore.js, que decide cuándo abrirla/cerrarla según permisos y
// consultorio activo). Vive en Pinia porque varias vistas no emparentadas
// (AppointmentsView, DashboardView) necesitan reaccionar al mismo stream.
export const useAppointmentEventsStore = defineStore('appointmentEvents', () => {
  let source = null;
  const isConnected = ref(false);
  // Último evento recibido: { type, data, receivedAt }. Las vistas que
  // necesitan refrescarse hacen `watch(() => store.lastEvent, ...)`.
  const lastEvent = ref(null);

  function connect() {
    if (source) return; // ya conectado: nunca abrir una segunda conexión.

    // withCredentials: true es obligatorio en modalidad cross-origin (la
    // cookie de sesión solo viaja si el navegador la adjunta a una
    // petición entre sitios); en same-origin es un no-op inocuo.
    source = new EventSource(`${API_BASE_URL}/api/appointments/events`, { withCredentials: true });

    source.addEventListener('open', () => {
      isConnected.value = true;
    });

    for (const type of EVENT_TYPES) {
      source.addEventListener(type, (event) => {
        let data = null;
        try {
          data = JSON.parse(event.data);
        } catch {
          data = null;
        }
        lastEvent.value = { type, data, receivedAt: Date.now() };
        useNotificationStore().push({ type: 'info', message: NOTIFICATION_MESSAGES[type] });
      });
    }

    // No hace falta reconectar a mano: EventSource nativo reintenta solo
    // tras un error de red o un cierre del servidor (p. ej. el heartbeat de
    // appointments.events.js cierra la conexión si la sesión ya no es
    // válida). Aquí solo reflejamos el estado para la UI.
    source.addEventListener('error', () => {
      isConnected.value = false;
    });
  }

  function disconnect() {
    if (!source) return;
    source.close();
    source = null;
    isConnected.value = false;
  }

  return { isConnected, lastEvent, connect, disconnect };
});
