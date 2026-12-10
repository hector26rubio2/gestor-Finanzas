import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { PeopleFachada } from '../people-fachada';
import { PersonaHistorialComponent } from './historial-de-persona';

@Component({
  selector: 'fin-persona-ficha',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, HlmButton, IconComponent, PersonaHistorialComponent],
  host: { class: 'grid min-w-0 gap-3', 'data-slot': 'ficha-de-persona' },
  template: `
    @if (fachada.personaElegida(); as persona) {
      <header class="flex items-center gap-3 rounded-card border border-border bg-card p-3.5 shadow-card">
        <fin-avatar [nombre]="persona.name" tamano="lg" />
        <div class="grid min-w-0 flex-1 justify-items-start gap-0.5">
          <h3 class="max-w-full text-base font-bold [overflow-wrap:anywhere]">{{ persona.name }}</h3>
          <small class="max-w-full truncate text-xs text-muted-foreground">{{
            persona.relationship ||
              fachada.i18n.t(persona.kind === 'institution' ? 'people.kind.institution' : 'people.kind.person')
          }}</small>
          @if (fachada.conEstado(persona.id)) {
            <fin-chip-estado [tono]="fachada.estadoVisual(persona.id).tono">{{
              fachada.estadoVisual(persona.id).texto
            }}</fin-chip-estado>
          }
        </div>
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 shrink-0 gap-1.5"
          data-slot="editar-persona"
          (click)="fachada.editar(persona.id)"
        >
          <fin-icon name="next" />{{ fachada.i18n.t('table.rowDetail.show') }}
        </button>
      </header>
      <dl
        class="grid grid-cols-3 compacto:grid-cols-2 compacto:[&>div:last-child]:col-span-2 gap-2 text-center [&_dd]:[overflow-wrap:anywhere]"
      >
        <div class="rounded-card border border-border bg-card p-2.5 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
          <dd class="text-sm font-bold text-success tabular-nums">{{ fachada.store.money(persona.owed) }}</dd>
        </div>
        <div class="rounded-card border border-border bg-card p-2.5 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
          <dd class="text-sm font-bold text-destructive tabular-nums">{{ fachada.store.money(persona.owing) }}</dd>
        </div>
        <div class="rounded-card border border-border bg-card p-2.5 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.summary.net') }}</dt>
          <dd class="text-sm font-bold tabular-nums">{{ fachada.store.money(persona.owed - persona.owing) }}</dd>
        </div>
      </dl>
      @if (conHistorial()) {
        <h4 class="text-sm font-bold">{{ fachada.i18n.t('people.ficha.debts') }}</h4>
        <fin-persona-historial />
      }
    } @else {
      <p
        data-slot="ficha-vacia"
        class="rounded-card border border-border bg-card p-6 text-center text-sm text-muted-foreground shadow-card"
      >
        {{ fachada.i18n.t('people.ficha.empty') }}
      </p>
    }
  `,
})
export class PersonaFichaComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly conHistorial = input(true);
}
