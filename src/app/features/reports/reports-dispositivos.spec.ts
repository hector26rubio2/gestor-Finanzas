import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { P } from '@core/session';
import { type Dispositivo, Pantalla, type TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { ReportsFachada } from './reports-fachada';
import { ReportsTabComponent } from './reports-tab';

const transporte = () =>
  new TransportFalso().responder('POST /api/v1/movements/search', {
    body: { items: [], page: 1, size: 100, total: 0, totalPages: 0, hasNext: false },
  });

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo, apaisado = false) {
  const montado = pruebaRender(ReportsTabComponent, {
    session: sesionDe().conCapacidad(
      P.reportes.comparativo.ver,
      P.reportes.categorias.ver,
      P.reportes.tendencia.ver,
      P.reportes.deuda.ver,
      P.reportes.patrimonio.ver,
      P.reportes.hallazgos.ver,
      P.reportes.exportar,
    ),
    data: datosDe({ movements: [] }),
    transport: transporte(),
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(tamano),
          dispositivo: signal(dispositivo),
          orientacion: signal(orientacionDe(tamano, apaisado)),
        },
      },
    ],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Reportes por dispositivo', () => {
  it('móvil: chips de rango, ingresos vs gastos primero y resto como lista de accesos', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('reportes-movil')).toBe(true);
    expect(hay('rango')).toBe(true);
    expect(raiz.querySelector('[data-reporte="ingresos"]')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="mas-reportes"] button').length).toBe(5);
    expect(raiz.querySelector('[data-slot="accion-de-cabecera"]')).toBeNull();
    expect(hay('exportar')).toBe(false);
    expect(raiz.querySelectorAll('[data-slot="rango"] button').length).toBe(4);
    expect(hay('reportes-escritorio')).toBe(false);
  });

  it('móvil: héroe con el flujo neto y cada sección plegable con su cifra de muestra', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('flujo-neto')).toBe(true);
    expect(raiz.querySelector('[data-slot="indicadores"]')).toBeNull();
    expect(raiz.querySelectorAll('[data-slot="mas-reportes"] [data-slot="muestra"]').length).toBe(5);
  });

  it('móvil: sin movimientos la gráfica de ingresos y gastos muestra el estado vacío', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelector('[data-reporte="ingresos"] fin-empty')).not.toBeNull();
    expect(raiz.querySelector('[data-reporte="ingresos"] fin-chart')).toBeNull();
  });

  it('móvil: elegir 3 o 6 meses cambia el rango', async () => {
    const { raiz, cambios, fixture } = await montar('compacto', 'movil');
    const fachada = fixture.debugElement.injector.get(ReportsFachada);
    const botones = [...raiz.querySelectorAll<HTMLElement>('[data-slot="rango"] button')];

    botones[2].click();
    cambios();
    expect(fachada.reportPeriod()).toBe('6');
    botones[1].click();
    cambios();
    expect(fachada.reportPeriod()).toBe('3');
  });

  it('tableta horizontal: panel lateral de filtros y lienzo de gráficas en rejilla de dos columnas', async () => {
    const { raiz, hay } = await montar('amplio', 'tableta', true);

    expect(hay('reportes-tableta')).toBe(true);
    expect(raiz.querySelector('fin-carrusel-paginas')).toBeNull();
    expect(hay('filtros-laterales')).toBe(true);
    expect(hay('abrir-filtros')).toBe(false);
    expect(hay('flujo-neto')).toBe(true);
    expect(raiz.querySelector('[data-slot="rejilla-de-reportes"]')?.className).toContain('grid-cols-2');
    expect(hay('detalle')).toBe(true);
  });

  it('tableta vertical: filtros en popover y gráficas apiladas a ancho completo', async () => {
    const { raiz, hay } = await montar('medio', 'tableta');

    expect(hay('abrir-filtros')).toBe(true);
    expect(hay('filtros-laterales')).toBe(false);
    expect(raiz.querySelector('[data-slot="rejilla-de-reportes"]')?.className).toContain('grid-cols-1');
    expect(hay('detalle')).toBe(true);
  });

  it('escritorio: barra de filtros arriba y rejilla de reportes con tabla equivalente', async () => {
    const { raiz, hay } = await montar('expandido', 'escritorio');

    expect(hay('reportes-escritorio')).toBe(true);
    expect(hay('barra-de-filtros')).toBe(true);
    expect(hay('rejilla-de-reportes')).toBe(true);
    expect(raiz.querySelector('fin-carrusel-paginas')).toBeNull();
  });

  it('ultra: rejilla de tres columnas con todos los reportes', async () => {
    const { raiz, hay } = await montar('ultra', 'ultra');

    expect(hay('reportes-ultra')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="rejilla-de-reportes"] fin-reporte').length).toBe(6);
  });
});
