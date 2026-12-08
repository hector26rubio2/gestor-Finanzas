import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const fuentes = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const estilos = readFileSync(join(fuentes, 'styles.css'), 'utf8');
const utilidades = readFileSync(join(fuentes, 'spartan.css'), 'utf8');
const aplicacion = readdirSync(join(fuentes, 'app'), { recursive: true })
  .map(String)
  .filter((ruta) => /\.(ts|html)$/.test(ruta) && !ruta.endsWith('.spec.ts'))
  .map((ruta) => ({ ruta, texto: readFileSync(join(fuentes, 'app', ruta), 'utf8') }));
const TEXTO_MINIMO = { px: 12, rem: 0.857 };

function bloque(selector) {
  const inicio = estilos.indexOf(selector);
  assert.notEqual(inicio, -1, `no existe el bloque ${selector}`);
  return estilos.slice(inicio, estilos.indexOf('}', inicio));
}

function tokens(texto) {
  return Object.fromEntries(
    [...texto.matchAll(/(--[a-z-]+):\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\s*;/g)].map(([, n, v]) => [n, seisDigitos(v)]),
  );
}

function seisDigitos(hex) {
  return hex.length === 7 ? hex : `#${[...hex.slice(1)].map((d) => d + d).join('')}`;
}

const claro = tokens(bloque(':root {'));
const temas = {
  claro,
  oscuro: { ...claro, ...tokens(bloque(":root[data-theme='dark']")) },
  ocean: { ...claro, ...tokens(bloque(":root[data-theme='ocean']")) },
  sand: { ...claro, ...tokens(bloque(":root[data-theme='sand']")) },
  berry: { ...claro, ...tokens(bloque(":root[data-theme='berry']")) },
};

function mezcla(a, b, porcion) {
  const canal = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(canal(a, i) * porcion + canal(b, i) * (1 - porcion)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function porcionDelPasoPorEncima() {
  const hallado = utilidades.match(
    /--color-primary-hover:\s*color-mix\(in srgb, var\(--accent\) (\d+)%, var\(--text\)\)/,
  );
  assert.ok(hallado, 'falta el color del botón principal al pasar por encima');
  return Number(hallado[1]) / 100;
}

function luminancia(hex) {
  const canal = (i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

function contraste(a, b) {
  const [alto, bajo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (alto + 0.05) / (bajo + 0.05);
}

for (const [nombre, tema] of Object.entries(temas)) {
  test(`${nombre}: el borde de los controles llega a 3:1 sobre superficie, fondo y panel`, () => {
    for (const fondo of ['--surface', '--bg', '--panel'])
      assert.ok(contraste(tema['--control-line'], tema[fondo]) >= 3, `${fondo} ${tema['--control-line']}`);
  });

  test(`${nombre}: el botón principal llega a 4,5:1 en reposo y al pasar por encima`, () => {
    const encima = mezcla(tema['--accent'], tema['--text'], porcionDelPasoPorEncima());
    assert.ok(contraste(tema['--accent-contrast'], tema['--accent']) >= 4.5);
    assert.ok(contraste(tema['--accent-contrast'], encima) >= 4.5, encima);
  });

  test(`${nombre}: texto, atenuado, peligro y advertencia llegan a 4,5:1 sobre superficie`, () => {
    for (const token of ['--text', '--muted', '--danger', '--warning'])
      assert.ok(contraste(tema[token], tema['--surface']) >= 4.5, `${token} ${tema[token]}`);
  });
}

test('el placeholder usa el color atenuado completo', () => {
  assert.doesNotMatch(estilos, /placeholder\s*\{[^}]*color-mix/);
});

test('el botón principal no se aclara al pasar por encima', () => {
  for (const { ruta, texto } of aplicacion) assert.doesNotMatch(texto, /hover:bg-primary\/80/, ruta);
});

test('ningún texto de la aplicación baja de 12 px, tampoco en densidad compacta', () => {
  const chicos = aplicacion.flatMap(({ ruta, texto }) => [
    ...[...texto.matchAll(/text-\[([\d.]+)(px|rem)\]/g)]
      .filter(([, valor, unidad]) => Number(valor) < TEXTO_MINIMO[unidad])
      .map(([clase]) => `${ruta} ${clase}`),
    ...[...texto.matchAll(/fontSize:\s*([\d.]+)\b/g)]
      .filter(([, valor]) => Number(valor) < TEXTO_MINIMO.px)
      .map(([estilo]) => `${ruta} ${estilo}`),
  ]);
  assert.deepEqual(chicos, []);
});

test('la letra pequeña del navegador nunca baja de 12 px', () => {
  assert.match(estilos, /\bsmall\s*\{\s*font-size:\s*max\(12px,/);
});

const hojasDeEstilo = readdirSync(join(fuentes, 'app'), { recursive: true })
  .map(String)
  .filter((ruta) => ruta.endsWith('.css'))
  .map((ruta) => ({ ruta, texto: readFileSync(join(fuentes, 'app', ruta), 'utf8') }));

test('ningún estilo de módulo pinta degradados del acento ni sombras teñidas del acento', () => {
  const hallazgos = hojasDeEstilo.flatMap(({ ruta, texto }) =>
    [
      ...texto.matchAll(/linear-gradient\([^;]*var\(--accent\)[^;]*;/g),
      ...texto.matchAll(/box-shadow:\s*0\s+\d+px[^;]*var\(--accent\)[^;]*;/g),
    ].map(([regla]) => `${ruta} ${regla}`),
  );
  assert.deepEqual(hallazgos, []);
});

test('los radios de los módulos salen del token de radio', () => {
  const fijos = hojasDeEstilo.flatMap(({ ruta, texto }) =>
    [...texto.matchAll(/border-radius:\s*[\d.]+rem/g)].map(([regla]) => `${ruta} ${regla}`),
  );
  assert.deepEqual(fijos, []);
});

const arranque = readFileSync(join(fuentes, 'index.html'), 'utf8');

test('la pantalla de arranque parte de la paleta verde tinta, sin violeta', () => {
  for (const violeta of ['#6d28d9', '#a78bfa', '%236d28d9']) assert.ok(!arranque.includes(violeta), violeta);
  assert.match(arranque, /--arr-accent: #115e59/);
});

test('la pantalla de arranque pinta los colores guardados del tema del usuario', () => {
  assert.match(arranque, /guardado\.colores/);
  assert.match(arranque, /setProperty\('--arr-' \+ nombre/);
});
