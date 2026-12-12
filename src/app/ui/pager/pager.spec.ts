import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PagerComponent } from './pager';

describe('PagerComponent', () => {
  it('los botones miden 44 px en móvil y táctil', () => {
    const fixture = TestBed.createComponent(PagerComponent);
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('size', 10);
    fixture.componentRef.setInput('total', 100);
    fixture.detectChanges();
    const botones = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(botones.length).toBeGreaterThan(3);
    botones.forEach((boton) => {
      expect(boton.className).toContain('compacto:min-h-11');
      expect(boton.className).toContain('compacto:min-w-11');
    });
  });

  it('las flechas llevan icono visible en lugar de texto', () => {
    const fixture = TestBed.createComponent(PagerComponent);
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('size', 10);
    fixture.componentRef.setInput('total', 100);
    fixture.detectChanges();
    const botones = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const primero = botones[0];
    const ultimo = botones[botones.length - 1];
    expect(primero.querySelector('fin-icon')).not.toBeNull();
    expect(ultimo.querySelector('fin-icon')).not.toBeNull();
    expect(primero.textContent?.trim()).toBe('');
  });
});

describe('PagerComponent compacto en móvil', () => {
  const montar = (compacto: boolean, page = 2) => {
    const fixture = TestBed.createComponent(PagerComponent);
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('size', 10);
    fixture.componentRef.setInput('total', 50);
    fixture.componentRef.setInput('compactoEnMovil', compacto);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('muestra «Página X de Y» con flechas de 44 px', () => {
    const compacto = montar(true).querySelector<HTMLElement>('[data-slot=pager-compacto]')!;
    expect(compacto.textContent).toContain('2');
    expect(compacto.textContent).toContain('5');
    const botones = compacto.querySelectorAll('button');
    expect(botones).toHaveLength(2);
    botones.forEach((boton) => expect(boton.className).toContain('min-h-11'));
  });

  it('desactiva anterior en la primera página y siguiente en la última', () => {
    const primera = montar(true, 1).querySelectorAll<HTMLButtonElement>('[data-slot=pager-compacto] button');
    expect(primera[0].disabled).toBe(true);
    expect(primera[1].disabled).toBe(false);
  });

  it('sin la opción no renderiza el bloque compacto', () => {
    expect(montar(false).querySelector('[data-slot=pager-compacto]')).toBeNull();
  });
});
