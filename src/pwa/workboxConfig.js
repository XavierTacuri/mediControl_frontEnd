// Opciones de vite-plugin-pwa / Workbox (secciones 4, 6 y 7). Módulo
// separado de vite.config.js por la misma razón que manifest.js: poder
// probarlo con Vitest sin tener que levantar Vite, y para que un cambio
// aquí no pueda "perderse" entre el resto de opciones del build.
//
// Estrategia (generateSW, no injectManifest — no hay ninguna necesidad
// técnica que justifique escribir el Service Worker a mano):
//   - PRECACHE: solo el shell estático generado por Vite (JS/CSS/HTML) +
//     los iconos de public/icons. Es lo único que Workbox conoce de
//     antemano en build time.
//   - RUNTIME CACHING: deliberadamente VACÍO. No se registra ninguna
//     regla (ni CacheFirst ni StaleWhileRevalidate) para /api ni para
//     ninguna otra ruta — así Workbox nunca intercepta esas peticiones:
//     siempre van directo a la red, como si no hubiera Service Worker.
//   - NAVEGACIÓN SPA offline: `navigateFallback` sirve el shell
//     precacheado para rutas de la app (/dashboard, /patients...) que no
//     existen como archivo real, PERO `navigateFallbackDenylist` excluye
//     /api por completo — una navegación a una URL de /api (no debería
//     ocurrir desde esta SPA, pero por si acaso) nunca recibe el shell
//     HTML como respuesta.
const API_PATH_PATTERN = /^\/api\//;

export const workboxConfig = {
  registerType: 'prompt', // actualización CONTROLADA por el usuario (sección 10), nunca automática
  // El registro lo hace nuestro propio composable (usePwaUpdate.js, vía
  // virtual:pwa-register/vue) para poder mostrar un botón de "Actualizar"
  // en vez del comportamiento por defecto del plugin — injectRegister:
  // false evita que ADEMÁS se inyecte un segundo <script> que registre el
  // Service Worker por su cuenta (nunca dos registros del mismo SW).
  injectRegister: false,
  includeAssets: ['icons/favicon.svg'],
  workbox: {
    cleanupOutdatedCaches: true,
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [API_PATH_PATTERN],
    // Vacío a propósito — ver comentario de arriba. Cualquier regla que
    // se añada aquí en el futuro DEBE seguir excluyendo /api/** y
    // cualquier respuesta autenticada (sección 6/7 del prompt de la
    // Unidad 3): este array es el único lugar donde Workbox decidiría
    // cachear algo que no sea el precache estático.
    runtimeCaching: [],
  },
};

export { API_PATH_PATTERN };
