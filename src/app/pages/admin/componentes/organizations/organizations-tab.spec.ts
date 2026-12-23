import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminStore } from '@pages/admin/admin.store';
import { ADMIN_STORE_PROVIDERS } from '@pages/admin/admin.providers';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdministrationApi } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { RemoteBootstrap } from '@core/session';
import { AppStore } from '@core/state';
import { currencyCatalog, LOCAL_CURRENCIES, setCurrencyCatalog } from '@core/utils';
import { OrganizationsTabComponent } from './organizations-tab';

describe('organizaciones: la moneda base se elige de un catálogo', () => {
  beforeEach(() => {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        ...ADMIN_STORE_PROVIDERS,
        { provide: AdministrationApi, useValue: {} },
        { provide: RemoteBootstrap, useValue: { pollSession: vi.fn() } },
      ],
    });
  });

  afterEach(() => currencyCatalog.set(LOCAL_CURRENCIES));

  const crear = () => TestBed.createComponent(OrganizationsTabComponent).componentInstance.f;

  it('ofrece las monedas que publica el servidor, no un texto libre', () => {
    setCurrencyCatalog([
      { code: 'COP', minorUnits: 0 },
      { code: 'USD', minorUnits: 2 },
      { code: 'CLP', minorUnits: 0 },
    ]);

    const componente = crear();

    expect(componente.currencyOptions().map((opcion) => opcion.value)).toEqual(['COP', 'USD', 'CLP']);
  });

  it('vuelve a las monedas locales mientras el servidor no publique ninguna', () => {
    const componente = crear();

    expect(componente.currencyOptions().map((opcion) => opcion.value)).toEqual(
      LOCAL_CURRENCIES.map((moneda) => moneda.code),
    );
  });

  it('solo acepta un código ISO de tres letras', () => {
    const componente = crear();

    componente.currency.set('COP');
    expect(componente.monedaValida()).toBe(true);

    componente.currency.set('usd');
    expect(componente.monedaValida()).toBe(true);

    for (const invalida of ['', 'EU', 'EUROS', 'C0P']) {
      componente.currency.set(invalida);
      expect(componente.monedaValida(), `aceptó «${invalida}»`).toBe(false);
    }
  });

  it('no llega al backend con una moneda inválida', async () => {
    const componente = crear();
    const guardar = vi.spyOn(TestBed.inject(AdminCommands), 'crearOrganizacion').mockResolvedValue(undefined);
    componente.name.set('Espacio nuevo');
    componente.currency.set('EUROS');

    await componente.create();

    expect(guardar).not.toHaveBeenCalled();
    expect(componente.creating()).toBe(false);
    const aviso = TestBed.inject(AppStore).toast.texto();
    expect(aviso).not.toBe('');
    expect(aviso).not.toContain('admin.organizations.error.currencyInvalid');
  });

  it('envía la moneda elegida en mayúsculas, que es lo que lee el backend', async () => {
    const componente = crear();
    const guardar = vi.spyOn(TestBed.inject(AdminCommands), 'crearOrganizacion').mockResolvedValue(undefined);
    componente.name.set('Espacio nuevo');
    componente.currency.set('usd');

    await componente.create();

    expect(guardar).toHaveBeenCalledWith({ name: 'Espacio nuevo', baseCurrency: 'USD' });
    expect(componente.creating()).toBe(false);
  });
  it('Tableta presenta un listado, permite buscar y paginar sin perder la alternativa de tabla', async () => {
    const store = TestBed.inject(AdminStore);
    const componentes = TestBed.createComponent(OrganizationsTabComponent);
    componentes.componentRef.setInput('tableta', true);
    const nombres = Array.from({ length: 10 }, (_, i) =>
      i === 9 ? 'Organización Río con nombre especialmente largo' : 'Organización ' + (i + 1),
    );
    store.organizations.set(
      nombres.map((name, i) => ({
        id: 'organizacion-' + i,
        name,
        slug: 'codigo-' + i,
        baseCurrency: i === 9 ? 'USD' : 'COP',
        memberCount: i + 1,
        createdAt: '2026-01-01T00:00:00Z',
        isActive: true,
        isDefault: false,
      })),
    );
    componentes.detectChanges();
    await componentes.whenStable();
    componentes.detectChanges();
    const raiz = componentes.nativeElement as HTMLElement;
    const filas = () => [...raiz.querySelectorAll('[data-slot=fila-de-organizacion-tableta]')];
    expect(filas()).toHaveLength(8);
    const filtros = raiz.querySelector<HTMLElement>('[data-slot=filtros-de-organizaciones-tableta]')!;
    const alternar = raiz.querySelector<HTMLButtonElement>('button[aria-controls=filtros-organizaciones-tableta]')!;
    expect(filtros.hidden).toBe(true);
    alternar.click();
    componentes.detectChanges();
    expect(filtros.hidden).toBe(false);
    expect(alternar.getAttribute('aria-expanded')).toBe('true');
    alternar.click();
    componentes.detectChanges();
    expect(filtros.hidden).toBe(true);
    expect(raiz.querySelector('app-admin-organizations-tabla')).toBeNull();
    const pager = raiz.querySelector('fin-pager');
    const siguiente = Array.from(pager?.querySelectorAll('button') ?? []).at(-1);
    siguiente?.click();
    componentes.detectChanges();
    expect(filas()).toHaveLength(2);
    expect(filas()[1].querySelector('[data-slot=nombre-organizacion-tableta-fila]')?.textContent?.trim()).toBe(
      nombres[9],
    );
    expect(filas()[1].textContent).toContain('USD');
    expect(raiz.querySelectorAll('fin-search-field input')).toHaveLength(1);
    const control = raiz.querySelector<HTMLInputElement>('fin-search-field input')!;
    control.value = 'rio usd';
    control.dispatchEvent(new Event('input', { bubbles: true }));
    componentes.detectChanges();
    await componentes.whenStable();
    componentes.detectChanges();
    expect(filas()).toHaveLength(1);
    expect(filas()[0].textContent).toContain(nombres[9]);
    const gestionar = filas()[0].querySelector<HTMLButtonElement>('button[aria-label*="' + nombres[9] + '"]');
    gestionar?.click();
    expect(componentes.componentInstance.f.managing()?.id).toBe('organizacion-9');
    componentes.componentInstance.f.managingId.set(null);
    const tab = Array.from(raiz.querySelectorAll<HTMLButtonElement>('[role=tab]')).at(-1);
    tab?.click();
    componentes.detectChanges();
    await componentes.whenStable();
    componentes.detectChanges();
    expect(raiz.querySelector('app-admin-organizations-tabla')).not.toBeNull();
    expect(filas()).toHaveLength(0);
  });
});
