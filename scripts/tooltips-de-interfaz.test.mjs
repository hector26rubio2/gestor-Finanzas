import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTemplate, TmplAstElement } from '@angular/compiler';
import ts from 'typescript';

const raiz = fileURLToPath(new URL('../src/app', import.meta.url));

function* archivos(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const ruta = join(dir, item.name);
    if (item.isDirectory()) yield* archivos(ruta);
    else if (/\.(html|ts)$/.test(item.name) && !/\.spec\.ts$|\.d\.ts$/.test(item.name)) yield ruta;
  }
}

function plantillasInline(codigo, ruta) {
  const fuente = ts.createSourceFile(ruta, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const plantillas = [];
  function visitar(nodo) {
    if (ts.isPropertyAssignment(nodo) && nodo.name.getText(fuente) === 'template') {
      const v = nodo.initializer;
      if (ts.isNoSubstitutionTemplateLiteral(v) || ts.isStringLiteral(v)) plantillas.push(v.text);
    }
    ts.forEachChild(nodo, visitar);
  }
  visitar(fuente);
  return plantillas;
}

function* titulosNativos(nodos) {
  for (const nodo of nodos) {
    if (nodo instanceof TmplAstElement && !nodo.name.includes('-') && nodo.name !== 'iframe') {
      for (const a of [...nodo.attributes, ...nodo.inputs]) if (a.name === 'title') yield a;
    }
    if (nodo instanceof TmplAstElement && nodo.name.includes('-')) {
      for (const a of nodo.inputs) if (a.name === 'title' && Number(a.type) === 1) yield a;
    }
    for (const grupo of ['children', 'branches', 'cases', 'blocks']) {
      if (Array.isArray(nodo[grupo])) yield* titulosNativos(nodo[grupo]);
    }
    for (const bloque of ['empty', 'placeholder', 'loading', 'error']) {
      if (nodo[bloque]?.children) yield* titulosNativos(nodo[bloque].children);
    }
  }
}

test('los avisos de interfaz no vuelven a usar title nativo', () => {
  const hallazgos = [];
  for (const ruta of archivos(raiz)) {
    const codigo = readFileSync(ruta, 'utf8');
    const plantillas = ruta.endsWith('.html') ? [codigo] : plantillasInline(codigo, ruta);
    for (const plantilla of plantillas) {
      for (const attr of titulosNativos(parseTemplate(plantilla, ruta).nodes)) {
        hallazgos.push(`${relative(raiz, ruta)}:${attr.sourceSpan.start.line + 1} ${attr.sourceSpan.toString()}`);
      }
    }
  }
  assert.deepEqual(hallazgos, [], 'Usa [hlmTooltip] para avisos de interfaz; conserva títulos propios de componentes.');
});
