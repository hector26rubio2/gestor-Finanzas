import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, isDevMode, signal } from '@angular/core';
import { fromMinor } from '@core/utils/money';
import { ChipEstadoComponent, type TonoDeEstado } from '@ui/chips';
import { CalendarFachada } from '../../calendar.fachada';
import { resumirPago, type AplicacionConfirmada, type EstadoRealDePago } from '../../dominio/pagos-confirmados';

const HOY_DE_PRUEBA = '2026-11-14';
const CASOS = [
  { dia: '09', titulo: 'Préstamo de ejemplo', monto: 180000, pago: 0, fechaPago: '' },
  { dia: '10', titulo: 'Tarjeta de ejemplo', monto: 300000, pago: 140000, fechaPago: '2026-11-08' },
  { dia: '11', titulo: 'Internet de ejemplo', monto: 85000, pago: 85000, fechaPago: '2026-11-09' },
  { dia: '12', titulo: 'Cuota de ejemplo', monto: 210000, pago: 210000, fechaPago: '2026-11-14' },
  { dia: '16', titulo: 'Seguro de ejemplo', monto: 125000, pago: 0, fechaPago: '' },
] as const;

const ESTADOS: Record<EstadoRealDePago, { texto: string; tono: TonoDeEstado }> = {
  pendiente: { texto: 'Pendiente', tono: 'aviso' },
  vencido: { texto: 'Vencido', tono: 'peligro' },
  parcial: { texto: 'Pago parcial', tono: 'aviso' },
  pagado: { texto: 'Pagado', tono: 'exito' },
  'pagado-con-demora': { texto: 'Pagado con demora', tono: 'aviso' },
  'sin-confirmar': { texto: 'Sin confirmar', tono: 'neutro' },
};

@Component({
  selector: 'app-vista-previa-pagos',
  imports: [ChipEstadoComponent],
  templateUrl: './vista-previa-pagos.html',
})
export class VistaPreviaPagosComponent {
  protected readonly fachada = inject(CalendarFachada);
  private readonly ubicacion = inject(DOCUMENT).defaultView?.location;
  protected readonly activa =
    isDevMode() &&
    ['localhost', '127.0.0.1'].includes(this.ubicacion?.hostname ?? '') &&
    new URLSearchParams(this.ubicacion?.search).get('revisionPagos') === '1';
  protected readonly casos = CASOS;
  protected readonly hoy = HOY_DE_PRUEBA;
  protected readonly verPago = signal(false);
  protected readonly estados = ESTADOS;
  protected fechaDe(dia: string): string {
    return '2026-11-' + dia;
  }
  protected elegir(dia: string): void {
    this.verPago.set(false);
    this.fachada.irAFecha(this.fechaDe(dia));
  }
  protected dinero(importe: number): string {
    return this.fachada.dinero(fromMinor(importe, 'COP'), 'COP');
  }
  protected readonly muestra = computed(() => {
    const caso = CASOS.find((item) => this.fechaDe(item.dia) === this.fachada.fechaElegida());
    if (!caso) return null;
    const vencimiento = { id: caso.dia, venceEl: this.fechaDe(caso.dia), importeMenor: caso.monto, moneda: 'COP' };
    const pagos: AplicacionConfirmada[] = caso.pago
      ? [
          {
            vencimientoId: caso.dia,
            movimientoId: 'ejemplo-' + caso.dia,
            pagadoEl: caso.fechaPago,
            moneda: 'COP',
            importeMenor: caso.pago,
            confirmada: true,
          },
        ]
      : [];
    return { caso, vencimiento, ...resumirPago(vencimiento, pagos, HOY_DE_PRUEBA) };
  });
}
