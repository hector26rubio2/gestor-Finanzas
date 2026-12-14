import { computed, inject } from '@angular/core';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, type Person } from '@core/state';
import { sumBy } from '@core/utils';
import { PeopleStore } from '@features/people';
import { quienMeDebe } from './resumen-visuales';

export class DeudoresDelResumen {
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly personas = inject(PeopleStore);

  readonly puedeVerPersonas = computed(() => this.caps.allows(P.personas.ver));
  readonly lista = computed(() => quienMeDebe(this.personas.personas()));
  readonly total = computed(() => sumBy(this.lista(), (persona) => persona.owed));
  readonly cargando = this.personas.cargando;
  readonly fallo = computed(() => this.personas.estado() === 'error');

  solicitar(): void {
    this.personas.solicitar();
  }

  recargar(): void {
    this.personas.recargar();
  }

  importes(persona: Person): string {
    const base = persona.owed > 0 ? [this.store.money(persona.owed)] : [];
    const otras = (persona.otherCurrencies ?? [])
      .filter((otra) => otra.owed > 0)
      .map((otra) => this.store.money(otra.owed, otra.currency));
    return [...base, ...otras].join(' · ');
  }
}
