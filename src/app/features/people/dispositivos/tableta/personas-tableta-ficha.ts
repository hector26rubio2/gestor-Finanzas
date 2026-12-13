import { Component, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { PeopleFachada } from '../../people-fachada';

@Component({
  selector: 'app-personas-tableta-ficha',
  imports: [AvatarInicialesComponent, BarraDeAvanceComponent, ChipEstadoComponent, HlmButton, IconComponent],
  host: { class: 'grid min-w-0 content-start gap-5', 'data-slot': 'ficha-de-persona' },
  template: `
    @if (fachada.personaElegida(); as persona) {
      <header class="flex items-center gap-3">
        <fin-avatar [nombre]="persona.name" tamano="lg" />
        <div class="grid min-w-0 flex-1 justify-items-start gap-1">
          <h2 class="max-w-full truncate text-xl font-bold" [attr.title]="persona.name">{{ persona.name }}</h2>
          <span class="flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <small class="truncate text-sm text-muted-foreground">{{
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
        @if (conCierre()) {
          <button
            hlmBtn
            variant="ghost"
            size="icon"
            type="button"
            class="size-11 shrink-0 rounded-lg"
            data-slot="cerrar-detalle"
            [attr.aria-label]="fachada.i18n.t('overlay.close')"
            (click)="cerrar.emit()"
          >
            <fin-icon name="close" />
          </button>
        }
      </header>
      <dl class="grid min-w-0 grid-cols-3 gap-2" data-slot="saldos-de-la-ficha">
        <div class="grid min-w-0 gap-0.5 rounded-xl bg-success-soft p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
          <dd class="m-0 truncate text-base font-bold text-success tabular-nums">
            {{ fachada.store.money(persona.owed) }}
          </dd>
        </div>
        <div class="grid min-w-0 gap-0.5 rounded-xl bg-danger-soft p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
          <dd class="m-0 truncate text-base font-bold text-destructive tabular-nums">
            {{ fachada.store.money(persona.owing) }}
          </dd>
        </div>
        <div class="grid min-w-0 gap-0.5 rounded-xl bg-accent p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('people.summary.net') }}</dt>
          <dd class="m-0 truncate text-base font-bold text-primary tabular-nums">
            {{ fachada.store.money(persona.owed - persona.owing) }}
          </dd>
        </div>
      </dl>
      <section
        class="grid gap-2"
        data-slot="historial-de-persona"
        [attr.aria-label]="fachada.i18n.t('people.ficha.debts')"
      >
        <h3 class="text-base font-bold">{{ fachada.i18n.t('people.ficha.debts') }}</h3>
        @if (!fachada.deudasDeLaElegida().length) {
          <p class="rounded-xl bg-muted/60 p-4 text-base text-muted-foreground">
            {{ fachada.i18n.t('people.ficha.noDebts') }}
          </p>
        } @else {
          <div role="table" [attr.aria-label]="fachada.i18n.t('people.ficha.debts')" data-slot="tabla-de-deudas">
            <div role="rowgroup">
              <div
                role="row"
                class="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-x-3 px-2 pb-1 text-xs font-semibold text-muted-foreground"
              >
                <span role="columnheader">{{ fachada.i18n.t('people.debts.column.description') }}</span>
                <span role="columnheader" class="text-end">{{ fachada.i18n.t('people.debts.column.pending') }}</span>
                <span role="columnheader" class="w-24 text-end"
                  ><span class="sr-only">{{ fachada.i18n.t('people.debts.pay') }}</span></span
                >
              </div>
            </div>
            <div role="rowgroup" class="divide-y divide-border">
              @for (deuda of fachada.deudasDeLaElegida(); track deuda.id) {
                <div
                  role="row"
                  data-slot="deuda-de-persona"
                  class="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-start gap-x-3 px-2 py-3"
                >
                  <span role="cell" class="grid min-w-0 gap-1.5">
                    <span class="truncate text-base font-semibold" [attr.title]="fachada.detalleDeDeuda(deuda)">{{
                      fachada.detalleDeDeuda(deuda)
                    }}</span>
                    <span class="text-sm text-muted-foreground"
                      >{{ fachada.tipoDeDeuda(deuda) }} · {{ fachada.estadoDeDeuda(deuda) }}</span
                    >
                    @if (fachada.progresoDe(deuda); as progreso) {
                      <span class="grid gap-1" data-slot="progreso-de-cuotas">
                        <fin-barra-de-avance
                          [porcentaje]="progreso.porcentaje"
                          [etiqueta]="progreso.texto"
                          grosor="fina"
                        />
                        <span class="text-sm text-muted-foreground tabular-nums">{{ progreso.texto }}</span>
                      </span>
                    }
                    <dl class="flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
                      @for (hecho of fachada.hechosDeDeuda(deuda); track hecho[0]) {
                        <div class="flex gap-1.5">
                          <dt>{{ hecho[0] }}</dt>
                          <dd class="m-0 text-foreground tabular-nums">{{ hecho[1] }}</dd>
                        </div>
                      }
                    </dl>
                    @if (deuda.abonos.length) {
                      <details data-slot="historial-abonos" class="text-sm text-muted-foreground">
                        <summary class="min-h-11 cursor-pointer py-2 font-semibold">
                          {{ fachada.i18n.t('people.debts.history') }}
                        </summary>
                        <ul>
                          @for (abono of deuda.abonos; track $index) {
                            <li>{{ fachada.textoDeAbonoConMoneda(abono, deuda.moneda) }}</li>
                          }
                        </ul>
                      </details>
                    }
                  </span>
                  <span role="cell" class="text-end text-base font-bold tabular-nums">{{
                    fachada.importeConMoneda(deuda.pendiente, deuda.moneda)
                  }}</span>
                  <span role="cell" class="flex w-24 justify-end">
                    @if (fachada.puedeAbonar(deuda)) {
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
                    }
                  </span>
                </div>
              }
            </div>
          </div>
        }
      </section>
    } @else {
      <p data-slot="ficha-vacia" class="py-10 text-center text-base text-muted-foreground">
        {{ fachada.i18n.t('people.ficha.empty') }}
      </p>
    }
  `,
})
export class PersonasTabletaFichaComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly conCierre = input(false);
  readonly cerrar = output<void>();
}
