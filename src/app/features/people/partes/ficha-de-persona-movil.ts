import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { PeopleFachada } from '../people-fachada';

@Component({
  selector: 'fin-persona-ficha-movil',
  imports: [AvatarInicialesComponent, BarraDeAvanceComponent, ChipEstadoComponent, HlmButton, IconComponent],
  host: { class: 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4', 'data-slot': 'ficha-de-persona' },
  template: `
    @if (fachada.personaElegida(); as persona) {
      <header class="flex items-center gap-3">
        <fin-avatar [nombre]="persona.name" tamano="lg" />
        <div class="grid min-w-0 flex-1 justify-items-start gap-1">
          <h3 class="max-w-full text-base font-bold [overflow-wrap:anywhere]">{{ persona.name }}</h3>
          <span class="flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <small class="truncate text-xs text-muted-foreground">{{
              persona.relationship ||
                fachada.i18n.t(persona.kind === 'institution' ? 'people.kind.institution' : 'people.kind.person')
            }}</small>
            @if (fachada.conEstado(persona.id)) {
              <fin-chip-estado [tono]="fachada.estadoVisual(persona.id).tono">{{
                fachada.estadoVisual(persona.id).texto
              }}</fin-chip-estado>
            }
          </span>
        </div>
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 shrink-0 gap-1.5 rounded-xl"
          data-slot="editar-persona"
          (click)="fachada.editar(persona.id)"
        >
          <fin-icon name="edit" />{{ fachada.i18n.t('table.rowDetail.show') }}
        </button>
      </header>
      <dl class="grid min-w-0 grid-cols-2 gap-2 text-center [&_dd]:[overflow-wrap:anywhere]">
        <div class="min-w-0 rounded-card bg-success-soft p-2.5">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
          <dd class="text-sm font-bold text-success tabular-nums">{{ fachada.store.money(persona.owed) }}</dd>
        </div>
        <div class="min-w-0 rounded-card bg-danger-soft p-2.5">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
          <dd class="text-sm font-bold text-destructive tabular-nums">{{ fachada.store.money(persona.owing) }}</dd>
        </div>
        <div class="col-span-2 min-w-0 rounded-card bg-accent p-2.5">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.summary.net') }}</dt>
          <dd class="text-sm font-bold text-primary tabular-nums">
            {{ fachada.store.money(persona.owed - persona.owing) }}
          </dd>
        </div>
      </dl>
      <section class="grid gap-3" data-slot="historial-de-persona">
        <h4 class="text-base font-bold">{{ fachada.i18n.t('people.ficha.debts') }}</h4>
        @for (deuda of fachada.deudasDeLaElegida(); track deuda.id) {
          <article class="grid min-w-0 gap-3 rounded-card bg-background p-3.5" data-slot="deuda-de-persona">
            <header class="flex items-start justify-between gap-3">
              <div class="grid min-w-0">
                <strong class="truncate text-sm">{{ fachada.detalleDeDeuda(deuda) }}</strong>
                <small class="truncate text-xs text-muted-foreground"
                  >{{ fachada.tipoDeDeuda(deuda) }} · {{ fachada.estadoDeDeuda(deuda) }}</small
                >
              </div>
              <strong class="shrink-0 text-sm tabular-nums">{{
                fachada.importeConMoneda(deuda.pendiente, deuda.moneda)
              }}</strong>
            </header>
            @if (fachada.progresoDe(deuda); as progreso) {
              <div class="grid gap-1" data-slot="progreso-de-cuotas">
                <fin-barra-de-avance [porcentaje]="progreso.porcentaje" [etiqueta]="progreso.texto" grosor="fina" />
                <small class="text-xs text-muted-foreground tabular-nums">{{ progreso.texto }}</small>
              </div>
            }
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs text-muted-foreground">
              @for (hecho of fachada.hechosDeDeuda(deuda); track hecho[0]) {
                <dt>{{ hecho[0] }}</dt>
                <dd class="text-end tabular-nums text-foreground [overflow-wrap:anywhere]">{{ hecho[1] }}</dd>
              }
            </dl>
            @if (deuda.abonos.length) {
              <div data-slot="historial-abonos" class="text-xs text-muted-foreground">
                <p class="font-semibold">{{ fachada.i18n.t('people.debts.history') }}</p>
                <ul>
                  @for (abono of deuda.abonos; track $index) {
                    <li>{{ fachada.textoDeAbonoConMoneda(abono, deuda.moneda) }}</li>
                  }
                </ul>
              </div>
            }
            @if (fachada.puedeAbonar(deuda)) {
              <footer class="flex justify-end">
                <button
                  hlmBtn
                  variant="outline"
                  size="sm"
                  type="button"
                  class="min-h-11 rounded-xl px-4"
                  data-slot="abonar-deuda"
                  (click)="fachada.abonar(deuda)"
                >
                  {{ fachada.i18n.t('people.debts.pay') }}
                </button>
              </footer>
            }
          </article>
        } @empty {
          <p class="rounded-card bg-background p-4 text-sm text-muted-foreground">
            {{ fachada.i18n.t('people.ficha.noDebts') }}
          </p>
        }
      </section>
    } @else {
      <p data-slot="ficha-vacia" class="rounded-card bg-background p-6 text-center text-sm text-muted-foreground">
        {{ fachada.i18n.t('people.ficha.empty') }}
      </p>
    }
  `,
})
export class PersonaFichaMovilComponent {
  protected readonly fachada = inject(PeopleFachada);
}
