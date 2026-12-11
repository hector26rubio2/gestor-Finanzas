import { Component, inject, input, output } from '@angular/core';
import type { Person } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PeopleFachada } from '../people-fachada';

@Component({
  selector: 'fin-personas-lista-movil',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, EmptyStateComponent, IconComponent, SegmentedComponent],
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
      <ul class="divide-y divide-border overflow-hidden rounded-card bg-card px-1 shadow-card">
        @for (persona of fachada.personasVisibles(); track persona.id) {
          <li>
            <button
              type="button"
              data-slot="fila-de-persona"
              class="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              [class.bg-accent]="persona.id === seleccionadaId()"
              [attr.aria-current]="persona.id === seleccionadaId() ? 'true' : null"
              (click)="elegir.emit(persona)"
            >
              <fin-avatar [nombre]="persona.name" />
              <span class="grid min-w-0 flex-1 justify-items-start gap-0.5">
                <strong class="max-w-full truncate text-sm">{{ persona.name }}</strong>
                <span class="flex max-w-full items-center gap-2">
                  <small class="truncate text-xs text-muted-foreground">{{ fachada.relacionVisual(persona) }}</small>
                  @if (fachada.conEstado(persona.id) && fachada.estadoVisual(persona.id).tono !== 'aviso') {
                    <fin-chip-estado [tono]="fachada.estadoVisual(persona.id).tono">{{
                      fachada.estadoVisual(persona.id).texto
                    }}</fin-chip-estado>
                  }
                </span>
              </span>
              <strong class="shrink-0 text-sm tabular-nums">{{ fachada.importeVisual(persona) }}</strong>
              <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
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
export class PersonasListaMovilComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly seleccionadaId = input<string | null>(null);
  readonly elegir = output<Person>();
}
