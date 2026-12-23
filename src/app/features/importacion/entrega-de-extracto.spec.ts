import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { P } from '@core/modelo/permissions';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state/store';
import type { Lote } from './borrador';
import { EntregaDeExtracto } from './entrega-de-extracto';

describe('entrega de un extracto a la Carga', () => {
  const todos = [P.movimientos.crear, P.importacion.ver, P.importacion.archivos, P.importacion.previsualizar];
  const lote: Lote = { modo: 'archivo', datos: { schemaVersion: 1, movements: [] } };
  const permisos = signal<readonly string[]>(todos);
  const activa = signal(true);
  const user = signal({ id: 'u1' });

  beforeEach(() => {
    permisos.set(todos);
    activa.set(true);
    user.set({ id: 'u1' });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: AppStore, useValue: { user, organization: signal(null) } },
        { provide: CAPABILITIES, useValue: { allows: (permiso: string) => permisos().includes(permiso) } },
        { provide: FEATURES, useValue: { enabled: () => activa() } },
      ],
    });
  });

  it('exige la bandera y los cuatro permisos', () => {
    const entrega = TestBed.inject(EntregaDeExtracto);
    expect(entrega.disponible()).toBe(true);
    for (const faltante of todos) {
      permisos.set(todos.filter((permiso) => permiso !== faltante));
      expect(entrega.disponible()).toBe(false);
    }
    permisos.set(todos);
    activa.set(false);
    expect(entrega.disponible()).toBe(false);
  });

  it('entrega el lote una sola vez', () => {
    const entrega = TestBed.inject(EntregaDeExtracto);
    entrega.entregar(lote);
    expect(entrega.recoger()).toBe(lote);
    expect(entrega.recoger()).toBeNull();
  });

  it('descarta el lote si cambia la sesión', () => {
    const entrega = TestBed.inject(EntregaDeExtracto);
    entrega.entregar(lote);
    user.set({ id: 'u2' });
    expect(entrega.recoger()).toBeNull();
  });
});
