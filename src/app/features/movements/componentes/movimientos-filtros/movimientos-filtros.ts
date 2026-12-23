import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon/icon';
import { Pantalla } from '@ui/pantalla';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { MovementsFachada } from '../../movements.fachada';
import { OpcionMarcable, SeccionDeFiltros, marcarOpciones, seccionVisible } from '../../dominio/seleccion-de-lista';

@Component({
  selector: 'app-movimientos-filtros',
  imports: [
    HlmButton,
    HlmTooltip,
    IconComponent,
    NgTemplateOutlet,
    SelectorPeriodoComponent,
    UiSelectOrCreateComponent,
  ],
  host: {
    class: 'grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-6',
    'data-slot': 'tableta-filtros-laterales',
  },
  template: `
    @if (conPeriodo() && ver('periodo')) {
      <section class="grid gap-1" [attr.aria-label]="f.i18n.t('movements.chips.periodLabel')">
        <ng-container
          [ngTemplateOutlet]="cabecera"
          [ngTemplateOutletContext]="{ clave: 'periodo', titulo: f.i18n.t('movements.chips.periodLabel') }"
        />
        <div [attr.id]="plegable() ? 'filtros-ultra-periodo' : null" [hidden]="!abierta('periodo')">
          <div role="radiogroup" class="grid gap-0.5" [attr.aria-label]="f.i18n.t('movements.chips.periodLabel')">
            @for (opcion of periodos(); track opcion.value) {
              <ng-container
                [ngTemplateOutlet]="fila"
                [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirPeriodo }"
              />
            }
          </div>
          <fin-selector-periodo
            [class]="
              enTableta()
                ? 'mt-1 w-full min-w-0 [&_[data-slot=selector-periodo-chip]]:h-auto [&_[data-slot=selector-periodo-chip]]:min-h-11 [&_[data-slot=selector-periodo-chip]]:w-full [&_[data-slot=selector-periodo-chip]>span]:whitespace-normal!'
                : 'mt-1 px-3'
            "
            [etiquetasCompletas]="enTableta()"
            [detalleCompleto]="enTableta()"
            [altoAcotado]="enTableta()"
            [conFlechas]="false"
            [sinPeriodo]="f.sinPeriodo()"
            [seleccion]="f.seleccion()"
            (seleccionChange)="f.elegirSeleccion($event)"
          />
        </div>
      </section>
    }
    @if (ver('tipo')) {
      <section class="grid gap-1">
        <ng-container
          [ngTemplateOutlet]="cabecera"
          [ngTemplateOutletContext]="{ clave: 'tipo', titulo: f.i18n.t('movements.filters.type') }"
        />
        <div [attr.id]="plegable() ? 'filtros-ultra-tipo' : null" [hidden]="!abierta('tipo')">
          <div role="radiogroup" class="grid gap-0.5" [attr.aria-label]="f.i18n.t('movements.filters.type')">
            @for (opcion of tipos(); track opcion.value) {
              <ng-container
                [ngTemplateOutlet]="fila"
                [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirTipo }"
              />
            }
          </div>
        </div>
      </section>
    }
    @if (ver('cuenta')) {
      <section class="grid gap-1">
        <ng-container
          [ngTemplateOutlet]="cabecera"
          [ngTemplateOutletContext]="{ clave: 'cuenta', titulo: f.i18n.t('movements.filters.account') }"
        />
        <div class="min-w-0" [attr.id]="plegable() ? 'filtros-ultra-cuenta' : null" [hidden]="!abierta('cuenta')">
          <div
            role="radiogroup"
            class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-0.5"
            [attr.aria-label]="f.i18n.t('movements.filters.account')"
          >
            @for (opcion of cuentas(); track opcion.value) {
              <ng-container
                [ngTemplateOutlet]="fila"
                [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirCuenta, conTooltip: true }"
              />
            }
          </div>
        </div>
      </section>
    }
    @if (ver('categoria')) {
      <section class="grid gap-1">
        <ng-container
          [ngTemplateOutlet]="cabecera"
          [ngTemplateOutletContext]="{ clave: 'categoria', titulo: f.i18n.t('movements.filters.category') }"
        />
        <div [attr.id]="plegable() ? 'filtros-ultra-categoria' : null" [hidden]="!abierta('categoria')">
          <div role="radiogroup" class="grid gap-0.5" [attr.aria-label]="f.i18n.t('movements.filters.category')">
            @for (opcion of categorias(); track opcion.value) {
              <ng-container
                [ngTemplateOutlet]="fila"
                [ngTemplateOutletContext]="{ $implicit: opcion, elegir: elegirCategoria }"
              />
            }
          </div>
        </div>
      </section>
    }
    @if (seccion() === 'todas' && (f.opcionesDeContraparte().length > 1 || f.opcionesDePrestamo().length > 1)) {
      <section class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1">
        <ng-container
          [ngTemplateOutlet]="cabecera"
          [ngTemplateOutletContext]="{ clave: 'vinculos', titulo: f.i18n.t('movements.filters.counterparty') }"
        />
        <div [attr.id]="plegable() ? 'filtros-ultra-vinculos' : null" [hidden]="!abierta('vinculos')">
          <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 px-2">
            <fin-select-or-create
              [ajustarAncho]="true"
              [options]="f.opcionesDeContraparte()"
              [value]="f.contraparteElegida() ?? ''"
              [ariaLabel]="f.i18n.t('movements.filters.counterparty')"
              [placeholder]="f.i18n.t('movements.filters.counterpartyAll')"
              (valueChange)="f.elegirContraparte($event)"
            />
            @if (f.opcionesDePrestamo().length > 1 || f.prestamoElegido()) {
              <label class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 text-sm">
                <span class="cursor-default select-none">{{ f.i18n.t('movements.filters.loan') }}</span>
                <fin-select-or-create
                  [ajustarAncho]="true"
                  [options]="f.opcionesDePrestamo()"
                  [value]="f.prestamoElegido() ?? ''"
                  [ariaLabel]="f.i18n.t('movements.filters.loan')"
                  [placeholder]="f.i18n.t('movements.filters.loanAll')"
                  (valueChange)="f.elegirPrestamo($event)"
                />
              </label>
            }
          </div>
        </div>
      </section>
    }
    @if (seccion() === 'todas' && f.opcionesDeInversion().length > 1) {
      <section class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1" data-slot="filtro-de-inversion">
        <ng-container
          [ngTemplateOutlet]="cabecera"
          [ngTemplateOutletContext]="{ clave: 'inversion', titulo: f.i18n.t('movements.filters.investment') }"
        />
        <div
          class="min-w-0 px-2"
          [attr.id]="plegable() ? 'filtros-ultra-inversion' : null"
          [hidden]="!abierta('inversion')"
        >
          <fin-select-or-create
            [ajustarAncho]="true"
            [options]="f.opcionesDeInversion()"
            [value]="f.inversionElegida() ?? ''"
            [ariaLabel]="f.i18n.t('movements.filters.investment')"
            [placeholder]="f.i18n.t('movements.filters.investmentUnfiltered')"
            (valueChange)="f.elegirInversion($event)"
          />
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
    <ng-template #cabecera let-clave="clave" let-titulo="titulo">
      <h2 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        @if (plegable()) {
          <button
            type="button"
            class="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-start uppercase hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
            [attr.aria-expanded]="abierta(clave)"
            [attr.aria-controls]="'filtros-ultra-' + clave"
            (click)="alternar(clave)"
          >
            <span class="min-w-0 flex-1 truncate">{{ titulo }}</span>
            <fin-icon
              [name]="abierta(clave) ? 'chevronUp' : 'chevronDown'"
              class="shrink-0 [--icon-size:16px]"
              aria-hidden="true"
            />
          </button>
        } @else {
          <span class="block cursor-default select-none px-3 pb-1">{{ titulo }}</span>
        }
      </h2>
    </ng-template>
    <ng-template #fila let-opcion let-elegir="elegir" let-conTooltip="conTooltip">
      <button
        type="button"
        role="radio"
        data-slot="opcion-de-filtro"
        class="grid min-h-11 w-full min-w-0 grid-cols-[minmax(0,1fr)_1.25rem] items-center gap-2 rounded-lg px-3 text-start text-base transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
        [class.bg-accent]="opcion.marcada"
        [class.font-semibold]="opcion.marcada"
        [attr.aria-checked]="opcion.marcada"
        [hlmTooltip]="conTooltip ? opcion.label : ''"
        [tooltipDisabled]="!conTooltip"
        position="right"
        [showDelay]="240"
        (click)="elegir(opcion.value)"
      >
        <span class="block min-w-0 truncate">{{ opcion.label }}</span>
        <span class="grid size-5 shrink-0 place-items-center text-primary" aria-hidden="true">
          @if (opcion.marcada) {
            <fin-icon name="check" class="[--icon-size:16px]" />
          }
        </span>
      </button>
    </ng-template>
  `,
})
export class MovimientosFiltrosComponent {
  private readonly dispositivo = inject(Pantalla).dispositivo;
  protected readonly enTableta = computed(() => this.dispositivo() === 'tableta');
  protected readonly f = inject(MovementsFachada);
  readonly conPeriodoYTipo = input(true);
  readonly seccion = input<SeccionDeFiltros>('todas');
  readonly plegable = input(false);
  readonly conPeriodo = input(true);
  private readonly abiertas = signal<ReadonlySet<string>>(new Set(['periodo']));

  protected abierta(seccion: string): boolean {
    return !this.plegable() || this.abiertas().has(seccion);
  }

  protected alternar(seccion: string): void {
    this.abiertas.update((actuales) => {
      const siguientes = new Set(actuales);
      if (siguientes.has(seccion)) siguientes.delete(seccion);
      else siguientes.add(seccion);
      return siguientes;
    });
  }

  protected ver(seccion: Exclude<SeccionDeFiltros, 'todas'>): boolean {
    return seccionVisible(this.seccion(), seccion, this.conPeriodoYTipo());
  }

  protected readonly periodos = computed<OpcionMarcable[]>(() =>
    this.f.periodosDeChips().map((periodo) => ({
      value: periodo.periodo,
      label: periodo.label,
      marcada: this.f.periodo() === periodo.periodo,
    })),
  );
  protected readonly tipos = computed(() => marcarOpciones(this.f.opcionesDeTipo(), this.f.tipoElegido()));
  protected readonly cuentas = computed(() => marcarOpciones(this.f.opcionesDeCuentaEnHoja(), this.f.cuentaFiltrada()));
  protected readonly categorias = computed(() =>
    marcarOpciones(this.f.opcionesDeCategoriaEnHoja(), this.f.categoriaElegida() ?? 'all'),
  );

  protected readonly elegirPeriodo = (valor: string) => this.f.elegirPeriodo(valor);
  protected readonly elegirTipo = (valor: string) => this.f.elegirTipo(valor);
  protected readonly elegirCuenta = (valor: string) => this.f.elegirCuenta(valor);
  protected readonly elegirCategoria = (valor: string) => this.f.elegirCategoriaDeLista(valor);
}
