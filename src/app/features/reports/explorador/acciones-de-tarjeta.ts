export type AccionDeTarjeta =
  'subir' | 'bajar' | 'ancho' | 'duplicar' | 'editar' | 'tipo' | 'tabla' | 'grafica' | 'descargar' | 'quitar';

export interface ItemDeAccion {
  readonly accion: AccionDeTarjeta;
  readonly deshabilitada: boolean;
}

export interface EntradaDeAcciones {
  readonly primera: boolean;
  readonly ultima: boolean;
  readonly hayTabla: boolean;
  readonly enTabla: boolean;
}

export function accionesDeTarjeta(entrada: EntradaDeAcciones): readonly ItemDeAccion[] {
  const alternarVista: readonly ItemDeAccion[] = entrada.hayTabla
    ? [{ accion: entrada.enTabla ? 'grafica' : 'tabla', deshabilitada: false }]
    : [];
  const descarga: readonly ItemDeAccion[] = entrada.enTabla ? [] : [{ accion: 'descargar', deshabilitada: false }];
  return [
    { accion: 'subir', deshabilitada: entrada.primera },
    { accion: 'bajar', deshabilitada: entrada.ultima },
    { accion: 'ancho', deshabilitada: false },
    ...alternarVista,
    { accion: 'tipo', deshabilitada: false },
    { accion: 'editar', deshabilitada: false },
    { accion: 'duplicar', deshabilitada: false },
    ...descarga,
    { accion: 'quitar', deshabilitada: false },
  ];
}
