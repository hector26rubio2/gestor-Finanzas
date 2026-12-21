import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmInput } from '@spartan-ng/helm/input';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { crearContextoDeDatos, type Dimension, type Measure } from '@shared/graficas';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { ChartComponent, ChartThemeService } from '@ui/chart';
import { barrasGemelas } from './barras-gemelas';
import { UiSelectComponent } from '@ui/select';
import { filtrarTextoDelExplorador } from '../../dominio/detalle-del-explorador';
import { filtrarMovimientos } from '../../dominio/filtros';
import { ExploradorFachada } from '../../explorador.fachada';
import { compararMovimientosDelExplorador, referenciaEquivalente } from './comparar-movimientos';

const MEDIDAS: readonly Measure[] = [
  'income',
  'expense',
  'net',
  'count',
  'amount',
  'average',
  'min',
  'max',
  'median',
  'stdDev',
];
const DIMENSIONES: readonly Dimension[] = [
  'category',
  'account',
  'accountType',
  'date',
  'weekday',
  'monthOfYear',
  'kind',
  'flow',
  'person',
  'recurring',
  'installments',
  'currency',
  'amountRange',
];
const TAMANO = 10;

@Component({
  selector: 'fin-comparacion-del-explorador',
  imports: [HlmTooltip, FormsModule, HlmButton, HlmInput, UiSelectComponent, ChartComponent],
  templateUrl: './comparacion-del-explorador.html',
  host: { class: 'block min-w-0', 'data-slot': 'explorador-comparacion' },
})
export class ComparacionDelExploradorComponent {
  protected readonly e = inject(ExploradorFachada);
  private readonly store = inject(AppStore);
  private readonly tema = inject(ChartThemeService);
  private readonly permisos = inject(CAPABILITIES);
  protected readonly puedeComparar = computed(
    () => this.permisos.allows(P.reportes.comparativo.ver) && this.permisos.allows(P.movimientos.ver),
  );
  protected readonly abierto = signal(false);
  protected readonly modo = signal<'previous' | 'custom'>('previous');
  protected readonly inicioManual = signal('');
  protected readonly vistaElegida = signal('');
  private readonly config = computed(() => this.e.vistas().find((vista) => vista.id === this.vistaElegida())?.config);
  protected readonly medida = linkedSignal<Measure>(() => this.config()?.measure ?? 'net');
  protected readonly dimension = linkedSignal<Dimension | ''>(() => this.config()?.dimension ?? '');
  protected readonly secundaria = linkedSignal<Dimension | ''>(() => {
    const segunda = this.config()?.dimension2;
    return this.dimension() && segunda && segunda !== this.dimension() ? segunda : '';
  });

  protected readonly formatos = computed(() =>
    ['previous', 'custom'].map((value) => ({
      value,
      label: this.e.i18n.t(value === 'previous' ? 'reports.comparison.previous' : 'reports.explorer.compare.custom'),
    })),
  );
  protected readonly graficas = computed(() => [
    { value: '', label: this.e.i18n.t('reports.explorer.compare.all') },
    ...this.e.vistas().map((vista) => ({ value: vista.id, label: vista.title })),
  ]);
  protected readonly medidas = computed(() =>
    MEDIDAS.map((value) => ({ value, label: this.e.i18n.t('dashboard.measure.' + value) })),
  );
  protected readonly dimensiones = computed(() => [
    { value: '', label: this.e.i18n.t('reports.explorer.compare.noGroup') },
    ...DIMENSIONES.map((value) => ({ value, label: this.e.i18n.t('dashboard.dimension.' + value) })),
  ]);
  protected readonly secundarias = computed(() =>
    this.dimensiones().filter((opcion) => opcion.value !== this.dimension()),
  );
  protected readonly rangoAnterior = computed(() =>
    this.abierto() && this.puedeComparar()
      ? referenciaEquivalente(this.e.rango(), this.modo() === 'custom' ? this.inicioManual() : undefined)
      : null,
  );
  private readonly anterior = crearMovimientosDelPeriodo(this.rangoAnterior);
  protected readonly estado = computed(() => {
    if (!this.rangoAnterior()) return 'invalido';
    if (this.anterior.error() || this.e.errorDeCarga()) return 'error';
    if (this.anterior.cargando() || this.e.cargando()) return 'cargando';
    if (
      !this.anterior.completos() ||
      !this.e.completos() ||
      this.anterior.movimientosApi()?.some((m) => m.amount.base.currency !== this.store.baseCurrency())
    )
      return 'incompleta';
    return 'lista';
  });
  protected readonly resultado = computed(() => {
    const rango = this.rangoAnterior();
    if (!rango || this.estado() !== 'lista') return null;
    const filas = filtrarMovimientos(this.anterior.movimientos(), {
      cuenta: this.e.cuenta(),
      categoria: this.e.categoria(),
      flujo: this.e.flujo(),
    });
    const previos = this.e.ultra()
      ? filtrarTextoDelExplorador(filas, this.e.busqueda(), (m) => this.e.nombreDeCuenta(m))
      : filas;
    return compararMovimientosDelExplorador(
      { rango: this.e.rango(), movs: this.e.movimientos() },
      { rango, movs: previos },
      { medida: this.medida(), dimension: this.dimension(), secundaria: this.secundaria() },
      crearContextoDeDatos(this.store, this.e.i18n, this.e.granularidad()),
    );
  });
  protected readonly pagina = linkedSignal({ source: this.resultado, computation: () => 0 });
  protected readonly filasVisibles = computed(
    () => this.resultado()?.filas.slice(this.pagina() * TAMANO, (this.pagina() + 1) * TAMANO) ?? [],
  );
  protected readonly paginas = computed(() => Math.ceil((this.resultado()?.filas.length ?? 0) / TAMANO));

  protected readonly filasDeTabla = computed(() => {
    const resultado = this.resultado();
    return resultado
      ? [
          { clave: '', etiqueta: this.e.i18n.t('reports.explorer.compare.total'), ...resultado.total },
          ...this.filasVisibles(),
        ]
      : [];
  });
  private readonly filasDeBarras = computed(() => {
    const visibles = this.filasVisibles();
    return visibles.length ? visibles : this.filasDeTabla();
  });
  protected readonly alturaDeBarras = computed(() => Math.max(148, 68 + this.filasDeBarras().length * 35));
  protected readonly opcionDeBarras = computed(() => {
    const filas = this.filasDeBarras();
    if (!filas.length) return null;
    const unidad = this.medida() === 'count' ? undefined : this.store.baseCurrency();
    const compacto = new Intl.NumberFormat(this.store.preferences().locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
      ...(unidad ? { style: 'currency', currency: unidad } : {}),
    });
    return barrasGemelas(
      filas,
      this.tema.palette(),
      [this.e.i18n.t('reports.comparison.column.current'), this.e.i18n.t('reports.comparison.column.previous')],
      (valor) => compacto.format(valor),
      (valor) => this.importe(valor),
    );
  });
  protected readonly sinBaseVisible = computed(() => this.filasVisibles().some((fila) => fila.anterior === 0));

  protected moverPagina(paso: -1 | 1): void {
    this.pagina.update((actual) => Math.max(0, Math.min(this.paginas() - 1, actual + paso)));
  }

  protected reintentar(): void {
    if (this.e.errorDeCarga()) this.e.reintentar();
    if (this.anterior.error()) this.anterior.reintentar();
  }

  protected importe(valor: number | null, conSigno = false): string {
    if (valor === null) return '—';
    const texto = this.medida() === 'count' ? this.store.number(valor) : this.e.dinero(valor);
    return conSigno && valor > 0 ? '+' + texto : texto;
  }

  protected porcentaje(valor: number | null): string {
    if (valor === null) return '—';
    return new Intl.NumberFormat(this.store.preferences().locale, {
      style: 'percent',
      maximumFractionDigits: 1,
      signDisplay: 'exceptZero',
    }).format(valor / 100);
  }
}
