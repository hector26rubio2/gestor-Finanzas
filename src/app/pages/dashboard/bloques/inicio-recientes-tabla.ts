import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { CategoryIconComponent } from '@ui/category-icon';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../dashboard-fachada';

@Component({
  selector: 'fin-inicio-recientes-tabla',
  imports: [CategoryIconComponent, ChipEstadoComponent, HlmButton, HlmCard, IconComponent, RouterLink],
  host: { class: 'block min-w-0', 'data-slot': 'recientes' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section hlmCard class="min-w-0 gap-3 p-5" data-slot="recientes-tarjeta">
        <header class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="flex items-center gap-2 text-base font-bold">
            <fin-icon name="list" class="[--icon-size:20px]" />{{ titulo() }}
          </h2>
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
        @if (!filas().length) {
          <p class="py-4 text-center text-sm text-muted-foreground">{{ f.i18n.t('summary.flow.empty') }}</p>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[40rem] border-collapse text-sm" data-slot="tabla-reciente">
              <caption class="sr-only">
                {{
                  titulo()
                }}
              </caption>
              <thead>
                <tr class="border-b border-border text-start text-xs text-muted-foreground">
                  <th scope="col" class="px-2 py-2 text-start font-semibold">
                    {{ f.i18n.t('dashboard.detail.date') }}
                  </th>
                  <th scope="col" class="px-2 py-2 text-start font-semibold">
                    {{ f.i18n.t('dashboard.table.description') }}
                  </th>
                  <th scope="col" class="px-2 py-2 text-start font-semibold">
                    {{ f.i18n.t('dashboard.detail.account') }}
                  </th>
                  <th scope="col" class="px-2 py-2 text-start font-semibold">
                    {{ f.i18n.t('dashboard.detail.category') }}
                  </th>
                  <th scope="col" class="px-2 py-2 text-end font-semibold">
                    {{ f.i18n.t('dashboard.chart.amountAxis') }}
                  </th>
                  <th scope="col" class="px-2 py-2 text-start font-semibold">
                    {{ f.i18n.t('workspace.inspector.facts.status') }}
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (fila of filas(); track fila.id) {
                  <tr class="border-b border-border last:border-0">
                    <td class="px-2 py-2.5 whitespace-nowrap">{{ f.fechaCorta(fila.date) }}</td>
                    <td class="px-2 py-2.5">
                      <button
                        type="button"
                        class="flex min-h-11 items-center gap-2.5 rounded-lg text-start font-semibold"
                        [disabled]="!f.puedeAbrirDetalle()"
                        (click)="f.abrirMovimiento(fila.id)"
                      >
                        <span
                          class="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-primary"
                          [style.background]="
                            fila.color ? 'color-mix(in srgb, ' + fila.color + ' 16%, var(--surface))' : null
                          "
                          [style.color]="fila.color"
                          ><fin-category-icon [icon]="fila.icon"
                        /></span>
                        <span class="line-clamp-2 min-w-0 break-words">{{ fila.description }}</span>
                      </button>
                    </td>
                    <td class="px-2 py-2.5">{{ fila.account }}</td>
                    <td class="px-2 py-2.5">
                      <fin-chip-estado tono="info">{{ fila.category }}</fin-chip-estado>
                    </td>
                    <td
                      class="px-2 py-2.5 text-end font-bold tabular-nums"
                      [class.text-success]="fila.tipo === 'ingreso'"
                      [class.text-destructive]="fila.tipo === 'gasto'"
                    >
                      <span class="sr-only">{{
                        fila.tipo === 'ingreso' ? '+' : fila.tipo === 'gasto' ? '-' : ''
                      }}</span>
                      <span aria-hidden="true">{{
                        fila.tipo === 'ingreso' ? '+' : fila.tipo === 'gasto' ? '−' : ''
                      }}</span>
                      {{ fila.importe }}
                    </td>
                    <td class="px-2 py-2.5">
                      <fin-chip-estado [tono]="fila.confirmado ? 'exito' : 'aviso'">{{
                        fila.confirmado
                          ? f.i18n.t('dashboard.detailModal.confirmed')
                          : f.i18n.t('dashboard.detailModal.pending')
                      }}</fin-chip-estado>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `,
})
export class InicioRecientesTablaComponent {
  readonly f = inject(DashboardFachada);
  readonly cantidad = input(6);
  readonly filas = computed(() => this.f.recientes().slice(0, this.cantidad()));
  readonly titulo = computed(() => this.f.i18n.t('home.latest.title'));
}
