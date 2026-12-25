import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import type { AppNotification } from '@core/modelo/view-model';
import { IconComponent } from '@ui/icon';
import { EmptyStateComponent } from '@ui/empty-state';
import { NotificationsFachada } from '../../notifications.fachada';
import { tipoDeAviso } from '../../dominio/notification-presentation';
import { FechaHoraPipe } from '@shared/utils/fecha-hora.pipe';

@Component({
  selector: 'fin-notificaciones-detalle',
  imports: [
    FechaHoraPipe,
    HlmButton,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuTrigger,
    IconComponent,
    EmptyStateComponent,
  ],
  templateUrl: './notificaciones-detalle.html',
  host: { class: 'block min-w-0' },
})
export class NotificacionesDetalleComponent {
  readonly f = inject(NotificationsFachada);
  private readonly router = inject(Router);
  readonly aviso = input<AppNotification | null>(null);
  readonly movil = input(false);
  protected readonly actual = computed(() => this.aviso() ?? this.f.seleccionada());
  protected readonly presentacion = computed(() => {
    const n = this.actual();
    return n ? this.f.presentacion(n) : null;
  });
  protected readonly etiquetaDeOrigen = computed(() => {
    const n = this.actual();
    return n && this.presentacion()?.ruta ? this.f.i18n.t(`notifications.origin.${tipoDeAviso(n.kind)}`) : null;
  });

  protected irAlOrigen(): void {
    const ruta = this.presentacion()?.ruta;
    if (!ruta) return;
    this.f.cerrarAviso();
    void this.router.navigateByUrl(ruta);
  }
}
