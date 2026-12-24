import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { HlmToaster } from './hlm-toaster';

function crear() {
  const fixture = TestBed.createComponent(HlmToaster);
  fixture.componentRef.setInput('closeButton', true);
  fixture.detectChanges();
  return fixture.componentInstance as unknown as {
    userStyle: () => Record<string, string>;
    _computedToastOptions: () => { classes: Record<string, string> };
  };
}

describe('avisos', () => {
  it('invierten los colores del tema para destacar en claro y oscuro', () => {
    const estilo = crear().userStyle();
    expect(estilo['--normal-bg']).toBe('var(--text)');
    expect(estilo['--normal-text']).toBe('var(--surface)');
    expect(estilo['--normal-border']).toBe('var(--text)');
  });

  it('el botón de cerrar va dentro del aviso, a la derecha y sin círculo flotante', () => {
    const clases = crear()._computedToastOptions().classes;
    expect(clases['toast']).toContain('rounded-card!');
    expect(clases['toast']).toContain('pe-12!');
    expect(clases['closeButton']).toContain('end-2!');
    expect(clases['closeButton']).toContain('start-auto!');
    expect(clases['closeButton']).toContain('bg-transparent!');
  });
});
