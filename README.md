# MediControl — Vue 3 SPA/PWA

## 1. Objetivo y alcance

MediControl es una aplicación académica que permite gestionar pacientes
ficticios, agendar y dar seguimiento a citas médicas, y consultar
indicadores básicos de un consultorio. Este repositorio contiene
únicamente el **frontend Vue 3** de la Unidad 3; consume la API REST
desarrollada en la Unidad 2 con **Express 5 y SQLite**
([repositorio backend](https://github.com/XavierTacuri/mediControl)),
que debe ejecutarse por separado.

## 2. Arquitectura

- **Vue 3** (Composition API) con componentes reutilizables y
  responsabilidad única.
- **Vue Router** para la navegación entre vistas y el guard de
  autenticación.
- **Pinia** para el estado compartido real: sesión, consultorio activo
  y notificaciones.
- **Composables** para lógica reutilizable (estados de carga,
  *debounce* de búsqueda, eventos SSE).
- **`src/services/apiClient.js`** como cliente HTTP centralizado.

```mermaid
flowchart TD
    A[Vue 3] --> B[Componentes / Router / Pinia]
    B --> C[apiClient.js]
    C --> D[API REST Express]
    D --> E[SQLite]
```

## 3. Consumo de API

`apiClient.js` usa `fetch` con `credentials: 'include'` (cookie de
sesión `HttpOnly`) y comprueba `response.ok` antes de interpretar
cualquier respuesta, normalizando los errores HTTP en una clase
`ApiError` única. Las peticiones que modifican datos envían el token
CSRF en una cabecera; las que cambian de contexto (filtros, búsquedas)
usan `AbortController` para cancelar una petición anterior si ya no
hace falta su resultado. Un `EventSource` (SSE) mantiene el listado de
citas y el dashboard al día en tiempo real.

## 4. Instalación y credenciales de prueba

**Backend** ([repositorio](https://github.com/XavierTacuri/mediControl)):

```bash
git clone https://github.com/XavierTacuri/mediControl.git
cd mediControl
npm ci
cp .env.example .env
```

En `.env`, define:

```
NODE_ENV=development
DEMO_MODE=false
DEMO_USERS_PASSWORD=<una-contraseña-local-de-prueba>
SESSION_SECRET=<genera-un-valor-aleatorio-y-largo>
```

Conserva el resto de variables de `.env.example` tal cual. Luego:

```bash
npm run seed:demo
npm start
```

**Frontend** (este repositorio):

```bash
git clone https://github.com/XavierTacuri/mediControl_frontEnd.git
cd mediControl_frontEnd
npm ci
npm run dev
```

Abre la URL que indique Vite (normalmente `http://localhost:5174`) e
inicia sesión con el usuario ficticio `medico.independiente@example.test`
y la contraseña que definiste en `DEMO_USERS_PASSWORD`.

> **Importante:** `seed:demo` es idempotente — si el usuario ya existía
> en la base de datos (de una ejecución anterior), **conserva su
> contraseña original** y no la reemplaza solo porque `.env` cambió.
> En una base de datos nueva, la contraseña válida es la que tenga
> `DEMO_USERS_PASSWORD` en ese momento. Nunca publiques esa contraseña
> ni el archivo `.env` en GitHub.

## 5. PWA y pruebas

La aplicación tiene manifest e íconos propios, y un Service Worker
(Workbox) que precachea únicamente el *shell* estático — **`/api/*`
nunca se cachea**, toda petición a la API va siempre a la red. Es
instalable desde el navegador y fue revisada en 375/768/1440px y con
criterios de accesibilidad (WCAG 2.2 AA).

```bash
npx vitest run     # suite de Vitest
npm run build       # genera dist/ (incluye el Service Worker)
npm run preview     # sirve el build en http://localhost:4174
```

La suite de Vitest (171 pruebas) y una auditoría Lighthouse real sobre
el build (Performance 100, Accessibility 100, Best Practices 96)
respaldan esta fase.
