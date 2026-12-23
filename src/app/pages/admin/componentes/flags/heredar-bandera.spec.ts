import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { HeredarBanderaComponent } from './heredar-bandera';

describe('Restaurar valor heredado', () => {
  it('muestra la confirmación y no ejecuta hasta recibir aceptación explícita', async () => {
    const restaurarHerencia = vi.fn(async () => {});
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
        { provide: AdminFlagsStore, useValue: { herenciaDisponible: () => ({ inheritedEnabled: false }) } },
        { provide: AdminCommands, useValue: { restaurarHerencia } },
      ],
    });
    const fixture = TestBed.createComponent(HeredarBanderaComponent);
    fixture.componentRef.setInput('key', 'movements');
    fixture.componentRef.setInput('organizationId', 'o1');
    fixture.componentRef.setInput('organizationName', 'Finanzas');
    fixture.detectChanges();
    const c = fixture.componentInstance;
    c.pedir();
    expect(c.destino()).toMatchObject({ key: 'movements', id: 'o1', expected: false });
    expect(restaurarHerencia).not.toHaveBeenCalled();
    c.destino.set(null); // Cancelación.
    await c.confirmar();
    expect(restaurarHerencia).not.toHaveBeenCalled();
    c.pedir();
    await c.confirmar();
    expect(restaurarHerencia).toHaveBeenCalledExactlyOnceWith('movements', 'o1', false);
  });
});
