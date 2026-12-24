import { Component, computed, inject, input } from '@angular/core';
import { FilaClasificadaComponent } from '@shared/movements';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-recientes-lista',
  imports: [EncabezadoSeccionComponent, FilaClasificadaComponent, SkeletonComponent],
  host: { class: 'block min-w-0', 'data-slot': 'recientes' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section
        class="grid min-w-0 gap-1 rounded-card bg-card p-4 pt-2.5 shadow-card"
        data-slot="recientes-lista"
        data-retorno-recientes
      >
        <fin-encabezado-seccion
          [titulo]="f.i18n.t('home.latest.title')"
          [accion]="f.puedeVerMovimientos() ? f.i18n.t('dashboard.recent.seeAll') : undefined"
          enlace="/movements"
          [consulta]="f.verTodosParams()"
        />
        @if (f.cargandoSinDatos()) {
          <fin-skeleton tipo="lista" class="p-0! [&>div]:min-h-[3.67rem]" [filas]="cantidad()" />
        } @else if (filas().length) {
          <ul class="divide-y divide-border">
            @for (fila of filas(); track fila.id) {
              <li>
                <button
                  type="button"
                  class="block min-h-14 w-full text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring disabled:cursor-default"
                  [disabled]="!f.puedeAbrirDetalle()"
                  (click)="f.abrirMovimiento(fila.id)"
                >
                  <fin-fila-clasificada
                    class="[&_[data-slot=descripcion]]:line-clamp-none! [&_[data-slot=descripcion]]:whitespace-normal! [&_[data-slot=descripcion]]:wrap-anywhere [&_.line-clamp-1]:line-clamp-none"
                    [compacta]="true"
                    [clase]="fila.clase"
                    [descripcion]="fila.description"
                    [subtitulo]="f.diaCorto(fila.date) + ' · ' + fila.subtitulo"
                    [importe]="fila.importe"
                    [tipo]="fila.tipo"
                    [icono]="fila.categoriaConocida ? fila.icon : null"
                    [color]="fila.color"
                  />
                </button>
              </li>
            }
          </ul>
        } @else {
          <p class="py-3 text-sm text-muted-foreground" data-slot="recientes-vacio">
            {{ f.i18n.t('summary.flow.empty') }}
          </p>
        }
      </section>
    }
  `,
})
export class InicioRecientesListaComponent {
  protected readonly f = inject(DashboardFachada);
  readonly cantidad = input(5);
  protected readonly filas = computed(() => this.f.recientes().slice(0, this.cantidad()));
}
