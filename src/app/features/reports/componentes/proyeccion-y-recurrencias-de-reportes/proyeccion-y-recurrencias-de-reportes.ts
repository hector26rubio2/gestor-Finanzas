import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { AppStore } from '@core/state';
import { crearMovimientosDelPeriodo, type Rango } from '@shared/historia';
import { HlmButton } from '@spartan-ng/helm/button';
import { detectarSuscripciones, pronosticarGasto } from '../../dominio/prevision-y-suscripciones';
import { ReportsFachada } from '../../reports.fachada';

function ordinalDelMes(fecha: string): number {
  return Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7));
}

@Component({
  selector: 'fin-proyeccion-y-recurrencias-de-reportes',
  imports: [HlmButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './proyeccion-y-recurrencias-de-reportes.css',
  templateUrl: './proyeccion-y-recurrencias-de-reportes.html',
  host: { class: 'block min-w-0' },
})
export class ProyeccionYRecurrenciasDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  private readonly store = inject(AppStore);
  protected readonly puedeVerPrevision = computed(() => this.f.can(this.f.P.reportes.comparativo.ver));
  protected readonly puedeVerSuscripciones = computed(
    () => this.f.can(this.f.P.reportes.hallazgos.ver) && this.f.can(this.f.P.movimientos.ver),
  );
  private readonly coberturaDeReportes = computed(
    () => this.f.coberturaCompleta() && !this.f.cargando() && !this.f.parcial() && !this.f.errorDeCarga(),
  );
  protected readonly rangoDelMes = computed<Rango>(() => {
    const hoy = this.store.hoy();
    return { start: hoy.slice(0, 7) + '-01', end: hoy };
  });
  protected readonly rangoDeSuscripciones = this.f.rangoDelReporte;
  protected readonly rangoCorto = computed(() => {
    const { start, end } = this.rangoDeSuscripciones();
    return ordinalDelMes(end) - ordinalDelMes(start) < 2;
  });
  private readonly rangoSeleccionadoIncluyeEsteMes = computed(() => {
    const reporte = this.f.rangoDelReporte();
    const mes = this.rangoDelMes();
    return reporte.start <= mes.start && reporte.end >= mes.end;
  });
  private readonly mesSolicitado = linkedSignal({
    source: () => [this.store.user()?.id, this.store.organization()?.id, this.rangoDelMes().start],
    computation: () => false,
  });
  private readonly permisoParaConsultarMes = computed(
    () => this.puedeVerPrevision() && !this.f.cifrasOcultas() && this.store.remoteState() === 'ready',
  );
  private readonly rangoIndependiente = computed<Rango | null>(() =>
    this.permisoParaConsultarMes() && this.mesSolicitado() && !this.rangoSeleccionadoIncluyeEsteMes()
      ? this.rangoDelMes()
      : null,
  );
  private readonly mesIndependiente = crearMovimientosDelPeriodo(this.rangoIndependiente);

  protected readonly estadoDePrevision = computed(() => {
    if (!this.puedeVerPrevision() || this.f.cifrasOcultas()) return null;
    if (!this.rangoSeleccionadoIncluyeEsteMes() && !this.mesSolicitado()) return 'sinSolicitar';
    if (this.store.remoteState() !== 'ready') return 'cargando';
    const cargando = this.rangoSeleccionadoIncluyeEsteMes() ? this.f.cargando() : this.mesIndependiente.cargando();
    return cargando ? 'cargando' : 'consultada';
  });

  protected readonly prevision = computed(() => {
    if (this.estadoDePrevision() !== 'consultada') return null;
    const desdeReporte = this.rangoSeleccionadoIncluyeEsteMes();
    const completa = desdeReporte
      ? this.coberturaDeReportes()
      : this.mesIndependiente.completos() && !this.mesIndependiente.error();
    const rango = this.rangoDelMes();
    const movimientos = completa ? (desdeReporte ? this.f.reportMovements() : this.mesIndependiente.movimientos()) : [];
    return pronosticarGasto(movimientos, rango, rango.end, completa);
  });

  protected readonly suscripciones = computed(() =>
    this.puedeVerSuscripciones() && this.coberturaDeReportes() && !this.f.cifrasOcultas()
      ? this.detectarSuscripcionesDelPeriodo()
      : null,
  );

  protected cargarEsteMes(): void {
    if (!this.permisoParaConsultarMes()) return;
    if (this.rangoSeleccionadoIncluyeEsteMes()) {
      this.f.reintentar();
    } else if (this.mesSolicitado()) {
      this.mesIndependiente.reintentar();
    } else {
      this.mesSolicitado.set(true);
    }
  }

  private detectarSuscripcionesDelPeriodo() {
    const movimientos = this.f.reportMovements();
    const porId = new Map(movimientos.map((m) => [m.id, m]));
    const categorias = new Map((this.f.reportApiMovements() ?? []).map((m) => [m.id, m.links['category']]));
    const resultado = detectarSuscripciones(movimientos, this.f.rangoDelReporte(), {
      categoriaDe: (m) => categorias.get(m.id) ?? m.category,
      descripcionGenerica: this.f.i18n.t('movements.fallback.noDescription'),
    });
    const conImporte = (filas: typeof resultado.confirmadas) =>
      filas.map((fila) => {
        const movimiento = porId.get(fila.ultimoMovimientoId);
        const monto = Math.abs(movimiento?.originalAmount ?? NaN);
        const moneda = movimiento?.originalCurrency?.trim().toUpperCase() ?? '';
        const ultimoImporte =
          /^[A-Z]{3}$/.test(moneda) && Number.isFinite(monto) && monto > 0 ? this.store.money(monto, moneda) : null;
        return { ...fila, ultimoImporte };
      });

    return { confirmadas: conImporte(resultado.confirmadas), candidatas: conImporte(resultado.candidatas) };
  }
}
