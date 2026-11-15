// Web App Manifest de MediControl (sección 5). Módulo separado (en vez
// de un objeto inline en vite.config.js) para poder probarlo con Vitest
// sin tener que parsear la configuración de Vite, y para que
// vite.config.js y las pruebas lean siempre exactamente los mismos datos.
export const manifest = {
  name: 'MediControl — Gestión de Consultorios',
  short_name: 'MediControl',
  description: 'Sistema de gestión de pacientes y citas médicas.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#F8FAFC',
  theme_color: '#2563EB',
  lang: 'es',
  icons: [
    {
      src: 'icons/icon-192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: 'icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: 'icons/maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};
