import type { IconName } from '@ui/icon';

export type SeccionDelPlan = 'presupuestos' | 'metas' | 'simulador' | 'escenarios';

export interface DescripcionDeSeccion {
  readonly valor: SeccionDelPlan;
  readonly claveI18n: string;
  readonly icono: IconName;
}

export const SECCIONES_DEL_PLAN: readonly DescripcionDeSeccion[] = [
  { valor: 'presupuestos', claveI18n: 'planning.tablet.section.budgets', icono: 'tag' },
  { valor: 'metas', claveI18n: 'planning.tablet.section.goals', icono: 'flag' },
  { valor: 'simulador', claveI18n: 'planning.tablet.section.simulator', icono: 'planning' },
  { valor: 'escenarios', claveI18n: 'planning.tablet.section.scenarios', icono: 'layers' },
];

export function circunferenciaDelAnillo(radio: number): number {
  return 2 * Math.PI * radio;
}

export function trazoDelAnillo(porcentaje: number, radio: number): number {
  const acotado = Math.min(100, Math.max(0, porcentaje));
  return (circunferenciaDelAnillo(radio) * acotado) / 100;
}
