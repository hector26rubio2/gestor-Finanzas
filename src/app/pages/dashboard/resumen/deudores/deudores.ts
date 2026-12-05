import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { AppStore, CAPABILITIES, type Person } from '@core/state';
import { sumBy } from '@core/utils';
import { PeopleStore } from '@features/people';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { quienMeDebe } from '../resumen-visuales';

const DEUDORES_VISIBLES = 5;

@Component({
  selector: 'fin-resumen-deudores',
  imports: [HlmButton, HlmCard, IconComponent, RouterLink, SkeletonComponent],
  templateUrl: './deudores.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenDeudoresComponent {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly personas = inject(PeopleStore);
  private readonly caps = inject(CAPABILITIES);

  readonly puedeVerPersonas = computed(() => this.caps.allows(P.personas.ver));
  private readonly deudores = computed(() => quienMeDebe(this.personas.personas()));
  readonly visibles = computed(() => this.deudores().slice(0, DEUDORES_VISIBLES));
  readonly ocultos = computed(() => Math.max(0, this.deudores().length - DEUDORES_VISIBLES));
  readonly total = computed(() => sumBy(this.deudores(), (persona) => persona.owed));

  constructor() {
    this.personas.solicitar();
  }

  importes(persona: Person): string {
    const base = persona.owed > 0 ? [this.store.money(persona.owed)] : [];
    const otras = (persona.otherCurrencies ?? [])
      .filter((otra) => otra.owed > 0)
      .map((otra) => this.store.money(otra.owed, otra.currency));
    return [...base, ...otras].join(' · ');
  }
}
