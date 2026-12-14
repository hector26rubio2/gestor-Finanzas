export type CamposDeMasOpciones = {
  person?: unknown;
  recurring?: unknown;
  installmentTotal?: unknown;
};

const CAMPOS_CON_ERROR = ['person', 'recurring', 'recurrence', 'installmentTotal', 'installmentRate', 'cardBucket'];

export function masOpcionesAbiertas(modelo: CamposDeMasOpciones, errores: Readonly<Record<string, string>>): boolean {
  if (CAMPOS_CON_ERROR.some((campo) => !!errores[campo])) return true;
  if (modelo.person) return true;
  if (modelo.recurring === 'true') return true;
  return Number(modelo.installmentTotal ?? 1) > 1;
}
