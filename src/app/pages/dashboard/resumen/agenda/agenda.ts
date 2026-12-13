import { addDaysToIso } from '@core/utils/dates';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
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
} from '../resumen-visuales';

const ENTRADAS_VISIBLES = 6;

@Component({
  selector: 'fin-resumen-agenda',
  imports: [HlmButton, HlmCard, IconComponent, RouterLink, SkeletonComponent],
  templateUrl: './agenda.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenAgendaComponent {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  private readonly caps = inject(CAPABILITIES);
  private readonly api = inject(FinanceApiClient);

  readonly dias = DIAS_DE_AGENDA;
  private readonly hoy = this.store.hoy();
  private readonly hasta = addDaysToIso(this.hoy, DIAS_DE_AGENDA);
  readonly proyeccion = crearRecursoRemoto({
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
  readonly visibles = computed(() => this.entradas().slice(0, ENTRADAS_VISIBLES));
  readonly ocultas = computed(() => Math.max(0, this.entradas().length - ENTRADAS_VISIBLES));
  readonly cargando = computed(() => ['inactivo', 'cargando'].includes(this.proyeccion.estado()));
  readonly fallo = computed(() => this.proyeccion.estado() === 'error');

  constructor() {
    this.proyeccion.solicitar();
  }

  clave(entrada: EntradaDeAgenda): string {
    const id = entrada.tipo === 'recurrente' ? entrada.ocurrencia.recurrence.id : entrada.pago.account.id;
    return `${entrada.tipo}:${entrada.fecha}:${id}`;
  }

  titulo(entrada: EntradaDeAgenda): string {
    return entrada.tipo === 'recurrente'
      ? entrada.ocurrencia.recurrence.name
      : this.i18n.t('calendar.agenda.cardDue', { name: entrada.pago.account.name });
  }

  cuando(entrada: EntradaDeAgenda): string {
    return entrada.fecha === this.hoy
      ? this.i18n.t('summary.agenda.today')
      : fechaCorta(entrada.fecha, this.store.preferences().locale);
  }

  importe(entrada: EntradaDeAgenda): string {
    if (entrada.tipo === 'vencimiento')
      return this.store.money(this.store.deudaDe(entrada.pago.account), entrada.pago.account.currency);
    return this.store.money(Number(entrada.ocurrencia.amount.amount), entrada.ocurrencia.amount.currency);
  }
}
