import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const plantilla = readFileSync(new URL('./portal.html', import.meta.url), 'utf8');
const cargaMaliciosa = '<img id="xss-atlas" src="invalid" onerror="window.comprometido = true">';

function abrirPortal(vista, conectados, stats = {}) {
  const atlas = {
    diagramas: [],
    grafo: {
      repos: {
        web: { nombre: 'web', modulos: [], stats, procesosTotales: conectados },
        api: { nombre: 'api', modulos: [], stats: {}, procesosTotales: 0 },
      },
    },
    contratos: {
      resumen: {
        conectados,
        sinUsoEnWeb: 0,
        sinPantalla: 0,
        sinEndpoint: 0,
        metodoDesconocido: 0,
      },
      contratos: [],
    },
  };
  const datos = JSON.stringify(atlas).replace(/</g, '\\u003c');
  const dom = new JSDOM(plantilla.replace('__ATLAS__', datos), {
    runScripts: 'dangerously',
    url: `https://atlas.test/#/${vista}`,
    beforeParse(window) {
      window.HTMLCanvasElement.prototype.getContext = () => ({});
      window.ResizeObserver = class {
        observe() {}
      };
      window.matchMedia = () => ({ matches: false, addEventListener() {} });
    },
  });
  return dom;
}

test('pintarContratos inserta conteos como texto', () => {
  const dom = abrirPortal('contratos', cargaMaliciosa);
  const vista = dom.window.document.querySelector('#vista-contratos');

  assert.equal(vista.querySelector('#xss-atlas'), null);
  assert.ok(vista.textContent.includes(cargaMaliciosa));

  dom.window.close();
});

test('pintarSalud inserta métricas como texto', () => {
  const dom = abrirPortal('salud', cargaMaliciosa, {
    nodes: cargaMaliciosa,
    edges: cargaMaliciosa,
    communities: cargaMaliciosa,
  });
  const vista = dom.window.document.querySelector('#vista-salud');

  assert.equal(vista.querySelector('#xss-atlas'), null);
  assert.ok(vista.textContent.includes(cargaMaliciosa));

  dom.window.close();
});
