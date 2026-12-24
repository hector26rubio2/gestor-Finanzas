import { readFileSync } from 'node:fs';

const fixture = (nombre) => JSON.parse(readFileSync(new URL(`./fixtures/${nombre}.json`, import.meta.url), 'utf8'));

export const API_SIMULADA = 'http://api.invalido.local';

const clases = fixture('movement-kinds');
const banderas = fixture('feature-flags');
export const CON_IMPORTACION = banderas.map((f) => (f.key === 'import' ? { ...f, isEnabled: true } : f));
export const TODOS_LOS_PERMISOS = fixture('permisos');
export const PERMISOS_VISUALES_ADMIN = [...TODOS_LOS_PERMISOS, 'administracion.ver', 'administracion.usuarios.listar'];

const ahora = '2026-01-01T00:00:00Z';
const organizacion = {
  id: '10000000-0000-0000-0000-000000000001',
  name: 'Espacio de prueba',
  slug: 'prueba',
  baseCurrency: 'COP',
  isActive: true,
  createdAt: ahora,
};

const cuentas = [
  { id: 'a0000000-0000-0000-0000-000000000001', name: 'Ahorros de prueba', kind: 3 },
  { id: 'a0000000-0000-0000-0000-000000000002', name: 'Efectivo de prueba', kind: 1 },
].map((cuenta) => ({
  ...cuenta,
  currency: 'COP',
  institution: null,
  lastFour: null,
  isDefault: false,
  isActive: true,
  createdAt: ahora,
}));

const tarjetas = [
  {
    id: 'd0000000-0000-0000-0000-000000000001',
    name: 'Visa Oro',
    currency: 'COP',
    creditLimit: { amount: '5000000.00', currency: 'COP' },
    cycle: { statementDay: 15, paymentDueDay: 28 },
    terms: null,
    issuer: 'Banco de prueba',
    lastFour: '4242',
    isActive: true,
    createdAt: ahora,
  },
  {
    id: 'd0000000-0000-0000-0000-000000000002',
    name: 'Mastercard Platino',
    currency: 'COP',
    creditLimit: { amount: '8000000.00', currency: 'COP' },
    cycle: { statementDay: 5, paymentDueDay: 20 },
    terms: null,
    issuer: 'Banco de prueba',
    lastFour: '1881',
    isActive: true,
    createdAt: ahora,
  },
];

const dinero = (monto) => ({ amount: monto.toFixed(2), currency: 'COP' });

const categorias = [
  { id: 'c0000000-0000-0000-0000-000000000001', name: 'Mercado', type: 2, color: '#0d9488', icon: 'tag' },
  { id: 'c0000000-0000-0000-0000-000000000002', name: 'Ocio', type: 2, color: '#d97706', icon: 'tag' },
  { id: 'c0000000-0000-0000-0000-000000000003', name: 'Sueldo', type: 1, color: '#4f46e5', icon: 'tag' },
].map((categoria) => ({ ...categoria, parent: null, isActive: true, createdAt: ahora }));

const personas = [
  ['30000000-0000-0000-0000-000000000001', 'Ana Torres', 'Amistad'],
  ['30000000-0000-0000-0000-000000000002', 'Carlos Ruiz', 'Trabajo'],
  ['30000000-0000-0000-0000-000000000003', 'Laura Méndez', 'Familia'],
].map(([id, displayName, relationship]) => ({
  id,
  displayName,
  relationship,
  alias: null,
  email: null,
  phone: null,
  notes: null,
  isActive: true,
  kind: 1,
  createdAt: ahora,
}));

const posiciones = [
  [personas[0], 0, 250000],
  [personas[1], 180000, 0],
  [personas[2], 0, 500000],
].map(([persona, ownDebt, receivable]) => ({
  counterparty: { id: persona.id, name: persona.displayName },
  ownDebt: dinero(ownDebt),
  receivable: dinero(receivable),
  asOf: '2026-01-21',
  otherCurrencies: [],
}));

const inversiones = [
  ['40000000-0000-0000-0000-000000000001', 'Fondo de inversión', 'Fondo', 10_000_000, 9_360_000],
  ['40000000-0000-0000-0000-000000000002', 'ETF Colombia', 'ETF', 4_000_000, 3_876_000],
].map(([id, name, instrumentType, value, cost]) => ({
  id,
  name,
  instrumentType,
  currency: 'COP',
  costBasis: dinero(cost),
  marketValue: dinero(value),
  netContributions: dinero(cost),
  institution: 'Entidad de prueba',
  isActive: true,
  risk: 2,
  createdAt: ahora,
}));

const haceHoras = (horas) => new Date(Date.now() - horas * 3_600_000).toISOString();

export const avisos = [
  ['payment.due', 'Próximo pago', 'Tu pago de servicios vence el 8 de diciembre por COP 320.000.', haceHoras(1), false],
  [
    'budget.limit',
    'Límite de presupuesto',
    'Alimentación ha alcanzado el 80 % de tu presupuesto mensual.',
    haceHoras(3),
    false,
  ],
  ['general.report', 'Reporte disponible', 'Tu reporte mensual ya está listo para consultar.', haceHoras(26), true],
  [
    'debt.overdue',
    'Deuda vencida',
    'Carolina Torres tiene un abono atrasado de COP 150.000 con 5 días de retraso.',
    haceHoras(30),
    false,
  ],
  ['roles.updated', 'Tus roles se actualizaron', 'Tus roles ahora son: Editor.', haceHoras(24 * 4), true],
  ['payment.due', 'Pago de tarjeta', 'El pago mínimo de tu tarjeta vence pronto.', haceHoras(24 * 20), true],
].map(([kind, title, detail, createdAt, leido], indice) => ({
  id: `50000000-0000-0000-0000-00000000000${indice + 1}`,
  kind,
  title,
  payloadJson: JSON.stringify({ detail }),
  readAt: leido ? createdAt : null,
  createdAt,
}));

const usuariosAdmin = [
  ['60000000-0000-0000-0000-000000000001', 'Juan Martínez', 'Administrador'],
  ['60000000-0000-0000-0000-000000000002', 'Carolina Torres', 'Editor'],
  ['60000000-0000-0000-0000-000000000003', 'Ricardo Pérez', 'Consultor'],
].map(([id, displayName, role], indice) => ({
  id,
  displayName,
  email: `${displayName.toLocaleLowerCase().replaceAll(' ', '.')}@example.test`,
  isActive: true,
  lastSeenAt: ahora,
  roles: [role],
  capabilities: [],
  memberships: [
    {
      id: `membresia-${indice}`,
      organizationId: organizacion.id,
      organizationName: organizacion.name,
      status: 'Active',
      effectiveCapabilities: [],
      roles: [],
    },
  ],
}));

const rolesAdmin = [
  ['70000000-0000-0000-0000-000000000001', 'Administrador', 'Acceso completo a la organización', true, true],
  ['70000000-0000-0000-0000-000000000002', 'Editor', 'Puede registrar y editar movimientos', false, true],
  ['70000000-0000-0000-0000-000000000003', 'Consultor', null, false, false],
].map(([id, name, description, isSystem, isActive]) => ({
  id,
  name,
  description,
  organizationId: organizacion.id,
  organizationName: organizacion.name,
  capabilities: [],
  permissions: ['movimientos.ver', 'movimientos.listar', 'cuentas.ver', 'reportes.ver'],
  isSystem,
  isActive,
}));

const eventosAuditoria = [
  ['user.update', 'User', 1, 0],
  ['role.update', 'Role', 2, 1],
  ['organization.update', 'Organization', 1, 3],
  ['user.setActive', 'User', 3, 26],
  ['featureFlag.update', 'FeatureFlag', 1, 30],
  ['role.create', 'Role', 2, 100],
].map(([action, entityType, actor, horas], indice) => ({
  id: `80000000-0000-0000-0000-00000000000${indice}`,
  userId: usuariosAdmin[actor % usuariosAdmin.length].id,
  action,
  entityType,
  entityId: usuariosAdmin[actor % usuariosAdmin.length].id,
  traceId: `trace${indice}abcdef0123456789`,
  changesJson: null,
  createdAt: haceHoras(horas),
  organizationId: organizacion.id,
  actorUserId: usuariosAdmin[(actor + 1) % usuariosAdmin.length].id,
}));

const erroresAdmin = [
  ['Cannot read properties of undefined (reading currency)', 'new', 'web', 14, 5],
  ['Timeout al consultar el tablero de reportes', 'investigating', 'api', 3, 2],
  ['Falla de red al sincronizar', 'resolved', 'desktop', 1, 1],
].map(([message, status, source, occurrences, affectedUsers], indice) => ({
  id: `90000000-0000-0000-0000-00000000000${indice}`,
  fingerprint: `fp${indice}`,
  message,
  source,
  status,
  occurrences,
  affectedUsers,
  version: '2.4.0',
  lastSeenAt: haceHoras(indice * 9 + 1),
  traceId: `trace${indice}abcdef0123456789`,
  title: message,
  severity: 'medium',
}));

const banderasAdmin = [
  'dashboard',
  'movements',
  'movements.cashAdvance',
  'people.history',
  'settings.categories',
  'admin.permissionCatalog',
  'import',
].map((key, indice) => ({
  key,
  organizationId: null,
  userId: null,
  isEnabled: indice !== 2,
  updatedAt: ahora,
}));

const catalogoDePermisos = [
  ['movimientos', 'ver', 1, 'Ver movimientos'],
  ['movimientos', 'listar', 2, 'Listar movimientos'],
  ['movimientos', 'crear', 3, 'Crear movimientos'],
  ['movimientos', 'editar', 4, 'Editar movimientos'],
  ['cuentas', 'ver', 1, 'Ver cuentas'],
  ['cuentas', 'crear', 3, 'Crear cuentas'],
  ['importacion', 'ver', 1, 'Abrir Carga histórica'],
  ['importacion', 'archivos.crear', 3, 'Importar archivos'],
  ['importacion', 'manual.crear', 3, 'Crear registros manualmente'],
  ['importacion', 'pegar.crear', 3, 'Pegar datos'],
  ['importacion', 'previsualizacion.ver', 1, 'Previsualizar registros, relaciones y saldos'],
  ['reportes', 'ver', 1, 'Ver reportes'],
  ['reportes', 'exportar', 7, 'Exportar reportes'],
].map(([resource, accion, action, description]) => ({
  code: `${resource}.${accion}`,
  resource,
  action,
  level: resource === 'importacion' ? 2 : 1,
  description,
}));

const pagina = (items) => ({ items, page: 1, size: items.length, total: items.length, totalPages: 1, hasNext: false });

function movimiento(indice) {
  const clase = clases[indice % clases.length];
  const cuenta = cuentas[indice % cuentas.length];
  const dia = String((indice % 5) + 1).padStart(2, '0');
  return {
    id: `m0000000-0000-0000-0000-${String(indice).padStart(12, '0')}`,
    date: `2026-12-${dia}`,
    kind: clase.kind,
    effect: clase.allowedEffects[0],
    flow: clase.allowedFlows[0],
    amount: {
      original: dinero(1000 * (indice + 1)),
      base: dinero(1000 * (indice + 1)),
      rate: '1',
      rateAsOf: `2026-12-${dia}`,
    },
    links: { account: cuenta.id },
    linkNames: { account: { id: cuenta.id, name: cuenta.name } },
    origin: 1,
    description: `Movimiento de prueba ${indice + 1}`,
    createdAt: ahora,
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  };
}

const TOTAL_MOVIMIENTOS = 60;

function paginaDeMovimientos(cuerpo) {
  const pedido = cuerpo ? JSON.parse(cuerpo) : {};
  const pagina = pedido.page?.page ?? 1;
  const tamano = pedido.page?.size ?? 25;
  const desde = (pagina - 1) * tamano;
  const filtro = pedido.filter?.accounts;
  const indices = Array.from({ length: TOTAL_MOVIMIENTOS }, (_, i) => i);
  const seleccion = filtro?.length ? indices.filter((i) => filtro.includes(cuentas[i % cuentas.length].id)) : indices;
  const items = seleccion.slice(desde, desde + tamano).map(movimiento);
  return { items, page: pagina, size: tamano, total: seleccion.length };
}

export function sesionConPermisos(permisos, organizaciones = [], { superadmin = false } = {}) {
  return {
    user: {
      id: '20000000-0000-0000-0000-000000000001',
      displayName: 'Prueba',
      email: 'prueba@example.test',
      isActive: true,
    },
    organization: organizacion,
    capabilities: [],
    organizations: organizaciones,
    expiresAt: '2027-01-01T00:00:00Z',
    isSuperAdmin: superadmin,
    permissions: superadmin ? [...new Set([...permisos, 'superadmin'])] : permisos,
  };
}

const PERMISO_DE_PARTE = {
  currencies: 'sesion.monedas.listar',
  movementKinds: 'movimientos.clases.listar',
  accounts: 'cuentas.ver',
  cards: 'cuentas.tarjetas.listar',
  categories: 'cuentas.categorias.listar',
  people: 'personas.ver',
  preferences: 'preferencias.ver',
};

export function construirArranque(sesion, banderas, datos = {}) {
  const permisos = new Set(sesion.permissions);
  const omitted = [];
  const parte = (nombre, valor) => {
    if (permisos.has(PERMISO_DE_PARTE[nombre])) return valor;
    omitted.push({ part: nombre, reason: 'forbidden' });
    return null;
  };
  const conCuentas = permisos.has(PERMISO_DE_PARTE.accounts);
  const conTarjetas = permisos.has(PERMISO_DE_PARTE.cards);
  if (!conCuentas && !conTarjetas) omitted.push({ part: 'balances', reason: 'forbidden' });
  return {
    session: sesion,
    featureFlags: banderas,
    currencies: parte('currencies', []),
    movementKinds: parte('movementKinds', datos.movementKinds ?? []),
    accounts: parte('accounts', datos.accounts ?? []),
    cards: parte('cards', datos.cards ?? []),
    categories: parte('categories', datos.categories ?? []),
    people: parte('people', datos.people ?? []),
    preferences: parte('preferences', null),
    notifications: {
      unreadCount: datos.notifications?.filter((aviso) => aviso.readAt === null).length ?? 0,
      latest: datos.notifications ?? [],
    },
    balances:
      conCuentas || conTarjetas
        ? { asOf: '2026-01-31', accounts: conCuentas ? [] : null, cards: conTarjetas ? [] : null }
        : null,
    omitted,
  };
}

const json = (cuerpo) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(cuerpo) });

export async function simularApi(
  context,
  {
    permisos = TODOS_LOS_PERMISOS,
    conDatos = true,
    funcionalidades = banderas,
    organizaciones = [],
    invitaciones = [],
    superadmin = false,
  } = {},
) {
  const sesion = sesionConPermisos(permisos, organizaciones, { superadmin });
  await context.addInitScript(() => {
    try {
      if (localStorage.getItem('finanzas.tutorial.al-entrar') === null)
        localStorage.setItem('finanzas.tutorial.al-entrar', 'false');
    } catch {
      return;
    }
  });
  if (process.env.UI_TEST_OFFLINE_FONTS === '1')
    await context.route('https://fonts.googleapis.com/**', (route) =>
      route.fulfill({ contentType: 'text/css', body: '' }),
    );
  await context.route('**/api/v1/**', (route) => route.fulfill(json([])));
  await context.route('**/api/v1/me/import/schema*', (route) =>
    route.fulfill(
      json({
        properties: {
          people: {
            items: { required: ['ref', 'name'], properties: { ref: { type: 'string' }, name: { type: 'string' } } },
          },
          movements: {
            items: {
              properties: { ref: { type: 'string' }, paidInstallments: { type: 'integer' }, shares: { type: 'array' } },
            },
          },
        },
      }),
    ),
  );
  await context.route('**/config.js', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `window.__FINANZAS_CONFIG__ = { apiBaseUrl: '${API_SIMULADA}' };`,
    }),
  );
  await context.route('**/api/v1/bootstrap*', (route) =>
    route.fulfill(
      json(
        construirArranque(sesion, funcionalidades, {
          movementKinds: clases,
          accounts: conDatos ? cuentas : [],
          cards: conDatos ? tarjetas : [],
          categories: conDatos ? categorias : [],
          people: conDatos ? personas : [],
          notifications: conDatos ? avisos : [],
        }),
      ),
    ),
  );
  await context.route('**/api/v1/session', (route) => route.fulfill(json(sesion)));
  await context.route('**/api/v1/session/invitations*', (route) => route.fulfill(json(invitaciones)));
  await context.route('**/api/v1/feature-flags*', (route) => route.fulfill(json(funcionalidades)));
  await context.route('**/api/v1/movement-kinds*', (route) => route.fulfill(json(clases)));
  await context.route('**/api/v1/me/export', (route) =>
    route.fulfill(json({ format: 'finanzas-export', version: 1, organizations: [] })),
  );
  await context.route('**/api/v1/me', (route) => route.fulfill({ status: 204 }));
  await context.route('**/api/v1/preferences*', (route) => route.fulfill(json(null)));
  await context.route('**/api/v1/accounts*', (route) => route.fulfill(json(conDatos ? cuentas : [])));
  await context.route('**/api/v1/people*', (route) => route.fulfill(json(conDatos ? personas : [])));
  await context.route('**/api/v1/people/debt-positions*', (route) => route.fulfill(json(conDatos ? posiciones : [])));
  await context.route('**/api/v1/obligations*', (route) => route.fulfill(json([])));
  await context.route('**/api/v1/investments*', (route) => route.fulfill(json(conDatos ? inversiones : [])));
  await context.route('**/api/v1/notifications*', (route) => route.fulfill(json(conDatos ? avisos : [])));
  await context.route('**/api/v1/organization/members*', (route) => route.fulfill(json([])));
  await context.route('**/api/v1/superadmin/users*', (route) =>
    route.fulfill(json(pagina(conDatos ? usuariosAdmin : []))),
  );
  await context.route('**/api/v1/superadmin/organizations*', (route) =>
    route.fulfill(
      json(pagina(conDatos ? [{ ...organizacion, isDefault: true, memberCount: usuariosAdmin.length }] : [])),
    ),
  );
  await context.route('**/api/v1/superadmin/roles*', (route) =>
    route.fulfill(json(pagina(conDatos ? rolesAdmin : []))),
  );
  await context.route('**/api/v1/superadmin/permissions*', (route) =>
    route.fulfill(json(conDatos ? catalogoDePermisos : [])),
  );
  await context.route('**/api/v1/superadmin/audit*', (route) =>
    route.fulfill(json(pagina(conDatos ? eventosAuditoria : []))),
  );
  await context.route('**/api/v1/superadmin/errors*', (route) =>
    route.fulfill(json(pagina(conDatos ? erroresAdmin : []))),
  );
  await context.route('**/api/v1/superadmin/feature-flags*', (route) =>
    route.fulfill(json(conDatos ? banderasAdmin : [])),
  );
  await context.route('**/api/v1/superadmin/organizations/*/feature-flags*', (route) =>
    route.fulfill(
      json(
        conDatos
          ? banderasAdmin.map((b) => ({
              key: b.key,
              isEnabled:
                b.key === 'import' ? funcionalidades.some((f) => f.key === 'import' && f.isEnabled) : b.isEnabled,
              source: b.key === 'import' ? 'organization' : 'global',
              organizationValue:
                b.key === 'import' ? funcionalidades.some((f) => f.key === 'import' && f.isEnabled) : null,
              globalEnabled: b.isEnabled,
            }))
          : [],
      ),
    ),
  );
  await context.route('**/api/v1/movements/monthly-counts*', (route) => route.fulfill(json(Array(12).fill(0))));
  await context.route('**/api/v1/movements/search*', (route) =>
    route.fulfill(
      json(conDatos ? paginaDeMovimientos(route.request().postData()) : { items: [], page: 1, size: 25, total: 0 }),
    ),
  );
  await context.route('**/api/v1/dashboard?*', (route) => {
    const consulta = new URL(route.request().url()).searchParams;
    const hasta = consulta.get('to') ?? '2026-01-31';
    const desde = consulta.get('from') ?? '2026-01-01';
    const fechas = conDatos ? [...new Set([desde, hasta])] : [];
    const serie = fechas.map((date, indice) => {
      const ingreso = 125000 + indice * 25000;
      const gasto = 55000 + indice * 10000;
      return { date, income: dinero(ingreso), expense: dinero(gasto), net: dinero(ingreso - gasto) };
    });
    const ingresos = 125000 * fechas.length + (fechas.length > 1 ? 25000 : 0);
    const gastos = 55000 * fechas.length + (fechas.length > 1 ? 10000 : 0);
    return route.fulfill(
      json({
        period: {
          income: dinero(ingresos),
          expense: dinero(gastos),
          net: dinero(ingresos - gastos),
          period: { start: desde, end: hasta },
        },
        accounts: [],
        cards: [],
        topCategories: [],
        series: serie,
        asOf: hasta,
      }),
    );
  });
  await context.route('**/api/v1/exchange-rates*', (route) => {
    const peticion = route.request();
    const pedido =
      peticion.method() === 'PUT'
        ? JSON.parse(peticion.postData())
        : Object.fromEntries(new URL(peticion.url()).searchParams);
    return route.fulfill(
      json({
        from: pedido.from,
        to: pedido.to,
        rate: pedido.rate ?? '4000',
        asOf: pedido.date,
        source: pedido.rate ? 'manual' : 'provider',
      }),
    );
  });
  await context.route('**/api/v1/categories*', (route) => route.fulfill(json(conDatos ? categorias : [])));
  await context.route('**/api/v1/budgets*', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill(
          json(
            conDatos
              ? [
                  {
                    id: 'b0000000-0000-0000-0000-000000000001',
                    category: { id: categorias[0].id, name: categorias[0].name },
                    monthlyLimit: dinero(500000),
                    usage: { usage: dinero(320000), usagePercent: '64', status: 'ok' },
                    updatedAt: ahora,
                  },
                ]
              : [],
          ),
        )
      : route.fulfill({ status: 204, body: '' }),
  );
  await context.route('**/api/v1/events*', (route) =>
    route.fulfill({ status: 200, contentType: 'text/event-stream', body: ': conectado\n\n' }),
  );
}
