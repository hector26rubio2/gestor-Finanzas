import { cuotaFija, enPorcentaje } from '@core/utils/tasas';
import type { ParteDeCompra } from '@core/state/operacion/intencion';
import {
  Component,
  Directive,
  ElementRef,
  Input,
  computed,
  forwardRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { CatalogCommands } from '@core/state/catalog-commands';
import { CAPABILITIES } from '@core/state/store';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';
import { FieldComponent } from '@ui/field/field';
import { IconComponent } from '@ui/icon/icon';
import { BrnOverlay } from '@spartan-ng/brain/overlay';
import { BrnPopover } from '@spartan-ng/brain/popover';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { DEFAULT_RELATIONSHIP, Relationship, relationshipOptions } from '@shared/movement-form/relationship-options';

/** Prefiere mostrar el alta sobre su botón; Spartan conserva las alternativas si no cabe. */
@Directive({
  selector: '[finPopoverSuperiorResponsabilidad]',
  providers: [
    { provide: BrnOverlay, useExisting: forwardRef(() => PopoverSuperiorResponsabilidad) },
    { provide: BrnPopover, useExisting: forwardRef(() => PopoverSuperiorResponsabilidad) },
  ],
})
class PopoverSuperiorResponsabilidad extends BrnPopover {
  override getAttachPositions() {
    const posiciones = super.getAttachPositions();
    return [
      ...posiciones.filter((posicion) => posicion.originY === 'top'),
      ...posiciones.filter((posicion) => posicion.originY !== 'top'),
    ];
  }
}

@Component({
  selector: 'fin-movement-attribution-field',
  imports: [
    FormsModule,
    UiSelectComponent,
    FieldComponent,
    HlmButton,
    HlmInput,
    HlmTooltip,
    HlmPopoverImports,
    IconComponent,
    PopoverSuperiorResponsabilidad,
  ],
  template: `
    <fin-field data-tour="form-atribucion" [label]="i18n.t('form.movement.field.person')">
      <div class="flex min-w-0 items-center gap-2">
        <hlm-popover
          align="start"
          scrollStrategy="reposition"
          class="min-w-0 flex-1"
          [state]="selectorAbierto() ? 'open' : 'closed'"
          (stateChanged)="selectorAbierto.set($event === 'open')"
        >
          <button
            #botonResponsabilidad
            type="button"
            hlmPopoverTrigger
            hlmBtn
            variant="outline"
            data-slot="selector-responsabilidad"
            class="h-11 w-full min-w-0 justify-between gap-2 px-3 text-start"
            [attr.aria-label]="i18n.t('form.movement.field.person') + ': ' + etiquetaActual"
          >
            <span class="min-w-0 truncate">{{ etiquetaActual }}</span>
            <fin-icon name="chevronDown" class="shrink-0" aria-hidden="true" />
          </button>
          <div
            *hlmPopoverPortal
            hlmPopoverContent
            data-slot="responsabilidad-flotante"
            [attr.aria-label]="i18n.t('form.movement.field.person')"
            class="w-[min(19rem,calc(100vw-1rem))] min-w-0 overflow-hidden p-0"
            (keydown.escape)="$event.stopPropagation(); $event.preventDefault(); cerrarSelector()"
          >
            <header class="flex min-w-0 items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-3">
              <p class="min-w-0 text-sm font-semibold">{{ i18n.t('form.movement.field.person') }}</p>
              <button
                type="button"
                hlmBtn
                variant="ghost"
                class="size-11 shrink-0 p-0"
                [attr.aria-label]="i18n.t('overlay.close')"
                (click)="cerrarSelector()"
              >
                <fin-icon name="close" aria-hidden="true" />
              </button>
            </header>
            <div
              role="listbox"
              [attr.aria-label]="i18n.t('form.movement.field.person')"
              class="grid max-h-[min(16rem,40dvh)] min-w-0 gap-0.5 overflow-y-auto overscroll-contain p-1"
              (keydown)="navegarOpciones($event)"
            >
              @for (opcion of opcionesDeResponsabilidad; track opcion.value) {
                <button
                  type="button"
                  role="option"
                  hlmBtn
                  variant="ghost"
                  class="min-h-11 min-w-0 justify-between gap-2 px-2.5 text-start whitespace-normal"
                  [attr.aria-selected]="responsabilidadActual === opcion.value"
                  [attr.tabindex]="responsabilidadActual === opcion.value ? 0 : -1"
                  (click)="elegirResponsabilidad(opcion.value); cerrarSelector()"
                >
                  <span class="min-w-0 [overflow-wrap:anywhere]">{{ opcion.label }}</span>
                  @if (responsabilidadActual === opcion.value) {
                    <fin-icon name="check" class="shrink-0" aria-hidden="true" />
                  }
                </button>
              }
            </div>
          </div>
        </hlm-popover>
        @if (!esReparto && puedeCrear()) {
          <div
            finPopoverSuperiorResponsabilidad
            align="end"
            [sideOffset]="6"
            [state]="creando() ? 'open' : 'closed'"
            (stateChanged)="creando.set($event === 'open')"
          >
            <button
              #botonAlta
              hlmBtn
              hlmPopoverTrigger
              variant="outline"
              size="icon"
              type="button"
              class="size-11 shrink-0"
              data-slot="abrir-alta-persona-responsable"
              [attr.aria-label]="i18n.t('form.movement.counterparty.addPerson')"
              [hlmTooltip]="i18n.t('form.movement.counterparty.addPerson')"
            >
              <fin-icon name="plus" aria-hidden="true" />
            </button>
            <div
              *hlmPopoverPortal
              hlmPopoverContent
              class="grid max-h-[min(22rem,62dvh)] w-[min(23rem,calc(100vw-2rem))] min-w-0 gap-2 overflow-y-auto overscroll-contain p-3"
              data-slot="alta-persona-responsable"
              [attr.aria-label]="i18n.t('form.movement.counterparty.addPerson')"
              (keydown.escape)="$event.stopPropagation(); $event.preventDefault(); cerrarAlta()"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-sm font-semibold">{{ i18n.t('form.movement.counterparty.addPerson') }}</p>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  type="button"
                  class="size-11 shrink-0"
                  [attr.aria-label]="i18n.t('overlay.close')"
                  (click)="cerrarAlta()"
                >
                  <fin-icon name="close" aria-hidden="true" />
                </button>
              </div>
              <fin-field [label]="i18n.t('form.field.name')" campo="nuevaPersonaResponsable">
                <input
                  hlmInput
                  class="min-h-11"
                  type="text"
                  name="nuevaPersonaResponsable"
                  [ngModel]="nombreNuevo()"
                  [ngModelOptions]="{ standalone: true }"
                  (ngModelChange)="nombreNuevo.set($event)"
                  (keydown.enter)="$event.preventDefault(); agregar()"
                />
              </fin-field>
              <fin-select
                class="min-w-0"
                name="relacionNuevaPersonaResponsable"
                [ngModel]="relacionNueva()"
                [ngModelOptions]="{ standalone: true }"
                (ngModelChange)="relacionNueva.set($event)"
                [options]="relationshipOptions()"
                [ariaLabel]="i18n.t('form.management.field.relationship')"
              />
              <button
                hlmBtn
                type="button"
                class="min-h-11 justify-self-end"
                [disabled]="!nombreNuevo().trim() || guardando()"
                (click)="agregar()"
              >
                {{ i18n.t('form.actions.add') }}
              </button>
            </div>
          </div>
        }
      </div>
    </fin-field>
    @if (esReparto) {
      <fieldset class="col-span-full grid min-w-0 gap-3 rounded-xl border p-3">
        <legend>Responsables de la compra</legend>
        <label class="grid gap-1"
          >Seguros y comisiones por cuota (solo para estimar)
          <input hlmInput type="number" min="0" step="0.01" name="cargosEstimados" [(ngModel)]="cargosEstimados" />
        </label>
        @for (parte of partes; track $index; let i = $index) {
          <div class="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-2">
            <fin-select
              class="min-w-0"
              [name]="'responsable' + i"
              [ariaLabel]="'Responsable'"
              placeholder="Seleccionar persona"
              [(ngModel)]="parte.personaId"
              [options]="responsablesDisponibles()"
              required
            />
            <input
              hlmInput
              type="number"
              min="0.01"
              max="100"
              step="0.01"
              required
              aria-label="Porcentaje"
              [name]="'porcentaje' + i"
              [(ngModel)]="parte.porcentaje"
            />
            <button type="button" hlmBtn variant="ghost" aria-label="Quitar responsable" (click)="quitar(i)">×</button>
          </div>
          <small>{{ detalle(parte.porcentaje) }}</small>
        }
        @if (mostrarError()) {
          <p role="alert" class="text-destructive">
            Elige personas distintas y porcentajes positivos de hasta dos decimales que sumen como máximo 100 %.
          </p>
        } @else {
          <small>Mi parte · {{ restante() }} % · {{ detalle(restante()) }}</small>
        }
        <button type="button" hlmBtn variant="outline" [disabled]="restante() <= 0" (click)="agregarParte()">
          Agregar responsable
        </button>
      </fieldset>
    }
  `,
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementAttributionFieldComponent {
  @Input({ required: true }) model!: Record<string, any>;

  private readonly datos = inject(DatosDelFormularioFachada);
  private readonly catalogCommands = inject(CatalogCommands);
  private readonly formulario = inject(NgForm, { optional: true });
  readonly caps = inject(CAPABILITIES);
  readonly P = P;
  @Input() divisible = false;
  readonly responsables = computed(() =>
    this.datos.people().filter((p) => p.kind !== 'institution' && p.isActive !== false),
  );
  readonly responsablesDisponibles = computed<readonly UiOption[]>(() =>
    this.responsables().map(({ id, name }) => ({ value: id, label: name })),
  );
  get partes(): ParteDeCompra[] {
    return this.model['partes'] ?? [];
  }
  protected readonly selectorAbierto = signal(false);
  private readonly botonResponsabilidad = viewChild<ElementRef<HTMLButtonElement>>('botonResponsabilidad');

  protected get etiquetaActual(): string {
    return (
      this.opcionesDeResponsabilidad.find((opcion) => opcion.value === this.responsabilidadActual)?.label ??
      this.i18n.t('form.movement.person.own')
    );
  }

  private readonly botonAlta = viewChild<ElementRef<HTMLButtonElement>>('botonAlta');

  protected cerrarAlta(): void {
    this.creando.set(false);
    queueMicrotask(() => this.botonAlta()?.nativeElement.focus({ preventScroll: true }));
  }

  protected cerrarSelector(): void {
    this.selectorAbierto.set(false);
    queueMicrotask(() => this.botonResponsabilidad()?.nativeElement.focus({ preventScroll: true }));
  }

  protected navegarOpciones(event: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const lista = event.currentTarget as HTMLElement;
    const opciones = [...lista.querySelectorAll<HTMLButtonElement>('[role=option]')];
    const actual = opciones.indexOf(event.target as HTMLButtonElement);
    const indice =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? opciones.length - 1
          : Math.max(0, Math.min(opciones.length - 1, actual + (event.key === 'ArrowDown' ? 1 : -1)));
    event.preventDefault();
    opciones[indice]?.focus();
  }
  private readonly reparto = 'reparto';
  private readonly prefijoDePersona = 'persona:';

  get esReparto(): boolean {
    return this.divisible && this.partes.length > 0;
  }

  get responsabilidadActual(): string {
    if (this.esReparto) return this.reparto;
    const persona = this.model['person'];
    return persona ? this.prefijoDePersona + persona : '';
  }

  get opcionesDeResponsabilidad(): readonly UiOption[] {
    const opciones = this.personOptions();
    return this.puedeDividir || this.esReparto
      ? [...opciones, { value: this.reparto, label: 'Dividir por porcentajes' }]
      : opciones;
  }

  private get puedeDividir(): boolean {
    return this.divisible && this.caps.allows(P.personas.compras.crear);
  }

  elegirResponsabilidad(valor: string): void {
    if (valor === this.reparto) {
      if (!this.puedeDividir || this.esReparto) return;
      this.creando.set(false);
      this.model['person'] = '';
      this.model['partes'] = [{ personaId: '', porcentaje: 50 }];
      return;
    }
    if (valor && !this.personOptions().some((opcion) => opcion.value === valor)) return;
    this.model['person'] = valor ? valor.slice(this.prefijoDePersona.length) : '';
    this.model['partes'] = undefined;
  }
  restante() {
    return (10000 - this.partes.reduce((sum, p) => sum + Math.round(p.porcentaje * 100), 0)) / 100;
  }
  invalido() {
    return this.repartoInconsistente() || this.partes.some((p) => !p.personaId);
  }
  mostrarError() {
    return this.repartoInconsistente() || (!!this.formulario?.submitted && this.invalido());
  }
  private repartoInconsistente() {
    const elegidas = this.partes.map((p) => p.personaId).filter(Boolean);
    return (
      this.restante() < 0 ||
      new Set(elegidas).size !== elegidas.length ||
      this.partes.some((p) => !(p.porcentaje > 0) || Math.round(p.porcentaje * 100) / 100 !== p.porcentaje)
    );
  }
  agregarParte() {
    this.partes.push({ personaId: '', porcentaje: this.restante() });
  }
  quitar(i: number) {
    this.partes.splice(i, 1);
  }
  cargosEstimados = 0;
  detalle(porcentaje: number) {
    const capital = (Number(this.model['amount'] || 0) * porcentaje) / 100;
    const n = Number(this.model['installmentTotal'] || 1);
    const tasa = this.model['installmentRate'];
    const formato = (v: number) => v.toLocaleString('es-CO', { maximumFractionDigits: 2 });
    if (n > 1 && tasa == null) return formato(capital) + ' de capital · falta la tasa mensual';
    const cargos = ((this.cargosEstimados || 0) * porcentaje) / 100;
    const cuota = cuotaFija(capital, enPorcentaje(Number(tasa ?? 0)), n);
    return (
      formato(capital) +
      ' de capital · ' +
      n +
      ' × ' +
      formato(cuota + cargos) +
      ' · cargos por cuota ' +
      formato(cargos) +
      ' · intereses estimados ' +
      formato(cuota * n - capital)
    );
  }
  readonly i18n = inject(I18nService);
  readonly creando = signal(false);
  readonly nombreNuevo = signal('');
  readonly relacionNueva = signal<Relationship>(DEFAULT_RELATIONSHIP);
  readonly guardando = signal(false);
  readonly relationshipOptions = computed(() => relationshipOptions(this.i18n));

  readonly personOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('form.movement.person.own') },
    ...this.datos
      .people()
      .filter((persona) => persona.kind !== 'institution' && persona.isActive !== false)
      .map((persona) => ({
        value: this.prefijoDePersona + persona.name,
        label: this.i18n.t('form.movement.person.borrowed', { name: persona.name }),
      })),
  ]);

  puedeCrear(): boolean {
    return this.caps.allows(P.personas.crear);
  }

  async agregar(): Promise<void> {
    const nombre = this.nombreNuevo().trim();
    if (!nombre || this.guardando()) return;
    this.guardando.set(true);
    try {
      const creada = await this.catalogCommands.createCounterparty(nombre, 'person', undefined, this.relacionNueva());
      this.model['person'] = creada.name;
      this.nombreNuevo.set('');
      this.relacionNueva.set(DEFAULT_RELATIONSHIP);
      this.cerrarAlta();
    } finally {
      this.guardando.set(false);
    }
  }
}
