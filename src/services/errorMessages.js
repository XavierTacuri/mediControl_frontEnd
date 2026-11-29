// Traduce los mensajes REALES del backend (siempre en inglés, ver los
// distintos *.service.js) a mensajes en español para el usuario — nunca
// se inventa un mensaje nuevo, solo se traduce uno que el backend ya
// envía. Para cualquier mensaje no mapeado aquí, se muestra el mensaje
// original del backend como respaldo: nunca un texto técnico de SQLite
// (el backend nunca expone eso, ver errorHandler.js: un 5xx siempre
// responde "Internal server error").
const KNOWN_MESSAGES = {
  'Invalid email or password': 'Correo o contraseña incorrectos.',
  'Too many failed login attempts. Try again later.': 'Demasiados intentos fallidos. Espera un minuto antes de volver a intentarlo.',
  'Cannot delete a patient with appointments on record': 'No se puede eliminar un paciente con citas registradas.',
  'The doctor already has an appointment that overlaps this time slot': 'El médico ya tiene una cita en ese horario.',
  'Appointments cannot be scheduled in the past': 'No se pueden agendar citas en el pasado.',
  'ends_at must be strictly after starts_at': 'La hora de fin debe ser posterior a la de inicio.',
  'A doctor can only manage their own appointments': 'Solo puedes gestionar tus propias citas.',
  'No clinic selected. Call POST /api/auth/clinic first.': 'Selecciona un consultorio para continuar.',
  'You are not a member of the selected clinic': 'Ya no perteneces a ese consultorio.',
  'You are not a member of that clinic': 'Ya no perteneces a ese consultorio.',
  'patient_id does not reference a patient in this clinic': 'El paciente seleccionado no es válido.',
  'doctor_id does not reference an active doctor with the doctor role in this clinic': 'El médico seleccionado no es válido.',
  'At least one field must be provided to update a patient': 'Indica al menos un campo para actualizar.',
  'At least one field must be provided to update an appointment': 'Indica al menos un campo para actualizar.',
  'Cannot cancel a completed appointment': 'No se puede cancelar una cita ya completada.',
};

export function friendlyErrorMessage(err, fallback = 'Ocurrió un error inesperado.') {
  if (!err) return fallback;

  // Error de red (sin status: no hubo respuesta HTTP que interpretar,
  // ver apiClient.js) ya trae un mensaje genérico en español.
  if (err.status === undefined) {
    return err.message || fallback;
  }

  for (const [original, translated] of Object.entries(KNOWN_MESSAGES)) {
    if (err.message?.includes(original)) return translated;
  }

  if (/^Invalid status transition from '\w+' to '\w+'$/.test(err.message || '')) {
    return 'Ese cambio de estado no está permitido para la cita.';
  }
  if (err.message?.startsWith('Cannot modify an appointment with status')) {
    return 'Esta cita ya no se puede modificar (está completada o cancelada).';
  }

  if (err.status === 401) return 'Tu sesión expiró. Inicia sesión de nuevo.';
  if (err.status === 403) return 'No tienes permiso para realizar esta acción.';
  if (err.status === 404) return 'No se encontró el recurso solicitado.';
  // 400 genérico de Zod (ver backend errorHandler.js: "Request validation
  // failed" + `details` con las claves/campos rechazados) — nunca se
  // muestra ese texto ni `details` tal cual: podría listar nombres de
  // campos internos del contrato. Cualquier mensaje MÁS específico ya
  // se tradujo arriba (KNOWN_MESSAGES); este es solo el respaldo genérico.
  if (err.status === 400) return 'No se pudieron validar los datos enviados. Verifica la información e inténtalo de nuevo.';
  if (err.status >= 500) return 'Ocurrió un error en el servidor. Intenta de nuevo más tarde.';

  return err.message || fallback;
}
