import { getDebugNode } from '@angular/core';
import { BrnTooltip } from '@spartan-ng/brain/tooltip';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { MovementsBookService } from '@shared/movements';
import { parseCsv } from '@core/utils/csv';
import { HeaderActionsService } from '@shared/header-actions.service';
import { todayIso } from '@core/utils/dates';
import { montarMovimientos, movimiento } from '../../testing/montaje-de-movimientos';

describe('Movimientos según el dispositivo', () => {
  it('la descarga CSV protege fórmulas de texto sin alterar el importe firmado ni fecha', async () => {
    const { fachada } = await montarMovimientos('ultra', [
      movimiento('formula-qa', { amount: -1000, description: '=1+1' }),
    ]);
    const book = TestBed.inject(MovementsBookService);
    const original = book.movementRows()[0];
    const fila = {
      ...original,
      description: '=1+1',
      category: ' +1',
      account: '@QA',
      counterparty: '-QA',
      responsibility: '\tQA',
    };
    const obtener = vi.spyOn(book, 'obtenerFilasParaExportar').mockResolvedValue([fila]);
    const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:movimientos-qa');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      await fachada.exportMovements();
      expect(obtener).toHaveBeenCalledTimes(1);
      const [blob] = crear.mock.calls[0];
      const texto = await new Promise<string>((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(String(lector.result));
        lector.onerror = () => reject(lector.error);
        lector.readAsText(blob as Blob);
      });
      const [, datos] = parseCsv(texto);
      const columnas = book.movementColumns();
      const valor = (key: string) => datos[columnas.findIndex((column) => column.key === key)];
      for (const key of ['description', 'category', 'account', 'counterparty', 'responsibility'] as const)
        expect(valor(key)).toBe("'" + fila[key]);
      expect(valor('amount')).toBe(original.amount);
      expect(valor('date')).toBe(original.date);
      expect(click).toHaveBeenCalledTimes(1);
    } finally {
      obtener.mockRestore();
      crear.mockRestore();
      click.mockRestore();
    }
  });

  it.each(['compacto', 'amplio', 'expandido', 'ultra'] as const)(
    '%s: muestra Reversado y Reverso con signos opuestos',
    async (pantalla) => {
      const { raiz, fachada } = await montarMovimientos(pantalla, [
        movimiento('original-qa', { anulado: true, amount: -1000 }),
        movimiento('reverso-qa', { anulado: true, esReverso: true, amount: 1000 }),
      ]);
      expect(raiz.textContent).toContain('Reversado');
      expect(raiz.textContent).toContain('Reverso');
      expect(fachada.filasVisibles().map((fila) => fila.status)).toEqual(
        expect.arrayContaining(['Reversado', 'Reverso']),
      );
    },
  );
  it('móvil: búsqueda, selector de periodo, chips, resumen compacto y lista por día sin tabla', async () => {
    const { raiz } = await montarMovimientos('compacto');
    expect(raiz.querySelector('[data-slot="movimientos-movil"]')).not.toBeNull();
    expect(raiz.querySelector('[role="search"] input')).not.toBeNull();
    expect(raiz.querySelectorAll('fin-selector-periodo').length).toBe(1);
    expect(raiz.querySelector('[data-slot="chips-de-periodo"]')).toBeNull();
    expect(raiz.querySelector('[data-slot="resumen-movil"]')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="grupo-de-dia"]').length).toBe(2);
    expect(raiz.querySelectorAll('[data-slot="fila-de-movimiento"]').length).toBe(3);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: una sola fila con periodo, tipo y filtros; el tipo se quita al volver a tocarlo', async () => {
    const { raiz, cambios, fachada } = await montarMovimientos('compacto');
    const fila = raiz.querySelector('[data-slot="fila-de-chips"]')!;
    expect(fila.querySelector('[data-slot="periodo-movil"]')?.textContent).toContain('Todo');
    expect(fila.querySelector('[data-slot="abrir-filtros"]')).not.toBeNull();
    const gastos = [...fila.querySelectorAll<HTMLButtonElement>('fin-chip-filtro button')].find((boton) =>
      boton.textContent?.includes('Gastos'),
    )!;
    gastos.click();
    await cambios();
    expect(fachada.tipoElegido()).toBe('gasto');
    gastos.click();
    await cambios();
    expect(fachada.tipoElegido()).toBe('todos');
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
    expect(boton?.className).toContain('transition-[color,background-color,border-color,box-shadow]!');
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
      expect(cabecera.tagName).toBe('H2');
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
    expect(raiz.querySelector('[data-slot="lista-por-dia"]')!.className).toContain('pb-4');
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
    const { raiz, cambios, store } = await montarMovimientos('compacto', muchas);
    store.categories.set(muchas.map(({ category }) => ({ id: category, name: category }) as never));
    raiz.querySelector<HTMLButtonElement>('[data-slot="abrir-filtros"]')?.click();
    cambios();
    expect(document.querySelector('[data-slot="select-de-categoria"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="chips-de-categoria-en-hoja"]')).toBeNull();
  });

  it('tableta vertical: buscador, tipo, resumen y lista por día sin tabla ni panel abierto', async () => {
    const { raiz } = await montarMovimientos('medio');
    const vista = raiz.querySelector('[data-slot="movimientos-vertical"]')!;
    expect(raiz.querySelector('[data-slot="movimientos-horizontal"]')).toBeNull();
    expect(vista.querySelectorAll('[data-slot="resumen-del-periodo"] dd')).toHaveLength(3);
    expect(vista.querySelector('fin-segmented[data-slot="segmentados"]')).not.toBeNull();
    expect(vista.querySelector('[data-slot="abrir-filtros"]')).not.toBeNull();
    expect(vista.querySelectorAll('[role="option"]')).toHaveLength(3);
    expect(vista.querySelector('table')).toBeNull();
    expect(vista.querySelector('[data-slot="panel-lateral"]')).toBeNull();
  });

  it('tableta vertical: tocar un movimiento abre el detalle como diálogo y se puede cerrar', async () => {
    const { raiz, cambios } = await montarMovimientos('medio');
    raiz.querySelector<HTMLElement>('[role="option"]')!.click();
    await cambios();
    const panel = raiz.querySelector('[data-slot="panel-lateral"]')!;
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-label')).toBeTruthy();
    expect(raiz.querySelector('[role="option"][aria-selected="true"]')).not.toBeNull();
    raiz.querySelector<HTMLElement>('[data-slot="cerrar-detalle"]')!.click();
    await cambios();
    expect(raiz.querySelector('[data-slot="panel-lateral"]')).toBeNull();
  });

  it('tableta horizontal: filtros, lista y detalle a la vez, con el primer movimiento a la vista', async () => {
    const { raiz, cambios } = await montarMovimientos('amplio');
    const vista = raiz.querySelector('[data-slot="movimientos-horizontal"]')!;
    expect(vista.querySelector('[data-slot="zona-filtros"] fin-selector-periodo')).not.toBeNull();
    expect(vista.querySelector('[role="search"] input')).not.toBeNull();
    const filas = [...vista.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(filas).toHaveLength(3);
    const concepto = () => vista.querySelector('[data-slot="zona-detalle"] [data-slot="concepto"]')?.textContent;
    expect(filas[0].textContent).toContain(concepto());
    expect(filas[0].getAttribute('aria-selected')).toBe('true');
    filas[1].click();
    await cambios();
    expect(filas[1].getAttribute('aria-selected')).toBe('true');
    expect(filas[1].textContent).toContain(concepto());
    expect(vista.querySelector('[data-slot="acciones-del-detalle"]')).not.toBeNull();
  });

  it('tableta horizontal: elegir un tipo en los filtros reduce la lista', async () => {
    const { raiz, cambios } = await montarMovimientos('amplio');
    const antes = raiz.querySelectorAll('[role="option"]').length;
    const gastos = [
      ...raiz.querySelectorAll<HTMLElement>('[data-slot="zona-filtros"] [data-slot="opcion-de-filtro"]'),
    ].find((boton) => /Gastos/.test(boton.textContent ?? ''))!;
    gastos.click();
    await cambios();
    expect(gastos.getAttribute('aria-checked')).toBe('true');
    expect(raiz.querySelectorAll('[role="option"]').length).toBeLessThan(antes);
  });

  it('escritorio: filtros en una fila, tabla con chips de estado y detalle fijo del primer movimiento', async () => {
    const { raiz } = await montarMovimientos('expandido');
    const barra = raiz.querySelector('[data-slot="barra-de-filtros"]')!;
    expect(barra.querySelector('[data-slot="movimientos-periodo-resumen"]')).not.toBeNull();
    expect(barra.querySelectorAll('fin-select')).toHaveLength(2);
    expect(barra.querySelector('[data-slot="abrir-filtros"]')).not.toBeNull();
    expect(raiz.querySelector('table')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="chip-estado"]').length).toBeGreaterThan(0);
    expect(raiz.querySelector('[data-slot="zona-detalle"] [data-slot="datos-del-movimiento"]')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="panel-derecho"]')).toBeNull();
  });

  it('escritorio: abrir una fila cede el sitio del detalle fijo a la ficha completa', async () => {
    const { raiz, store, cambios } = await montarMovimientos('expandido');
    store.inspect('movement', store.data().movements[0]?.id ?? 'm');
    await cambios();
    expect(raiz.querySelector('[data-slot="zona-detalle"]')).toBeNull();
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
      .querySelector<HTMLButtonElement>(
        '[data-slot="resumen-escritorio"] app-movimientos-resumen button[aria-expanded]',
      )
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
    expect(raiz.querySelector('[data-slot="resumen-del-periodo"]')).not.toBeNull();
    expect(panel?.querySelectorAll('[data-slot="categorias-principales"] li').length).toBeGreaterThan(0);
    expect(panel?.querySelector('[data-slot="indicadores-del-periodo"]')).not.toBeNull();
  });
});
