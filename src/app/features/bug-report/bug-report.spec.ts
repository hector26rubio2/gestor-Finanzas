import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { RegistroDePeticiones } from '@core/http/registro-de-peticiones';
import { BugReportButtonComponent } from './bug-report';

vi.mock('modern-screenshot', () => ({ domToWebp: vi.fn(async () => 'data:image/webp;base64,UklGRiQAAABXRUJQ') }));

describe('reporte con cuestionario', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        {
          provide: FinanceApiClient,
          useValue: {
            session: vi.fn(() => of(null)),
            reportBug: vi.fn(() =>
              of({ githubIssueUrl: 'https://github.com/x/y/issues/1', githubStatus: 'created', githubDetail: null }),
            ),
          },
        },
      ],
    });
  });

  it('no agrega control flotante y captura antes de mostrar el formulario', async () => {
    const fixture = TestBed.createComponent(BugReportButtonComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-tour=reportar]')).toBeNull();
    await fixture.componentInstance.launch();
    expect(fixture.componentInstance.open()).toBe(true);
    expect(fixture.componentInstance.screenshotDataUrl()?.startsWith('data:image/webp')).toBe(true);
  });

  it('pide título y descripción antes de avanzar y termina en el resultado', async () => {
    const fixture = TestBed.createComponent(BugReportButtonComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    await component.launch();
    fixture.detectChanges();
    await fixture.whenStable();

    const overlay = document.body;
    const fieldsets = () =>
      [...overlay.querySelectorAll('fieldset[brnQuestionnaireItem], fieldset')] as HTMLFieldSetElement[];
    expect(fieldsets().length).toBe(5);
    const visible = () =>
      fieldsets()
        .filter((item) => !item.hasAttribute('hidden'))
        .map((item) => item.getAttribute('name'));
    expect(visible()).toEqual(['title']);

    component.title = 'El saldo no cambia';
    component.description = 'Esperaba ver el saldo actualizado';
    component.severity = 'high';
    await component.submit();
    fixture.detectChanges();

    expect(component.done()).toBe(true);
    expect(component.githubIssueUrl()).toBe('https://github.com/x/y/issues/1');
  });

  it('envía las últimas peticiones, la navegación y la captura para rastrear el fallo', async () => {
    TestBed.inject(RegistroDePeticiones).agregar({
      at: '10:00:00',
      method: 'POST',
      path: '/api/v1/movements/search',
      status: 500,
      ms: 900,
      action: 'accion-1',
      code: 'server.error',
    });
    const fixture = TestBed.createComponent(BugReportButtonComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    await component.launch();
    expect(component.resumenTecnico()).toEqual({ peticiones: 1, fallidas: 1, pantallas: 0 });

    component.title = 'Falla la búsqueda';
    component.description = 'El libro no carga';
    await component.submit();

    const api = TestBed.inject(FinanceApiClient) as unknown as { reportBug: ReturnType<typeof vi.fn> };
    const enviado = api.reportBug.mock.calls[0][0] as { systemInfoJson: string; screenshotBase64?: string };
    const info = JSON.parse(enviado.systemInfoJson) as {
      requests: { status: number }[];
      navigation: string[];
      timezone: string;
    };
    expect(info.requests[0].status).toBe(500);
    expect(info.navigation).toEqual([]);
    expect(info.timezone).toBeTruthy();
    expect(enviado.screenshotBase64).toBe('UklGRiQAAABXRUJQ');
  });

  it('no envía sin título o sin descripción', async () => {
    const fixture = TestBed.createComponent(BugReportButtonComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    await component.launch();
    component.title = 'Solo título';
    await component.submit();
    expect(component.done()).toBe(false);
  });
});
