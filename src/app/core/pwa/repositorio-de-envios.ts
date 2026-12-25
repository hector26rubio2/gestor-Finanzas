import { Injectable } from '@angular/core';

export interface EnvioPendiente {
  readonly id: string;
  readonly usuario: string;
  readonly organizacion: string;
  readonly ruta: string;
  readonly cuerpo: unknown;
  readonly creado: number;
  readonly rechazo?: string;
}

interface EnvioCifrado {
  readonly id: string;
  readonly iv: Uint8Array<ArrayBuffer>;
  readonly datos: ArrayBuffer;
}

const BASE = 'finanzas-envios-v1';
const ENVIOS = 'envios';
const LLAVES = 'llaves';
const LLAVE = 'principal';

@Injectable({ providedIn: 'root' })
export class RepositorioDeEnvios {
  private base: Promise<IDBDatabase> | null = null;

  async guardar(envio: EnvioPendiente): Promise<void> {
    const llave = await this.llave();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const datos = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      llave,
      new TextEncoder().encode(JSON.stringify(envio)),
    );
    await this.enTransaccion(ENVIOS, 'readwrite', (almacen) => almacen.put({ id: envio.id, iv, datos }));
    void navigator.storage?.persist?.();
  }

  async listar(): Promise<readonly EnvioPendiente[]> {
    const cifrados = await this.enTransaccion<EnvioCifrado[]>(ENVIOS, 'readonly', (almacen) => almacen.getAll());
    if (cifrados.length === 0) return [];
    const llave = await this.llave();
    const envios = await Promise.all(cifrados.map((cifrado) => abrirEnvio(cifrado, llave)));
    return envios.sort((a, b) => a.creado - b.creado);
  }

  async borrar(id: string): Promise<void> {
    await this.enTransaccion(ENVIOS, 'readwrite', (almacen) => almacen.delete(id));
  }

  private async llave(): Promise<CryptoKey> {
    const existente = await this.enTransaccion<CryptoKey | undefined>(LLAVES, 'readonly', (a) => a.get(LLAVE));
    if (existente) return existente;
    const nueva = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await this.enTransaccion(LLAVES, 'readwrite', (almacen) => {
      const consulta = almacen.get(LLAVE);
      consulta.onsuccess = () => {
        if (!consulta.result) almacen.put(nueva, LLAVE);
      };
      return consulta;
    });
    return this.enTransaccion<CryptoKey>(LLAVES, 'readonly', (almacen) => almacen.get(LLAVE));
  }

  private async enTransaccion<T>(
    almacen: string,
    modo: IDBTransactionMode,
    pedir: (almacen: IDBObjectStore) => IDBRequest,
  ): Promise<T> {
    const base = await this.abrir();
    return new Promise<T>((resolver, rechazar) => {
      const transaccion = base.transaction(almacen, modo, { durability: 'strict' });
      const pedido = pedir(transaccion.objectStore(almacen));
      transaccion.oncomplete = () => resolver(pedido.result as T);
      transaccion.onerror = transaccion.onabort = () => rechazar(transaccion.error);
    });
  }

  private abrir(): Promise<IDBDatabase> {
    this.base ??= new Promise<IDBDatabase>((resolver, rechazar) => {
      const apertura = indexedDB.open(BASE, 1);
      apertura.onupgradeneeded = () => {
        apertura.result.createObjectStore(ENVIOS, { keyPath: 'id' });
        apertura.result.createObjectStore(LLAVES);
      };
      apertura.onsuccess = () => {
        apertura.result.onclose = () => (this.base = null);
        resolver(apertura.result);
      };
      apertura.onerror = () => {
        this.base = null;
        rechazar(apertura.error);
      };
    });
    return this.base;
  }
}

async function abrirEnvio({ iv, datos }: EnvioCifrado, llave: CryptoKey): Promise<EnvioPendiente> {
  const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, llave, datos);
  return JSON.parse(new TextDecoder().decode(claro)) as EnvioPendiente;
}
