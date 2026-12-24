import { Component, computed, inject, input } from '@angular/core';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipEstadoComponent } from '@ui/chips';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-calendario-anio',
  imports: [ChipEstadoComponent, HlmAlertImports, HlmButton],
  host: { class: 'grid min-w-0 content-start gap-3', 'data-slot': 'calendario-anio' },
  template: `
    @if (fachada.falloElAnio()) {
      <div hlmAlert variant="destructive" role="alert" data-slot="error-del-anio">
        <h3 hlmAlertTitle>{{ fachada.i18n.t('calendar.year.loadFailed') }}</h3>
        <div hlmAlertDescription>
          <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="fachada.reintentarAnio()">
            {{ fachada.i18n.t('calendar.year.retry') }}
          </button>
        </div>
      </div>
    }
    <dl
      class="grid gap-4 rounded-card bg-card px-4 py-3 shadow-card"
      [class]="columnas() > 2 ? 'grid-cols-4' : 'grid-cols-2'"
      data-slot="cifras-del-anio"
    >
      @for (cifra of cifras(); track cifra.etiqueta) {
        <div class="@container min-w-0">
          <dt class="text-xs text-muted-foreground first-letter:uppercase">{{ cifra.etiqueta }}</dt>
          <dd
            class="text-[clamp(0.8rem,11cqi,1.25rem)] leading-snug font-bold whitespace-nowrap tabular-nums"
            [class]="cifra.clase"
          >
            {{ cifra.valor }}
          </dd>
        </div>
      }
    </dl>
    <div
      role="group"
      class="grid gap-3"
      [style.grid-template-columns]="'repeat(' + columnas() + ', minmax(0, 1fr))'"
      [attr.aria-label]="fachada.i18n.t('calendar.year.ariaLabel')"
    >
      @for (mes of meses(); track mes.value) {
        <button
          hlmBtn
          variant="ghost"
          data-slot="calendar-month"
          type="button"
          class="grid h-auto min-h-11 min-w-0 content-start gap-1.5 rounded-card border border-transparent bg-card p-4 text-start text-sm font-normal whitespace-normal text-foreground shadow-card hover:bg-accent/60 hover:text-foreground"
          [class.border-primary]="mes.actual"
          [attr.aria-current]="mes.actual ? 'date' : null"
          (click)="fachada.openCalendarMonth(mes.value)"
        >
          <span class="flex w-full items-center justify-between gap-2">
            <b class="text-base font-bold first-letter:uppercase">{{ mes.label }}</b>
            @if (mes.actual) {
              <fin-chip-estado tono="info">{{ fachada.i18n.t('calendar.year.current') }}</fin-chip-estado>
            }
          </span>
          @for (linea of mes.lineas; track linea.etiqueta) {
            <span class="flex w-full flex-wrap items-baseline justify-between gap-x-2">
              <span class="text-xs text-muted-foreground">{{ linea.etiqueta }}</span>
              <b class="text-xs tabular-nums" [class]="linea.clase">{{ linea.valor }}</b>
            </span>
            <span class="block h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span class="block h-full rounded-full" [class]="linea.barra" [style.width.%]="linea.porcentaje"></span>
            </span>
          }
          <span class="flex w-full flex-wrap items-baseline justify-between gap-x-2 text-xs">
            <span class="text-muted-foreground"
              >{{ mes.conteo ?? '—' }} {{ fachada.i18n.t('calendar.year.operationsLabel') }}</span
            >
            @if (mes.neto; as neto) {
              <b class="tabular-nums" [class]="neto.clase">{{ neto.valor }}</b>
            }
          </span>
        </button>
      }
    </div>
  `,
})
export class CalendarioAnioComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly columnas = input(4);

  protected readonly meses = computed(() => {
    const flujo = this.fachada.flujoDelAnio();
    const mayor = Math.max(1, ...(flujo ?? []).flatMap((mes) => [mes.income, mes.expense]));
    const mesActual = this.fachada.hoy().slice(0, 7);
    return this.fachada.calendarMonths().map((mes) => {
      const datos = flujo?.[mes.value];
      return {
        ...mes,
        conteo: this.fachada.conteoDelMes(mes.value),
        actual: mesActual === `${this.fachada.calendarYear()}-${String(mes.value + 1).padStart(2, '0')}`,
        lineas: datos
          ? [
              this.lineaDe('movements.kpi.summary.income', datos.income, datos.income, mayor, 'bg-success'),
              this.lineaDe('movements.kpi.summary.expense', -datos.expense, datos.expense, mayor, 'bg-destructive'),
            ]
          : [],
        neto: datos ? this.fachada.importeConSigno(datos.net) : null,
      };
    });
  });

  protected readonly cifras = computed(() => {
    const flujo = this.fachada.flujoDelAnio();
    const total = (campo: 'income' | 'expense' | 'net') => (flujo ?? []).reduce((suma, mes) => suma + mes[campo], 0);
    const importe = (valor: number) => (flujo ? this.fachada.importeConSigno(valor) : { valor: '—', clase: '' });
    const conteos = this.fachada.calendarMonths().map((mes) => this.fachada.conteoDelMes(mes.value));
    return [
      { etiqueta: this.fachada.i18n.t('movements.kpi.summary.income'), ...importe(total('income')) },
      { etiqueta: this.fachada.i18n.t('movements.kpi.summary.expense'), ...importe(-total('expense')) },
      { etiqueta: this.fachada.i18n.t('movements.kpi.summary.net'), ...importe(total('net')) },
      {
        etiqueta: this.fachada.i18n.t('calendar.year.operationsLabel'),
        valor: conteos.includes(null) ? '—' : String(conteos.reduce<number>((suma, n) => suma + (n ?? 0), 0)),
        clase: '',
      },
    ];
  });

  private lineaDe(clave: string, conSigno: number, magnitud: number, mayor: number, barra: string) {
    return {
      etiqueta: this.fachada.i18n.t(clave),
      ...this.fachada.importeConSigno(conSigno),
      barra,
      porcentaje: Math.min(100, Math.max(0, (magnitud / mayor) * 100)),
    };
  }
}
