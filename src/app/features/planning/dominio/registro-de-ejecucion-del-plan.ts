import type { ApiCategory } from '@core/api';
import { buildCategoryOptions } from '../../../shared/movement-form/movement-category-options.factory';
import type { TipoDeAccionDelPlan } from './ejecucion-del-plan';

export type ClaseDeEjecucion = TipoDeAccionDelPlan | 'vacaciones' | 'ingreso' | 'cobroDePrestamo' | 'transferencia';
export type RutaDeRegistro =
  'expense' | 'income' | 'pagoDeDeuda' | 'cobroDePrestamo' | 'transfer' | 'inversion' | 'soloReserva';

const rutaPorAccion: Readonly<Record<ClaseDeEjecucion, RutaDeRegistro>> = {
  compra: 'expense',
  vacaciones: 'expense',
  ingreso: 'income',
  abono: 'pagoDeDeuda',
  cobroDePrestamo: 'cobroDePrestamo',
  transferencia: 'transfer',
  inversion: 'inversion',
  ahorro: 'soloReserva',
};

interface EfectosPrevisibles {
  readonly ingreso: boolean;
  readonly gasto: boolean;
  readonly caja: 'sale' | 'entra' | 'sinEfectoNeto';
  readonly deuda: 'disminuye' | 'porPagarSiFinanciada' | 'sinEfecto';
  readonly patrimonio: 'traslado' | 'sinEfectoDirecto';
  readonly cajaLibre: 'menosDisponible' | 'segunRegistro';
}

/** No contabiliza: describe la ruta real y permite sugerir solo una categoría existente y válida. */
export function prepararRegistroDelPlan(
  clase: ClaseDeEjecucion,
  categorias: readonly ApiCategory[],
  categoriaDeOrigen?: string,
  compraFinanciada = false,
): {
  ruta: RutaDeRegistro;
  categorias: ReturnType<typeof buildCategoryOptions>;
  categoria?: string;
  efectos: EfectosPrevisibles;
} {
  const ruta = rutaPorAccion[clase];
  const opciones = ruta === 'expense' || ruta === 'income' ? buildCategoryOptions(ruta, categorias) : [];
  const categoria = opciones.some((opcion) => opcion.value === categoriaDeOrigen) ? categoriaDeOrigen : undefined;
  return {
    ruta,
    categorias: opciones,
    categoria,
    efectos: {
      ingreso: ruta === 'income',
      gasto: ruta === 'expense',
      caja:
        ruta === 'income' || ruta === 'cobroDePrestamo'
          ? 'entra'
          : ruta === 'pagoDeDeuda' || ruta === 'inversion' || (ruta === 'expense' && !compraFinanciada)
            ? 'sale'
            : 'sinEfectoNeto',
      deuda:
        ruta === 'pagoDeDeuda'
          ? 'disminuye'
          : ruta === 'expense' && compraFinanciada
            ? 'porPagarSiFinanciada'
            : 'sinEfecto',
      patrimonio: ruta === 'inversion' || ruta === 'transfer' ? 'traslado' : 'sinEfectoDirecto',
      cajaLibre: ruta === 'soloReserva' ? 'menosDisponible' : 'segunRegistro',
    },
  };
}
