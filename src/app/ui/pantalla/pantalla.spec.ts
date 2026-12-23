import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CORTES_DE_PANTALLA,
  Dispositivo,
  Pantalla,
  TamanoDePantalla,
  dispositivoDe,
  esEscritorio,
  orientacionDe,
  esTableta,
} from './pantalla';

class PantallaFalsa {
  alto = 1080;
  ancho = 1400;
  apaisado = false;
  tactil = false;
  oyentes = new Map<string, Set<() => void>>();
  matchMedia = (consulta: string) => {
    const minimo = Number(/min-width:\s*(\d+)px/.exec(consulta)?.[1] ?? 0);
    const pideApaisado = consulta.includes('orientation: landscape');
    const oyentes = this.oyentes;
    const altoActual = () => this.alto;
    const anchoActual = () => this.ancho;
    const apaisadoActual = () => this.apaisado;
    const tactilActual = () => this.tactil;
    return {
      get matches() {
        if (consulta === '(pointer: coarse)') return tactilActual();
        if (consulta === '(min-aspect-ratio: 2/1)') return anchoActual() >= 2 * altoActual();
        return pideApaisado ? apaisadoActual() : anchoActual() >= minimo;
      },
      media: consulta,
      addEventListener: (_: string, oyente: () => void) => {
        oyentes.set(consulta, (oyentes.get(consulta) ?? new Set()).add(oyente));
      },
      removeEventListener: (_: string, oyente: () => void) => oyentes.get(consulta)?.delete(oyente),
    };
  };
  mover(ancho: number, apaisado = false) {
    this.ancho = ancho;
    this.apaisado = apaisado;
    this.oyentes.forEach((grupo) => grupo.forEach((oyente) => oyente()));
  }
  oyentesVivos() {
    return [...this.oyentes.values()].reduce((suma, grupo) => suma + grupo.size, 0);
  }
}

function crear(vista: unknown) {
  TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: { defaultView: vista } }] });
  return TestBed.inject(Pantalla);
}

describe('Pantalla', () => {
  afterEach(() => TestBed.resetTestingModule());

  it.each<[number, TamanoDePantalla]>([
    [375, 'compacto'],
    [599, 'compacto'],
    [600, 'medio'],
    [768, 'medio'],
    [1023, 'medio'],
    [1024, 'amplio'],
    [1279, 'amplio'],
    [1280, 'expandido'],
    [1919, 'expandido'],
    [1920, 'expandido'],
    [2559, 'expandido'],
    [2560, 'ultra'],
    [3440, 'ultra'],
  ])('a %ipx el tamaño es %s', (ancho, esperado) => {
    const falsa = new PantallaFalsa();
    falsa.ancho = ancho;
    expect(crear(falsa).tamano()).toBe(esperado);
  });

  it.each<[number, TamanoDePantalla, Dispositivo]>([
    [390, 'compacto', 'movil'],
    [820, 'medio', 'tableta'],
    [1279, 'amplio', 'tableta'],
    [1333, 'amplio', 'tableta'],
    [1502, 'amplio', 'tableta'],
    [2560, 'amplio', 'tableta'],
  ])('a %ipx con puntero táctil el tamaño es %s y el dispositivo %s', (ancho, tamano, dispositivo) => {
    const falsa = new PantallaFalsa();
    falsa.ancho = ancho;
    falsa.tactil = true;
    const pantalla = crear(falsa);
    expect(pantalla.tamano()).toBe(tamano);
    expect(pantalla.dispositivo()).toBe(dispositivo);
  });

  it('cambia en caliente cuando cambia el puntero principal', () => {
    const falsa = new PantallaFalsa();
    const pantalla = crear(falsa);
    falsa.tactil = true;
    falsa.mover(1400);
    expect(pantalla.dispositivo()).toBe('tableta');
    falsa.tactil = false;
    falsa.mover(1400);
    expect(pantalla.dispositivo()).toBe('escritorio');
  });

  it('cambia en caliente cuando cambia el ancho', () => {
    const falsa = new PantallaFalsa();
    const pantalla = crear(falsa);
    expect(pantalla.tamano()).toBe('expandido');
    falsa.mover(800);
    expect(pantalla.tamano()).toBe('medio');
    falsa.mover(1100);
    expect(pantalla.tamano()).toBe('amplio');
    falsa.alto = 1440;
    falsa.mover(2560);
    expect(pantalla.dispositivo()).toBe('escritorio');
    falsa.alto = 1080;
    falsa.mover(2560);
    expect(pantalla.tamano()).toBe('ultra');
    falsa.mover(400);
    expect(pantalla.tamano()).toBe('compacto');
  });

  it('sin matchMedia asume expandido y no falla', () => {
    expect(crear({}).tamano()).toBe('expandido');
  });

  it('sin ventana asume expandido', () => {
    expect(crear(null).tamano()).toBe('expandido');
  });

  it('al destruirse no deja oyentes', () => {
    const falsa = new PantallaFalsa();
    crear(falsa);
    expect(falsa.oyentesVivos()).toBeGreaterThan(0);
    TestBed.resetTestingModule();
    expect(falsa.oyentesVivos()).toBe(0);
  });

  it('esTableta cubre medio y amplio', () => {
    expect(['compacto', 'medio', 'amplio', 'expandido', 'ultra'].map((t) => esTableta(t as TamanoDePantalla))).toEqual([
      false,
      true,
      true,
      false,
      false,
    ]);
  });

  it('esEscritorio cubre expandido y ultra', () => {
    expect(
      ['compacto', 'medio', 'amplio', 'expandido', 'ultra'].map((t) => esEscritorio(t as TamanoDePantalla)),
    ).toEqual([false, false, false, true, true]);
  });

  it('los cortes incluyen ultra a 2560', () => {
    expect(CORTES_DE_PANTALLA.ultra).toBe(2560);
  });

  it.each<[TamanoDePantalla, Dispositivo]>([
    ['compacto', 'movil'],
    ['medio', 'tableta'],
    ['amplio', 'tableta'],
    ['expandido', 'escritorio'],
    ['ultra', 'ultra'],
  ])('dispositivoDe(%s) es %s', (tamano, esperado) => {
    expect(dispositivoDe(tamano)).toBe(esperado);
  });

  it('dispositivo() sigue el ancho en caliente', () => {
    const falsa = new PantallaFalsa();
    const pantalla = crear(falsa);
    expect(pantalla.dispositivo()).toBe('escritorio');
    falsa.mover(390);
    expect(pantalla.dispositivo()).toBe('movil');
    falsa.mover(820);
    expect(pantalla.dispositivo()).toBe('tableta');
    falsa.alto = 1440;
    falsa.mover(2560);
    expect(pantalla.dispositivo()).toBe('escritorio');
    falsa.alto = 1080;
    falsa.mover(2560);
    expect(pantalla.dispositivo()).toBe('ultra');
  });

  it.each<[TamanoDePantalla, boolean, 'horizontal' | 'vertical']>([
    ['medio', false, 'vertical'],
    ['medio', true, 'horizontal'],
    ['amplio', false, 'horizontal'],
    ['amplio', true, 'horizontal'],
    ['expandido', false, 'horizontal'],
  ])('orientacionDe(%s, apaisado=%s) es %s', (tamano, apaisado, esperado) => {
    expect(orientacionDe(tamano, apaisado)).toBe(esperado);
  });

  it('orientacion() sigue el aspecto y el ancho en caliente', () => {
    const falsa = new PantallaFalsa();
    falsa.mover(768);
    const pantalla = crear(falsa);
    expect(pantalla.orientacion()).toBe('vertical');
    falsa.mover(1024);
    expect(pantalla.orientacion()).toBe('horizontal');
    falsa.mover(820, true);
    expect(pantalla.orientacion()).toBe('horizontal');
    falsa.mover(600);
    expect(pantalla.orientacion()).toBe('vertical');
  });
});
