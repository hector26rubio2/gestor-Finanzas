import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, Input, computed, inject, signal } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { buildCategoryOptions } from '@shared/movement-form/movement-category-options.factory';
import { FieldComponent } from '@ui/field/field';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { BotonDeAltaComponent, CancelarConEscape } from '@ui/select-or-create';
import { P } from '@core/modelo/permissions';
import { CAPABILITIES } from '@core/state/store';
import { CatalogCommands } from '@core/state/catalog-commands';
import type { AparienciaDeCategoria } from '@core/state/categories-commands';
import { ErroresDeFormulario } from '@ui/field';
import { IconComponent } from '@ui/icon/icon';
import { Pantalla } from '@ui/pantalla';
import { IconoDeMovimientoComponent, ClaseDeMovimiento } from '@shared/movements';
import { categoriasDeAtajo } from '../categorias-de-atajo';

@Component({
  selector: 'fin-movement-category-field',
  imports: [
    HlmTooltip,
    FormsModule,
    UiSelectComponent,
    FieldComponent,
    HlmButton,
    HlmInput,
    BotonDeAltaComponent,
    CancelarConEscape,
    IconComponent,
    IconoDeMovimientoComponent,
  ],
  templateUrl: './category-field.html',
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementCategoryFieldComponent {
  @Input({ required: true }) model!: Record<string, any>;
  @Input({ required: true }) kind!: string;

  private readonly datos = inject(DatosDelFormularioFachada);
  readonly i18n = inject(I18nService);
  private readonly caps = inject(CAPABILITIES);
  private readonly catalogCommands = inject(CatalogCommands);
  readonly creando = signal(false);
  readonly nombreNuevo = signal('');
  readonly guardando = signal(false);
  readonly mostrarTodas = signal(false);
  private readonly pantalla = inject(Pantalla);
  private readonly errores = inject(ErroresDeFormulario, { optional: true });
  readonly compacto = computed(() => ['movil', 'tableta'].includes(this.pantalla.dispositivo()));

  clase(): ClaseDeMovimiento {
    return this.kind === 'income' ? 'ingreso' : 'gasto';
  }

  atajo(): readonly string[] {
    const disponibles = buildCategoryOptions(this.kind, this.datos.categories()).map((opcion) => opcion.value);
    return categoriasDeAtajo(disponibles, this.datos.movements(), this.kind, String(this.model['category'] ?? ''));
  }

  iconoDe(nombre: string): string {
    return this.datos.categories().find((categoria) => categoria.name === nombre)?.icon ?? 'tag';
  }

  colorDe(nombre: string): string | null {
    return this.datos.categories().find((categoria) => categoria.name === nombre)?.color ?? null;
  }

  mensaje(): string {
    return this.errores?.de('category') ?? '';
  }

  elegir(nombre: string): void {
    this.errores?.limpiar('category');
    this.model['category'] = nombre;
  }

  puedeCrear(): boolean {
    return this.caps.allows(P.cuentas.categorias.crear);
  }

  async agregar(apariencia?: AparienciaDeCategoria): Promise<void> {
    const nombre = this.nombreNuevo().trim();
    if (!nombre || this.guardando()) return;
    this.guardando.set(true);
    try {
      const creada = await this.catalogCommands.createCategoryInline(
        nombre,
        this.kind === 'income' ? 'income' : 'expense',
        apariencia,
      );
      this.elegir(creada.name);
      this.nombreNuevo.set('');
      this.creando.set(false);
    } finally {
      this.guardando.set(false);
    }
  }

  categoryOptions(): readonly UiOption[] {
    return [
      { value: '', label: this.i18n.t('form.actions.select') },
      ...buildCategoryOptions(this.kind, this.datos.categories()),
    ];
  }
}
