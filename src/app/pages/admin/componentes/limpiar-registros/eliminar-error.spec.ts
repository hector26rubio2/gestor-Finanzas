import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ApiClientError } from '@core/api';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES } from '@core/state';
import { EliminarErrorComponent } from './eliminar-error';
import { LimpiezaRegistrosApi } from './limpieza-registros.api';

describe('eliminación de un incidente', () => {
  function montar() {
    const permiso = signal(true);
    const api = { eliminarError: vi.fn().mockResolvedValue(undefined) };
    TestBed.configureTestingModule({
      providers: [
        { provide: LimpiezaRegistrosApi, useValue: api },
        { provide: AppStore, useValue: { toast: signal('') } },
        { provide: CAPABILITIES, useValue: { allows: () => permiso() } },
        { provide: I18nService, useValue: { t: (s: string) => s } },
      ],
    });
    const fixture = TestBed.createComponent(EliminarErrorComponent);
    const error = (id: string, organizationId: string | null) =>
      ({ id, organizationId, title: 'Incidente sintético' }) as ApiClientError;
    fixture.componentRef.setInput('error', error('id-1', 'org-1'));
    return { cmp: fixture.componentInstance, fixture, error, api, permiso };
  }

  it('no borra sin confirmación y confirma el incidente abierto, no la selección siguiente', async () => {
    const { cmp, fixture, error, api } = montar();
    await cmp.borrar();
    expect(api.eliminarError).not.toHaveBeenCalled();
    cmp.pedir();
    fixture.componentRef.setInput('error', error('id-2', 'org-2'));
    await cmp.borrar();
    expect(api.eliminarError).toHaveBeenCalledExactlyOnceWith('id-1', 'org-1');
  });

  it('no actúa sin organización ni si se pierde el permiso antes de confirmar', async () => {
    const { cmp, fixture, error, api, permiso } = montar();
    fixture.componentRef.setInput('error', error('id-2', null));
    cmp.pedir();
    await cmp.borrar();
    fixture.componentRef.setInput('error', error('id-1', 'org-1'));
    cmp.pedir();
    permiso.set(false);
    await cmp.borrar();
    expect(api.eliminarError).not.toHaveBeenCalled();
  });
});
