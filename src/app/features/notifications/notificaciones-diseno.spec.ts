import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (ruta: string) =>
  readFileSync(join(process.cwd(), 'src', 'app', 'features', 'notifications', ruta), 'utf8');

describe('diseño de notificaciones', () => {
  const lista = leer('componentes/notificaciones-lista-agrupada/notificaciones-lista-agrupada.ts');

  it('las filas sin leer no llevan fondo teñido y marcan con un punto dentro de la fila', () => {
    expect(lista).not.toContain('bg-primary/5');
    expect(lista).toContain('data-slot="punto-no-leido"');
    expect(lista).not.toContain('notification-dot');
  });

  it('la lista es una tarjeta con divide-y y sin rounded-2xl', () => {
    expect(lista).toContain('divide-y divide-border');
    expect(lista).not.toContain('rounded-2xl');
  });

  it('la fila que abre y marca el aviso mide al menos 44 px', () => {
    expect(lista).toContain('min-h-14');
  });

  it('el detalle no usa rounded-2xl', () => {
    expect(leer('componentes/notificaciones-detalle/notificaciones-detalle.html')).not.toContain('rounded-2xl');
  });
});
