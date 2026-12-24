import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { signoDeTono } from '@core/state/economia';
import { CategoryIconComponent } from '@ui/category-icon';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-recientes-tabla',
  imports: [HlmTooltip, CategoryIconComponent, ChipEstadoComponent, HlmButton, HlmCard, IconComponent, RouterLink],
  host: { class: 'block min-w-0', 'data-slot': 'recientes' },
  styleUrl: './inicio-recientes-tabla.css',
  template: `
    @if (f.puedeVerRecientes()) {
      <section
        hlmCard
        class="min-w-0 gap-3"
        [class.p-5]="!compacta()"
        [class.p-4]="compacta()"
        data-slot="recientes-tarjeta"
        data-retorno-recientes
      >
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
          <div class="min-w-0" [class.overflow-x-auto]="!compacta()" [class.tabla-compacta]="compacta()">
            <table
              class="w-full border-collapse text-sm"
              [class]="compacta() ? '' : 'min-w-[36rem]'"
              data-slot="tabla-reciente"
            >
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
                    <td class="px-2 py-1.5 whitespace-nowrap">{{ f.fechaCorta(fila.date) }}</td>
                    <td class="max-w-0 w-full px-2 py-1.5">
                      <button
                        type="button"
                        class="flex max-w-full min-w-0 items-center gap-2.5 rounded-lg text-start font-medium focus-visible:outline-2 focus-visible:outline-ring"
                        [hlmTooltip]="fila.category ? fila.description + ' · ' + fila.category : fila.description"
                        [disabled]="!f.puedeAbrirDetalle()"
                        (click)="f.abrirMovimiento(fila.id)"
                      >
                        <span
                          class="icono-de-movimiento grid size-8 shrink-0 place-items-center rounded-full bg-accent text-primary"
                          [style.background]="
                            fila.color ? 'color-mix(in srgb, ' + fila.color + ' 16%, var(--surface))' : null
                          "
                          [style.color]="fila.color"
                          ><fin-category-icon [icon]="fila.icon"
                        /></span>
                        <span class="grid min-w-0">
                          <span class="truncate">{{ fila.description }}</span>
                          <span class="truncate text-xs font-normal text-muted-foreground">{{ fila.category }}</span>
                        </span>
                      </button>
                    </td>
                    <td class="max-w-48 truncate px-2 py-1.5" [hlmTooltip]="fila.account">{{ fila.account }}</td>
                    <td
                      class="px-2 py-1.5 text-end font-semibold whitespace-nowrap tabular-nums"
                      [class.text-success]="fila.tipo === 'ingreso'"
                      [class.text-destructive]="fila.tipo === 'gasto'"
                    >
                      <span class="sr-only">{{
                        fila.signo ?? (fila.tipo === 'ingreso' ? '+' : fila.tipo === 'gasto' ? '-' : '')
                      }}</span>
                      <span aria-hidden="true">{{ (fila.signo ?? signoDeTono(fila.tipo)).replace('-', '−') }}</span>
                      {{ fila.importe }}
                    </td>
                    <td class="px-2 py-1.5">
                      <fin-chip-estado
                        [class]="
                          compacta()
                            ? '[&_[data-slot=chip-estado]]:max-w-full [&_[data-slot=chip-estado]]:px-1.5 [&_[data-slot=chip-estado]]:whitespace-normal'
                            : ''
                        "
                        [tono]="fila.confirmado ? 'exito' : 'aviso'"
                        >{{
                          fila.confirmado
                            ? f.i18n.t('dashboard.detailModal.confirmed')
                            : f.i18n.t('dashboard.detailModal.pending')
                        }}</fin-chip-estado
                      >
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
  protected readonly signoDeTono = signoDeTono;
  readonly f = inject(DashboardFachada);
  readonly cantidad = input(6);
  readonly compacta = input(false);
  readonly filas = computed(() => this.f.recientes().slice(0, this.cantidad()));
  readonly titulo = computed(() => this.f.i18n.t('home.latest.title'));
}
