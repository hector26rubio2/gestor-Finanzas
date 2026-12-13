import { TestBed } from '@angular/core/testing';
import { domToWebp } from 'modern-screenshot';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore } from '@core/state';
import { BugReportButtonComponent } from './bug-report';

vi.mock('modern-screenshot', () => ({ domToWebp: vi.fn(async () => 'data:image/webp;base64,UklGRiQAAABXRUJQ') }));

const captura = vi.mocked(domToWebp);
const EXITO = { githubIssueUrl: null, githubStatus: 'disabled', githubDetail: null };

function montar(reportBug: ReturnType<typeof vi.fn>) {
  localStorage.clear();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)), reportBug } },
    ],
  });
  const component = TestBed.createComponent(BugReportButtonComponent).componentInstance;
  return { component, store: TestBed.inject(AppStore) };
}

async function abrirYEscribir(component: BugReportButtonComponent) {
  await component.launch();
  component.title = '  El saldo no cambia  ';
  component.description = '  Esperaba verlo actualizado  ';
  component.stepsToReproduce = '   ';
}

const enviado = (reportBug: ReturnType<typeof vi.fn>) =>
  reportBug.mock.calls[0][0] as {
    title: string;
    description: string;
    stepsToReproduce?: string;
    severity: string;
    screenshotBase64?: string;
  };

describe('Reportar un problema: envío', () => {
  beforeEach(() => {
    captura.mockReset();
    captura.mockResolvedValue('data:image/webp;base64,UklGRiQAAABXRUJQ');
  });

  it('manda título y descripción recortados, la severidad elegida y sin pasos vacíos', async () => {
    const reportBug = vi.fn(() => of(EXITO));
    const { component } = montar(reportBug);
    await abrirYEscribir(component);
    component.severity = 'critical';

    await component.submit();

    expect(enviado(reportBug)).toMatchObject({
      title: 'El saldo no cambia',
      description: 'Esperaba verlo actualizado',
      severity: 'critical',
    });
    expect(enviado(reportBug).stepsToReproduce).toBeUndefined();
    expect(component.done()).toBe(true);
  });

  it('si la persona quita la captura, no viaja', async () => {
    const reportBug = vi.fn(() => of(EXITO));
    const { component } = montar(reportBug);
    await abrirYEscribir(component);
    component.toggleScreenshot(false);

    await component.submit();

    expect(enviado(reportBug).screenshotBase64).toBeUndefined();
  });

  it('si la captura pesa demasiado se avisa y el reporte sale sin ella', async () => {
    captura.mockResolvedValue(`data:image/webp;base64,${'A'.repeat(800_000)}`);
    const reportBug = vi.fn(() => of(EXITO));
    const { component } = montar(reportBug);
    await abrirYEscribir(component);

    expect(component.screenshotTooLarge()).toBe(true);
    expect(component.includeScreenshot()).toBe(false);
    await component.submit();

    expect(enviado(reportBug).screenshotBase64).toBeUndefined();
  });

  it('si no se puede capturar la pantalla el formulario abre igual y envía sin captura', async () => {
    captura.mockRejectedValue(new Error('sin permiso'));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reportBug = vi.fn(() => of(EXITO));
    const { component } = montar(reportBug);
    await abrirYEscribir(component);

    expect(component.open()).toBe(true);
    expect(component.screenshotFailed()).toBe(true);
    await component.submit();

    expect(enviado(reportBug).screenshotBase64).toBeUndefined();
    expect(component.done()).toBe(true);
  });

  it('si el envío falla avisa, conserva lo escrito y permite reintentar', async () => {
    const reportBug = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('red')))
      .mockReturnValueOnce(of(EXITO));
    const { component, store } = montar(reportBug);
    await abrirYEscribir(component);

    await component.submit();

    expect(component.done()).toBe(false);
    expect(component.open()).toBe(true);
    expect(component.sending()).toBe(false);
    expect(component.title).toContain('El saldo no cambia');
    expect(store.toast.texto()).not.toBe('');

    await component.submit();

    expect(reportBug).toHaveBeenCalledTimes(2);
    expect(component.done()).toBe(true);
  });

  it('dos envíos seguidos mientras el primero está en curso mandan un solo reporte', async () => {
    const respuesta = new Subject<typeof EXITO>();
    const reportBug = vi.fn(() => respuesta);
    const { component } = montar(reportBug);
    await abrirYEscribir(component);

    const primero = component.submit();
    const segundo = component.submit();
    respuesta.next(EXITO);
    respuesta.complete();
    await Promise.all([primero, segundo]);

    expect(reportBug).toHaveBeenCalledTimes(1);
  });

  it('al volver a abrirlo empieza en blanco', async () => {
    const { component } = montar(vi.fn(() => of(EXITO)));
    await abrirYEscribir(component);
    await component.submit();
    component.close();

    await component.launch();

    expect(component.done()).toBe(false);
    expect(component.title).toBe('');
    expect(component.severity).toBe('medium');
  });
});
