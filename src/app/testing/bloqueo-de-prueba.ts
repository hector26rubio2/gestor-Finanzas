export function limpiarBloqueoDePrueba(): void {
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage)) {
      if (key.startsWith('finanzas.cierre.v1') || key.startsWith('finanzas.ingreso.')) storage.removeItem(key);
    }
  }
}
