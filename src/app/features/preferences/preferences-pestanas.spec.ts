import type { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { PreferencesTabComponent } from './preferences-tab';

describe('Preferencias: la tira de secciones', () => {
  it('solo desplaza en horizontal y deja sitio al subrayado de la pestaña activa', () => {
    const { fixture, cambios } = pruebaRender(PreferencesTabComponent, {
      providers: [provideRouter([]) as unknown as Provider],
    });
    cambios();
    const tira = (fixture.nativeElement as HTMLElement).querySelector('[data-tour=preferencias-secciones]')!;
    const clases = [...tira.classList];

    expect(clases).toContain('overflow-x-auto');
    expect(clases).toContain('overflow-y-hidden');
    expect(clases).toContain('group-data-horizontal/tabs:h-auto');
    expect(clases).not.toContain('group-data-horizontal/tabs:h-9');
    expect(clases).toContain('pb-1.5');
  });
});
