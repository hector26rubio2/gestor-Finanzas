import { expect, it } from 'vitest';
import { instalarPunteroDeCampo } from './puntero-de-campo';

function caja(elemento: HTMLElement, x: number, y: number, ancho: number, alto: number) {
  Object.defineProperty(elemento, 'offsetWidth', { value: ancho });
  Object.defineProperty(elemento, 'offsetHeight', { value: alto });
  elemento.getBoundingClientRect = () => new DOMRect(x, y, ancho, alto);
}

function mover(elemento: HTMLElement, x: number, y: number, pointerType = 'mouse') {
  const evento = new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(evento, 'pointerType', { value: pointerType });
  elemento.dispatchEvent(evento);
}

it('distingue borde e interior en un input nativo sin intervenir en el foco', () => {
  const input = document.createElement('input');
  document.body.append(input);
  caja(input, 10, 20, 160, 40);
  const cancelar = instalarPunteroDeCampo(document);
  try {
    input.focus();
    mover(input, 40, 21);
    expect(input.hasAttribute('data-puntero-en-borde')).toBe(true);
    expect(document.activeElement).toBe(input);
    mover(input, 40, 35);
    expect(input.hasAttribute('data-puntero-en-borde')).toBe(false);
    mover(input, 40, 21, 'touch');
    expect(input.hasAttribute('data-puntero-en-borde')).toBe(false);
    input.type = 'date';
    mover(input, 40, 21);
    expect(input.hasAttribute('data-puntero-en-borde')).toBe(false);
  } finally {
    cancelar();
    input.remove();
  }
});

it('considera el marco exterior de un grupo, no la unión con su icono', () => {
  const grupo = document.createElement('div');
  const buscar = document.createElement('input');
  buscar.type = 'search';
  grupo.dataset['slot'] = 'input-group';
  grupo.append(buscar);
  document.body.append(grupo);
  caja(grupo, 10, 20, 160, 40);
  caja(buscar, 40, 20, 130, 40);
  const cancelar = instalarPunteroDeCampo(document);
  try {
    mover(buscar, 41, 35);
    expect(buscar.hasAttribute('data-puntero-en-borde')).toBe(false);
    mover(buscar, 41, 21);
    expect(buscar.hasAttribute('data-puntero-en-borde')).toBe(true);
    mover(grupo, 12, 30);
    expect(buscar.hasAttribute('data-puntero-en-borde')).toBe(false);
  } finally {
    cancelar();
    grupo.remove();
  }
});
