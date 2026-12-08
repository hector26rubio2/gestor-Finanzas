import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (ruta: string) => readFileSync(join(process.cwd(), 'src', 'app', 'features', 'people', ruta), 'utf8');

describe('diseño de personas', () => {
  const plantilla = leer('people-tab.html');
  const hoja = leer('people-tab.css');

  it('el aviso de otras monedas usa rounded-card', () => {
    expect(plantilla).not.toContain('rounded-2xl');
    expect(plantilla).toContain('rounded-card border border-warning/40');
  });

  it('la lista solo se ve en móvil y la tabla la reemplaza desde 600 px', () => {
    expect(hoja).toMatch(/@media \(min-width: 600px\)[^@]*\.people-list\s*\{\s*display: none/);
  });

  it('el resumen y la tabla son regiones con nombres distintos', () => {
    const nombres = [...plantilla.matchAll(/aria-label\]="i18n\.t\('([^']+)'\)"/g)].map((m) => m[1]);
    expect(nombres).toContain('people.overview.title');
    expect(nombres.filter((nombre) => nombre === 'people.table.title')).toHaveLength(1);
  });

  it('la tabla respeta la vista elegida para no perder el filtro', () => {
    expect(leer('people-tab.ts')).toContain('this.personasVisibles().map');
  });
});
