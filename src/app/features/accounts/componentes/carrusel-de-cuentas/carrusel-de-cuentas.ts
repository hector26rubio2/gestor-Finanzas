import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { MovimientosCompactosComponent, RecientesDeCuenta } from '@shared/movements';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { IconComponent } from '@ui/icon/icon';
import { AccountsFachada } from '../../accounts.fachada';
import { cuentaEnIndice, indiceAjustado } from '../../dominio/seleccion-del-carrusel';
import { CuentasInactivasComponent } from '../cuentas-inactivas/cuentas-inactivas';
import { TarjetaDeCuentaComponent } from '../tarjeta-de-cuenta/tarjeta-de-cuenta';

const TARJETAS_POR_VISTA = 1.18;

@Component({
  selector: 'fin-cuentas-carrusel',
  imports: [
    HlmButton,
    CarruselPaginasComponent,
    PaginaDirective,
    EmptyStateComponent,
    EncabezadoSeccionComponent,
    IconComponent,
    MovimientosCompactosComponent,
    TarjetaDeCuentaComponent,
    CuentasInactivasComponent,
  ],
  host: { 'data-slot': 'carrusel-de-cuentas', class: 'grid min-w-0 gap-4' },
  template: `
    <fin-cuentas-inactivas />
    @if (!fachada.elementosDelCarrusel().length) {
      <fin-empty
        class="rounded-card bg-card shadow-card"
        icon="accounts"
        [title]="i18n.t('accounts.section.all')"
        [detail]="i18n.t('accounts.section.allEmpty')"
      />
    } @else {
      @if (lista()) {
        <div class="min-w-0 divide-y divide-border rounded-card bg-card px-3 shadow-card" data-slot="lista-de-cuentas">
          @for (cuenta of fachada.elementosDelCarrusel(); track cuenta.id; let posicion = $index) {
            <button
              type="button"
              class="grid min-h-14 w-full min-w-0 gap-1 rounded-md py-3 text-start focus-visible:outline-2 focus-visible:outline-ring"
              data-slot="seleccionar-tarjeta"
              [attr.aria-pressed]="indice() === posicion"
              (click)="indice.set(posicion); fachada.verDetalle(cuenta)"
            >
              <span class="flex min-w-0 items-start gap-2">
                <span class="min-w-0 flex-1 break-words text-sm font-semibold">{{ cuenta.name }}</span>
                <fin-icon name="next" class="shrink-0 text-muted-foreground" />
              </span>
              <span class="text-xs text-muted-foreground"
                >{{ i18n.t('form.account.type.' + cuenta.type) }} · {{ cuenta.currency }}
                @if (cuenta.lastFour) {
                  · {{ cuenta.lastFour }}
                }
              </span>
              @if (cuenta.type === 'credit') {
                <span class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span class="text-xs text-muted-foreground">{{ i18n.t('accounts.card.debt') }}</span>
                  <b class="text-sm tabular-nums" data-slot="deuda-en-tarjeta">{{
                    fachada.dinero(fachada.deudaDe(cuenta), cuenta.currency)
                  }}</b>
                </span>
                <span class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span class="text-xs text-muted-foreground">{{ i18n.t('accounts.card.available') }}</span>
                  <b class="text-sm tabular-nums" data-slot="disponible-en-tarjeta">{{
                    fachada.dinero(fachada.usoDe(cuenta).disponible, cuenta.currency)
                  }}</b>
                </span>
              } @else {
                <b class="text-base tabular-nums" data-slot="saldo-en-tarjeta">{{
                  fachada.dinero(fachada.saldoDe(cuenta), cuenta.currency)
                }}</b>
              }
            </button>
          }
        </div>
        @if (puedeCrear()) {
          <div class="grid grid-cols-2 gap-2" data-slot="tarjeta-de-agregar">
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="min-h-11 h-auto whitespace-normal"
              data-slot="agregar-cuenta"
              (click)="nuevaCuenta.emit()"
            >
              {{ i18n.t('workspace.actions.newAccount') }}
            </button>
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="min-h-11 h-auto whitespace-normal"
              data-slot="agregar-tarjeta"
              (click)="nuevaTarjeta.emit()"
            >
              {{ i18n.t('form.movement.account.addCard') }}
            </button>
          </div>
        }
      } @else {
        <fin-carrusel-paginas
          class="-mx-1"
          [ariaLabel]="i18n.t('accounts.section.all')"
          [porVista]="porVista"
          [etiquetas]="nombres()"
          [(pagina)]="indice"
        >
          @for (cuenta of fachada.elementosDelCarrusel(); track cuenta.id; let posicion = $index) {
            <div finPagina class="p-1">
              <fin-cuenta-tarjeta
                class="max-[360px]:[&_[data-slot=cifras-de-credito]]:grid-cols-1 max-[360px]:[&_[data-slot=cifras-de-credito]]:gap-0.5 max-[360px]:[&_[data-slot=cifras-de-credito]>span]:flex max-[360px]:[&_[data-slot=cifras-de-credito]>span]:flex-wrap max-[360px]:[&_[data-slot=cifras-de-credito]>span]:items-baseline max-[360px]:[&_[data-slot=cifras-de-credito]>span]:justify-between max-[360px]:[&_[data-slot=cifras-de-credito]>span]:gap-x-1 max-[360px]:[&_[data-slot=cifras-de-credito]_b]:whitespace-nowrap max-[360px]:[&_[data-slot=cifras-de-credito]_b]:overflow-visible"
                [cuenta]="cuenta"
                [posicion]="posicion"
                (elegir)="fachada.verDetalle($event)"
              />
            </div>
          }
          @if (puedeCrear()) {
            <div finPagina class="p-1" data-slot="tarjeta-de-agregar">
              <div
                class="flex h-48 flex-col items-stretch justify-center gap-2 rounded-card border-2 border-dashed border-border bg-card p-4"
              >
                <span class="mx-auto grid size-10 place-items-center rounded-full bg-accent text-primary">
                  <fin-icon name="plus" />
                </span>
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  class="min-h-11 w-full"
                  data-slot="agregar-cuenta"
                  (click)="nuevaCuenta.emit()"
                >
                  {{ i18n.t('workspace.actions.newAccount') }}
                </button>
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  class="min-h-11 w-full"
                  data-slot="agregar-tarjeta"
                  (click)="nuevaTarjeta.emit()"
                >
                  {{ i18n.t('form.movement.account.addCard') }}
                </button>
              </div>
            </div>
          }
        </fin-carrusel-paginas>
      }
      @if (puedeVerMovimientos() && seleccionada(); as cuenta) {
        <section
          data-slot="ultimos-movimientos"
          class="grid min-w-0 gap-1"
          [attr.aria-label]="i18n.t('workspace.recent.title')"
        >
          <fin-encabezado-seccion
            [titulo]="i18n.t('workspace.recent.title')"
            [accion]="i18n.t('workspace.recent.seeAll')"
            enlace="/movements"
            [consulta]="{ cuenta: cuenta.id }"
          />
          <div class="rounded-card bg-card px-4 pt-1 pb-2 shadow-card">
            @if (recientes.error()) {
              <div class="grid justify-items-start gap-2 py-3" data-slot="recientes-no-disponibles">
                <p class="text-sm text-muted-foreground" role="status">{{ i18n.t('workspace.recent.error') }}</p>
                <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="recientes.reintentar()">
                  {{ i18n.t('table.error.retry') }}
                </button>
              </div>
            } @else {
              <fin-movimientos-compactos
                class="[&_fin-fila-clasificada]:flex-wrap [&_fin-fila-clasificada]:gap-y-1 [&_fin-fila-clasificada>span:first-of-type]:min-w-[5.5rem]! [&_fin-fila-clasificada>span:last-child]:ms-auto [&_[data-slot=descripcion]]:line-clamp-2! [&_[data-slot=descripcion]]:whitespace-normal! [&_[data-slot=descripcion]]:wrap-anywhere [&_.line-clamp-1]:line-clamp-none"
                [nivelDia]="3"
                [movimientos]="recientes.movimientos()"
                [cargando]="recientes.cargando()"
                (abrir)="fachada.abrirMovimiento($event)"
              />
            }
          </div>
        </section>
      }
    }
  `,
})
export class CarruselDeCuentasComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly capacidades = inject(CAPABILITIES);
  readonly puedeCrear = input(false);
  readonly lista = input(false);
  readonly nuevaCuenta = output<void>();
  readonly nuevaTarjeta = output<void>();
  protected readonly porVista = TARJETAS_POR_VISTA;
  protected readonly indice = signal(0);
  protected readonly puedeVerMovimientos = computed(() => this.capacidades.allows(P.movimientos.ver));
  protected readonly nombres = computed(() => this.fachada.elementosDelCarrusel().map((cuenta) => cuenta.name));
  protected readonly seleccionada = computed(() => cuentaEnIndice(this.fachada.elementosDelCarrusel(), this.indice()));
  protected readonly recientes = new RecientesDeCuenta(() =>
    this.puedeVerMovimientos() ? (this.seleccionada() ?? undefined) : undefined,
  );

  private readonly ajustarIndice = effect(() => {
    const total = this.fachada.elementosDelCarrusel().length;
    const conAgregar = this.puedeCrear();
    untracked(() => this.indice.update((actual) => indiceAjustado(actual, total, conAgregar)));
  });
}
