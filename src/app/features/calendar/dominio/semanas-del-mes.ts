const DIAS_POR_SEMANA = 7;

export function semanasConDiasDelMes<T extends { readonly current: boolean }>(dias: readonly T[]): T[][] {
  const semanas: T[][] = [];
  for (let inicio = 0; inicio < dias.length; inicio += DIAS_POR_SEMANA)
    semanas.push(dias.slice(inicio, inicio + DIAS_POR_SEMANA));
  return semanas.filter((semana) => semana.some((dia) => dia.current));
}
