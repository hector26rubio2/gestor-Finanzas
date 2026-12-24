import { Component, Directive, Input, computed, forwardRef, inject, signal } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { BrnOverlay } from '@spartan-ng/brain/overlay';
import { BrnPopover } from '@spartan-ng/brain/popover';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { CatalogCommands } from '@core/state/catalog-commands';
import { COLOR_PREDETERMINADO_CATEGORIA, type AparienciaDeCategoria } from '@core/state/categories-commands';
import { CAPABILITIES } from '@core/state/store';
import { buildCategoryOptions } from '@shared/movement-form/movement-category-options.factory';
import { ClaseDeMovimiento, IconoDeMovimientoComponent } from '@shared/movements';
import { CategoryIconComponent } from '@ui/category-icon/category-icon';
import { NOMBRES_DE_ICONO } from '@ui/category-icon/category-icons';
import { ErroresDeFormulario } from '@ui/field';
import { FieldComponent } from '@ui/field/field';
import { IconComponent } from '@ui/icon/icon';
import { UiOption } from '@ui/select/select';
import { categoriasDeAtajo } from '../categorias-de-atajo';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';

@Directive({
  selector: '[finPopoverSuperior]',
  providers: [
    { provide: BrnOverlay, useExisting: forwardRef(() => PopoverSuperior) },
    { provide: BrnPopover, useExisting: forwardRef(() => PopoverSuperior) },
  ],
})
class PopoverSuperior extends BrnPopover {
  override getAttachPositions() {
    const posiciones = super.getAttachPositions();
    return [
      ...posiciones.filter((posicion) => posicion.originY === 'top'),
      ...posiciones.filter((posicion) => posicion.originY !== 'top'),
    ];
  }
}

@Component({
  selector: 'fin-movement-category-field',
  imports: [
    CategoryIconComponent,
    PopoverSuperior,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    HlmTooltip,
    HlmPopoverImports,
    IconComponent,
    IconoDeMovimientoComponent,
  ],
  templateUrl: './category-field.html',
  host: { class: 'grid min-w-0 content-start gap-3', 'data-slot': 'campo-de-categoria' },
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
  private readonly errores = inject(ErroresDeFormulario, { optional: true });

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

  protected readonly abierto = signal(false);
  protected readonly iconoNuevo = signal('tag');
  protected readonly colorNuevo = signal(COLOR_PREDETERMINADO_CATEGORIA);
  protected readonly busquedaIcono = signal('');
  protected readonly errorAlta = signal('');
  protected readonly iconosVisibles = computed(() => {
    const query = this.busquedaIcono().trim().toLowerCase();
    return query ? NOMBRES_DE_ICONO.filter((nombre) => nombre.toLowerCase().includes(query)) : NOMBRES_DE_ICONO;
  });

  protected estadoAlta(abierto: boolean): void {
    this.creando.set(abierto);
    if (!abierto && !this.guardando()) {
      this.nombreNuevo.set('');
      this.iconoNuevo.set('tag');
      this.colorNuevo.set(COLOR_PREDETERMINADO_CATEGORIA);
      this.busquedaIcono.set('');
      this.errorAlta.set('');
    }
  }

  protected elegirYcerrar(nombre: string): void {
    this.elegir(nombre);
    this.abierto.set(false);
  }

  protected async agregarYcerrar(): Promise<void> {
    if (!this.puedeCrear()) return;
    this.errorAlta.set('');
    try {
      await this.agregar({ icono: this.iconoNuevo(), color: this.colorNuevo() });
      if (!this.creando()) this.estadoAlta(false);
    } catch {
      this.errorAlta.set(this.i18n.t('form.movement.category.createFailed'));
    }
  }

  protected todas(): readonly string[] {
    return this.categoryOptions()
      .map((opcion) => opcion.value)
      .filter((valor) => valor !== '');
  }
}
