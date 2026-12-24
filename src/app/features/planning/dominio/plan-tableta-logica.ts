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
