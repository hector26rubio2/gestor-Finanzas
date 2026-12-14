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
  ],
  host: { 'data-slot': 'carrusel-de-cuentas', class: 'grid min-w-0 gap-4' },
  template: `
    @if (!fachada.elementosDelCarrusel().length) {
      <fin-empty
        class="rounded-card bg-card shadow-card"
        icon="accounts"
        [title]="i18n.t('accounts.section.all')"
        [detail]="i18n.t('accounts.section.allEmpty')"
      />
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
            <fin-cuenta-tarjeta [cuenta]="cuenta" [posicion]="posicion" (elegir)="fachada.verDetalle($event)" />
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
            <fin-movimientos-compactos
              [movimientos]="recientes.movimientos()"
              [cargando]="recientes.cargando()"
              (abrir)="fachada.abrirMovimiento($event)"
            />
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
