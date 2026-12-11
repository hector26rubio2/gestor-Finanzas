import { Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Dispositivo, Pantalla, TamanoDePantalla } from '@ui/pantalla';
import { PreferencesFachada } from './preferences-fachada';
import { PreferencesTabComponent } from './preferences-tab';

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo) {
  const montado = pruebaRender(PreferencesTabComponent, {
    session: sesionDe().conCapacidad(P.preferencias.editar, P.preferencias.tema.editar),
    providers: [
      provideRouter([]) as unknown as Provider,
      { provide: Pantalla, useValue: { tamano: signal(tamano), dispositivo: signal(dispositivo) } },
    ],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Preferencias por dispositivo', () => {
  it('móvil: perfil, filas de ajustes con icono, tema en tres botones y secciones en lista', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('preferencias-movil')).toBe(true);
    expect(hay('perfil-de-usuario')).toBe(true);
    expect(hay('ajustes-rapidos')).toBe(true);
    expect(raiz.querySelectorAll('[data-tour="preferencias-modo"] button').length).toBe(3);
    expect(raiz.querySelectorAll('[data-slot="lista-de-secciones"] li').length).toBeGreaterThanOrEqual(5);
    expect(hay('detalle-de-seccion')).toBe(false);
    expect(hay('preferencias-escritorio')).toBe(false);
  });

  it('móvil: tocar una sección abre su detalle en hoja', async () => {
    const { raiz, fixture } = await montar('compacto', 'movil');
    const fachada = fixture.debugElement.injector.get(PreferencesFachada);

    (raiz.querySelector('[data-slot="lista-de-secciones"] button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fachada.detalleAbierto()).toBe(true);
    expect(fachada.seccion()).toBe('appearance');
  });

  it('tableta: secciones a la izquierda y ajustes de la sección a la derecha', async () => {
    const { hay } = await montar('medio', 'tableta');

    expect(hay('preferencias-tableta')).toBe(true);
    expect(hay('lista-de-secciones')).toBe(true);
    expect(hay('detalle-de-seccion')).toBe(true);
    expect(hay('ajuste-de-temas')).toBe(true);
    expect(hay('vista-previa-del-tema')).toBe(false);
  });

  it('escritorio: navegación, formulario y vista previa del tema a la derecha', async () => {
    const { hay, raiz } = await montar('expandido', 'escritorio');

    expect(hay('preferencias-escritorio')).toBe(true);
    expect(hay('lista-de-secciones')).toBe(true);
    expect(hay('ajuste-de-idioma-y-fuente')).toBe(true);
    expect(hay('vista-previa-del-tema')).toBe(true);
    expect(raiz.querySelector('fin-theme-preview')).not.toBeNull();
  });

  it('ultrawide: secciones, ajustes y estudio de temas en vivo a la vez', async () => {
    const { hay, raiz } = await montar('ultra', 'ultra');

    expect(hay('preferencias-ultra')).toBe(true);
    expect(hay('detalle-de-seccion')).toBe(true);
    expect(hay('estudio-en-vivo')).toBe(true);
    expect(raiz.querySelector('fin-theme-studio')).not.toBeNull();
  });
});
