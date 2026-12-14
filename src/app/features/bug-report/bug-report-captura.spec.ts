import { TestBed } from '@angular/core/testing';
import { domToWebp } from 'modern-screenshot';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore } from '@core/state';
import { BugReportButtonComponent } from './bug-report';

vi.mock('modern-screenshot', () => ({ domToWebp: vi.fn() }));

const captura = vi.mocked(domToWebp);
const IMAGEN = 'data:image/webp;base64,UklGRiQAAABXRUJQ';

function montar() {
  localStorage.clear();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)) } },
    ],
  });
  const fixture = TestBed.createComponent(BugReportButtonComponent);
  fixture.detectChanges();
  return {
    fixture,
    component: fixture.componentInstance,
    store: TestBed.inject(AppStore),
    i18n: TestBed.inject(I18nService),
  };
}

describe('Reportar un problema: la captura no traba el botón', () => {
  beforeEach(() => {
    captura.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function lanzarSinRespuesta() {
    let resolver!: (valor: string) => void;
    captura.mockImplementation(() => new Promise<string>((resolve) => (resolver = resolve)));
    const montado = montar();
    vi.useFakeTimers();
    void montado.component.launch();
    await vi.waitFor(() => expect(captura).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(15_000);
    return { ...montado, resolver: (valor: string) => resolver(valor) };
  }

  it('si la captura nunca termina, el botón se libera, el formulario abre y avisa', async () => {
    const { component, store, i18n } = await lanzarSinRespuesta();

    expect(component.preparando()).toBe(false);
    expect(component.open()).toBe(true);
    expect(component.screenshotFailed()).toBe(true);
    expect(store.toast.texto()).toBe(i18n.t('bugReport.screenshot.failed'));
  });

  it('una captura que llega después del plazo se descarta y no se reintenta', async () => {
    const { component, resolver } = await lanzarSinRespuesta();

    resolver(`data:image/webp;base64,${'A'.repeat(800_000)}`);
    await vi.advanceTimersByTimeAsync(1_000);

    expect(captura).toHaveBeenCalledTimes(1);
    expect(component.screenshotDataUrl()).toBeNull();
    expect(component.screenshotTooLarge()).toBe(false);
  });

  it('limita cuánto espera cada recurso de la página', async () => {
    captura.mockResolvedValue(IMAGEN);
    const { component } = montar();

    await component.launch();

    expect((captura.mock.calls[0] as unknown[])[1]).toMatchObject({ timeout: 5_000 });
    expect(component.screenshotDataUrl()).toBe(IMAGEN);
  });
});
