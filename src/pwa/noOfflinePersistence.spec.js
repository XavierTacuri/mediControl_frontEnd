import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Comprobación ESTÁTICA (no de comportamiento en runtime) de que ningún
// archivo del proyecto usa los mecanismos que la actividad prohíbe
// explícitamente para datos privados/clínicos (secciones 6, 7, 8): nada
// de IndexedDB, nada de localStorage/sessionStorage para persistir sesión
// o datos médicos, y ninguna cola de escrituras offline (Background Sync
// / Periodic Sync). Recorre TODO `src/` en vez de confiar en que cada
// archivo nuevo recuerde evitarlo — si alguien añadiera cualquiera de
// estos mañana, esta prueba fallaría antes de llegar a producción.
const srcDir = path.resolve(import.meta.dirname, '..');

function collectSourceFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, acc);
    } else if (/\.(js|vue)$/.test(entry.name) && !entry.name.endsWith('.spec.js')) {
      acc.push(full);
    }
  }
  return acc;
}

const files = collectSourceFiles(srcDir);

describe('sin persistencia offline de datos privados (secciones 6/7/8)', () => {
  it('found at least the expected source files (la prueba no está vacía por error)', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it('never uses IndexedDB anywhere in the app', () => {
    const offenders = files.filter((file) => /\bindexedDB\b/.test(fs.readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('never writes to localStorage/sessionStorage (session, CSRF, patients and appointments stay in-memory only)', () => {
    const offenders = files.filter((file) => /(localStorage|sessionStorage)\.setItem/.test(fs.readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('never registers Background Sync or Periodic Sync (no queued offline writes)', () => {
    const offenders = files.filter((file) => /\.sync\.register\(|periodicSync/.test(fs.readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
