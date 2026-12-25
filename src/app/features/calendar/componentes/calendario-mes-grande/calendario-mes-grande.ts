import { Component, computed, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../calendar.fachada';
import { cifraDeCelda, resumenDelDia, sinSemanasAjenas } from '../../dominio/resumen-del-dia';

@Component({
  selector: 'app-calendario-mes-grande',
  imports: [HlmButton, HlmTooltip, IconComponent, ZonaDeCargaComponent],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col p-3', 'data-slot': 'calendario-mes-grande' },
  template: `
    <div class="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5 pb-2" aria-hidden="true">
      @for (dia of fachada.week(); track dia) {
        <b class="text-center text-xs font-semibold text-muted-foreground">{{ dia }}</b>
      }
    </div>
    <fin-zona-de-carga class="flex flex-[1_0_auto] flex-col" [cargando]="fachada.cargandoRango()" [hayDatos]="true">
      <div
        class="grid flex-1 grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5"
        [style.grid-template-rows]="filas()"
        data-slot="rejilla-del-mes"
      >
        @for (celda of celdas(); track celda.dia.iso) {
          <button
            hlmBtn
            variant="ghost"
            type="button"
            data-tour="calendario-dia"
            data-slot="calendar-day"
            class="@container flex h-auto min-h-20 min-w-0 flex-col items-stretch justify-start gap-0.5 overflow-hidden rounded-xl border border-border p-1.5 text-start font-normal whitespace-normal text-foreground hover:bg-accent/60 hover:text-foreground"
            [class.ring-1]="celda.elegido"
            [class.ring-primary]="celda.elegido"
            [class.border-primary]="celda.elegido"
            [class.bg-muted]="!celda.dia.current && !celda.elegido"
            [class.text-muted-foreground]="!celda.dia.current"
            [attr.aria-pressed]="celda.elegido"
            [attr.aria-current]="celda.dia.iso === fachada.hoy() ? 'date' : null"
            [hlmTooltip]="celda.saldo"
            (click)="fachada.elegirDia(celda.dia.iso)"
          >
            <span class="flex w-full items-center justify-between gap-1">
              <b
                class="grid h-5 min-w-5 place-items-center rounded-full text-xs"
                [class]="
                  celda.dia.iso === fachada.hoy()
                    ? 'bg-primary px-1 font-bold text-primary-foreground'
                    : celda.resumen.cantidad
                      ? 'font-bold'
                      : 'font-medium'
                "
                aria-hidden="true"
                >{{ celda.dia.day }}</b
              >
              @if (celda.recurrente || celda.tarjetas.length) {
                <span class="flex gap-0.5 @max-[3.5rem]:hidden" aria-hidden="true">
                  @if (celda.recurrente) {
                    <fin-icon name="repeat" class="text-primary [--icon-size:12px]" />
                  }
                  @if (celda.tarjetas.length) {
                    <fin-icon name="accounts" class="text-warning [--icon-size:12px]" />
                  }
                </span>
              }
            </span>
            <span class="sr-only">{{ celda.descripcion }}</span>
            @for (fecha of celda.tarjetas; track fecha.tarjetaId + fecha.tipo) {
              <span
                data-slot="calendar-card-mark"
                class="block text-xs leading-4 font-semibold wrap-anywhere whitespace-normal text-warning"
                aria-hidden="true"
                [hlmTooltip]="fachada.etiquetaDeTarjeta(fecha)"
                >{{ fachada.etiquetaCortaDeTarjeta(fecha) }}</span
              >
            }
            @for (item of celda.obligaciones; track item.id) {
              <span
                data-slot="calendar-obligation-mark"
                class="block text-xs leading-4 font-semibold wrap-anywhere whitespace-normal"
                [class]="item.tono === 'peligro' ? 'text-destructive' : 'text-primary'"
                [hlmTooltip]="item.titulo + ' · ' + item.estado"
                >{{ item.titulo }}</span
              >
            }
            @for (importe of celda.importes; track importe.slot) {
              <span
                [attr.data-slot]="importe.slot"
                class="block text-xs leading-4 font-bold whitespace-nowrap tabular-nums"
                [class]="importe.clase"
              >
                <span class="block @max-[5rem]:hidden">{{ importe.completo }}</span>
                <span class="hidden @max-[5rem]:block" aria-hidden="true">{{ importe.corto }}</span>
              </span>
            }
            @if (conDescripciones() && celda.nombres) {
              <span class="block truncate text-xs leading-4 text-muted-foreground" data-slot="calendar-movement">{{
                celda.nombres
              }}</span>
            }
          </button>
        }
      </div>
    </fin-zona-de-carga>
    <ul class="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 pt-3 text-xs" data-slot="leyenda-del-calendario">
      @for (marca of leyenda(); track marca.texto) {
        <li class="flex items-center gap-1.5">
          <i class="size-2 rounded-full" [class]="marca.color" aria-hidden="true"></i>{{ marca.texto }}
        </li>
      }
    </ul>
  `,
})
export class CalendarioMesGrandeComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly conDescripciones = input(false);

  protected readonly celdas = computed(() =>
    sinSemanasAjenas(this.fachada.visibleCalendarDays()).map((dia) => {
      const movimientos = this.fachada.movimientosDe(dia.iso);
      const resumen = resumenDelDia(movimientos);
      const tarjetas = this.fachada.tarjetasDelDia(dia.iso);
      const compromisos = this.fachada.compromisosDe(dia.iso);
      const saldo = this.fachada.saldoProyectado(dia.iso);
      return {
        dia,
        resumen,
        tarjetas,
        elegido: dia.iso === this.fachada.fechaElegida(),
        recurrente:
          compromisos.some((item) => item.compromiso.tipo === 'recurrente') ||
          movimientos.some((movimiento) => movimiento.recurrenceId),
        obligaciones: compromisos.filter(
          ({ compromiso }) =>
            compromiso.tipo === 'cuota-obligacion' ||
            (compromiso.tipo === 'recurrente' && compromiso.estado !== 'pagado'),
        ),
        importes: this.importesDe(resumen.ingresos, resumen.gastos),
        nombres: movimientos.map((movimiento) => movimiento.description).join(' · '),
        saldo:
          saldo === null
            ? null
            : this.fachada.i18n.t('calendar.balance.projected', { amount: this.fachada.dinero(saldo) }),
        descripcion: [
          this.fachada.i18n.t('calendar.day.ariaLabel', { label: dia.label, count: resumen.cantidad }),
          ...tarjetas.map((fecha) => this.fachada.etiquetaDeTarjeta(fecha)),
        ].join('. '),
      };
    }),
  );
  protected readonly filas = computed(() => `repeat(${this.celdas().length / 7}, minmax(min-content, 1fr))`);
  protected readonly leyenda = computed(() => [
    { color: 'bg-success', texto: this.fachada.i18n.t('movements.kpi.summary.income') },
    { color: 'bg-destructive', texto: this.fachada.i18n.t('movements.kpi.summary.expense') },
    { color: 'bg-warning', texto: this.fachada.i18n.t('calendar.legend.cards') },
    { color: 'bg-primary', texto: this.fachada.i18n.t('calendar.recurring.title') },
  ]);

  private importesDe(ingresos: number, gastos: number) {
    return [
      { slot: 'importe-ingresos', valor: ingresos },
      { slot: 'importe-gastos', valor: -gastos },
    ]
      .filter((importe) => importe.valor)
      .map(({ slot, valor }) => {
        const entra = valor > 0;
        const signo = entra ? '+' : '−';
        return {
          slot,
          clase: entra ? 'text-success' : 'text-destructive',
          completo: signo + this.fachada.dinero(Math.abs(valor)),
          corto: signo + cifraDeCelda(valor),
        };
      });
  }
}
