import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore } from '@core/state';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import type { TamanoDePantalla } from '@ui/pantalla';
import { InvestmentOperationComponent } from './investment-operation';

async function abrir(tamano: TamanoDePantalla = 'expandido') {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe(tamano),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [P.patrimonio.ver, P.patrimonio.inversiones.editar] });
  store.form.set({ kind: 'investment-operation', targetId: 'inv-1' });
  const fixture = TestBed.createComponent(InvestmentOperationComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

function nombreDe(control: Element): string {
  return control.getAttribute('aria-label')?.trim() || control.textContent?.trim() || '';
}

function controles(): Element[] {
  return [...document.body.querySelectorAll('form input, form button[type=button]')].filter(
    (control) => !control.closest('fin-select') && !control.closest('footer'),
  );
}

describe('formulario de operación de inversión', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('monto, descripción y fecha tienen nombre accesible', async () => {
    await abrir();

    const sinNombre = controles().filter((control) => nombreDe(control) === '');

    expect(sinNombre.map((control) => control.outerHTML.slice(0, 90))).toEqual([]);
  });

  it('cantidad y precio unitario tienen nombre accesible en una compra', async () => {
    const fixture = await abrir();
    fixture.componentInstance.modelo.update((modelo) => ({ ...modelo, type: '3' }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const sinNombre = controles().filter((control) => nombreDe(control) === '');

    expect(controles().length).toBeGreaterThanOrEqual(5);
    expect(sinNombre.map((control) => control.outerHTML.slice(0, 90))).toEqual([]);
  });

  it('monto y precio unitario muestran el separador de miles y guardan el número exacto', async () => {
    const fixture = await abrir();
    fixture.componentInstance.modelo.update((modelo) => ({ ...modelo, type: '3' }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const escribir = (marca: string, texto: string) => {
      const campo = document.body.querySelector<HTMLInputElement>(`fin-field[data-tour=${marca}] input`)!;
      campo.value = texto;
      campo.dispatchEvent(new Event('input'));
      return campo;
    };
    const monto = escribir('form-operacion-monto', '4500000');
    const precio = escribir('form-operacion-precio', '125500');
    fixture.detectChanges();

    expect(monto.value).toBe('4.500.000');
    expect(precio.value).toBe('125.500');
    expect(fixture.componentInstance.modelo().amount).toBe(4_500_000);
    expect(fixture.componentInstance.modelo().unitPrice).toBe(125_500);
  });

  it('un monto vacío queda en null y la validación lo rechaza', async () => {
    const fixture = await abrir();
    const campo = document.body.querySelector<HTMLInputElement>('fin-field[data-tour=form-operacion-monto] input')!;

    campo.value = '';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.componentInstance.modelo().amount).toBeNull();
    expect(fixture.componentInstance.formulario.amount().invalid()).toBe(true);
  });

  describe('en móvil', () => {
    const una = (selector: string) => document.body.querySelector<HTMLElement>(selector);

    it('pone el monto grande arriba y los campos planos, sin tarjeta por campo', async () => {
      await abrir('compacto');

      const formulario = una('form')!;
      expect(formulario.className).not.toContain('compacto:[&_[hlmField]]');
      const hijos = [...formulario.children];
      expect(hijos[0].getAttribute('data-slot')).toBe('monto-destacado');
      expect(una('[data-slot="monto-destacado"] input')?.className).toContain('text-4xl');
    });

    it('el tipo de operación son chips con el mismo valor y sin select', async () => {
      const fixture = await abrir('compacto');

      expect(una('[data-tour="form-operacion-tipo"] fin-select')).toBeNull();
      const chips = [
        ...document.body.querySelectorAll<HTMLButtonElement>('[data-tour="form-operacion-tipo"] [role="radio"]'),
      ];
      expect(chips.map((chip) => chip.textContent?.trim())).toEqual([
        'Aporte',
        'Retiro',
        'Compra',
        'Venta',
        'Dividendo',
        'Comisión',
      ]);
      expect(chips[0].getAttribute('aria-checked')).toBe('true');

      chips[2].click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(fixture.componentInstance.modelo().type).toBe('3');
      expect(fixture.componentInstance.conCantidad()).toBe(true);
      expect(una('fin-field[data-tour=form-operacion-cantidad]')).not.toBeNull();
    });

    it('la fecha usa chips Hoy y Otra fecha y guarda la fecha elegida', async () => {
      const fixture = await abrir('compacto');

      const chips = [
        ...document.body.querySelectorAll<HTMLButtonElement>(
          '[data-tour="form-operacion-fecha"] [data-slot="chip-filtro"]',
        ),
      ];
      expect(chips.map((chip) => chip.textContent?.trim())).toEqual(['Hoy', 'Ayer', 'Otra fecha']);

      chips[1].click();
      fixture.detectChanges();

      const hoy = fixture.componentInstance.store.hoy();
      expect(fixture.componentInstance.modelo().date).not.toBe(hoy);
    });

    it('la validación del monto sigue activa', async () => {
      const fixture = await abrir('compacto');

      expect(fixture.componentInstance.formulario.amount().invalid()).toBe(true);
    });
  });

  it('en escritorio conserva el select de tipo y el campo de fecha', async () => {
    await abrir('expandido');

    expect(document.body.querySelector('[data-tour="form-operacion-tipo"] fin-select')).not.toBeNull();
    expect(document.body.querySelector('[data-slot="monto-destacado"]')).toBeNull();
  });
});
