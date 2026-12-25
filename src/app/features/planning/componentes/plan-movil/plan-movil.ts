import { Component, effect, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import {
  HlmDropdownMenu,
  HlmDropdownMenuItem,
  HlmDropdownMenuLabel,
  HlmDropdownMenuSeparator,
  HlmDropdownMenuTrigger,
} from '@spartan-ng/helm/dropdown-menu';
import { HlmInput } from '@spartan-ng/helm/input';
import type { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { ChipFiltroComponent } from '@ui/chips';
import { FieldComponent } from '@ui/field';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../../planning.fachada';

@Component({
  selector: 'fin-plan-movil',
  imports: [
    ChipFiltroComponent,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuLabel,
    HlmDropdownMenuSeparator,
    HlmDropdownMenuTrigger,
    HlmInput,
    HojaComponent,
    IconComponent,
  ],
  template: `
    <ng-template #menuDelPlan>
      <div hlmDropdownMenu class="min-w-[260px]" data-slot="menu-de-plan">
        <div hlmDropdownMenuLabel>{{ i18n.t('planning.sim.plan.saved') }}</div>
        @for (plan of f.menuDelPlan().planes; track plan.id) {
          <button
            hlmDropdownMenuItem
            type="button"
            class="min-h-11 justify-between"
            role="menuitemradio"
            [attr.aria-checked]="plan.activo"
            (triggered)="f.elegirPlanGuardado(plan.id)"
          >
            <span class="truncate">{{ plan.label }}</span>
            @if (plan.activo) {
              <fin-icon name="check" class="text-primary [--icon-size:16px]" />
            }
          </button>
        }
        <div hlmDropdownMenuSeparator></div>
        <div hlmDropdownMenuLabel>{{ i18n.t('planning.sim.plan.compare') }}</div>
        @for (escenario of f.menuDelPlan().comparar; track escenario.id) {
          <div class="flex items-center" data-slot="escenario-de-comparacion">
            <button
              hlmDropdownMenuItem
              type="button"
              class="min-h-11 flex-1 justify-between"
              role="menuitemcheckbox"
              [attr.aria-checked]="escenario.activo"
              (triggered)="f.alternarEscenario(escenario.id)"
            >
              <span class="truncate" [class.text-muted-foreground]="!escenario.activo">{{ escenario.label }}</span>
              @if (escenario.activo) {
                <fin-icon name="check" class="text-primary [--icon-size:16px]" />
              }
            </button>
            @if (escenario.borrable) {
              <button
                hlmDropdownMenuItem
                type="button"
                class="size-11 flex-none justify-center p-0"
                [attr.aria-label]="i18n.t('planning.sim.remove') + ' ' + escenario.label"
                (triggered)="f.quitarEscenario(escenario.id)"
              >
                <fin-icon name="trash" class="text-muted-foreground [--icon-size:16px]" />
              </button>
            }
          </div>
        }
        <div hlmDropdownMenuSeparator></div>
        <button
          hlmDropdownMenuItem
          type="button"
          class="min-h-11"
          data-slot="guardar-como"
          (triggered)="f.abrirHojaDeGuardado()"
        >
          <fin-icon name="plus" /> {{ i18n.t('planning.sim.scenarios.saveAs') }}
        </button>
        @if (vistas().sinGuardar()) {
          <button hlmDropdownMenuItem type="button" class="min-h-11" (triggered)="vistas().guardarCambios()">
            <fin-icon name="check" /> {{ i18n.t('savedViews.saveChanges') }}
          </button>
        }
        @if (vistas().esPropia()) {
          <button hlmDropdownMenuItem type="button" class="min-h-11" (triggered)="vistas().abrirPanel('renombrar')">
            <fin-icon name="edit" /> {{ i18n.t('savedViews.rename') }}
          </button>
          @if (vistas().puedeCrear()) {
            <button
              hlmDropdownMenuItem
              type="button"
              class="min-h-11 text-destructive"
              (triggered)="vistas().confirmarBorrado.set(true)"
            >
              <fin-icon name="trash" /> {{ i18n.t('savedViews.delete') }}
            </button>
          }
        }
      </div>
    </ng-template>
    <button
      hlmBtn
      type="button"
      variant="outline"
      class="min-h-11 w-full justify-between"
      data-slot="plan-movil"
      data-tour="planificacion-plan-guardado"
      aria-haspopup="menu"
      [attr.aria-label]="i18n.t('planning.plans.label') + ': ' + f.menuDelPlan().disparador"
      [hlmDropdownMenuTrigger]="menuDelPlan"
    >
      <span class="truncate">{{ f.menuDelPlan().disparador }}</span>
      <fin-icon name="chevronDown" class="text-muted-foreground [--icon-size:18px]" />
    </button>
    <fin-hoja [(abierta)]="f.hojaDeGuardadoAbierta" [titulo]="i18n.t('planning.sim.scenarios.saveAs')">
      <form class="grid gap-4" data-slot="hoja-guardar-escenario" (ngSubmit)="f.guardarDesdeLaHoja()">
        @if (f.opcionesDeDestino().destinos.length > 1) {
          <div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="i18n.t('planning.sim.scenarios.saveAs')">
            @for (opcion of f.opcionesDeDestino().destinos; track opcion) {
              <fin-chip-filtro [activo]="f.destinoDeGuardado() === opcion" (pulsado)="f.destinoElegido.set(opcion)">{{
                i18n.t('planning.sim.save.' + opcion)
              }}</fin-chip-filtro>
            }
          </div>
        }
        <fin-field
          data-tour="planificacion-nombre-escenario"
          [label]="i18n.t(f.destinoDeGuardado() === 'plan' ? 'savedViews.name' : 'planning.sim.compare.name')"
        >
          <input
            hlmInput
            name="nombre"
            autocomplete="off"
            maxlength="60"
            [ngModel]="f.nombreDeGuardado()"
            (ngModelChange)="f.nombreDeGuardado.set($event)"
            [placeholder]="f.destinoDeGuardado() === 'plan' ? '' : i18n.t('planning.sim.compare.placeholder')"
          />
        </fin-field>
        @if (f.errorDeGuardado()) {
          <p class="text-xs text-destructive" role="alert">{{ f.errorDeGuardado() }}</p>
        }
        <button
          hlmBtn
          type="submit"
          class="min-h-11 w-full"
          [disabled]="f.destinoDeGuardado() === 'plan' && !f.nombreDeGuardado().trim()"
        >
          {{ i18n.t(f.destinoDeGuardado() === 'plan' ? 'savedViews.save' : 'planning.sim.compare.save') }}
        </button>
      </form>
    </fin-hoja>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'plan-movil-selector' },
})
export class PlanMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  readonly vistas = input.required<VistasGuardadasComponent>();

  constructor() {
    effect(() => this.f.vistasGuardadas.set(this.vistas()));
  }
}
