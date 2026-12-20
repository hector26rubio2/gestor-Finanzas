import type { HistorialPorPersona } from '../../dominio/historial-de-cartera';

type ActividadDiaria = HistorialPorPersona['actividad'][number];

export function diasDeCalendarioDePagos(
  mes: string,
  desde: string,
  hasta: string,
  actividad: readonly ActividadDiaria[],
) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return { desplazamiento: 0, dias: [] };
  const primero = new Date(mes + '-01T12:00:00Z');
  const diasDelMes = new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth() + 1, 0)).getUTCDate();
  const porFecha = new Map(actividad.map((a) => [a.fecha, a]));
  return {
    desplazamiento: (primero.getUTCDay() + 6) % 7,
    dias: Array.from({ length: diasDelMes }, (_, i) => {
      const dia = i + 1;
      const fecha = mes + '-' + String(dia).padStart(2, '0');
      const enRango = fecha >= desde && fecha <= hasta;
      return { dia, fecha, enRango, actividad: enRango ? (porFecha.get(fecha) ?? null) : null };
    }),
  };
}
