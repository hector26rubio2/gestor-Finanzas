import type { ApiBootstrap } from '@core/api/bootstrap.api';
import type { ApiMovement, CreateMovementBody } from '@core/api/ledger.api';
import { ApiRequestError } from '@core/http/api-http-client';
import { P } from '@core/modelo/permissions';
import { copiaDesdeConfirmacion } from './consulta-offline-snapshot';
import {
  type BorradorOffline,
  type CatalogoBorradoresOffline,
  type IntencionBorradorOffline,
  crearBorradorOffline,
  validarBorradorOffline,
  validarCatalogoBorradores,
} from './borrador-offline';

export interface AlcanceBorradoresOffline {
  readonly alcance: string;
  readonly expiraEn: number;
  readonly catalogo: CatalogoBorradoresOffline;
}

/** El repositorio conserva la llave no extraíble y comprueba la revisión/época.
 * compararYActualizar es CAS y nunca permite un cambio del cuerpo original. */
export interface AlmacenBorradoresOffline {
  contexto(): AlcanceBorradoresOffline | null;
  vigente(alcance: string): Promise<boolean>;
  leer(id: string): Promise<BorradorOffline | null>;
  listar(): Promise<readonly BorradorOffline[]>;
  guardarNuevo(borrador: BorradorOffline): Promise<void>;
  compararYActualizar(anterior: BorradorOffline, siguiente: BorradorOffline): Promise<boolean>;
  /** Cierra el acceso; no borra ciphertext de borradores pendientes. */
  invalidar(): void;
}

export interface ConfirmacionSync extends AlcanceBorradoresOffline {
  readonly confirmadaEn: number;
  readonly organizationId: string;
  readonly sessionInstance: string;
  readonly userId: string;
}
export type ResultadoSync = 'confirmado' | 'rechazado' | 'pendiente' | 'bloqueado' | 'ocupado';
export interface PuertoSyncOffline {
  enLinea(): boolean;
  ahora(): number;
  hoy(): string;
  confirmar(): Promise<ConfirmacionSync | null>;
  enviar(
    cuerpo: CreateMovementBody,
    esperado: { organizationId: string; sessionInstance: string },
  ): Promise<ApiMovement>;
  exclusivo(id: string, trabajo: () => Promise<ResultadoSync>): Promise<ResultadoSync>;
}

/** Deriva el mismo alcance que la copia local; no persiste instancia, usuario ni ID de organización en claro. */
export async function confirmarSincronizacionDesdeBootstrap(
  boot: ApiBootstrap,
  ahora = Date.now(),
): Promise<ConfirmacionSync | null> {
  const s = boot.session;
  const flags = boot.featureFlags;
  if (
    !s.permissions?.includes(P.movimientos.crear) ||
    !flags?.some((f) => f.key === 'offline.sync' && f.isEnabled) ||
    !flags.some((f) => f.key === 'movements' && f.isEnabled) ||
    !s.sessionInstance ||
    !/^[a-f0-9]{32}$/.test(s.sessionInstance)
  )
    return null;
  const copia = await copiaDesdeConfirmacion(boot, ahora);
  if (!copia) return null;
  const monedaBase = s.organization.baseCurrency;
  const decimales = boot.currencies?.find((c) => c.code === monedaBase && c.isBase)?.minorUnits ?? -1;
  const catalogo: CatalogoBorradoresOffline = {
    monedaBase,
    decimales,
    cuentas: (boot.accounts ?? [])
      .filter((a) => a.isActive && a.currency === monedaBase)
      .map((a) => ({ id: a.id, nombre: a.name })),
  };
  if (!validarCatalogoBorradores(catalogo)) return null;
  return {
    alcance: copia.alcance,
    confirmadaEn: copia.confirmadaEn,
    expiraEn: copia.expiraEn,
    catalogo,
    organizationId: s.organization.id,
    sessionInstance: s.sessionInstance,
    userId: s.user.id,
  };
}

export async function guardarNuevoBorrador(
  almacen: AlmacenBorradoresOffline,
  intencion: IntencionBorradorOffline,
  hoy: string,
  ahora = Date.now(),
): Promise<BorradorOffline> {
  const contexto = almacen.contexto();
  if (!contexto || contexto.expiraEn <= ahora || !(await almacen.vigente(contexto.alcance)))
    throw new Error('offline.draft.blocked');
  const nuevo = crearBorradorOffline(intencion, contexto.catalogo, hoy);
  await almacen.guardarNuevo(nuevo);
  if (!(await almacen.vigente(contexto.alcance))) throw new Error('offline.draft.blocked');
  return nuevo;
}

function codigo(error: unknown): string | undefined {
  return error instanceof ApiRequestError ? error.problem.code : undefined;
}
function alcanceInvalido(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.status === 401 || error.status === 403 || codigo(error) === 'authentication.session_changed')
  );
}
function rechazo(error: unknown): 'cuenta' | 'conflicto' | 'datos' | null {
  if (!(error instanceof ApiRequestError)) return null;
  if (codigo(error) === 'movement.sync.account_inactive') return 'cuenta';
  if (error.status === 409) return 'conflicto';
  if ([400, 422].includes(error.status)) return 'datos';
  return null;
}
const ID_MOVIMIENTO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const decimalCanonico = (valor: string) => (valor.includes('.') ? valor.replace(/0+$/, '').replace(/\.$/, '') : valor);
function confirmaElBorrador(remoto: ApiMovement, cuerpo: CreateMovementBody): boolean {
  return (
    !!remoto &&
    ID_MOVIMIENTO.test(remoto.id) &&
    remoto.id !== '00000000-0000-0000-0000-000000000000' &&
    remoto.kind === cuerpo.kind &&
    remoto.effect === cuerpo.effect &&
    remoto.flow === cuerpo.flow &&
    remoto.date === cuerpo.date &&
    remoto.links?.['account'] === cuerpo.links.account &&
    remoto.amount?.original?.currency === cuerpo.amount.currency &&
    typeof remoto.amount.original.amount === 'string' &&
    decimalCanonico(remoto.amount.original.amount) === decimalCanonico(cuerpo.amount.amount)
  );
}

/** Una tentativa manual, nunca autorresubmit ni modificación del libro local.
 * La respuesta perdida deja el mismo cuerpo e ID; repetir usa la idempotencia del servidor. */
export async function sincronizarBorrador(
  id: string,
  almacen: AlmacenBorradoresOffline,
  puerto: PuertoSyncOffline,
): Promise<ResultadoSync> {
  if (!puerto.enLinea()) return 'pendiente';
  const local = almacen.contexto();
  if (!local) return 'bloqueado';
  if (local.expiraEn <= puerto.ahora()) {
    almacen.invalidar();
    return 'bloqueado';
  }
  const vigente = async () =>
    puerto.enLinea() && local.expiraEn > puerto.ahora() && (await almacen.vigente(local.alcance));
  return puerto.exclusivo(id, async () => {
    try {
      if (!(await vigente())) return 'bloqueado';
      const borrador = await almacen.leer(id);
      if (!borrador || !validarBorradorOffline(borrador) || borrador.id !== id) return 'bloqueado';
      if (borrador.estado !== 'pendiente') return borrador.estado;
      const guardarResultado = async (siguiente: BorradorOffline): Promise<ResultadoSync> => {
        if (!(await vigente())) return 'bloqueado';
        return (await almacen.compararYActualizar(borrador, siguiente)) ? siguiente.estado : 'bloqueado';
      };
      const confirmado = await puerto.confirmar();
      if (!confirmado || confirmado.alcance !== local.alcance || confirmado.expiraEn <= puerto.ahora()) {
        almacen.invalidar();
        return 'bloqueado';
      }
      if (!(await vigente())) return 'bloqueado';
      if (
        !confirmado.catalogo.cuentas.some((c) => c.id === borrador.cuerpo.links.account) ||
        confirmado.catalogo.monedaBase !== borrador.cuerpo.amount.currency
      ) {
        return await guardarResultado({ ...borrador, estado: 'rechazado', motivo: 'cuenta' });
      }
      if (
        borrador.cuerpo.date > puerto.hoy() ||
        (borrador.cuerpo.amount.amount.split('.')[1]?.length ?? 0) > confirmado.catalogo.decimales
      ) {
        return await guardarResultado({ ...borrador, estado: 'rechazado', motivo: 'datos' });
      }
      try {
        const remoto = await puerto.enviar(borrador.cuerpo, {
          organizationId: confirmado.organizationId,
          sessionInstance: confirmado.sessionInstance,
        });
        if (!confirmaElBorrador(remoto, borrador.cuerpo)) return 'pendiente';
        return await guardarResultado({ ...borrador, estado: 'confirmado', movimientoId: remoto.id });
      } catch (error) {
        if (alcanceInvalido(error)) {
          almacen.invalidar();
          return 'bloqueado';
        }
        const motivo = rechazo(error);
        if (motivo) return await guardarResultado({ ...borrador, estado: 'rechazado', motivo });
        return 'pendiente';
      }
    } catch (error) {
      if (alcanceInvalido(error)) {
        almacen.invalidar();
        return 'bloqueado';
      }
      return 'pendiente';
    }
  });
}

/** Sin Web Locks no se habilita el envío: evita dos tentativas simultáneas desde pestañas. */
export async function conBloqueoDeBorrador(id: string, trabajo: () => Promise<ResultadoSync>): Promise<ResultadoSync> {
  if (typeof navigator === 'undefined' || !navigator.locks) return 'bloqueado';
  return navigator.locks.request('finanzas.sync:' + id, { ifAvailable: true }, (lock) =>
    lock ? trabajo() : 'ocupado',
  );
}
