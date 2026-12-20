import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { ApiAdminFeatureFlag } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { CAPABILITIES } from '@core/state';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { FlagsFachada } from './flags.fachada';

const fila = (
  key: string,
  isEnabled: boolean,
  organizationId: string | null = null,
  userId: string | null = null,
): ApiAdminFeatureFlag => ({ key, isEnabled, organizationId, userId, updatedAt: '2026-12-01T00:00:00Z' });

describe('ámbitos de funcionalidades en Administración', () => {
  it('distingue global apagada y reglas individuales en solo la organización elegida', () => {
    const flags = signal([
      fila('dashboard', false),
      fila('reports', true),
      fila('dashboard', false, 'alfa', 'persona1'),
      fila('dashboard', true, 'beta', 'persona2'),
      fila('reports', false, null, 'global-persona'),
      fila('reports', false, 'beta', 'persona3'),
    ]);
    const org = signal('alfa');
    const cargarBanderasDe = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        FlagsFachada,
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: CAPABILITIES, useValue: { allows: () => false } },
        {
          provide: AdminStore,
          useValue: {
            loading: signal(false),
            organizacionId: org,
            organizacionActual: computed(() => ({ id: org() })),
            organizationOptions: () => [],
            organizations: () => [],
          },
        },
        {
          provide: AdminFlagsStore,
          useValue: {
            flags,
            platformFlags: computed(() => flags().filter((bandera) => !bandera.organizationId && !bandera.userId)),
            cargarBanderasDe,
            organizationFlagsOf: () => [],
            flagValue: (clave: string) => clave === 'reports',
            globalFlagValue: (clave: string) => clave === 'reports',
          },
        },
      ],
    });
    const f = TestBed.inject(FlagsFachada);
    f.filtrarPorAlcance('global-off');
    expect(f.rows().map((bandera) => bandera.key)).toEqual(['dashboard']);
    f.filtrarPorAlcance('org-on');
    expect(f.rows().map((bandera) => bandera.key)).toEqual(['reports']);
    f.pagina.set(4);
    f.filtrarPorAlcance('user');
    expect(f.pagina()).toBe(1);
    expect(f.rows().map((bandera) => bandera.key)).toEqual(['dashboard']);
    f.banderaEnRevision.set('dashboard');
    expect(f.estadoPersonalizado()).toBe(1);
    expect(f.canEdit()).toBe(false);
    org.set('beta');
    expect(
      f
        .rows()
        .map((bandera) => bandera.key)
        .sort(),
    ).toEqual(['dashboard', 'reports']);
    expect(f.estadoPersonalizado()).toBe(1);
    f.banderaEnRevision.set('reports');
    expect(f.estadoPersonalizado()).toBe(1);
  });
});
