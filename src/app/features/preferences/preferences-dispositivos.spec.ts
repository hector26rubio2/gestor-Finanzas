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
    const filas = [...raiz.querySelectorAll('[data-slot="fila-de-ajuste"]')].map((fila) =>
      fila.textContent?.replace(/\s+/g, ' ').trim(),
    );
    for (const esperada of [
      /^Tema ?Igual/,
      /^Idioma ?Español/,
      /^Moneda ?[A-Z]{3}/,
      /^Tipografía ?Public/,
      /^Densidad ?Cómoda/,
    ])
      expect(filas.some((fila) => esperada.test(fila ?? ''))).toBe(true);
    expect([...raiz.querySelectorAll('section > h2')].map((h) => h.textContent?.trim())).toEqual([
      'Personalización',
      'Cuenta',
      'Datos y ayuda',
    ]);
    expect(hay('cerrar-sesion')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="lista-de-secciones"] li').length).toBeGreaterThanOrEqual(3);
    expect(raiz.querySelector('[data-tour="preferencias-modo"]')).toBeNull();
    expect(hay('detalle-de-seccion')).toBe(false);
    expect(hay('preferencias-escritorio')).toBe(false);
  });

  it('móvil: los ajustes tienen nombre accesible usando etiqueta y valor visibles', async () => {
    const { raiz } = await montar('compacto', 'movil');
    const filas = [...raiz.querySelectorAll<HTMLButtonElement>('app-fila-de-ajuste button')];
    expect(filas.length).toBeGreaterThanOrEqual(5);
    const ids = new Set<string>();
    for (const boton of filas) {
      const etiqueta = boton.querySelector<HTMLElement>('[data-slot=etiqueta-ajuste]')!;
      const valor = boton.querySelector<HTMLElement>('[data-slot=valor-ajuste]');
      expect(etiqueta.textContent?.trim()).toBeTruthy();
      const referencias = (boton.getAttribute('aria-labelledby') ?? '').split(' ');
      expect(referencias).toEqual(valor?.textContent?.trim() ? [etiqueta.id, valor.id] : [etiqueta.id]);
      expect(boton.hasAttribute('aria-label')).toBe(false);
      expect(boton.textContent?.trim()).toBe(
        [etiqueta.textContent?.trim(), valor?.textContent?.trim()].filter(Boolean).join(' '),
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

    (raiz.querySelector('section:last-of-type [data-slot="fila-de-ajuste"] button') as HTMLButtonElement).click();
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

  it.each([
    ['amplio', 'tableta'],
    ['expandido', 'escritorio'],
  ] as const)('%s: secciones a la izquierda, apariencia y vista previa a la vez', async (clase, dispositivo) => {
    const { hay, raiz, cambios } = await montar(clase, dispositivo);

    expect(hay(`preferencias-${dispositivo}`)).toBe(true);
    expect(hay('perfil-de-usuario')).toBe(true);
    expect(hay('cerrar-sesion')).toBe(true);
    expect(hay('ajuste-de-apariencia')).toBe(true);
    expect(raiz.querySelector('fin-theme-preview')).not.toBeNull();
    expect(hay('estudio-en-vivo')).toBe(false);
    (raiz.querySelector('[data-slot="crear-mi-tema"]') as HTMLButtonElement).click();
    cambios();
    expect(hay('estudio-en-vivo')).toBe(true);
    const secciones = raiz.querySelectorAll<HTMLButtonElement>('[data-slot="seccion-de-preferencias"]');
    secciones[secciones.length - 1].click();
    cambios();
    expect(hay('estudio-en-vivo')).toBe(false);
    expect(hay('detalle-de-seccion')).toBe(true);
  });

  it.each([
    ['amplio', 'tableta', false],
    ['expandido', 'escritorio', true],
    ['ultra', 'ultra', true],
  ] as const)('%s (%s): el tutorial muestra catálogo y detalle a la vez: %s', async (clase, dispositivo, amplio) => {
    const { raiz, cambios } = await montar(clase, dispositivo);

    [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="seccion-de-preferencias"]')]
      .find((boton) => boton.textContent?.includes('Tutorial'))!
      .click();
    cambios();
    expect(raiz.querySelector('[data-slot="seccion-de-tutorial"]')).not.toBeNull();
    expect(raiz.querySelector('[data-testid="detalle-amplio-de-tutorial"]') !== null).toBe(amplio);
  });

  it('tableta vertical: las secciones son iconos con nombre accesible y sin hojas', async () => {
    const { hay, raiz, cambios } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-orientacion="vertical"]')).not.toBeNull();
    expect(hay('perfil-de-usuario')).toBe(false);
    const botones = [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="seccion-de-preferencias"]')];
    expect(botones.length).toBeGreaterThanOrEqual(5);
    expect(botones.every((boton) => !!boton.getAttribute('aria-label'))).toBe(true);
    botones.at(-1)!.click();
    cambios();
    expect(hay('ajuste-de-apariencia')).toBe(false);
    expect(hay('detalle-de-seccion')).toBe(true);
    expect(document.body.querySelector('[data-slot="hoja-contenido"]')).toBeNull();
  });

  it('ultrawide: secciones, apariencia, tema propio y vista previa a la vez', async () => {
    const { hay, raiz } = await montar('ultra', 'ultra');

    expect(hay('preferencias-ultra')).toBe(true);
    expect(hay('ajuste-de-apariencia')).toBe(true);
    expect(hay('estudio-en-vivo')).toBe(true);
    expect(raiz.querySelectorAll('fin-theme-preview')).toHaveLength(1);
    expect(hay('crear-mi-tema')).toBe(false);
  });
});
