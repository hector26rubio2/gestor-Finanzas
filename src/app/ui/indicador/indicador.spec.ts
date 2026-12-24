import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { IndicadorComponent } from './indicador';

function montar(entradas: Record<string, unknown> = {}) {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(IndicadorComponent);
  const base = { etiqueta: 'Ingresos', valor: 'COP 7.200.000', icono: 'arrowDown', ...entradas };
  for (const [clave, valor] of Object.entries(base)) fixture.componentRef.setInput(clave, valor);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('indicador', () => {
  it('muestra etiqueta, cifra y la pastilla del tono', () => {
    const raiz = montar({ tono: 'exito' });
    expect(raiz.textContent).toContain('Ingresos');
    expect(raiz.querySelector('[data-slot=cifra-del-indicador]')?.textContent?.trim()).toBe('COP 7.200.000');
    expect(raiz.querySelector('span.text-success')).not.toBeNull();
  });

  it('sin serie no dibuja minigráfica', () => {
    expect(montar().querySelector('[data-slot=minigrafica]')).toBeNull();
  });

  it('con serie dibuja la minigráfica oculta para lectores de pantalla', () => {
    const grafica = montar({ serie: [1, 3, 2, 5] }).querySelector('[data-slot=minigrafica]');
    expect(grafica).not.toBeNull();
    expect(grafica?.getAttribute('aria-hidden')).toBe('true');
    expect(grafica?.querySelectorAll('path')).toHaveLength(2);
  });

  it('con una sola muestra no dibuja minigráfica', () => {
    expect(montar({ serie: [4] }).querySelector('[data-slot=minigrafica]')).toBeNull();
  });

  it('la disposición apilada muestra la etiqueta junto a la pastilla', () => {
    const raiz = montar({ disposicion: 'apilada' });
    expect(raiz.getAttribute('data-disposicion')).toBe('apilada');
    expect(raiz.querySelector('span.size-8')).not.toBeNull();
  });

  it('muestra la variación con flecha, signo implícito y color según sea buena o mala', () => {
    const buena = montar({ variacion: 12.4, subirEsBueno: true, comparacion: 'vs periodo anterior' });
    const texto = buena.querySelector('[data-slot=variacion-del-indicador]')!;
    expect(texto.textContent).toContain('▲');
    expect(texto.textContent).toContain('12 %');
    expect(texto.className).toContain('text-success');
    const mala = montar({ variacion: 8, subirEsBueno: false });
    expect(mala.querySelector('[data-slot=variacion-del-indicador]')?.className).toContain('text-destructive');
  });

  it.each([
    ['exito', 'bg-success-soft'],
    ['peligro', 'bg-danger-soft'],
    ['aviso', 'bg-warning-soft'],
    ['acento', 'bg-accent'],
  ] as const)('apilada con tono %s tinta la tarjeta con %s y sin borde', (tono, clase) => {
    const raiz = montar({ disposicion: 'apilada', tono });
    expect(raiz.className).toContain(clase);
    expect(raiz.className).not.toContain('border');
  });

  it('horizontal conserva la tarjeta con borde', () => {
    const raiz = montar({ tono: 'exito' });
    expect(raiz.className).toContain('border-border');
    expect(raiz.className).toContain('bg-card');
  });

  it('sin variación muestra la pista', () => {
    expect(montar({ pista: 'Este mes' }).textContent).toContain('Este mes');
    expect(montar({ pista: 'Este mes' }).querySelector('[data-slot=variacion-del-indicador]')).toBeNull();
  });
  it('la pista apilada usa contraste de primer plano sobre fondo tintado y mantiene muted en horizontal', () => {
    const apilada = montar({ disposicion: 'apilada', pista: 'Personas registradas' });
    const pistaApilada = apilada.querySelector('[data-slot=pista-del-indicador]')!;
    expect(pistaApilada.classList.contains('text-foreground')).toBe(true);
    expect(pistaApilada.classList.contains('text-muted-foreground')).toBe(false);
    const horizontal = montar({ pista: 'Personas registradas' });
    expect(
      horizontal.querySelector('[data-slot=pista-del-indicador]')!.classList.contains('text-muted-foreground'),
    ).toBe(true);
  });
  it('la etiqueta compacta usa contraste de primer plano solo sobre fondo tintado', () => {
    const apilada = montar({ disposicion: 'apilada', compacto: true });
    expect(apilada.querySelector('[data-slot=etiqueta-del-indicador]')!.classList.contains('text-foreground')).toBe(
      true,
    );
    const horizontal = montar({ compacto: true });
    expect(
      horizontal.querySelector('[data-slot=etiqueta-del-indicador]')!.classList.contains('text-muted-foreground'),
    ).toBe(true);
  });
});
