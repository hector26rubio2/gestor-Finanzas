import { Provider, signal } from '@angular/core';
import { DeferBlockState } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Dispositivo, Pantalla, TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { PreferencesFachada } from './preferences.fachada';
import { PreferencesTabComponent } from './preferences-tab';

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo) {
  const montado = pruebaRender(PreferencesTabComponent, {
    session: sesionDe().conCapacidad(P.preferencias.editar, P.preferencias.tema.editar),
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(tamano),
          dispositivo: signal(dispositivo),
          orientacion: signal(orientacionDe(tamano, false)),
        },
      },
    ],
  });
  montado.cambios();
  for (const bloque of await montado.fixture.getDeferBlocks()) await bloque.render(DeferBlockState.Complete);
  await montado.estable();
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Preferencias por dispositivo', () => {
  it('móvil: perfil, grupos rotulados, filas de personalización con valor y secciones en lista', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('preferencias-movil')).toBe(true);
    expect(hay('perfil-de-usuario')).toBe(true);
    const filas = [...raiz.querySelectorAll('[data-slot="ajustes-rapidos"] [data-slot="fila-de-ajuste"]')];
    expect(filas.map((fila) => fila.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      expect.stringMatching(/^Tema Igual/),
      expect.stringMatching(/^Idioma Español/),
      expect.stringMatching(/^Moneda [A-Z]{3}/),
      expect.stringMatching(/^Tipografía Public Sans/),
      expect.stringMatching(/^Densidad Cómoda/),
    ]);
    expect([...raiz.querySelectorAll('section > h2')].map((h) => h.textContent?.trim())).toEqual([
      'Cuenta',
      'Personalización',
      'Datos y ayuda',
    ]);
    expect(raiz.querySelectorAll('[data-slot="lista-de-secciones"] li').length).toBeGreaterThanOrEqual(3);
    expect(raiz.querySelector('[data-tour="preferencias-modo"]')).toBeNull();
    expect(hay('detalle-de-seccion')).toBe(false);
    expect(hay('preferencias-escritorio')).toBe(false);
  });

  it('móvil: los cinco ajustes tienen nombre accesible usando etiqueta y valor visibles', async () => {
    const { raiz } = await montar('compacto', 'movil');
    const filas = [...raiz.querySelectorAll<HTMLButtonElement>('app-fila-de-ajuste button')];
    expect(filas).toHaveLength(5);
    const ids = new Set<string>();
    for (const boton of filas) {
      const etiqueta = boton.querySelector<HTMLElement>('[data-slot=etiqueta-ajuste]')!;
      const valor = boton.querySelector<HTMLElement>('[data-slot=valor-ajuste]')!;
      expect(etiqueta.textContent?.trim()).toBeTruthy();
      const referencias = (boton.getAttribute('aria-labelledby') ?? '').split(' ');
      expect(referencias).toEqual(valor.textContent?.trim() ? [etiqueta.id, valor.id] : [etiqueta.id]);
      expect(boton.hasAttribute('aria-label')).toBe(false);
      expect(boton.textContent?.trim()).toBe(
        [etiqueta.textContent?.trim(), valor.textContent?.trim()].filter(Boolean).join(' '),
      );
      for (const id of referencias) {
        expect(ids.has(id)).toBe(false);
        ids.add(id);
      }
    }
  });

  it('móvil: tocar una sección abre su detalle en hoja', async () => {
    const { raiz, fixture } = await montar('compacto', 'movil');
    const fachada = fixture.debugElement.injector.get(PreferencesFachada);

    (raiz.querySelector('[data-slot="lista-de-secciones"] button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fachada.detalleAbierto()).toBe(true);
    expect(fachada.seccion()).not.toBe('appearance');
  });

  it('móvil: la fila Tema abre una hoja con el modo, los temas y crear mi tema', async () => {
    const { raiz, fixture } = await montar('compacto', 'movil');

    (raiz.querySelector('[data-tour="preferencias-tema"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const hoja = document.body.querySelector('[data-slot="hoja-de-tema"]')!;
    expect(hoja.querySelectorAll('[data-tour="preferencias-modo"] button').length).toBe(3);
    expect(hoja.querySelectorAll('[data-slot="muestra-de-tema"][role="radio"]').length).toBeGreaterThanOrEqual(5);
    expect(hoja.textContent).toContain('Crear mi tema');
  });

  it('tableta horizontal: riel superior y controles directos sin vista previa en Apariencia', async () => {
    const { hay, raiz } = await montar('amplio', 'tableta');

    expect(hay('preferencias-tableta')).toBe(true);
    expect(hay('preferencias-tableta-secciones')).toBe(true);
    expect(hay('preferencias-tableta-apariencia')).toBe(true);
    expect(hay('pista-riel-tableta')).toBe(true);
    expect(raiz.querySelector('fin-theme-preview')).toBeNull();
    expect(raiz.querySelector('[data-slot="perfil-de-usuario"]')).toBeNull();
    expect(hay('preferencias-movil')).toBe(false);
    expect(document.body.querySelector('[data-slot="hoja-contenido"]')).toBeNull();
  });

  it('tableta vertical: riel visible, sección activa debajo y sin hojas', async () => {
    const { hay, raiz, fixture } = await montar('medio', 'tableta');

    expect(hay('preferencias-tableta')).toBe(true);
    expect(hay('preferencias-movil')).toBe(false);
    expect(raiz.querySelector('[data-orientacion="vertical"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="perfil-de-usuario"]')).toBeNull();
    const botones = raiz.querySelectorAll<HTMLButtonElement>('[data-slot="seccion-de-preferencias"]');
    expect(botones.length).toBeGreaterThanOrEqual(5);
    botones[botones.length - 1].click();
    fixture.detectChanges();
    expect(hay('preferencias-tableta-apariencia')).toBe(false);
    expect(hay('detalle-de-seccion')).toBe(true);
    expect(document.body.querySelector('[data-slot="hoja-contenido"]')).toBeNull();
  });

  it('escritorio comparte el estudio de temas y el catálogo de Ultrawide', async () => {
    const { hay, raiz, cambios } = await montar('expandido', 'escritorio');

    expect(hay('preferencias-escritorio')).toBe(true);
    expect(hay('lista-de-secciones')).toBe(true);
    expect(hay('ajuste-de-idioma-y-fuente')).toBe(true);
    expect(hay('estudio-en-vivo')).toBe(true);
    expect(raiz.querySelector('fin-theme-preview')).not.toBeNull();
    const secciones = raiz.querySelectorAll<HTMLButtonElement>('[data-slot="lista-de-secciones"] button');
    secciones[secciones.length - 1].click();
    cambios();
    expect(hay('estudio-en-vivo')).toBe(false);
  });

  it('ultrawide: secciones, ajustes y estudio de temas en vivo a la vez', async () => {
    const { hay, raiz } = await montar('ultra', 'ultra');

    expect(hay('preferencias-ultra')).toBe(true);
    expect(hay('detalle-de-seccion')).toBe(true);
    expect(hay('estudio-en-vivo')).toBe(true);
    expect(raiz.querySelector('fin-theme-studio')).not.toBeNull();
    const ajustes = raiz.querySelector('[data-slot="apariencia-ajustes"]')!;
    expect(ajustes.children[0].tagName.toLowerCase()).toBe('app-ajuste-de-temas');
    expect(ajustes.children[1].tagName.toLowerCase()).toBe('app-ajuste-de-idioma-y-fuente');
    expect(ajustes.nextElementSibling?.getAttribute('data-slot')).toBe('estudio-en-vivo');
    expect(ajustes.textContent).not.toContain('Crear o editar mi tema');
  });
});
