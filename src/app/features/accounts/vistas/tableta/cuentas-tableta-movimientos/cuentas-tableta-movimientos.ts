import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { CeldaDescripcionComponent, CeldaImporteComponent } from '@shared/movements';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ChipEstadoComponent } from '@ui/chips';
import { DataTableComponent, FinTableCellDirective, type TableColumn, type TableRow } from '@ui/data-table';
import { etiquetaDeDia } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon/icon';
import { AccountsFachada } from '../../../accounts.fachada';

@Component({
  selector: 'app-cuentas-tableta-movimientos',
  imports: [
    RouterLink,
    CeldaDescripcionComponent,
    CeldaImporteComponent,
    HlmButton,
    HlmTooltip,
    ChipEstadoComponent,
    DataTableComponent,
    FinTableCellDirective,
    IconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex min-h-0 min-w-0 flex-1 flex-col gap-1',
    'data-slot': 'tabla-de-movimientos-cuenta',
    'data-tour': 'cuentas-tabla',
  },
  template: `
    @if (puedeVer()) {
      <header class="flex shrink-0 items-center justify-between gap-2">
        <h3 class="min-w-0 truncate text-sm font-bold" data-slot="titulo-de-movimientos">
          {{ f.tituloDeMovimientos() }}
        </h3>
        <a
          hlmBtn
          variant="ghost"
          size="sm"
          class="min-h-8 shrink-0 rounded-lg text-primary pointer-coarse:min-h-11"
          routerLink="/movements"
          [queryParams]="{ cuenta: f.elegida() }"
          >{{ f.i18n.t('accounts.detail.seeAll') }}<fin-icon name="next"
        /></a>
      </header>

      <fin-table
        class="min-h-0! [&_[data-testid=table-scroll]]:relative [&_footer]:flex-nowrap [&_footer]:gap-1! [&_footer]:px-1.5! [&_footer>label]:gap-1! [&_footer>label_fin-select]:w-16! [&_footer>div_fin-select]:w-14! max-[799px]:[&_footer>label>span]:sr-only [--espacio-fila-tabla:0.25rem] [--alto-fila-tabla:2.75rem] [&_td[data-key=description]]:max-w-[clamp(10rem,34vw,27rem)] [&_td[data-key=description]]:py-0!"
        [attr.aria-busy]="f.cargandoMovimientos()"
        [tableLabel]="f.tituloDeMovimientos()"
        recordarColumnas="cuentas-tableta-movimientos"
        [columns]="columnas()"
        [rows]="filas()"
        [agruparPor]="agrupar"
        [gruposContraidos]="plegados()"
        (alternarGrupo)="alternarDia($event)"
        [pageSize]="f.tamanoDePagina()"
        [totalRows]="f.totalDeFilas()"
        [remotePage]="f.paginaRemota()"
        (pageSizeChange)="cambiarTamano($event)"
        (pageChange)="cambiarPagina($event)"
        [error]="f.book.errorDeCarga()"
        (reintentar)="f.book.reintentarCarga()"
        (rowSelected)="f.abrirMovimiento('' + $event['id'])"
        [toolbar]="false"
        [footerCompacto]="true"
        [columnasEnPie]="true"
        [cabeceraFijaOpaca]="true"
        [densa]="true"
      >
        @if (dias().length) {
          <button
            finTableFooterActions
            hlmBtn
            type="button"
            variant="outline"
            size="icon"
            class="size-9 rounded-lg pointer-coarse:size-11"
            data-slot="plegar-dias-movimientos-tableta"
            [attr.aria-label]="etiquetaPlegar()"
            [hlmTooltip]="etiquetaPlegar()"
            (click)="alternarTodos()"
          >
            <fin-icon [name]="todosPlegados() ? 'chevronDown' : 'chevronUp'" aria-hidden="true" />
          </button>
        }
        <ng-template finCell="date" let-fila>
          <time class="whitespace-nowrap" [attr.datetime]="fila.dateIso">{{ fila.date }}</time>
        </ng-template>
        <ng-template finCell="description" let-fila>
          <button
            type="button"
            class="flex min-h-11 w-full min-w-0 items-center text-start focus-visible:outline-2 focus-visible:outline-ring"
            data-slot="abrir-fila-movimiento-tableta"
            (click)="$event.stopPropagation(); f.abrirMovimiento(fila.id)"
          >
            <fin-celda-descripcion
              class="block min-w-0"
              [descripcion]="fila.description"
              [categoria]="fila.category"
              [icono]="fila.categoryIcon"
              [color]="fila.categoryColor"
            />
          </button>
        </ng-template>
        <ng-template finCell="status" let-fila>
          <fin-chip-estado [tono]="fila.raw.status === 'pending' ? 'aviso' : 'exito'">{{
            fila.status
          }}</fin-chip-estado>
        </ng-template>
        <ng-template finCell="amount" let-fila>
          <fin-celda-importe [texto]="fila.tipo === 'neutro' ? fila.amount : fila.amountAbs" [tipo]="fila.tipo" />
        </ng-template>
      </fin-table>
    }
  `,
})
export class CuentasTabletaMovimientosComponent {
  protected readonly f = inject(AccountsFachada);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly capacidades = inject(CAPABILITIES);
  protected readonly puedeVer = computed(() => this.capacidades.allows(P.movimientos.ver));
  protected readonly filas = computed(() => (this.f.cargandoMovimientos() ? [] : this.f.book.movementRows()));
  protected readonly columnas = computed<TableColumn[]>(() => [
    { key: 'date', label: this.f.i18n.t('movements.column.date') },
    { key: 'description', label: this.f.i18n.t('movements.column.description'), hideable: false },
    { key: 'account', label: this.f.i18n.t('movements.column.account'), hidden: true },
    { key: 'category', label: this.f.i18n.t('movements.column.category'), hidden: true },
    { key: 'status', label: this.f.i18n.t('movements.column.status') },
    { key: 'amount', label: this.f.i18n.t('movements.column.amount'), numerica: true },
  ]);
  protected readonly plegados = signal<ReadonlySet<string>>(new Set());
  protected readonly dias = computed(() => [...new Set(this.filas().map((fila) => fila.dateIso))]);
  protected readonly todosPlegados = computed(() => this.dias().every((dia) => this.plegados().has(dia)));
  protected readonly etiquetaPlegar = computed(() =>
    this.f.i18n.t(this.todosPlegados() ? 'movements.groups.expandAll' : 'movements.groups.collapseAll'),
  );
  protected readonly agrupar = (fila: TableRow) => {
    const fecha = fila['dateIso'];
    return typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)
      ? {
          clave: fecha,
          etiqueta: etiquetaDeDia(fecha, this.f.hoy(), this.f.locale(), {
            hoy: this.f.i18n.t('day.today'),
            ayer: this.f.i18n.t('day.yesterday'),
          }),
        }
      : null;
  };

  private readonly alCambiarCuenta = effect(() => {
    this.f.elegida();
    this.plegados.set(new Set());
    this.subirFilas();
  });

  protected alternarDia(dia: string): void {
    this.plegados.update((actuales) => {
      const siguientes = new Set(actuales);
      if (!siguientes.delete(dia)) siguientes.add(dia);
      return siguientes;
    });
  }

  protected alternarTodos(): void {
    this.plegados.set(new Set(this.todosPlegados() ? [] : this.dias()));
  }

  protected cambiarPagina(pagina: number): void {
    this.subirFilas();
    void this.f.book.loadMovementPage(pagina);
  }

  protected cambiarTamano(tamano: number): void {
    this.subirFilas();
    this.f.book.changeMovementPageSize(tamano);
  }

  private subirFilas(): void {
    const filas = this.host.nativeElement.querySelector<HTMLElement>('[data-testid=table-scroll]');
    if (filas) filas.scrollTop = 0;
  }
}
