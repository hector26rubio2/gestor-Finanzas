import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { I18nService } from '@core/i18n';
import { ChartCardComponent } from '@ui/chart';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { UiSelectComponent } from '@ui/select';
import { PlanningFachada } from '../../planning.fachada';
import type { EscenarioGuardado } from '@shared/proyecciones';
import { menuDePlan } from '../../dominio/menu-de-plan';

@Component({
  selector: 'fin-plan-escenarios',
  imports: [ChartCardComponent, FieldComponent, FormsModule, HlmButton, HlmInput, IconComponent, UiSelectComponent],
  host: { class: 'grid min-w-0 content-start gap-5', 'data-slot': 'plan-escenarios' },
  template: `
    <div
      class="grid min-w-0 items-start gap-5"
      [class]="apilado() ? 'grid-cols-1' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]'"
    >
      <section
        class="grid min-w-0 content-start gap-4 rounded-card bg-card p-5 shadow-card"
        data-slot="escenarios-guardados"
        [attr.aria-label]="i18n.t('planning.sim.plan.compare')"
      >
        <h2 class="text-base font-bold">{{ i18n.t('planning.sim.plan.compare') }}</h2>
        <ul class="grid gap-1">
          @for (escenario of comparar(); track escenario.id) {
            <li class="flex items-center gap-1" data-slot="escenario-de-comparacion">
              <button
                type="button"
                role="checkbox"
                class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                [attr.aria-checked]="escenario.activo"
                (click)="f.alternarEscenario(escenario.id)"
              >
                <span class="truncate text-base" [class.text-muted-foreground]="!escenario.activo">{{
                  escenario.label
                }}</span>
                @if (escenario.activo) {
                  <fin-icon name="check" class="text-primary" />
                }
              </button>
              @if (escenario.borrable) {
                <button
                  hlmBtn
                  variant="ghost"
                  type="button"
                  class="size-11 flex-none p-0"
                  [attr.aria-label]="i18n.t('planning.sim.remove') + ' ' + escenario.label"
                  (click)="f.quitarEscenario(escenario.id)"
                >
                  <fin-icon name="trash" class="text-muted-foreground" />
                </button>
              }
            </li>
          }
        </ul>
        <div class="grid gap-3 border-t border-border pt-4">
          <fin-field data-tour="planificacion-nombre-escenario" [label]="i18n.t('planning.sim.compare.name')">
            <input
              hlmInput
              class="min-h-11 w-full"
              [ngModel]="f.nombreDeEscenario()"
              (ngModelChange)="f.nombreDeEscenario.set($event)"
              [placeholder]="i18n.t('planning.sim.compare.placeholder')"
            />
          </fin-field>
          <button
            hlmBtn
            type="button"
            class="min-h-11"
            data-tour="planificacion-guardar-escenario"
            [disabled]="!puedeGuardar()"
            (click)="f.guardarEscenarioConNombre(instantanea() ?? undefined)"
          >
            <fin-icon name="plus" /> {{ i18n.t('planning.sim.compare.save') }}
          </button>
        </div>
      </section>
      <section class="grid min-w-0 content-start gap-4" data-slot="comparacion">
        <div class="grid grid-cols-2 gap-3 rounded-card bg-card p-4 shadow-card">
          <fin-field data-tour="planificacion-vista" [label]="i18n.t('planning.sim.view.label')">
            <fin-select
              class="w-full"
              [options]="f.vistas()"
              [ngModel]="f.vista()"
              (ngModelChange)="f.vista.set($event)"
              [ariaLabel]="i18n.t('planning.sim.view.label')"
            />
          </fin-field>
          <fin-field [label]="i18n.t('planning.sim.compare.measure')">
            <fin-select
              class="w-full"
              [options]="f.medidas()"
              [ngModel]="f.medidaDeComparacion()"
              (ngModelChange)="f.medidaDeComparacion.set($event)"
              [ariaLabel]="i18n.t('planning.sim.compare.measure')"
            />
          </fin-field>
        </div>
        <fin-chart-card
          [title]="i18n.t('planning.sim.chart.compare')"
          [description]="i18n.t('planning.sim.chart.compareHint')"
          [menu]="false"
          [grupos]="[]"
          [option]="f.graficaDeComparacion()"
          [height]="360"
        />
      </section>
    </div>
  `,
})
export class PlanEscenariosComponent {
  readonly apilado = input(false);
  readonly listo = input(true);
  readonly instantanea = input<Omit<EscenarioGuardado, 'id' | 'nombre'> | null>(null);
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly puedeGuardar = computed(
    () => this.f.movil() || (this.listo() && (this.f.planningTab() !== 'Deudas' || this.instantanea() !== null)),
  );
  protected readonly comparar = computed(
    () =>
      menuDePlan({
        opciones: [],
        seleccion: '',
        escenarios: this.f.escenariosDisponibles(),
        ocultos: this.f.escenariosOcultos(),
      }).comparar,
  );
}
