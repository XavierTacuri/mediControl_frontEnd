// Cliente HTTP centralizado para la API de MediControl (sección 11).
//
// - Usa rutas relativas /api por defecto: el proxy de Vite (en dev, ver
//   vite.config.js) o Netlify reenviando /api/* (en producción, modalidad
//   same-origin) las resuelven contra el backend real sin que este
//   módulo conozca ningún host. Solo en modalidad cross-origin se
//   antepone API_BASE_URL (ver src/config/apiBase.js) a cada ruta — nunca
//   un host fijo codificado aquí.
// - `credentials: 'include'` en cada petición: la sesión viaja por la
//   cookie HttpOnly del backend, nunca por localStorage ni por un header
//   Authorization con un token que este cliente tendría que guardar.
// - El token CSRF se guarda SOLO en memoria (variable de este módulo),
//   nunca en localStorage/sessionStorage (sección 10) — se pierde en cada
//   recarga de página a propósito, igual que en el frontend React.
// - Los errores del backend llegan como { status: 'error', message,
//   details? } (ver src/middlewares/errorHandler.js del backend); esta
//   capa los normaliza en un ApiError con `.status` HTTP para que las
//   vistas decidan qué mostrar sin volver a parsear nada.
// - Cada llamada acepta un AbortController vía `signal`, necesario para
//   cancelar peticiones en vuelo (condiciones de carrera, sección 8).

import { API_BASE_URL } from '../config/apiBase';

let csrfToken = null;

export function setCsrfToken(token) {
  csrfToken = token || null;
}

export function getCsrfToken() {
  return csrfToken;
}

// Permite reaccionar a un 401 inesperado en CUALQUIER petición — no solo
// en el login o en el GET /api/auth/me del arranque (esos dos NUNCA
// llaman a este handler: ver `isSessionCheck` abajo, un 401 ahí es el
// caso normal de "todavía no hay sesión" o "credenciales inválidas", no
// una sesión que expiró a mitad de uso). Lo registra main.js, que es
// quien tiene acceso tanto al store de auth como al router (evita un
// import circular: este módulo no conoce Pinia ni vue-router).
let onUnauthorized = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

function isSessionCheck(path) {
  return path === '/auth/login' || path === '/auth/me';
}

export class ApiError extends Error {
  constructor(message, { status, details, cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.cause = cause;
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (!SAFE_METHODS.has(method) && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (cause) {
    if (cause.name === 'AbortError') throw cause;
    // Problema de red (backend caído, sin conexión, etc.): no hay
    // respuesta HTTP que parsear, solo un mensaje genérico para el usuario.
    throw new ApiError('No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.', { cause });
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    if (response.status === 401 && !isSessionCheck(path)) {
      onUnauthorized?.();
    }
    throw new ApiError((data && data.message) || 'Ocurrió un error inesperado.', {
      status: response.status,
      details: data && data.details,
    });
  }

  return data;
}

export const apiClient = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};
