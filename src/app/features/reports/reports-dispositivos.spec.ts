import { type Provider, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { UiSelectComponent } from '@ui/select';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { P } from '@core/modelo';
import { type Dispositivo, Pantalla, type TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { ReportsFachada } from './reports.fachada';
import { ReportsTabComponent } from './reports-tab';

const transporte = () =>
  new TransportFalso().responder('POST /api/v1/movements/search', {
    body: { items: [], page: 1, size: 100, total: 0, totalPages: 0, hasNext: false },
  });

async function montar(
  tamano: TamanoDePantalla,
  dispositivo: Dispositivo,
  apaisado = false,
  conMovimientos = false,
  conInforme = false,
) {
  const montado = pruebaRender(ReportsTabComponent, {
    session: sesionDe().conCapacidad(
      P.reportes.comparativo.ver,
      P.reportes.categorias.ver,
      P.reportes.tendencia.ver,
      P.reportes.deuda.ver,
      P.reportes.patrimonio.ver,
      P.reportes.hallazgos.ver,
      P.reportes.exportar,
      ...(conInforme ? [P.reportes.ver, P.reportes.informes.crear] : []),
      ...(conMovimientos ? [P.movimientos.ver] : []),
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
  it('móvil: pestañas tienen nombre localizado explícito, mínimo táctil y transición sin tamaño', async () => {
    const { raiz } = await montar('compacto', 'movil', false, true, true);
    const tabs = [...raiz.querySelectorAll<HTMLButtonElement>('fin-pestanas-de-reportes button[role=tab]')];
    expect(tabs.map((tab) => tab.getAttribute('aria-label'))).toEqual(['Resumen', 'Explorador', 'Crear informe']);
    for (const tab of tabs) {
      expect(tab.textContent?.trim()).toBe(tab.getAttribute('aria-label'));
      expect(tab.className).toContain('max-[599.98px]:min-w-11');
      expect(tab.className).toContain('transition-colors');
      expect(tab.classList.contains('transition-all')).toBe(false);
    }
  });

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

  it.each([
    ['amplio', true],
    ['medio', false],
  ] as const)(
    'tableta %s comparte navegación y paneles de Escritorio y adapta solo la rejilla',
    async (tamano, horizontal) => {
      const { raiz, hay, cambios, fixture } = await montar(tamano, 'tableta', horizontal, true, true);
      expect(hay('reportes-tableta')).toBe(true);
      expect(hay('reportes-vista-compacta')).toBe(true);
      expect(hay('barra-de-filtros')).toBe(true);
      expect(hay('reportes-control-panel')).toBe(true);
      expect(hay('filtros-laterales')).toBe(false);
      expect(raiz.querySelector('[data-slot="rejilla-de-reportes"]')?.className).toContain(
        horizontal ? 'grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : 'grid-cols-1',
      );
      for (const [panel, slot] of [
        ['finanzas', 'reportes-panel-finanzas'],
        ['analisis', 'reportes-analisis'],
        ['prevision', 'reportes-prevision'],
        ['posicion', 'reportes-secundarios'],
      ]) {
        raiz.querySelector<HTMLButtonElement>('[data-report-panel=' + panel + ']')?.click();
        cambios();
        expect(hay(slot)).toBe(true);
      }
      const f = fixture.debugElement.injector.get(ReportsFachada);
      f.elegirSeccion('explorer');
      cambios();
      expect(hay('explorador-ultrawide')).toBe(true);
      expect(hay('explorador-filtros-plegables')).toBe(true);
      f.elegirSeccion('builder');
      cambios();
      expect(hay('seccion-crear-informe')).toBe(true);
    },
  );

  it('escritorio comparte los paneles de Ultrawide, con trazabilidad y comparación', async () => {
    const { raiz, hay } = await montar('expandido', 'escritorio');

    expect(hay('reportes-escritorio')).toBe(true);
    expect(hay('reportes-vista-compacta')).toBe(true);
    expect(hay('reportes-control-panel')).toBe(true);
    expect(hay('reportes-contexto')).toBe(true);
    expect(raiz.querySelector('[data-report-panel=comparacion]')).not.toBeNull();
    expect(hay('barra-de-filtros')).toBe(true);
    expect(hay('rejilla-de-reportes')).toBe(true);
    expect(raiz.querySelector('fin-carrusel-paginas')).toBeNull();
  });

  it('ultra: cabecera única y paneles internos sin desplazamiento general', async () => {
    const { raiz, hay, cambios, fixture } = await montar('ultra', 'ultra', false, true);
    expect(hay('reportes-ultra')).toBe(true);
    expect(raiz.querySelector('[data-slot="lienzo-de-reportes"]')?.classList).toContain('overflow-hidden');
    expect(raiz.querySelectorAll('[data-slot="reportes-kpis-compactos"] > div')).toHaveLength(4);
    expect(raiz.querySelectorAll('[data-slot="reportes-principal"] fin-reporte')).toHaveLength(1);
    expect(raiz.querySelectorAll('[data-slot="reportes-graficas"] fin-reporte')).toHaveLength(3);
    const elegir = (etiqueta: string, valor: string) => {
      const selector = fixture.debugElement
        .queryAll(By.directive(UiSelectComponent))
        .map((d) => d.componentInstance as UiSelectComponent)
        .find((s) => s.ariaLabel() === etiqueta);
      expect(selector).toBeDefined();
      selector?.choose(valor);
      cambios();
    };
    elegir('Gráfica principal', 'tendencia');
    expect(raiz.querySelector('[data-slot="reportes-principal"] [data-reporte="tendencia"]')).not.toBeNull();
    const grafica = raiz.querySelector('[data-slot="reportes-principal"] fin-reporte');
    const elegirPanel = (nombre: string) => {
      const boton = Array.from(
        raiz.querySelectorAll<HTMLButtonElement>('[data-slot="reportes-control-panel"] button'),
      ).find((elemento) => elemento.textContent?.trim() === nombre);
      expect(boton).toBeDefined();
      boton?.click();
      cambios();
      expect(boton?.getAttribute('aria-pressed')).toBe('true');
      expect(raiz.querySelector('[data-slot="reportes-principal"] fin-reporte')).toBe(grafica);
    };
    elegirPanel('Flujo y presupuesto');
    expect(hay('reportes-panel-finanzas')).toBe(true);
    elegirPanel('Calendario y calidad');
    expect(hay('reportes-analisis')).toBe(true);
    elegirPanel('Estimación y suscripciones');
    expect(hay('reportes-prevision')).toBe(true);
    expect(raiz.querySelector('[data-report-panel="movimientos"]')).toBeNull();
    elegirPanel('Deuda y patrimonio');
    expect(raiz.querySelectorAll('[data-slot="posicion-deuda"], [data-slot="posicion-patrimonio"]')).toHaveLength(2);
  });
  it('ultra: no ofrece movimientos si la sesión carece del permiso', async () => {
    const { raiz } = await montar('ultra', 'ultra');
    const controles = raiz.querySelector('[data-slot="reportes-control-panel"]');
    expect(controles?.textContent).not.toContain('Movimientos del periodo');
  });
});

describe('permiso de Crear informe', () => {
  it('exportar no da acceso al constructor', async () => {
    const { fixture } = await montar('ultra', 'ultra', false, true);
    const f = fixture.debugElement.injector.get(ReportsFachada);
    expect(f.seccionesDeReportes().map((item) => item.value)).not.toContain('builder');
    f.elegirSeccion('builder');
    expect(f.seccion()).toBe('summary');
  });

  it('el permiso explícito permite entrar sin modificar exportación', async () => {
    const { fixture } = await montar('ultra', 'ultra', false, true, true);
    const f = fixture.debugElement.injector.get(ReportsFachada);
    expect(f.seccionesDeReportes().map((item) => item.value)).toContain('builder');
    f.elegirSeccion('builder');
    expect(f.seccion()).toBe('builder');
  });
});
