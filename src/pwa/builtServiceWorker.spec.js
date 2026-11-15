import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// A diferencia de manifest.spec.js/workboxConfig.spec.js (que prueban la
// CONFIGURACIÓN de entrada), este archivo inspecciona el Service Worker
// REAL que generó el último `npm run build` — el mismo que serviría el
// navegador. Si no hay un build todavía (se corrió `vitest run` antes de
// `npm run build`, como pide la sección 20), estas pruebas se omiten
// explícitamente en vez de fingir un resultado contra un archivo que no
// existe.
const distDir = path.resolve(import.meta.dirname, '..', '..', 'dist');
const swPath = path.join(distDir, 'sw.js');
const hasBuild = fs.existsSync(swPath);

describe.skipIf(!hasBuild)('Service Worker generado (dist/sw.js, tras npm run build)', () => {
  const swSource = hasBuild ? fs.readFileSync(swPath, 'utf8') : '';

  it('does not register any runtime route for /api (besides the SPA navigation fallback)', () => {
    // La única llamada a registerRoute debe ser el NavigationRoute del
    // fallback SPA; cualquier otra ruta registrada sería una regla de
    // runtime caching que no debería existir.
    const registerRouteCalls = swSource.match(/registerRoute\(/g) || [];
    expect(registerRouteCalls).toHaveLength(1);
    expect(swSource).toContain('NavigationRoute');
  });

  it('excludes /api from the navigation fallback denylist', () => {
    expect(swSource).toMatch(/denylist:\[\/\^\\\/api\\\/\//);
  });

  it('precaches only public static assets — no API paths, no patient/appointment data', () => {
    expect(swSource).not.toMatch(/\/api\//);
    expect(swSource.toLowerCase()).not.toContain('patient');
    expect(swSource.toLowerCase()).not.toContain('appointment');
  });

  it('the manifest.webmanifest shipped alongside it matches our manifest.js', async () => {
    const { manifest } = await import('./manifest.js');
    const built = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf8'));
    expect(built.name).toBe(manifest.name);
    expect(built.icons).toHaveLength(manifest.icons.length);
  });
});

if (!hasBuild) {
  // eslint-disable-next-line no-console
  console.warn('[builtServiceWorker.spec.js] dist/sw.js no existe todavía — ejecuta "npm run build" y corre `npx vitest run` de nuevo para que estas pruebas se ejecuten de verdad.');
}
