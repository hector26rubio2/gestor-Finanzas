import type { LoanCardModeKey } from '@core/api/obligations.api';
import type { Movement } from '../../modelo/view-model';

export interface MontoEnDolares {
  readonly monto: number;
  readonly tasa: number;
  readonly tasaExacta?: string;
}

interface DatosBase {
  readonly categoria?: string;
  readonly fecha: string;
  readonly descripcion: string;
}

interface DatosDeCompra extends DatosBase {
  readonly cuentaId: string;
  readonly monto: number;
  readonly categoria: string;
  readonly recurrente: boolean;
  readonly frecuencia?: string;
  readonly cuotas?: number;
  readonly tasaDeCuota?: number;
  readonly balde?: number;
  readonly enDolares?: MontoEnDolares;
  readonly hora?: string;
}

export interface IntencionDeGasto extends DatosDeCompra {
  readonly tipo: 'gasto';
}

export interface IntencionDeIngreso extends DatosDeCompra {
  readonly tipo: 'ingreso';
  readonly contraparteId?: string;
  readonly exigeContraparte?: boolean;
}

export interface ParteDeCompra {
  personaId: string;
  porcentaje: number;
}

export interface IntencionDeCompraParaTercero extends DatosDeCompra {
  readonly tipo: 'compraParaTercero';
  readonly terceroId: string;
  readonly partes?: readonly ParteDeCompra[];
}

export interface ConversionDeDestino {
  readonly monedaDestino?: string;
  readonly montoDestino?: number;
  readonly tasaDestino?: number;
  readonly tasaDestinoExacta?: string;
}

export interface IntencionDeTransferencia extends DatosBase, ConversionDeDestino {
  readonly tipo: 'transferencia';
  readonly origenId: string;
  readonly destinoId: string;
  readonly monto: number;
  readonly tasa?: number;
  readonly tasaExacta?: string;
}

export interface IntencionDeAvance extends DatosBase, ConversionDeDestino {
  readonly tipo: 'avance';
  readonly tarjetaId: string;
  readonly destinoId: string;
  readonly monto: number;
  readonly cuotas?: number;
  readonly tasaDeCuota?: number;
  readonly tasa?: number;
  readonly tasaExacta?: string;
  readonly moneda?: string;
}

export interface IntencionDePagoDeTarjeta extends DatosBase, ConversionDeDestino {
  readonly tipo: 'pagoDeTarjeta';
  readonly origenId: string;
  readonly tarjetaId: string;
  readonly monto: number;
  readonly tasa?: number;
  readonly tasaExacta?: string;
  readonly desglose?: readonly { readonly concepto: number; readonly monto: number }[];
}

export type ProductoDePrestamo = NonNullable<Movement['loanProduct']>;

export interface IntencionDePrestamo extends DatosBase {
  readonly tipo: 'prestamo';
  readonly sentido: 'otorgado' | 'recibido';
  readonly cuentaId: string;
  readonly contraparteId: string;
  readonly monto: number;
  readonly producto?: ProductoDePrestamo;
  readonly tasaMensual?: number;
  readonly tasaMoraMensual?: number;
  readonly plazoMeses?: number;
  readonly modoDeTarjeta?: LoanCardModeKey;
  readonly moneda?: string;
  readonly tasa?: number;
  readonly tasaExacta?: string;
}

export interface IntencionDeTarjetaPrestada extends DatosBase {
  readonly tipo: 'tarjetaPrestada';
  readonly prestamistaId: string;
  readonly monto: number;
  readonly nombreDeTarjeta?: string;
  readonly plazoMeses?: number;
  readonly tasaMensual?: number;
  readonly moneda?: string;
  readonly tasa?: number;
  readonly tasaExacta?: string;
}

export interface IntencionDeCorreccion {
  readonly tipo: 'correccion';
  readonly originalId: string;
  readonly reemplazo: IntencionDeGasto | IntencionDeIngreso;
}

export interface IntencionDeReclasificacion {
  readonly tipo: 'reclasificacion';
  readonly movimientoId: string;
  readonly categoria: string;
  readonly descripcion: string;
}

export type IntencionDeMovimiento =
  | IntencionDeGasto
  | IntencionDeIngreso
  | IntencionDeTransferencia
  | IntencionDeAvance
  | IntencionDePagoDeTarjeta
  | IntencionDePrestamo
  | IntencionDeCompraParaTercero
  | IntencionDeTarjetaPrestada
  | IntencionDeCorreccion
  | IntencionDeReclasificacion;

export type TipoDeIntencion = IntencionDeMovimiento['tipo'];
