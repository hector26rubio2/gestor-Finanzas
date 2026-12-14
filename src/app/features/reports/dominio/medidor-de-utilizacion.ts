import { medidor, type ChartPalette } from '@ui/chart';

type Opcion = ReturnType<typeof medidor>;
type SerieDeMedidor = { title?: object } & Record<string, unknown>;

const DESPLAZAMIENTO_DE_ETIQUETA: [number, string] = [0, '70%'];

export function medidorDeUtilizacion(
  palette: ChartPalette,
  porcentaje: number,
  etiqueta: string,
  sano: number,
): Opcion {
  const base = medidor(palette, porcentaje, etiqueta, sano);
  const [serie] = base.series as SerieDeMedidor[];
  return {
    ...base,
    series: [{ ...serie, title: { ...serie.title, offsetCenter: DESPLAZAMIENTO_DE_ETIQUETA } }],
  } as Opcion;
}
