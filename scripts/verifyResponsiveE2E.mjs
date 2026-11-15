// Login real + capturas de pantalla reales en 375/768/1440px (sección
// 12), contra el build de producción servido con `vite preview` y el
// backend real. Script de verificación manual de un solo uso.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = 'http://localhost:4174';
const EMAIL = 'secretaria.demo@example.test';
const PASSWORD = process.env.DEMO_USERS_PASSWORD;

if (!PASSWORD) {
  console.error(
    'Falta DEMO_USERS_PASSWORD en el entorno. Es la contraseña que definiste al sembrar los ' +
      'usuarios de prueba en el backend (repositorio separado: https://github.com/XavierTacuri/mediControl, ' +
      '"npm run seed:demo" allí). Pásala como variable de entorno al ejecutar este script.',
  );
  process.exit(1);
}

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.screenshots');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();

const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });

await page.getByLabel('Correo electrónico').fill(EMAIL);
await page.getByLabel('Contraseña').fill(PASSWORD);
await page.getByRole('button', { name: 'Iniciar sesión' }).click();
await page.waitForURL(`${BASE_URL}/dashboard`, { timeout: 5000 });
console.log('PASS - login real + redirección a /dashboard');

for (const [name, width, height] of [
  ['mobile-375', 375, 812],
  ['tablet-768', 768, 1024],
  ['desktop-1440', 1440, 900],
]) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150); // deja que las media queries re-apliquen layout

  for (const route of ['dashboard', 'patients', 'appointments']) {
    await page.goto(`${BASE_URL}/${route}`, { waitUntil: 'networkidle' });
    const hasHorizontalScroll = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    console.log(`${hasHorizontalScroll ? 'FAIL' : 'PASS'} - sin scroll horizontal en /${route} @ ${width}px`);
    await page.screenshot({ path: path.join(outDir, `${name}-${route}.png`), fullPage: true });
  }

  // En móvil, abrir el menú y confirmar que la navegación es operable.
  if (width === 375) {
    const menuButton = page.getByRole('button', { name: 'Abrir menú de navegación' });
    await menuButton.click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, `${name}-menu-open.png`), fullPage: true });
    const sidebarVisible = await page.locator('#app-sidebar').isVisible();
    console.log(`${sidebarVisible ? 'PASS' : 'FAIL'} - el menú móvil abre el sidebar`);
    await menuButton.click();
  }
}

console.log(consoleErrors.length === 0 ? 'PASS - sin errores de consola durante el recorrido autenticado' : `FAIL - errores: ${consoleErrors.join(' | ')}`);

// Logout real para no dejar la sesión abierta.
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Cerrar sesión' }).click();
await page.waitForURL(`${BASE_URL}/login`, { timeout: 5000 });
console.log('PASS - logout real');

await browser.close();
console.log(`\nCapturas guardadas en ${outDir}`);
