import { BrnCollapsible, BrnCollapsibleTrigger } from '@spartan-ng/brain/collapsible';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import {
  Component,
  computed,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmAutocompleteImports } from '@spartan-ng/helm/autocomplete';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { ColumnDef, injectTable } from '@tanstack/angular-table';
import { guardarColumnasOcultas, leerColumnasOcultas } from './columnas-recordadas';
import { I18nService } from '@core/i18n';
import { sincronizarPaginaConLaUrl } from '@core/utils/url-state';
import { IconComponent, IconName } from '@ui/icon/icon';
import { Pantalla, dispositivoDe } from '@ui/pantalla';
import { SearchFieldComponent } from '@ui/search-field/search-field';
import { DateFieldComponent } from '@ui/date-field/date-field';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { FinTableCellDirective } from './table-cell.directive';
import { FinTableRowDetailDirective } from './table-row-detail.directive';
import {
  ariaDeOrden,
  fechaFijada,
  filtrarPorFijados,
  iconoDeOrden,
  mostrarValor,
  SELECT_COLUMN,
  claveDeMemoria,
  claveOcultaPorPrioridad,
  columnasOcultasIniciales,
  SortDirection,
  TABLE_ALL_FIELDS,
  TableColumn,
  TableFilter,
  TableRow,
  TableSearchQuery,
  tableFeaturesConfig,
  valoresConocidos,
} from './data-table.model';

export interface GrupoDeFilaDeTabla {
  readonly clave: string;
  readonly etiqueta: string;
}

@Component({
  selector: 'fin-table',
  imports: [
    BrnCollapsible,
    BrnCollapsibleTrigger,
    HlmTooltip,
    HlmAutocompleteImports,
    DateFieldComponent,
    FormsModule,
    NgTemplateOutlet,
    HlmBadgeImports,
    HlmButton,
    HlmCheckbox,
    HlmDropdownMenuImports,
    HlmTableImports,
    HlmPopoverImports,
    IconComponent,
    SearchFieldComponent,
    UiSelectComponent,
  ],
  templateUrl: './data-table.html',
  host: {
    class:
      'flex min-h-0 min-w-0 flex-1 flex-col rounded-lg border border-border bg-card text-foreground compacto:max-w-full compacto:overflow-visible',
  },
})
export class DataTableComponent {
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  private readonly cellTemplates = contentChildren(FinTableCellDirective);
  cellTemplate(key: string) {
    return this.cellTemplates()?.find((t) => t.column() === key)?.template ?? null;
  }
  private readonly rowDetailDirective = contentChild(FinTableRowDetailDirective);
  readonly rowDetailTemplate = computed(() => this.rowDetailDirective()?.template ?? null);
  private static nextId = 0;
  readonly rangeId = `table-range-${DataTableComponent.nextId++}`;
  readonly tableLabel = input(this.i18n.t('table.defaultLabel'));
  readonly columns = input<TableColumn[]>([]);
  readonly rows = input<TableRow[]>([]);
  readonly agruparPor = input<((fila: TableRow) => GrupoDeFilaDeTabla | null) | null>(null);
  readonly gruposContraidos = input<ReadonlySet<string>>(new Set());
  readonly alternarGrupo = output<string>();
  readonly pageSize = input(10);
  readonly totalRows = input<number | null>(null);
  readonly remotePage = input(1);
  readonly selectable = input(true);
  readonly filaActivaId = input<string | null>(null);
  readonly densa = input(false);
  readonly footerCompacto = input(false);
  readonly filtrosEnPopover = input(false);
  readonly columnasEnPie = input(false);
  readonly cabeceraFijaOpaca = input(false);
  readonly columnasOcultas = input<readonly string[]>([]);
  readonly multiSelect = input(false);
  readonly toolbar = input<boolean | null>(null);
  readonly showFooter = input(true);
  readonly urlKey = input<string | null>(null);
  readonly recordarColumnas = input<string | null>(null);
  readonly rowHasDetail = input<(row: TableRow) => boolean>(() => true);
  readonly rowDetailLabel = input<((row: TableRow, abierto: boolean) => string) | null>(null);
  readonly rowSelected = output<TableRow>();
  readonly selectionChange = output<TableRow[]>();
  readonly pageSizeChange = output<number>();
  readonly pageChange = output<number>();
  readonly reintentar = output<void>();
  readonly error = input<string | null>(null);
  readonly pinnedChange = output<readonly TableFilter[]>();

  readonly page = signal(0);
  private readonly selectedSize = signal<number | null>(null);
  readonly searchField = signal(TABLE_ALL_FIELDS);
  readonly searchText = signal('');
  readonly pinned = signal<readonly TableFilter[]>([]);
  private pinnedId = 0;
  private readonly pinnedRows = computed(() =>
    !this.pinned().length || this.remote()
      ? this.rows()
      : filtrarPorFijados(this.rows(), this.pinned(), this.columns()),
  );

  readonly remote = computed(() => this.totalRows() !== null);
  readonly size = computed(() => {
    const requested = Math.max(1, this.selectedSize() ?? this.pageSize());
    return this.pantalla.tamano() === 'compacto' && !this.remote() && this.showFooter()
      ? Math.min(requested, 2)
      : requested;
  });
  readonly hasDetailColumns = computed(() => this.columns().some((c) => c.essential === false));
  readonly showToolbar = computed(() => this.toolbar() ?? (this.showFooter() && !this.remote()));

  private readonly columnDefs = computed<ColumnDef<typeof tableFeaturesConfig, TableRow>[]>(() => {
    const remote = this.remote();
    const defs: ColumnDef<typeof tableFeaturesConfig, TableRow>[] = this.columns().map((column) => ({
      id: column.key,
      accessorFn: (row: TableRow) => row[column.sortKey ?? column.key],
      header: column.label,
      enableSorting: !remote && column.sortable !== false,
      enableHiding: column.hideable !== false,
      enableColumnFilter: !remote && !!column.facet,
      filterFn: 'oneOf',
      sortFn: 'alphanumeric',
    }));
    if (this.multiSelect()) {
      defs.unshift({
        id: SELECT_COLUMN,
        header: '',
        enableSorting: false,
        enableHiding: false,
        enableColumnFilter: false,
      });
    }
    return defs;
  });

  readonly table = injectTable(() => ({
    features: tableFeaturesConfig,
    columns: this.columnDefs(),
    data: this.pinnedRows(),
    manualPagination: this.remote(),
    rowCount: this.totalRows() ?? undefined,
    autoResetPageIndex: false,
    globalFilterFn: 'search',
    enableGlobalFilter: !this.remote(),
    getRowId: (row: TableRow, index: number) => String(row['id'] ?? index),
    state: {
      pagination: {
        pageIndex: this.remote() ? Math.max(0, this.remotePage() - 1) : this.page(),
        pageSize: this.size(),
      },
    },
    onPaginationChange: (updater: unknown) => {
      const current = { pageIndex: this.currentPage(), pageSize: this.size() };
      const next =
        typeof updater === 'function'
          ? (updater as (value: typeof current) => typeof current)(current)
          : (updater as typeof current);
      if (next.pageSize !== current.pageSize) this.setSizeValue(String(next.pageSize));
      else this.setPage(next.pageIndex);
    },
  }));

  readonly totalCount = computed(() =>
    this.remote() ? this.totalRows()! : this.table.getPrePaginatedRowModel().rows.length,
  );
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.size())));
  readonly currentPage = computed(() =>
    Math.min(this.remote() ? Math.max(0, this.remotePage() - 1) : this.page(), this.pageCount() - 1),
  );
  readonly start = computed(() => (this.totalCount() ? this.currentPage() * this.size() + 1 : 0));
  readonly end = computed(() => Math.min((this.currentPage() + 1) * this.size(), this.totalCount()));
  readonly visibleRows = computed(() => this.table.getRowModel().rows);
  readonly gruposVisibles = computed(() => {
    const filas = this.visibleRows().map((row, indice) => ({ row, indice }));
    const agrupar = this.agruparPor();
    if (!agrupar || !filas.length) return [{ grupo: null, filas }];
    const grupos = new Map<string | null, { grupo: GrupoDeFilaDeTabla | null; filas: typeof filas }>();
    for (const fila of filas) {
      const grupo = agrupar(fila.row.original);
      const clave = grupo?.clave ?? null;
      const actual = grupos.get(clave);
      if (actual) actual.filas.push(fila);
      else grupos.set(clave, { grupo, filas: [fila] });
    }
    return [...grupos.values()];
  });
  private readonly clavesOcultasPorPrioridad = computed(
    () =>
      new Set(
        this.columns()
          .filter(
            (column) =>
              claveOcultaPorPrioridad(column, this.pantalla.tamano()) || this.columnasOcultas().includes(column.key),
          )
          .map((column) => column.key),
      ),
  );
  readonly visibleHeaders = computed(() =>
    (this.table.getHeaderGroups()[0]?.headers ?? []).filter(
      (header) => !this.clavesOcultasPorPrioridad().has(header.column.id),
    ),
  );
  esFilaActiva(fila: TableRow): boolean {
    const id = this.filaActivaId();
    return id !== null && String(fila['id']) === id;
  }
  alineacion(key: string): string {
    return this.columnOf(key)?.numerica ? 'tableta:text-end expandido:text-end tabular-nums' : '';
  }
  columnaFijadaPorTamano(key: string): boolean {
    return this.clavesOcultasPorPrioridad().has(key);
  }
  readonly selectedCount = computed(() => this.table.getSelectedRowModel().rows.length);
  readonly facetColumns = computed(() => this.columns().filter((column) => column.facet && !this.remote()));
  readonly hideableColumns = computed(() =>
    this.table.getAllLeafColumns().filter((column) => column.id !== SELECT_COLUMN && column.getCanHide()),
  );
  readonly fieldOptions = computed<readonly UiOption[]>(() => [
    { value: TABLE_ALL_FIELDS, label: this.i18n.t('table.search.allFields') },
    ...this.columns().map((column) => ({ value: column.key, label: column.label })),
  ]);
  readonly hasFilters = computed(
    () =>
      this.searchText().trim() !== '' ||
      this.pinned().length > 0 ||
      this.facetColumns().some(
        (column) => (this.table.getColumn(column.key)?.getFilterValue() as unknown[] | undefined)?.length,
      ),
  );
  readonly cantidadDeFiltros = computed(
    () =>
      Number(this.searchText().trim() !== '') +
      this.pinned().length +
      this.facetColumns().reduce((total, facet) => total + this.facetSelection(facet.key).length, 0),
  );
  readonly pageSelectOptions = computed<readonly UiOption[]>(() =>
    Array.from({ length: this.pageCount() }, (_, index) => ({
      value: index.toString(),
      label: (index + 1).toString(),
    })),
  );
  readonly sizeOptions = computed<readonly UiOption[]>(() =>
    [...new Set([5, 10, 25, 50, 100, this.size()])]
      .sort((a, b) => a - b)
      .map((value) => ({ value: String(value), label: String(value) })),
  );

  private readonly expandedRows = signal<ReadonlySet<number>>(new Set());
  private readonly detailOpenIds = signal<ReadonlySet<string>>(new Set());
  readonly firstColumnKey = computed(() => this.columns()[0]?.key ?? null);

  constructor() {
    if (inject(Router, { optional: true })) {
      sincronizarPaginaConLaUrl(() => this.urlKey(), this.page);
    }
    let dispositivoAplicado: string | null = null;
    effect(() => {
      const columns = this.columns();
      const dispositivo = this.dispositivo();
      untracked(() => {
        if (!columns.length || dispositivoAplicado === dispositivo) return;
        dispositivoAplicado = dispositivo;
        const clave = this.recordarColumnas();
        const guardadas = clave ? leerColumnasOcultas(claveDeMemoria(clave, columns, dispositivo)) : null;
        const ocultas = new Set(columnasOcultasIniciales(columns, dispositivo, guardadas));
        this.table.setColumnVisibility(
          Object.fromEntries(columns.map((column) => [column.key, !ocultas.has(column.key)])),
        );
      });
    });
    let primerCalculo = true;
    effect(() => {
      this.totalCount();
      if (primerCalculo) {
        primerCalculo = false;
        return;
      }
      if (!untracked(this.remote) && untracked(this.page) !== 0) this.page.set(0);
    });
  }

  alternarColumna(columna: { toggleVisibility: () => void }): void {
    columna.toggleVisibility();
    this.recordarEleccionDeColumnas();
  }

  recordarEleccionDeColumnas(): void {
    const clave = this.recordarColumnas();
    if (!clave) return;
    const ocultas = this.table
      .getAllLeafColumns()
      .filter((columna) => columna.id !== SELECT_COLUMN && !columna.getIsVisible())
      .map((columna) => columna.id);
    guardarColumnasOcultas(claveDeMemoria(clave, this.columns(), this.dispositivo()), ocultas);
  }

  isRowExpanded(index: number): boolean {
    return this.expandedRows().has(index);
  }

  toggleRow(index: number): void {
    this.expandedRows.update((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  hasRowDetail(row: TableRow): boolean {
    return this.rowDetailTemplate() !== null && this.rowHasDetail()(row);
  }

  detailLabel(row: TableRow, rowId: string): string {
    const abierto = this.isDetailOpen(rowId);
    const propia = this.rowDetailLabel();
    if (propia) return propia(row, abierto);
    return this.i18n.t(abierto ? 'table.rowDetail.hide' : 'table.rowDetail.show');
  }

  isDetailOpen(rowId: string): boolean {
    return this.detailOpenIds().has(rowId);
  }

  detailRowId(rowId: string): string {
    return `${this.rangeId}-detail-${rowId}`;
  }

  toggleDetail(rowId: string): void {
    this.detailOpenIds.update((current) => {
      const next = new Set(current);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  }

  setSearchText(text: string): void {
    this.searchText.set(text);
    this.applySearch();
  }

  readonly searchColumn = computed(() => this.columnOf(this.searchField()) ?? null);
  readonly searchIsDate = computed(() => this.searchColumn()?.filter === 'date');
  private readonly knownValues = computed(() => valoresConocidos(this.rows(), this.searchColumn()));
  readonly suggestible = computed(() => this.knownValues().length > 0);
  readonly suggestions = computed(() => {
    const buscado = this.searchText().trim().toLocaleLowerCase();
    const fijados = new Set(
      this.pinned()
        .filter((filtro) => filtro.field === this.searchField())
        .map((filtro) => filtro.value),
    );
    return this.knownValues()
      .filter((valor) => !fijados.has(valor) && (!buscado || valor.toLocaleLowerCase().includes(buscado)))
      .slice(0, 12);
  });

  pinSearch(): void {
    this.pin(this.searchText());
  }

  pin(value: string | null | undefined): void {
    const text = String(value ?? '').trim();
    const field = this.searchField();
    if (!text || this.pinned().some((filtro) => filtro.field === field && filtro.value === text)) return;
    this.pinned.update((lista) => [...lista, { id: `p${++this.pinnedId}`, field, value: text }]);
    this.setSearchText('');
    this.pinnedChange.emit(this.pinned());
  }

  pinnedText(filtro: TableFilter): string {
    return this.columnOf(filtro.field)?.filter === 'date' ? fechaFijada(filtro.value) : filtro.value;
  }

  unpin(id: string): void {
    this.pinned.update((lista) => lista.filter((condicion) => condicion.id !== id));
    this.page.set(0);
    this.pinnedChange.emit(this.pinned());
  }

  pinnedLabel(field: string): string {
    if (field === TABLE_ALL_FIELDS) return this.i18n.t('table.search.allFields');
    return this.columns().find((column) => column.key === field)?.label ?? field;
  }

  setSearchField(field: string): void {
    this.searchField.set(field);
    this.applySearch();
  }

  private applySearch(): void {
    const text = this.searchText();
    this.table.setGlobalFilter(
      text.trim() ? ({ field: this.searchField(), text } satisfies TableSearchQuery) : undefined,
    );
    this.page.set(0);
  }

  facetValues(key: string): readonly { value: string; count: number }[] {
    const column = this.table.getColumn(key);
    if (!column) return [];
    return [...column.getFacetedUniqueValues().entries()]
      .filter(([value]) => value !== null && value !== undefined && value !== '')
      .map(([value, count]) => ({ value: String(value), count }))
      .sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true }));
  }

  facetSelection(key: string): readonly string[] {
    return (this.table.getColumn(key)?.getFilterValue() as string[] | undefined) ?? [];
  }

  toggleFacet(key: string, value: string): void {
    const current = this.facetSelection(key);
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
    this.table.getColumn(key)?.setFilterValue(next.length ? next : undefined);
    this.page.set(0);
  }

  clearFilters(): void {
    this.searchText.set('');
    if (this.pinned().length) {
      this.pinned.set([]);
      this.pinnedChange.emit([]);
    }
    this.table.setGlobalFilter(undefined);
    this.table.resetColumnFilters(true);
    this.page.set(0);
  }

  sortIcon(direction: SortDirection): IconName {
    return iconoDeOrden(direction);
  }

  ariaSort(direction: SortDirection): 'ascending' | 'descending' | 'none' {
    return ariaDeOrden(direction);
  }

  toggleRowSelection(row: { toggleSelected: (value?: boolean) => void }, checked: boolean): void {
    row.toggleSelected(checked);
    this.emitSelection();
  }

  toggleAllRows(checked: boolean): void {
    this.table.toggleAllPageRowsSelected(checked);
    this.emitSelection();
  }

  private emitSelection(): void {
    this.selectionChange.emit(this.table.getSelectedRowModel().rows.map((row) => row.original));
  }

  setSizeValue(value: string): void {
    const size = Number(value);
    this.selectedSize.set(size);
    this.page.set(0);
    this.pageSizeChange.emit(size);
    if (this.remote()) this.pageChange.emit(1);
  }

  setPage(zeroBasedPage: number): void {
    const next = Math.max(0, Math.min(zeroBasedPage, this.pageCount() - 1));
    if (this.remote()) this.pageChange.emit(next + 1);
    else this.page.set(next);
  }

  setPageValue(value: string): void {
    this.setPage(Number(value));
  }

  private readonly dispositivo = computed(() => dispositivoDe(this.pantalla.tamano()));
  readonly primeraColumnaDeTexto = computed(() => this.columns().find((column) => column.wrap)?.key ?? null);

  detailClass(column: TableColumn, rowIndex: number): string {
    const ajuste = column.wrap
      ? column.key === this.primeraColumnaDeTexto()
        ? 'tableta:w-full tableta:max-w-0 tableta:min-w-48 tableta:overflow-hidden expandido:w-full expandido:max-w-0 expandido:min-w-48 expandido:overflow-hidden whitespace-normal [overflow-wrap:anywhere]'
        : 'tableta:max-w-60 tableta:min-w-28 tableta:overflow-hidden expandido:max-w-60 expandido:min-w-28 expandido:overflow-hidden whitespace-normal [overflow-wrap:anywhere]'
      : '';
    if (column.essential !== false) return ajuste;
    return `${ajuste} ${this.isRowExpanded(rowIndex) ? 'compacto:grid' : 'compacto:hidden'}`;
  }

  textoRecortado(column: TableColumn | undefined): boolean {
    return !!column?.wrap;
  }

  columnOf(key: string): TableColumn | undefined {
    return this.columns().find((column) => column.key === key);
  }

  display(value: unknown): string {
    return mostrarValor(value);
  }
}
