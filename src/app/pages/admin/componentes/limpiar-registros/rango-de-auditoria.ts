export interface RangoDeAuditoria {
  organizationId: string;
  from: string;
  to: string;
}

export function rangoDeAuditoria(organizationId: string, desde: string, hasta: string): RangoDeAuditoria | null {
  if (!organizationId || !desde || !hasta) return null;
  const inicio = new Date(desde);
  const fin = new Date(hasta);
  const duracion = fin.getTime() - inicio.getTime();
  if (!Number.isFinite(duracion) || duracion <= 0 || duracion > 366 * 86_400_000) return null;
  return { organizationId, from: inicio.toISOString(), to: fin.toISOString() };
}
