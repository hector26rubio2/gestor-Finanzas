import { getDebugNode } from '@angular/core';
import { BrnTooltip } from '@spartan-ng/brain/tooltip';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { HeaderActionsService } from '@shared/header-actions.service';
import { todayIso } from '@core/utils/dates';
import { montarMovimientos, movimiento } from '../../testing/montaje-de-movimientos';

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
    expect(raiz.querySelectorAll('[data-slot="fila-de-movimiento"]').length).toBe(3);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: el chip de periodo abre la fila de chips y va antes que las categorías', async () => {
    const { raiz } = await montarMovimientos('compacto');
    const fila = raiz.querySelector('[data-slot="fila-de-chips"]')!;
    expect(fila.className).toContain('overflow-x-auto');
    expect(fila.className).toContain('no-scrollbar');
    const periodo = fila.querySelector('[data-slot="periodo-movil"]')!;
    const categorias = fila.querySelector('[data-slot="chips-de-categoria"]')!;
    expect(periodo.querySelector('[data-slot="selector-periodo-anterior"]')).toBeNull();
    expect(periodo.compareDocumentPosition(categorias) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('móvil: el chip de periodo lleva icono de calendario y el de categorías se nombra completo', async () => {
    const { raiz } = await montarMovimientos('compacto');
    const periodo = raiz.querySelector('[data-slot="periodo-movil"] [data-slot="selector-periodo-chip"]')!;
    expect(periodo.querySelector('fin-icon')).not.toBeNull();
    expect(periodo.textContent).toContain('Todo el tiempo');
    const todas = raiz.querySelector('[data-slot="chips-de-categoria"] button')!;
    expect(todas.textContent?.trim()).toBe('Todas las categorías');
  });

  it('móvil: resumen del periodo en una franja de tres columnas sin caja por grupo', async () => {
    const { raiz } = await montarMovimientos('compacto');
    const resumen = raiz.querySelector('[data-slot="resumen-movil"]')!;
    expect(resumen.className).toContain('grid-cols-3');
    expect(resumen.querySelector('[data-slot="resumen-neto"]')).not.toBeNull();
    expect(resumen.querySelector('.truncate')).toBeNull();
    expect(resumen.querySelectorAll('dd.tabular-nums').length).toBe(3);
  });

  it('móvil: las cifras del resumen no se parten y pasan a compacta desde un millón con el valor completo en el tooltip y el nombre accesible', async () => {
    const mesActual = todayIso().slice(0, 7);
    const { raiz } = await montarMovimientos('compacto', [
      movimiento('grande', { date: `${mesActual}-02`, category: 'Sueldo', kind: 'income', amount: 2_270_000 }),
    ]);
    const ingresos = raiz.querySelector<HTMLElement>('[data-slot="resumen-movil"] dd')!;
    expect(ingresos.className).toContain('whitespace-nowrap');
    expect(ingresos.textContent).not.toContain('270.000');
    expect(ingresos.textContent).toMatch(/M/);
    expect(ingresos.getAttribute('title')).toBeNull();
    expect(getDebugNode(ingresos)?.injector.get(BrnTooltip).brnTooltip()).toContain('2.270.000');
    expect(ingresos.getAttribute('aria-label')).toContain('2.270.000');
  });

  it('móvil: sin paginador numérico; botón Cargar más con cuántos se muestran mientras haya más', async () => {
    const { raiz, store, cambios } = await montarMovimientos('compacto');
    expect(raiz.querySelector('fin-pager')).toBeNull();
    expect(raiz.querySelector('[data-slot="cargar-mas-boton"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="cargar-mas"]')?.textContent).toContain('3 de 3');

    store.remoteMovementTotal.set(30);
    cambios();
    const boton = raiz.querySelector<HTMLButtonElement>('[data-slot="cargar-mas-boton"]');
    expect(boton?.textContent).toContain('Cargar más');
    expect(boton?.className).toContain('w-full');
    expect(raiz.querySelector('[data-slot="cargar-mas"]')?.textContent).toContain('3 de 30');
  });

  it('móvil: plegar un día conserva su saldo y los demás grupos', async () => {
    const mesActual = todayIso().slice(0, 7);
    const dias = ['01', '02', '03', '04', '05'].map((dia) =>
      movimiento(`m${dia}`, { date: `${mesActual}-${dia}`, amount: -100 }),
    );
    const { raiz, cambios } = await montarMovimientos('compacto', dias);
    const cabeceras = [...raiz.querySelectorAll<HTMLElement>('[data-slot="cabecera-de-dia"]')];
    expect(cabeceras.length).toBe(5);
    for (const cabecera of cabeceras) {
      expect(cabecera.tagName).toBe('H3');
      expect(cabecera.querySelector('fin-icon')).toBeNull();
    }
    const boton = cabeceras[0].querySelector('button')!;
    const total = raiz.querySelector('[data-slot=resumen-movil]')!.textContent;
    boton.click();
    await cambios();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(raiz.querySelectorAll('[data-slot=grupo-de-dia] ul[hidden]')).toHaveLength(1);
    expect(raiz.querySelector('[data-slot=resumen-movil]')!.textContent).toBe(total);
    boton.click();
    await cambios();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(raiz.querySelectorAll('[data-slot="fila-de-movimiento"]').length).toBe(5);
    expect(raiz.querySelector('[data-slot="lista-por-dia"]')!.className).toContain('pb-24');
  });

  it('móvil: filas con ícono por clase, subtítulo con cuenta y montos con signo sin truncar', async () => {
    const { raiz } = await montarMovimientos('compacto', [
      movimiento('i', {
        date: `${todayIso().slice(0, 7)}-01`,
        kind: 'income',
        amount: 5000,
        category: 'Sin categoría',
      }),
      movimiento('t', {
        date: `${todayIso().slice(0, 7)}-01`,
        movementSubtype: 'transfer',
        amount: -300,
        category: 'Sin categoría',
      }),
    ]);
    const filas = [...raiz.querySelectorAll<HTMLElement>('[data-slot="fila-de-movimiento"]')];
    expect(filas.length).toBe(2);
    const deClase = (clase: string) => filas.find((fila) => fila.querySelector(`[data-clase="${clase}"]`))!;
    const ingreso = deClase('ingreso');
    expect(deClase('transferencia')).toBeTruthy();
    expect(ingreso.querySelector('.tabular-nums.text-success')!.textContent).toContain('+');
    expect(ingreso.querySelector('.tabular-nums.text-success')!.classList.contains('truncate')).toBe(false);
    expect(ingreso.textContent).not.toContain('Sin categoría');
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
    expect(raiz.querySelectorAll('[data-slot="fila-de-movimiento"]').length).toBe(1);
  });

  it('móvil: sin resultados por una búsqueda ofrece Limpiar filtros y recupera la lista', async () => {
    const { raiz, cambios, fachada } = await montarMovimientos('compacto');
    expect(raiz.querySelector('[data-slot="limpiar-filtros-vacio"]')).toBeNull();
    fachada.busqueda.set('zzz-sin-coincidencias');
    cambios();
    const boton = raiz.querySelector<HTMLButtonElement>('[data-slot="limpiar-filtros-vacio"]');
    expect(raiz.querySelectorAll('[data-slot="fila-de-movimiento"]').length).toBe(0);
    expect(boton?.textContent?.trim()).toBe('Limpiar filtros');
    boton?.click();
    cambios();
    expect(fachada.busqueda()).toBe('');
    expect(raiz.querySelectorAll('[data-slot="fila-de-movimiento"]').length).toBe(3);
    expect(raiz.querySelector('[data-slot="limpiar-filtros-vacio"]')).toBeNull();
  });

  it('móvil: el botón de filtros abre la hoja con filtros, cuenta en select y sin importar ni exportar', async () => {
    const { raiz, cambios, fachada } = await montarMovimientos('compacto');
    raiz.querySelector<HTMLButtonElement>('[data-slot="abrir-filtros"]')?.click();
    cambios();
    expect(fachada.filtrosAbiertos()).toBe(true);
    const hoja = document.querySelector('[data-slot="hoja-filtros"]');
    expect(hoja).not.toBeNull();
    expect(document.querySelector('[data-slot="select-de-cuenta"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="chips-de-categoria-en-hoja"]')).not.toBeNull();
    expect(hoja?.textContent).not.toContain('CSV');
    expect(hoja?.textContent).not.toContain('Nueva categoría');
  });

  it('móvil: la cabecera ofrece un menú con las acciones permitidas y sin permiso no aparecen', async () => {
    await montarMovimientos('compacto');
    const accion = TestBed.inject(HeaderActionsService).accionMovil();
    expect(accion?.icono).toBe('more');
    expect(accion?.opciones?.map((opcion) => opcion.etiqueta)).toEqual(['Exportar CSV']);
  });

  it('móvil: con muchas categorías la hoja usa un select en vez de chips', async () => {
    const mesActual = todayIso().slice(0, 7);
    const muchas = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((categoria, i) =>
      movimiento(`c${i}`, { date: `${mesActual}-02`, category: categoria }),
    );
    const { raiz, cambios } = await montarMovimientos('compacto', muchas);
    raiz.querySelector<HTMLButtonElement>('[data-slot="abrir-filtros"]')?.click();
    cambios();
    expect(document.querySelector('[data-slot="select-de-categoria"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="chips-de-categoria-en-hoja"]')).toBeNull();
  });

  it('tableta vertical: banda de resumen, segmentados, botón Filtros y lista a ancho completo sin tabla', async () => {
    const { raiz } = await montarMovimientos('medio');
    expect(raiz.querySelector('[data-slot="movimientos-vertical"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="movimientos-horizontal"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="banda-de-resumen"]')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="segmentados"] fin-segmented')).toHaveLength(2);
    expect(raiz.querySelector('[data-slot="abrir-filtros"]')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="grupo-de-dia"]').length).toBe(2);
    expect(raiz.querySelector('table')).toBeNull();
    expect(raiz.querySelector('[data-slot="panel-lateral"]')).toBeNull();
  });

  it('tableta vertical: tocar un movimiento abre el panel lateral de 420 px con región nombrada', async () => {
    const { raiz, cambios } = await montarMovimientos('medio');
    const fila = raiz.querySelector<HTMLElement>('[data-slot="fila-de-movimiento"]')!;
    fila.click();
    cambios();
    const panel = raiz.querySelector('[data-slot="panel-lateral"]')!;
    expect(panel.getAttribute('role')).toBe('region');
    expect(panel.getAttribute('aria-label')).toBeTruthy();
    expect(panel.className).toContain('w-[420px]');
    expect(raiz.querySelector('[data-slot="fila-de-movimiento"][aria-selected="true"]')).not.toBeNull();
    raiz.querySelector<HTMLElement>('[data-slot="cerrar-detalle"]')!.click();
    cambios();
    expect(raiz.querySelector('[data-slot="panel-lateral"]')).toBeNull();
  });

  it('tableta horizontal: tres zonas con filtros persistentes, lista y detalle con resumen sin selección', async () => {
    const { raiz } = await montarMovimientos('amplio');
    expect(raiz.querySelector('[data-slot="movimientos-horizontal"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="zona-filtros"] [role="radiogroup"]')).not.toBeNull();
    expect(
      raiz.querySelectorAll('[data-slot="zona-filtros"] [role="radio"][aria-checked="true"]').length,
    ).toBeGreaterThan(2);
    expect(raiz.querySelector('[data-slot="zona-lista"] [role="listbox"]')).not.toBeNull();
    expect(raiz.querySelectorAll('[role="option"]')).toHaveLength(3);
    const detalle = raiz.querySelector('[data-slot="zona-detalle"]')!;
    expect(detalle.getAttribute('role')).toBe('region');
    expect(detalle.getAttribute('aria-label')).toBeTruthy();
    expect(detalle.querySelector('[data-slot="tableta-resumen-del-periodo"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="abrir-filtros"]')).toBeNull();
  });

  it('tableta horizontal: el riel de filtros ofrece periodo, tipo, cuenta y categoría con popover', async () => {
    const { raiz } = await montarMovimientos('amplio');
    const botones = [...raiz.querySelectorAll<HTMLElement>('[data-slot="zona-riel"] [data-slot="riel-filtro"]')];
    expect(botones.map((boton) => boton.dataset['seccion'])).toEqual(['periodo', 'tipo', 'cuenta', 'categoria']);
    expect(
      botones.every((boton) => boton.getAttribute('aria-haspopup') === 'dialog' && !!boton.getAttribute('aria-label')),
    ).toBe(true);
  });

  it('tableta horizontal: ↑/↓ mueven la selección y el detalle muestra el movimiento y sus acciones', async () => {
    const { raiz, cambios } = await montarMovimientos('amplio');
    const lista = raiz.querySelector<HTMLElement>('[role="listbox"]')!;
    lista.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    cambios();
    const opciones = [...raiz.querySelectorAll('[role="option"]')];
    expect(opciones[0].getAttribute('aria-selected')).toBe('true');
    expect(lista.getAttribute('aria-activedescendant')).toBe(opciones[0].id);
    lista.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    cambios();
    expect(opciones[1].getAttribute('aria-selected')).toBe('true');
    expect(opciones[0].getAttribute('aria-selected')).toBe('false');
    const detalle = raiz.querySelector('[data-slot="zona-detalle"]')!;
    expect(detalle.querySelector('[data-slot="datos-del-movimiento"]')).not.toBeNull();
    expect(detalle.querySelector('[data-slot="acciones-del-detalle"]')).not.toBeNull();
  });

  it('tableta horizontal: elegir un tipo en la barra lateral filtra la lista', async () => {
    const { raiz, cambios } = await montarMovimientos('amplio');
    const antes = raiz.querySelectorAll('[role="option"]').length;
    const gastos = [...raiz.querySelectorAll<HTMLElement>('[data-slot="opcion-de-filtro"]')].find((boton) =>
      /Gastos/.test(boton.textContent ?? ''),
    )!;
    gastos.click();
    cambios();
    expect(gastos.getAttribute('aria-checked')).toBe('true');
    expect(raiz.querySelectorAll('[role="option"]').length).toBeLessThan(antes);
  });

  it('escritorio: el panel vuelve con la misma selección y no cambia el resumen', async () => {
    const { raiz, cambios } = await montarMovimientos('expandido');
    const boton = raiz.querySelector<HTMLButtonElement>('[data-slot="alternar-filtros-escritorio"]')!;
    const panel = raiz.querySelector<HTMLElement>('#movimientos-filtros-panel')!;
    const tipo = panel.querySelector<HTMLButtonElement>('[aria-controls="filtros-ultra-tipo"]')!;
    tipo.click();
    await cambios();
    const seleccionado = panel.querySelector('[aria-checked=true]');
    const resumen = raiz.querySelector('[data-slot=resumen-escritorio] dl')!.textContent;
    expect(seleccionado).not.toBeNull();
    boton.click();
    await cambios();
    expect(panel.hidden).toBe(true);
    boton.click();
    await cambios();
    expect(panel.hidden).toBe(false);
    expect(panel.querySelector('[aria-checked=true]')).toBe(seleccionado);
    expect(raiz.querySelector('[data-slot=resumen-escritorio] dl')!.textContent).toBe(resumen);
  });

  it('escritorio: columna de filtros fija a la izquierda y tabla densa con chips de estado', async () => {
    const { raiz } = await montarMovimientos('expandido');
    expect(raiz.querySelector('[data-slot="movimientos-escritorio"]')).not.toBeNull();
    expect(raiz.querySelector('table')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="zona-filtros"] fin-selector-periodo')).toBeNull();
    expect(raiz.querySelector('[data-slot="movimientos-periodo-resumen"] fin-selector-periodo')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="barra-de-herramientas"] fin-selector-periodo')).toBeNull();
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
    raiz
      .querySelector<HTMLButtonElement>('[data-slot="resumen-escritorio"] button:not([aria-controls])[aria-expanded]')
      ?.click();
    cambios();
    expect(
      raiz.querySelectorAll('[data-slot="indicadores-escritorio"] fin-carrusel-paginas fin-indicador').length,
    ).toBe(7);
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
