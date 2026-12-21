import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, input, output } from '@angular/core';
import type { Person } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state';
import { SegmentedComponent } from '@ui/segmented';
import { PeopleFachada } from '../../../people.fachada';

@Component({
  selector: 'app-personas-tableta-lista',
  imports: [HlmTooltip, AvatarInicialesComponent, ChipEstadoComponent, EmptyStateComponent, SegmentedComponent],
  host: { class: 'grid min-w-0 gap-3', 'data-slot': 'lista-de-personas' },
  template: `
    <fin-segmented
      class="block"
      estilo="acento"
      [anchoCompleto]="true"
      [value]="fachada.vista()"
      [options]="fachada.opcionesDeVista()"
      [ariaLabel]="fachada.i18n.t('people.table.title')"
      (valueChange)="fachada.cambiarVista($event)"
    />
    @if (fachada.personasVisibles().length) {
      <ul class="divide-y divide-border overflow-hidden rounded-card bg-card shadow-card">
        @for (persona of fachada.personasVisibles(); track persona.id) {
          <li>
            <button
              type="button"
              data-slot="fila-de-persona"
              class="grid min-h-16 w-full items-center gap-x-3 px-4 py-2 text-start transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              [class]="ancha() ? 'grid-cols-[2.5rem_minmax(0,1fr)_auto_8rem]' : 'grid-cols-[2.5rem_minmax(0,1fr)_auto]'"
              [class.bg-accent]="persona.id === seleccionadaId()"
              [attr.aria-pressed]="persona.id === seleccionadaId()"
              (click)="elegir.emit(persona)"
            >
              <fin-avatar [nombre]="persona.name" />
              <span class="grid min-w-0">
                <span
                  class="whitespace-normal [overflow-wrap:anywhere] text-base font-semibold"
                  [hlmTooltip]="persona.name"
                  >{{ persona.name }}</span
                >
                <span class="whitespace-normal [overflow-wrap:anywhere] text-sm text-muted-foreground">{{
                  fachada.tipoVisual(persona) + ' · ' + fachada.subtituloVisual(persona)
                }}</span>
              </span>
              @if (ancha()) {
                <span class="justify-self-end">
                  @if (fachada.conEstado(persona.id)) {
                    <fin-chip-estado [tono]="fachada.estadoVisual(persona.id).tono">{{
                      fachada.estadoVisual(persona.id).texto
                    }}</fin-chip-estado>
                  }
                </span>
              }
              <span
                class="text-end text-base font-bold [overflow-wrap:anywhere] tabular-nums"
                [class.text-muted-foreground]="fachada.sinSaldo(persona)"
                >{{ fachada.importeVisual(persona) }}</span
              >
            </button>
          </li>
        }
      </ul>
    } @else {
      <div class="rounded-card bg-card shadow-card">
        <fin-empty icon="people" [title]="fachada.i18n.t('people.noData')" [detail]="''" />
      </div>
    }
  `,
})
export class PersonasTabletaListaComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly seleccionadaId = input<string | null>(null);
  readonly ancha = input(false);
  readonly elegir = output<Person>();
}
