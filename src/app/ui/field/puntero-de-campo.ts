const TIPOS_DE_EDICION = new Set(['text', 'search', 'number', 'password', 'email', 'tel', 'url']);
const MARCA = 'data-puntero-en-borde';

/** Do not alter focus, selection, or events: only the mouse cursor at the painted edge. */
export function instalarPunteroDeCampo(documento: Document): () => void {
  let anterior: HTMLInputElement | HTMLTextAreaElement | null = null;
  const limpiar = () => {
    anterior?.removeAttribute(MARCA);
    anterior = null;
  };
  const actualizar = (evento: PointerEvent) => {
    if (evento.pointerType !== 'mouse') return;
    const vista = documento.defaultView;
    const candidato = evento.target;
    if (
      !vista ||
      (!(candidato instanceof vista.HTMLInputElement) && !(candidato instanceof vista.HTMLTextAreaElement))
    ) {
      limpiar();
      return;
    }
    if (
      candidato.disabled ||
      candidato.readOnly ||
      (candidato instanceof vista.HTMLInputElement && !TIPOS_DE_EDICION.has(candidato.type))
    ) {
      limpiar();
      return;
    }
    if (anterior !== candidato) limpiar();
    anterior = candidato;
    const caja = candidato.closest<HTMLElement>('[data-slot="input-group"]') ?? candidato;
    const rect = caja.getBoundingClientRect();
    const margenX = Math.min(rect.width / 4, (4 * rect.width) / Math.max(1, caja.offsetWidth));
    const margenY = Math.min(rect.height / 4, (4 * rect.height) / Math.max(1, caja.offsetHeight));
    const borde =
      evento.clientX - rect.left < margenX ||
      rect.right - evento.clientX < margenX ||
      evento.clientY - rect.top < margenY ||
      rect.bottom - evento.clientY < margenY;
    if (candidato.hasAttribute(MARCA) !== borde) candidato.toggleAttribute(MARCA, borde);
  };
  const salir = (evento: PointerEvent) => {
    if (!evento.relatedTarget) limpiar();
  };
  documento.addEventListener('pointermove', actualizar, { passive: true });
  documento.addEventListener('pointerover', actualizar, { passive: true });
  documento.addEventListener('pointerout', salir, { passive: true });
  return () => {
    limpiar();
    documento.removeEventListener('pointermove', actualizar);
    documento.removeEventListener('pointerover', actualizar);
    documento.removeEventListener('pointerout', salir);
  };
}
