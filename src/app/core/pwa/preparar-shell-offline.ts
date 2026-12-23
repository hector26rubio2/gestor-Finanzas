/** Solo al activar la copia: el Service Worker pudo instalarse después de que
 * los módulos iniciales ya se hubieran descargado, por lo que su grupo lazy
 * aún no los tiene. Se calientan exclusivamente recursos de compilación
 * cargados por esta página. Nunca se solicitan config.js, API ni datos privados. */
export async function prepararShellOffline(): Promise<void> {
  if (!navigator.onLine || !('serviceWorker' in navigator) || !('caches' in window))
    throw new Error('La aplicación sin conexión no está disponible.');
  const base = new URL('.', document.baseURI);
  const urls = new Set<string>();
  const agregar = (nombre: string) => {
    const url = new URL(nombre, base);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
    const ruta = url.pathname.slice(base.pathname.length);
    if (/^(?:main|chunk|polyfills)-[a-zA-Z0-9_-]+\.js$/.test(ruta)) urls.add(url.href);
  };
  for (const entrada of performance.getEntriesByType('resource')) agregar(entrada.name);
  for (const script of Array.from(document.scripts)) if (script.src) agregar(script.src);
  if (![...urls].some((url) => /\/main-[^/]+\.js$/.test(url))) throw new Error('No se identificó el shell estático.');
  const sw = navigator.serviceWorker;
  if (!sw.controller) {
    await new Promise<void>((resolve, reject) => {
      const terminar = (error?: Error) => {
        clearTimeout(reloj);
        sw.removeEventListener('controllerchange', revisar);
        if (error) reject(error);
        else resolve();
      };
      const revisar = () => {
        if (sw.controller) terminar();
      };
      const reloj = setTimeout(() => terminar(new Error('La PWA aún no está preparada.')), 40_000);
      sw.addEventListener('controllerchange', revisar);
      void sw.ready.then(revisar, () => terminar(new Error('La PWA no se pudo instalar.')));
      revisar();
    });
  }
  if (!sw.controller || !navigator.onLine) throw new Error('La PWA aún no está preparada.');
  const pendientes = [...urls];
  for (let pos = 0; pos < pendientes.length; pos += 4) {
    await Promise.all(
      pendientes.slice(pos, pos + 4).map(async (url) => {
        if (!navigator.onLine || !sw.controller) throw new Error('Se perdió la conexión al preparar la PWA.');
        if (await caches.match(url)) return;
        const respuesta = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
        if (!respuesta.ok) throw new Error('No pudo guardarse el shell estático.');
        await respuesta.arrayBuffer();
        if (!(await caches.match(url))) throw new Error('El shell aún no se puede abrir sin red.');
      }),
    );
  }
}
