import { Component, computed, inject, input, signal } from '@angular/core';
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
import type { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { ChipFiltroComponent } from '@ui/chips';
import { FieldComponent } from '@ui/field';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { type DestinoDeGuardado, destinosDeGuardado, menuDePlan } from '../menu-de-plan';
import { PlanningFachada } from '../planning-fachada';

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
        @for (plan of menu().planes; track plan.id) {
          <button
            hlmDropdownMenuItem
            type="button"
            class="min-h-11 justify-between"
            role="menuitemradio"
            [attr.aria-checked]="plan.activo"
            (triggered)="elegirPlan(plan.id)"
          >
            <span class="truncate">{{ plan.label }}</span>
            @if (plan.activo) {
              <fin-icon name="check" class="text-primary [--icon-size:16px]" />
            }
          </button>
        }
        <div hlmDropdownMenuSeparator></div>
        <div hlmDropdownMenuLabel>{{ i18n.t('planning.sim.plan.compare') }}</div>
        @for (escenario of menu().comparar; track escenario.id) {
          <div class="flex items-center" data-slot="escenario-de-comparacion">
            <button
              hlmDropdownMenuItem
              type="button"
              class="min-h-11 flex-1 justify-between"
              role="menuitemcheckbox"
              [attr.aria-checked]="escenario.activo"
              (triggered)="f.sim.alternarEscenario(escenario.id)"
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
                (triggered)="f.sim.quitarEscenario(escenario.id)"
              >
                <fin-icon name="trash" class="text-muted-foreground [--icon-size:16px]" />
              </button>
            }
          </div>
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
      class="min-h-11 w-full justify-between"
      data-slot="plan-movil"
      data-tour="planificacion-plan-guardado"
      aria-haspopup="menu"
      [attr.aria-label]="i18n.t('planning.plans.label') + ': ' + menu().disparador"
      [hlmDropdownMenuTrigger]="menuDelPlan"
    >
      <span class="truncate">{{ menu().disparador }}</span>
      <fin-icon name="chevronDown" class="text-muted-foreground [--icon-size:18px]" />
    </button>
    <fin-hoja [(abierta)]="hojaAbierta" [titulo]="i18n.t('planning.sim.scenarios.saveAs')">
      <form class="grid gap-4" data-slot="hoja-guardar-escenario" (ngSubmit)="guardar()">
        @if (opcionesDeDestino().destinos.length > 1) {
          <div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="i18n.t('planning.sim.scenarios.saveAs')">
            @for (opcion of opcionesDeDestino().destinos; track opcion) {
              <fin-chip-filtro [activo]="destino() === opcion" (pulsado)="destinoElegido.set(opcion)">{{
                i18n.t('planning.sim.save.' + opcion)
              }}</fin-chip-filtro>
            }
          </div>
        }
        <fin-field
          data-tour="planificacion-nombre-escenario"
          [label]="i18n.t(destino() === 'plan' ? 'savedViews.name' : 'planning.sim.compare.name')"
        >
          <input
            hlmInput
            name="nombre"
            autocomplete="off"
            maxlength="60"
            [ngModel]="nombre()"
            (ngModelChange)="nombre.set($event)"
            [placeholder]="destino() === 'plan' ? '' : i18n.t('planning.sim.compare.placeholder')"
          />
        </fin-field>
        @if (error()) {
          <p class="text-xs text-destructive" role="alert">{{ error() }}</p>
        }
        <button hlmBtn type="submit" class="min-h-11 w-full" [disabled]="destino() === 'plan' && !nombre().trim()">
          {{ i18n.t(destino() === 'plan' ? 'savedViews.save' : 'planning.sim.compare.save') }}
        </button>
      </form>
    </fin-hoja>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'plan-movil-selector' },
})
export class PlanMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  readonly vistas = input.required<VistasGuardadasComponent>();
  protected readonly hojaAbierta = signal(false);
  protected readonly nombre = signal('');
  protected readonly error = signal('');
  protected readonly destinoElegido = signal<DestinoDeGuardado | null>(null);

  protected readonly menu = computed(() =>
    menuDePlan({
      opciones: this.vistas().opciones(),
      seleccion: this.vistas().seleccion(),
      escenarios: this.f.sim.escenariosDisponibles(),
      ocultos: this.f.sim.escenariosOcultos(),
    }),
  );
  protected readonly opcionesDeDestino = computed(() => destinosDeGuardado(this.vistas().puedeCrear()));
  protected readonly destino = computed(() => {
    const { destinos, porDefecto } = this.opcionesDeDestino();
    const elegido = this.destinoElegido();
    return elegido && destinos.includes(elegido) ? elegido : porDefecto;
  });

  protected elegirPlan(id: string): void {
    void this.vistas().elegir(id);
  }

  protected abrirHoja(): void {
    this.error.set('');
    this.nombre.set('');
    this.destinoElegido.set(null);
    this.hojaAbierta.set(true);
  }

  protected async guardar(): Promise<void> {
    if (this.destino() === 'escenario') {
      this.f.sim.guardarEscenario(this.nombre());
      this.hojaAbierta.set(false);
      return;
    }
    const vistas = this.vistas();
    vistas.nombre.set(this.nombre());
    vistas.panel.set('nuevo');
    await vistas.confirmar();
    if (vistas.error()) this.error.set(vistas.error());
    else this.hojaAbierta.set(false);
  }
}
