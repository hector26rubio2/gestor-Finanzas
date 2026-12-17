import type { Page } from '@playwright/test';
import { MAXIMO_CULPABLES, type MedidasConCulpables } from './medidas-base';

export async function observarSaltosDeDiseno(page: Page): Promise<void> {
  const diagnosticar = process.env.E2E_DIAGNOSTICO_CLS === '1';
  if (diagnosticar)
    page.on('console', (mensaje) => {
      if (mensaje.text().startsWith('CLS ')) console.log(mensaje.text());
    });
  await page.addInitScript((diagnosticar) => {
    const ventana = window as unknown as { __cls: number };
    ventana.__cls = 0;
    try {
      new PerformanceObserver((lista) => {
        type Fuente = { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly };
        type Salto = { value: number; hadRecentInput: boolean; sources?: readonly Fuente[] };
        for (const entrada of lista.getEntries() as unknown as Salto[]) {
          if (entrada.hadRecentInput) continue;
          ventana.__cls += entrada.value;
          if (!diagnosticar || entrada.value < 0.005) continue;
          const fuentes = entrada.sources?.map(({ node, previousRect, currentRect }) => {
            const elemento = node instanceof Element ? node : node?.parentElement;
            const fuentes = [elemento, elemento?.parentElement, elemento?.parentElement?.parentElement];
            return {
              elementos: fuentes.map((e) => e?.nodeName + ':' + (e?.getAttribute('data-slot') ?? e?.id ?? '')),
              antes: [previousRect.x, previousRect.y, previousRect.width, previousRect.height],
              ahora: [currentRect.x, currentRect.y, currentRect.width, currentRect.height],
              previos: Array.from(elemento?.parentElement?.children ?? [])
                .slice(0, 6)
                .map((e) => [e.nodeName, e.getAttribute('data-slot'), e.getBoundingClientRect().height]),
              orientacion: elemento?.closest('[data-orientacion]')?.getAttribute('data-orientacion'),
            };
          });
          console.log('CLS ' + location.pathname + ' ' + entrada.value + ' ' + JSON.stringify(fuentes));
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {
      ventana.__cls = 0;
    }
  }, diagnosticar);
}

export async function medirPantalla(page: Page, tactil: boolean): Promise<MedidasConCulpables> {
  return page.evaluate(
    ({ esTactil, maximo }) => {
      const visible = (el: Element) => {
        const caja = el.getBoundingClientRect();
        const estilo = getComputedStyle(el);
        return (
          caja.width > 1 &&
          caja.height > 1 &&
          estilo.visibility !== 'hidden' &&
          estilo.display !== 'none' &&
          estilo.opacity !== '0'
        );
      };

      const selectorDe = (el: Element) => {
        const etiqueta = (el.getAttribute('aria-label') || el.textContent || '')
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 24);
        const id = el.id ? `#${el.id}` : '';
        const clases = [...el.classList]
          .slice(0, 2)
          .map((c) => `.${c}`)
          .join('');
        const caja = el.getBoundingClientRect();
        return `${el.tagName.toLowerCase()}${id}${clases} ${Math.round(caja.width)}x${Math.round(caja.height)} «${etiqueta}»`;
      };

      const recortar = (elementos: Element[]) => elementos.slice(0, maximo).map(selectorDe);

      const firmaDe = (el: Element, conCaja: boolean) => {
        const caja = el.getBoundingClientRect();
        const redondeo = (valor: number) => Math.round(valor / 4) * 4;
        const atributos = ['role', 'data-slot', 'data-testid', 'data-tour']
          .map((nombre) => el.getAttribute(nombre) ?? '')
          .join('|');
        const tamano = Math.round(parseFloat(getComputedStyle(el).fontSize));
        const ancho = caja.width < 44 ? String(redondeo(caja.width)) : 'ancho';
        const medida = conCaja ? `${ancho}x${redondeo(caja.height)}` : '';
        return `${el.tagName}|${atributos}|${medida}|${tamano}`;
      };

      const unicosPorFirma = (elementos: Element[], conCaja: boolean) => {
        const vistas = new Map<string, Element>();
        for (const el of elementos) if (!vistas.has(firmaDe(el, conCaja))) vistas.set(firmaDe(el, conCaja), el);
        return [...vistas.values()];
      };

      const documento = document.scrollingElement ?? document.documentElement;
      const desbordePagina = documento.scrollWidth > window.innerWidth + 1;
      const culpablesDePagina = desbordePagina
        ? [...document.body.querySelectorAll('*')]
            .filter((el) => visible(el) && el.getBoundingClientRect().right > window.innerWidth + 1)
            .reverse()
        : [];

      const tablas = [...document.querySelectorAll('table')].filter(
        (tabla) => visible(tabla) && tabla.parentElement && tabla.scrollWidth > tabla.parentElement.clientWidth + 2,
      );

      const interactivos = [
        ...document.querySelectorAll(
          'a[href], button, [role=button], [role=tab], [role=combobox], [role=checkbox], [role=switch], input:not([type=hidden]), select, textarea',
        ),
      ].filter((el) => visible(el) && !el.closest('[aria-hidden=true], [inert]'));
      const objetivos = esTactil
        ? unicosPorFirma(
            interactivos.filter((el) => {
              const caja = el.getBoundingClientRect();
              return caja.width < 44 || caja.height < 44;
            }),
            true,
          )
        : [];

      const textos = unicosPorFirma(
        [...document.body.querySelectorAll('*')].filter(
          (el) =>
            visible(el) &&
            !el.closest('script, style, noscript') &&
            [...el.childNodes].some((nodo) => nodo.nodeType === 3 && (nodo.textContent ?? '').trim().length > 0) &&
            parseFloat(getComputedStyle(el).fontSize) < 12,
        ),
        false,
      );

      const ventana = window as unknown as { __cls?: number };
      return {
        desbordePagina,
        tablasDesbordadas: tablas.length,
        objetivosChicos: esTactil ? objetivos.length : null,
        textoChico: textos.length,
        cls: ventana.__cls ?? 0,
        culpables: {
          desbordePagina: recortar(culpablesDePagina),
          tablasDesbordadas: recortar(tablas),
          objetivosChicos: recortar(objetivos),
          textoChico: recortar(textos),
        },
      };
    },
    { esTactil: tactil, maximo: MAXIMO_CULPABLES },
  );
}
