import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (ruta: string) => readFileSync(join(process.cwd(), 'src', 'app', 'features', 'reports', ruta), 'utf8');

describe('diseño de reportes', () => {
  const plantilla = leer('reports-tab.html');

  it('la exportación vive solo en la cabecera del espacio de trabajo', () => {
    expect(plantilla).not.toContain('exportButton');
    expect(plantilla).not.toContain('exportReport()');
  });

  it('la barra de periodo apila el segmentado en su propia fila', () => {
    expect(plantilla).toContain('grid grid-cols-1');
  });

  it('las pestañas no llevan subrayado extra', () => {
    expect(leer('reports-tab.css')).toContain("[data-tour='reportes-pestanas'] button::after");
    expect(plantilla).not.toContain('border-b border-border');
  });

  it('los filtros del explorador ocupan todo el ancho en móvil', () => {
    const explorador = leer('explorador/explorador.html');
    expect(explorador).toContain('w-44 max-[599px]:w-full');
    expect(explorador).toContain('w-48 flex-none max-[599px]:w-full');
  });
});
