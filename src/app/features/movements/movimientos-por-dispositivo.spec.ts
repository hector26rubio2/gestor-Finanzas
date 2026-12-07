import { describe, expect, it } from 'vitest';
import { montarMovimientos } from './montaje-de-prueba';

describe('Movimientos según el dispositivo', () => {
  it('móvil: búsqueda, selector de periodo, chips, resumen compacto y lista por día sin tabla', async () => {
    const { raiz } = await montarMovimientos('compacto');
    expect(raiz.querySelector('[data-slot="movimientos-movil"]')).not.toBeNull();
    expect(raiz.querySelector('[role="search"] input')).not.toBeNull();
    expect(raiz.querySelectorAll('fin-selector-periodo').length).toBe(1);
    expect(raiz.querySelector('[data-slot="chips-de-periodo"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="chips-de-categoria"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="resumen-movil"]')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="grupo-de-dia"]').length).toBe(2);
    expect(raiz.querySelectorAll('fin-fila-movimiento').length).toBe(3);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('los días van en una sola tarjeta con separadores, no una tarjeta por día', async () => {
    const { raiz } = await montarMovimientos('compacto');
    const tarjetas = raiz.querySelectorAll('[data-slot="lista-por-dia"] .rounded-card');
    expect(tarjetas.length).toBe(1);
    expect(tarjetas[0].querySelectorAll('[data-slot="grupo-de-dia"]').length).toBe(2);
    const resumen = raiz.querySelector('[data-slot="resumen-del-periodo"]');
    expect(resumen?.querySelector('.bg-success-soft, .bg-danger-soft')).toBeFalsy();
  });

  it('móvil: el chip de categoría deja solo esa categoría', async () => {
    const { raiz, cambios } = await montarMovimientos('compacto');
    const chips = [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="chips-de-categoria"] button')];
    chips.find((chip) => chip.textContent?.trim() === 'Sueldo')?.click();
    cambios();
    expect(raiz.querySelectorAll('fin-fila-movimiento').length).toBe(1);
  });

  it('móvil: el botón de filtros abre la hoja con filtros, importar y exportar', async () => {
    const { raiz, cambios, fachada } = await montarMovimientos('compacto');
    raiz.querySelector<HTMLButtonElement>('[data-slot="abrir-filtros"]')?.click();
    cambios();
    expect(fachada.filtrosAbiertos()).toBe(true);
    const hoja = document.querySelector('[data-slot="hoja-filtros"]');
    expect(hoja).not.toBeNull();
    expect(document.querySelector('[data-slot="hoja-acciones"]')?.textContent).toContain('CSV');
  });

  it('tableta: barra compacta con selector de periodo y lista por día con resumen al lado, sin tabla', async () => {
    const { raiz } = await montarMovimientos('medio');
    expect(raiz.querySelector('[data-slot="movimientos-tableta"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="tableta-filtros"] fin-selector-periodo')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="grupo-de-dia"]').length).toBe(2);
    expect(raiz.querySelector('[data-slot="tableta-resumen"] [data-slot="resumen-del-periodo"]')).not.toBeNull();
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('escritorio: barra de herramientas con selector de periodo y tabla densa con chips de estado', async () => {
    const { raiz } = await montarMovimientos('expandido');
    expect(raiz.querySelector('[data-slot="movimientos-escritorio"]')).not.toBeNull();
    expect(raiz.querySelector('table')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="barra-de-herramientas"] fin-selector-periodo')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="chip-estado"]').length).toBeGreaterThan(0);
    expect(raiz.querySelector('[data-slot="lista-por-dia"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="panel-derecho"]')).toBeNull();
  });

  it('móvil y tableta: buscador y botón de filtros usan rounded-lg, no rounded-full', async () => {
    const movil = (await montarMovimientos('compacto')).raiz;
    expect(movil.querySelector('[data-slot="abrir-filtros"]')!.className).toContain('rounded-lg');
    expect(movil.querySelector('[data-slot="abrir-filtros"]')!.className).not.toContain('rounded-full');
    expect(movil.querySelector('fin-search-field')!.className).not.toContain('rounded-full');
    const tableta = (await montarMovimientos('medio')).raiz;
    expect(tableta.querySelector('fin-search-field')!.className).not.toContain('rounded-full');
  });

  it('escritorio: la barra de filtros fija altura y radio homogéneos', async () => {
    const { raiz } = await montarMovimientos('expandido');
    const barra = raiz.querySelector('[data-slot="barra-de-herramientas"]')!;
    expect(barra.className).toContain('[&_button]:min-h-10');
    expect(barra.className).toContain('[&_button]:rounded-lg');
  });

  it('escritorio: los indicadores completos se despliegan a pedido', async () => {
    const { raiz, cambios } = await montarMovimientos('expandido');
    expect(raiz.querySelector('[data-slot="indicadores-escritorio"]')).toBeNull();
    raiz.querySelector<HTMLButtonElement>('[data-slot="resumen-escritorio"] button')?.click();
    cambios();
    expect(raiz.querySelectorAll('[data-slot="indicadores-escritorio"] fin-indicador').length).toBe(7);
  });

  it('ultrawide: tabla y panel de resumen del periodo con categorías principales a la vez', async () => {
    const { raiz } = await montarMovimientos('ultra');
    expect(raiz.querySelector('[data-slot="movimientos-ultra"] table')).not.toBeNull();
    const panel = raiz.querySelector('[data-slot="panel-derecho"]');
    expect(panel).not.toBeNull();
    expect(panel?.querySelector('[data-slot="resumen-del-periodo"]')).not.toBeNull();
    expect(panel?.querySelectorAll('[data-slot="categorias-principales"] li').length).toBeGreaterThan(0);
    expect(panel?.querySelector('[data-slot="indicadores-del-periodo"]')).not.toBeNull();
  });
});
