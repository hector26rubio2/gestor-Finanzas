import { DestroyRef, InjectionToken, type Signal } from '@angular/core';

export interface DeudaVinculable {
  id: string;
  producto: number | null;
  tasaMensual: number | null;
  tasaMoraMensualPropia?: number | null;
  cuotaActual: number | null;
  totalCuotas: number | null;
}

export interface DeudasDelFormulario {
  deudas: Signal<readonly DeudaVinculable[]>;
  solicitar(destino: DestroyRef): void;
  soltar(destino: DestroyRef): void;
}

export const DEUDAS_DEL_FORMULARIO = new InjectionToken<DeudasDelFormulario>('DEUDAS_DEL_FORMULARIO');
