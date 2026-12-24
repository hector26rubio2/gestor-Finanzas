import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, esEconomico, type Movement } from '@core/state';
import { fechaCompleta } from '@shared/utils/fecha-corta';
import { addDaysToIso } from '@core/utils/dates';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { construirVisual, crearEntorno, EditorDeVistaComponent, granularidadParaRango } from '@shared/graficas';
import { OpcionesDeGraficas } from '@shared/graficas/opciones-de-graficas';
import { permiteTipoDeGrafica } from '@shared/graficas/permiso-de-grafica';
import type { VistaDeReporte } from '@shared/tablero/dashboard-layout.service';
import { ChartComponent, ChartThemeService } from '@ui/chart';
import { UiSelectComponent } from '@ui/select';
import type { InformePdfDelExplorador } from '../detalle-del-explorador/pdf-del-explorador';
import { BorradorDeInforme, MAX_GRAFICAS_DE_INFORME, type FuenteDeGrafica } from './borrador-de-informe';

const FILAS_POR_PAGINA = 12;
const DIA_MS = 86_400_000;

@Component({
  selector: 'fin-creador-de-informe',
  imports: [FormsModule, HlmButton, HlmInput, EditorDeVistaComponent, ChartComponent, UiSelectComponent],
  templateUrl: './creador-de-informe.html',
  host: { class: 'block min-h-0 min-w-0 overflow-auto' },
})
export class CreadorDeInformeComponent {
  readonly borrador = inject(BorradorDeInforme);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  private readonly permisos = inject(CAPABILITIES);
  private readonly opciones = inject(OpcionesDeGraficas);
  private readonly tema = inject(ChartThemeService);
  private readonly ref = inject(DestroyRef);
  readonly t = (clave: string, params?: Record<string, string | number>) =>
    this.i18n.t('reports.builder.' + clave, params);
  protected fechaVisible(iso: string): string {
    return fechaCompleta(iso, this.store.preferences().locale);
  }
  readonly libre = (clave: string) => this.i18n.t(clave);
  readonly puedeCrear = computed(
    () => this.permisos.allows(P.reportes.ver) && this.permisos.allows(P.reportes.informes.crear),
  );
  readonly puedeVer = computed(() => this.puedeCrear() && this.permisos.allows(P.movimientos.ver));
  private permiteTipo(tipo: string): boolean {
    return permiteTipoDeGrafica(tipo, (permiso) => this.permisos.allows(permiso));
  }
  readonly graficasPermitidas = computed(() =>
    this.borrador.graficas().filter((grafica) => this.permiteTipo(grafica.config.tipo)),
  );
  readonly puedeExportar = computed(() => this.puedeCrear() && this.permisos.allows(P.reportes.exportar));
  readonly puedeAgregarGrafica = computed(() => this.puedeVer() && this.opciones.tipos().length > 0);
  readonly limite = MAX_GRAFICAS_DE_INFORME;
  readonly editando = signal<VistaDeReporte | null | undefined>(undefined);
  readonly generando = signal(false);
  readonly aviso = signal('');
  readonly rango = computed(() => {
    const start = this.borrador.desde();
    const end = this.borrador.hasta();
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(start) || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(end) || start > end)
      return null;
    return { start, end };
  });
  readonly anterior = computed(() => {
    const base = this.rango();
    if (!base) return null;
    const dias = Math.round((Date.parse(base.end) - Date.parse(base.start)) / DIA_MS) + 1;
    return { start: addDaysToIso(base.start, -dias), end: addDaysToIso(base.start, -1) };
  });
  readonly pideAnterior = computed(() => this.graficasPermitidas().some((g) => g.fuente === 'anterior'));
  private readonly puedeCompararPdf = computed(() => this.permisos.allows(P.reportes.comparativo.ver));
  private readonly puedeDestacarPdf = computed(() => this.permisos.allows(P.reportes.hallazgos.ver));
  private readonly puedeDestacarCategoria = computed(
    () => this.puedeDestacarPdf() && this.permisos.allows(P.reportes.categorias.ver),
  );
  private readonly requiereReferencia = computed(() => this.pideAnterior() || this.puedeCompararPdf());
  readonly principal = crearMovimientosDelPeriodo(computed(() => (this.puedeVer() ? this.rango() : null)));
  readonly referencia = crearMovimientosDelPeriodo(
    computed(() => (this.puedeVer() && this.requiereReferencia() ? this.anterior() : null)),
  );
  readonly cuentas = computed(() => [
    { value: 'all', label: this.i18n.t('reports.explorer.allAccounts') },
    ...this.store.data().accounts.map((cuenta) => ({ value: cuenta.id, label: cuenta.name })),
  ]);
  readonly fuentes = computed(() => [
    { value: 'base', label: this.t('base') },
    { value: 'anterior', label: this.t('previous') },
  ]);
  readonly etiquetaRango = (fuente: FuenteDeGrafica) => {
    const rango = fuente === 'base' ? this.rango() : this.anterior();
    return rango ? rango.start + ' — ' + rango.end : '—';
  };
  readonly dinero = (importe: number) => this.store.money(importe);
  readonly cuentaDe = (m: Movement) =>
    m.accountName || this.store.data().accounts.find((cuenta) => cuenta.id === m.accountId)?.name || m.accountId;
  private filtrar(movimientos: readonly Movement[]): readonly Movement[] {
    const cuenta = this.borrador.cuenta();
    return movimientos.filter((m) => m.status === 'confirmed' && (cuenta === 'all' || m.accountId === cuenta));
  }
  readonly movimientos = computed(() => this.filtrar(this.principal.movimientos()));
  private readonly movimientosReferencia = computed(() => this.filtrar(this.referencia.movimientos()));
  readonly completos = computed(
    () =>
      this.puedeVer() &&
      !!this.rango() &&
      this.principal.completos() &&
      (!this.requiereReferencia() || this.referencia.completos()),
  );
  readonly cargando = computed(
    () => this.principal.cargando() || (this.requiereReferencia() && this.referencia.cargando()),
  );
  readonly error = computed(() => this.principal.error() || (this.requiereReferencia() && this.referencia.error()));
  readonly bloqueado = computed(
    () =>
      !this.puedeExportar() ||
      !this.completos() ||
      this.cargando() ||
      this.error() ||
      this.generando() ||
      (!this.graficasPermitidas().length && (!this.borrador.incluirTabla() || !this.movimientos().length)),
  );
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.movimientos().length / FILAS_POR_PAGINA)));
  readonly pagina = linkedSignal({ source: this.movimientos, computation: () => 1 });
  readonly filas = computed(() => {
    const offset = (this.pagina() - 1) * FILAS_POR_PAGINA;
    return this.movimientos().slice(offset, offset + FILAS_POR_PAGINA);
  });
  readonly graficas = computed(() =>
    this.graficasPermitidas().map((g) => {
      const rango = g.fuente === 'base' ? this.rango() : this.anterior();
      const movimientos = g.fuente === 'base' ? this.movimientos() : this.movimientosReferencia();
      const datosListos = g.fuente === 'base' ? this.principal.completos() : this.referencia.completos();
      const titulo = g.title || this.i18n.t('charts.type.' + g.config.tipo);
      const opcion =
        rango && datosListos
          ? construirVisual({
              config: g.config,
              movs: movimientos.filter(esEconomico),
              entorno: crearEntorno(
                this.store,
                this.i18n,
                this.tema.palette(),
                g.config.granularity ?? granularidadParaRango(rango.start, rango.end),
                titulo,
                { desde: rango.start, hasta: rango.end },
              ),
            })
          : null;
      return { ...g, titulo, opcion, rango };
    }),
  );
  readonly movimientosEditor = computed(() => {
    const id = this.editando()?.id;
    return (
      id && this.borrador.graficas().find((g) => g.id === id)?.fuente === 'anterior'
        ? this.movimientosReferencia()
        : this.movimientos()
    ).filter(esEconomico);
  });
  readonly agrupacionEditor = computed(() => {
    const r = this.rango();
    return r ? granularidadParaRango(r.start, r.end) : 'month';
  });
  cargarEjemplo(): void {
    if (!this.puedeAgregarGrafica() || this.borrador.graficas().length) return;
    const creadas: readonly VistaDeReporte[] = [
      {
        id: 'muestra-categorias',
        title: this.t('exampleCategories'),
        wide: false,
        config: { tipo: 'barH', dimension: 'category', measure: 'expense', limit: 8, variant: 'labels' },
      },
      {
        id: 'muestra-cuentas',
        title: this.t('exampleAccounts'),
        wide: false,
        config: { tipo: 'pie', dimension: 'account', measure: 'count', limit: 8, variant: 'donut' },
      },
      {
        id: 'muestra-anterior',
        title: this.t('examplePrevious'),
        wide: true,
        config: { tipo: 'grouped', dimension: 'date', dimension2: 'flow', measure: 'amount', granularity: 'week' },
      },
    ];
    for (const vista of creadas) if (this.permiteTipo(vista.config.tipo)) this.borrador.agregar(vista);
    const ultima = this.borrador.graficas().at(-1);
    if (ultima) this.borrador.actualizar(ultima.id, { fuente: 'anterior' });
  }

  guardar(vista: VistaDeReporte): void {
    if (!this.puedeAgregarGrafica() || !this.permiteTipo(vista.config.tipo)) return;
    const anterior = this.editando();
    if (anterior) this.borrador.actualizar(anterior.id, { title: vista.title, config: vista.config, wide: vista.wide });
    else this.borrador.agregar(vista);
    this.editando.set(undefined);
  }
  cambiarPagina(delta: number): void {
    this.pagina.set(Math.min(this.totalPaginas(), Math.max(1, this.pagina() + delta)));
  }
  reintentar(): void {
    if (this.principal.error()) this.principal.reintentar();
    if (this.requiereReferencia() && this.referencia.error()) this.referencia.reintentar();
  }

  async exportar(): Promise<void> {
    const r = this.rango();
    if (this.bloqueado() || !r) return;
    const pendientes = this.graficas();
    const cuenta = this.cuentas().find(({ value }) => value === this.borrador.cuenta())?.label ?? '—';
    const tabla = this.borrador.incluirTabla();
    const movimientos = this.movimientos();
    const titulo = this.borrador.titulo().trim() || this.t('defaultTitle');
    const contexto = () =>
      JSON.stringify([
        this.store.user()?.id,
        this.store.organization()?.id,
        this.borrador.cuenta(),
        this.rango(),
        this.borrador.titulo(),
        this.graficasPermitidas(),
        this.borrador.incluirTabla(),
        this.puedeCompararPdf(),
        this.puedeDestacarPdf(),
        this.puedeDestacarCategoria(),
        document.documentElement.lang,
      ]);
    const alcance = contexto();
    const movimientosReferencia = this.movimientosReferencia();
    const rangoAnterior = this.anterior();
    const comparar = this.puedeCompararPdf();
    const destacar = this.puedeDestacarPdf();
    const destacarCategoria = this.puedeDestacarCategoria();
    const informe: InformePdfDelExplorador = {
      titulo,
      alcance: this.t('pdfScope'),
      periodo: { etiqueta: this.t('period'), inicio: r.start, fin: r.end },
      filtros: [[this.t('account'), cuenta]],
      movimientos,
      dinero: this.dinero,
      cuenta: this.cuentaDe,
      textos: {
        cantidad: this.i18n.t('reports.explorer.count', { count: movimientos.length }),
        fecha: this.i18n.t('dashboard.dimension.date'),
        descripcion: this.i18n.t('movements.column.description'),
        cuenta: this.t('account'),
        categoria: this.i18n.t('dashboard.dimension.category'),
        importe: this.i18n.t('movements.column.amount'),
        ingresos: this.i18n.t('dashboard.measure.income'),
        gastos: this.i18n.t('dashboard.measure.expense'),
        mensual: this.i18n.t('reports.explorer.pdf.monthly'),
        principalesCategorias: this.i18n.t('reports.explorer.pdf.categories'),
        sinDatos: this.i18n.t('reports.explorer.pdf.none'),
        sinCategoria: this.i18n.t('movements.fallback.noCategory'),
      },
    };
    this.aviso.set('');
    this.generando.set(true);
    try {
      const [pdf, { PALETA_DE_IMPRESION, pngParaInforme }] = await Promise.all([
        import('../detalle-del-explorador/pdf-del-explorador'),
        import('../../../../ui/chart/png-para-informe'),
      ]);
      const etiquetas = pdf.textosPdfCompuesto(document.documentElement.lang || 'es');
      const paleta = {
        ...PALETA_DE_IMPRESION,
        accent: '#007583',
        success: '#1B694F',
        danger: '#A42351',
        warn: '#945510',
        categorical: [...pdf.TINTAS_DEL_INFORME],
      };
      const capturas = [];
      for (const grafica of pendientes) {
        const rango = grafica.rango;
        if (!rango) throw new Error('Periodo sin datos');
        const datos = (grafica.fuente === 'base' ? movimientos : movimientosReferencia).filter(esEconomico);
        const opcion = construirVisual({
          config: grafica.config,
          movs: datos,
          entorno: crearEntorno(
            this.store,
            this.i18n,
            paleta,
            grafica.config.granularity ?? granularidadParaRango(rango.start, rango.end),
            grafica.titulo,
            { desde: rango.start, hasta: rango.end },
          ),
        });
        const captura = await pngParaInforme(opcion);
        if (this.ref.destroyed) return;
        const medida = grafica.config.measure;
        const claveMedida = medida ? 'dashboard.measure.' + medida : '';
        const etiquetaMedida = claveMedida ? this.i18n.t(claveMedida) : '';
        const hallazgo = destacar ? pdf.valorDestacadoDelPdf(opcion) : undefined;
        capturas.push({
          ...captura,
          titulo: grafica.titulo,
          periodo:
            (grafica.fuente === 'base' ? etiquetas.base : etiquetas.referencia) +
            ' | ' +
            rango.start +
            ' - ' +
            rango.end,
          nota: etiquetaMedida && etiquetaMedida !== claveMedida ? etiquetaMedida : undefined,
          hallazgo: hallazgo
            ? etiquetas.valorDestacado + ': ' + hallazgo.nombre + ' (' + hallazgo.valor + ').'
            : undefined,
        });
      }
      if (
        this.ref.destroyed ||
        !this.puedeExportar() ||
        !this.completos() ||
        this.cargando() ||
        this.error() ||
        alcance !== contexto() ||
        movimientos !== this.movimientos() ||
        (this.requiereReferencia() && movimientosReferencia !== this.movimientosReferencia())
      )
        return;
      const categoria = destacarCategoria
        ? pdf.mayorCategoriaDelPdf(movimientos, informe.textos.sinCategoria)
        : undefined;
      const blob = pdf.crearPdfCompuestoDelExplorador(informe, {
        graficas: capturas,
        incluirTabla: tabla,
        etiquetas,
        cifras: comparar ? pdf.cifrasDelPdf(movimientos) : undefined,
        anterior:
          comparar && rangoAnterior
            ? { inicio: rangoAnterior.start, fin: rangoAnterior.end, cifras: pdf.cifrasDelPdf(movimientosReferencia) }
            : undefined,
        hallazgos: categoria
          ? [etiquetas.mayorCategoria + ': ' + categoria.nombre + ' (' + informe.dinero(categoria.valor) + ').']
          : undefined,
      });
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'informe-finanzas-' + r.end + '.pdf';
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      if (!this.ref.destroyed) this.aviso.set(this.i18n.t('reports.explorer.pdf.error'));
    } finally {
      if (!this.ref.destroyed) this.generando.set(false);
    }
  }
}
