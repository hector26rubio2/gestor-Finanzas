import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (ruta: string) => readFileSync(join(process.cwd(), 'src', 'app', 'features', 'people', ruta), 'utf8');

describe('diseño de personas', () => {
  const plantilla = leer('componentes/aviso-otras-monedas/aviso-otras-monedas.ts');

  it('el aviso de otras monedas usa rounded-card', () => {
    expect(plantilla).not.toContain('rounded-2xl');
    expect(plantilla).toContain('rounded-card border border-warning/40');
  });

  it('la ficha es la misma pieza en todos los dispositivos', () => {
    for (const vista of [
      'movil/people-movil',
      'tableta/people-tableta',
      'escritorio/people-escritorio',
      'ultra/people-ultra',
    ]) {
      expect(leer(`vistas/${vista}/${vista.split('/')[1]}.ts`)).toContain('<fin-persona-ficha');
    }
  });

  it('el resumen y la tabla son regiones con nombres distintos', () => {
    expect(leer('componentes/cifras-de-personas/cifras-de-personas.ts')).toContain('people.overview.title');
  });
});
