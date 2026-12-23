import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, linkedSignal } from '@angular/core';
import { CompromisosListaComponent } from '@shared/compromisos';
import { SegmentedComponent } from '@ui/segmented';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../../calendar.fachada';
import { ObligacionesDeCalendarioComponent } from '../../../componentes/obligaciones-de-calendario/obligaciones-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../../../componentes/recurrentes-de-calendario/recurrentes-de-calendario';

@Component({
  selector: 'app-calendario-tableta-agenda',
  imports: [
    HlmTooltip,
    CompromisosListaComponent,
    ObligacionesDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    SegmentedComponent,
    ZonaDeCargaComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-4', 'data-slot': 'calendario-tableta-agenda' },
  template: `
    <fin-segmented
      [value]="panel()"
      (valueChange)="panel.set($event)"
      [options]="fachada.opcionesDelPanel()"
      [ariaLabel]="fachada.i18n.t('calendar.panel.tabs')"
      estilo="acento"
    />
    @if (panel() === 'recurrentes') {
      <app-recurrentes-de-calendario />
    } @else {
      <section class="grid gap-2" data-slot="dia-elegido" [attr.aria-label]="fachada.tituloDelDiaElegido()">
        <h2 class="text-lg font-bold first-letter:uppercase">{{ fachada.tituloDelDiaElegido() }}</h2>
        @if (fachada.compromisosDelDiaElegido().length) {
          <div class="grid gap-1" data-slot="compromisos-del-dia">
            <h3 class="m-0 text-base font-semibold">{{ fachada.i18n.t('compromisos.dia.titulo') }}</h3>
            <fin-compromisos-lista
              [items]="fachada.compromisosDelDiaElegido()"
              [mostrarFecha]="false"
              [etiqueta]="fachada.i18n.t('compromisos.dia.titulo')"
              (abrir)="fachada.inspeccionarCompromiso($event.compromiso)"
            />
          </div>
        }
        @if (!fachada.movimientosDelDiaElegido().length && !fachada.compromisosDelDiaElegido().length) {
          <p class="py-3 text-base text-muted-foreground" data-slot="dia-sin-movimientos">
            {{ fachada.i18n.t('calendar.panel.empty') }}
          </p>
        } @else {
          <dl
            [class]="fachada.horizontal() ? '[&>div]:grid-cols-[auto_minmax(0,1fr)] [&_dd]:text-end' : 'grid-cols-3'"
            class="grid gap-2 [&>div]:gap-2 rounded-xl bg-muted/60 p-3"
            data-slot="resumen-del-dia"
          >
            <div class="grid">
              <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('movements.kpi.summary.income') }}</dt>
              <dd
                class="m-0 [overflow-wrap:anywhere] text-base font-bold text-[color:color-mix(in_oklab,var(--success)_40%,var(--text))] tabular-nums"
              >
                {{ fachada.dinero(fachada.resumenDelDiaElegido().ingresos) }}
              </dd>
            </div>
            <div class="grid">
              <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('movements.kpi.summary.expense') }}</dt>
              <dd
                class="m-0 [overflow-wrap:anywhere] text-base font-bold text-[color:color-mix(in_oklab,var(--danger)_40%,var(--text))] tabular-nums"
              >
                {{ fachada.dinero(fachada.resumenDelDiaElegido().gastos) }}
              </dd>
            </div>
            <div class="grid">
              <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('movements.kpi.summary.net') }}</dt>
              <dd class="m-0 [overflow-wrap:anywhere] text-base font-bold tabular-nums">
                {{ fachada.dinero(fachada.resumenDelDiaElegido().neto) }}
              </dd>
            </div>
          </dl>
          <ul class="divide-y divide-border" data-slot="movimientos-del-dia">
            @for (m of fachada.movimientosDelDiaElegido(); track m.id) {
              <li>
                <button
                  type="button"
                  class="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-2 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  (click)="fachada.abrirMovimiento(fachada.fechaElegida(), m.id)"
                >
                  <span class="grid min-w-0">
                    <span class="[overflow-wrap:anywhere] text-base font-semibold" [hlmTooltip]="m.description">{{
                      m.description
                    }}</span>
                    <span class="[overflow-wrap:anywhere] text-sm text-muted-foreground">{{ m.category }}</span>
                  </span>
                  <span
                    class="text-base font-bold whitespace-nowrap tabular-nums"
                    [class]="fachada.montoDelDia(m).clase"
                    >{{ fachada.montoDelDia(m).texto }}</span
                  >
                </button>
              </li>
            }
          </ul>
        }
      </section>
      <fin-zona-de-carga
        tipo="lista"
        [filas]="4"
        [cargando]="fachada.cargandoAgenda()"
        [hayDatos]="fachada.hayAgenda()"
        [vacioEnContenido]="true"
      >
        @if (fachada.hayPendientes()) {
          <app-obligaciones-de-calendario
            tour="calendario-pendientes"
            [plegable]="true"
            [titulo]="fachada.i18n.t('calendar.agenda.pending')"
            [entradas]="fachada.agendaPendiente()"
            [limite]="4"
          />
        }
        <app-obligaciones-de-calendario
          tour="calendario-proximos"
          [plegable]="true"
          testidMas="proximos-mas"
          [titulo]="fachada.i18n.t('calendar.agenda.title')"
          [entradas]="fachada.agendaProxima()"
          [limite]="5"
          [textoVacio]="fachada.hayProximos() ? '' : fachada.i18n.t('calendar.agenda.empty')"
        />
      </fin-zona-de-carga>
    }
  `,
})
export class CalendarioTabletaAgendaComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly panel = linkedSignal({ source: this.fachada.fechaElegida, computation: () => 'agenda' });
}
