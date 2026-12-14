import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../../../planning.fachada';
import { circunferenciaDelAnillo, trazoDelAnillo } from '../../../dominio/plan-tableta-logica';

const RADIO = 42;

@Component({
  selector: 'app-plan-tableta-metas',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'plan-tableta-metas' },
  template: `
    <ul
      class="grid min-w-0 items-stretch gap-5"
      [class]="columnas() === 3 ? 'grid-cols-3' : 'grid-cols-2'"
      [attr.aria-label]="i18n.t('planning.overview.goals')"
    >
      @for (meta of f.metasDeAhorro(); track meta.clave) {
        <li
          class="grid min-w-0 content-start justify-items-center gap-4 rounded-card bg-card p-6 text-center shadow-card"
          [attr.data-meta]="meta.clave"
        >
          <div class="relative grid size-36 place-items-center">
            <svg viewBox="0 0 100 100" class="size-full -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" [attr.r]="radio" fill="none" class="stroke-border" stroke-width="9" />
              @if (meta.definida) {
                <circle
                  cx="50"
                  cy="50"
                  [attr.r]="radio"
                  fill="none"
                  [attr.stroke]="meta.color"
                  stroke-width="9"
                  stroke-linecap="round"
                  [attr.stroke-dasharray]="trazo(meta.porcentaje) + ' ' + circunferencia"
                />
              }
            </svg>
            <div class="absolute inset-0 grid place-content-center justify-items-center gap-0.5">
              @if (meta.definida) {
                <b class="text-3xl leading-none font-bold tabular-nums" data-slot="meta-porcentaje"
                  >{{ meta.porcentaje }} %</b
                >
              } @else {
                <span class="grid size-12 place-items-center rounded-xl" [class]="meta.tinte">
                  <fin-icon [name]="meta.icono" />
                </span>
              }
            </div>
          </div>
          <div class="grid min-w-0 justify-items-center gap-1">
            <strong class="text-lg">{{ meta.nombre }}</strong>
            @if (!meta.definida) {
              <span class="text-sm text-warning" data-slot="meta-sin-monto">{{ i18n.t('planning.goal.define') }}</span>
            } @else if (meta.fecha) {
              <span data-slot="meta-fecha" class="text-sm text-muted-foreground first-letter:uppercase">{{
                i18n.t('planning.goal.target', { date: meta.fecha })
              }}</span>
            }
          </div>
          @if (meta.definida) {
            <p class="grid gap-1 text-sm tabular-nums">
              <span data-slot="meta-faltan" class="font-semibold">{{
                meta.completa ? i18n.t('planning.goal.done') : i18n.t('planning.goal.missing', { amount: meta.faltan })
              }}</span>
              <span class="text-muted-foreground" data-slot="meta-avance">{{ meta.actual }} / {{ meta.total }}</span>
            </p>
            <span class="sr-only">{{
              i18n.t('planning.overview.progress', { name: meta.nombre, percent: meta.porcentaje })
            }}</span>
          }
        </li>
      }
    </ul>
  `,
})
export class PlanTabletaMetasComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  readonly columnas = input<2 | 3>(2);
  protected readonly radio = RADIO;
  protected readonly circunferencia = circunferenciaDelAnillo(RADIO);

  protected trazo(porcentaje: number): number {
    return trazoDelAnillo(porcentaje, RADIO);
  }
}
