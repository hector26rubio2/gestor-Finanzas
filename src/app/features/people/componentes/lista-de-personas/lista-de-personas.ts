import { Component, computed, inject, input, output } from '@angular/core';
import type { Person } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-personas-lista',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, EmptyStateComponent, IconComponent, SegmentedComponent],
  host: { class: 'grid min-w-0 content-start gap-3', 'data-slot': 'lista-de-personas' },
  template: `
    <fin-segmented
      estilo="acento"
      [class.block]="movil()"
      [anchoCompleto]="movil()"
      [value]="fachada.vista()"
      [options]="fachada.opcionesDeVista()"
      [ariaLabel]="fachada.i18n.t('people.table.title')"
      (valueChange)="fachada.cambiarVista($event)"
    />
    @if (movil()) {
      @if (fachada.personasVisibles().length) {
        <ul class="divide-y divide-border overflow-hidden rounded-card bg-card px-1 shadow-card">
          @for (persona of fachada.personasVisibles(); track persona.id) {
            <li>
              <button
                type="button"
                data-slot="fila-de-persona"
                class="flex min-h-[var(--alto-fila-lista,4rem)] w-full items-center gap-3 rounded-xl px-3 py-[var(--espacio-fila-lista,0.625rem)] text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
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
                    fachada.tipoVisual(persona) + ' · ' + fachada.subtituloVisual(persona)
                  }}</small>
                  @if (fachada.conEstado(persona.id) && fachada.estadoVisual(persona.id).tono !== 'aviso') {
                    <fin-chip-estado class="max-w-full" [tono]="fachada.estadoVisual(persona.id).tono">{{
                      fachada.estadoVisual(persona.id).texto
                    }}</fin-chip-estado>
                  }
                </span>
                <strong
                  class="min-w-0 max-w-[42%] text-end text-sm tabular-nums [overflow-wrap:anywhere]"
                  [class.text-muted-foreground]="fachada.sinSaldo(persona)"
                  >{{ fachada.importeVisual(persona) }}</strong
                >
                <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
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
          <fin-empty icon="people" [title]="fachada.i18n.t('people.noData')" [detail]="''" />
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
}
