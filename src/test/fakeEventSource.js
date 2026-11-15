// jsdom no implementa EventSource (ver src/test/setup.js, que instala un
// stub no-op global por defecto para que CUALQUIER test que dispare
// clinicStore.syncAppointmentEvents() indirectamente no explote). Esta
// clase es la versión CONTROLABLE del mismo contrato — new EventSource(),
// addEventListener(type, cb), close() — para los tests que sí necesitan
// simular mensajes SSE reales (appointmentEventsStore.spec.js).
export class FakeEventSource {
  static instances = [];

  constructor(url, options) {
    this.url = url;
    this.options = options;
    this.listeners = new Map();
    this.closed = false;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type, callback) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(callback);
  }

  removeEventListener(type, callback) {
    this.listeners.get(type)?.delete(callback);
  }

  // Simula al servidor emitiendo `event: <type>\ndata: <json>\n\n`.
  emit(type, data) {
    const event = { type, data: JSON.stringify(data) };
    for (const callback of this.listeners.get(type) || []) {
      callback(event);
    }
  }

  close() {
    this.closed = true;
  }
}
