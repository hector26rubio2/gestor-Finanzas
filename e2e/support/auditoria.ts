import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fuenteAxe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

export interface HallazgoAxe {
  id: string;
  impacto: string | null | undefined;
  nodos: number;
  ejemplo: string;
  detalle?: { objetivo: string; resumen: string; ratio?: number }[];
}

async function esperarAnimaciones(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animacion) => animacion.playState === 'running' && animacion.timeline === document.timeline)
        .filter((animacion) => animacion.effect?.getComputedTiming().endTime !== Infinity)
        .map((animacion) => animacion.finished),
    ),
  );
}

export async function analizarAxe(page: Page, conDetalle = false): Promise<HallazgoAxe[]> {
  await esperarAnimaciones(page);
  await page.evaluate(fuenteAxe);
  const resultado = await page.evaluate(() =>
    (window as any).axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    }),
  );
  return resultado.violations.map((violacion: any) => ({
    id: violacion.id,
    impacto: violacion.impact,
    nodos: violacion.nodes.length,
    ejemplo: String(violacion.nodes[0]?.target?.join(' ') ?? '').slice(0, 120),
    ...(conDetalle
      ? {
          detalle: violacion.nodes.map((nodo: any) => ({
            objetivo: String(nodo.target?.join(' ') ?? ''),
            resumen: String(nodo.failureSummary ?? ''),
            ratio: nodo.any?.find((regla: any) => typeof regla.data?.contrastRatio === 'number')?.data?.contrastRatio,
          })),
        }
      : {}),
  }));
}

export async function desbordeHorizontal(page: Page): Promise<{ scroll: number; vista: number }> {
  return page.evaluate(() => {
    const documento = document.scrollingElement ?? document.documentElement;
    return { scroll: documento.scrollWidth, vista: window.innerWidth };
  });
}

export async function contenedoresDeGraficaConScroll(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('fin-chart')].flatMap((grafica) => {
      const padre = grafica.parentElement;
      if (!padre) return [];
      const sobra = padre.scrollWidth > padre.clientWidth + 1 || padre.scrollHeight > padre.clientHeight + 1;
      return sobra ? [`${padre.scrollWidth}x${padre.scrollHeight} > ${padre.clientWidth}x${padre.clientHeight}`] : [];
    }),
  );
}

export async function objetivosTactilesChicos(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selector =
      'a[href], button, [role=button], input:not([type=hidden]), select, textarea, [role=tab], [role=combobox], [role=checkbox], [role=switch]';
    const visible = (el: Element) => {
      const caja = el.getBoundingClientRect();
      const estilo = getComputedStyle(el);
      return caja.width > 1 && caja.height > 1 && estilo.visibility !== 'hidden' && estilo.display !== 'none';
    };
    const enLineaConTexto = (el: Element) =>
      el.tagName === 'A' && getComputedStyle(el).display === 'inline' && !!el.closest('p, li, dd, span.text-sm, label');
    return [...document.querySelectorAll(selector)]
      .filter((el) => visible(el) && !el.closest('[aria-hidden=true], [inert]') && !enLineaConTexto(el))
      .filter((el) => {
        const caja = el.getBoundingClientRect();
        return caja.width < 24 || caja.height < 24;
      })
      .map((el) => {
        const caja = el.getBoundingClientRect();
        const etiqueta = (el.getAttribute('aria-label') || el.textContent || '')
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 28);
        const ranura = el.getAttribute('data-slot') ?? el.closest('[data-slot]')?.getAttribute('data-slot') ?? '';
        return `${el.tagName.toLowerCase()} slot=${ranura} ${Math.round(caja.width)}x${Math.round(caja.height)} «${etiqueta}»`;
      });
  });
}

export async function objetivosTactilesMenores(page: Page, minimo = 44): Promise<string[]> {
  return page.evaluate((lado) => {
    const selector =
      'a[href], button, summary, [role=button], input:not([type=hidden]), select, textarea, [role=tab], [role=combobox], [role=checkbox], [role=radio], [role=switch], [role=slider], [role=menuitem], [role=option]';
    const medio = lado / 2 - 0.5;
    const visible = (el: Element) => {
      const caja = el.getBoundingClientRect();
      const estilo = getComputedStyle(el);
      return caja.width > 1 && caja.height > 1 && estilo.visibility !== 'hidden' && estilo.opacity !== '0';
    };
    const enLineaConTexto = (el: Element) =>
      el.tagName === 'A' && getComputedStyle(el).display === 'inline' && !!el.closest('p, li, dd, span.text-sm, label');
    const etiquetasDe = (el: Element) =>
      [...((el as HTMLInputElement).labels ?? []), el.closest('label')].filter(Boolean);
    const alcanza = (el: Element, x: number, y: number) => {
      const tocado = document.elementFromPoint(x, y);
      return !!tocado && (el.contains(tocado) || etiquetasDe(el).some((etiqueta) => etiqueta!.contains(tocado)));
    };
    const suficiente = (el: Element) => {
      const cajas = [el, ...etiquetasDe(el)].map((nodo) => nodo!.getBoundingClientRect());
      if (cajas.some((caja) => caja.width >= lado - 0.5 && caja.height >= lado - 0.5)) return true;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const caja = el.getBoundingClientRect();
      const x = caja.left + caja.width / 2;
      const y = caja.top + caja.height / 2;
      const ancho = caja.width >= lado - 0.5 || (alcanza(el, x - medio, y) && alcanza(el, x + medio, y));
      const alto = caja.height >= lado - 0.5 || (alcanza(el, x, y - medio) && alcanza(el, x, y + medio));
      return ancho && alto;
    };
    const modal = [...document.querySelectorAll('[aria-modal=true], [role=dialog], [role=alertdialog]')]
      .filter(visible)
      .at(-1);
    return [...(modal ?? document).querySelectorAll(selector)]
      .filter((el) => visible(el) && !el.closest('[aria-hidden=true], [inert]') && !enLineaConTexto(el))
      .filter((el) => !suficiente(el))
      .map((el) => {
        const caja = el.getBoundingClientRect();
        const etiqueta = (el.getAttribute('aria-label') || el.textContent || '')
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 28);
        const ranura = el.getAttribute('data-slot') ?? el.closest('[data-slot]')?.getAttribute('data-slot') ?? '';
        return `${el.tagName.toLowerCase()} slot=${ranura} ${Math.round(caja.width)}x${Math.round(caja.height)} «${etiqueta}»`;
      });
  }, minimo);
}

export async function textosMenores(page: Page, minimo = 12): Promise<string[]> {
  return page.evaluate((tamano) => {
    const hallados = new Set<string>();
    const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
      const texto = (nodo.textContent ?? '').trim();
      const padre = nodo.parentElement;
      if (!texto || !padre || padre.closest('script, style, [aria-hidden=true], .sr-only, svg')) continue;
      const caja = padre.getBoundingClientRect();
      const estilo = getComputedStyle(padre);
      if (caja.width <= 1 || caja.height <= 1 || estilo.visibility === 'hidden') continue;
      const real = parseFloat(estilo.fontSize);
      if (real < tamano - 0.05)
        hallados.add(`${padre.tagName.toLowerCase()} ${real.toFixed(1)}px «${texto.slice(0, 30)}»`);
    }
    return [...hallados];
  }, minimo);
}

export async function bordesDeControlDebiles(page: Page, minimo = 3): Promise<string[]> {
  return page.evaluate((razon) => {
    const lienzo = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgba = (color: string) => {
      lienzo.clearRect(0, 0, 1, 1);
      lienzo.fillStyle = color;
      lienzo.fillRect(0, 0, 1, 1);
      return [...lienzo.getImageData(0, 0, 1, 1).data];
    };
    const mezclar = (encima: number[], debajo: number[]) =>
      [0, 1, 2].map((i) => (encima[i] * encima[3] + debajo[i] * (255 - encima[3])) / 255).concat(255);
    const fondoDe = (el: Element | null): number[] => {
      if (!el) return [255, 255, 255, 255];
      const propio = rgba(getComputedStyle(el).backgroundColor);
      return propio[3] === 255 ? propio : mezclar(propio, fondoDe(el.parentElement));
    };
    const luz = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const selector =
      'input:not([type=hidden], [type=checkbox], [type=radio], [type=range], [type=color], [type=file]), textarea, [data-slot=select-trigger], [data-slot=checkbox], [data-slot=input-group], [data-slot=contorno-editable]';
    return [...document.querySelectorAll(selector)].flatMap((el) => {
      const estilo = getComputedStyle(el);
      const caja = el.getBoundingClientRect();
      if (caja.width <= 1 || el.closest('[aria-hidden=true], [data-slot=input-group] > *')) return [];
      if (parseFloat(estilo.borderTopWidth) === 0) return [];
      const fondo = fondoDe(el.parentElement);
      const borde = mezclar(rgba(estilo.borderTopColor), fondo);
      const [alto, bajo] = [luz(borde), luz(fondo)].sort((a, b) => b - a);
      const real = (alto + 0.05) / (bajo + 0.05);
      const nombre = el.getAttribute('aria-label') ?? el.getAttribute('name') ?? '';
      return real < razon ? [`${el.tagName.toLowerCase()} ${real.toFixed(2)} «${nombre.slice(0, 30)}»`] : [];
    });
  }, minimo);
}

export async function textosCortados(page: Page, raiz = 'main [data-page]'): Promise<string[]> {
  return page.evaluate((selector) => {
    const cortados = new Set<string>();
    const contenedor = document.querySelector(selector);
    if (!contenedor) return ['no existe la raíz'];
    const recorrido = document.createTreeWalker(contenedor, NodeFilter.SHOW_TEXT);
    for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
      const texto = (nodo.textContent ?? '').trim();
      const padre = nodo.parentElement;
      if (!texto || !padre || padre.closest('.sr-only, [aria-hidden=true] svg')) continue;
      if (getComputedStyle(padre).visibility === 'hidden') continue;
      const rango = document.createRange();
      rango.selectNodeContents(nodo);
      const lineas = [...rango.getClientRects()].filter((caja) => caja.width > 1);
      for (let nivel: Element | null = padre; nivel && nivel !== contenedor; nivel = nivel.parentElement) {
        const estilo = getComputedStyle(nivel);
        if (/auto|scroll/.test(estilo.overflowX + estilo.overflowY)) break;
        if (!/hidden|clip/.test(estilo.overflowX + estilo.overflowY)) continue;
        const marco = nivel.getBoundingClientRect();
        if (marco.width <= 1) break;
        const fuera = lineas.some(
          (linea) =>
            linea.right > marco.right + 1 ||
            linea.left < marco.left - 1 ||
            linea.bottom > marco.bottom + 2 ||
            linea.top < marco.top - 2,
        );
        if (fuera)
          cortados.add(`${padre.tagName.toLowerCase()} «${texto.slice(0, 40)}» en ${nivel.tagName}.${nivel.className}`);
      }
    }
    return [...cortados];
  }, raiz);
}
