import { Dialog } from '@angular/cdk/dialog';
import { afterNextRender, Component, ElementRef, inject, Injector } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { NotificationsFachada } from '../../../notifications.fachada';
import { NotificacionesDetalleComponent } from '../../../componentes/notificaciones-detalle/notificaciones-detalle';
import { NotificacionesListaComponent } from '../../../componentes/notificaciones-lista/notificaciones-lista';

const FILA_DE_AVISO = '[data-slot=aviso-movil] > button';

@Component({
  selector: 'fin-notificaciones-movil',
  imports: [NotificacionesListaComponent, NotificacionesDetalleComponent, HojaComponent],
  templateUrl: './notificaciones-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-movil' },
})
export class NotificacionesMovilComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);

  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly dialog = inject(Dialog);
  private origen: { boton: HTMLButtonElement; indice: number } | undefined;

  protected recordarAviso(evento: MouseEvent): void {
    const boton = (evento.target as Element | null)?.closest<HTMLButtonElement>(FILA_DE_AVISO);
    if (this.f.filtro() !== 'unread' || !boton) return;
    const indice = Array.from(this.raiz.querySelectorAll(FILA_DE_AVISO)).indexOf(boton);
    this.origen = { boton, indice };
  }

  protected alCambiarHoja(abierta: boolean): void {
    if (abierta) return;
    const origen = this.origen;
    this.origen = undefined;
    this.f.cerrarAviso();
    if (!origen) return;

    // El cambio de estado de la hoja se emite antes de que Spartan libere el foco.
    const hoja = this.dialog.openDialogs.find((ref) =>
      ref.overlayRef.overlayElement.querySelector('[data-slot=hoja-contenido] fin-notificaciones-detalle'),
    );
    const restaurar = () => this.recuperarFoco(origen);
    if (hoja) hoja.closed.subscribe(() => this.raiz.ownerDocument.defaultView?.requestAnimationFrame(restaurar));
    else afterNextRender(restaurar, { injector: this.injector });
  }

  private recuperarFoco(origen: { boton: HTMLButtonElement; indice: number }): void {
    const documento = this.raiz.ownerDocument;
    if (
      !this.raiz.isConnected ||
      this.f.filtro() !== 'unread' ||
      this.f.avisoAbierto() ||
      origen.boton.isConnected ||
      documento.activeElement !== documento.body
    )
      return;
    const visibles = this.raiz.querySelectorAll<HTMLButtonElement>(FILA_DE_AVISO);
    const destino =
      visibles[Math.min(origen.indice, visibles.length - 1)] ??
      this.raiz.querySelector<HTMLButtonElement>('[data-tour=notificaciones-filtro] [aria-selected=true]');
    destino?.focus();
  }
}
