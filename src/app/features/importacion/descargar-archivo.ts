export function descargarArchivo(nombre: string, partes: BlobPart[], tipo: string): void {
  const enlace = document.createElement('a');
  enlace.download = nombre;
  enlace.href = URL.createObjectURL(new Blob(partes, { type: tipo }));
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}
