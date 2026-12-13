import type { VistaDeReporte } from '@shared/tablero/dashboard-layout.service';
import type { PresetDePeriodo } from './periodos';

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

export const PLANTILLAS: readonly { id: string; preset: PresetDePeriodo }[] = [
  { id: 'monthly', preset: 'month' },
  { id: 'quarterly', preset: 'quarter' },
  { id: 'semiannual', preset: 'last6' },
  { id: 'yearly', preset: 'year' },
  { id: 'last12', preset: 'last12' },
];
