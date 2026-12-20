import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AppStore, CAPABILITIES } from '@core/state';
import { I18nService } from '@core/i18n';
import { AdminStore } from '@pages/admin/admin.store';
import { EliminarAuditoriaComponent } from './eliminar-auditoria';
import { LimpiezaRegistrosApi } from './limpieza-registros.api';
import { rangoDeAuditoria } from './rango-de-auditoria';

describe('eliminación de auditoría', () => {
  const a = { id: 'org-a', name: 'Organización A' };
  const b = { id: 'org-b', name: 'Organización B' };
  const desde = '2026-12-01T09:00';
  const hasta = '2026-12-03T09:00';

  function montar() {
    const permiso = signal(true);
    const org = signal(a);
    const api = {
      previsualizar: vi.fn().mockResolvedValue({ count: 7 }),
      eliminarAuditoria: vi.fn().mockResolvedValue({ deleted: 7 }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: CAPABILITIES, useValue: { allows: () => permiso() } },
        { provide: AdminStore, useValue: { organizacionActual: org } },
        { provide: AppStore, useValue: { toast: signal('') } },
        { provide: I18nService, useValue: { t: (s: string) => s } },
        { provide: LimpiezaRegistrosApi, useValue: api },
      ],
    });
    const cmp = TestBed.createComponent(EliminarAuditoriaComponent).componentInstance;
    cmp.abrir();
    cmp.desde.set(desde);
    cmp.hasta.set(hasta);
    return { cmp, org, permiso, api };
  }

  it('no borra sin vista previa y fija exactamente la organización y el conteo mostrados', async () => {
    const { cmp, org, api } = montar();
    await cmp.borrar();
    expect(api.eliminarAuditoria).not.toHaveBeenCalled();
    await cmp.consultar();
    org.set(b);
    expect(cmp.abierto()?.name).toBe(a.name);
    await cmp.borrar();
    expect(api.eliminarAuditoria).toHaveBeenCalledExactlyOnceWith(rangoDeAuditoria(a.id, desde, hasta), 7);
  });

  it('obliga a volver a consultar si cambió una fecha o ya no hay permiso', async () => {
    const { cmp, permiso, api } = montar();
    await cmp.consultar();
    cmp.hasta.set('2026-12-04T09:00');
    await cmp.borrar();
    expect(api.eliminarAuditoria).not.toHaveBeenCalled();
    await cmp.consultar();
    permiso.set(false);
    await cmp.borrar();
    expect(api.eliminarAuditoria).not.toHaveBeenCalled();
  });

  it('si falla la confirmación no reintenta a ciegas y descarta la vista previa', async () => {
    const { cmp, api } = montar();
    api.eliminarAuditoria.mockRejectedValueOnce(new Error('stale'));
    await cmp.consultar();
    await cmp.borrar();
    expect(cmp.preview()).toBeNull();
    expect(cmp.mensaje()).toBeTruthy();
    await cmp.borrar();
    expect(api.eliminarAuditoria).toHaveBeenCalledTimes(1);
  });

  it('rechaza rango vacío, invertido, demasiado largo o sin organización', () => {
    expect(rangoDeAuditoria(a.id, '', hasta)).toBeNull();
    expect(rangoDeAuditoria(a.id, hasta, desde)).toBeNull();
    expect(rangoDeAuditoria(a.id, desde, '2028-01-01T00:00')).toBeNull();
    expect(rangoDeAuditoria('', desde, hasta)).toBeNull();
  });
});
