// Verificación real en navegador (sección 15) contra el BUILD de
// producción servido con `vite preview` (no contra `vite dev` — los
// Service Workers se comportan distinto, ver sección 16). Script de
// un solo uso para esta validación manual; no forma parte de la suite
// de Vitest ni se ejecuta en CI.
import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:4174';
const results = [];

function report(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} - ${name}${detail ? ' — ' + detail : ''}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(String(err)));

await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });

// 1. Manifest detectado por el navegador.
const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
report('manifest <link> presente', !!manifestHref, manifestHref);

const manifestJson = await page.evaluate(async (href) => {
  const res = await fetch(href);
  return res.json();
}, manifestHref);
report('manifest válido y con el nombre correcto', manifestJson.name === 'MediControl — Gestión de Consultorios', JSON.stringify(manifestJson.name));

// 2. Service Worker se registra y toma control.
await page.waitForFunction(() => navigator.serviceWorker.getRegistrations().then((r) => r.length > 0));
const registered = await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length));
report('Service Worker registrado', registered > 0, `${registered} registro(s)`);

// Recarga para que el SW ya instalado tome control de esta página.
await page.reload({ waitUntil: 'networkidle' });
const controller = await page.evaluate(() => !!navigator.serviceWorker.controller);
report('Service Worker controla la página tras recargar', controller);

// 3. Recursos precacheados: comprobar vía Cache Storage.
const cachedUrls = await page.evaluate(async () => {
  const names = await caches.keys();
  const urls = [];
  for (const name of names) {
    const cache = await caches.open(name);
    const keys = await cache.keys();
    urls.push(...keys.map((k) => k.url));
  }
  return urls;
});
// Workbox precachea index.html con un query param de revisión
// (?__WB_REVISION__=...) porque su contenido cambia sin que el nombre
// del archivo lleve un hash — por eso se usa includes(), no endsWith().
const hasShellCached = cachedUrls.some((u) => u.includes('index.html'));
const hasApiCached = cachedUrls.some((u) => u.includes('/api/'));
report('el shell (index.html) quedó precacheado', hasShellCached, `${cachedUrls.length} entradas en caché`);
report('NINGUNA respuesta de /api está en caché', !hasApiCached, hasApiCached ? 'VIOLACIÓN' : 'correcto');

// 4. Navegación con teclado: Tab llega al campo de correo y se puede escribir.
await page.keyboard.press('Tab');
const focusedAfterTab = await page.evaluate(() => document.activeElement?.tagName);
report('Tab mueve el foco a un elemento interactivo real', ['INPUT', 'BUTTON', 'A'].includes(focusedAfterTab), focusedAfterTab);

// 5. Responsive: sin scroll horizontal en 375 / 768 / 1440.
for (const width of [375, 768, 1440]) {
  await page.setViewportSize({ width, height: 800 });
  const hasHorizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  report(`sin scroll horizontal en ${width}px`, !hasHorizontalScroll);
}
await page.setViewportSize({ width: 1440, height: 900 });

// 6. Offline: el shell sigue cargando, se muestra el aviso, sin datos
// protegidos previos mostrados como válidos.
await context.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => report('reload offline no lanzó un error fatal del navegador', false, String(e)));
await page.waitForTimeout(500);
const bodyTextOffline = await page.evaluate(() => document.body.innerText);
const offlineShellLoaded = bodyTextOffline.length > 0;
const showsOfflineNotice = bodyTextOffline.includes('Sin conexión a internet');
report('el shell carga offline (no la página de error nativa del navegador)', offlineShellLoaded);
report('se muestra el aviso "Sin conexión a internet..."', showsOfflineNotice);

await context.setOffline(false);
await page.waitForTimeout(300);
const bodyTextOnline = await page.evaluate(() => document.body.innerText);
report('el aviso desaparece al recuperar la conexión', !bodyTextOnline.includes('Sin conexión a internet'));

// 7. Errores de consola acumulados durante todo el recorrido — se
// descartan los que son el comportamiento ESPERADO de este recorrido:
// un 401 de GET /api/auth/me en /login sin sesión (authStore.bootstrap,
// manejado sin mostrar error al usuario) y el fallo de red que el propio
// navegador reporta mientras `context.setOffline(true)` está activo
// (eso es justamente lo que el paso 6 está verificando a propósito).
const unexpectedErrors = consoleErrors.filter(
  (msg) => !/401 \(Unauthorized\)/.test(msg) && !/ERR_INTERNET_DISCONNECTED/.test(msg),
);
report(
  'sin errores de consola NO relacionados con 401 esperado / offline simulado',
  unexpectedErrors.length === 0,
  unexpectedErrors.join(' | ') || `(descartados como esperados: ${consoleErrors.length})`,
);

await browser.close();

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} verificaciones reales en navegador pasaron.`);
if (failed.length > 0) {
  console.log('Fallidas:', failed.map((f) => f.name).join(', '));
  process.exitCode = 1;
}
