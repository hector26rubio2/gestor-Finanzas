import { describe, expect, it } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { GraficaFantasmaComponent, type TipoFantasma, tipoFantasmaDe } from './grafica-fantasma';
import type { ChartOption } from './chart';

const TIPOS: TipoFantasma[] = ['barras', 'linea', 'area', 'anillo', 'barras-horizontales'];

function montar(entradas: Record<string, unknown> = {}) {
  const montado = pruebaRender(GraficaFantasmaComponent);
  for (const [nombre, valor] of Object.entries(entradas)) montado.fixture.componentRef.setInput(nombre, valor);
  montado.cambios();
  return montado.fixture.nativeElement as HTMLElement;
}

describe('fin-grafica-fantasma', () => {
  it.each(TIPOS)('dibuja un svg solo al cargar %s', (tipo) => {
    const raiz = montar({ tipo, cargando: true });
    expect(raiz.querySelectorAll('svg')).toHaveLength(1);
  });

  it('usa barras por defecto', () => {
    expect(montar({ cargando: true }).querySelector('svg')).not.toBeNull();
  });

  it('muestra el mensaje y lo usa como etiqueta', () => {
    const raiz = montar({ mensaje: 'Sin datos' });
    expect(raiz.textContent).toContain('Sin datos');
    expect(raiz.querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('Sin datos');
  });

  it('oculta el svg a lectores de pantalla', () => {
    expect(montar({ cargando: true }).querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('al cargar pulsa y anuncia estado ocupado', () => {
    const raiz = montar({ cargando: true });
    expect(raiz.querySelector('.animate-pulse')).not.toBeNull();
    const estado = raiz.querySelector('[role="status"]');
    expect(estado?.getAttribute('aria-busy')).toBe('true');
  });

  it.each(TIPOS)('vacío %s muestra solo el mensaje, nunca una figura de datos ficticia', (tipo) => {
    const raiz = montar({ tipo, mensaje: 'Sin datos' });
    expect(raiz.querySelector('svg')).toBeNull();
    expect(raiz.querySelector('[role="status"]')?.getAttribute('aria-busy')).toBeNull();
    expect(raiz.textContent).toContain('Sin datos');
  });

  it('sin cargar no pulsa', () => {
    expect(montar().querySelector('.animate-pulse')).toBeNull();
  });

  it('no usa colores fijos', () => {
    const raiz = montar({ tipo: 'anillo', mensaje: 'x', cargando: true });
    expect(raiz.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('tipoFantasmaDe', () => {
  const de = (opcion: object) => tipoFantasmaDe(opcion as ChartOption);

  it('infiere el tipo desde la serie', () => {
    expect(de({ series: [{ type: 'pie' }] })).toBe('anillo');
    expect(de({ series: [{ type: 'bar' }] })).toBe('barras');
    expect(de({ yAxis: { type: 'category' }, series: [{ type: 'bar' }] })).toBe('barras-horizontales');
    expect(de({ series: [{ type: 'line' }] })).toBe('linea');
    expect(de({ series: [{ type: 'line', areaStyle: {} }] })).toBe('area');
    expect(de({})).toBe('barras');
  });
});
