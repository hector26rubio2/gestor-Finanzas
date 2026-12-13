import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (ruta: string) => readFileSync(join(process.cwd(), 'src', 'app', 'features', 'reports', ruta), 'utf8');

describe('diseño de reportes', () => {
  const plantilla = leer('componentes/reporte/reporte.html');

  it('la exportación vive solo en la cabecera del espacio de trabajo', () => {
    expect(plantilla).not.toContain('exportButton');
    expect(plantilla).not.toContain('exportReport()');
  });

  it('la barra de periodo apila el segmentado en su propia fila', () => {
    expect(leer('componentes/rango-de-reportes/rango-de-reportes.ts')).toContain('flex min-w-0');
  });

  it('las pestañas no llevan subrayado extra', () => {
    expect(leer('componentes/pestanas-de-reportes/pestanas-de-reportes.ts')).not.toContain('variant="line"');
    expect(leer('componentes/pestanas-de-reportes/pestanas-de-reportes.ts')).not.toContain('border-b border-border');
  });

  it('los filtros del explorador ocupan todo el ancho en móvil', () => {
    const explorador = leer('componentes/filtros-del-explorador/filtros-del-explorador.html');
    expect(explorador).toContain('w-44 max-[599.98px]:w-full');
    expect(explorador).toContain('w-48 flex-none max-[599.98px]:w-full');
  });
});
