import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { FinanceApiClient } from '@core/api';
import { P, toMovement } from '@core/modelo';
import { AppStore, CAPABILITIES, type Movement } from '@core/state';
import { isForeignCurrency } from '@core/utils/money';
import { firstValueFrom } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { UiSelectComponent, type UiOption } from '@ui/select';
import { Pantalla } from '@ui/pantalla';
import { ExploradorFachada } from '../../explorador.fachada';

const TAMANO = 12;

@Component({
  selector: 'fin-detalle-del-explorador',
  imports: [FormsModule, HlmButton, UiSelectComponent],
  styles: `
    .detalle-tableta-horizontal {
      container: detalle-reportes / inline-size;
    }

    @container detalle-reportes (width < 27rem) {
      table,
      thead,
      tbody {
        display: block;
      }
      colgroup {
        display: none;
      }
      tr {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: baseline;
      }
      thead th:nth-child(2) {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        padding: 0;
      }
      td:nth-child(1),
      td:nth-child(3) {
        grid-row: 1;
        padding-block-end: 0.125rem;
        white-space: nowrap;
      }
      td:nth-child(3) {
        grid-column: 2;
      }
      td:nth-child(2) {
        grid-column: 1 / -1;
        grid-row: 2;
        padding-block-start: 0;
        overflow-wrap: anywhere;
      }
      td:nth-child(2) button {
        display: block;
        overflow-wrap: anywhere;
      }
    }
  `,
  template: `
    <aside
      class="flex h-full min-h-0 min-w-0 flex-col gap-3 overflow-hidden rounded-card border border-border bg-card p-4"
      data-slot="explorador-detalle"
      aria-labelledby="titulo-detalle-explorador"
    >
      <header class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-detalle-explorador" class="text-base font-semibold">{{ t('title') }}</h2>
        @if (e.puedeExportarDetalle()) {
          <div class="flex flex-wrap items-center gap-2">
            <button
              hlmBtn
              variant="outline"
              size="sm"
              class="pointer-coarse:min-h-11"
              type="button"
              [disabled]="!puedeGuardarArchivo()"
              (click)="e.exportarDetalle(filas())"
            >
              {{ e.i18n.t('reports.exportButton') }}
            </button>
            <button
              hlmBtn
              variant="outline"
              size="sm"
              class="pointer-coarse:min-h-11"
              type="button"
              data-slot="explorador-exportar-pdf"
              [disabled]="!puedeGuardarArchivo() || creandoPdf()"
              (click)="exportarPdf()"
            >
              {{ textoPdf(creandoPdf() ? 'working' : 'export') }}
            </button>
          </div>
        }
      </header>
      @if (e.puntoSeleccionado(); as punto) {
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0 break-words">
            <p class="text-sm font-medium">{{ punto.etiqueta }}</p>
            <p class="text-lg font-semibold tabular-nums">
              {{ punto.medida === 'count' ? punto.valor : e.dinero(punto.valor) }}
            </p>
          </div>
          <button hlmBtn type="button" variant="ghost" size="sm" (click)="e.seleccion.set(null)">
            {{ t('clear') }}
          </button>
        </div>
      } @else {
        <p class="text-xs text-muted-foreground">{{ t('choose') }}</p>
        <div class="grid grid-cols-2 gap-2">
          <fin-select
            class="min-w-0"
            [ariaLabel]="e.i18n.t('reports.explorer.period')"
            [options]="meses()"
            [ngModel]="mes()"
            (ngModelChange)="mes.set($event)"
          />
          <fin-select
            class="min-w-0"
            [ariaLabel]="e.i18n.t('dashboard.dimension.category')"
            [options]="categorias()"
            [ngModel]="categoria()"
            (ngModelChange)="categoria.set($event)"
          />
        </div>
      }
      @if (e.parcial()) {
        <p role="status" class="text-xs font-medium text-muted-foreground">{{ t('partial') }}</p>
      }
      @if (filas().length) {
        <p class="text-xs text-muted-foreground" aria-live="polite">
          {{ e.i18n.t('reports.explorer.count', { count: filas().length }) }}
        </p>
        <div
          class="min-h-0 overflow-auto overscroll-contain rounded-md border border-border"
          data-slot="explorador-detalle-scroll"
          [class.detalle-tableta-horizontal]="tabletaHorizontal() || e.movil()"
          [class.max-h-80]="e.movil()"
          tabindex="0"
          role="region"
          [attr.aria-label]="t('title')"
        >
          <table class="w-full table-fixed border-collapse text-start text-xs">
            <colgroup>
              <col class="w-[5.75rem]" />
              <col />
              <col class="w-[7rem]" />
            </colgroup>
            <thead class="sticky top-0 bg-card">
              <tr class="border-b border-border text-muted-foreground">
                <th scope="col" class="p-2 text-start">{{ e.i18n.t('dashboard.dimension.date') }}</th>
                <th scope="col" class="p-2 text-start">{{ e.i18n.t('movements.column.description') }}</th>
                <th scope="col" class="p-2 text-end">{{ e.i18n.t('movements.column.amount') }} ({{ monedaBase() }})</th>
              </tr>
            </thead>
            <tbody>
              @for (m of paginaVisible(); track m.id) {
                <tr class="border-b border-border last:border-b-0">
                  <td class="px-2 py-2 tabular-nums">{{ m.date }}</td>
                  <td class="break-words px-2 py-2">
                    @if (puedeAbrir()) {
                      <button
                        hlmBtn
                        type="button"
                        variant="link"
                        size="sm"
                        class="h-auto max-w-full whitespace-normal p-0 text-start pointer-coarse:min-h-11"
                        data-slot="explorador-abrir-movimiento"
                        [attr.aria-label]="e.i18n.t('people.inspector.movement') + ': ' + m.description"
                        [disabled]="abriendo() !== null"
                        (click)="abrirMovimiento(m.id)"
                      >
                        {{ m.description }}
                      </button>
                    } @else {
                      <div>{{ m.description }}</div>
                    }
                    <div class="text-muted-foreground">
                      {{ e.nombreDeCuenta(m) }} · {{ m.category || e.i18n.t('movements.fallback.noCategory') }}
                    </div>
                  </td>
                  <td class="break-words px-2 py-2 text-end tabular-nums">
                    {{ e.dinero(m.amount) }}
                    @if (importeOriginal(m); as original) {
                      <span
                        class="block whitespace-normal text-muted-foreground"
                        data-slot="explorador-importe-original"
                        >{{ e.i18n.t('reports.explorer.detail.originalAmount', { amount: original }) }}</span
                      >
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (paginas() > 1) {
          <nav class="flex items-center justify-between gap-2" [attr.aria-label]="t('title')">
            <button
              hlmBtn
              variant="outline"
              type="button"
              size="sm"
              class="pointer-coarse:min-h-11"
              [disabled]="pagina() === 1"
              (click)="paginar(-1)"
            >
              {{ e.i18n.t('carousel.previous') }}
            </button>
            <span aria-live="polite" class="text-xs tabular-nums">{{
              t('page', { page: pagina(), total: paginas() })
            }}</span>
            <button
              hlmBtn
              variant="outline"
              type="button"
              size="sm"
              [disabled]="pagina() >= paginas()"
              (click)="paginar(1)"
            >
              {{ e.i18n.t('carousel.next') }}
            </button>
          </nav>
        }
      } @else {
        <p class="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
          {{ e.i18n.t('reports.empty') }}
        </p>
      }
    </aside>
  `,
  host: { class: 'block min-h-0 min-w-0' },
})
export class DetalleDelExploradorComponent {
  protected readonly e = inject(ExploradorFachada);
  private readonly pantalla = inject(Pantalla);
  protected readonly tabletaHorizontal = computed(
    () => this.pantalla.dispositivo() === 'tableta' && this.pantalla.orientacion() === 'horizontal',
  );
  private readonly store = inject(AppStore);
  protected readonly monedaBase = this.store.baseCurrency;
  private readonly api = inject(FinanceApiClient);
  private readonly permisos = inject(CAPABILITIES);
  private readonly destruccion = inject(DestroyRef);
  protected readonly abriendo = signal<string | null>(null);
  protected readonly creandoPdf = signal(false);
  protected readonly puedeGuardarArchivo = computed(
    () =>
      this.e.puedeExportarDetalle() &&
      this.filas().length > 0 &&
      this.e.completos() &&
      !this.e.cargando() &&
      !this.e.errorDeCarga(),
  );
  protected readonly textoPdf = (clave: string) => this.e.i18n.t('reports.explorer.pdf.' + clave);

  protected importeOriginal(movimiento: Movement): string | null {
    const { originalAmount, originalCurrency } = movimiento;
    return originalCurrency && originalAmount !== undefined && isForeignCurrency(originalCurrency)
      ? this.store.money(originalAmount, originalCurrency)
      : null;
  }

  protected async exportarPdf(): Promise<void> {
    if (!this.puedeGuardarArchivo() || this.creandoPdf()) return;
    const organizacion = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    if (!organizacion || !usuario) return;
    const clave = this.claveDelDetalle();
    const vigente = () =>
      !this.destruccion.destroyed &&
      this.puedeGuardarArchivo() &&
      this.store.organization()?.id === organizacion &&
      this.store.user()?.id === usuario &&
      this.claveDelDetalle() === clave;
    this.creandoPdf.set(true);
    try {
      const { crearPdfDelExplorador } = await import('./pdf-del-explorador');
      if (!vigente()) return;
      const rango = this.e.rango();
      const t = (k: string) => this.e.i18n.t(k);
      const pdf = this.textoPdf;
      const punto = this.e.puntoSeleccionado();
      const filas = this.filas();
      const etiqueta = (opciones: readonly UiOption[], valor: string) =>
        opciones.find((opcion) => opcion.value === valor)?.label ?? valor;
      const filtros: [string, string][] = [
        [t('dashboard.dimension.account'), etiqueta(this.e.cuentas(), this.e.cuenta())],
        [t('dashboard.dimension.category'), etiqueta(this.e.categorias(), this.e.categoria())],
        [t('reports.explorer.flow.all'), etiqueta(this.e.flujos(), this.e.flujo())],
      ];
      if (this.e.ultra() && this.e.busqueda().trim()) filtros.push([pdf('search'), this.e.busqueda().trim()]);
      if (punto) {
        filtros.push([pdf('selection'), punto.etiqueta]);
      } else {
        if (this.mes() !== 'all') filtros.push([t('dashboard.dimension.date'), this.mes()]);
        if (this.categoria() !== 'all') filtros.push([this.t('title'), etiqueta(this.categorias(), this.categoria())]);
      }
      const blob = crearPdfDelExplorador({
        titulo: pdf('title'),
        alcance: pdf('scope'),
        periodo: { etiqueta: t('reports.explorer.period'), inicio: rango.start, fin: rango.end },
        filtros,
        movimientos: filas,
        cuenta: (m) => this.e.nombreDeCuenta(m),
        dinero: (importe) => this.e.dinero(importe),
        textos: {
          cantidad: this.e.i18n.t('reports.explorer.count', { count: filas.length }),
          fecha: t('dashboard.dimension.date'),
          descripcion: t('movements.column.description'),
          cuenta: t('dashboard.dimension.account'),
          categoria: t('dashboard.dimension.category'),
          importe: t('movements.column.amount'),
          ingresos: t('reports.legend.income'),
          gastos: t('reports.legend.expense'),
          mensual: pdf('monthly'),
          principalesCategorias: pdf('categories'),
          sinDatos: pdf('none'),
          sinCategoria: t('movements.fallback.noCategory'),
        },
      });
      if (!vigente()) return;
      const url = URL.createObjectURL(blob);
      try {
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = 'reportes-explorador-' + rango.start + '-' + rango.end + '.pdf';
        document.body.append(enlace);
        try {
          enlace.click();
        } finally {
          enlace.remove();
        }
      } finally {
        globalThis.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch {
      if (vigente()) this.store.toast.set(this.textoPdf('error'));
    } finally {
      if (!this.destruccion.destroyed) this.creandoPdf.set(false);
    }
  }

  protected readonly puedeAbrir = computed(
    () => !!this.store.organization()?.id && this.permisos.allows(P.movimientos.ver),
  );

  protected async abrirMovimiento(id: string): Promise<void> {
    const organizacion = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    const clave = this.claveDelDetalle();
    const inspector = this.store.inspector();
    if (!this.puedeAbrir() || this.abriendo() || !this.paginaVisible().some((m) => m.id === id)) return;
    const vigente = () =>
      !this.destruccion.destroyed &&
      this.puedeAbrir() &&
      this.store.organization()?.id === organizacion &&
      this.store.user()?.id === usuario &&
      this.store.inspector() === inspector &&
      this.claveDelDetalle() === clave &&
      this.paginaVisible().some((m) => m.id === id);

    this.abriendo.set(id);
    try {
      if (!this.store.movimiento(id)) {
        const movimiento = await firstValueFrom(this.api.movement(id));
        if (!vigente()) return;
        if (movimiento.id !== id) throw new Error();
        this.store.recordarMovimientos([toMovement(this.e.i18n, this.store.kindCatalog(), movimiento)]);
      }
      if (vigente()) this.store.inspect('movement', id);
    } catch {
      if (vigente()) this.store.toast.set(this.e.i18n.t('table.error.title'));
    } finally {
      if (!this.destruccion.destroyed) this.abriendo.set(null);
    }
  }
  protected readonly t = (clave: string, params?: Record<string, string | number>) =>
    this.e.i18n.t('reports.explorer.detail.' + clave, params);
  protected readonly mes = linkedSignal({ source: this.e.claveDeFiltros, computation: () => 'all' });
  protected readonly categoria = linkedSignal({ source: this.e.claveDeFiltros, computation: () => 'all' });

  protected readonly meses = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.t('periodAll') },
    ...[...new Set(this.e.movimientos().map((m) => m.date.slice(0, 7)))]
      .sort()
      .reverse()
      .map((mes) => ({ value: mes, label: mes })),
  ]);
  protected readonly categorias = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.e.i18n.t('reports.explorer.allCategories') },
    ...[...new Set(this.e.movimientos().map((m) => m.category))].sort().map((categoria) => ({
      value: 'categoria:' + categoria,
      label: categoria || this.e.i18n.t('movements.fallback.noCategory'),
    })),
  ]);

  protected readonly filas = computed(() => {
    const punto = this.e.puntoSeleccionado();
    const filas =
      punto?.movimientos ??
      this.e
        .movimientos()
        .filter(
          (m) =>
            (this.mes() === 'all' || m.date.slice(0, 7) === this.mes()) &&
            (this.categoria() === 'all' || 'categoria:' + m.category === this.categoria()),
        );
    return [...filas].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  });
  private readonly claveDelDetalle = computed(() =>
    JSON.stringify([this.e.claveDeFiltros(), this.e.seleccion(), this.mes(), this.categoria()]),
  );
  private readonly paginaElegida = linkedSignal({ source: this.claveDelDetalle, computation: () => 1 });
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.filas().length / TAMANO)));
  protected readonly pagina = computed(() => Math.min(this.paginaElegida(), this.paginas()));
  protected readonly paginaVisible = computed(() => {
    const desde = (this.pagina() - 1) * TAMANO;
    return this.filas().slice(desde, desde + TAMANO);
  });
  protected paginar(direccion: number): void {
    this.paginaElegida.set(Math.min(this.paginas(), Math.max(1, this.pagina() + direccion)));
  }
}
