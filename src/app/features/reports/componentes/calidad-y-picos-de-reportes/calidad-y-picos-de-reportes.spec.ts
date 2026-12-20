import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n';
import type { Movement } from '@core/modelo/view-model';
import { AppStore } from '@core/state';
import { describe, expect, it, vi } from 'vitest';
import { ReportsFachada } from '../../reports.fachada';
import { CalidadYPicosDeReportesComponent } from './calidad-y-picos-de-reportes';

function conMovimientos(movimientosPermitidos = true, categoriasPermitidas = true) {
  const movimientos: Movement[] = Array.from({ length: 5 }, (_, i) => ({
    id: 'gasto-' + i,
    date: '2026-02-0' + (i + 2),
    description: 'Mercado',
    accountId: 'ahorros',
    category: i === 0 ? '' : 'Mercado',
    kind: 'expense',
    amount: i === 4 ? -500 : -100,
    status: 'confirmed',
  }));
  const parcial = signal(false);
  const reportMovements = vi.fn(() => movimientos);
  TestBed.configureTestingModule({
    imports: [CalidadYPicosDeReportesComponent],
    providers: [
      {
        provide: ReportsFachada,
        useValue: {
          P: {
            movimientos: { ver: 'movimientos' },
            reportes: { comparativo: { ver: 'gastos' }, categorias: { ver: 'categorias' } },
          },
          can: (permiso: string) =>
            permiso === 'movimientos' ? movimientosPermitidos : permiso === 'categorias' ? categoriasPermitidas : true,
          rangoDelReporte: signal({ start: '2026-01-15', end: '2026-02-16' }),
          cargando: signal(false),
          parcial,
          errorDeCarga: signal(false),
          reportMovements,
          compactMoney: String,
          dinero: String,
        },
      },
      { provide: AppStore, useValue: { preferences: signal({ locale: 'es-CO' }) } },
      { provide: I18nService, useValue: { t: (clave: string) => clave } },
    ],
  });
  const fixture = TestBed.createComponent(CalidadYPicosDeReportesComponent);
  fixture.detectChanges();
  return { fixture, raiz: fixture.nativeElement as HTMLElement, parcial, reportMovements };
}

describe('calendario de picos y calidad en Reportes', () => {
  it('muestra el aviso y emite la fecha exacta del día que el usuario abre', () => {
    const { fixture, raiz, parcial } = conMovimientos();
    const elegido = vi.fn();
    fixture.componentInstance.diaElegido.subscribe(elegido);
    const pico = raiz.querySelector<HTMLButtonElement>('button[aria-label$="reports.quality.dayPeak"]');
    expect(pico?.textContent).toContain('500');
    expect(raiz.textContent).toContain('reports.quality.highest');
    pico?.click();
    expect(elegido).toHaveBeenCalledExactlyOnceWith('2026-02-06');
    parcial.set(true);
    fixture.detectChanges();
    expect(raiz.querySelector('button[aria-label$="reports.quality.dayPeak"]')).toBeNull();
    expect(raiz.textContent).toContain('reports.quality.partial');
    expect(raiz.textContent).not.toContain('reports.quality.possibleDuplicates');
  });

  it('no consulta detalles sin permiso y oculta los conteos de categorías restringidos', () => {
    const { raiz, reportMovements } = conMovimientos(false, false);
    expect(raiz.textContent?.trim()).toBe('');
    expect(reportMovements).not.toHaveBeenCalled();
  });

  it('con permiso de movimientos pero sin categorías no muestra su conteo', () => {
    const { raiz } = conMovimientos(true, false);
    expect(raiz.textContent).toContain('reports.quality.possibleDuplicates');
    expect(raiz.textContent).not.toContain('reports.quality.uncategorized');
  });
});
