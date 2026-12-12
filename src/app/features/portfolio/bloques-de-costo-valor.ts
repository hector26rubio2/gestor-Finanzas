import type { Investment } from '@core/state';
import { formatReturnRate } from '@core/utils';
import { type TonoDeVariacion, type VariacionDeInversion, variacionDeInversion } from './variacion-de-inversion';

export interface BloqueDeCostoValor {
  readonly id: string;
  readonly nombre: string;
  readonly costo: string;
  readonly valor: string;
  readonly variacion: string;
  readonly tono: TonoDeVariacion;
  readonly clase: string;
  readonly icono: VariacionDeInversion['icono'];
  readonly anchoCosto: number;
  readonly anchoValor: number;
}

const MAXIMO_DE_BLOQUES = 8;

export function bloquesDeCostoValor(
  inversiones: readonly Investment[],
  dinero: (valor: number, moneda: string) => string,
): BloqueDeCostoValor[] {
  return [...inversiones]
    .sort((a, b) => b.value - a.value)
    .slice(0, MAXIMO_DE_BLOQUES)
    .map((inversion) => {
      const mayor = Math.max(inversion.cost, inversion.value);
      const variacion = variacionDeInversion(inversion.value, inversion.cost, inversion.sinValoracion);
      return {
        id: inversion.id,
        nombre: inversion.name,
        costo: dinero(inversion.cost, inversion.currency),
        valor: dinero(inversion.value, inversion.currency),
        variacion: formatReturnRate(inversion.value, inversion.cost),
        tono: variacion.tono,
        clase: variacion.clase,
        icono: variacion.icono,
        anchoCosto: mayor > 0 ? Math.round((inversion.cost / mayor) * 100) : 0,
        anchoValor: mayor > 0 ? Math.round((inversion.value / mayor) * 100) : 0,
      };
    });
}
