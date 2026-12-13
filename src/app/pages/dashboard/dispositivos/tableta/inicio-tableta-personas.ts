import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { AppStore, CAPABILITIES, type Person } from '@core/state';
import { sumBy } from '@core/utils';
import { PeopleStore } from '@features/people';
import { AvatarInicialesComponent } from '@ui/avatar';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { quienMeDebe } from '../../resumen/resumen-visuales';

const DEUDORES_VISIBLES = 4;

@Component({
  selector: 'fin-inicio-tableta-personas',
  imports: [AvatarInicialesComponent, HlmButton, IconComponent, RouterLink, SkeletonComponent],
  host: { class: 'block min-w-0', 'data-slot': 'personas-tableta', 'data-visual': 'deudores' },
  template: `
    <section class="grid h-full content-start gap-4 rounded-card bg-card p-5 shadow-card">
      <header class="flex flex-wrap items-start justify-between gap-x-2">
        <div class="min-w-0">
          <h2 class="text-base font-bold">{{ i18n.t('summary.debtors.title') }}</h2>
          @if (visibles().length) {
            <p class="text-sm text-muted-foreground tabular-nums">
              {{ i18n.t('summary.debtors.total', { amount: store.money(total()) }) }}
            </p>
          }
        </div>
        @if (puedeVerPersonas()) {
          <a hlmBtn variant="ghost" size="sm" class="min-h-11 rounded-lg text-primary" routerLink="/people"
            >{{ i18n.t('summary.debtors.manage') }}<fin-icon name="next"
          /></a>
        }
      </header>
      @if (personas.cargando()) {
        <fin-skeleton tipo="lista" />
      } @else if (personas.estado() === 'error') {
        <div class="grid justify-items-start gap-2" role="alert">
          <p class="text-sm text-destructive">{{ i18n.t('summary.debtors.error') }}</p>
          <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="personas.recargar()">
            {{ i18n.t('summary.retry') }}
          </button>
        </div>
      } @else if (visibles().length) {
        <ul class="grid gap-3.5">
          @for (persona of visibles(); track persona.id) {
            <li class="flex min-w-0 items-center gap-3">
              <fin-avatar [nombre]="persona.name" />
              <span class="min-w-0 flex-1 truncate text-base font-medium">{{ persona.name }}</span>
              <b class="shrink-0 text-base tabular-nums">{{ importes(persona) }}</b>
            </li>
          }
        </ul>
        @if (ocultos() > 0) {
          <p class="text-sm text-muted-foreground">{{ i18n.t('summary.debtors.more', { count: ocultos() }) }}</p>
        }
      } @else {
        <p class="text-base text-muted-foreground">{{ i18n.t('summary.debtors.empty') }}</p>
      }
    </section>
  `,
})
export class InicioTabletaPersonasComponent {
  protected readonly store = inject(AppStore);
  protected readonly i18n = inject(I18nService);
  protected readonly personas = inject(PeopleStore);
  private readonly caps = inject(CAPABILITIES);

  protected readonly puedeVerPersonas = computed(() => this.caps.allows(P.personas.ver));
  private readonly deudores = computed(() => quienMeDebe(this.personas.personas()));
  protected readonly visibles = computed(() => this.deudores().slice(0, DEUDORES_VISIBLES));
  protected readonly ocultos = computed(() => Math.max(0, this.deudores().length - DEUDORES_VISIBLES));
  protected readonly total = computed(() => sumBy(this.deudores(), (persona) => persona.owed));

  constructor() {
    this.personas.solicitar();
  }

  protected importes(persona: Person): string {
    const base = persona.owed > 0 ? [this.store.money(persona.owed)] : [];
    const otras = (persona.otherCurrencies ?? [])
      .filter((otra) => otra.owed > 0)
      .map((otra) => this.store.money(otra.owed, otra.currency));
    return [...base, ...otras].join(' · ');
  }
}
