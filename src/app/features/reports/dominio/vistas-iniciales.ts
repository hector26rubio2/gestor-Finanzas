import type { VistaDeReporte } from '@shared/tablero/dashboard-layout.service';
import type { PresetDePeriodo } from './periodos';
import { EJEMPLOS_DEL_EXPLORADOR } from './ejemplos-del-explorador';

export const VISTAS_INICIALES: readonly VistaDeReporte[] = [
  {
    id: 'inicial-flujo',
    title: '',
    config: { tipo: 'grouped', dimension: 'date', dimension2: 'flow', measure: 'amount' },
    wide: true,
  },
  {
    id: 'inicial-sankey',
    title: '',
    config: { tipo: 'sankey', dimension: 'account', dimension2: 'category', measure: 'expense' },
    wide: false,
  },
  {
    id: 'inicial-sol',
    title: '',
    config: { tipo: 'sunburst', dimension: 'category', dimension2: 'account', measure: 'expense' },
    wide: false,
  },
  { id: 'inicial-calendario', title: '', config: { tipo: 'calendar', measure: 'expense' }, wide: true },
  { id: 'inicial-cajas', title: '', config: { tipo: 'boxplot', dimension: 'category' }, wide: false },
  {
    id: 'inicial-matriz',
    title: '',
    config: { tipo: 'matrix', dimension: 'weekday', dimension2: 'category', measure: 'expense' },
    wide: false,
  },
];

export const PLANTILLAS: readonly { id: string; preset: PresetDePeriodo; vistas?: readonly VistaDeReporte[] }[] = [
  {
    id: 'gastoPorCategoria',
    preset: 'last6',
    vistas: [
      {
        id: 'gastoPorCategoria-tendencia',
        title: '',
        config: {
          tipo: 'stackedBars',
          dimension: 'date',
          dimension2: 'category',
          measure: 'expense',
          granularity: 'month',
          limit: 8,
        },
        wide: true,
      },
      {
        id: 'gastoPorCategoria-calor',
        title: '',
        config: { tipo: 'matrix', dimension: 'weekday', dimension2: 'category', measure: 'expense', limit: 8 },
        wide: true,
      },
      {
        id: 'gastoPorCategoria-distribucion',
        title: '',
        config: { tipo: 'boxplot', dimension: 'category', limit: 8 },
        wide: false,
      },
    ],
  },
  {
    id: 'actividadPorCuenta',
    preset: 'last6',
    vistas: [
      {
        id: 'actividadPorCuenta-gasto',
        title: '',
        config: {
          tipo: 'grouped',
          dimension: 'date',
          dimension2: 'account',
          measure: 'expense',
          granularity: 'month',
          limit: 8,
        },
        wide: true,
      },
      {
        id: 'actividadPorCuenta-frecuencia',
        title: '',
        config: { tipo: 'matrix', dimension: 'weekday', dimension2: 'account', measure: 'count', limit: 8 },
        wide: true,
      },
    ],
  },
  {
    id: 'movimientosPorPersona',
    preset: 'last12',
    vistas: [
      {
        id: 'movimientosPorPersona-gasto',
        title: '',
        config: {
          tipo: 'stackedBars',
          dimension: 'date',
          dimension2: 'person',
          measure: 'expense',
          granularity: 'month',
          limit: 10,
        },
        wide: true,
      },
      {
        id: 'movimientosPorPersona-frecuencia',
        title: '',
        config: { tipo: 'barH', dimension: 'person', measure: 'count', limit: 10 },
        wide: false,
      },
    ],
  },
  {
    id: 'ritmoFinanciero',
    preset: 'last12',
    vistas: [
      {
        id: 'ritmoFinanciero-neto',
        title: '',
        config: { tipo: 'line', dimension: 'date', measure: 'net', granularity: 'month', limit: 12 },
        wide: true,
      },
      {
        id: 'ritmoFinanciero-salidas',
        title: '',
        config: { tipo: 'matrix', dimension: 'monthOfYear', dimension2: 'weekday', measure: 'expense', limit: 12 },
        wide: true,
      },
      {
        id: 'ritmoFinanciero-ingresos',
        title: '',
        config: { tipo: 'barH', dimension: 'category', measure: 'income', limit: 8 },
        wide: false,
      },
    ],
  },
  {
    id: 'gastoEImpacto',
    preset: 'last6',
    vistas: [
      {
        id: 'impacto-por-categoria',
        title: '',
        wide: true,
        config: { tipo: 'impactMatrix', dimension: 'category', limit: 10 },
      },
      {
        id: 'impacto-concentracion',
        title: '',
        wide: false,
        config: { tipo: 'pareto', dimension: 'category', measure: 'amount', limit: 8 },
      },
      {
        id: 'impacto-dispersion',
        title: '',
        wide: false,
        config: { tipo: 'boxplot', dimension: 'category', variant: 'horizontal', limit: 8 },
      },
    ],
  },
  { id: 'ejemplosDeGraficas', preset: 'last6', vistas: EJEMPLOS_DEL_EXPLORADOR },
  { id: 'monthly', preset: 'month' },
  { id: 'quarterly', preset: 'quarter' },
  { id: 'semiannual', preset: 'last6' },
  { id: 'yearly', preset: 'year' },
  { id: 'last12', preset: 'last12' },
];
