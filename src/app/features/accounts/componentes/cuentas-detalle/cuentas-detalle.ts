import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { signoDeTono } from '@core/state/economia';
import { CeldaDescripcionComponent } from '@shared/movements';
import { compactMoney, fechaCorta } from '@shared/utils';
import { ChartComponent, ChartThemeService, lineaConCero } from '@ui/chart';
import { IconComponent } from '@ui/icon';
import { AccountsFachada } from '../../accounts.fachada';
import { serieDeSaldoDeCuenta } from '../../dominio/cuentas-tableta-logica';

@Component({
  selector: 'app-cuentas-detalle',
  imports: [CeldaDescripcionComponent, ChartComponent, HlmButton, IconComponent, RouterLink],
  host: { class: 'grid min-w-0 content-start gap-3.5', 'data-slot': 'cuentas-detalle' },
  template: `
    @if (fachada.cuentaSeleccionada(); as cuenta) {
      <section class="grid min-w-0 gap-3 rounded-card bg-card p-4 shadow-card" data-slot="ficha-de-cuenta">
        <header class="flex flex-wrap items-center gap-3">
          <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary" aria-hidden="true"
            ><fin-icon [name]="fachada.iconoDeCuenta(cuenta.type)" class="[--icon-size:22px]"
          /></span>
          <div class="grid min-w-32 flex-1">
            <h2 class="text-lg leading-tight font-bold wrap-anywhere">{{ cuenta.name }}</h2>
            <span class="text-sm text-muted-foreground"
              >{{ i18n.t('form.account.type.' + cuenta.type)
              }}{{ cuenta.lastFour ? ' · ' + cuenta.lastFour : '' }}</span
            >
          </div>
          <div class="flex flex-wrap gap-2" data-slot="acciones-de-cuenta">
            @if (esTarjeta() && fachada.puedePagar()) {
              <button
                hlmBtn
                type="button"
                class="min-h-11 rounded-xl px-4 font-semibold"
                data-tour="cuentas-abono"
                data-slot="abonar"
                (click)="fachada.registrarAbono(cuenta.id)"
              >
                {{ i18n.t('accounts.selected.payment') }}
              </button>
            }
            @if (fachada.puedeEditar(cuenta)) {
              <button
                hlmBtn
                variant="secondary"
                type="button"
                class="min-h-11 gap-2 rounded-xl px-4 font-semibold"
                data-slot="editar-cuenta"
                (click)="fachada.editarCuenta(cuenta)"
              >
                <fin-icon name="edit" />{{ i18n.t('accounts.selected.edit') }}
              </button>
            }
            <button
              hlmBtn
              variant="secondary"
              type="button"
              class="min-h-11 rounded-xl px-4 font-semibold"
              data-slot="ver-extracto"
              (click)="fachada.verDetalle(cuenta)"
            >
              {{ i18n.t('accounts.selected.detail') }}<span class="sr-only"> · {{ cuenta.name }}</span>
            </button>
          </div>
        </header>
        <dl class="flex flex-wrap gap-x-10 gap-y-2" data-slot="saldo-grande">
          <div>
            <dt class="text-sm text-muted-foreground">
              {{ i18n.t(esTarjeta() ? 'accounts.selected.debt' : 'accounts.selected.balance') }}
            </dt>
            <dd class="text-3xl leading-tight font-bold tabular-nums">{{ saldo() }}</dd>
          </div>
          @if (esTarjeta()) {
            <div>
              <dt class="text-sm text-muted-foreground">{{ i18n.t('accounts.selected.available') }}</dt>
              <dd class="text-lg font-bold tabular-nums">
                {{ fachada.dinero(fachada.usoDe(cuenta).disponible, cuenta.currency) }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-muted-foreground">{{ i18n.t('accounts.selected.cycle') }}</dt>
              <dd class="text-base font-semibold">
                {{ i18n.t('accounts.selected.cycleDays', { cut: cuenta.cutDay ?? '—', due: cuenta.dueDay ?? '—' }) }}
              </dd>
            </div>
          }
        </dl>
        <section
          class="grid gap-1"
          data-slot="grafica-de-saldo"
          [attr.aria-label]="i18n.t('accounts.tablet.chart.title')"
        >
          <h3 class="text-base font-bold">{{ i18n.t('accounts.tablet.chart.title') }}</h3>
          @if (opcion(); as opcionDeGrafica) {
            <fin-chart [option]="opcionDeGrafica" [height]="172" [ariaLabel]="i18n.t('accounts.tablet.chart.title')" />
          } @else {
            <div class="grid min-h-[172px] content-center justify-items-center gap-2 rounded-xl bg-muted/50 p-4">
              <p class="text-center text-sm text-muted-foreground" role="status">{{ avisoDeGrafica() }}</p>
              @if (sePuedeReintentar()) {
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  class="min-h-11 rounded-xl"
                  (click)="fachada.lecturaDeLaCuenta.reintentar()"
                >
                  {{ i18n.t('accounts.tablet.chart.retry') }}
                </button>
              }
            </div>
          }
        </section>
      </section>
      <section
        class="grid min-w-0 gap-1 rounded-card bg-card p-4 shadow-card"
        data-slot="tabla-de-movimientos-cuenta"
        data-tour="cuentas-tabla"
        [attr.aria-label]="fachada.tituloDeMovimientos()"
      >
        <header class="flex flex-wrap items-center justify-between gap-x-2">
          <h3 class="text-base font-bold" data-slot="titulo-de-movimientos">{{ fachada.tituloDeMovimientos() }}</h3>
          @if (puedeVerMovimientos()) {
            <a
              hlmBtn
              variant="ghost"
              class="min-h-11 rounded-xl text-primary"
              routerLink="/movements"
              [queryParams]="{ cuenta: cuenta.id }"
              >{{ i18n.t('accounts.detail.seeAll') }}<fin-icon name="next"
            /></a>
          }
        </header>
        @if (!fachada.filasDeMovimientos().length) {
          <p class="py-6 text-center text-sm text-muted-foreground" role="status">
            {{ fachada.cargandoMovimientos() ? i18n.t('accounts.detail.loading') : i18n.t('accounts.detail.empty') }}
          </p>
        } @else {
          <table class="w-full table-fixed text-sm">
            <caption class="sr-only">
              {{
                fachada.tituloDeMovimientos()
              }}
            </caption>
            <thead>
              <tr class="text-xs text-muted-foreground">
                <th scope="col" class="w-22 px-2 py-2 text-start font-semibold">
                  {{ i18n.t('movements.column.date') }}
                </th>
                <th scope="col" class="px-2 py-2 text-start font-semibold">
                  {{ i18n.t('movements.column.description') }}
                </th>
                <th scope="col" class="w-36 px-2 py-2 text-end font-semibold">
                  {{ i18n.t('movements.column.amount') }}
                </th>
              </tr>
            </thead>
            <tbody data-slot="movimientos-de-cuenta-filas">
              @for (fila of fachada.filasDeMovimientos(); track fila.id) {
                <tr
                  data-slot="fila-de-movimiento-cuenta"
                  class="h-12 cursor-pointer border-t border-border hover:bg-accent/60"
                  (click)="fachada.abrirMovimiento(fila.id)"
                >
                  <td class="px-2 whitespace-nowrap text-muted-foreground tabular-nums">{{ fechaCorta(fila.date) }}</td>
                  <td class="px-2 py-0">
                    <button
                      type="button"
                      class="flex min-h-11 w-full min-w-0 items-center text-start focus-visible:outline-2 focus-visible:outline-ring"
                      (click)="$event.stopPropagation(); fachada.abrirMovimiento(fila.id)"
                    >
                      <fin-celda-descripcion
                        class="block min-w-0"
                        [descripcion]="fila.description"
                        [categoria]="fila.category"
                        [icono]="fila.icon"
                        [color]="fila.color"
                      />
                    </button>
                  </td>
                  <td
                    class="px-2 text-end font-bold whitespace-nowrap tabular-nums"
                    [class.text-success]="fila.tipo === 'ingreso'"
                    [class.text-destructive]="fila.tipo === 'gasto'"
                  >
                    {{ signoDeTono(fila.tipo) }}{{ fila.importe }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    } @else {
      <p class="rounded-card bg-card py-10 text-center text-sm text-muted-foreground shadow-card">
        {{ i18n.t('accounts.detail.hint') }}
      </p>
    }
  `,
})
export class CuentasDetalleComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
  protected readonly signoDeTono = signoDeTono;
  private readonly tema = inject(ChartThemeService);
  private readonly capacidades = inject(CAPABILITIES);

  protected readonly puedeVerMovimientos = computed(() => this.capacidades.allows(P.movimientos.ver));
  protected readonly esTarjeta = computed(() => this.fachada.cuentaSeleccionada()?.type === 'credit');
  protected readonly saldo = computed(() => {
    const cuenta = this.fachada.cuentaSeleccionada();
    if (!cuenta) return '';
    return this.fachada.dinero(
      cuenta.type === 'credit' ? this.fachada.deudaDe(cuenta) : this.fachada.saldoDe(cuenta),
      cuenta.currency,
    );
  });
  protected readonly opcion = computed(() => {
    const cuenta = this.fachada.cuentaSeleccionada();
    if (!cuenta || this.fachada.lecturaDeLaCuenta.estado() !== 'completa') return null;
    const actual = cuenta.type === 'credit' ? -this.fachada.deudaDe(cuenta) : this.fachada.saldoDe(cuenta);
    const serie = serieDeSaldoDeCuenta(actual, cuenta.id, this.fachada.lecturaDeLaCuenta.movimientos());
    if (serie.length < 2) return null;
    const dinero = (valor: number) => this.fachada.dinero(valor, cuenta.currency);
    const palette = this.tema.palette();
    return lineaConCero(
      palette,
      serie.map((punto) => this.fechaCorta(punto.fecha)),
      [
        {
          nombre: this.i18n.t('accounts.chart.balance'),
          valores: serie.map((punto) => punto.saldo),
          color: palette.accent,
        },
      ],
      dinero,
      (valor) => compactMoney(valor, this.fachada.locale()),
    );
  });

  protected readonly sePuedeReintentar = computed(() =>
    ['incompleta', 'error', 'no-disponible'].includes(this.fachada.lecturaDeLaCuenta.estado()),
  );
  protected readonly avisoDeGrafica = computed(() => {
    if (this.fachada.lecturaDeLaCuenta.estado() === 'cargando') return this.i18n.t('accounts.detail.loading');
    return this.i18n.t(this.sePuedeReintentar() ? 'accounts.tablet.chart.incomplete' : 'accounts.detail.empty');
  });

  protected fechaCorta(fecha: string): string {
    return fechaCorta(fecha, this.fachada.locale(), '2-digit');
  }
}
