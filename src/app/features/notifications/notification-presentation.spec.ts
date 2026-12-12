import { describe, expect, it } from 'vitest';
import { presentacionDeAviso, rutaDeOrigen, tipoDeAviso } from './notification-presentation';

describe('presentación de avisos por tipo', () => {
  it.each([
    ['payment.due', 'vencimiento'],
    ['due.reminder', 'vencimiento'],
    ['debt.overdue', 'deuda'],
    ['budget.limit', 'presupuesto'],
    ['permissions.updated', 'sistema'],
    ['roles.updated', 'sistema'],
    ['organization.updated', 'sistema'],
    ['general.test', 'general'],
  ] as const)('%s es de tipo %s', (kind, tipo) => {
    expect(tipoDeAviso(kind)).toBe(tipo);
  });

  it('cada tipo tiene icono y tono propios con tokens', () => {
    const presentaciones = ['payment.due', 'debt.x', 'budget.x', 'roles.updated', 'otro'].map(presentacionDeAviso);
    expect(new Set(presentaciones.map((p) => p.tono)).size).toBe(5);
    for (const p of presentaciones) expect(p.tono).not.toMatch(/#|rgb|\[/);
  });

  it('el origen apunta a su vista y es nulo para sistema y general', () => {
    expect(rutaDeOrigen('payment.due')).toBe('/calendar');
    expect(rutaDeOrigen('debt.overdue')).toBe('/people');
    expect(rutaDeOrigen('budget.limit')).toBe('/planning');
    expect(rutaDeOrigen('roles.updated')).toBeNull();
    expect(rutaDeOrigen('general.test')).toBeNull();
  });
});
