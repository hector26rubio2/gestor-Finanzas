import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { FilaClasificadaComponent } from '@shared/movements';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-recientes-lista',
  imports: [EncabezadoSeccionComponent, FilaClasificadaComponent, HlmButton, IconComponent, RouterLink],
  host: { class: 'block min-w-0', 'data-slot': 'recientes' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section class="grid min-w-0 gap-2" data-slot="recientes-lista" data-retorno-recientes>
        @if (plana()) {
          <fin-encabezado-seccion
            [titulo]="f.i18n.t('home.recent.title')"
            [accion]="f.puedeVerMovimientos() ? f.i18n.t('dashboard.recent.seeAll') : undefined"
            enlace="/movements"
            [consulta]="f.verTodosParams()"
          />
        } @else {
          <header class="flex items-center justify-between gap-2">
            <h2 class="text-base font-bold">{{ f.i18n.t('home.recent.title') }}</h2>
            @if (f.puedeVerMovimientos()) {
              <a
                hlmBtn
                variant="ghost"
                size="sm"
                class="min-h-11 rounded-lg text-primary"
                routerLink="/movements"
                [queryParams]="f.verTodosParams()"
                >{{ f.i18n.t('dashboard.recent.seeAll') }}<fin-icon name="next"
              /></a>
            }
          </header>
        }
        @if (!grupos().length) {
          @if (plana()) {
            <div class="flex items-center gap-3 rounded-card bg-card p-4 shadow-card" data-slot="recientes-vacio">
              <span class="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-primary">
                <fin-icon name="movements" />
              </span>
              <p class="text-sm text-muted-foreground">{{ f.i18n.t('summary.flow.empty') }}</p>
            </div>
          } @else {
            <p class="py-4 text-center text-sm text-muted-foreground">{{ f.i18n.t('summary.flow.empty') }}</p>
          }
        }
        @if (plana() && grupos().length) {
          <div class="overflow-hidden rounded-card bg-card shadow-card">
            @for (grupo of grupos(); track grupo.fecha) {
              <div data-slot="grupo-de-dia">
                <h3 class="bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
                  {{ grupo.etiqueta }}
                </h3>
                <ul class="divide-y divide-border px-4">
                  @for (fila of grupo.items; track fila.id) {
                    <li>
                      <button
                        type="button"
                        class="block min-h-14 w-full text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring disabled:cursor-default"
                        [disabled]="!f.puedeAbrirDetalle()"
                        (click)="f.abrirMovimiento(fila.id)"
                      >
                        <fin-fila-clasificada
                          class="[&_[data-slot=descripcion]]:whitespace-normal! [&_[data-slot=descripcion]]:line-clamp-none! [&_[data-slot=descripcion]]:wrap-anywhere [&_.line-clamp-1]:line-clamp-none"
                          [compacta]="true"
                          [clase]="fila.clase"
                          [descripcion]="fila.description"
                          [subtitulo]="fila.subtitulo"
                          [importe]="fila.importe"
                          [tipo]="fila.tipo"
                          [signoExplicito]="fila.signo"
                          [icono]="fila.categoriaConocida ? fila.icon : null"
                          [color]="fila.color"
                        />
                      </button>
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
        } @else {
          @for (grupo of grupos(); track grupo.fecha) {
            <div data-slot="grupo-de-dia" class="rounded-card border border-border bg-card px-3 py-2">
              <h3 class="mt-1 text-xs font-semibold text-muted-foreground">{{ grupo.etiqueta }}</h3>
              <ul class="divide-y divide-border">
                @for (fila of grupo.items; track fila.id) {
                  <li>
                    <button
                      type="button"
                      class="block w-full rounded-lg text-start disabled:cursor-default"
                      [disabled]="!f.puedeAbrirDetalle()"
                      (click)="f.abrirMovimiento(fila.id)"
                    >
                      <fin-fila-clasificada
                        [clase]="fila.clase"
                        [descripcion]="fila.description"
                        [subtitulo]="fila.subtitulo"
                        [importe]="fila.importe"
                        [tipo]="fila.tipo"
                        [signoExplicito]="fila.signo"
                        [icono]="fila.categoriaConocida ? fila.icon : null"
                        [color]="fila.color"
                      />
                    </button>
                  </li>
                }
              </ul>
            </div>
          }
        }
      </section>
    }
  `,
})
export class InicioRecientesListaComponent {
  readonly f = inject(DashboardFachada);
  readonly cantidad = input(5);
  readonly plana = input(false);
  readonly grupos = computed(() => this.f.agruparRecientes(this.f.recientes().slice(0, this.cantidad())));
}
