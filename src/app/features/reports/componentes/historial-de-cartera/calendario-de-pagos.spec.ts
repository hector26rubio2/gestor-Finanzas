import { pruebaRender } from '@testing/prueba-render';
import { describe, expect, it } from 'vitest';
import { CalendarioDePagosComponent } from './calendario-de-pagos';
import { diasDeCalendarioDePagos } from './dias-de-calendario-de-pagos';

const actividad = [
  { fecha: '2024-02-29', abonado: 0, reversado: 35 },
  { fecha: '2024-02-21', abonado: 50, reversado: 0 },
  { fecha: '2024-02-08', abonado: 100, reversado: 0 },
];

describe('Calendario histórico de pagos', () => {
  it('respeta el corte, bisiesto y el asiento por fecha sin convertir reversos en nuevos pagos', () => {
    const mes = diasDeCalendarioDePagos('2024-02', '2024-02-10', '2024-02-29', actividad);
    expect(mes.desplazamiento).toBe(3);
    expect(mes.dias).toHaveLength(29);
    expect(mes.dias[7]).toMatchObject({ enRango: false, actividad: null });
    expect(mes.dias.at(-1)?.actividad).toEqual(actividad[0]);
  });

  it('muestra frecuencia registrada y al elegir un día presenta abono y reverso por separado', () => {
    const m = pruebaRender(CalendarioDePagosComponent);
    m.fixture.componentRef.setInput('persona', {
      clave: 'demo',
      persona: 'Persona ficticia',
      moneda: 'COP',
      actividad,
      cierres: [{ mes: '2024-02', fecha: '2024-02-29', saldo: 200, abonado: 150, reversado: 35 }],
      pagos: 2,
      ultimoPago: '2024-02-21',
      diasEntrePagos: 13,
      sinHistorial: 0,
    });
    m.fixture.componentRef.setInput('desde', '2024-02-01');
    m.fixture.componentRef.setInput('hasta', '2024-02-29');
    m.cambios();
    const raiz = m.fixture.nativeElement as HTMLElement;
    expect(raiz.textContent).toMatch(/13 días/);
    expect(raiz.querySelectorAll('[data-fecha-pago]')).toHaveLength(3);
    const abono = raiz.querySelector<HTMLButtonElement>('[data-fecha-pago="2024-02-21"]');
    abono?.click();
    m.cambios();
    expect(abono?.getAttribute('aria-pressed')).toBe('true');
    const detalle = raiz.querySelector('[data-slot=cartera-calendario-detalle]')?.textContent;
    expect(detalle).toContain(m.store.money(50));
    expect(detalle).toContain(m.store.money(0));
    expect(detalle).not.toContain(m.store.money(35));
  });
});
