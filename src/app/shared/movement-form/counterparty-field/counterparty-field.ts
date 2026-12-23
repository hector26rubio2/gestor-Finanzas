import { Component, Input, computed, inject, signal, input } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { CAPABILITIES } from '@core/state/store';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';
import { CatalogCommands } from '@core/state/catalog-commands';
import { PersonKind } from '@core/modelo/view-model';
import { FieldComponent } from '@ui/field/field';
import { BotonDeAltaComponent, CancelarConEscape } from '@ui/select-or-create';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { DEFAULT_RELATIONSHIP, Relationship, relationshipOptions } from '@shared/movement-form/relationship-options';
import { CounterpartyScope } from '@shared/movement-form/movement-visibility-builder';

@Component({
  selector: 'fin-movement-counterparty-field',
  imports: [
    FormsModule,
    UiSelectComponent,
    FieldComponent,
    HlmButton,
    HlmInput,
    BotonDeAltaComponent,
    CancelarConEscape,
  ],
  templateUrl: './counterparty-field.html',
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementCounterpartyFieldComponent {
  @Input({ required: true }) model!: Record<string, any>;
  readonly scope = input.required<CounterpartyScope>();

  private readonly datos = inject(DatosDelFormularioFachada);

  private readonly catalogCommands = inject(CatalogCommands);
  private readonly caps = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);
  readonly creando = signal(false);
  readonly nombreNuevo = signal('');
  readonly relacionNueva = signal<Relationship>(DEFAULT_RELATIONSHIP);
  readonly guardando = signal(false);
  readonly relationshipOptions = computed(() => relationshipOptions(this.i18n));

  label(): string {
    const op = this.model['operationType'];
    if (op === 'credit') return this.i18n.t('form.movement.counterparty.institution');
    if (op === 'received') return this.i18n.t('form.movement.counterparty.sender');
    if (op === 'borrowedCard') return this.i18n.t('form.movement.counterparty.cardLender');
    return this.model['kind'] === 'income'
      ? this.i18n.t('form.movement.counterparty.lender')
      : this.i18n.t('form.movement.counterparty.borrower');
  }

  opciones(): readonly UiOption[] {
    const personas = this.datos
      .people()
      .filter((persona) => {
        const scope = this.scope();
        return (
          (persona.isActive !== false || persona.id === this.model['counterpartyId']) &&
          (scope === 'any' || (persona.kind ?? 'person') === scope)
        );
      })
      .map((persona) => ({
        value: persona.id,
        label:
          this.scope() === 'any' && persona.kind === 'institution'
            ? `${persona.name} · ${this.i18n.t('people.kind.institution')}`
            : persona.name,
      }));
    return [{ value: '', label: this.i18n.t('form.actions.select') }, ...personas];
  }

  puedeCrear(): boolean {
    return this.caps.allows(P.personas.crear);
  }

  esPersonaNueva(): boolean {
    return this.tipoNuevo() === 'person';
  }

  private tipoNuevo(): PersonKind {
    return this.scope() === 'institution' ? 'institution' : 'person';
  }

  textoAgregar(): string {
    return this.i18n.t(
      this.tipoNuevo() === 'institution'
        ? 'form.movement.counterparty.addInstitution'
        : 'form.movement.counterparty.addPerson',
    );
  }

  async agregar(): Promise<void> {
    const nombre = this.nombreNuevo().trim();
    if (!nombre || this.guardando()) return;
    this.guardando.set(true);
    try {
      const tipo = this.tipoNuevo();
      const creada = await this.catalogCommands.createCounterparty(
        nombre,
        tipo,
        undefined,
        tipo === 'person' ? this.relacionNueva() : undefined,
      );
      this.model['counterpartyId'] = creada.id;
      this.nombreNuevo.set('');
      this.relacionNueva.set(DEFAULT_RELATIONSHIP);
      this.creando.set(false);
    } finally {
      this.guardando.set(false);
    }
  }
}
