import { addDaysToIso } from '@core/utils/dates';

export type ChipDeFecha = 'hoy' | 'ayer' | 'otra';
export type ChipDeFechaRapida = Exclude<ChipDeFecha, 'otra'>;

export function chipDeFecha(fecha: string, hoy: string): ChipDeFecha {
  if (fecha === hoy) return 'hoy';
  if (fecha === addDaysToIso(hoy, -1)) return 'ayer';
  return 'otra';
}

export function fechaDeChip(chip: ChipDeFechaRapida, hoy: string): string {
  return chip === 'hoy' ? hoy : addDaysToIso(hoy, -1);
}
