import { simularApi } from '../api-simulada.mjs';

async function respuestasSimuladas() {
  const rutas = new Map();
  await simularApi({
    addInitScript: async () => undefined,
    route: async (patron, atender) => rutas.set(patron, atender),
  });
  return async (patron) => {
    let cuerpo;
    await rutas.get(patron)({ fulfill: async (respuesta) => (cuerpo = respuesta.body) });
    return JSON.parse(cuerpo);
  };
}

export async function arranqueCompleto() {
  const pedir = await respuestasSimuladas();
  const [arranque, categorias] = await Promise.all([pedir('**/api/v1/bootstrap*'), pedir('**/api/v1/categories*')]);
  return { ...arranque, categories: categorias };
}
