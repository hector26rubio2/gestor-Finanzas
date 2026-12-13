import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { MovimientosFachada } from '../movimientos-fachada';
import { OpcionMarcable, SeccionDeFiltros, marcarOpciones, seccionVisible } from './movimientos-tableta-seleccion';

@Component({
  selector: 'app-movimientos-tableta-filtros',
  imports: [HlmButton, IconComponent, NgTemplateOutlet, SelectorPeriodoComponent],
  host: { class: 'grid min-w-0 gap-6', 'data-slot': 'tableta-filtros-laterales' },
  template: `
    @if (ver('periodo')) {
      <section class="grid gap-1" [attr.aria-label]="f.i18n.t('movements.chips.periodLabel')">
        <h3 class="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {{ f.i18n.t('movements.chips.periodLabel') }}
        </h3>
        <div role="radiogroup" class="grid gap-0.5" [attr.aria-label]="f.i18n.t('movements.chips.periodLabel')">
          @for (opcion of periodos(); track opcion.value) {
            <ng-container
              [ngTemplateOutlet]="fila"
              [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirPeriodo }"
            />
          }
        </div>
        <fin-selector-periodo
          class="mt-1 px-3"
          [conFlechas]="false"
          [sinPeriodo]="f.sinPeriodo()"
          [seleccion]="f.seleccion()"
          (seleccionChange)="f.elegirSeleccion($event)"
        />
      </section>
    }
    @if (ver('tipo')) {
      <section class="grid gap-1">
        <h3 class="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {{ f.i18n.t('movements.filters.type') }}
        </h3>
        <div role="radiogroup" class="grid gap-0.5" [attr.aria-label]="f.i18n.t('movements.filters.type')">
          @for (opcion of tipos(); track opcion.value) {
            <ng-container
              [ngTemplateOutlet]="fila"
              [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirTipo }"
            />
          }
        </div>
      </section>
    }
    @if (ver('cuenta')) {
      <section class="grid gap-1">
        <h3 class="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {{ f.i18n.t('movements.filters.account') }}
        </h3>
        <div
          role="radiogroup"
          class="grid max-h-56 gap-0.5 overflow-y-auto"
          [attr.aria-label]="f.i18n.t('movements.filters.account')"
        >
          @for (opcion of cuentas(); track opcion.value) {
            <ng-container
              [ngTemplateOutlet]="fila"
              [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirCuenta }"
            />
          }
        </div>
      </section>
    }
    @if (ver('categoria')) {
      <section class="grid gap-1">
        <h3 class="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {{ f.i18n.t('movements.filters.category') }}
        </h3>
        <div
          role="radiogroup"
          class="grid max-h-72 gap-0.5 overflow-y-auto"
          [attr.aria-label]="f.i18n.t('movements.filters.category')"
        >
          @for (opcion of categorias(); track opcion.value) {
            <ng-container
              [ngTemplateOutlet]="fila"
              [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirCategoria }"
            />
          }
        </div>
      </section>
    }
    @if (seccion() === 'todas' && f.filtrosActivos()) {
      <button
        hlmBtn
        variant="ghost"
        type="button"
        class="min-h-11 justify-start rounded-lg"
        (click)="f.limpiarFiltros()"
      >
        {{ f.i18n.t('movements.filters.clear') }}
      </button>
    }
    <ng-template #fila let-opcion let-elegir="elegir">
      <button
        type="button"
        role="radio"
        data-slot="opcion-de-filtro"
        class="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start text-base transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
        [class.bg-accent]="opcion.marcada"
        [class.font-semibold]="opcion.marcada"
        [attr.aria-checked]="opcion.marcada"
        (click)="elegir(opcion.value)"
      >
        <span class="min-w-0 flex-1 truncate">{{ opcion.label }}</span>
        @if (opcion.marcada) {
          <fin-icon name="check" class="shrink-0 text-primary" />
        }
      </button>
    </ng-template>
  `,
})
export class MovimientosTabletaFiltrosComponent {
  protected readonly f = inject(MovimientosFachada);
  readonly conPeriodoYTipo = input(true);
  readonly seccion = input<SeccionDeFiltros>('todas');

  protected ver(seccion: Exclude<SeccionDeFiltros, 'todas'>): boolean {
    return seccionVisible(this.seccion(), seccion, this.conPeriodoYTipo());
  }

  protected readonly periodos = computed<OpcionMarcable[]>(() =>
    this.f.periodosDeChips().map((periodo) => ({
      value: periodo.periodo,
      label: periodo.label,
      marcada: this.f.store.period() === periodo.periodo,
    })),
  );
  protected readonly tipos = computed(() => marcarOpciones(this.f.opcionesDeTipo(), this.f.tipoElegido()));
  protected readonly cuentas = computed(() =>
    marcarOpciones(this.f.opcionesDeCuentaEnHoja(), this.f.store.accountFilter()),
  );
  protected readonly categorias = computed(() =>
    marcarOpciones(this.f.opcionesDeCategoriaEnHoja(), this.f.categoriaElegida() ?? 'all'),
  );

  protected readonly elegirPeriodo = (valor: string) => this.f.elegirPeriodo(valor);
  protected readonly elegirTipo = (valor: string) => this.f.elegirTipo(valor);
  protected readonly elegirCuenta = (valor: string) => this.f.elegirCuenta(valor);
  protected readonly elegirCategoria = (valor: string) => this.f.elegirCategoriaDeLista(valor);
}
