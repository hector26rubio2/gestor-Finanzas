import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiExchangeRate, ExchangeRatesApi } from '@core/api/exchange-rates.api';
import { ApiRequestError } from '@core/http/api-http-client';
import { P } from '@core/modelo/permissions';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore } from '@core/state/store';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { MovementCurrencyFieldsComponent } from './currency-fields';

@Component({
  imports: [FormsModule, MovementCurrencyFieldsComponent],
  template: `<form><fin-movement-currency-fields [model]="model" [fecha]="fecha()" /></form>`,
})
class HostComponent {
  readonly model: Record<string, unknown> = { originalAmount: null, exchangeRate: null };
  readonly fecha = signal('2026-10-01');
}

const tasa = (sobre: Partial<ApiExchangeRate> = {}): ApiExchangeRate => ({
  from: 'USD',
  to: 'COP',
  rate: '4012.5',
  asOf: '2026-10-01',
  source: 'provider',
  ...sobre,
});

const sinFecha = () => throwError(() => new ApiRequestError(422, { code: 'exchange_rate.date_unsupported' }));

interface Opciones {
  api?: Partial<ExchangeRatesApi>;
  permisos?: readonly string[];
  modelo?: Record<string, unknown>;
}

async function asentar(fixture: ComponentFixture<HostComponent>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  await fixture.whenStable();
}

async function montar({ api, permisos = [P.movimientos.crear], modelo = {} }: Opciones = {}) {
  TestBed.configureTestingModule({
    imports: [HostComponent],
    providers: [
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: ExchangeRatesApi, useValue: api ?? { exchangeRate: () => of(tasa()) } },
    ],
  });
  TestBed.inject(AppStore).user.set({ ...USUARIO_DE_PRUEBA, capabilities: [...permisos] });
  const fixture = TestBed.createComponent(HostComponent);
  Object.assign(fixture.componentInstance.model, modelo);
  await asentar(fixture);
  const raiz: HTMLElement = fixture.nativeElement;
  return {
    fixture,
    modelo: fixture.componentInstance.model,
    campo: (nombre: string) => raiz.querySelector<HTMLInputElement>(`input[name=${nombre}]`)!,
    estado: () => raiz.querySelector('[data-testid=estado-de-tasa]')?.textContent?.trim() ?? '',
    guardar: () => raiz.querySelector<HTMLButtonElement>('[data-testid=guardar-tasa]'),
    cambiarFecha: async (fecha: string) => {
      fixture.componentInstance.fecha.set(fecha);
      await asentar(fixture);
    },
    escribir: async (nombre: string, texto: string) => {
      const entrada = raiz.querySelector<HTMLInputElement>(`input[name=${nombre}]`)!;
      entrada.value = texto;
      entrada.dispatchEvent(new Event('input'));
      await asentar(fixture);
    },
  };
}

describe('campos de moneda del movimiento', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('el monto original y la tasa muestran el separador y guardan el número exacto', async () => {
    const vista = await montar();

    await vista.escribir('originalAmount', '1250000,5');
    await vista.escribir('exchangeRate', '4123,75');

    expect(vista.campo('originalAmount').value).toBe('1.250.000,5');
    expect(vista.campo('exchangeRate').value).toBe('4.123,75');
    expect(vista.modelo['originalAmount']).toBe(1_250_000.5);
    expect(vista.modelo['exchangeRate']).toBe(4123.75);
  });

  it('no permite un monto negativo', async () => {
    const vista = await montar();

    await vista.escribir('originalAmount', '-5');
    expect(vista.campo('originalAmount').value).toBe('');
    expect(vista.modelo['originalAmount']).toBeNull();

    await vista.escribir('originalAmount', '12');
    await vista.escribir('originalAmount', '−8');
    expect(vista.campo('originalAmount').value).toBe('12');
    expect(vista.modelo['originalAmount']).toBe(12);
  });

  it('precarga la tasa de USD a la moneda base para la fecha e indica el origen', async () => {
    const exchangeRate = vi.fn(() => of(tasa()));
    const vista = await montar({ api: { exchangeRate } });

    expect(exchangeRate).toHaveBeenCalledWith({ from: 'USD', to: 'COP', date: '2026-10-01' });
    expect(vista.campo('exchangeRate').value).toBe('4.012,5');
    expect(vista.estado()).toContain('proveedor');
    expect(vista.estado()).toContain('2026-10-01');
    expect(vista.fixture.nativeElement.querySelector('[data-slot=fecha-de-tasa]')?.textContent).toContain('2026-10-01');
    await vista.escribir('originalAmount', '10');
    expect(vista.fixture.nativeElement.querySelector('[data-slot=equivalente-en-moneda-base]')?.textContent).toContain(
      '40.125',
    );
  });

  it('una respuesta que llega después de pintar se refleja en el campo sin forzar la detección', async () => {
    const respuesta = new Subject<ApiExchangeRate>();
    const vista = await montar({ api: { exchangeRate: () => respuesta } });
    vista.fixture.autoDetectChanges();

    respuesta.next(tasa());
    await vista.fixture.whenStable();
    await new Promise((listo) => setTimeout(listo, 20));

    expect(vista.campo('exchangeRate').value).toBe('4.012,5');
  });

  it('al cambiar la fecha vuelve a pedir y reemplaza la tasa precargada', async () => {
    const vista = await montar({
      api: {
        exchangeRate: (par) =>
          of(tasa({ asOf: par.date, rate: par.date === '2026-10-01' ? '4012.5' : '4100', source: 'manual' })),
      },
    });

    await vista.cambiarFecha('2026-10-02');

    expect(vista.campo('exchangeRate').value).toBe('4.100');
    expect(vista.estado()).toContain('mano');
  });

  it('ante un 422 el campo queda vacío, explica el motivo y deja escribirla', async () => {
    const vista = await montar({ api: { exchangeRate: sinFecha } });

    expect(vista.campo('exchangeRate').value).toBe('');
    expect(vista.modelo['exchangeRate']).toBeNull();
    expect(vista.estado()).toContain('solo entrega la tasa del día');

    await vista.escribir('exchangeRate', '3999');

    expect(vista.modelo['exchangeRate']).toBe(3999);
  });

  it('una fecha sin dato borra la tasa precargada de la fecha anterior', async () => {
    const vista = await montar({
      api: { exchangeRate: (par) => (par.date === '2026-10-01' ? of(tasa()) : sinFecha()) },
    });

    await vista.cambiarFecha('2026-09-01');

    expect(vista.campo('exchangeRate').value).toBe('');
    expect(vista.modelo['exchangeRate']).toBeNull();
  });

  it('no pisa la tasa manual en su fecha, pero la reemplaza cuando cambia de fecha', async () => {
    const respuesta = new Subject<ApiExchangeRate>();
    const vista = await montar({ api: { exchangeRate: () => respuesta } });

    await vista.escribir('exchangeRate', '3999');
    respuesta.next(tasa());
    await asentar(vista.fixture);
    expect(vista.campo('exchangeRate').value).toBe('3.999');

    await vista.cambiarFecha('2026-10-02');
    expect(vista.campo('exchangeRate').value).toBe('');
    respuesta.next(tasa({ asOf: '2026-10-02', rate: '4200' }));
    await asentar(vista.fixture);
    expect(vista.campo('exchangeRate').value).toBe('4.200');
  });

  it('conserva la tasa guardada del movimiento que se edita', async () => {
    const vista = await montar({ modelo: { exchangeRate: 3888, exchangeRateExact: '3888' } });

    expect(vista.modelo['exchangeRate']).toBe(3888);
    expect(vista.campo('exchangeRate').value).toBe('3.888');
  });

  it('guarda la corrección manual y pasa a mostrarla como manual', async () => {
    const setExchangeRate = vi.fn(() => of(tasa({ rate: '3999.25', source: 'manual' })));
    const vista = await montar({ api: { exchangeRate: () => of(tasa()), setExchangeRate } });
    expect(vista.guardar()).toBeNull();

    await vista.escribir('exchangeRate', '3999,25');
    vista.guardar()!.click();
    await asentar(vista.fixture);

    expect(setExchangeRate).toHaveBeenCalledWith({ from: 'USD', to: 'COP', date: '2026-10-01', rate: '3999.25' });
    expect(vista.estado()).toContain('mano');
    expect(vista.guardar()).toBeNull();
  });

  it('sin permiso de crear ni editar no ofrece guardar la corrección', async () => {
    const vista = await montar({ permisos: [P.sesion.monedas.listar] });

    await vista.escribir('exchangeRate', '3999');

    expect(vista.guardar()).toBeNull();
  });
});
