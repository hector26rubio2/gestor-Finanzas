import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HeaderActionsService, ponerAccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';
import { FormsModule } from '@angular/forms';
import { SegmentedComponent } from '@ui/segmented';
import { UiSelectComponent } from '@ui/select';
import { NotificationsFachada } from '../../notifications-fachada';
import { NotificacionesTabletaCategoriasComponent } from './notificaciones-tableta-categorias';
import { NotificacionesTabletaLecturaComponent } from './notificaciones-tableta-lectura';
import { NotificacionesTabletaListaComponent } from './notificaciones-tableta-lista';

@Component({
  selector: 'fin-notificaciones-tableta',
  imports: [
    FormsModule,
    UiSelectComponent,
    NotificacionesTabletaCategoriasComponent,
    NotificacionesTabletaLecturaComponent,
    NotificacionesTabletaListaComponent,
    SegmentedComponent,
  ],
  template: `
    <div
      class="grid min-w-0 items-start gap-5 pb-4"
      [class]="
        horizontal()
          ? 'grid-cols-[12rem_minmax(0,1fr)_19rem] min-[1180px]:grid-cols-[13rem_minmax(0,1fr)_24rem]'
          : 'grid-cols-[minmax(0,1fr)]'
      "
      [attr.data-orientacion]="orientacion()"
    >
      @if (horizontal()) {
        <aside
          class="sticky top-4 rounded-card bg-card p-3 shadow-card"
          data-slot="categorias-laterales"
          [attr.aria-label]="i18n.t('notifications.filter.label')"
        >
          <app-notificaciones-tableta-categorias />
        </aside>
      } @else {
        <div class="flex flex-wrap items-center gap-3" data-slot="barra-de-avisos">
          <fin-segmented
            estilo="acento"
            data-tour="notificaciones-filtro"
            [ariaLabel]="i18n.t('notifications.filter.label')"
            [value]="f.filtro()"
            [options]="f.opcionesSegmentadas()"
            (valueChange)="f.cambiarFiltro($event)"
          />
          <fin-select
            class="w-56"
            [ngModel]="f.categoria()"
            (ngModelChange)="f.elegirCategoria($event)"
            [options]="opcionesDeCategoria()"
            [ariaLabel]="i18n.t('notifications.tablet.categories')"
          />
        </div>
      }
      <app-notificaciones-tableta-lista (elegido)="alElegir()" />
      @if (horizontal()) {
        <section
          role="region"
          class="sticky top-4 max-h-[calc(100dvh-2rem)] min-w-0 overflow-y-auto rounded-card bg-card p-5 shadow-card"
          data-slot="lectura-persistente"
          [attr.aria-label]="i18n.t('notifications.tablet.reading')"
        >
          <app-notificaciones-tableta-lectura />
        </section>
      }
    </div>
    @if (!horizontal() && panelAbierto() && f.seleccionada()) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="cerrarPanel()"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="i18n.t('notifications.tablet.reading')"
        (keydown.escape)="cerrarPanel()"
      >
        <app-notificaciones-tableta-lectura [conCierre]="true" (cerrar)="cerrarPanel()" />
      </section>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'notificaciones-tableta' },
})
export class NotificacionesTabletaComponent {
  private readonly acciones = inject(HeaderActionsService);
  private readonly pantalla = inject(Pantalla);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly i18n = inject(I18nService);
  protected readonly f = inject(NotificationsFachada);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly panelAbierto = signal(false);
  protected readonly opcionesDeCategoria = computed(() => [
    { value: 'all', label: this.i18n.t('notifications.category.all') },
    ...this.f.categorias().map((c) => ({ value: c.tipo, label: this.i18n.t('notifications.category.' + c.tipo) })),
  ]);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.acciones.puedeMarcarTodas()
        ? {
            icono: 'more',
            etiqueta: this.i18n.t('notifications.options'),
            ejecutar: () => undefined,
            opciones: [
              {
                icono: 'check',
                etiqueta: this.i18n.t('notifications.markAll'),
                ejecutar: () => this.acciones.readAll()?.(),
              },
            ],
          }
        : null,
    );
    effect(() => {
      if (this.panelAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }

  protected alElegir(): void {
    if (!this.horizontal()) this.panelAbierto.set(true);
  }

  protected cerrarPanel(): void {
    this.panelAbierto.set(false);
  }
}
