import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { DashboardFachada, type FilaReciente } from '../../dashboard.fachada';
import { InicioRecientesTablaComponent } from './inicio-recientes-tabla';

function preparar(signoNeutral?: string) {
  const movimientos = Array.from({ length: 9 }, (_, i): FilaReciente => ({
    id: String(i),
    date: '2026-12-19',
    description: 'Compra de prueba ' + (i + 1),
    category: 'Categoría larga de prueba',
    account: 'Cuenta sintética de nombre largo',
    icon: 'tag',
    color: null,
    tipo: i === 0 && signoNeutral !== undefined ? 'neutro' : 'gasto',
    signo: i === 0 ? signoNeutral : undefined,
    clase: 'gasto',
    subtitulo: '',
    categoriaConocida: true,
    importe: '$ 123.456,78',
    confirmado: i % 2 === 0,
  }));
  const cargandoSinDatos = signal(false);
  const recientes = signal(movimientos);
  const puedeVerRecientes = signal(true);
  const puedeVerMovimientos = signal(true);
  const puedeAbrirDetalle = signal(true);
  const abrirMovimiento = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: DashboardFachada,
        useValue: {
          recientes,
          cargandoSinDatos,
          i18n: { t: (llave: string) => llave },
          verTodosParams: () => ({ periodo: '2026-12' }),
          diaCorto: (fecha: string) => fecha,
          puedeVerRecientes,
          puedeVerMovimientos,
          puedeAbrirDetalle,
          abrirMovimiento,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(InicioRecientesTablaComponent);
  const raiz: HTMLElement = fixture.nativeElement;
  return {
    fixture,
    raiz,
    recientes,
    cargandoSinDatos,
    puedeVerRecientes,
    puedeVerMovimientos,
    puedeAbrirDetalle,
    abrirMovimiento,
  };
}

describe('tabla de movimientos recientes de Inicio', () => {
  it('mientras carga muestra el esqueleto y no anuncia un vacío falso', () => {
    const { fixture, raiz, recientes, cargandoSinDatos } = preparar();
    recientes.set([]);
    cargandoSinDatos.set(true);
    fixture.detectChanges();
    expect(raiz.querySelector('fin-skeleton')).not.toBeNull();
    expect(raiz.querySelector('[data-slot=recientes-vacio]')).toBeNull();
    cargandoSinDatos.set(false);
    fixture.detectChanges();
    expect(raiz.querySelector('fin-skeleton')).toBeNull();
    expect(raiz.querySelector('[data-slot=recientes-vacio]')).not.toBeNull();
  });

  it('muestra cuatro columnas, signo y estado solo cuando está pendiente', () => {
    const { fixture, raiz } = preparar();
    fixture.detectChanges();
    expect(raiz.querySelectorAll('tbody tr')).toHaveLength(6);
    fixture.componentRef.setInput('cantidad', 8);
    fixture.detectChanges();
    expect(raiz.querySelectorAll('thead th[scope="col"]')).toHaveLength(4);
    expect(raiz.querySelectorAll('tbody tr')).toHaveLength(8);
    expect(raiz.querySelectorAll('tbody [data-slot=chip-estado]')).toHaveLength(4);
    expect(raiz.querySelector('tbody [title]')).toBeNull();
    expect(raiz.querySelector('tbody')?.textContent).toContain('Cuenta sintética de nombre largo');
    expect(raiz.querySelector('tbody')?.textContent).toContain('−$ 123.456,78');
  });

  it('conserva los accesos de movimientos solo cuando están permitidos', () => {
    const { fixture, raiz, puedeVerRecientes, puedeVerMovimientos, puedeAbrirDetalle, abrirMovimiento } = preparar();
    fixture.detectChanges();
    const detalle = raiz.querySelector<HTMLButtonElement>('tbody button')!;
    detalle.click();
    expect(abrirMovimiento).toHaveBeenCalledOnce();
    expect(abrirMovimiento).toHaveBeenCalledWith('0');
    expect(raiz.querySelector('a[href^="/movements"]')).toBeTruthy();

    puedeVerMovimientos.set(false);
    puedeAbrirDetalle.set(false);
    fixture.detectChanges();
    expect(raiz.querySelector('a[href^="/movements"]')).toBeNull();
    expect(detalle.disabled).toBe(true);
    detalle.click();
    expect(abrirMovimiento).toHaveBeenCalledOnce();

    puedeVerRecientes.set(false);
    fixture.detectChanges();
    expect(raiz.querySelector('table')).toBeNull();
  });
  it('muestra el signo real de una transferencia neutral sin colorearla como gasto', () => {
    const { fixture, raiz } = preparar('-');
    fixture.detectChanges();
    const importe = raiz.querySelector('tbody tr td:nth-child(4)')!;
    expect(importe.querySelector('[aria-hidden="true"]')?.textContent).toBe('−');
    expect(importe.querySelector('.sr-only')?.textContent?.trim()).toBe('-');
    expect(importe.classList.contains('text-destructive')).toBe(false);
  });
});
