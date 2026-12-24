import { Component, computed, inject, input, output, signal } from '@angular/core';
import type { Person } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-personas-lista',
  imports: [
    AvatarInicialesComponent,
    ChipEstadoComponent,
    EmptyStateComponent,
    IconComponent,
    SegmentedComponent,
    SearchFieldComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-3', 'data-slot': 'lista-de-personas' },
  template: `
    <fin-segmented
      estilo="acento"
      [class]="
        movil()
          ? 'block min-w-0 [&_[role=tablist]]:auto-cols-max! [&_[role=tablist]]:justify-start [&_[role=tab]]:px-3'
          : ''
      "
      [anchoCompleto]="movil()"
      [value]="fachada.vista()"
      [options]="fachada.opcionesDeVista()"
      [ariaLabel]="fachada.i18n.t('people.table.title')"
      (valueChange)="fachada.cambiarVista($event)"
    />
    @if (movil()) {
      <fin-search-field
        data-slot="buscar-persona-movil"
        class="min-w-0 [&_input]:text-base"
        [(value)]="consulta"
        [placeholder]="fachada.i18n.t('table.search.placeholder')"
        [ariaLabel]="fachada.i18n.t('table.search.ariaLabel', { label: fachada.i18n.t('people.table.title') })"
      />
      @if (visibles().length) {
        <ul class="divide-y divide-border overflow-hidden rounded-card bg-card px-1 shadow-card">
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
                    fachada.subtituloMovil(persona)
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
                  @if (fachada.puedeVerDeudas() || fachada.puedeVerObligaciones()) {
                    <strong [class.text-muted-foreground]="fachada.sinSaldo(fachada.saldosPermitidos(persona))">{{
                      fachada.importeVisual(fachada.saldosPermitidos(persona))
                    }}</strong>
                    @if (
                      fachada.puedeVerDeudas() &&
                      fachada.puedeVerObligaciones() &&
                      persona.owed > 0 &&
                      persona.owing > 0
                    ) {
                      <small class="text-xs text-muted-foreground"
                        >{{ fachada.i18n.t('people.column.owed') }} {{ fachada.dinero(persona.owed) }}</small
                      >
                      <small class="text-xs text-muted-foreground"
                        >{{ fachada.i18n.t('people.column.owing') }} {{ fachada.dinero(persona.owing) }}</small
                      >
                    }
                    @for (otro of fachada.otrosSaldosVisuales(fachada.saldosPermitidos(persona)); track otro) {
                      <small class="text-xs text-muted-foreground [overflow-wrap:anywhere]">{{ otro }}</small>
                    }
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
      } @else if (fachada.cargando()) {
        <div aria-busy="true" class="grid gap-3 rounded-card bg-card p-3 shadow-card">
          @for (fila of [1, 2, 3]; track fila) {
            <span class="h-14 animate-pulse rounded-xl bg-muted"></span>
          }
        </div>
      } @else {
        <div class="rounded-card bg-card shadow-card">
          <fin-empty
            icon="people"
            [title]="fachada.i18n.t(consulta().trim() ? 'table.emptyFiltered' : 'people.noData')"
            [detail]="''"
          />
        </div>
      }
    } @else {
      <ul
        class="flex min-h-0 flex-col divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card"
      >
        @for (persona of fachada.personasVisibles(); track persona.id) {
          <li class="flex min-h-[var(--alto-fila-lista,4rem)]">
            <button
              type="button"
              data-slot="fila-de-persona"
              class="flex min-h-[var(--alto-fila-lista,4rem)] w-full items-center gap-3 px-3.5 py-[var(--espacio-fila-lista,0.625rem)] text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              [class.bg-accent]="persona.id === seleccionadaId()"
              [attr.aria-current]="persona.id === seleccionadaId() ? 'true' : null"
              (click)="elegir.emit(persona)"
            >
              <fin-avatar [nombre]="persona.name" />
              <span class="grid min-w-0 flex-1 justify-items-start gap-0.5">
                <strong class="max-w-full whitespace-normal [overflow-wrap:anywhere] text-sm">{{
                  persona.name
                }}</strong>
                <small class="max-w-full whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">{{
                  fachada.detalleDeFila(persona)
                }}</small>
                @if (fachada.conEstado(persona.id)) {
                  <fin-chip-estado [tono]="fachada.estadoVisual(persona.id).tono">{{
                    fachada.estadoVisual(persona.id).texto
                  }}</fin-chip-estado>
                }
              </span>
              <span class="grid min-w-0 max-w-[45%] justify-items-end text-end [overflow-wrap:anywhere]">
                <strong class="text-sm tabular-nums">{{ fachada.importeVisual(persona) }}</strong>
                <small class="text-xs text-muted-foreground">{{ fachada.relacionVisual(persona) }}</small>
              </span>
              <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
            </button>
          </li>
        } @empty {
          <li class="p-4 text-sm text-muted-foreground">{{ fachada.i18n.t('people.noData') }}</li>
        }
      </ul>
    }
  `,
})
export class PersonasListaComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly variante = input<'base' | 'movil'>('base');
  readonly seleccionadaId = input<string | null>(null);
  readonly elegir = output<Person>();
  protected readonly movil = computed(() => this.variante() === 'movil');
  protected readonly consulta = signal('');
  protected readonly visibles = computed(() => {
    const normalizar = (texto: string) =>
      texto
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLocaleLowerCase()
        .trim();
    const termino = normalizar(this.consulta());
    return this.fachada.personasVisibles().filter((persona) => !termino || normalizar(persona.name).includes(termino));
  });
}
