import { TestBed } from '@angular/core/testing';
import { type Observable, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo/permissions';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { CAPABILITIES } from '@core/state/store';
import { AdministrationApi } from './administration.api';

function montar(permisos: readonly string[]) {
  TestBed.resetTestingModule();
  const request = vi.fn<(peticion: { path: string }) => Observable<null>>(() => of(null));
  TestBed.configureTestingModule({
    providers: [
      { provide: API_TRANSPORT, useValue: { request } },
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      { provide: CAPABILITIES, useValue: { allows: (code: string) => permisos.includes(code) } },
    ],
  });
  return { api: TestBed.inject(AdministrationApi), request };
}

describe('AdministrationApi: ámbito de administración', () => {
  it('usa la API de organización en las siete vistas y también al guardar un rol', () => {
    const { api, request } = montar([P.administracion.organizacion.gestionar]);
    api.adminUsers();
    api.adminRoles();
    api.adminOrganizations();
    api.superAdminPermissions();
    api.adminFeatureFlags();
    api.superAdminAudit();
    api.adminErrors();
    api.saveAdminRole('id', { name: 'Colaborador', description: '', capabilities: [], permissions: [] });
    expect(request.mock.calls.map(([peticion]) => (peticion as { path: string }).path)).toEqual(
      ['users', 'roles', 'organizations', 'permissions', 'feature-flags', 'audit', 'errors', 'roles/id'].map(
        (ruta) => '/api/v1/organization/administration/' + ruta,
      ),
    );
    expect(api.screenshotUrl('error')).toBe(
      'https://api.example.test/api/v1/organization/administration/errors/error/screenshot',
    );
  });

  it('mantiene consultas por acción dentro del ámbito local y no usa catálogo global para invitar', () => {
    const { api, request } = montar([P.administracion.roles.delegar.invitaciones]);
    api.adminOrganizations();
    api.invitableOrganizationRoles();
    api.inviteFromOrganizationConsole({ email: 'a@example.test', roleIds: ['lector'] });
    expect(request.mock.calls.map(([peticion]) => peticion.path)).toEqual([
      '/api/v1/organization/administration/organizations',
      '/api/v1/organization/administration/invitations/roles',
      '/api/v1/organization/administration/invitations',
    ]);
  });

  it('reserva la API global a la sesión de superadministración', () => {
    const { api, request } = montar(['superadmin']);
    api.adminRoles();
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ path: '/api/v1/superadmin/roles' }));
  });

  it('una concesión heredada de plataforma no cambia el ámbito de un administrador local', () => {
    const { api, request } = montar([P.administracion.organizacion.gestionar, P.administracion.plataforma.acceder]);
    api.adminRoles();
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ path: '/api/v1/organization/administration/roles' }),
    );
  });
});
