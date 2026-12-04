import { ErrorDeUso } from './argumentos.mjs';

const CLAVES_DEL_FLUJO = ['ruta', 'ancho', 'pasos', 'respuestas'];
const CLAVE_DE_RESPUESTA = /^(GET|POST|PUT|PATCH|DELETE) \/api\/v1\/\S*$/;

const esObjeto = (valor) => typeof valor === 'object' && valor !== null && !Array.isArray(valor);
const esTexto = (valor) => typeof valor === 'string' && valor.length > 0;

const esMapa = (valor, esValorValido) =>
  esObjeto(valor) && Object.keys(valor).length > 0 && Object.values(valor).every(esValorValido);

const ACCIONES = {
  atajo: [(v) => Array.isArray(v) && v.length > 0 && v.every(esTexto), 'una lista de teclas'],
  llenar: [(v) => esMapa(v, (x) => ['string', 'number'].includes(typeof x)), 'un objeto campo y valor'],
  elegir: [(v) => esMapa(v, esTexto), 'un objeto etiqueta y opcion'],
  elegirPendientes: [(v) => v === true, 'true'],
  clic: [esTexto, 'el nombre de un boton'],
  enviar: [(v) => v === true, 'true'],
  esperar: [esTexto, 'un texto visible'],
};

function exigir(condicion, mensaje) {
  if (!condicion) throw new ErrorDeUso(`Flujo invalido: ${mensaje}`);
}

function validarPaso(paso, indice) {
  exigir(esObjeto(paso), `el paso ${indice} debe ser un objeto`);
  const claves = Object.keys(paso);
  const desconocida = claves.find((clave) => !Object.hasOwn(ACCIONES, clave));
  exigir(!desconocida, `paso ${indice}: accion desconocida «${desconocida}»`);
  exigir(claves.length === 1, `paso ${indice}: debe tener una sola accion`);
  const [esValida, esperado] = ACCIONES[claves[0]];
  exigir(esValida(paso[claves[0]]), `paso ${indice}: «${claves[0]}» espera ${esperado}`);
}

function validarRespuestas(respuestas) {
  exigir(esObjeto(respuestas), '«respuestas» debe ser un objeto');
  for (const [clave, respuesta] of Object.entries(respuestas)) {
    exigir(CLAVE_DE_RESPUESTA.test(clave), `«respuestas» usa claves «METODO /api/v1/ruta», no «${clave}»`);
    exigir(esObjeto(respuesta), `«respuestas» de «${clave}» debe ser un objeto`);
    exigir(
      respuesta.status === undefined || Number.isInteger(respuesta.status),
      `«status» de «${clave}» debe ser un entero`,
    );
  }
}

export function validarFlujo(flujo) {
  exigir(esObjeto(flujo), 'debe ser un objeto');
  const sobrante = Object.keys(flujo).find((clave) => !CLAVES_DEL_FLUJO.includes(clave));
  exigir(!sobrante, `clave desconocida «${sobrante}»`);
  exigir(esTexto(flujo.ruta), 'falta «ruta»');
  exigir(Array.isArray(flujo.pasos), 'falta «pasos» como lista');
  exigir(
    flujo.ancho === undefined || (Number.isInteger(flujo.ancho) && flujo.ancho > 0),
    '«ancho» debe ser un entero positivo',
  );
  flujo.pasos.forEach(validarPaso);
  if (flujo.respuestas !== undefined) validarRespuestas(flujo.respuestas);
  return flujo;
}

export function parsearFlujo(texto) {
  let flujo;
  try {
    flujo = JSON.parse(texto.replace(/^﻿/, ''));
  } catch (error) {
    throw new ErrorDeUso(`Flujo invalido: JSON mal formado (${error.message})`);
  }
  return validarFlujo(flujo);
}
