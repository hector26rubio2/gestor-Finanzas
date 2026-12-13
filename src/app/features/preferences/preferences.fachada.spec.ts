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

  it('la sección de estudio se muestra como apariencia en ultrawide', () => {
    const fachada = montar();
    fachada.seccion.set('studio');
    expect(fachada.seccionVisibleEnUltra()).toBe('appearance');
    fachada.seccion.set('data');
    expect(fachada.seccionVisibleEnUltra()).toBe('data');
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
