import { cuotaFija, enPorcentaje } from '@core/utils/tasas';
import type { ParteDeCompra } from '@core/state/operacion/intencion';
import { Component, Input, computed, inject, signal } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { CatalogCommands } from '@core/state/catalog-commands';
import { CAPABILITIES } from '@core/state/store';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';
import { FieldComponent } from '@ui/field/field';
import { BotonDeAltaComponent, CancelarConEscape } from '@ui/select-or-create';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { DEFAULT_RELATIONSHIP, Relationship, relationshipOptions } from '@shared/movement-form/relationship-options';

@Component({
  selector: 'fin-movement-attribution-field',
  imports: [
    FormsModule,
    UiSelectComponent,
    FieldComponent,
    HlmButton,
    HlmInput,
    BotonDeAltaComponent,
    CancelarConEscape,
  ],
  template: `
    @if (divisible && caps.allows(P.personas.compras.crear)) {
      <button type="button" hlmBtn variant="outline" (click)="alternarReparto()">
        {{ partes.length ? 'Volver a un responsable' : 'Dividir por porcentajes' }}
      </button>
    }
    @if (divisible && partes.length) {
      <fieldset class="col-span-full grid min-w-0 gap-3 rounded-xl border p-3">
        <legend>Responsables de la compra</legend>
        <label class="grid gap-1"
          >Seguros y comisiones por cuota (solo para estimar)
          <input hlmInput type="number" min="0" step="0.01" name="cargosEstimados" [(ngModel)]="cargosEstimados" />
        </label>
        @for (parte of partes; track $index; let i = $index) {
          <div class="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-2">
            <select
              class="h-11 min-w-0 rounded-lg border bg-background"
              [name]="'responsable' + i"
              aria-label="Responsable"
              [(ngModel)]="parte.personaId"
              required
            >
              <option value="">Seleccionar persona</option>
              @for (persona of responsables(); track persona.id) {
                <option [value]="persona.id">{{ persona.name }}</option>
              }
            </select>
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
        @if (invalido()) {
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
    } @else {
      <fin-field data-tour="form-atribucion" [label]="i18n.t('form.movement.field.person')">
        <div class="flex items-center gap-2">
          <fin-select
            class="min-w-0 flex-1"
            name="person"
            [(ngModel)]="model['person']"
            [options]="personOptions()"
            [ariaLabel]="i18n.t('form.movement.field.person')"
          />
          @if (puedeCrear()) {
            <fin-boton-de-alta
              [etiqueta]="i18n.t('form.movement.counterparty.addPerson')"
              [abierto]="creando()"
              (alternar)="creando.set(!creando())"
            />
          }
        </div>
      </fin-field>
    }
    @if (creando()) {
      <fin-field
        finCancelarConEscape
        (cancelar)="creando.set(false)"
        [label]="i18n.t('form.movement.counterparty.addPerson')"
      >
        <div class="flex items-center gap-2">
          <input
            hlmInput
            class="min-w-0 flex-1"
            type="text"
            name="nuevaPersonaResponsable"
            [ngModel]="nombreNuevo()"
            (ngModelChange)="nombreNuevo.set($event)"
            (keydown.enter)="$event.preventDefault(); agregar()"
          />
          <fin-select
            class="w-40 shrink-0"
            name="relacionNuevaPersonaResponsable"
            [ngModel]="relacionNueva()"
            (ngModelChange)="relacionNueva.set($event)"
            [options]="relationshipOptions()"
            [ariaLabel]="i18n.t('form.management.field.relationship')"
          />
          <button hlmBtn type="button" size="sm" [disabled]="!nombreNuevo().trim() || guardando()" (click)="agregar()">
            {{ i18n.t('form.actions.add') }}
          </button>
        </div>
      </fin-field>
    }
  `,
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementAttributionFieldComponent {
  @Input({ required: true }) model!: Record<string, any>;

  private readonly datos = inject(DatosDelFormularioFachada);
  private readonly catalogCommands = inject(CatalogCommands);
  readonly caps = inject(CAPABILITIES);
  readonly P = P;
  @Input() divisible = false;
  readonly responsables = computed(() => this.datos.people().filter((p) => p.kind !== 'institution'));
  get partes(): ParteDeCompra[] {
    return this.model['partes'] ?? [];
  }
  alternarReparto() {
    this.model['person'] = '';
    this.model['partes'] = this.partes.length ? undefined : [{ personaId: '', porcentaje: 50 }];
  }
  restante() {
    return (10000 - this.partes.reduce((sum, p) => sum + Math.round(p.porcentaje * 100), 0)) / 100;
  }
  invalido() {
    return (
      this.restante() < 0 ||
      new Set(this.partes.map((p) => p.personaId)).size !== this.partes.length ||
      this.partes.some(
        (p) => !p.personaId || !(p.porcentaje > 0) || Math.round(p.porcentaje * 100) / 100 !== p.porcentaje,
      )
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
      .filter((persona) => persona.kind !== 'institution')
      .map((persona) => ({
        value: persona.name,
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
      this.creando.set(false);
    } finally {
      this.guardando.set(false);
    }
  }
}
