// Este proxy pertenece exclusivamente a la prueba local de borradores offline.
// El navegador puede elegir una ruta conocida; nunca un host, puerto o URL absoluta.
const lecturas = [
  '/api/v1/auth/csrf',
  '/api/v1/crypto/public-key',
  '/api/v1/auth/methods',
  '/api/v1/session',
  '/api/v1/session/invitations',
  // Preferencias precarga estas dos lecturas con el usuario sintético propietario/superadmin.
  '/api/v1/organization/members',
  '/api/v1/superadmin/roles',
  '/api/v1/bootstrap',
  '/api/v1/events',
  '/api/v1/accounts',
  '/api/v1/cards',
  '/api/v1/categories',
  '/api/v1/currencies',
  '/api/v1/people',
  '/api/v1/obligations',
  '/api/v1/investments',
  '/api/v1/recurrences',
  '/api/v1/calendar/projected',
  '/api/v1/preferences',
  '/api/v1/notifications',
  '/api/v1/feature-flags',
  '/api/v1/movement-kinds',
  '/api/v1/dashboard',
  '/api/v1/dashboards',
  '/api/v1/budgets',
  '/api/v1/exchange-rates',
];
const escrituras = [
  '/api/v1/auth/login',
  '/api/v1/movements/search',
  '/api/v1/movements/sync',
  '/api/v1/client-errors',
];

export function opcionesApiOffline(method, target, headers = {}) {
  if (typeof target !== 'string' || !target.startsWith('/api/v1/') || target.includes('\\') || target.includes('#'))
    return null;
  const [rawPath, ...query] = target.split('?');
  // Seleccionar la ruta fija, sin normalizar segmentos o escapes de rutas desconocidas.
  const path = (method === 'GET' ? lecturas : method === 'POST' ? escrituras : []).find((x) => x === rawPath);
  if (!path) return null;
  const search = new URLSearchParams(query.join('?')).toString();
  return {
    hostname: '127.0.0.1',
    port: 5212,
    method: method === 'GET' ? 'GET' : 'POST',
    path: path + (search ? '?' + search : ''),
    headers: { ...headers, host: '127.0.0.1:5212', origin: 'http://127.0.0.1:5212' },
  };
}

export function reenviarRespuestaOffline(remote, res) {
  // Impedir que el navegador siga una redireccion a otro origen.
  if (remote.statusCode >= 300 && remote.statusCode < 400) {
    remote.resume();
    res.writeHead(502);
    res.end();
    return;
  }
  res.writeHead(remote.statusCode, remote.headers);
  remote.pipe(res);
}
