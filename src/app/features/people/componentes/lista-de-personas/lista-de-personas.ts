import { Component, computed, inject, input, output, signal } from '@angular/core';
import type { Person } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented';
import { PeopleFachada } from '../../people.fachada';
import { AltaDePersonasComponent } from '../alta-de-personas/alta-de-personas';

@Component({
  selector: 'fin-personas-lista',
  imports: [
    AltaDePersonasComponent,
    AvatarInicialesComponent,
    ChipEstadoComponent,
    EmptyStateComponent,
    IconComponent,
    SegmentedComponent,
    SearchFieldComponent,
  ],
  host: {
    class: 'grid min-w-0 content-start gap-3 rounded-card bg-card p-3 shadow-card',
    'data-slot': 'lista-de-personas',
    'data-tour': 'personas-tabla',
  },
  template: `
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-base font-bold">{{ fachada.i18n.t('people.kpi.count.label') }}</h2>
      <fin-alta-de-personas />
    </header>
    <fin-segmented
      estilo="acento"
      class="block min-w-0 [&_[role=tab]]:px-3 [&_[role=tablist]]:auto-cols-max! [&_[role=tablist]]:justify-start"
      [anchoCompleto]="true"
      [value]="fachada.vista()"
      [options]="fachada.opcionesDeVista()"
      [ariaLabel]="fachada.i18n.t('people.table.title')"
      (valueChange)="fachada.cambiarVista($event)"
    />
    <fin-search-field
      data-slot="buscar-persona"
      class="min-w-0 [&_input]:text-base"
      [(value)]="consulta"
      [placeholder]="fachada.i18n.t('table.search.placeholder')"
      [ariaLabel]="fachada.i18n.t('table.search.ariaLabel', { label: fachada.i18n.t('people.table.title') })"
    />
    @if (fachada.cargando()) {
      <div aria-busy="true" class="grid gap-3">
        @for (fila of visibles().length ? visibles() : [1, 2, 3]; track $index) {
          <span class="h-14 animate-pulse rounded-xl bg-muted"></span>
        }
      </div>
    } @else if (visibles().length) {
      <ul class="divide-y divide-border overflow-hidden">
        @for (persona of visibles(); track persona.id) {
          <li>
            <button
              type="button"
              data-slot="fila-de-persona"
              class="flex min-h-[var(--alto-fila-lista,4rem)] w-full items-center gap-2 rounded-xl px-2.5 py-[var(--espacio-fila-lista,0.625rem)] max-[360px]:grid max-[360px]:grid-cols-[auto_minmax(0,1fr)_auto] text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              [class.bg-accent]="persona.id === seleccionadaId()"
              [attr.aria-current]="persona.id === seleccionadaId() ? 'true' : null"
              (click)="elegir.emit(persona)"
            >
              <fin-avatar [nombre]="persona.name" class="max-[360px]:row-span-2" />
              <span class="grid min-w-0 flex-1 justify-items-start gap-0.5">
                <strong class="max-w-full whitespace-normal [overflow-wrap:anywhere] text-sm">{{
                  persona.name
                }}</strong>
                <small class="max-w-full whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">{{
                  (persona.isActive === false ? fachada.i18n.t('people.archive.tab') : fachada.tipoVisual(persona)) +
                    (fachada.puedeVerSaldos() ? ' · ' + fachada.subtituloVisual(persona) : '')
                }}</small>
                @if (fachada.ultimoMovimientoDe(persona.id) !== '—') {
                  <small class="text-xs text-muted-foreground tabular-nums"
                    >{{ fachada.i18n.t('people.column.lastMovement') }}:
                    {{ fachada.ultimoMovimientoDe(persona.id) }}</small
                  >
                }
                @if (fachada.conEstado(persona.id)) {
                  <fin-chip-estado class="max-w-full" [tono]="fachada.estadoVisual(persona.id).tono">{{
                    fachada.estadoVisual(persona.id).texto
                  }}</fin-chip-estado>
                }
              </span>
              <span
                class="grid min-w-0 max-w-[45%] text-end text-sm tabular-nums [overflow-wrap:anywhere] max-[360px]:col-start-2 max-[360px]:max-w-none max-[360px]:justify-self-start max-[360px]:text-start"
              >
                <strong [class]="fachada.claseDeSaldo(persona)">{{ fachada.saldoVisual(persona) }}</strong>
                @if (persona.owed > 0 && persona.owing > 0) {
                  <small class="text-xs text-muted-foreground"
                    >{{ fachada.i18n.t('people.column.owed') }} {{ fachada.dinero(persona.owed) }}</small
                  >
                  <small class="text-xs text-muted-foreground"
                    >{{ fachada.i18n.t('people.column.owing') }} {{ fachada.dinero(persona.owing) }}</small
                  >
                }
                @for (otro of fachada.otrosSaldosVisuales(persona); track otro) {
                  <small class="text-xs text-muted-foreground [overflow-wrap:anywhere]">{{ otro }}</small>
                }
              </span>
              <fin-icon
                name="next"
                class="shrink-0 text-muted-foreground [--icon-size:18px] max-[360px]:col-start-3 max-[360px]:row-start-1 max-[360px]:row-span-2"
              />
            </button>
          </li>
        }
      </ul>
    } @else {
      <div>
        <fin-empty
          icon="people"
          [title]="fachada.i18n.t(consulta().trim() ? 'table.emptyFiltered' : 'people.noData')"
          [detail]="''"
        />
      </div>
    }
  `,
})
export class PersonasListaComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly seleccionadaId = input<string | null>(null);
  readonly elegir = output<Person>();
  protected readonly consulta = signal('');
  protected readonly visibles = computed(() => this.fachada.buscarPersonas(this.consulta()));
}
