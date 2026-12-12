import { Component, inject, signal } from '@angular/core';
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
import { I18nService } from '@core/i18n';
import { FieldComponent } from '@ui/field';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../planning-fachada';

@Component({
  selector: 'fin-escenarios-movil',
  imports: [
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
    <ng-template #menuDeEscenarios>
      <div hlmDropdownMenu class="min-w-[240px]" data-slot="menu-de-escenarios">
        <div hlmDropdownMenuLabel>{{ i18n.t('planning.sim.scenarios.saved') }}</div>
        @for (guardado of f.sim.escenariosGuardados(); track guardado.id) {
          <button
            hlmDropdownMenuItem
            type="button"
            class="min-h-11 justify-between"
            [attr.aria-label]="i18n.t('planning.sim.remove') + ' ' + guardado.nombre"
            (triggered)="f.sim.quitarEscenario(guardado.id)"
          >
            <span class="truncate">{{ guardado.nombre }}</span>
            <fin-icon name="trash" class="text-muted-foreground [--icon-size:16px]" />
          </button>
        } @empty {
          <p class="px-2 py-1.5 text-xs text-muted-foreground">{{ i18n.t('planning.sim.scenarios.none') }}</p>
        }
        <div hlmDropdownMenuSeparator></div>
        <button hlmDropdownMenuItem type="button" class="min-h-11" data-slot="guardar-como" (triggered)="abrirHoja()">
          <fin-icon name="plus" /> {{ i18n.t('planning.sim.scenarios.saveAs') }}
        </button>
      </div>
    </ng-template>
    <button
      hlmBtn
      type="button"
      variant="outline"
      size="icon"
      class="relative size-11 shrink-0"
      data-slot="escenarios"
      data-tour="planificacion-guardar-escenario"
      aria-haspopup="menu"
      align="end"
      [attr.aria-label]="i18n.t('planning.sim.scenarios.menu')"
      [hlmDropdownMenuTrigger]="menuDeEscenarios"
    >
      <fin-icon name="layers" />
      @if (f.sim.escenariosGuardados().length) {
        <span
          class="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-xs leading-5 text-primary-foreground"
          >{{ f.sim.escenariosGuardados().length }}</span
        >
      }
    </button>
    <fin-hoja [(abierta)]="hojaAbierta" [titulo]="i18n.t('planning.sim.scenarios.saveAs')">
      <form class="grid gap-4" data-slot="hoja-guardar-escenario" (ngSubmit)="guardar()">
        <fin-field data-tour="planificacion-nombre-escenario" [label]="i18n.t('planning.sim.compare.name')">
          <input
            hlmInput
            name="nombre"
            autocomplete="off"
            [ngModel]="f.nombreDeEscenario()"
            (ngModelChange)="f.nombreDeEscenario.set($event)"
            [placeholder]="i18n.t('planning.sim.compare.placeholder')"
          />
        </fin-field>
        <button hlmBtn type="submit" class="min-h-11 w-full">{{ i18n.t('planning.sim.compare.save') }}</button>
      </form>
    </fin-hoja>
  `,
  host: { class: 'inline-flex', 'data-slot': 'escenarios-movil' },
})
export class EscenariosMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly hojaAbierta = signal(false);

  protected abrirHoja(): void {
    this.hojaAbierta.set(true);
  }

  protected guardar(): void {
    this.f.guardarEscenario();
    this.hojaAbierta.set(false);
  }
}
