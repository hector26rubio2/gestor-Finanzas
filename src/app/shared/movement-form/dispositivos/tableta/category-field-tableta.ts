import { Component, Directive, computed, forwardRef, signal } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { COLOR_PREDETERMINADO_CATEGORIA } from '@core/state/categories-commands';
import { IconComponent } from '@ui/icon';
import { IconoDeMovimientoComponent } from '@shared/movements';
import { FieldComponent } from '@ui/field/field';
import { BrnOverlay } from '@spartan-ng/brain/overlay';
import { BrnPopover } from '@spartan-ng/brain/popover';
import { CategoryIconComponent } from '@ui/category-icon/category-icon';
import { NOMBRES_DE_ICONO } from '@ui/category-icon/category-icons';
import { MovementCategoryFieldComponent } from '../../category-field/category-field';

/** Usa las mismas posiciones de Spartan, priorizando las que abren hacia arriba. */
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
  selector: 'fin-movement-category-field-tableta',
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
  host: { class: 'grid min-w-0 content-start gap-3', 'data-slot': 'categorias-tableta' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
  template: `
    <div class="grid min-w-0 gap-1.5" data-tour="form-categoria">
      <span class="text-xs font-medium text-muted-foreground" id="categoria-tableta-etiqueta">{{
        i18n.t('form.movement.field.category')
      }}</span>
      <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <hlm-popover
          align="start"
          [state]="abierto() ? 'open' : 'closed'"
          (stateChanged)="abierto.set($event === 'open')"
        >
          <button
            hlmPopoverTrigger
            hlmBtn
            variant="outline"
            type="button"
            class="min-h-11 w-full min-w-0 justify-between gap-2 px-3 text-start"
            data-slot="abrir-categorias-movimiento"
            aria-haspopup="dialog"
            aria-labelledby="categoria-tableta-etiqueta categoria-tableta-valor"
            [attr.aria-invalid]="mensaje() ? true : null"
            [attr.aria-describedby]="mensaje() ? 'categoria-tableta-error' : null"
          >
            <span class="min-w-0 truncate" id="categoria-tableta-valor">{{
              model['category'] || i18n.t('form.actions.select')
            }}</span>
            <fin-icon name="chevronDown" class="shrink-0 [--icon-size:16px]" />
          </button>
          <div
            *hlmPopoverPortal="let ctx"
            hlmPopoverContent
            class="grid max-h-[min(27rem,68dvh)] w-[min(24rem,calc(100vw-2rem))] max-w-full gap-3 overflow-y-auto overscroll-contain p-3"
            data-slot="categorias-movimiento-popover"
            [attr.aria-label]="i18n.t('form.movement.field.category')"
          >
            <div class="flex min-w-0 items-center justify-between gap-2">
              <p class="text-sm font-semibold">{{ i18n.t('form.movement.field.category') }}</p>
              <button
                hlmBtn
                variant="ghost"
                size="icon"
                type="button"
                class="size-11 shrink-0"
                data-slot="cerrar-categorias-movimiento"
                [attr.aria-label]="i18n.t('sheet.close')"
                (click)="abierto.set(false)"
              >
                <fin-icon name="close" />
              </button>
            </div>
            @if (todas().length === 0) {
              <p class="text-sm text-muted-foreground" data-slot="categorias-vacias">
                {{ i18n.t('form.movement.category.none') }}
              </p>
            } @else {
              <div
                role="radiogroup"
                aria-labelledby="categoria-tableta-etiqueta"
                class="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1.5 rounded-xl bg-muted/40 p-2"
                data-slot="rejilla-de-categorias"
                [attr.aria-invalid]="mensaje() ? true : null"
              >
                @for (nombre of todas(); track nombre) {
                  @let activa = model['category'] === nombre;
                  <button
                    type="button"
                    role="radio"
                    class="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    [class]="activa ? 'bg-accent ring-2 ring-primary' : 'bg-card hover:bg-accent/60'"
                    [attr.aria-checked]="activa"
                    data-slot="categoria-icono"
                    (click)="elegirYcerrar(nombre)"
                  >
                    <fin-icono-de-movimiento
                      [clase]="clase()"
                      [icono]="iconoDe(nombre)"
                      [color]="colorDe(nombre)"
                      [cuadrado]="true"
                    />
                    <span class="w-full text-center text-sm leading-tight font-medium break-words">{{ nombre }}</span>
                  </button>
                }
              </div>
            }
          </div>
        </hlm-popover>
        @if (puedeCrear()) {
          <div
            finPopoverSuperior
            align="end"
            [sideOffset]="6"
            [state]="creando() ? 'open' : 'closed'"
            (stateChanged)="estadoAlta($event === 'open')"
          >
            <button
              hlmBtn
              hlmPopoverTrigger
              variant="outline"
              size="icon"
              type="button"
              class="size-11 shrink-0"
              data-tour="form-categoria-nueva"
              data-slot="abrir-alta-categoria-movimiento"
              aria-haspopup="dialog"
              [attr.aria-label]="i18n.t('form.movement.category.add')"
              [hlmTooltip]="i18n.t('form.movement.category.add')"
            >
              <fin-icon name="plus" />
            </button>
            <div
              *hlmPopoverPortal="let ctx"
              hlmPopoverContent
              class="grid max-h-[min(24rem,62dvh)] w-[min(23rem,calc(100vw-2rem))] gap-2 overflow-y-auto overscroll-contain p-3"
              data-slot="alta-categoria-movimiento"
              data-tour="form-categoria-alta"
              [attr.aria-label]="i18n.t('form.movement.category.add')"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-sm font-semibold">{{ i18n.t('form.movement.category.add') }}</p>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  type="button"
                  class="size-11 shrink-0"
                  data-slot="cerrar-alta-categoria-movimiento"
                  [attr.aria-label]="i18n.t('sheet.close')"
                  (click)="estadoAlta(false)"
                >
                  <fin-icon name="close" />
                </button>
              </div>
              <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_5rem] items-start gap-2">
                <fin-field [label]="i18n.t('form.field.name')" campo="nuevaCategoria">
                  <input
                    hlmInput
                    class="min-h-11"
                    type="text"
                    name="nuevaCategoria"
                    [ngModel]="nombreNuevo()"
                    [ngModelOptions]="{ standalone: true }"
                    (ngModelChange)="nombreNuevo.set($event); errorAlta.set('')"
                    (keydown.enter)="$event.preventDefault(); agregarYcerrar()"
                  />
                </fin-field>
                <fin-field [label]="i18n.t('form.management.field.color')" campo="colorCategoria">
                  <input
                    hlmInput
                    type="color"
                    name="colorCategoria"
                    class="h-11 w-full cursor-pointer rounded-md border border-input bg-background p-1"
                    data-slot="color-alta-categoria-movimiento"
                    [value]="colorNuevo()"
                    [attr.aria-label]="i18n.t('form.management.field.color')"
                    (input)="colorNuevo.set($any($event.target).value)"
                  />
                </fin-field>
              </div>
              <div class="grid gap-1.5">
                <p class="text-xs font-medium text-muted-foreground">{{ i18n.t('form.management.field.icon') }}</p>
                <input
                  hlmInput
                  type="search"
                  class="min-h-11"
                  [value]="busquedaIcono()"
                  (input)="busquedaIcono.set($any($event.target).value)"
                  [placeholder]="i18n.t('iconPicker.search')"
                  [attr.aria-label]="i18n.t('iconPicker.search')"
                  (keydown.enter)="$event.preventDefault()"
                />
                <div
                  class="grid max-h-24 grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1 overflow-y-auto p-0.5"
                >
                  @for (icono of iconosVisibles(); track icono) {
                    <button
                      hlmBtn
                      type="button"
                      variant="ghost"
                      size="icon"
                      class="size-11 aria-pressed:bg-accent aria-pressed:text-primary aria-pressed:ring-1 aria-pressed:ring-primary"
                      [attr.aria-label]="icono"
                      [attr.aria-pressed]="iconoNuevo() === icono"
                      [hlmTooltip]="icono"
                      (click)="iconoNuevo.set(icono)"
                    >
                      <fin-category-icon [icon]="icono" [style.color]="iconoNuevo() === icono ? colorNuevo() : null" />
                    </button>
                  } @empty {
                    <p class="col-span-full text-center text-xs text-muted-foreground">
                      {{ i18n.t('iconPicker.empty') }}
                    </p>
                  }
                </div>
              </div>
              @if (errorAlta()) {
                <p class="text-xs text-destructive" role="alert">{{ errorAlta() }}</p>
              }
              <button
                hlmBtn
                type="button"
                class="min-h-11 justify-self-end"
                data-slot="guardar-alta-categoria-movimiento"
                [disabled]="!nombreNuevo().trim() || guardando()"
                (click)="agregarYcerrar()"
              >
                {{ i18n.t('form.actions.add') }}
              </button>
            </div>
          </div>
        }
      </div>

      @if (mensaje()) {
        <p class="text-xs text-destructive" id="categoria-tableta-error" role="alert">{{ mensaje() }}</p>
      }
    </div>
  `,
})
export class MovementCategoryFieldTabletaComponent extends MovementCategoryFieldComponent {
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
