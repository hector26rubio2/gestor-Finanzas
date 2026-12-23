import { Injectable, signal } from '@angular/core';

const MARCA = 'finanzas.cierre.v1';
const INGRESO_GOOGLE = 'finanzas.ingreso.google.v1';
const INGRESO_ACTUAL = 'finanzas.ingreso.actual.v1';
export const RETORNO_DE_INGRESO = 'finIngreso';
const IDENTIFICADOR = /^[0-9a-f]{32}$/;

export interface IntentoDeAcceso {
  readonly id: string;
  readonly cierre: string | null;
}

interface CierreLocal {
  readonly id: string;
  readonly compartido: boolean;
  readonly confirmado: boolean;
}

function identificador(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (valor) => valor.toString(16).padStart(2, '0')).join(
    '',
  );
}

@Injectable({ providedIn: 'root' })
export class BloqueoDeSesion {
  readonly estado = signal<CierreLocal | null>(null);
  private respaldoEnMemoria: { id: string; anterior: string | null } | null = null;
  private abiertoEnMemoria: string | null = null;
  private confirmadoEnMemoria: string | null = null;
  private intentoEnMemoria: string | null = null;

  private leer(tipo: 'localStorage' | 'sessionStorage', clave: string): string | null {
    try {
      return window[tipo].getItem(clave);
    } catch {
      return null;
    }
  }

  private escribir(tipo: 'localStorage' | 'sessionStorage', clave: string, valor: string): boolean {
    try {
      window[tipo].setItem(clave, valor);
      return true;
    } catch {
      return false;
    }
  }

  private borrar(tipo: 'localStorage' | 'sessionStorage', clave: string): void {
    try {
      window[tipo].removeItem(clave);
    } catch {}
  }

  private ultimo(): string | null {
    const local = this.leer('localStorage', MARCA);
    let respaldo = this.respaldoEnMemoria;
    try {
      respaldo ??= JSON.parse(this.leer('sessionStorage', MARCA) ?? 'null');
    } catch {}
    // Si escribir en el origen falló (p. ej. cuota), la marca previa no cancela el nuevo cierre de esta pestaña.
    if (respaldo && IDENTIFICADOR.test(respaldo.id) && (!local || local === respaldo.anterior)) return respaldo.id;
    return local && IDENTIFICADOR.test(local) ? local : null;
  }

  private abierto(id: string): string {
    return `${MARCA}.abierto.${id}`;
  }

  private confirmado(id: string): string {
    return `${MARCA}.confirmado.${id}`;
  }

  cerrar(): string {
    const anterior = this.ultimo();
    const id = identificador();
    const anteriorEnOrigen = this.leer('localStorage', MARCA);
    const compartido = this.escribir('localStorage', MARCA, id);
    this.respaldoEnMemoria = compartido ? null : { id, anterior: anteriorEnOrigen };
    if (this.respaldoEnMemoria) this.escribir('sessionStorage', MARCA, JSON.stringify(this.respaldoEnMemoria));
    else this.borrar('sessionStorage', MARCA);
    this.abiertoEnMemoria = null;
    this.confirmadoEnMemoria = null;
    this.borrar('sessionStorage', INGRESO_GOOGLE);
    this.intentoEnMemoria = null;
    this.borrar('sessionStorage', INGRESO_ACTUAL);
    this.estado.set({ id, compartido, confirmado: false });

    if (compartido && anterior) {
      this.borrar('localStorage', this.abierto(anterior));
      this.borrar('localStorage', this.confirmado(anterior));
    }
    return id;
  }

  confirmarCierre(id: string): void {
    // No reescribir el marcador: una confirmación tardía solo puede afectar su propio cierre.
    if (this.ultimo() !== id) return;
    this.confirmadoEnMemoria = id;
    if (!this.escribir('localStorage', this.confirmado(id), '1'))
      this.escribir('sessionStorage', this.confirmado(id), '1');
    this.sincronizar();
  }

  sincronizar(): boolean {
    const id = this.ultimo();
    if (!id) return this.estado() !== null;
    if (
      this.abiertoEnMemoria === id ||
      this.leer('localStorage', this.abierto(id)) === '1' ||
      this.leer('sessionStorage', this.abierto(id)) === '1'
    ) {
      // Que otra pestaña entre no reabre automáticamente esta pestaña ya cerrada.
      return this.estado() !== null;
    }
    const compartido = this.leer('localStorage', MARCA) === id;
    const confirmado =
      this.confirmadoEnMemoria === id ||
      this.leer('localStorage', this.confirmado(id)) === '1' ||
      this.leer('sessionStorage', this.confirmado(id)) === '1';
    const actual = this.estado();
    if (actual?.id !== id || actual.compartido !== compartido || actual.confirmado !== confirmado)
      this.estado.set({ id, compartido, confirmado });
    return true;
  }

  inicioExplicito(): IntentoDeAcceso {
    const id = identificador();
    this.intentoEnMemoria = id;
    this.escribir('sessionStorage', INGRESO_ACTUAL, id);
    return { id, cierre: this.ultimo() };
  }

  sigueVigente(intento: IntentoDeAcceso): boolean {
    return (
      this.ultimo() === intento.cierre &&
      (this.intentoEnMemoria ?? this.leer('sessionStorage', INGRESO_ACTUAL)) === intento.id
    );
  }

  abrirTrasConfirmacion(intento: IntentoDeAcceso): boolean {
    if (!this.sigueVigente(intento)) return false;
    if (intento.cierre) {
      this.abiertoEnMemoria = intento.cierre;
      if (!this.escribir('localStorage', this.abierto(intento.cierre), '1'))
        this.escribir('sessionStorage', this.abierto(intento.cierre), '1');
      if (!this.sigueVigente(intento)) return false;
    }
    this.intentoEnMemoria = null;
    this.borrar('sessionStorage', INGRESO_ACTUAL);
    this.estado.set(null);
    return true;
  }

  guardarRetornoGoogle(intento: IntentoDeAcceso): boolean {
    return this.escribir('sessionStorage', INGRESO_GOOGLE, JSON.stringify(intento));
  }

  tomarRetornoGoogle(id: string, fallo: boolean): IntentoDeAcceso | null {
    const guardado = this.leer('sessionStorage', INGRESO_GOOGLE);
    this.borrar('sessionStorage', INGRESO_GOOGLE);
    if (fallo || !guardado || !IDENTIFICADOR.test(id)) return null;
    try {
      const intento = JSON.parse(guardado) as IntentoDeAcceso;
      return intento.id === id && this.sigueVigente(intento) ? intento : null;
    } catch {
      return null;
    }
  }

  perteneceAlBloqueo(clave: string | null): boolean {
    return clave === null || clave === MARCA || clave.startsWith(`${MARCA}.`);
  }
}
