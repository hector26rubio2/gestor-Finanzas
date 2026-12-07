import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('diseño de presupuestos', () => {
  const plantilla = readFileSync(
    join(process.cwd(), 'src', 'app', 'features', 'budgets', 'budgets-panel.html'),
    'utf8',
  );

  it('editar y papelera miden 44 px en móvil', () => {
    expect(plantilla).toContain('class="max-[599px]:min-h-11"');
    expect(plantilla).toContain('class="max-[599px]:size-11"');
  });
});
