// URL base del backend — Unidad 4, Fase 3 ("Same-origin proxy vs.
// cross-origin", ver backend README).
//
// Vacía por defecto: en modalidad same-origin (proxy de Vite en
// desarrollo, o Netlify reenviando /api/* al backend en producción) las
// rutas relativas /api ya resuelven solas, sin necesidad de ningún host
// explícito — ni apiClient.js ni appointmentEventsStore.js cambian de
// comportamiento si esta variable no se define.
//
// Solo se define (p. ej. VITE_API_BASE_URL=https://backend.up.railway.app)
// cuando el backend corre en modalidad cross-origin — el navegador llama
// directo a esa URL en vez de a una ruta relativa. Cualquier variable
// VITE_* queda embebida en texto plano en el JavaScript compilado y es
// pública: nunca un secreto, solo el host público del backend.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
