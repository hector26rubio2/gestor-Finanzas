import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-tableta-presupuestos',
  imports: [BarraDeAvanceComponent, HlmButton, IconComponent, RouterLink, SkeletonComponent],
  host: { class: 'block min-w-0', 'data-slot': 'presupuestos-tableta', 'data-visual': 'presupuestos' },
  template: `
    <section
      class="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-card bg-card shadow-card"
      [class]="compacto() ? 'h-52 gap-2 p-3' : 'h-full gap-3 p-4'"
    >
      <header class="flex shrink-0 items-center justify-between gap-2" data-slot="cabecera-presupuesto-tableta">
        <div class="min-w-0">
          <h2 class="text-sm leading-tight font-bold">{{ f.i18n.t('summary.budgets.title') }}</h2>
          <p class="text-xs leading-tight text-muted-foreground">{{ f.etiquetaDelMes() }}</p>
        </div>
        @if (f.puedeEditarPresupuestos()) {
          <a
            hlmBtn
            variant="ghost"
            size="sm"
            class="group/administrar -my-1.5 h-11! min-h-11! shrink-0 rounded-lg bg-transparent! p-0! text-xs text-primary"
            routerLink="/settings"
            [queryParams]="{ section: 'categories' }"
          >
            <span
              data-slot="administrar-presupuesto-visual"
              class="flex h-8 items-center gap-1 rounded-lg px-2 group-hover/administrar:bg-accent"
            >
              {{ f.i18n.t('summary.budgets.manage') }}<fin-icon name="next" class="[--icon-size:12px]" />
            </span>
          </a>
        }
      </header>
      @switch (f.presupuestos.estado()) {
        @case ('error') {
          <p class="text-sm text-destructive" role="alert">{{ f.i18n.t('summary.budgets.error') }}</p>
        }
        @case ('listo') {
          @if (filas().length) {
            <div
              class="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain pr-1"
              role="region"
              tabindex="0"
              data-slot="lista-presupuesto-tableta"
              [attr.aria-label]="f.i18n.t('summary.budgets.title')"
            >
              <ul class="grid" [class]="compacto() ? 'gap-2 text-xs' : 'gap-4 text-sm'">
                @for (fila of filas(); track fila.categoria.id) {
                  @if (fila.estado; as estado) {
                    <li class="grid gap-1.5">
                      <div class="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span class="min-w-0 break-words font-medium">{{ fila.categoria.name }}</span>
                        <span class="min-w-0 text-muted-foreground tabular-nums"
                          ><b class="text-foreground">{{ f.dinero(fila.gastado) }}</b> /
                          {{ f.dinero(fila.limite ?? 0) }}</span
                        >
                      </div>
                      <fin-barra-de-avance
                        [grosor]="compacto() ? 'fina' : 'normal'"
                        [porcentaje]="estado.porcentaje"
                        [nivel]="estado.nivel === 'ok' ? 'acento' : estado.nivel"
                        [etiqueta]="
                          f.i18n.t('budgets.progress.aria', { name: fila.categoria.name, percent: estado.porcentaje })
                        "
                      />
                      <p
                        class="min-w-0"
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
            </div>
          } @else {
            <p class="text-base text-muted-foreground">
              {{ f.i18n.t(f.puedeEditarPresupuestos() ? 'summary.budgets.empty' : 'summary.budgets.emptyReadOnly') }}
            </p>
          }
        }
        @default {
          <fin-skeleton tipo="lista" />
        }
      }
    </section>
  `,
})
export class InicioTabletaPresupuestosComponent {
  protected readonly f = inject(DashboardFachada);
  readonly compacto = input(false);
  protected readonly filas = this.f.presupuestosParaTableta;

  constructor() {
    this.f.asegurarPresupuestos();
  }
}
