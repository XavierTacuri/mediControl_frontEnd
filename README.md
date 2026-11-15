# MediControl — Frontend Vue 3 (SPA/PWA)

## 1. Presentación de MediControl

MediControl es un sistema académico de gestión de consultorios médicos:
registro de pacientes, agendamiento y seguimiento de citas, con
autenticación por sesión, permisos por rol (RBAC) y aislamiento entre
consultorios. Este repositorio contiene **únicamente el frontend Vue 3**
construido para la **Unidad 3** de Aplicaciones Web (Universidad
Politécnica Salesiana) — es una SPA/PWA independiente, reproducible por
su cuenta, que consume la API REST desarrollada en la Unidad 2.

- **Backend (Unidad 2, repositorio aparte, no incluido aquí):**
  [github.com/XavierTacuri/mediControl](https://github.com/XavierTacuri/mediControl)
  — Node.js + Express 5 + SQLite, autenticación por sesión, CSRF, RBAC,
  CRUD de pacientes/citas, eventos SSE. Este frontend **necesita ese
  backend corriendo** para funcionar; no incluye ningún servidor propio.
- **Frontend React (Unidad "Fase 7" del proyecto original):** vive en
  otro repositorio/carpeta del proyecto original y **no forma parte de
  este repositorio** — este Vue es un segundo frontend independiente,
  sin relación de código con aquel.

> **Nota de lectura:** a lo largo de este documento, cualquier mención a
> archivos como `*.controller.js`, `*.service.js`, `*.schema.js`,
> `*.routes.js`, `*.repository.js`, `appointments.events.js` o
> `errorHandler.js` se refiere al código fuente del **backend**
> ([repositorio separado](https://github.com/XavierTacuri/mediControl)),
> no a este repositorio — se citan para explicar el contrato real que
> este frontend consume, nunca como archivos que vayas a encontrar aquí.

## 2. Objetivo de la Unidad 3

Construir una SPA con Vue 3 (Composition API, Vue Router, Pinia),
consumiendo una API REST real con un cliente HTTP centralizado,
manejando concurrencia (`AbortController`) y los cuatro estados de UI
(carga/éxito/vacío/error), para luego convertirla en una **Progressive
Web App** instalable con una experiencia offline limitada y segura —
sin perder de vista la responsividad y la accesibilidad (WCAG 2.2 AA).

> **Datos ficticios únicamente.** Todos los pacientes, citas y usuarios
> usados para construir y probar esta aplicación son de prueba
> (`@example.test`, nombres como "Paciente de Prueba"). **Esta
> aplicación no está preparada para manejar datos médicos reales**: no
> implementa cifrado en reposo, auditoría clínica, ni los controles
> regulatorios (HIPAA/LOPDP/etc.) que un sistema de salud real
> necesitaría. Es un proyecto académico.

## 3. Resumen técnico

La SPA de este repositorio (autenticación real, CRUD de pacientes/citas,
dashboard real, SSE, RBAC, multiconsultorio) es además una **Progressive
Web App** instalable — manifest, Service Worker (Workbox, estrategia
`generateSW`), experiencia offline limitada y segura (nunca se cachean
datos clínicos ni respuestas de `/api`), detección de conectividad,
actualización controlada por el usuario, instalación desde el
navegador, y una revisión de responsividad/accesibilidad verificada con
Playwright y Lighthouse reales (no solo inspección de CSS) — ver
[Verificación end-to-end realizada](#verificación-end-to-end-realizada).

## Arquitectura

```
src/
  app/
    router/
      index.js          # Rutas + guard de autenticación (espera authStore.bootstrap())
  components/
    layout/              # AppSidebar, AppHeader, AppLayout, PublicLayout,
                         # ClinicSwitcher, NotificationsTray
    ui/                  # BaseButton, BaseInput, BaseCard, BaseModal,
                         # BaseAlert, LoadingState, EmptyState, ErrorState,
                         # Pagination
    patients/            # PatientForm, PatientList
    appointments/        # AppointmentForm, AppointmentList, AppointmentFilters
    pwa/                 # OfflineBanner, PwaUpdatePrompt, InstallPrompt
  composables/
    useAsyncResource.js  # Ciclo loading/success/empty/error + AbortController
    useDisclosure.js     # Abrir/cerrar modal o menú móvil (estado local)
    useDebouncedRef.js   # Búsqueda sin una petición por tecla
    usePeopleDirectory.js # Resuelve patient_id/doctor_id -> nombre
    useNetworkStatus.js  # navigator.onLine + eventos online/offline
    usePwaUpdate.js       # Envuelve virtual:pwa-register/vue (registro/actualización)
    useInstallPrompt.js  # Envuelve beforeinstallprompt/appinstalled
  stores/                # Pinia: authStore, clinicStore, notificationStore,
                         # appointmentEventsStore (SSE)
  services/
    apiClient.js         # Cliente HTTP centralizado (fetch + CSRF + 401 global)
    permissions.js       # Espejo de la matriz RBAC real del backend (solo UI)
    errorMessages.js     # Traduce mensajes reales del backend al español
  features/
    patients/patientsApi.js      # GET/POST/PATCH/DELETE /api/patients
    appointments/appointmentsApi.js # idem /api/appointments (+ /doctors)
  pwa/
    manifest.js          # Web App Manifest (fuente única, también usado por Vitest)
    workboxConfig.js      # Opciones de vite-plugin-pwa/Workbox (estrategia de caché)
  views/                 # LoginView, DashboardView, PatientsView,
                         # AppointmentsView, NotFoundView
  styles/global.css      # Paleta, tokens, utilidades, mobile-first
  App.vue                # Espera la navegación inicial antes de renderizar nada
  main.js                # Monta la app y registra el handler de sesión expirada
public/
  icons/                 # favicon.svg, icon-192.png, icon-512.png, maskable-512.png
                         # (generados por scripts/generateIcons.js, identidad propia)
```

Cada componente tiene una responsabilidad única; los componentes de
`patients/` y `appointments/` se comunican con sus vistas únicamente por
**props** (datos hacia abajo) y **emits** (acciones hacia arriba) — nunca
mutan una prop directamente.

## Navegación (Vue Router)

| Ruta            | Vista              | Protegida |
|-----------------|--------------------|-----------|
| `/login`        | `LoginView`        | No        |
| `/`             | redirige a `/dashboard` | — |
| `/dashboard`    | `DashboardView`    | Sí |
| `/patients`     | `PatientsView`     | Sí |
| `/appointments` | `AppointmentsView` | Sí |
| `/*`            | `NotFoundView`     | No |

El guard (`authGuard` en `src/app/router/index.js`) es **async**: antes
de decidir nada, espera `authStore.bootstrap()` (ver abajo). Así, al
recargar la página, la primera navegación nunca manda a `/login` a un
usuario con una sesión válida solo porque el store todavía estaba vacío.
`App.vue` además no monta ninguna vista hasta que `router.isReady()`
resuelve, para que nunca se vea — ni un instante — el layout autenticado
(o el de login) antes de saber si hay sesión real.

## Autenticación y restauración de sesión

```
POST /api/auth/login    -> authStore.login()
POST /api/auth/logout   -> authStore.logout()
GET  /api/auth/me       -> authStore.bootstrap()   (al arrancar la app)
POST /api/auth/clinic   -> clinicStore.selectClinic()
```

- **`authStore.bootstrap()`** se llama una sola vez (es idempotente: una
  segunda llamada mientras la primera sigue en curso devuelve la misma
  promesa) desde el guard de rutas. Usa la cookie `HttpOnly` que ya
  existe en el navegador — por eso la sesión sobrevive a una recarga de
  página sin pedir credenciales de nuevo. Mientras no responde, el guard
  no deja pasar ninguna navegación (ver arriba).
- Un `401` de `/api/auth/me` o `/api/auth/login` es el caso **normal**
  ("todavía no hay sesión" / "credenciales inválidas") y no se anuncia. Un
  error de red o un `5xx` ahí sí deja al usuario como no autenticado, con
  un aviso discreto.
- **Sesión expirada a mitad de uso** (sección 4): un `401` en
  *cualquier otra* petición (`/patients`, `/appointments`, etc.) dispara
  un handler global registrado en `main.js`
  (`apiClient.setUnauthorizedHandler`) que limpia `authStore`/`clinicStore`
  (lo que también cierra la conexión SSE, ver más abajo), muestra un
  aviso y redirige a `/login`. Nunca se confunde con un login fallido:
  `apiClient.js` excluye explícitamente `/auth/login` y `/auth/me` de
  este mecanismo.
- El token CSRF se guarda **solo en memoria** (una variable de módulo en
  `apiClient.js`), nunca en `localStorage`/`sessionStorage` — se pierde
  en cada recarga de página (por diseño) y se recupera de inmediato en
  el siguiente `bootstrap()`.

## Servicio HTTP (`src/services/apiClient.js`)

- Rutas relativas `/api/...`; el proxy de Vite (dev) resuelve contra
  `http://localhost:3000`.
- `credentials: 'include'` en cada petición (cookie `HttpOnly`).
- Cabecera `X-CSRF-Token` añadida automáticamente en métodos no seguros
  (nunca en GET/HEAD/OPTIONS).
- `response.status === 204` devuelve `null` sin intentar parsear cuerpo.
- Normaliza cualquier error del backend
  (`{ status: 'error', message, details? }`, incluidos 400/401/403/404/
  409/422/5xx) en una clase `ApiError` con `.status`/`.details`.
- Cada llamada acepta `signal` (`AbortController`); un `AbortError` se
  re-lanza tal cual, nunca se envuelve como un error "normal".
- `setUnauthorizedHandler()` — ver sección anterior.

`src/services/errorMessages.js` traduce los mensajes reales del backend
(siempre en inglés) a español para mostrarlos al usuario — nunca inventa
un mensaje nuevo ni expone nada técnico (un `5xx` del backend ya solo
dice "Internal server error", ver `errorHandler.js`).

## Pacientes (`src/features/patients/patientsApi.js` + `PatientsView.vue`)

```
GET    /api/patients?search=&page=&limit=
GET    /api/patients/:id
POST   /api/patients
PATCH  /api/patients/:id
DELETE /api/patients/:id
```

- Búsqueda con `useDebouncedRef` (300 ms): teclear rápido no dispara una
  petición por cada tecla, solo la última.
- Paginación **del backend** (`page`/`limit`/`total`/`totalPages` de la
  respuesta) — nunca se pagina en el cliente sobre una lista completa.
- El consultorio se resuelve siempre del lado del servidor a partir de
  la sesión; esta capa nunca envía un `clinic_id`.
- `DELETE` puede responder `409` (paciente con citas registradas) — se
  muestra como un aviso claro, no como un error técnico.
- Crear/editar/eliminar están ocultos si el rol activo no tiene
  `patients:create`/`update`/`delete` (ver [Roles y permisos](#roles-y-permisos-rbac)).

## Citas (`src/features/appointments/appointmentsApi.js` + `AppointmentsView.vue`)

```
GET    /api/appointments?status=&from=&to=&page=&limit=
GET    /api/appointments/:id
GET    /api/appointments/doctors      ({ doctors: [{ id, name }] })
POST   /api/appointments
PATCH  /api/appointments/:id          (reprogramar y/o cambiar status)
DELETE /api/appointments/:id          (cancelación lógica)
```

- La API **no** devuelve nombres de paciente/médico, solo ids (ver
  `appointments.controller.js`/`serializeAppointment`): `AppointmentsView`
  y `DashboardView` usan el composable `usePeopleDirectory` para
  resolverlos cruzando con `GET /api/patients` y `GET /api/appointments/doctors`.
- El formulario pide **Fecha + Hora + Duración** (minutos): `Date`
  interpreta `"YYYY-MM-DDTHH:mm"` sin offset como hora **local** del
  navegador; `.toISOString()` la convierte a UTC, que es el formato que
  exige `appointments.schema.js`. El usuario nunca ve UTC ni calcula la
  hora de fin a mano.
- No se permite agendar en el pasado (validación visual inmediata +
  el backend la revalida con 422 como última palabra).
- Un `409` (el médico ya tiene una cita que se solapa) se muestra de
  forma clara en el propio formulario.
- Transiciones de estado (`Confirmar`, `Completar`, `Reprogramar`,
  `Cancelar`) se ofrecen según el estado actual, espejando
  `TRANSITIONS` de `appointments.service.js` — `completed`/`cancelled`
  son terminales. El backend sigue siendo quien valida la transición de
  verdad; esto solo evita ofrecer un botón que el servidor rechazaría.
- Un médico "puro" (sin `secretary`) solo ve y gestiona sus propias
  citas — eso lo decide el backend filtrando por `doctor_id`, esta vista
  nunca reimplementa ese alcance.

## Dashboard (`DashboardView.vue`)

No existe (ni se creó) un endpoint de estadísticas. Los indicadores se
derivan de los mismos `GET /api/patients` y `GET /api/appointments`
pidiendo `limit=1` — el campo `total` de la respuesta ya es el conteo
real, independiente de cuántos elementos se devuelvan. "Próximas citas"
combina `status=scheduled` y `status=confirmed` (`limit=5` cada una),
ordenadas por fecha en el cliente.

Cada conteo se pide **solo si** el rol activo tiene el permiso de
lectura correspondiente; si no, la tarjeta muestra "Sin acceso" en vez
de disparar una petición que el backend rechazaría con 403 de todas
formas.

## Roles y permisos (RBAC)

`GET /api/auth/me` y `POST /api/auth/login` devuelven, por cada
consultorio, los **roles reales** del usuario (tabla `clinic_memberships`
en SQLite, en el backend) — nunca algo que el cliente decida. Dentro de
*este* repositorio, `src/services/permissions.js` es un **espejo** de la
matriz real de permisos del backend
(`src/middlewares/requirePermission.js` **en el repositorio del
backend**, documentada ahí mismo — no es un secreto) y
`clinicStore.permissions` la calcula sobre los roles del **consultorio
activo únicamente**.

Esto solo controla la UI (ocultar un botón que el servidor rechazaría);
**el backend sigue siendo la autoridad final** — cualquier intento que
de todas formas llegue a la API se valida ahí, con o sin este espejo. Un
`403` real siempre se muestra como un aviso claro y nunca se reintenta
solo (ver `ErrorState`/`friendlyErrorMessage`).

| Rol | En esta UI |
|---|---|
| `doctor` | Ve/gestiona pacientes y SUS citas (el backend filtra por `doctor_id`). |
| `secretary` | Pacientes y citas de todo el consultorio, incluida la eliminación de pacientes. |
| `nurse` | Sin `patients:*` ni `appointments:*` — el sidebar solo muestra "Dashboard", sin botones de escritura. |
| `admin` (solo) | Sin acceso clínico automático — el dashboard muestra "Sin acceso" en pacientes/citas. |

## Multiconsultorio

`ClinicSwitcher.vue` (en `AppSidebar`) solo aparece si el usuario
pertenece a más de un consultorio. Cambiar de selección llama a
`POST /api/auth/clinic` de verdad (`clinicStore.selectClinic`), que:

1. Actualiza `activeClinicId` (y por tanto `permissions`, que depende de
   los roles de ESE consultorio).
2. Incrementa `clinicStore.version` — `PatientsView`/`AppointmentsView`/
   `DashboardView` lo observan para descartar cualquier dato en pantalla
   y volver a cargar desde cero: nunca se mezclan registros de dos
   consultorios distintos.
3. Reinicia la conexión SSE (se cierra la del consultorio anterior y se
   abre una nueva, si el nuevo rol tiene `appointments:read`).

## Notificaciones en tiempo real (SSE)

`src/stores/appointmentEventsStore.js` abre un único `EventSource` nativo
hacia `GET /api/appointments/events` (con `withCredentials: true`,
aunque en mismo origen las cookies ya viajan solas) y escucha los cuatro
tipos de evento reales (`appointment.created/updated/cancelled/completed`,
ver `appointments.events.js`). Por cada evento:

- Se dispara una notificación **discreta** (p. ej. "Una cita fue
  reprogramada.") — el evento del backend solo trae ids y status, nunca
  nombres, y esta capa tampoco los añade.
- `AppointmentsView` y `DashboardView` observan `lastEvent` y vuelven a
  pedir sus datos — así se actualizan la lista y los indicadores sin que
  el usuario tenga que recargar la página.

La conexión la abre/cierra `clinicStore` (no cada vista por separado):
una sola conexión por sesión + consultorio activo, cerrada en logout, en
cada cambio de consultorio y (como red de seguridad) al desmontar
`AppLayout`. Nunca se usan WebSockets ni se cachean eventos en
almacenamiento persistente.

## Estados de UI y concurrencia

Todas las vistas con datos asíncronos pasan por el mismo ciclo, vía el
composable `useAsyncResource`: `loading` → `success` → `empty` / `error`
(con reintento). Las mutaciones (crear/editar/eliminar/agendar/
reprogramar/cancelar) tienen su propio `loading` local que deshabilita el
botón de envío — un segundo click o un segundo `submit` mientras la
primera petición sigue en vuelo nunca dispara una segunda llamada.

`useAsyncResource` cancela con `AbortController` la petición anterior
cada vez que se llama `load()` de nuevo (cambiar de filtro, de página, de
término de búsqueda) y descarta cualquier respuesta que llegue
**después** de que ya se pidió algo más reciente — una respuesta "vieja"
que llega tarde (fuera de orden) nunca sobrescribe la más nueva, sin
importar en qué orden respondan la red.

## PWA

### Manifest (`src/pwa/manifest.js`)

Fuente única del Web App Manifest — la importan tanto `vite.config.js`
(para `vite-plugin-pwa`) como `src/pwa/manifest.spec.js` (Vitest), así
que nunca puede desincronizarse entre "lo que se prueba" y "lo que se
publica". Contenido exacto pedido por la actividad: `name`, `short_name`,
`description`, `start_url: '/'`, `display: 'standalone'`,
`background_color: '#F8FAFC'`, `theme_color: '#2563EB'`, `lang: 'es'`,
más tres íconos (`192×192`, `512×512`, y un `maskable-512.png` con margen
de seguridad del 80%) — todos generados con identidad propia (una cruz
médica blanca sobre el azul de MediControl) por `scripts/generateIcons.js`,
un script Node que construye el PNG a mano (firma + chunks + zlib) sin
canvas ni ningún recurso de terceros.

### Service Worker (`src/pwa/workboxConfig.js` + `vite-plugin-pwa`)

Estrategia **`generateSW`** (Workbox genera el Service Worker a partir de
estas opciones) — no hay `injectManifest` porque no existe ninguna
necesidad técnica que lo justifique. `registerType: 'prompt'`:
`injectRegister: false` porque el registro lo hace nuestro propio
composable (`usePwaUpdate.js`, vía `virtual:pwa-register/vue`), para
poder mostrar un botón de actualización en vez del comportamiento por
defecto.

### Estrategia de caché y recursos excluidos

**Precache** (lo único que el Service Worker conoce de antemano): el
shell generado por Vite (`index.html`, el JS y el CSS con hash) + los
iconos de `public/icons/`. Nada más.

**Runtime caching: deliberadamente vacío** (`workbox.runtimeCaching: []`).
No se registra ninguna regla — ni `CacheFirst` ni
`StaleWhileRevalidate` — para `/api/*` ni para ninguna otra ruta. Esto
significa que el Service Worker **nunca intercepta** `/api/auth/*`,
`/api/patients/*`, `/api/appointments/*` ni `/api/appointments/events`:
esas peticiones van siempre directo a la red, exactamente como si no
hubiera Service Worker. Verificado inspeccionando el `dist/sw.js` real
generado por el build (ver `src/pwa/builtServiceWorker.spec.js`): la
única llamada a `registerRoute()` en todo el archivo es el
`NavigationRoute` del fallback SPA, con
`navigateFallbackDenylist: [/^\/api\//]` — ninguna navegación a una ruta
de `/api` recibe jamás el shell HTML cacheado como respuesta.

Nunca se guarda HTML con datos médicos, ninguna respuesta JSON
autenticada, cookies, el token CSRF, ni se usa IndexedDB o
`localStorage`/`sessionStorage` para persistir nada de esto (verificado
de forma estática sobre **todo** `src/` en
`src/pwa/noOfflinePersistence.spec.js`, no solo revisado a ojo). Tampoco
se registra Background Sync / Periodic Sync: no hay ninguna cola de
escrituras pendientes para pacientes o citas.

### Comportamiento offline

`useNetworkStatus.js` expone `isOnline` a partir de `navigator.onLine` +
los eventos `online`/`offline` (con limpieza de listeners al desmontar).
**Importante**: `navigator.onLine` solo indica que el dispositivo tiene
una interfaz de red activa, nunca que el backend esté disponible — por
eso esto NO sustituye el manejo de errores de red ya existente en
`apiClient.js`/`authStore.bootstrap()` (un `ApiError` sin `.status` sigue
siendo la señal real de "no se pudo hablar con el servidor"), solo lo
complementa con un aviso visible e inmediato.

`OfflineBanner.vue` (montado en `App.vue`, visible en toda la app)
muestra, mientras `!isOnline`, el mensaje exacto pedido por la actividad
más un botón "Reintentar conexión" (una recarga real de la página — la
única forma honesta de re-verificar, en vez de fingir una reconexión que
no se puede confirmar solo con `navigator.onLine`). Mientras está
offline: `PatientsView`/`AppointmentsView` ocultan los botones de
crear/editar/eliminar/agendar/cancelar (nunca se abre un formulario que
de todas formas no podría guardar nada), y la sesión sigue dependiendo
del backend — si `authStore.bootstrap()` no puede verificarla (sin red),
el usuario queda como no autenticado con un aviso, nunca "autenticado
porque sí" solo por estar offline.

### Instalación (`useInstallPrompt.js` + `InstallPrompt.vue`, en `AppHeader`)

Escucha `beforeinstallprompt` (lo dispara el propio navegador según sus
criterios) y `appinstalled` — nunca simula una instalación: el botón
"Instalar" solo aparece si el navegador realmente ofreció el evento, y
el único mensaje de éxito que se muestra llega después de que
`userChoice` confirma `'accepted'`. Detecta el modo standalone
(`display-mode: standalone` / `navigator.standalone` en iOS) para
ocultar el botón si la app ya está instalada. En navegadores sin soporte
(o ya instalada), simplemente no aparece — queda la instalación manual
desde el menú del navegador.

### Actualización (`usePwaUpdate.js` + `PwaUpdatePrompt.vue`)

`registerType: 'prompt'`: un Service Worker nuevo queda **en espera**
hasta que el usuario pulsa "Actualizar ahora" (`PwaUpdatePrompt`, visible
en toda la app). Antes de recargar, se pide una confirmación explícita
(`window.confirm`) para no cortar un formulario a medio llenar — nunca se
recarga sola. Un error de registro (navegador sin soporte, etc.) se
muestra como aviso en vez de fallar en silencio.

## Diseño responsivo y accesibilidad

- Mobile-first: estilos base para ~375px, mejoras en `min-width: 640px`
  (formularios en dos columnas), `768px` (sidebar fija, header sin botón
  de menú) y `1440px` (tarjetas de indicadores en cuatro columnas).
- Sidebar colapsable en móvil, con `aria-expanded`/`aria-controls` en el
  botón de menú y cierre con click fuera del panel.
- Tablas (`PatientList`, `AppointmentList`) se convierten en tarjetas
  apiladas por fila en móvil (sin scroll horizontal) vía CSS puro
  (`data-label` + `::before`); `word-break` evita que un correo largo
  desborde una fila, y `.pagination` envuelve en pantallas angostas.
- `<label>` real asociada a cada campo, botones reales (nunca
  `<div onClick>`), foco visible consistente, `aria-live` en
  alertas/notificaciones/estados de carga, y
  `@media (prefers-reduced-motion: reduce)` global.
- `BaseModal`: `role="dialog"` + `aria-modal` + `aria-labelledby`, cierre
  con Escape y con click en el overlay, **Tab queda atrapado dentro del
  diálogo** mientras está abierto (cicla del último elemento al primero y
  viceversa), el foco se mueve al diálogo al abrirse y **vuelve al
  elemento que lo abrió** al cerrarse — las ocho pruebas de
  `BaseModal.spec.js` cubren cada uno de estos comportamientos.

**Dos problemas reales corregidos en esta fase** (ver
[Problemas corregidos](#problemas-corregidos) para el detalle completo):
el sidebar móvil abierto tapaba el propio botón que lo cerraba (hallazgo
de Playwright), y tres colores de texto (`success`/`warning`/`danger`
sobre su fondo claro) no llegaban al contraste 4.5:1 de WCAG AA (hallazgo
de Lighthouse) — ambos verificados como resueltos después de corregirlos,
no solo corregidos "a ojo".

## Instalación

```bash
git clone https://github.com/XavierTacuri/mediControl_frontEnd.git
cd mediControl_frontEnd
npm ci    # instala exactamente lo fijado en package-lock.json
```

Los íconos de `public/icons/` ya están generados y versionados; solo hace
falta repetir esto si se quiere cambiar su diseño:

```bash
node scripts/generateIcons.js
```

## Ejecución local

Este frontend **no incluye ningún backend**: necesita la API REST de la
Unidad 2 corriendo aparte, clonada desde su propio repositorio:

```bash
# En otra carpeta/terminal — backend (Unidad 2, repositorio separado)
git clone https://github.com/XavierTacuri/mediControl.git
cd mediControl
npm install
cp .env.example .env    # ver ese repositorio para el detalle de cada variable
npm start                # http://localhost:3000 — con autenticación real
                          # (DEMO_MODE=false), no en modo demo
```

Con el backend corriendo, en este repositorio:

```bash
npm run dev    # http://localhost:5174, con proxy /api -> http://localhost:3000
```

Para iniciar sesión necesitas una cuenta real de esa base de datos —
el backend incluye un script (`npm run seed:demo`, ejecutado desde SU
propio repositorio, nunca desde este) que crea perfiles de prueba con
roles distintos (doctor, secretary, nurse, admin) para ejercitar el RBAC
de esta app. Ese script pide la contraseña de los perfiles de prueba por
una variable de entorno (`DEMO_USERS_PASSWORD`) que tú defines
localmente — nunca se publica ninguna contraseña en ningún repositorio.

> **Importante:** si además tienes corriendo el frontend React original
> del proyecto (otro repositorio/carpeta, puerto `5173`) contra el mismo
> backend, ambos comparten la única cookie de sesión del backend
> (`medicontrol.sid`) sin distinguir el origen — iniciar sesión en uno
> puede reemplazar la sesión que el otro estaba usando. Para probar este
> frontend de forma aislada, evita tener ambos con sesión activa a la vez
> (o usa perfiles/ventanas de navegador distintos).

## Pruebas

```bash
npm run test   # vitest run (Vitest + @vue/test-utils + jsdom)
```

**171 pruebas** en 30 archivos. Además de las 125 de la Fase 2, se añadió
cobertura real para la PWA y las correcciones de accesibilidad:

- `manifest.spec.js` — nombre/short_name exactos, colores, `lang`,
  íconos `192×192`/`512×512`, al menos un `maskable`, y que cada archivo
  de ícono referenciado existe de verdad en `public/`.
- `workboxConfig.spec.js` — `runtimeCaching` vacío, `/api` excluido del
  fallback de navegación, actualización controlada (`registerType:
  'prompt'`), sin doble registro (`injectRegister: false`).
- `builtServiceWorker.spec.js` — inspecciona el **`dist/sw.js` real**
  generado por el último `npm run build` (se omite con un aviso si no
  hay build todavía): una sola `registerRoute()` en todo el archivo, el
  denylist de `/api` presente, ningún rastro de `/api/`, `patient` ni
  `appointment` en el precache, y el `manifest.webmanifest` servido
  coincide con `manifest.js`.
- `noOfflinePersistence.spec.js` — recorre **todo** `src/` confirmando
  que ningún archivo usa IndexedDB, `localStorage`/`sessionStorage.setItem`,
  Background Sync ni Periodic Sync.
- `useNetworkStatus.spec.js` — valor inicial desde `navigator.onLine`,
  reacciona a `online`/`offline`, limpia sus listeners al desmontar.
- `OfflineBanner.spec.js` — oculto en línea, mensaje exacto offline,
  reacciona en vivo al evento `offline`, "Reintentar" recarga la página.
- `PwaUpdatePrompt.spec.js` / `InstallPrompt.spec.js` — con un mock
  controlable de `virtual:pwa-register/vue` / de `beforeinstallprompt`:
  aviso de listo-sin-conexión, aviso de actualización que **nunca**
  recarga sin confirmación del usuario, error de registro visible, botón
  de instalar que solo aparece tras el evento real del navegador y
  desaparece tras usarse o si la app ya está instalada.
- `BaseModal.spec.js` (8 pruebas, nuevo) — foco inicial, **foco atrapado
  en Tab/Shift+Tab**, **foco devuelto al cerrar**, cierre con Escape y
  con click fuera, nombre accesible vía `aria-labelledby`.

Y, de la Fase 2 (siguen todas verdes):

- `apiClient.spec.js` — 204, los 7 códigos de error (400/401/403/404/
  409/422/500), CSRF en escrituras (nunca en GET), `AbortSignal`, y el
  handler global de 401 (incluida la exclusión explícita de
  `/auth/login`/`/auth/me`).
- `authStore.spec.js` — restauración de sesión (éxito, sin sesión, red
  caída), sesión expirada a mitad de uso, login/logout.
- `clinicStore.spec.js` — permisos por consultorio activo, apertura/
  reinicio/cierre de la conexión SSE al cambiar de consultorio.
- `appointmentEventsStore.spec.js` — conexión única (nunca duplicada),
  los cuatro tipos de evento, notificación discreta, desconexión.
- `patientsApi.spec.js` / `appointmentsApi.spec.js` — forma real de cada
  petición (sin `clinic_id`, query string, métodos HTTP).
- `PatientsView.spec.js` (13 pruebas) — carga, vacío, 403 sin reintento,
  500 con reintento, **debounce real de búsqueda**, **respuesta fuera de
  orden descartada**, paginación del backend, crear (sin `clinic_id`),
  **prevención de doble envío**, editar, eliminar, conflicto 409, y
  ocultar acciones sin permiso.
- `AppointmentsView.spec.js` (13 pruebas) — carga con nombres resueltos,
  vacío, 403, crear (UTC calculado desde fecha+hora+duración), conflicto
  409, rechazo de fechas pasadas, reprogramar, confirmar, completar,
  cancelar (con y sin confirmación), ocultar acciones por rol, alcance
  por médico.
- `DashboardView.spec.js` — conteos reales, "Sin acceso" por rol, error
  5xx, orden de "próximas citas", actualización al llegar un evento SSE.

No se sustituyó ninguna prueba real por un mock que no representara el
contrato de la API: todos los `fetch` simulados devuelven exactamente la
forma (status, cuerpo, `{status:'error',message}`) que los controladores
reales del backend producen.

## Build de producción

```bash
npm run build    # genera frontend-vue/dist (incluye dist/sw.js, dist/manifest.webmanifest)
npm run preview  # sirve esa build en http://localhost:4174, con proxy /api -> :3000
```

**Importante** (sección 16 de la actividad): un Service Worker se
comporta distinto en `vite dev` que en producción — `devOptions` queda
deshabilitado a propósito, así que **toda verificación de la PWA debe
hacerse sobre `npm run preview`, nunca sobre `npm run dev`**. El puerto
de preview (`4174`) es propio, distinto de Express (`3000`), React dev
(`5173`) y este proyecto en modo dev (`5174`), para poder tener varios
corriendo a la vez sin colisión.

## Verificación end-to-end realizada

Además de la suite automatizada, se verificó con herramientas reales
contra el **build de producción** (`npm run preview`) y el backend real
(`DEMO_MODE=false`):

**Con `curl`** (Fase 2, repetido aquí sin cambios): login real,
`GET /api/auth/me`, logout, CRUD de un paciente y una cita reales en
SQLite, aislamiento multiconsultorio confirmado, SSE (`: connected`).

**Con Playwright + Chromium real** (`scripts/verifyPwaE2E.mjs`, 14/14
verificaciones):
manifest detectado y válido, Service Worker registrado y **tomando
control de la página** tras recargar, el shell precacheado (9 entradas
en Cache Storage), **ninguna respuesta de `/api` en caché**, navegación
con teclado (Tab llega a un campo real), sin scroll horizontal en
375/768/1440px, **el shell carga completo estando offline**
(`context.setOffline(true)`) mostrando el aviso exacto pedido, el aviso
desaparece al volver la conexión, y sin errores de consola más allá de
los esperados (un 401 normal de verificar sesión sin credenciales, y el
fallo de red que el propio offline simulado produce a propósito).

**Con Playwright + login real** (`scripts/verifyResponsiveE2E.mjs`):
login real, navegación a `/dashboard`, `/patients` y `/appointments` en
los tres anchos pedidos con capturas de pantalla reales (`.screenshots/`,
11 PNG), el menú móvil abre y **cierra** el sidebar, logout real. Esto
encontró el bug del sidebar móvil (ver [Problemas corregidos](#problemas-corregidos)).

**Con Lighthouse real** (`CHROME_PATH` apuntando al Chromium de
Playwright, contra `/login`) — resultado final, nunca inventado
(`.lighthouse/final-report.html`):

| Categoría | Puntuación |
|---|---|
| Performance | 100 |
| Accessibility | 100 (tras corregir el contraste, ver abajo) |
| Best Practices | 96 |

El único hallazgo restante de Best Practices es `errors-in-console`: un
`401` de `GET /api/auth/me` en `/login` sin sesión — el comportamiento
**correcto** (`authStore.bootstrap()` lo maneja sin mostrar error al
usuario); Chrome igual lo anota en su consola de Network porque no es
`2xx`, sin que eso implique un bug de la aplicación. No se le pidió a
Lighthouse un resultado distinto ni se descartó el hallazgo de contraste
de la misma forma — ese sí era real y se corrigió (ver abajo).

## Problemas corregidos

Dos problemas reales, encontrados por las herramientas de verificación
(no por inspección visual) y confirmados como resueltos después de
corregirlos:

1. **El sidebar móvil abierto tapaba el botón que lo cerraba.**
   `AppSidebar`/`.app-body__scrim` cubrían toda la pantalla desde
   `top: 0`, incluido el header — Playwright no podía volver a hacer
   click en "Abrir menú de navegación" para cerrarlo (`locator.click`
   fallaba: "subtree intercepts pointer events"). Corregido para que
   ambos empiecen debajo del header (`top: var(--header-height)`) y para
   que el header tenga `z-index` por encima de ambos — verificado
   repitiendo el mismo recorrido con Playwright hasta que pasó.
2. **Contraste insuficiente en tres colores de texto.** Lighthouse marcó
   `success` (`#16a34a` sobre `#f0fdf4`, 3.15:1) por debajo del mínimo
   AA de 4.5:1; calculando el contraste real (fórmula WCAG) de toda la
   paleta se encontraron además `warning` (3.07:1) y `danger` (4.41:1,
   apenas insuficiente) con el mismo problema. Se oscurecieron los tres
   (`#15803d`, `#b45309`, `#b91c1c`) hasta superar 4.5:1 manteniendo el
   mismo tono — re-verificado con Lighthouse (accessibility pasó de 95 a
   100) y con la suite de Vitest completa.

## Limitaciones pendientes

- **Selector de pacientes/médicos limitado a 100 registros**
  (`usePeopleDirectory`, el máximo que admite la API) en el formulario de
  citas: un consultorio con más pacientes necesitaría un selector con
  búsqueda incremental en el servidor, no solo una lista precargada.
- **El directorio de nombres no se refresca en cada evento SSE** (solo
  al montar la vista y al cambiar de consultorio): si llega un evento
  sobre un paciente o médico recién creado que el directorio aún no
  conoce, se muestra como "Paciente #id"/"Médico #id" hasta la próxima
  carga completa.
- **El modal (`BaseModal`) no fue auditado por Lighthouse** (Lighthouse
  solo auditó `/login`, que no abre ningún modal) — su accesibilidad se
  verificó con las 8 pruebas de `BaseModal.spec.js`, no con una
  herramienta automatizada de navegador.
- **Sin sincronización en segundo plano ni escritura offline** — por
  diseño (ver la sección académica más abajo), no por limitación técnica
  pendiente: nunca se implementará mientras se trate de datos clínicos.

## Nota académica — por qué MediControl no guarda datos médicos offline

*(Sección breve, pensada para copiar o adaptar al informe de la
actividad; no excede dos páginas.)*

**El problema que NO se resuelve aquí.** Una PWA típica gana su mayor
valor cuando deja trabajar sin conexión: formularios que se guardan en
IndexedDB y se sincronizan después (Background Sync), pantallas que
siguen mostrando la última lista conocida. MediControl implementa la
PWA (instalable, con Service Worker, con una experiencia offline
visible y clara) pero **rechaza deliberadamente** esa parte — nunca
guarda un paciente, una cita, ni ninguna respuesta autenticada de la
API para usarla sin conexión. Esta sección explica por qué esa
limitación es una decisión, no un olvido.

**1. Los datos son clínicos, y "offline" no es lo mismo que "seguro".**
Un paciente y sus citas son información sensible: el backend ya invierte
sesiones `HttpOnly`, protección CSRF y aislamiento multiconsultorio
precisamente para que nadie distinto del personal autorizado de ESE
consultorio pueda verlos (ver `src/middlewares/clinicContext.js` **en el
repositorio del backend**, no en este). Un
Service Worker con `CacheFirst`/`StaleWhileRevalidate` sobre `/api/patients`
rompería esa garantía de una forma sutil: el *Cache Storage* de un
navegador no respeta la expiración de sesión, no distingue consultorios,
y sobrevive a un logout si nadie se acuerda de limpiarlo a mano. Un
paciente cuya sesión expiró, o que cambió de consultorio, seguiría
viendo en su caché los pacientes del consultorio anterior si esos datos
alguna vez se hubieran cacheado — exactamente lo que la sección 7 de
esta actividad prohíbe ("no asumir que estar offline equivale a estar
autenticado").

**2. Un dato "offline" en salud puede ser un dato peligrosamente viejo.**
Incluso sin el riesgo de confidencialidad: una cita "cancelada" hace
cinco minutos por otra persona del consultorio (vía SSE, ver
`appointments.events.js`) seguiría apareciendo como "programada" en una
copia offline. Mostrar eso como si fuera válido no es una limitación
cosmética — es mostrar información clínica potencialmente errónea sin
ninguna manera de que el usuario sepa que está desactualizada. Por eso,
en vez de precargar datos y arriesgarnos a que estén obsoletos, la app
offline muestra honestamente que no puede hablar con el servidor.

**3. Una "cola de escrituras pendientes" en un dominio de citas médicas
puede causar daño real.** Background Sync existe para encolar una
escritura y reintentarla cuando vuelva la conexión. Para un carrito de
compras, eso es conveniente. Para una cita médica, es peligroso: si dos
personas del consultorio agendan "offline" el mismo horario con el mismo
médico, el backend SÍ detecta el solapamiento al reconectarse (`409`, ver
`appointments.service.js`/`hasOverlap`) — pero para entonces el usuario
que agendó offline ya cerró el formulario creyendo que la cita existía.
MediControl evita ese engaño de raíz: nunca deja completar una acción
que "parece" haberse guardado sin que el servidor la haya confirmado de
verdad, online, en el momento.

**4. Qué SÍ se ofrece en su lugar.** La PWA no renuncia a toda la
experiencia offline: el *shell* de la aplicación (HTML/CSS/JS, iconos)
sí se precachea, así que la app abre instantáneamente incluso sin red
—incluida la primera pantalla— y muestra de inmediato un aviso claro
("Sin conexión a internet. MediControl necesita conexión para consultar
pacientes y gestionar citas médicas...") en vez de la pantalla de error
genérica del navegador. Eso es, en sí mismo, una mejor experiencia que
no tener Service Worker: la diferencia es que lo que se cachea es
**solo la cáscara pública de la app**, nunca el contenido clínico que
hay dentro.

**En una frase:** la disponibilidad offline de un dato clínico no vale
el riesgo de mostrarlo caducado, a la persona equivocada, o de dejar
creer a alguien que una escritura se guardó cuando el servidor nunca la
vio — por eso el límite de esta PWA es la cáscara de la aplicación, no
sus datos.
