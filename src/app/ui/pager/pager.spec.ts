import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PagerComponent } from './pager';

describe('PagerComponent', () => {
  it('los botones miden 44 px en móvil', () => {
    const fixture = TestBed.createComponent(PagerComponent);
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('size', 10);
    fixture.componentRef.setInput('total', 100);
    fixture.detectChanges();
    const botones = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(botones.length).toBeGreaterThan(3);
    botones.forEach((boton) => {
      expect(boton.className).toContain('max-[599px]:min-h-11');
      expect(boton.className).toContain('max-[599px]:min-w-11');
    });
  });
});
