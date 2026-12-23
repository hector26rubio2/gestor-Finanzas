import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AdministrationApi } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { UiSelectComponent } from '@ui/select';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { InvitationsTabComponent } from './invitations-tab';

function montar(permiso: string = P.administracion.roles.delegar.invitaciones) {
  const api = {
    invitableOrganizationRoles: vi.fn(() => of([{ id: 'lector', name: 'Lector' }])),
    inviteFromOrganizationConsole: vi.fn(() => of({ email: 'invitado@example.test' })),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: AdministrationApi, useValue: api },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.organization.set({ id: 'organizacion-a', name: 'A' });
  store.user.set({ ...USUARIO_DE_PRUEBA, capabilities: [permiso] });
  const fixture = TestBed.createComponent(InvitationsTabComponent);
  fixture.detectChanges();
  return { api, store, fixture };
}

describe('Invitación de organización delegada', () => {
  it('consulta solo roles invitables, exige selección y confirma envío', async () => {
    const { api, fixture } = montar();
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector<HTMLInputElement>('input[name=email]')!;
    input.value = 'invitado@example.test';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const boton = root.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(boton.disabled).toBe(true);
    const selector = fixture.debugElement.query(By.directive(UiSelectComponent)).componentInstance as UiSelectComponent;
    selector.choose('lector');
    fixture.detectChanges();
    expect(boton.disabled).toBe(false);
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.invitableOrganizationRoles).toHaveBeenCalledTimes(1);
    expect(api.inviteFromOrganizationConsole).toHaveBeenCalledWith({
      email: 'invitado@example.test',
      displayName: undefined,
      roleIds: ['lector'],
    });
    expect(boton.disabled).toBe(true);
    expect(root.querySelector('[role=status]')?.textContent).toContain('invitado@example.test');
  });
  it('no consulta roles cuando solo se delega auditoría', async () => {
    const { api, fixture } = montar(P.administracion.roles.delegar.auditoria);
    await fixture.whenStable();
    expect(api.invitableOrganizationRoles).not.toHaveBeenCalled();
    expect(api.inviteFromOrganizationConsole).not.toHaveBeenCalled();
  });
});
