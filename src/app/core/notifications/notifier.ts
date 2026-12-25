export function descargaUnica<T>(descargar: () => Promise<T>): () => Promise<T> {
  let pendiente: Promise<T> | null = null;
  return () =>
    (pendiente ??= descargar().catch((error: unknown) => {
      pendiente = null;
      throw error;
    }));
}

export const notifier = descargaUnica(() => import('@spartan-ng/brain/sonner').then((module) => module.toast));
