import { getDebugNode, type Provider } from '@angular/core';
import { BrnTooltip } from '@spartan-ng/brain/tooltip';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import type { Investment } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import type { TamanoDePantalla } from '@ui/pantalla';
import { PortfolioFachada } from './portfolio.fachada';
import { PortfolioTabComponent } from './portfolio-tab';

const INVERSIONES: Investment[] = [
  {
    id: 'i1',
    name: 'CDT',
    type: 'CDT',
    value: 1_100_000,
    cost: 1_000_000,
    currency: 'COP',
    netContributions: 0,
    sinValoracion: false,
  },
  {
    id: 'i2',
    name: 'Acciones',
    type: 'Acciones',
    value: 400_000,
    cost: 500_000,
    currency: 'COP',
    netContributions: 0,
    sinValoracion: false,
  },
];

async function montar(tamano: TamanoDePantalla, apaisado = false, permisos: string[] = []) {
  const montado = pruebaRender(PortfolioTabComponent, {
    session: sesionDe().conCapacidad(P.patrimonio.ver, ...permisos),
    data: datosDe({ investments: INVERSIONES }),
    providers: [provideRouter([]) as unknown as Provider, pantallaDe(tamano, apaisado)],
  });
  for (let i = 0; i < 3; i++) {
    montado.cambios();
    await montado.estable();
  }
  const raiz = montado.fixture.nativeElement as HTMLElement;
  const fachada = montado.fixture.debugElement.injector.get(PortfolioFachada);
  return { ...montado, raiz, fachada, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Patrimonio por dispositivo', () => {
  it('móvil: tarjeta de patrimonio neto, dona con porcentajes, lista y gráfica, sin tabla', async () => {
    const { raiz, hay } = await montar('compacto');

    expect(hay('patrimonio-movil')).toBe(true);
    expect(hay('patrimonio-neto')).toBe(true);
    expect(hay('porcentajes')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="fila-de-inversion"]').length).toBe(2);
    expect(raiz.querySelectorAll('fin-carrusel-paginas').length).toBe(0);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('móvil: el rendimiento va en verde si gana y en rojo si pierde', async () => {
    const { raiz } = await montar('compacto');

    const filas = [...raiz.querySelectorAll('[data-slot="fila-de-inversion"]')];
    expect(filas[0].querySelector('small.text-success')).not.toBeNull();
    expect(filas[1].querySelector('small.text-destructive')).not.toBeNull();
  });

  it('móvil: tocar una inversión la elige y abre su ficha en el inspector, sin otra hoja encima', async () => {
    const { raiz, fachada, store, cambios, estable } = await montar('compacto');

    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-inversion"]')?.click();
    cambios();
    await estable();
    cambios();

    expect(fachada.inversionElegida()?.id).toBe('i1');
    expect(store.inspector()).toEqual({ type: 'investment', id: 'i1' });
    expect(document.body.querySelector('[data-slot="detalle-de-inversion"]')).toBeNull();
    expect(document.body.querySelectorAll('hlm-sheet-content').length).toBe(0);
  });

  it('móvil: las tres cifras sueltas pasan a la tarjeta de patrimonio neto y se ocultan con el ojo', async () => {
    const { raiz, cambios, estable } = await montar('compacto');

    expect(raiz.querySelector('fin-cartera-indicadores')).toBeNull();
    const cifras = raiz.querySelector('[data-slot="cifras-del-patrimonio"]')!;
    expect(cifras.querySelectorAll('dt').length).toBe(3);
    expect(cifras.textContent).not.toContain('••••••');

    raiz.querySelector<HTMLButtonElement>('[data-slot="alternar-cifras"]')!.click();
    cambios();
    await estable();
    cambios();

    const ocultas = [...raiz.querySelectorAll('[data-slot="cifras-del-patrimonio"] dd')].map((dd) =>
      dd.textContent?.trim(),
    );
    expect(ocultas.every((texto) => texto?.includes('••••••'))).toBe(true);
  });

  it('móvil: en vez de la gráfica de barras muestra un bloque compacto por inversión', async () => {
    const { raiz } = await montar('compacto');

    expect(raiz.querySelectorAll('[data-slot="bloque-costo-valor"]').length).toBe(2);
    expect(raiz.querySelector('[data-slot="costo-valor"] canvas, [data-slot="costo-valor"] fin-chart')).toBeNull();
  });

  it('móvil: cada fila trae icono por instrumento, flecha de variación y nombre completo sin recorte', async () => {
    const { raiz } = await montar('compacto');

    const filas = [...raiz.querySelectorAll('[data-slot="fila-de-inversion"]')];
    expect(filas.every((fila) => fila.querySelector('[data-slot="icono-de-instrumento"]') !== null)).toBe(true);
    expect(filas[0].querySelector('small.text-success fin-icon')).not.toBeNull();
    expect(filas[1].querySelector('small.text-destructive fin-icon')).not.toBeNull();
    const nombre = filas[0].querySelector('strong.whitespace-normal');
    expect(nombre?.textContent?.trim()).toBe('CDT');
    expect(nombre?.hasAttribute('title')).toBe(false);
    expect(getDebugNode(filas[0])?.injector.get(BrnTooltip, null)?.brnTooltip()).toBe('CDT');
  });

  it('móvil: filtra inversiones sin cambiar el patrimonio total y permite limpiar la consulta', async () => {
    const { raiz, fachada, cambios, estable } = await montar('compacto');
    const filtro = raiz.querySelector<HTMLInputElement>('[data-slot="buscar-inversion-movil"] input')!;
    const total = fachada.patrimonioNeto();
    filtro.value = 'acciones';
    filtro.dispatchEvent(new Event('input'));
    cambios();
    await estable();
    cambios();
    expect(raiz.querySelectorAll('[data-slot="fila-de-inversion"]')).toHaveLength(1);
    expect(raiz.querySelector('[data-slot="fila-de-inversion"]')?.textContent).toContain('Acciones');
    expect(fachada.patrimonioNeto()).toBe(total);
    filtro.value = 'sin resultados';
    filtro.dispatchEvent(new Event('input'));
    cambios();
    await estable();
    cambios();
    expect(raiz.querySelectorAll('[data-slot="fila-de-inversion"]')).toHaveLength(0);
    expect(raiz.textContent).toContain('Ningún resultado');
  });

  it('tableta vertical: cifras, dona, costo contra valor y tabla; tocar una fila abre el inspector', async () => {
    const { raiz, hay, store, cambios } = await montar('medio');

    expect(raiz.querySelector('[data-slot="patrimonio-tableta"]')?.getAttribute('data-orientacion')).toBe('vertical');
    for (const slot of ['indicadores', 'distribucion', 'costo-valor', 'tabla-de-inversiones'])
      expect(hay(slot)).toBe(true);
    expect(hay('detalle-de-inversion')).toBe(false);
    raiz.querySelector<HTMLButtonElement>('tbody td[data-key=name] > button')!.click();
    cambios();
    expect(store.inspector()).toEqual({ type: 'investment', id: 'i1' });
  });

  it.each([
    ['tableta', 'amplio', true],
    ['escritorio', 'expandido', false],
    ['ultra', 'ultra', false],
  ] as const)(
    '%s: la primera inversión sale al lado y elegir otra cambia el detalle',
    async (vista, tamano, apaisada) => {
      const { raiz, hay, fachada, store, cambios } = await montar(tamano, apaisada);
      const detalle = () => raiz.querySelector('[data-slot="detalle-de-inversion"]')!;

      expect(hay(`patrimonio-${vista}`)).toBe(true);
      for (const slot of ['indicadores', 'distribucion', 'costo-valor', 'tabla-de-inversiones'])
        expect(hay(slot)).toBe(true);
      expect(detalle().textContent).toContain('CDT');
      raiz.querySelectorAll<HTMLButtonElement>('tbody td[data-key=name] > button')[1].click();
      cambios();
      expect(fachada.inversionElegida()?.id).toBe('i2');
      expect(detalle().textContent).toContain('Acciones');
      expect(store.inspector()).toBeNull();
      detalle().querySelector<HTMLButtonElement>('[data-slot="abrir-ficha"]')!.click();
      expect(store.inspector()).toEqual({ type: 'investment', id: 'i2' });
    },
  );

  it.each([true, false])('operar y valorizar desde el detalle exigen permiso de edición: %s', async (puedeEditar) => {
    const { raiz, store } = await montar('expandido', false, puedeEditar ? [P.patrimonio.inversiones.editar] : []);
    const boton = raiz.querySelector<HTMLButtonElement>('[data-slot="registrar-valorizacion"]');

    if (!puedeEditar) {
      expect(boton).toBeNull();
      return;
    }
    boton!.click();
    expect(store.form()).toEqual({ kind: 'investment-valuation', targetId: 'i1' });
  });

  it('la distribución por tipo suma 100 % y ordena de mayor a menor', async () => {
    const { fachada } = await montar('expandido');

    const partes = fachada.distribucionPorTipo();
    expect(partes.map((parte) => parte.tipo)).toEqual(['CDT', 'Acciones']);
    expect(partes.reduce((suma, parte) => suma + parte.porcentaje, 0)).toBeCloseTo(100);
  });
});
