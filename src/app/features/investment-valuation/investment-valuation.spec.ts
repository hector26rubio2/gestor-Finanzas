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
import { InvestmentValuationComponent } from './investment-valuation';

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
  store.form.set({ kind: 'investment-valuation', targetId: 'inv-1' });
  const fixture = TestBed.createComponent(InvestmentValuationComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe('formulario de valorización de inversión', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('fecha, valor y referencia tienen nombre accesible', async () => {
    await abrir();

    const controles = [...document.body.querySelectorAll('form input, form button[type=button]')].filter(
      (control) => !control.closest('fin-select') && !control.closest('footer'),
    );
    const sinNombre = controles.filter(
      (control) => !(control.getAttribute('aria-label')?.trim() || control.textContent?.trim()),
    );

    expect(controles.length).toBeGreaterThanOrEqual(3);
    expect(sinNombre.map((control) => control.outerHTML.slice(0, 90))).toEqual([]);
  });

  it('el valor muestra el separador de miles y guarda el número exacto', async () => {
    const fixture = await abrir();
    const campo = document.body.querySelector<HTMLInputElement>('fin-field[data-tour=form-valorizacion-valor] input')!;

    campo.value = '85000000';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(campo.value).toBe('85.000.000');
    expect(fixture.componentInstance.modelo().value).toBe(85_000_000);
  });

  it('un valor en cero no es válido', async () => {
    const fixture = await abrir();
    const campo = document.body.querySelector<HTMLInputElement>('fin-field[data-tour=form-valorizacion-valor] input')!;

    campo.value = '0';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.componentInstance.formulario.value().invalid()).toBe(true);
  });

  describe('en móvil', () => {
    const una = (selector: string) => document.body.querySelector<HTMLElement>(selector);

    it('pone el valor grande arriba, fecha y fuente como chips y campos planos', async () => {
      const fixture = await abrir('compacto');

      const formulario = una('form')!;
      expect(formulario.className).not.toContain('compacto:[&_[hlmField]]');
      expect([...formulario.children][0].getAttribute('data-slot')).toBe('monto-destacado');
      expect(una('[data-tour="form-valorizacion-fuente"] fin-select')).toBeNull();
      const fuentes = [
        ...document.body.querySelectorAll<HTMLButtonElement>('[data-tour="form-valorizacion-fuente"] [role="radio"]'),
      ];
      expect(fuentes.map((chip) => chip.textContent?.trim())).toEqual(['Precio de mercado', 'Extracto', 'Manual']);
      expect(fuentes[2].getAttribute('aria-checked')).toBe('true');

      fuentes[1].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.modelo().source).toBe('2');
    });

    it('la fecha usa chips y el valor sigue siendo obligatorio', async () => {
      const fixture = await abrir('compacto');

      const chips = [
        ...document.body.querySelectorAll('[data-tour="form-valorizacion-fecha"] [data-slot="chip-filtro"]'),
      ];
      expect(chips).toHaveLength(3);
      expect(fixture.componentInstance.formulario.value().invalid()).toBe(true);
    });
  });

  it('en escritorio conserva el select de fuente', async () => {
    await abrir('expandido');

    expect(document.body.querySelector('[data-tour="form-valorizacion-fuente"] fin-select')).not.toBeNull();
  });
});
