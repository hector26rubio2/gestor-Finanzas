import { addDaysToIso } from '@core/utils/dates';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, crearRecursoRemoto } from '@core/state';
import { cardDues, creditCards } from '@features/accounts/dominio/card-insights';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import {
  DIAS_DE_AGENDA,
  type EntradaDeAgenda,
  agendaProxima,
  fechaCorta,
  visualesDelResumen,
} from '../../resumen/resumen-visuales';

const ENTRADAS_VISIBLES = 5;

@Component({
  selector: 'fin-inicio-tableta-proximos',
  imports: [HlmButton, IconComponent, RouterLink, SkeletonComponent],
  host: { class: 'block min-w-0', 'data-slot': 'proximos-tableta', 'data-visual': 'agenda' },
  template: `
    <section class="grid h-full content-start gap-4 rounded-card bg-card p-5 shadow-card">
      <header class="flex flex-wrap items-start justify-between gap-x-2">
        <div class="min-w-0">
          <h2 class="text-base font-bold">{{ i18n.t('summary.agenda.title') }}</h2>
        </div>
        <a hlmBtn variant="ghost" size="sm" class="min-h-11 rounded-lg text-primary" routerLink="/calendar"
          >{{ i18n.t('summary.agenda.manage') }}<fin-icon name="next"
        /></a>
      </header>
      @if (cargando()) {
        <fin-skeleton tipo="lista" />
      } @else if (fallo()) {
        <div class="grid justify-items-start gap-2" role="alert">
          <p class="text-sm text-destructive">{{ i18n.t('summary.agenda.error') }}</p>
          <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="proyeccion.recargar()">
            {{ i18n.t('summary.retry') }}
          </button>
        </div>
      } @else if (visibles().length) {
        <ul class="grid gap-3.5">
          @for (entrada of visibles(); track clave(entrada)) {
            <li class="flex min-w-0 items-center gap-3">
              <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <fin-icon [name]="entrada.tipo === 'vencimiento' ? 'accounts' : 'calendar'" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-base font-medium">{{ titulo(entrada) }}</p>
                <p class="text-sm text-muted-foreground">{{ cuando(entrada) }}</p>
              </div>
              <b class="shrink-0 text-base tabular-nums">{{ importe(entrada) }}</b>
            </li>
          }
        </ul>
        @if (ocultas() > 0) {
          <p class="text-sm text-muted-foreground">{{ i18n.t('summary.agenda.more', { count: ocultas() }) }}</p>
        }
      } @else {
        <p class="text-base text-muted-foreground">{{ i18n.t('summary.agenda.empty', { days: dias }) }}</p>
      }
    </section>
  `,
})
export class InicioTabletaProximosComponent {
  protected readonly store = inject(AppStore);
  protected readonly i18n = inject(I18nService);
  private readonly caps = inject(CAPABILITIES);
  private readonly api = inject(FinanceApiClient);

  protected readonly dias = DIAS_DE_AGENDA;
  private readonly hoy = this.store.hoy();
  private readonly hasta = addDaysToIso(this.hoy, DIAS_DE_AGENDA);
  protected readonly proyeccion = crearRecursoRemoto({
    permiso: P.calendario.ver,
    cargar: () => this.api.projectedCalendar(this.hoy, this.hasta),
  });

  private readonly vencimientos = computed(() =>
    visualesDelResumen((permiso) => this.caps.allows(permiso)).tarjetas
      ? cardDues(creditCards(this.store.data().accounts), (tarjeta) => this.store.deudaDe(tarjeta), this.hoy)
      : [],
  );
  private readonly entradas = computed(() =>
    agendaProxima({
      ocurrencias: this.proyeccion.valor() ?? [],
      vencimientos: this.vencimientos(),
      hoy: this.hoy,
      hasta: this.hasta,
    }),
  );
  protected readonly visibles = computed(() => this.entradas().slice(0, ENTRADAS_VISIBLES));
  protected readonly ocultas = computed(() => Math.max(0, this.entradas().length - ENTRADAS_VISIBLES));
  protected readonly cargando = computed(() => ['inactivo', 'cargando'].includes(this.proyeccion.estado()));
  protected readonly fallo = computed(() => this.proyeccion.estado() === 'error');

  constructor() {
    this.proyeccion.solicitar();
  }

  protected clave(entrada: EntradaDeAgenda): string {
    const id = entrada.tipo === 'recurrente' ? entrada.ocurrencia.recurrence.id : entrada.pago.account.id;
    return `${entrada.tipo}:${entrada.fecha}:${id}`;
  }

  protected titulo(entrada: EntradaDeAgenda): string {
    return entrada.tipo === 'recurrente'
      ? entrada.ocurrencia.recurrence.name
      : this.i18n.t('calendar.agenda.cardDue', { name: entrada.pago.account.name });
  }

  protected cuando(entrada: EntradaDeAgenda): string {
    return entrada.fecha === this.hoy
      ? this.i18n.t('summary.agenda.today')
      : fechaCorta(entrada.fecha, this.store.preferences().locale);
  }

  protected importe(entrada: EntradaDeAgenda): string {
    if (entrada.tipo === 'vencimiento')
      return this.store.money(this.store.deudaDe(entrada.pago.account), entrada.pago.account.currency);
    return this.store.money(Number(entrada.ocurrencia.amount.amount), entrada.ocurrencia.amount.currency);
  }
}
