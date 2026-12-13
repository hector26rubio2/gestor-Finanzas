import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('diseño de presupuestos', () => {
  const plantilla = readFileSync(
    join(process.cwd(), 'src', 'app', 'features', 'budgets', 'budgets-panel.html'),
    'utf8',
  );

  it('editar y papelera miden 44 px en móvil', () => {
    expect(plantilla).toContain('class="max-[599.98px]:min-h-11"');
    expect(plantilla).toContain('max-[599.98px]:size-11 max-[599.98px]:min-h-11 max-[599.98px]:min-w-11');
  });

  it('todos los botones de acción miden 44 px en móvil', () => {
    const botones = plantilla.match(/<button[^>]*hlmBtn[^>]*>/gs) ?? [];
    expect(botones.length).toBeGreaterThan(0);
    for (const boton of botones)
      expect(boton.includes('max-[599.98px]:min-h-11') || boton.includes('max-[599.98px]:size-11')).toBe(true);
  });
});
