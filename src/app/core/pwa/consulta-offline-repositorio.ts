/** Copia de lectura, nunca una sesión. El almacenamiento persistente no contiene
 * credenciales, claves de descifrado, nombres de cuenta en claro ni tokens. */
export interface SaldoOffline {
  readonly nombre: string;
  readonly tipo: 'cuenta' | 'tarjeta';
  readonly importe: string;
  readonly moneda: string;
}
export interface CopiaOffline {
  readonly organizacion: string;
  readonly monedaBase: string;
  readonly fechaDeSaldos: string;
  readonly saldos: readonly SaldoOffline[];
}
export interface ConfirmacionOffline {
  readonly alcance: string;
  readonly confirmadaEn: number;
  readonly expiraEn: number;
  readonly copia: CopiaOffline;
}
interface Metadatos {
  readonly version: 1;
  readonly epoca: string;
  readonly alcance: string;
  readonly confirmadaEn: number;
  readonly expiraEn: number;
}
interface RegistroOffline {
  readonly revision: string;
  readonly meta: Metadatos;
  readonly sal: Uint8Array<ArrayBuffer>;
  readonly iv: Uint8Array<ArrayBuffer>;
  readonly cifrado: ArrayBuffer;
}
export interface LecturaOffline {
  readonly copia: CopiaOffline;
  readonly alcance: string;
  readonly confirmadaEn: number;
  readonly expiraEn: number;
  readonly revision: string;
}

const BASE = 'finanzas-consulta-offline-v1';
const ALMACEN = 'copia';
const CLAVE = 'actual';
// Únicamente marcador aleatorio para invalidar entre pestañas y ante un fallo
// de borrado de IndexedDB. No contiene información financiera ni identidad.
export const EPOCA_OFFLINE = 'finanzas.consulta-offline.epoca.v1';
export const MAXIMO_OFFLINE_MS = 8 * 60 * 60 * 1000;
const ITERACIONES = 600_000;
const encoder = new TextEncoder();
const HEX64 = /^[a-f0-9]{64}$/;
const UUID = /^[a-f0-9-]{36}$/;
const errorOffline = () => new Error('No hay una copia offline válida o no pudo desbloquearse.');

export async function huellaDeAlcance(partes: readonly unknown[]): Promise<string> {
  const huella = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(partes)));
  return Array.from(new Uint8Array(huella), (v) => v.toString(16).padStart(2, '0')).join('');
}

function datosAsociados(meta: Metadatos, revision: string): Uint8Array<ArrayBuffer> {
  return encoder.encode(
    JSON.stringify([meta.version, meta.epoca, meta.alcance, meta.confirmadaEn, meta.expiraEn, revision]),
  );
}
async function claveDe(frase: string, sal: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  if (frase.length < 12 || frase.length > 256 || !frase.trim()) throw errorOffline();
  const bruto = encoder.encode(frase);
  try {
    const material = await crypto.subtle.importKey('raw', bruto, 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERACIONES, salt: sal },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  } finally {
    bruto.fill(0);
  }
}
function vigente(meta: Metadatos, epoca: string | null, ahora: number): boolean {
  return (
    meta.version === 1 &&
    UUID.test(meta.epoca) &&
    meta.epoca === epoca &&
    HEX64.test(meta.alcance) &&
    Number.isFinite(meta.confirmadaEn) &&
    Number.isFinite(meta.expiraEn) &&
    meta.confirmadaEn <= ahora &&
    meta.expiraEn > ahora &&
    meta.expiraEn - meta.confirmadaEn <= MAXIMO_OFFLINE_MS
  );
}
function validarCopia(valor: unknown): valor is CopiaOffline {
  if (!valor || typeof valor !== 'object') return false;
  const v = valor as CopiaOffline;
  return (
    typeof v.organizacion === 'string' &&
    v.organizacion.length <= 300 &&
    /^[A-Z]{3}$/.test(v.monedaBase) &&
    /^\d{4}-\d{2}-\d{2}$/.test(v.fechaDeSaldos) &&
    Array.isArray(v.saldos) &&
    v.saldos.length <= 500 &&
    v.saldos.every(
      (s) =>
        !!s &&
        typeof s.nombre === 'string' &&
        s.nombre.length <= 300 &&
        ['cuenta', 'tarjeta'].includes(s.tipo) &&
        typeof s.importe === 'string' &&
        /^-?\d{1,30}(\.\d{1,8})?$/.test(s.importe) &&
        /^[A-Z]{3}$/.test(s.moneda),
    )
  );
}

function abrirBase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BASE, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(ALMACEN);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(errorOffline());
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

function operar<T>(
  db: IDBDatabase,
  modo: IDBTransactionMode,
  accion: (store: IDBObjectStore, resolver: (resultado: T) => void) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ALMACEN, modo);
    let valor: T;
    tx.oncomplete = () => resolve(valor);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? errorOffline());
    try {
      accion(tx.objectStore(ALMACEN), (v) => {
        valor = v;
      });
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}
async function leerRegistro(): Promise<RegistroOffline | undefined> {
  const db = await abrirBase();
  try {
    return await operar(db, 'readonly', (s, r) => {
      const req = s.get(CLAVE);
      req.onsuccess = () => r(req.result as RegistroOffline | undefined);
    });
  } finally {
    db.close();
  }
}
function epocaActual(): string | null {
  try {
    return localStorage.getItem(EPOCA_OFFLINE);
  } catch {
    return null;
  }
}
function nuevaEpoca(): string {
  const epoca = crypto.randomUUID();
  localStorage.setItem(EPOCA_OFFLINE, epoca);
  if (epocaActual() !== epoca) throw errorOffline();
  return epoca;
}
async function borrarRegistro(): Promise<void> {
  const db = await abrirBase();
  try {
    await operar<void>(db, 'readwrite', (s, r) => {
      s.delete(CLAVE);
      r();
    });
  } finally {
    db.close();
  }
}

export class RepositorioConsultaOffline {
  async disponible(ahora = Date.now()): Promise<boolean> {
    try {
      if (!epocaActual()) return false;
      const registro = await leerRegistro();
      return !!registro && vigente(registro.meta, epocaActual(), ahora);
    } catch {
      return false;
    }
  }

  /** Desautoriza sin esperar al trabajo asíncrono: un descifrado/guardado
   * iniciado con una época anterior no puede volver a publicar una copia. */
  async invalidar(): Promise<void> {
    if (!epocaActual()) return;
    let marcaValida = false;
    try {
      nuevaEpoca();
      marcaValida = true;
    } catch {}
    try {
      await borrarRegistro();
    } catch (error) {
      if (!marcaValida) throw error;
    }
  }

  async validarAlcance(alcance: string, ahora = Date.now()): Promise<void> {
    if (!epocaActual()) return;
    const registro = await leerRegistro();
    if (registro && (!vigente(registro.meta, epocaActual(), ahora) || registro.meta.alcance !== alcance)) {
      // No borrar una copia nueva que otra pestaña guardó tras esta lectura.
      const db = await abrirBase();
      try {
        await operar<void>(db, 'readwrite', (s, r) => {
          const req = s.get(CLAVE);
          req.onsuccess = () => {
            if ((req.result as RegistroOffline | undefined)?.revision === registro.revision) {
              try {
                if (epocaActual()) nuevaEpoca();
              } catch {}
              s.delete(CLAVE);
            }
            r();
          };
        });
      } finally {
        db.close();
      }
    }
  }

  async guardar(
    confirmacion: ConfirmacionOffline,
    frase: string,
    siguePermitido: () => boolean,
    ahora = Date.now(),
  ): Promise<void> {
    if (!siguePermitido() || !validarCopia(confirmacion.copia)) throw errorOffline();
    const epoca = epocaActual() ?? nuevaEpoca();
    const meta: Metadatos = {
      version: 1,
      epoca,
      alcance: confirmacion.alcance,
      confirmadaEn: confirmacion.confirmadaEn,
      expiraEn: Math.min(confirmacion.expiraEn, confirmacion.confirmadaEn + MAXIMO_OFFLINE_MS),
    };
    if (!vigente(meta, epoca, ahora)) throw errorOffline();
    const previa = (await leerRegistro())?.revision;
    const sal = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const clave = await claveDe(frase, sal);
    const { organizacion, monedaBase, fechaDeSaldos, saldos } = confirmacion.copia;
    const revision = crypto.randomUUID();
    const plano = encoder.encode(
      JSON.stringify({
        organizacion,
        monedaBase,
        fechaDeSaldos,
        saldos: saldos.map(({ nombre, tipo, importe, moneda }) => ({ nombre, tipo, importe, moneda })),
      }),
    );
    let cifrado: ArrayBuffer;
    try {
      cifrado = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: datosAsociados(meta, revision), tagLength: 128 },
        clave,
        plano,
      );
    } finally {
      plano.fill(0);
    }
    const registro: RegistroOffline = { revision, meta, sal, iv, cifrado };
    const db = await abrirBase();
    try {
      const guardado = await operar<boolean>(db, 'readwrite', (s, r) => {
        const req = s.get(CLAVE);
        req.onsuccess = () => {
          if (
            !siguePermitido() ||
            !vigente(meta, epocaActual(), Date.now()) ||
            (req.result as RegistroOffline | undefined)?.revision !== previa
          ) {
            r(false);
            return;
          }
          s.put(registro, CLAVE);
          r(true);
        };
      });
      if (!guardado) throw errorOffline();
    } finally {
      db.close();
    }
  }

  async desbloquear(frase: string, siguePermitido: () => boolean): Promise<LecturaOffline> {
    if (!siguePermitido()) throw errorOffline();
    const registro = await leerRegistro();
    if (!registro || !vigente(registro.meta, epocaActual(), Date.now())) throw errorOffline();
    const { meta, sal, iv, cifrado, revision } = registro;
    if (
      !(sal instanceof Uint8Array) ||
      sal.length !== 16 ||
      !(iv instanceof Uint8Array) ||
      iv.length !== 12 ||
      !(cifrado instanceof ArrayBuffer) ||
      cifrado.byteLength > 1_000_000 ||
      cifrado.byteLength < 16
    )
      throw errorOffline();
    try {
      const clave = await claveDe(frase, sal);
      const plano = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv, additionalData: datosAsociados(meta, revision), tagLength: 128 },
        clave,
        cifrado,
      );
      let copia: unknown;
      try {
        copia = JSON.parse(new TextDecoder().decode(plano));
      } finally {
        new Uint8Array(plano).fill(0);
      }
      const actual = await leerRegistro();
      if (
        !validarCopia(copia) ||
        !siguePermitido() ||
        !vigente(meta, epocaActual(), Date.now()) ||
        actual?.revision !== revision
      )
        throw errorOffline();
      return { copia, alcance: meta.alcance, confirmadaEn: meta.confirmadaEn, expiraEn: meta.expiraEn, revision };
    } catch {
      throw errorOffline();
    }
  }

  async sigueVigente(lectura: LecturaOffline): Promise<boolean> {
    try {
      const registro = await leerRegistro();
      return !!registro && registro.revision === lectura.revision && vigente(registro.meta, epocaActual(), Date.now());
    } catch {
      return false;
    }
  }
}
