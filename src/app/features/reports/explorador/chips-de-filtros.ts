import type { UiOption } from '@ui/select';

export type FiltroDelExplorador = 'periodo' | 'cuenta' | 'categoria' | 'flujo';

export interface ChipDeFiltro {
  readonly id: FiltroDelExplorador;
  readonly etiqueta: string;
  readonly activo: boolean;
}

export interface EntradaDeChips {
  readonly preset: string;
  readonly presets: readonly UiOption[];
  readonly etiquetaDelRango: string;
  readonly cuenta: string;
  readonly cuentas: readonly UiOption[];
  readonly categoria: string;
  readonly categorias: readonly UiOption[];
  readonly flujo: string;
  readonly flujos: readonly UiOption[];
}

const TODO = 'all';

const etiquetaDe = (opciones: readonly UiOption[], valor: string): string =>
  opciones.find((opcion) => opcion.value === valor)?.label ?? valor;

export function chipsDeFiltros(entrada: EntradaDeChips): readonly ChipDeFiltro[] {
  return [
    {
      id: 'periodo',
      etiqueta: entrada.preset === 'custom' ? entrada.etiquetaDelRango : etiquetaDe(entrada.presets, entrada.preset),
      activo: true,
    },
    { id: 'cuenta', etiqueta: etiquetaDe(entrada.cuentas, entrada.cuenta), activo: entrada.cuenta !== TODO },
    {
      id: 'categoria',
      etiqueta: etiquetaDe(entrada.categorias, entrada.categoria),
      activo: entrada.categoria !== TODO,
    },
    { id: 'flujo', etiqueta: etiquetaDe(entrada.flujos, entrada.flujo), activo: entrada.flujo !== TODO },
  ];
}
