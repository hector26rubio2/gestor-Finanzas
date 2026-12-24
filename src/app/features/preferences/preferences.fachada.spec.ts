import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { PreferencesFachada } from './preferences.fachada';

function montar() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: {} },
    ],
  });
  return TestBed.runInInjectionContext(() => new PreferencesFachada());
}

describe('PreferencesFachada', () => {
  beforeEach(() => localStorage.clear());

  it('reparte todas las secciones visibles en grupos, sin repetir ni perder ninguna', () => {
    const fachada = montar();
    const enGrupos = fachada.gruposDeSecciones().flatMap((grupo) => grupo.secciones.map((seccion) => seccion.id));
    expect([...enGrupos].sort()).toEqual(
      fachada
        .secciones()
        .map((seccion) => seccion.id)
        .sort(),
    );
  });

  it('abrir una sección muestra su detalle salvo en apariencia', () => {
    const fachada = montar();
    fachada.abrirSeccion('data');
    expect(fachada.detalleVisible()).toBe(true);
    fachada.cambiarDetalle(false);
    expect(fachada.detalleVisible()).toBe(false);
    fachada.abrirSeccion('appearance');
    expect(fachada.detalleVisible()).toBe(false);
    expect(fachada.temaAbierto()).toBe(true);
  });

  it('crear mi tema cierra la hoja y abre el estudio', () => {
    const fachada = montar();
    fachada.hojaDeTema.set(true);
    fachada.crearMiTema();
    expect(fachada.hojaDeTema()).toBe(false);
    expect(fachada.seccion()).toBe('studio');
  });

  it('elegir ajuste cierra la hoja de ajuste abierta', () => {
    const fachada = montar();
    fachada.ajusteAbierto.set('fuente');
    fachada.cambiarAjuste('idioma', false);
    expect(fachada.ajusteAbierto()).toBe('fuente');
    fachada.cambiarAjuste('fuente', false);
    expect(fachada.ajusteAbierto()).toBeNull();
  });

  it('el título de la sección sigue a la sección elegida', () => {
    const fachada = montar();
    fachada.seccion.set('tutorial');
    expect(fachada.tituloDeSeccion()).not.toBe('');
  });
});
