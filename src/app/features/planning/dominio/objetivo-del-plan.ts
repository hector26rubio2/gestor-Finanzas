import type { ChartOption } from '@ui/chart';
import { cierreDelMes, escalaTemporalDelPlan, franjaDelMes, mesesConDeuda } from './escala-temporal-del-plan';
import type { MesDeLiquidez } from './liquidez-del-plan';
import type { proyectarCdt, proyectarMetaDeAhorro } from './proyeccion-de-metas';
import type { proyectarPagosDelPlan } from './proyeccion-de-pagos';

export type ClaveDeObjetivo = 'debt' | 'investment' | 'purchase' | 'vacation' | 'creditPurchase';

export type PerfilDeObjetivo = 'deuda' | 'inversion' | 'ahorro' | 'compra';

export interface FilaDeObjetivo {
  readonly id: string;
  readonly base: number;
  readonly propuesta: number;
  readonly brecha: number;
  readonly valores: Readonly<Record<string, number>>;
}

type Pagos = ReturnType<typeof proyectarPagosDelPlan>;
type Cdt = ReturnType<typeof proyectarCdt>;
type Ahorro = ReturnType<typeof proyectarMetaDeAhorro>;

export interface SerieDeCompra {
  readonly saldo: readonly number[];
  readonly capital: readonly number[];
  readonly interes: readonly number[];
}

export type DatosDelObjetivo =
  | { readonly perfil: 'deuda'; readonly pagos: Pagos | null }
  | { readonly perfil: 'inversion'; readonly cdt: Cdt | null }
  | { readonly perfil: 'compra'; readonly meses: readonly MesDeLiquidez[]; readonly serie: SerieDeCompra | null }
  | { readonly perfil: 'ahorro'; readonly ahorro: Ahorro | null };

export interface TextosDelObjetivo {
  texto(clave: string, parametros?: Record<string, string | number>): string;
  mes(id: string): string;
  dinero(monto: number): string;
}

export interface LineaDeObjetivo {
  readonly nombre: string;
  readonly dato: (fila: FilaDeObjetivo, indice: number) => number | null;
}

export interface EstiloDeObjetivo {
  readonly locale: string;
  readonly mesElegido: string;
  readonly tema: {
    readonly muted: string;
    readonly accent: string;
    readonly surface: string;
    readonly text: string;
  };
  compacto(monto: number): string;
  importe(valor: unknown): string;
}

const COLUMNAS: Record<PerfilDeObjetivo, readonly string[]> = {
  deuda: [
    'saldoBase',
    'saldoPropuesto',
    'obligatorioBase',
    'obligatorio',
    'abono',
    'total',
    'intereses',
    'capital',
    'cargos',
  ],
  inversion: ['invertido', 'ganancia', 'valor', 'restituido'],
  compra: ['saldoCompra', 'cuotaCompra', 'saldoCaja'],
  ahorro: ['meta', 'apartado', 'aporte', 'pendiente', 'saldoCaja'],
};

const METRICAS: Record<PerfilDeObjetivo, readonly string[]> = {
  deuda: ['saldoPropuesto', 'total', 'abono', 'intereses'],
  inversion: ['invertido', 'ganancia', 'valor', 'restituido'],
  compra: ['saldoCompra', 'cuotaCompra', 'saldoCaja'],
  ahorro: ['meta', 'aporte', 'pendiente', 'saldoCaja'],
};

const LINEAS_PRINCIPALES: Record<PerfilDeObjetivo, readonly [string, string]> = {
  deuda: ['saldoBase', 'saldoPropuesto'],
  inversion: ['principal', 'valor'],
  compra: ['withoutPurchase', 'saldoCompra'],
  ahorro: ['meta', 'apartado'],
};

export function claveDeObjetivo(sufijo: string, cuotasDeCompra: number): ClaveDeObjetivo {
  if (sufijo === 'purchase' && cuotasDeCompra > 1) return 'creditPurchase';
  return sufijo as ClaveDeObjetivo;
}

export function perfilDeObjetivo(clave: ClaveDeObjetivo): PerfilDeObjetivo {
  if (clave === 'debt') return 'deuda';
  if (clave === 'investment') return 'inversion';
  if (clave === 'creditPurchase') return 'compra';
  return 'ahorro';
}

export const columnasDelObjetivo = (perfil: PerfilDeObjetivo): readonly string[] => COLUMNAS[perfil];

export const clavesDeMetricas = (perfil: PerfilDeObjetivo): readonly string[] => METRICAS[perfil];

export function filasDelObjetivo(datos: DatosDelObjetivo): readonly FilaDeObjetivo[] {
  switch (datos.perfil) {
    case 'deuda':
      return datos.pagos ? filasDeDeuda(datos.pagos) : [];
    case 'inversion':
      return datos.cdt ? filasDeInversion(datos.cdt) : [];
    case 'compra':
      return datos.serie ? filasDeCompra(datos.meses, datos.serie) : [];
    case 'ahorro':
      return datos.ahorro ? filasDeAhorro(datos.ahorro) : [];
  }
}

function filasDeDeuda(pagos: Pagos): readonly FilaDeObjetivo[] {
  return mesesConDeuda(pagos.meses).map(({ id, base, propuesta }) => ({
    id,
    base: base.saldo,
    propuesta: propuesta.saldo,
    brecha: base.saldo - propuesta.saldo,
    valores: {
      saldoBase: base.saldo,
      saldoPropuesto: propuesta.saldo,
      obligatorioBase: base.obligatorio,
      obligatorio: propuesta.obligatorio,
      abono: propuesta.abono,
      total: propuesta.total,
      intereses: propuesta.intereses,
      capital: propuesta.capital,
      cargos: propuesta.cargos,
    },
  }));
}

function filasDeInversion(cdt: Cdt): readonly FilaDeObjetivo[] {
  const filas: FilaDeObjetivo[] = cdt.puntos.map((p) => ({
    id: p.id,
    base: cdt.mesConstitucion && p.id >= cdt.mesConstitucion ? cdt.capital : 0,
    propuesta: p.valorContratado,
    brecha: p.valorContratado > 0 ? p.valorContratado - cdt.capital : -cdt.faltante,
    valores: {
      invertido: p.capitalInvertido,
      ganancia: p.valorContratado > 0 ? p.valorContratado - cdt.capital : 0,
      valor: p.valorContratado,
      restituido: p.restituido,
    },
  }));
  if (cdt.mesVencimiento && !filas.some((m) => m.id === cdt.mesVencimiento) && cdt.valorAlVencimiento != null) {
    filas.push({
      id: cdt.mesVencimiento,
      base: cdt.capital,
      propuesta: cdt.valorAlVencimiento,
      brecha: cdt.rendimiento ?? 0,
      valores: {
        invertido: 0,
        ganancia: cdt.rendimiento ?? 0,
        valor: cdt.valorAlVencimiento,
        restituido: cdt.valorAlVencimiento,
      },
    });
  }
  return filas;
}

function filasDeCompra(meses: readonly MesDeLiquidez[], serie: SerieDeCompra): readonly FilaDeObjetivo[] {
  return meses.map((m, i) => {
    const saldo = serie.saldo[i] ?? 0;
    const cuota = (serie.capital[i] ?? 0) + (serie.interes[i] ?? 0);
    return {
      id: m.id,
      base: 0,
      propuesta: saldo,
      brecha: m.saldoPropuesto - m.saldo,
      valores: { saldoCompra: saldo, cuotaCompra: cuota, saldoCaja: m.saldoPropuesto },
    };
  });
}

function filasDeAhorro(ahorro: Ahorro): readonly FilaDeObjetivo[] {
  return ahorro.puntos.map((p) => ({
    id: p.id,
    base: ahorro.objetivo,
    propuesta: p.acumulado,
    brecha: p.faltante,
    valores: {
      meta: ahorro.objetivo,
      apartado: p.acumulado,
      aporte: p.aporte,
      pendiente: p.faltante,
      saldoCaja: p.cajaLibre,
    },
  }));
}

export function mensajeDelObjetivo(datos: DatosDelObjetivo, mesElegido: string, textos: TextosDelObjetivo): string {
  switch (datos.perfil) {
    case 'deuda':
      return datos.pagos ? mensajeDeDeuda(datos.pagos, mesElegido, textos) : '';
    case 'inversion':
      return datos.cdt ? mensajeDeInversion(datos.cdt, textos) : '';
    case 'compra':
      return textos.texto('creditPurchaseHint');
    case 'ahorro':
      return datos.ahorro ? mensajeDeAhorro(datos.ahorro, textos) : '';
  }
}

function mensajeDeDeuda(pagos: Pagos, mesElegido: string, textos: TextosDelObjetivo): string {
  const fila = pagos.meses.find((f) => f.id === mesElegido);
  if (fila?.propuesta.datosIncompletos) return textos.texto('incomplete');
  return textos.texto('debtEnd', {
    base: textos.mes(pagos.mesSinDeudaBase ?? '') || textos.texto('horizon'),
    proposal: textos.mes(pagos.mesSinDeudaPropuesta ?? '') || textos.texto('horizon'),
  });
}

function mensajeDeInversion(cdt: Cdt, textos: TextosDelObjetivo): string {
  return cdt.mesVencimiento
    ? textos.texto('maturity', { month: textos.mes(cdt.mesVencimiento), amount: textos.dinero(cdt.rendimiento ?? 0) })
    : textos.texto('goalMissing', { amount: textos.dinero(cdt.faltante) });
}

function mensajeDeAhorro(ahorro: Ahorro, textos: TextosDelObjetivo): string {
  const falta = ahorro.faltanteEnFecha ?? ahorro.faltante;
  if (!ahorro.mesAlcanzado) return textos.texto('goalMissing', { amount: textos.dinero(ahorro.faltante) });
  const alcanzada = textos.texto('goalReached', { month: textos.mes(ahorro.mesAlcanzado) });
  return falta > 0 ? alcanzada + ' ' + textos.texto('goalAtDate', { amount: textos.dinero(falta) }) : alcanzada;
}

export function lineasPrincipales(perfil: PerfilDeObjetivo, textos: TextosDelObjetivo): readonly LineaDeObjetivo[] {
  const [base, propuesta] = LINEAS_PRINCIPALES[perfil];
  return [
    { nombre: textos.texto(base), dato: (f) => f.base },
    { nombre: textos.texto(propuesta), dato: (f) => f.propuesta },
  ];
}

export function curvasDelObjetivo(perfil: PerfilDeObjetivo, textos: TextosDelObjetivo) {
  if (perfil !== 'deuda') return [];
  const linea = (clave: string): LineaDeObjetivo => ({ nombre: textos.texto(clave), dato: (f) => f.valores[clave] });
  return [
    { id: 'objetivo-pagos', etiqueta: textos.texto('total'), lineas: [linea('obligatorioBase'), linea('total')] },
    { id: 'objetivo-interes', etiqueta: textos.texto('intereses'), lineas: [linea('intereses'), linea('capital')] },
  ];
}

export function graficaDelObjetivo(
  filas: readonly FilaDeObjetivo[],
  lineas: readonly LineaDeObjetivo[],
  estilo: EstiloDeObjetivo,
): ChartOption {
  const { tema, mesElegido } = estilo;
  return {
    animation: false,
    color: [tema.muted, tema.accent],
    ...escalaTemporalDelPlan(
      filas.map((f) => f.id),
      estilo.locale,
      tema.muted,
      tema.surface,
    ),
    grid: { top: 36, left: 12, right: 12, bottom: 36, containLabel: true },
    legend: { top: 0, textStyle: { color: tema.text } },
    tooltip: { trigger: 'axis', valueFormatter: (valor: unknown) => estilo.importe(valor) },
    yAxis: {
      type: 'value',
      axisLabel: { color: tema.muted, formatter: (valor: number) => estilo.compacto(valor) },
    },
    series: lineas.map(({ nombre, dato }, i) => ({
      name: nombre,
      type: 'line' as const,
      symbol: 'circle',
      ...(!i ? franjaDelMes(mesElegido, tema.accent) : {}),
      lineStyle: { type: i === 0 && lineas.length > 1 ? ('dashed' as const) : ('solid' as const) },
      data: filas.map((f, j) => ({
        id: f.id,
        value: [cierreDelMes(f.id), dato(f, j)],
        symbolSize: f.id === mesElegido ? 10 : 4,
      })),
    })),
  };
}
