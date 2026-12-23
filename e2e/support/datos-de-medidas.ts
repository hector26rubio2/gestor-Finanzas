import type { ClienteApi } from './api';
import { nombres } from './semilla';

export const nombresDeMedidas = {
  cuentaLarga: 'Cuenta de ahorros para la meta de vivienda y la educación de los hijos',
  cuentaNomina: 'Cuenta nómina secundaria de un banco regional con nombre extenso',
  tarjetaLarga: 'Tarjeta Mastercard Platino Internacional de Banco Regional',
  personaUno: 'Carlos Alberto Rodríguez Hernández',
  personaDos: 'María Fernanda Ospina Velásquez',
  recurrente: 'Arriendo del apartamento del centro con administración incluida',
  compraEnCuotas: 'Televisor de sesenta y cinco pulgadas con garantía extendida',
} as const;

const nombresConocidos = new Set<string>([
  ...Object.values(nombresDeMedidas),
  nombres.ahorros,
  nombres.corriente,
  nombres.efectivo,
  nombres.dolares,
  nombres.tarjeta,
  nombres.persona,
  nombres.entidad,
  nombres.inversion,
  nombres.salario,
  nombres.mercado,
  nombres.servicios,
  nombres.restaurantes,
]);

const dinero = (monto: number, moneda = 'COP') => ({ amount: String(monto), currency: moneda });
const iso = (fecha: Date) => fecha.toISOString().slice(0, 10);
const diaDeMes = (mesesAtras: number, dia: number) => {
  const hoy = new Date();
  return iso(new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - mesesAtras, Math.min(dia, 28))));
};

const lista = (respuesta: any): any[] => (Array.isArray(respuesta) ? respuesta : (respuesta.items ?? []));

const nombreDe = (item: any): string => item.name ?? item.displayName ?? '';

export async function baseConDatosAjenos(api: ClienteApi): Promise<string | null> {
  const catalogos = [
    ['cuentas', '/api/v1/accounts'],
    ['tarjetas', '/api/v1/cards'],
    ['personas', '/api/v1/people'],
    ['categorías', '/api/v1/categories'],
  ] as const;
  for (const [etiqueta, ruta] of catalogos) {
    const ajenos = lista(await api.exigir('GET', ruta))
      .map(nombreDe)
      .filter((nombre) => nombre && !nombresConocidos.has(nombre));
    if (ajenos.length) return `${etiqueta} que no son de la semilla: ${ajenos.slice(0, 3).join(', ')}`;
  }
  return null;
}

async function crearOHallar(api: ClienteApi, ruta: string, nombre: string, crear: () => Promise<any>): Promise<string> {
  const hallado = lista(await api.exigir('GET', ruta)).find((item) => nombreDe(item) === nombre);
  if (hallado) return hallado.id;
  const creado = await crear();
  return creado.id ?? creado.account?.id;
}

export async function sembrarDatosDeMedidas(api: ClienteApi): Promise<void> {
  const tipos = lista(await api.exigir('GET', '/api/v1/movement-kinds'));
  const especificacion = (tipo: number) => tipos.find((item: any) => item.kind === tipo);
  const movimiento = (
    clave: string,
    fecha: string,
    tipo: number,
    monto: number,
    links: object,
    descripcion: string,
    extra: object = {},
  ) =>
    api.exigir('POST', '/api/v1/movements', {
      date: fecha,
      kind: tipo,
      effect: especificacion(tipo)?.allowedEffects?.[0] ?? 0,
      flow: especificacion(tipo)?.allowedFlows?.[0] ?? 0,
      amount: dinero(monto),
      links,
      description: descripcion,
      idempotencyKey: `e2e-medidas-${clave}`,
      ...extra,
    });

  const cuenta = (nombre: string, tipo: number, saldo: number) =>
    crearOHallar(api, '/api/v1/accounts', nombre, () =>
      api.exigir('POST', '/api/v1/accounts/with-opening', {
        account: { name: nombre, kind: tipo, currency: 'COP', institution: 'Banco Regional', isDefault: false },
        openingBalance: dinero(saldo),
        date: diaDeMes(3, 1),
        rate: null,
        idempotencyKey: `e2e-medidas-cuenta-${tipo}`,
      }),
    );
  const cuentaLarga = await cuenta(nombresDeMedidas.cuentaLarga, 3, 6_400_000);
  const cuentaNomina = await cuenta(nombresDeMedidas.cuentaNomina, 2, 1_900_000);

  const tarjeta = await crearOHallar(api, '/api/v1/cards', nombresDeMedidas.tarjetaLarga, () =>
    api.exigir('POST', '/api/v1/cards', {
      name: nombresDeMedidas.tarjetaLarga,
      currency: 'COP',
      creditLimit: dinero(9_000_000),
      cycle: { statementDay: 20, paymentDueDay: 5 },
      terms: {
        purchaseApr: { rate: '0.27' },
        cashAdvanceApr: { rate: '0.31' },
        internationalPurchaseApr: { rate: '0.27' },
        deferredDefaultApr: { rate: '0.3' },
        minimumPaymentRate: { rate: '0.05' },
        minimumPaymentFloor: dinero(40_000),
        gracePeriodDays: 20,
      },
      issuer: 'Banco Regional',
      lastFour: '9021',
    }),
  );

  const categorias = lista(await api.exigir('GET', '/api/v1/categories'));
  const mercado = categorias.find((categoria: any) => categoria.name === nombres.mercado)?.id;
  const servicios = categorias.find((categoria: any) => categoria.name === nombres.servicios)?.id;

  const descripciones = [
    'Compra mensual de mercado en el supermercado grande del barrio con descuentos acumulados',
    'Pago de servicios públicos del apartamento: energía, agua, gas natural y aseo',
    'Cena familiar de cumpleaños en el restaurante de comida típica de la avenida principal',
    'Recarga de transporte público y parqueadero del centro comercial por el mes completo',
    'Medicamentos y consulta con especialista, copago de la medicina prepagada',
  ];
  for (let i = 0; i < 30; i += 1) {
    const mesesAtras = i % 2 === 0 ? 1 : 2;
    await movimiento(
      `gasto-${i}`,
      diaDeMes(mesesAtras, 1 + (i % 27)),
      2,
      45_000 + i * 3_500,
      { account: i % 3 === 0 ? cuentaNomina : cuentaLarga, category: i % 2 === 0 ? mercado : servicios },
      `${descripciones[i % descripciones.length]} ${i + 1}`,
    );
  }

  await movimiento(
    'compra-en-cuotas',
    diaDeMes(1, 12),
    20,
    3_600_000,
    { card: tarjeta, category: mercado },
    nombresDeMedidas.compraEnCuotas,
    { installments: 12 },
  );
  await api.exigir('POST', '/api/v1/operations/card-payments', {
    date: diaDeMes(1, 20),
    amount: dinero(500_000),
    account: cuentaLarga,
    card: tarjeta,
    description: 'Abono extraordinario a la tarjeta de crédito',
    idempotencyKey: 'e2e-medidas-pago-tarjeta',
  });

  const personas = {
    uno: await crearOHallar(api, '/api/v1/people', nombresDeMedidas.personaUno, () =>
      api.exigir('POST', '/api/v1/people', { displayName: nombresDeMedidas.personaUno }),
    ),
    dos: await crearOHallar(api, '/api/v1/people', nombresDeMedidas.personaDos, () =>
      api.exigir('POST', '/api/v1/people', { displayName: nombresDeMedidas.personaDos }),
    ),
  };
  const prestamo = (clave: string, contraparte: string, direccion: number, monto: number) =>
    api.exigir('POST', '/api/v1/loans', {
      date: diaDeMes(2, 5),
      direction: direccion,
      counterparty: contraparte,
      amount: dinero(monto),
      account: cuentaLarga,
      product: 0,
      description: `Préstamo informal ${clave}`,
      idempotencyKey: `e2e-medidas-prestamo-${clave}`,
    });
  const prestamoUno = await prestamo('uno', personas.uno, 1, 1_200_000);
  await prestamo('dos', personas.dos, 2, 800_000);
  await movimiento(
    'abono-prestamo',
    diaDeMes(1, 15),
    43,
    300_000,
    { account: cuentaLarga, counterparty: personas.uno, obligation: prestamoUno.obligation.id },
    'Abono parcial al préstamo informal',
    // Se está cobrando el préstamo por cobrar (dirección 1), no refinanciando cartera sin flujo.
    { flow: 1 },
  );

  await api.exigir('POST', '/api/v1/recurrences', {
    name: nombresDeMedidas.recurrente,
    movementTemplate: 2,
    amount: dinero(1_450_000),
    target: { account: cuentaNomina },
    schedule: {
      frequency: 3,
      interval: 1,
      start: diaDeMes(1, 28),
      end: null,
      dayOfMonth: 28,
      dayOfWeek: null,
    },
  });

  await api.exigir('PUT', `/api/v1/budgets/${encodeURIComponent(mercado)}`, { monthlyLimit: dinero(1_800_000) });
}
