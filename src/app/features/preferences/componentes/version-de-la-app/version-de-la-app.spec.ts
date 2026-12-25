import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideRouter } from '@angular/router';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { PreferencesFachada } from '../../preferences.fachada';
import { VersionDeLaAppComponent } from './version-de-la-app';

describe('Versión de la aplicación en Preferencias', () => {
  beforeEach(() => {
    vi.spyOn(document, 'lastModified', 'get').mockReturnValue('12/25/2026 14:32:05');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        PreferencesFachada,
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: {} },
      ],
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('saluda, dice de cuándo es la versión instalada y ofrece la app de Android', () => {
    const vista = TestBed.createComponent(VersionDeLaAppComponent);
    vista.detectChanges();
    const tarjeta: HTMLElement = vista.nativeElement;
    expect(tarjeta.querySelector('h2')?.textContent?.trim()).toBe('Hola');
    expect(tarjeta.textContent).toMatch(/25\/12\/2026, 2:32/);
    const descarga = tarjeta.querySelector<HTMLAnchorElement>('a[download]');
    expect(descarga?.getAttribute('href')).toBe('android/finanzas-prueba.apk');
  });
});
