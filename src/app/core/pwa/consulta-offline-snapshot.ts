import { type ApiBootstrap } from '@core/api';
import { P } from '@core/modelo/permissions';
import {
  huellaDeAlcance,
  MAXIMO_OFFLINE_MS,
  type ConfirmacionOffline,
  type SaldoOffline,
} from './consulta-offline-repositorio';

/** No recurre al store ni a cálculos locales: solo saldos publicados por el servidor
 * en una respuesta de arranque autenticada. No contiene historiales, personas,
 * correos, tarjetas completas, roles ni otros datos que no hacen falta. */
export async function copiaDesdeConfirmacion(
  boot: ApiBootstrap,
  ahora = Date.now(),
): Promise<ConfirmacionOffline | null> {
  const { session, featureFlags, balances } = boot;
  const { user, organization, permissions, sessionInstance } = session;
  const expira = Date.parse(session.expiresAt);
  if (
    !user.isActive ||
    !organization.isActive ||
    !user.id ||
    !organization.id ||
    !sessionInstance ||
    !Number.isFinite(expira) ||
    expira <= ahora ||
    !permissions?.includes(P.cuentas.ver) ||
    !featureFlags?.some((f) => f.key === 'accounts' && f.isEnabled) ||
    !balances ||
    !Array.isArray(boot.accounts) ||
    !Array.isArray(balances.accounts)
  )
    return null;
  const cuentas = new Map(boot.accounts.filter((c) => c.isActive).map((c) => [c.id, c.name]));
  const tarjetasPermitidas = permissions.includes(P.cuentas.tarjetas.listar);
  const tarjetas = new Map(
    (tarjetasPermitidas ? (boot.cards ?? []) : []).filter((t) => t.isActive).map((t) => [t.id, t.name]),
  );
  const saldos: SaldoOffline[] = [];
  for (const s of balances.accounts) {
    const nombre = cuentas.get(s.account.id);
    if (nombre) saldos.push({ nombre, tipo: 'cuenta', importe: s.balance.amount, moneda: s.balance.currency });
  }
  if (tarjetasPermitidas) {
    for (const s of balances.cards ?? []) {
      const nombre = tarjetas.get(s.cardId);
      if (nombre) saldos.push({ nombre, tipo: 'tarjeta', importe: s.debt.amount, moneda: s.debt.currency });
    }
  }
  // La instancia de sesión solo participa en una huella SHA-256 de alcance.
  // Nunca se guarda la cookie, el token CSRF o la instancia en claro.
  const alcance = await huellaDeAlcance([
    user.id,
    organization.id,
    sessionInstance,
    [...permissions].sort(),
    [...featureFlags].map((f) => [f.key, f.isEnabled]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ]);
  return {
    alcance,
    confirmadaEn: ahora,
    expiraEn: Math.min(expira, ahora + MAXIMO_OFFLINE_MS),
    copia: {
      organizacion: organization.name,
      monedaBase: organization.baseCurrency,
      fechaDeSaldos: balances.asOf.slice(0, 10),
      saldos,
    },
  };
}
