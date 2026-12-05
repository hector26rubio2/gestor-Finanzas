import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { FilaMovimientoComponent } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../dashboard-fachada';

@Component({
  selector: 'fin-inicio-recientes-lista',
  imports: [FilaMovimientoComponent, HlmButton, IconComponent, RouterLink],
  host: { class: 'block min-w-0', 'data-slot': 'recientes' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section class="grid min-w-0 gap-2" data-slot="recientes-lista">
        <header class="flex items-center justify-between gap-2">
          <h2 class="text-base font-bold">{{ f.i18n.t('home.recent.title') }}</h2>
          @if (f.puedeVerMovimientos()) {
            <a
              hlmBtn
              variant="ghost"
              size="sm"
              class="min-h-11 rounded-full text-primary"
              routerLink="/movements"
              [queryParams]="f.verTodosParams()"
              >{{ f.i18n.t('dashboard.recent.seeAll') }}<fin-icon name="next"
            /></a>
          }
        </header>
        @if (!grupos().length) {
          <p class="py-4 text-center text-sm text-muted-foreground">{{ f.i18n.t('summary.flow.empty') }}</p>
        }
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
                    <fin-fila-movimiento
                      [descripcion]="fila.description"
                      [categoria]="fila.category"
                      [icono]="fila.icon"
                      [color]="fila.color"
                      [importe]="fila.importe"
                      [tipo]="fila.tipo"
                    />
                  </button>
                </li>
              }
            </ul>
          </div>
        }
      </section>
    }
  `,
})
export class InicioRecientesListaComponent {
  readonly f = inject(DashboardFachada);
  readonly cantidad = input(5);
  readonly grupos = computed(() => this.f.agruparRecientes(this.f.recientes().slice(0, this.cantidad())));
}
