import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../planning-fachada';

@Component({
  selector: 'fin-metas-movil',
  imports: [BarraDeAvanceComponent, IconComponent],
  template: `
    <ul class="grid gap-3" [attr.aria-label]="i18n.t('planning.overview.goals')">
      @for (meta of f.metasDeAhorro(); track meta.clave) {
        <li class="grid gap-3 rounded-card bg-card p-4 shadow-card" [attr.data-meta]="meta.clave">
          <div class="flex min-w-0 items-center gap-3">
            <span class="grid size-10 flex-none place-items-center rounded-xl" [class]="meta.tinte">
              <fin-icon [name]="meta.icono" />
            </span>
            <div class="grid min-w-0 flex-1">
              <strong class="truncate text-sm">{{ meta.nombre }}</strong>
              @if (!meta.definida) {
                <span class="truncate text-xs text-warning" data-slot="meta-sin-monto">{{
                  i18n.t('planning.goal.define')
                }}</span>
              } @else if (meta.fecha) {
                <span data-slot="meta-fecha" class="truncate text-xs text-muted-foreground first-letter:uppercase">{{
                  i18n.t('planning.goal.target', { date: meta.fecha })
                }}</span>
              }
            </div>
            @if (meta.definida) {
              <b class="flex-none text-[1.75rem] leading-none font-bold tabular-nums" data-slot="meta-porcentaje"
                >{{ meta.porcentaje }} %</b
              >
            }
          </div>
          @if (meta.definida) {
            <fin-barra-de-avance
              grosor="gruesa"
              [porcentaje]="meta.porcentaje"
              [color]="meta.color"
              [etiqueta]="i18n.t('planning.overview.progress', { name: meta.nombre, percent: meta.porcentaje })"
            />
            <p class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs tabular-nums">
              <span data-slot="meta-faltan" class="font-semibold">{{
                meta.completa ? i18n.t('planning.goal.done') : i18n.t('planning.goal.missing', { amount: meta.faltan })
              }}</span>
              <span class="text-muted-foreground" data-slot="meta-avance">{{ meta.actual }} / {{ meta.total }}</span>
            </p>
          }
        </li>
      }
    </ul>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'metas' },
})
export class MetasMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
}
