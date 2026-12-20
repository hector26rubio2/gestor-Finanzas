import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore, CAPABILITIES } from '@core/state';
import type { AppNotification } from '@core/modelo/view-model';
import { HeaderActionsService } from '@shared/header-actions.service';
import { NotificationsStore } from './notifications.store';
import { NotificationsFachada } from './notifications.fachada';

const aviso = (id: string): AppNotification =>
  ({ id, kind: 'permissions.updated', title: id, read: false, createdAt: '2026-10-01T00:00:00Z' }) as AppNotification;

function montar(permitido: boolean, markNotificationRead: ReturnType<typeof vi.fn>) {
  const marcarLeidas = vi.fn();
  const marcarNoLeida = vi.fn();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      { provide: FinanceApiClient, useValue: { markNotificationRead } },
      { provide: CAPABILITIES, useValue: { allows: () => permitido } },
      {
        provide: NotificationsStore,
        useValue: {
          items: signal([aviso('a'), aviso('b'), aviso('c')]),
          solicitar: vi.fn(),
          contexto: signal('u|o'),
          marcarLeidas,
          marcarNoLeida,
        },
      },
    ],
  });
  const componente = TestBed.runInInjectionContext(() => new NotificationsFachada());
  return {
    componente,
    marcarLeidas,
    marcarNoLeida,
    store: TestBed.inject(AppStore),
    cabecera: TestBed.inject(HeaderActionsService),
  };
}

describe('NotificationsFachada: marcar todas', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('sin permiso no llama al api y no registra la accion de cabecera', async () => {
    const markNotificationRead = vi.fn(() => of(undefined));
    const { componente, cabecera, marcarLeidas } = montar(false, markNotificationRead);
    componente.ngOnInit();

    expect(cabecera.readAll()).toBeNull();
    await componente.readAll();
    expect(markNotificationRead).not.toHaveBeenCalled();
    expect(marcarLeidas).not.toHaveBeenCalled();
  });

  it('con permiso registra la accion de cabecera', () => {
    const { componente, cabecera } = montar(
      true,
      vi.fn(() => of(undefined)),
    );
    componente.ngOnInit();
    expect(cabecera.readAll()).not.toBeNull();
  });

  it('sin permiso tampoco permite marcar un aviso individual', async () => {
    const marcar = vi.fn(() => of(undefined));
    const { componente } = montar(false, marcar);
    await componente.mark('a');
    expect(marcar).not.toHaveBeenCalled();
  });

  it('si una falla marca solo las exitosas y avisa', async () => {
    const markNotificationRead = vi.fn((id: string) => (id === 'b' ? throwError(() => new Error('x')) : of(undefined)));
    const { componente, marcarLeidas, store } = montar(true, markNotificationRead);
    await componente.readAll();

    expect(marcarLeidas).toHaveBeenCalledTimes(1);
    expect([...marcarLeidas.mock.calls[0][0]].sort()).toEqual(['a', 'c']);
    expect(store.toast.texto()).toBe(componente.i18n.t('notifications.updateError'));
  });

  it('no repite en el lote una mutación individual pendiente', async () => {
    const respuesta = new Subject<void>();
    const api = vi.fn((id: string) => (id === 'a' ? respuesta : of(undefined)));
    const { componente } = montar(true, api);
    const individual = componente.mark('a');
    await componente.readAll();
    expect(api.mock.calls.filter(([id]) => id === 'a')).toHaveLength(1);
    respuesta.next();
    await individual;
    expect(componente.marcando().size).toBe(0);
  });

  it('permite reintentar una escritura que falló sin modificar antes la bandeja', async () => {
    const api = vi.fn(() => of(undefined)).mockReturnValueOnce(throwError(() => new Error('Sin conexión')));
    const { componente, marcarLeidas, store } = montar(true, api);
    await componente.mark('a');
    expect(marcarLeidas).not.toHaveBeenCalled();
    expect(store.toast.texto()).toBe('Sin conexión');
    expect(componente.marcando().size).toBe(0);
    await componente.mark('a');
    expect(marcarLeidas).toHaveBeenCalledWith(new Set(['a']));
  });

  it('si todas salen bien marca todas sin aviso', async () => {
    const { componente, marcarLeidas, store } = montar(
      true,
      vi.fn(() => of(undefined)),
    );
    await componente.readAll();

    expect([...marcarLeidas.mock.calls[0][0]].sort()).toEqual(['a', 'b', 'c']);
    expect(store.toast.texto()).toBe('');
  });
});

describe('NotificationsFachada: móvil', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('la pestaña sin leer lleva insignia numérica y la etiqueta no lleva el contador', () => {
    const { componente } = montar(
      true,
      vi.fn(() => of(undefined)),
    );
    const [sinLeer, todas] = componente.opcionesSegmentadas();
    expect(sinLeer.label).toBe(componente.i18n.t('notifications.filter.unread'));
    expect(sinLeer.insignia).toBe(3);
    expect(todas.insignia).toBeUndefined();
  });

  it('abrir un aviso sin leer lo abre en la hoja y lo marca como leído', async () => {
    const marcar = vi.fn(() => of(undefined));
    const { componente, marcarLeidas } = montar(true, marcar);
    componente.abrirAviso('a');
    expect(componente.avisoAbierto()?.id).toBe('a');
    await vi.waitFor(() => expect(marcarLeidas).toHaveBeenCalled());
    expect(marcar).toHaveBeenCalledWith('a');
    componente.cerrarAviso();
    expect(componente.avisoAbierto()).toBeNull();
  });

  it('marcar como no leída llama al api con isRead falso y actualiza el almacén', async () => {
    const marcar = vi.fn(() => of(undefined));
    const { componente, marcarNoLeida } = montar(true, marcar);
    await componente.marcarNoLeida('b');
    expect(marcar).toHaveBeenCalledWith('b', false);
    expect(marcarNoLeida).toHaveBeenCalledWith('b');
  });

  it('sin permiso no marca como no leída', async () => {
    const marcar = vi.fn(() => of(undefined));
    const { componente, marcarNoLeida } = montar(false, marcar);
    await componente.marcarNoLeida('b');
    expect(marcar).not.toHaveBeenCalled();
    expect(marcarNoLeida).not.toHaveBeenCalled();
  });
});
