import { describe, expect, it } from 'vitest';
import { manifest } from './manifest';

describe('manifest (Web App Manifest, sección 5)', () => {
  it('has the exact name and short_name required by the activity', () => {
    expect(manifest.name).toBe('MediControl — Gestión de Consultorios');
    expect(manifest.short_name).toBe('MediControl');
  });

  it('has a description, start_url, display, colors and lang as specified', () => {
    expect(manifest.description).toBe('Sistema de gestión de pacientes y citas médicas.');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#F8FAFC');
    expect(manifest.theme_color).toBe('#2563EB');
    expect(manifest.lang).toBe('es');
  });

  it('includes a 192x192 and a 512x512 icon', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
  });

  it('includes at least one maskable icon', () => {
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  });

  it('every icon file referenced by the manifest actually exists under public/', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const publicDir = path.resolve(import.meta.dirname, '..', '..', 'public');
    for (const icon of manifest.icons) {
      const filePath = path.join(publicDir, icon.src);
      expect(fs.existsSync(filePath), `falta el archivo referenciado: ${icon.src}`).toBe(true);
    }
  });
});
