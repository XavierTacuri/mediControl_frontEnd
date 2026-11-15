import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';
import { manifest } from './src/pwa/manifest.js';
import { workboxConfig } from './src/pwa/workboxConfig.js';

// Este frontend Vue convive con el backend Express (puerto 3000) y con el
// frontend React existente (puerto 5173, ver frontend/vite.config.js). Usa
// un puerto propio (5174) y el mismo patrón de proxy /api: desde el punto
// de vista del navegador todo vive bajo http://localhost:5174, así que las
// cookies de sesión (HttpOnly, SameSite=lax) y el token CSRF del backend
// funcionan igual que en producción sin habilitar CORS con credenciales.
//
// Importante (ver README de este paquete, sección "Puertos"): el backend
// usa una única cookie de sesión ('medicontrol.sid') sin distinguir el
// origen del frontend. Si se abren a la vez una pestaña en 5173 (React) y
// otra en 5174 (Vue) contra el mismo navegador, ambas comparten la MISMA
// cookie/sesión — iniciar sesión en una cierra o reemplaza la sesión que
// la otra estaba usando. Para probar este frontend de forma aislada,
// evita tener ambos frontends con sesión activa al mismo tiempo.
//
// Mismo proxy /api para `vite dev` (5174) y `vite preview` (4174, ver
// `preview` más abajo): `vite preview` NO hereda `server.proxy`, así que
// hay que repetirlo explícitamente o la build de producción no podría
// probarse contra el backend real ni verificar la PWA de forma realista
// (sección 16: "la verificación debe hacerse sobre el build, no sobre
// el servidor de desarrollo").
const apiProxy = {
  '/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    // Necesario para que el stream de Server-Sent Events
    // (GET /api/appointments/events) no se almacene en búfer.
    ws: false,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => {
        proxyReq.setHeader('Connection', 'keep-alive');
      });
    },
  },
};

export default defineConfig({
  plugins: [
    vue(),
    // PWA (Unidad 3, Fase 3): generateSW (Workbox genera el Service
    // Worker a partir de estas opciones; no hay injectManifest porque no
    // existe ninguna necesidad técnica que lo justifique — ver
    // src/pwa/workboxConfig.js para la estrategia completa de caché).
    // devOptions queda deshabilitado a propósito (valor por defecto): el
    // SW solo se genera y se prueba sobre `vite build` + `vite preview`,
    // nunca sobre `vite dev` (ver README, "Los Service Workers pueden
    // comportarse distinto en desarrollo y en producción").
    VitePWA({
      ...workboxConfig,
      manifest,
    }),
  ],
  server: {
    port: 5174,
    strictPort: true,
    proxy: apiProxy,
  },
  // Puerto propio (4174), distinto de Express (3000), React dev (5173) y
  // este mismo proyecto en modo dev (5174) — evita cualquier colisión al
  // correr `npm run preview` con los otros servicios ya levantados.
  preview: {
    port: 4174,
    strictPort: true,
    proxy: apiProxy,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
  },
});
