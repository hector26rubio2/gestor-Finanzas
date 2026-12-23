import { describe, expect, it } from 'vitest';
import {
  claveDeObjetivo,
  clavesDeMetricas,
  columnasDelObjetivo,
  curvasDelObjetivo,
  filasDelObjetivo,
  graficaDelObjetivo,
  lineasPrincipales,
  mensajeDelObjetivo,
  perfilDeObjetivo,
  type DatosDelObjetivo,
  type TextosDelObjetivo,
} from './objetivo-del-plan';
import { proyectarCdt, proyectarMetaDeAhorro } from './proyeccion-de-metas';

const textos: TextosDelObjetivo = {
  texto: (clave, parametros) => (parametros ? clave + ' ' + Object.values(parametros).join('|') : clave),
  mes: (id) => id,
  dinero: (monto) => '$' + monto,
};

const meses = [
  { id: '2027-01', flujo: 1000 },
  { id: '2027-02', flujo: 1000 },
];

const cifras = (saldo: number, total: number) => ({
  saldo,
  total,
  obligatorio: total,
  abono: 0,
  intereses: 1,
  capital: 2,
  cargos: 3,
  datosIncompletos: false,
});

const deuda = {
  perfil: 'deuda',
  pagos: {
    meses: [
      { id: '2027-01', base: cifras(100, 10), propuesta: cifras(60, 50) },
      { id: '2027-02', base: cifras(0, 0), propuesta: cifras(0, 0) },
      { id: '2027-03', base: cifras(0, 0), propuesta: cifras(0, 0) },
    ],
    mesSinDeudaBase: '2027-02',
    mesSinDeudaPropuesta: null,
  },
} as unknown as DatosDelObjetivo;

describe('perfil del objetivo', () => {
  it.each([
    ['debt', 1, 'debt', 'deuda'],
    ['investment', 1, 'investment', 'inversion'],
    ['vacation', 12, 'vacation', 'ahorro'],
    ['purchase', 1, 'purchase', 'ahorro'],
    ['purchase', 12, 'creditPurchase', 'compra'],
  ])('%s con %i cuotas', (sufijo, cuotas, clave, perfil) => {
    expect(claveDeObjetivo(sufijo, cuotas)).toBe(clave);
    expect(perfilDeObjetivo(claveDeObjetivo(sufijo, cuotas))).toBe(perfil);
  });
});

describe('perfil de deuda', () => {
  it('recorta los meses finales sin saldo ni pagos', () => {
    const filas = filasDelObjetivo(deuda);
    expect(filas.map((f) => f.id)).toEqual(['2027-01']);
    expect(filas[0]).toMatchObject({ base: 100, propuesta: 60, brecha: 40 });
    expect(columnasDelObjetivo('deuda')).toHaveLength(9);
    expect(clavesDeMetricas('deuda')).toEqual(['saldoPropuesto', 'total', 'abono', 'intereses']);
  });

  it('anuncia el fin de deuda y usa el horizonte cuando no llega', () => {
    expect(mensajeDelObjetivo(deuda, '2027-01', textos)).toBe('debtEnd 2027-02|horizon');
  });

  it('sin deudas no produce filas ni mensaje', () => {
    const vacio: DatosDelObjetivo = { perfil: 'deuda', pagos: null };
    expect(filasDelObjetivo(vacio)).toEqual([]);
    expect(mensajeDelObjetivo(vacio, '', textos)).toBe('');
  });

  it('es el único perfil con curvas adicionales', () => {
    expect(curvasDelObjetivo('deuda', textos).map((c) => c.id)).toEqual(['objetivo-pagos', 'objetivo-interes']);
    expect(curvasDelObjetivo('ahorro', textos)).toEqual([]);
  });
});

describe('perfil de inversión', () => {
  it('añade el mes de vencimiento fuera del horizonte', () => {
    const cdt = proyectarCdt(5000, meses, { capital: 1000, tasaAnual: 12, plazoMeses: 6, colchon: 0 });
    const datos: DatosDelObjetivo = { perfil: 'inversion', cdt };
    const filas = filasDelObjetivo(datos);
    expect(filas.map((f) => f.id)).toEqual(['2027-01', '2027-02', '2027-07']);
    expect(filas.at(-1)!.valores['restituido']).toBe(cdt.valorAlVencimiento);
    expect(mensajeDelObjetivo(datos, '2027-01', textos)).toBe('maturity 2027-07|$' + cdt.rendimiento);
  });

  it('sin caja suficiente informa el faltante', () => {
    const cdt = proyectarCdt(0, meses, { capital: 9000, tasaAnual: 12, plazoMeses: 6, colchon: 0 });
    expect(mensajeDelObjetivo({ perfil: 'inversion', cdt }, '2027-01', textos)).toBe('goalMissing $7000');
  });
});

describe('perfil de ahorro', () => {
  const opciones = { objetivo: 1500, aporteMensual: 1000, colchon: 0 };

  it('compone filas y anuncia el mes alcanzado', () => {
    const ahorro = proyectarMetaDeAhorro(0, meses, opciones);
    const datos: DatosDelObjetivo = { perfil: 'ahorro', ahorro };
    expect(filasDelObjetivo(datos).map((f) => f.propuesta)).toEqual([1000, 1500]);
    expect(mensajeDelObjetivo(datos, '2027-01', textos)).toBe('goalReached 2027-02');
  });

  it('añade lo que faltaba en la fecha deseada', () => {
    const ahorro = proyectarMetaDeAhorro(0, meses, { ...opciones, mesObjetivo: '2027-01' });
    expect(mensajeDelObjetivo({ perfil: 'ahorro', ahorro }, '2027-01', textos)).toBe(
      'goalReached 2027-02 goalAtDate $500',
    );
  });
});

describe('perfil de compra financiada', () => {
  const datos: DatosDelObjetivo = {
    perfil: 'compra',
    meses: [{ id: '2027-01', partidas: [], cambios: [], flujo: 0, saldo: 900, flujoPropuesto: 0, saldoPropuesto: 700 }],
    serie: { saldo: [800], capital: [100], interes: [5] },
  };

  it('suma capital e interés en la cuota y compara la caja', () => {
    expect(filasDelObjetivo(datos)).toEqual([
      {
        id: '2027-01',
        base: 0,
        propuesta: 800,
        brecha: -200,
        valores: { saldoCompra: 800, cuotaCompra: 105, saldoCaja: 700 },
      },
    ]);
    expect(mensajeDelObjetivo(datos, '2027-01', textos)).toBe('creditPurchaseHint');
  });

  it('nombra y traza sus dos líneas', () => {
    const lineas = lineasPrincipales('compra', textos);
    expect(lineas.map((l) => l.nombre)).toEqual(['withoutPurchase', 'saldoCompra']);
    const grafica = graficaDelObjetivo(filasDelObjetivo(datos), lineas, {
      locale: 'es-CO',
      mesElegido: '2027-01',
      tema: { muted: 'm', accent: 'a', surface: 's', text: 't' },
      compacto: String,
      importe: String,
    });
    expect((grafica.series as { name: string }[]).map((s) => s.name)).toEqual(['withoutPurchase', 'saldoCompra']);
  });
});
