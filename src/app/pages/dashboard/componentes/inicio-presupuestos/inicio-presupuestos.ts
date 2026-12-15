import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-presupuestos',
  imports: [
    BarraDeAvanceComponent,
    EmptyStateComponent,
    HlmButton,
    HlmCard,
    IconComponent,
    RouterLink,
    SkeletonComponent,
  ],
  host: { class: 'grid min-w-0', 'data-visual': 'presupuestos' },
  template: `
    <section hlmCard class="min-w-0 gap-3 p-4" data-slot="presupuestos">
      <header class="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 class="text-sm font-bold">{{ f.i18n.t('summary.budgets.title') }}</h2>
          <p class="text-xs text-muted-foreground">{{ f.etiquetaDelMes() }}</p>
        </div>
        @if (f.puedeEditarPresupuestos()) {
          <a hlmBtn variant="ghost" size="sm" routerLink="/settings" [queryParams]="{ section: 'categories' }">
            {{ f.i18n.t('summary.budgets.manage') }}<fin-icon name="next" />
          </a>
        }
      </header>
      @switch (f.presupuestos.estado()) {
        @case ('error') {
          <p class="text-sm text-destructive" role="alert">{{ f.i18n.t('summary.budgets.error') }}</p>
        }
        @case ('listo') {
          @if (f.presupuestosVisibles().length) {
            <ul class="grid gap-3">
              @for (fila of f.presupuestosVisibles(); track fila.categoria.id) {
                @if (fila.estado; as estado) {
                  <li class="grid gap-1.5">
                    <div class="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
                      <span class="min-w-0 truncate text-sm font-medium">{{ fila.categoria.name }}</span>
                      <span class="tabular-nums text-muted-foreground"
                        ><b class="text-foreground">{{ f.dinero(fila.gastado) }}</b> /
                        {{ f.dinero(fila.limite ?? 0) }}</span
                      >
                    </div>
                    <fin-barra-de-avance
                      grosor="fina"
                      [porcentaje]="estado.porcentaje"
                      [nivel]="estado.nivel === 'ok' ? 'acento' : estado.nivel"
                      [etiqueta]="
                        f.i18n.t('budgets.progress.aria', { name: fila.categoria.name, percent: estado.porcentaje })
                      "
                    />
                    <p
                      class="text-xs"
                      [class.text-destructive]="estado.nivel === 'excedido'"
                      [class.text-warning]="estado.nivel === 'alerta'"
                      [class.text-muted-foreground]="estado.nivel === 'ok'"
                    >
                      {{ f.i18n.t('budgets.percentUsed', { percent: estado.porcentaje }) }} ·
                      {{
                        estado.diferencia >= 0
                          ? f.i18n.t('budgets.remaining', { amount: f.dinero(estado.diferencia) })
                          : f.i18n.t('budgets.over', { amount: f.dinero(-estado.diferencia) })
                      }}
                    </p>
                  </li>
                }
              }
            </ul>
            @if (f.presupuestosOcultos() > 0) {
              <p class="text-xs text-muted-foreground">
                {{ f.i18n.t('summary.budgets.more', { count: f.presupuestosOcultos() }) }}
              </p>
            }
          } @else {
            <fin-empty
              icon="percent"
              [title]="f.i18n.t('summary.budgets.title')"
              [detail]="
                f.i18n.t(f.puedeEditarPresupuestos() ? 'summary.budgets.empty' : 'summary.budgets.emptyReadOnly')
              "
            >
              @if (f.puedeEditarPresupuestos()) {
                <a hlmBtn variant="outline" size="sm" routerLink="/settings" [queryParams]="{ section: 'categories' }">
                  {{ f.i18n.t('summary.budgets.manage') }}
                </a>
              }
            </fin-empty>
          }
        }
        @default {
          <fin-skeleton tipo="lista" />
        }
      }
    </section>
  `,
})
export class InicioPresupuestosComponent {
  readonly f = inject(DashboardFachada);

  constructor() {
    this.f.asegurarPresupuestos();
  }
}
