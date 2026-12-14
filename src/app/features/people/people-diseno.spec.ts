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

  it('la lista móvil y la tabla de escritorio tienen composiciones propias', () => {
    expect(leer('vistas/movil/people-movil/people-movil.ts')).toContain('<fin-personas-lista');
    expect(leer('vistas/movil/people-movil/people-movil.ts')).not.toContain('<fin-personas-tabla');
    expect(leer('vistas/escritorio/people-escritorio/people-escritorio.ts')).toContain('<fin-personas-tabla');
  });

  it('el resumen y la tabla son regiones con nombres distintos', () => {
    expect(leer('componentes/indicadores-de-personas/indicadores-de-personas.ts')).toContain('people.overview.title');
    expect(leer('componentes/tabla-de-personas/tabla-de-personas.ts')).toContain('people.table.title');
  });

  it('la tabla respeta la vista elegida para no perder el filtro', () => {
    expect(leer('people.fachada.ts')).toContain('this.personasVisibles().map');
  });
});
