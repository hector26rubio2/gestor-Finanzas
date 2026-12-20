import type { ChartPalette } from '@ui/chart';
import type { EventoDePuntualidad } from '../../dominio/matriz-puntualidad';
import { LIMITE_DE_GRAFICA_DE_DEMORA, opcionesDeGraficaDeDemora, paresParaGraficaDeDemora } from './grafica-de-demora';

function evento(extra: Partial<EventoDePuntualidad> = {}): EventoDePuntualidad {
  return {
    id: 'registro',
    grupoId: 'nomina',
    grupo: 'Nómina',
    esperado: '2026-12-08',
    efectivo: '2026-12-10',
    registrado: '2026-12-13',
    dias: 3,
    estado: 'medido',
    ...extra,
  };
}

const paleta: ChartPalette = {
  accent: '#123456',
  text: '#222',
  muted: '#555',
  line: '#ccc',
  surface: '#fff',
  danger: '#a00',
  warn: '#ca0',
  success: '#0c0',
  categorical: [],
};

describe('dos puntos de puntualidad', () => {
  it('usa fecha contable como base y no cambia a programada aunque exista', () => {
    const puntos = paresParaGraficaDeDemora([evento()]);
    expect(puntos).toEqual([
      { id: 'registro', grupo: 'Nómina', fechaBase: '2026-12-10', fechaMedida: '2026-12-13', dias: 3 },
    ]);
    expect(paresParaGraficaDeDemora([evento({ registrado: null })])).toEqual([]);
  });

  it('sólo traza ocurrencia si el propio evento tiene par previsto/efectivo y demora de ese modo', () => {
    expect(paresParaGraficaDeDemora([evento()], 'occurrence')).toEqual([]);
    expect(paresParaGraficaDeDemora([evento({ dias: 2, registrado: null })], 'occurrence')).toEqual([
      { id: 'registro', grupo: 'Nómina', fechaBase: '2026-12-08', fechaMedida: '2026-12-10', dias: 2 },
    ]);
  });

  it('no inventa pares para pendientes, futuros, sin evidencia, fecha inválida o sello vacío', () => {
    expect(
      paresParaGraficaDeDemora([
        evento({ estado: 'pendiente' }),
        evento({ estado: 'futuro' }),
        evento({ estado: 'sinEvidencia' }),
        evento({ dias: null }),
        evento({ registrado: '2026-02-30' }),
        evento({ registrado: '' }),
      ]),
    ).toHaveLength(0);
  });

  it('conserva anticipos y ciertos pares de cero días y limita a los más recientes', () => {
    const recientes = Array.from({ length: 17 }, (_, i) => {
      const fecha = '2026-12-' + String(i + 1).padStart(2, '0');
      return evento({ id: fecha, efectivo: fecha, registrado: fecha, dias: 0 });
    });
    const puntos = paresParaGraficaDeDemora(recientes);
    expect(puntos).toHaveLength(LIMITE_DE_GRAFICA_DE_DEMORA);
    expect(puntos[0]?.dias).toBe(0);
    expect(puntos[0]?.fechaBase).toBe('2026-12-17');
    const [antes] = paresParaGraficaDeDemora([evento({ registrado: '2026-12-09', dias: -1 })]);
    expect(antes.dias).toBe(-1);
  });

  it('crea dos marcas incluso el mismo día y conserva las fechas en la tabla accesible', () => {
    const opciones = opcionesDeGraficaDeDemora(
      paresParaGraficaDeDemora([evento({ efectivo: '2026-12-13', dias: 0 })]),
      { base: 'Fecha contable', medida: 'Registro', eje: 'Días', asunto: 'Concepto' },
      paleta,
      'es-CO',
    );
    expect(opciones.series).toEqual([
      expect.objectContaining({
        type: 'line',
        data: [
          [0, '0'],
          [0, '0'],
        ],
      }),
      expect.objectContaining({ type: 'scatter', symbol: 'circle', data: [[0, '0']] }),
      expect.objectContaining({ type: 'scatter', symbol: 'diamond', data: [[0, '0']] }),
    ]);
    expect(opciones.tablaAlternativa?.filas).toEqual([
      { nombre: 'Nómina · Fecha contable: 2026-12-13 · Registro: 2026-12-13', valor: 0 },
    ]);
  });
});
