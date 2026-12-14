import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { RegistroDePeticiones } from '@core/http/registro-de-peticiones';
import { BugReportButtonComponent } from './bug-report';

vi.mock('modern-screenshot', () => ({ domToWebp: vi.fn(async () => 'data:image/webp;base64,UklGRiQAAABXRUJQ') }));

describe('botón flotante de reportes', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)) } },
      ],
    });
  });

  function montar() {
    const fixture = TestBed.createComponent(BugReportButtonComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  const puntero = (x: number, y: number) =>
    ({
      clientX: x,
      clientY: y,
      currentTarget: document.createElement('div'),
      preventDefault: vi.fn(),
    }) as unknown as PointerEvent;

  it('el botón flotante es secundario y no compite con el botón principal', () => {
    const boton = (montar().fixture.nativeElement as HTMLElement).querySelector('[data-tour=reportar]') as HTMLElement;
    expect(boton.className).toContain('bg-background');
    expect(boton.className).not.toContain('bg-primary');
  });

  it('arranca en la esquina inferior derecha, por encima de la barra inferior', () => {
    expect(montar().component.fab()).toEqual({ right: 68, bottom: 90 });
  });

  it('arrastrarlo con el dedo no selecciona texto ni desplaza la página', () => {
    const { component } = montar();
    const inicio = puntero(500, 500);
    const movimiento = puntero(400, 450);
    component.startFabDrag(inicio);
    component.moveFab(movimiento);
    expect(inicio.preventDefault).toHaveBeenCalled();
    expect(movimiento.preventDefault).toHaveBeenCalled();
  });

  it('arrastrarlo cambia la posición, la guarda y no abre el formulario', async () => {
    const { component } = montar();
    component.startFabDrag(puntero(500, 500));
    component.moveFab(puntero(400, 450));
    component.endFabDrag();

    expect(component.fab()).toEqual({ right: 168, bottom: 140 });
    component.press();
    expect(component.preparando()).toBe(false);
    expect(component.open()).toBe(false);
    expect(JSON.parse(localStorage.getItem('finanzas.bug-report.fab.v1') ?? 'null')).toEqual(component.fab());
    component.press();
    await vi.waitFor(() => expect(component.open()).toBe(true));
  });

  it('un toque sin arrastre abre el formulario', async () => {
    const { component } = montar();
    component.startFabDrag(puntero(10, 10));
    component.moveFab(puntero(11, 11));
    component.endFabDrag();
    component.press();
    await vi.waitFor(() => expect(component.open()).toBe(true));
  });

  it('toma la captura en WebP antes de abrir el formulario', async () => {
    const { component } = montar();
    await component.launch();
    expect(component.open()).toBe(true);
    expect(component.screenshotDataUrl()?.startsWith('data:image/webp')).toBe(true);
  });

  it('con teclado se mueve con Alt y flechas y Alt+Inicio lo restablece', () => {
    const { component } = montar();
    component.moveFabByKey(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true }));
    expect(component.fab().right).toBe(84);
    component.moveFabByKey(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(component.fab().right).toBe(84);
    component.moveFabByKey(new KeyboardEvent('keydown', { key: 'Home', altKey: true }));
    expect(component.fab()).toEqual({ right: 68, bottom: 90 });
    expect(localStorage.getItem('finanzas.bug-report.fab.v1')).toBeNull();
  });

  it('una posición guardada fuera de la ventana se acota al cargar', () => {
    localStorage.setItem('finanzas.bug-report.fab.v1', JSON.stringify({ right: 99999, bottom: -50 }));
    const { component } = montar();
    expect(component.fab().bottom).toBe(8);
    expect(component.fab().right).toBeLessThan(window.innerWidth);
  });
});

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
