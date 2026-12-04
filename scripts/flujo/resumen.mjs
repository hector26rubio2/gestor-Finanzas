const LECTURAS_CON_CUERPO = /\/(search|query|preview)$/;
const METODOS_DE_ESCRITURA = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const LIMITES = {
  mensaje: 300,
  consola: 200,
  entradasDeConsola: 10,
  cuerpo: 600,
  peticiones: 20,
  validacion: 200,
  validaciones: 10,
  valor: 120,
  campos: 30,
};

const sinColores = (texto) => texto.replace(/\u001b\[[0-9;]*m/g, '');
const compactar = (texto) => texto.replace(/\s+/g, ' ').trim();
const unicos = (lista) => [...new Set(lista)];

export const truncar = (texto, limite) => (texto.length <= limite ? texto : `${texto.slice(0, limite - 1)}…`);

export const esEscritura = (metodo, ruta) =>
  METODOS_DE_ESCRITURA.has(metodo) && ruta.startsWith('/api/v1/') && !LECTURAS_CON_CUERPO.test(ruta);

export function respuestaDeEscritura(indicada, creado) {
  if (!indicada) return { status: 200, body: creado };
  return { status: indicada.status ?? 200, body: indicada.body };
}

export function cuerpoLegible(texto) {
  if (!texto) return null;
  if (texto.length > LIMITES.cuerpo) return truncar(texto, LIMITES.cuerpo);
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

export const mensajeDeFallo = (error) =>
  truncar(sinColores(String(error?.message ?? error)).split('\n')[0], LIMITES.mensaje);

export const resumirConsola = (entradas) =>
  unicos(entradas.map((entrada) => truncar(compactar(sinColores(entrada)), LIMITES.consola))).slice(
    0,
    LIMITES.entradasDeConsola,
  );

const resumirValidaciones = (textos) =>
  unicos(textos.map((texto) => truncar(compactar(texto), LIMITES.validacion)))
    .filter(Boolean)
    .slice(0, LIMITES.validaciones);

const resumirCampo = ({ etiqueta, valor, secreto }) => ({
  etiqueta: truncar(compactar(etiqueta), LIMITES.valor),
  valor: secreto && valor ? '***' : truncar(compactar(valor), LIMITES.valor),
});

export function armarResumen({ fallo, consola, peticiones, validaciones, dialogoAbierto, campos }) {
  const errores = resumirConsola(consola);
  const rechazada = peticiones.some((peticion) => peticion.estado >= 400);
  const avisos = resumirValidaciones(validaciones);
  return {
    ok: !fallo && errores.length === 0 && !rechazada && avisos.length === 0,
    fallo,
    consola: errores,
    peticiones: peticiones.slice(0, LIMITES.peticiones),
    validaciones: avisos,
    dialogoAbierto,
    campos: campos.slice(0, LIMITES.campos).map(resumirCampo),
  };
}

export const codigoDeSalida = (resumen) => (resumen.ok ? 0 : 1);
