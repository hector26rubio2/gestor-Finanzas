import type { AlmacenBorradoresOffline, AlcanceBorradoresOffline, ConfirmacionSync } from './sincronizacion-offline';
import type { BorradorOffline, CatalogoBorradoresOffline } from './borrador-offline';
import { validarBorradorOffline, validarCatalogoBorradores } from './borrador-offline';
import { todayIso } from '@core/utils/dates';

const DB = 'finanzas-borradores-offline-v1';
const BOVEDAS = 'bovedas';
const BORRADORES = 'borradores';
export const EPOCA_BORRADORES = 'finanzas.borradores-offline.epoca.v1';
const MAX_MS = 8 * 60 * 60 * 1000;
const MAX_BORRADORES = 500;
const ITERACIONES = 600_000;
const HEX64 = /^[a-f0-9]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const encoder = new TextEncoder();
const errorBoveda = () => new Error('offline.draft.vault_locked');
type Puede = () => boolean;

interface Cifrado {
  readonly iv: Uint8Array<ArrayBuffer>;
  readonly datos: ArrayBuffer;
}
interface MetaBoveda {
  readonly version: 1;
  readonly identidad: string;
  readonly boveda: string;
  readonly revision: string;
  readonly alcance: string;
  readonly epoca: string;
  readonly confirmadaEn: number;
  readonly expiraEn: number;
}
interface BovedaGuardada extends MetaBoveda, Cifrado {
  readonly sal: Uint8Array<ArrayBuffer>;
}
interface EntradaGuardada extends Cifrado {
  readonly identidad: string;
  readonly boveda: string;
  readonly id: string;
  readonly revision: string;
}
interface Desbloqueo {
  readonly meta: BovedaGuardada;
  readonly llave: CryptoKey;
  readonly catalogo: CatalogoBorradoresOffline;
  readonly modo: 'offline' | 'online';
  readonly puede: Puede;
}
interface Revision {
  readonly token: string;
  readonly anterior: BovedaGuardada;
  readonly llave: CryptoKey;
  readonly alcance: string;
  readonly epoca: string;
  readonly expiraEn: number;
  readonly huellas: string[];
  readonly puede: Puede;
}

async function identidadDe(confirmacion: ConfirmacionSync): Promise<string> {
  if (!UUID.test(confirmacion.userId) || !UUID.test(confirmacion.organizationId)) throw errorBoveda();
  const hash = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(JSON.stringify(['borradores-v1', confirmacion.userId, confirmacion.organizationId])),
  );
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}
function epocaActual(): string | null {
  try {
    const epoca = localStorage.getItem(EPOCA_BORRADORES);
    return epoca && UUID.test(epoca) ? epoca : null;
  } catch {
    return null;
  }
}
function rotarEpoca(): string {
  const epoca = crypto.randomUUID();
  localStorage.setItem(EPOCA_BORRADORES, epoca);
  if (epocaActual() !== epoca) throw errorBoveda();
  return epoca;
}
function estructura(meta: BovedaGuardada): boolean {
  return (
    meta.version === 1 &&
    HEX64.test(meta.identidad) &&
    UUID.test(meta.boveda) &&
    UUID.test(meta.revision) &&
    HEX64.test(meta.alcance) &&
    UUID.test(meta.epoca) &&
    Number.isFinite(meta.confirmadaEn) &&
    Number.isFinite(meta.expiraEn) &&
    meta.expiraEn > meta.confirmadaEn &&
    meta.expiraEn - meta.confirmadaEn <= MAX_MS &&
    meta.sal instanceof Uint8Array &&
    meta.sal.length === 16
  );
}
function vigenteMeta(meta: BovedaGuardada, ahora: number): boolean {
  return estructura(meta) && meta.confirmadaEn <= ahora && meta.expiraEn > ahora && epocaActual() === meta.epoca;
}
function puedeConfirmar(c: ConfirmacionSync, ahora: number, permiso: Puede): boolean {
  return (
    permiso() &&
    navigator.onLine &&
    HEX64.test(c.alcance) &&
    /^[a-f0-9]{32}$/.test(c.sessionInstance) &&
    UUID.test(c.userId) &&
    UUID.test(c.organizationId) &&
    Number.isFinite(c.confirmadaEn) &&
    c.confirmadaEn <= ahora &&
    ahora - c.confirmadaEn <= 60_000 &&
    c.expiraEn > ahora &&
    validarCatalogoBorradores(c.catalogo)
  );
}
function metaPara(c: ConfirmacionSync, identidad: string, boveda: string, epoca: string, ahora: number): MetaBoveda {
  return {
    version: 1,
    identidad,
    boveda,
    revision: crypto.randomUUID(),
    alcance: c.alcance,
    epoca,
    confirmadaEn: ahora,
    expiraEn: Math.min(c.expiraEn, ahora + MAX_MS),
  };
}
function aadBoveda(m: MetaBoveda): Uint8Array<ArrayBuffer> {
  return encoder.encode(
    JSON.stringify([
      'boveda-borradores-v1',
      m.identidad,
      m.boveda,
      m.revision,
      m.alcance,
      m.epoca,
      m.confirmadaEn,
      m.expiraEn,
    ]),
  );
}
function aadEntrada(e: Pick<EntradaGuardada, 'identidad' | 'boveda' | 'id' | 'revision'>): Uint8Array<ArrayBuffer> {
  return encoder.encode(JSON.stringify(['entrada-borradores-v1', e.identidad, e.boveda, e.id, e.revision]));
}
async function llaveDe(frase: string, sal: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  if (frase.length < 12 || frase.length > 256 || !frase.trim()) throw errorBoveda();
  const bruto = encoder.encode(frase);
  try {
    const material = await crypto.subtle.importKey('raw', bruto, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey(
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
async function cifrar(llave: CryptoKey, aad: Uint8Array<ArrayBuffer>, valor: unknown): Promise<Cifrado> {
  const plano = encoder.encode(JSON.stringify(valor));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  try {
    const datos = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
      llave,
      plano,
    );
    return { iv, datos };
  } finally {
    plano.fill(0);
  }
}
async function abrir(llave: CryptoKey, aad: Uint8Array<ArrayBuffer>, c: Cifrado): Promise<unknown> {
  if (
    !(c.iv instanceof Uint8Array) ||
    c.iv.length !== 12 ||
    !(c.datos instanceof ArrayBuffer) ||
    c.datos.byteLength < 16 ||
    c.datos.byteLength > 1_000_000
  )
    throw errorBoveda();
  const plano = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: c.iv, additionalData: aad, tagLength: 128 },
    llave,
    c.datos,
  );
  try {
    return JSON.parse(new TextDecoder().decode(plano));
  } finally {
    new Uint8Array(plano).fill(0);
  }
}
async function abrirBase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const vaults = req.result.createObjectStore(BOVEDAS, { keyPath: 'identidad' });
      vaults.createIndex('alcance', 'alcance', { unique: true });
      const entradas = req.result.createObjectStore(BORRADORES, { keyPath: ['identidad', 'id'] });
      entradas.createIndex('identidad', 'identidad');
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(errorBoveda());
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
  });
}
async function transaccion<T>(
  stores: string[],
  modo: IDBTransactionMode,
  ejecutar: (tx: IDBTransaction, devolver: (valor: T) => void) => void,
): Promise<T> {
  const db = await abrirBase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(stores, modo);
      let resultado: T;
      tx.oncomplete = () => resolve(resultado);
      tx.onabort = () => reject(tx.error ?? errorBoveda());
      tx.onerror = () => reject(tx.error);
      try {
        ejecutar(tx, (v) => {
          resultado = v;
        });
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}
function leerBoveda(identidad: string): Promise<BovedaGuardada | undefined> {
  return transaccion([BOVEDAS], 'readonly', (tx, r) => {
    const req = tx.objectStore(BOVEDAS).get(identidad);
    req.onsuccess = () => r(req.result);
  });
}
function bovedaDeAlcance(alcance: string): Promise<BovedaGuardada | undefined> {
  return transaccion([BOVEDAS], 'readonly', (tx, r) => {
    const req = tx.objectStore(BOVEDAS).index('alcance').get(alcance);
    req.onsuccess = () => r(req.result);
  });
}
function leerEntradas(meta: MetaBoveda): Promise<EntradaGuardada[]> {
  return transaccion([BORRADORES], 'readonly', (tx, r) => {
    const req = tx.objectStore(BORRADORES).index('identidad').getAll(meta.identidad);
    req.onsuccess = () => r(req.result);
  });
}
function huellas(entradas: EntradaGuardada[]): string[] {
  return entradas.map((e) => e.id + ':' + e.revision).sort();
}
async function descifrarEntrada(
  llave: CryptoKey,
  meta: MetaBoveda,
  entrada: EntradaGuardada,
): Promise<BorradorOffline> {
  if (entrada.identidad !== meta.identidad || entrada.boveda !== meta.boveda || !UUID.test(entrada.revision))
    throw errorBoveda();
  const b = await abrir(llave, aadEntrada(entrada), entrada);
  if (!validarBorradorOffline(b) || b.id !== entrada.id) throw errorBoveda();
  return b;
}

/** Bóveda segregada de la copia de consulta. Invalidar cambia la época y olvida
 * llaves; conserva el ciphertext hasta que un usuario explícitamente autorizado lo recupere.
 * No crea sesión ni realiza solicitudes de red. */
export class RepositorioBorradoresOffline implements AlmacenBorradoresOffline {
  private activo: Desbloqueo | null = null;
  private revision: Revision | null = null;
  private generacion = 0;
  private temporizador?: ReturnType<typeof setTimeout>;

  private programarCierre(expiraEn: number): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.cerrar(), Math.max(0, expiraEn - this.ahora()));
  }

  constructor(private readonly ahora: () => number = Date.now) {}

  /** El dueño de la instancia debe cerrar al destruir el componente/servicio. */
  vigilarCambios(): () => void {
    const alConectar = () => this.invalidar();
    const alDesconectar = () => this.cerrar();
    const alAlmacen = (e: StorageEvent) => {
      if (e.key === null || e.key === EPOCA_BORRADORES) this.cerrar();
    };
    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);
    window.addEventListener('storage', alAlmacen);
    return () => {
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
      window.removeEventListener('storage', alAlmacen);
      this.cerrar();
    };
  }
  cerrar(): void {
    this.generacion++;
    clearTimeout(this.temporizador);
    this.activo = null;
    this.revision = null;
  }
  invalidar(): void {
    this.cerrar();
    try {
      rotarEpoca();
    } catch {
      /* No se reutiliza una llave en memoria. */
    }
  }
  private memoria(a: Desbloqueo): boolean {
    const valida =
      this.activo === a &&
      a.puede() &&
      vigenteMeta(a.meta, this.ahora()) &&
      (a.modo === 'online' ? navigator.onLine : !navigator.onLine);
    if (!valida && this.activo === a) this.cerrar();
    return valida;
  }
  contexto(): AlcanceBorradoresOffline | null {
    const a = this.activo;
    return a && this.memoria(a) ? { alcance: a.meta.alcance, expiraEn: a.meta.expiraEn, catalogo: a.catalogo } : null;
  }
  async vigente(alcance: string): Promise<boolean> {
    const a = this.activo;
    if (!a || a.meta.alcance !== alcance || !this.memoria(a)) return false;
    try {
      const actual = await leerBoveda(a.meta.identidad);
      const valida = actual?.revision === a.meta.revision && this.memoria(a);
      if (!valida && this.activo === a) this.cerrar();
      return valida;
    } catch {
      this.cerrar();
      return false;
    }
  }
  async existeBoveda(c: ConfirmacionSync, permiso: Puede): Promise<boolean> {
    if (!puedeConfirmar(c, this.ahora(), permiso)) return false;
    const identidad = await identidadDe(c);
    return permiso() && !!(await leerBoveda(identidad));
  }

  async prepararNueva(c: ConfirmacionSync, frase: string, permiso: Puede): Promise<void> {
    this.cerrar();
    const gen = this.generacion;
    const ahora = this.ahora();
    if (!puedeConfirmar(c, ahora, permiso)) throw errorBoveda();
    const identidad = await identidadDe(c);
    if (await leerBoveda(identidad)) throw errorBoveda(); // nunca sobrescribir pendientes existentes
    const epoca = epocaActual() ?? rotarEpoca();
    const meta = metaPara(c, identidad, crypto.randomUUID(), epoca, ahora);
    const sal = crypto.getRandomValues(new Uint8Array(16));
    const llave = await llaveDe(frase, sal);
    const cifrado = await cifrar(llave, aadBoveda(meta), c.catalogo);
    const guardada = await transaccion<boolean>([BOVEDAS], 'readwrite', (tx, r) => {
      const s = tx.objectStore(BOVEDAS);
      const req = s.get(identidad);
      req.onsuccess = () => {
        if (
          req.result ||
          gen !== this.generacion ||
          epocaActual() !== epoca ||
          !puedeConfirmar(c, this.ahora(), permiso)
        )
          return r(false);
        s.add({ ...meta, sal, ...cifrado });
        r(true);
      };
    });
    if (!guardada) throw errorBoveda(); // llave no retenida
  }
  async desbloquearOffline(alcance: string, frase: string, permiso: Puede): Promise<void> {
    this.cerrar();
    const gen = this.generacion;
    if (navigator.onLine || !permiso() || !HEX64.test(alcance)) throw errorBoveda();
    const meta = await bovedaDeAlcance(alcance);
    if (!meta || !vigenteMeta(meta, this.ahora())) throw errorBoveda();
    const llave = await llaveDe(frase, meta.sal);
    const catalogo = await abrir(llave, aadBoveda(meta), meta);
    const actual = await leerBoveda(meta.identidad);
    if (
      gen !== this.generacion ||
      navigator.onLine ||
      !permiso() ||
      !validarCatalogoBorradores(catalogo) ||
      !vigenteMeta(meta, this.ahora()) ||
      actual?.revision !== meta.revision
    )
      throw errorBoveda();
    this.activo = { meta, llave, catalogo, modo: 'offline', puede: permiso };
    this.programarCierre(meta.expiraEn);
  }
  /** Una nueva instancia autenticada del mismo usuario/org puede revisar, no reenviar.
   * Mientras la revisión no sea confirmada, contexto() es null. */
  async previsualizarRecuperacion(
    c: ConfirmacionSync,
    frase: string,
    permiso: Puede,
  ): Promise<{ token: string; borradores: readonly BorradorOffline[] }> {
    this.cerrar();
    const gen = this.generacion;
    if (!puedeConfirmar(c, this.ahora(), permiso)) throw errorBoveda();
    const identidad = await identidadDe(c);
    const meta = await leerBoveda(identidad);
    if (!meta || !estructura(meta)) throw errorBoveda();
    const epoca = epocaActual() ?? rotarEpoca();
    const llave = await llaveDe(frase, meta.sal);
    const catalogo = await abrir(llave, aadBoveda(meta), meta);
    if (!validarCatalogoBorradores(catalogo)) throw errorBoveda();
    const entradas = await leerEntradas(meta);
    if (entradas.length > MAX_BORRADORES) throw errorBoveda();
    const borradores = await Promise.all(entradas.map((e) => descifrarEntrada(llave, meta, e)));
    const actual = await leerBoveda(identidad);
    if (
      gen !== this.generacion ||
      epocaActual() !== epoca ||
      !puedeConfirmar(c, this.ahora(), permiso) ||
      actual?.revision !== meta.revision
    )
      throw errorBoveda();
    const token = crypto.randomUUID();
    this.revision = {
      token,
      anterior: meta,
      llave,
      alcance: c.alcance,
      epoca,
      expiraEn: Math.min(c.expiraEn, this.ahora() + 60_000),
      huellas: huellas(entradas),
      puede: permiso,
    };
    this.programarCierre(this.revision.expiraEn);
    return { token, borradores };
  }
  /** Se llama únicamente tras revisión y confirmación explícitas. Repite la
   * comprobación de identidad/instancia y CAS de los borradores mostrados. */
  async autorizarRecuperacion(c: ConfirmacionSync, token: string, permiso: Puede): Promise<void> {
    const rev = this.revision;
    if (
      !rev ||
      rev.token !== token ||
      rev.alcance !== c.alcance ||
      rev.expiraEn <= this.ahora() ||
      !rev.puede() ||
      epocaActual() !== rev.epoca ||
      !puedeConfirmar(c, this.ahora(), permiso)
    )
      throw errorBoveda();
    const gen = this.generacion;
    const identidad = await identidadDe(c);
    if (identidad !== rev.anterior.identidad) throw errorBoveda();
    const meta = metaPara(c, identidad, rev.anterior.boveda, rev.epoca, this.ahora());
    const cifrado = await cifrar(rev.llave, aadBoveda(meta), c.catalogo);
    const nueva = { ...meta, sal: rev.anterior.sal, ...cifrado };
    const aceptada = await transaccion<boolean>([BOVEDAS, BORRADORES], 'readwrite', (tx, r) => {
      const s = tx.objectStore(BOVEDAS);
      const req = s.get(identidad);
      req.onsuccess = () => {
        const lista = tx.objectStore(BORRADORES).index('identidad').getAll(identidad);
        lista.onsuccess = () => {
          if (
            (req.result as BovedaGuardada | undefined)?.revision !== rev.anterior.revision ||
            JSON.stringify(huellas(lista.result)) !== JSON.stringify(rev.huellas) ||
            gen !== this.generacion ||
            this.revision !== rev ||
            epocaActual() !== meta.epoca ||
            !rev.puede() ||
            !puedeConfirmar(c, this.ahora(), permiso)
          )
            return r(false);
          s.put(nueva);
          r(true);
        };
      };
    });
    if (!aceptada || this.revision !== rev || gen !== this.generacion || epocaActual() !== meta.epoca)
      throw errorBoveda();
    this.revision = null;
    this.activo = { meta: nueva, llave: rev.llave, catalogo: c.catalogo, modo: 'online', puede: permiso };
    this.programarCierre(nueva.expiraEn);
  }
  async listar(): Promise<readonly BorradorOffline[]> {
    const a = this.activo;
    if (!a || !(await this.vigente(a.meta.alcance))) return [];
    const entradas = await leerEntradas(a.meta);
    if (entradas.length > MAX_BORRADORES) throw errorBoveda();
    const borradores = await Promise.all(entradas.map((e) => descifrarEntrada(a.llave, a.meta, e)));
    return this.activo === a && (await this.vigente(a.meta.alcance)) && this.activo === a ? borradores : [];
  }
  async leer(id: string): Promise<BorradorOffline | null> {
    const lista = await this.listar();
    return lista.find((b) => b.id === id) ?? null;
  }
  async guardarNuevo(b: BorradorOffline): Promise<void> {
    const a = this.activo;
    if (
      !a ||
      a.modo !== 'offline' ||
      !(await this.vigente(a.meta.alcance)) ||
      !validarBorradorOffline(b) ||
      b.estado !== 'pendiente' ||
      b.cuerpo.date > todayIso(new Date(this.ahora())) ||
      !a.catalogo.cuentas.some((c) => c.id === b.cuerpo.links.account) ||
      a.catalogo.monedaBase !== b.cuerpo.amount.currency ||
      (b.cuerpo.amount.amount.split('.')[1]?.length ?? 0) > a.catalogo.decimales
    )
      throw errorBoveda();
    const cabecera = { identidad: a.meta.identidad, boveda: a.meta.boveda, id: b.id, revision: crypto.randomUUID() };
    const cifrado = await cifrar(a.llave, aadEntrada(cabecera), b);
    const guardado = await transaccion<boolean>([BOVEDAS, BORRADORES], 'readwrite', (tx, r) => {
      const req = tx.objectStore(BOVEDAS).get(a.meta.identidad);
      req.onsuccess = () => {
        const s = tx.objectStore(BORRADORES);
        const count = s.index('identidad').count(a.meta.identidad);
        count.onsuccess = () => {
          if (
            (req.result as BovedaGuardada | undefined)?.revision !== a.meta.revision ||
            !this.memoria(a) ||
            count.result >= MAX_BORRADORES
          )
            return r(false);
          s.add({ ...cabecera, ...cifrado });
          r(true);
        };
      };
    });
    if (!guardado) throw errorBoveda();
  }
  async compararYActualizar(anterior: BorradorOffline, siguiente: BorradorOffline): Promise<boolean> {
    const a = this.activo;
    if (
      !a ||
      a.modo !== 'online' ||
      !(await this.vigente(a.meta.alcance)) ||
      anterior.estado !== 'pendiente' ||
      siguiente.estado === 'pendiente' ||
      !validarBorradorOffline(siguiente) ||
      anterior.id !== siguiente.id ||
      JSON.stringify(anterior.cuerpo) !== JSON.stringify(siguiente.cuerpo)
    )
      return false;
    const entrada = (await leerEntradas(a.meta)).find((e) => e.id === anterior.id);
    if (!entrada || JSON.stringify(await descifrarEntrada(a.llave, a.meta, entrada)) !== JSON.stringify(anterior))
      return false;
    const cabecera = {
      identidad: entrada.identidad,
      boveda: entrada.boveda,
      id: entrada.id,
      revision: crypto.randomUUID(),
    };
    const cifrado = await cifrar(a.llave, aadEntrada(cabecera), siguiente);
    return await transaccion<boolean>([BOVEDAS, BORRADORES], 'readwrite', (tx, r) => {
      const req = tx.objectStore(BOVEDAS).get(a.meta.identidad);
      req.onsuccess = () => {
        const s = tx.objectStore(BORRADORES);
        const actual = s.get([a.meta.identidad, anterior.id]);
        actual.onsuccess = () => {
          if (
            (req.result as BovedaGuardada | undefined)?.revision !== a.meta.revision ||
            (actual.result as EntradaGuardada | undefined)?.revision !== entrada.revision ||
            !this.memoria(a)
          )
            return r(false);
          s.put({ ...cabecera, ...cifrado });
          r(true);
        };
      };
    });
  }
}
