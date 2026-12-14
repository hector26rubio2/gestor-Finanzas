export interface OpcionDePlan {
  readonly value: string;
  readonly label: string;
}

export interface EscenarioDeComparacion {
  readonly id: string;
  readonly nombre: string;
}

export interface EntradaDeMenuDePlan {
  readonly opciones: readonly OpcionDePlan[];
  readonly seleccion: string;
  readonly escenarios: readonly EscenarioDeComparacion[];
  readonly ocultos: ReadonlySet<string>;
}

export interface ItemDePlan {
  readonly id: string;
  readonly label: string;
  readonly activo: boolean;
}

export interface ItemDeComparacion extends ItemDePlan {
  readonly borrable: boolean;
}

export interface MenuDePlan {
  readonly disparador: string;
  readonly planes: readonly ItemDePlan[];
  readonly comparar: readonly ItemDeComparacion[];
}

export type DestinoDeGuardado = 'plan' | 'escenario';

const ESCENARIOS_FIJOS: ReadonlySet<string> = new Set(['actual', 'base']);

export function menuDePlan(entrada: EntradaDeMenuDePlan): MenuDePlan {
  const planes = entrada.opciones.map((opcion) => ({
    id: opcion.value,
    label: opcion.label,
    activo: opcion.value === entrada.seleccion,
  }));
  const elegido = planes.find((plan) => plan.activo) ?? planes[0];
  return {
    disparador: elegido?.label ?? '',
    planes,
    comparar: entrada.escenarios.map((escenario) => ({
      id: escenario.id,
      label: escenario.nombre,
      activo: !entrada.ocultos.has(escenario.id),
      borrable: !ESCENARIOS_FIJOS.has(escenario.id),
    })),
  };
}

export function destinosDeGuardado(puedeCrearPlan: boolean): {
  readonly destinos: readonly DestinoDeGuardado[];
  readonly porDefecto: DestinoDeGuardado;
} {
  return puedeCrearPlan
    ? { destinos: ['plan', 'escenario'], porDefecto: 'plan' }
    : { destinos: ['escenario'], porDefecto: 'escenario' };
}
