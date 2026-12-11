import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AccionDeCabecera, HeaderActionsService, ponerAccionDeCabecera } from './header-actions.service';

describe('acciones del encabezado', () => {
  const servicio = () => TestBed.inject(HeaderActionsService);

  it('marcar todas está deshabilitado sin notificaciones por leer', () => {
    const acciones = servicio();
    acciones.readAll.set(() => undefined);
    acciones.sinLeer.set(0);
    expect(acciones.puedeMarcarTodas()).toBe(false);
  });

  it('se habilita cuando hay notificaciones por leer', () => {
    const acciones = servicio();
    acciones.readAll.set(() => undefined);
    acciones.sinLeer.set(3);
    expect(acciones.puedeMarcarTodas()).toBe(true);
  });

  it('sin acción registrada sigue deshabilitado', () => {
    const acciones = servicio();
    acciones.sinLeer.set(3);
    expect(acciones.puedeMarcarTodas()).toBe(false);
  });

  describe('acción móvil de la vista', () => {
    const nueva: AccionDeCabecera = { icono: 'plus', etiqueta: 'Nueva', ejecutar: () => undefined };
    const visible = signal(true);

    @Component({ selector: 'fin-vista-con-accion', template: '' })
    class VistaConAccion {
      constructor() {
        ponerAccionDeCabecera(() => (visible() ? nueva : null));
      }
    }

    it('la vista registra su acción y la retira al destruirse', () => {
      visible.set(true);
      const fixture = TestBed.createComponent(VistaConAccion);
      fixture.detectChanges();
      expect(servicio().accionMovil()).toBe(nueva);
      fixture.destroy();
      expect(servicio().accionMovil()).toBeNull();
    });

    it('sin permiso la vista no registra acción', () => {
      visible.set(false);
      const fixture = TestBed.createComponent(VistaConAccion);
      fixture.detectChanges();
      expect(servicio().accionMovil()).toBeNull();
      fixture.destroy();
    });
  });
});
