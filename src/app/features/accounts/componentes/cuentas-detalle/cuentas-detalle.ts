import { Component, computed, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { signoDeTono } from '@core/state/economia';
import { compactMoney, fechaCorta } from '@shared/utils';
import { ChartComponent, ChartThemeService, lineaConCero } from '@ui/chart';
import { IconComponent } from '@ui/icon';
import { AccountsFachada } from '../../accounts.fachada';
import { serieDeSaldoDeCuenta } from '../../dominio/cuentas-tableta-logica';

@Component({
  selector: 'app-cuentas-detalle',
  imports: [HlmTooltip, ChartComponent, HlmButton, IconComponent, NgTemplateOutlet, RouterLink],
  host: {
    class: 'min-w-0',
    '[class]': "compacto() ? 'flex h-full min-h-0 flex-col gap-2 overflow-hidden' : 'grid content-start gap-5'",
    'data-slot': 'cuentas-detalle',
  },
  template: `
    @if (fachada.cuentaSeleccionada(); as cuenta) {
      @if (!soloActividad()) {
        <div
          [class]="compacto() ? 'grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-2' : 'contents'"
        >
          <header class="flex shrink-0 items-start justify-between gap-3">
            <div class="grid min-w-0 gap-1" [class]="compacto() ? 'gap-0' : ''">
              <span class="text-sm text-muted-foreground">{{ i18n.t('form.account.type.' + cuenta.type) }}</span>
              <h2 class="truncate text-xl font-bold" [hlmTooltip]="cuenta.name" tabindex="0">{{ cuenta.name }}</h2>
            </div>
            @if (conCierre()) {
              <button
                hlmBtn
                variant="ghost"
                size="icon"
                type="button"
                class="size-11 shrink-0 rounded-lg"
                data-slot="cerrar-detalle"
                [attr.aria-label]="i18n.t('overlay.close')"
                (click)="cerrar.emit()"
              >
                <fin-icon name="close" />
              </button>
            }
          </header>
          <div
            class="grid gap-1"
            [class]="compacto() ? 'justify-items-end text-end gap-0' : ''"
            data-slot="saldo-grande"
          >
            <span class="text-sm text-muted-foreground">{{
              esTarjeta() ? i18n.t('accounts.selected.debt') : i18n.t('accounts.selected.balance')
            }}</span>
            <strong class="font-bold tabular-nums" [class]="compacto() ? 'text-lg' : 'text-4xl'">{{ saldo() }}</strong>
          </div>
          @if (esTarjeta()) {
            <dl
              class="grid grid-cols-2 gap-3 rounded-xl bg-muted/60"
              [class]="compacto() ? 'col-span-full shrink-0 px-2 py-1.5' : 'p-4'"
            >
              <div class="grid">
                <dt class="text-sm text-muted-foreground">{{ i18n.t('accounts.selected.available') }}</dt>
                <dd class="m-0 text-base font-semibold tabular-nums">
                  {{ fachada.dinero(fachada.usoDe(cuenta).disponible) }}
                </dd>
              </div>
              <div class="grid">
                <dt class="text-sm text-muted-foreground">{{ i18n.t('accounts.selected.cycle') }}</dt>
                <dd class="m-0 text-base font-semibold">
                  {{ i18n.t('accounts.selected.cycleDays', { cut: cuenta.cutDay ?? '—', due: cuenta.dueDay ?? '—' }) }}
                </dd>
              </div>
            </dl>
          }
        </div>
      }
      <section
        class="grid gap-2"
        [class]="compacto() ? 'shrink-0 gap-1' : ''"
        data-slot="grafica-de-saldo"
        [attr.aria-label]="i18n.t('accounts.tablet.chart.title')"
      >
        <h3 class="text-base font-bold">{{ i18n.t('accounts.tablet.chart.title') }}</h3>
        @if (opcion(); as opcionDeGrafica) {
          <fin-chart
            [option]="opcionDeGrafica"
            [height]="compacto() ? altoActividad() : soloActividad() ? 172 : 200"
            [ariaLabel]="i18n.t('accounts.tablet.chart.title')"
          />
        } @else if (soloActividad() && fachada.lecturaDeLaCuenta.estado() === 'cargando') {
          <div
            class="relative flex h-[172px] items-end gap-2 rounded-lg bg-muted/35 px-5 pb-4"
            data-slot="silueta-grafica"
          >
            @for (alto of barrasDeSilueta; track $index) {
              <span class="flex-1 rounded-t-sm bg-muted" [style.height.%]="alto" aria-hidden="true"></span>
            }
            <div class="absolute inset-x-0 top-2 grid justify-items-center gap-1">
              <p class="text-center text-sm text-muted-foreground" role="status">{{ avisoDeGrafica() }}</p>
              @if (sePuedeReintentar()) {
                <ng-container [ngTemplateOutlet]="reintento" />
              }
            </div>
          </div>
        } @else {
          <div
            class="grid justify-items-center gap-1"
            [class]="soloActividad() ? 'min-h-[172px] content-center' : compacto() ? 'py-2' : 'py-6'"
          >
            <p class="text-center text-sm text-muted-foreground" role="status">{{ avisoDeGrafica() }}</p>
            @if (sePuedeReintentar()) {
              <ng-container [ngTemplateOutlet]="reintento" />
            }
          </div>
        }
        <ng-template #reintento>
          <button
            hlmBtn
            variant="outline"
            size="sm"
            type="button"
            class="rounded-lg"
            (click)="fachada.lecturaDeLaCuenta.reintentar()"
          >
            {{ i18n.t('accounts.tablet.chart.retry') }}
          </button>
        </ng-template>
      </section>
      <ng-content select="[cuentasMovimientos]" />
      @if (!sinMovimientos()) {
        <section
          class="grid gap-2"
          [class]="compacto() ? 'min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-1' : ''"
          [attr.aria-label]="fachada.tituloDeMovimientos()"
        >
          <header class="flex flex-wrap items-center justify-between gap-x-2">
            <h3 class="text-base font-bold" data-slot="titulo-de-movimientos">{{ fachada.tituloDeMovimientos() }}</h3>
            @if (puedeVerMovimientos()) {
              <a
                hlmBtn
                variant="ghost"
                size="sm"
                class="rounded-lg text-primary"
                [class]="compacto() ? 'min-h-8' : 'min-h-11'"
                routerLink="/movements"
                [queryParams]="{ cuenta: cuenta.id }"
                >{{ i18n.t('accounts.detail.seeAll') }}<fin-icon name="next"
              /></a>
            }
          </header>
          @if (!filas().length) {
            <p class="py-4 text-center text-sm text-muted-foreground" role="status">
              {{ fachada.cargandoMovimientos() ? i18n.t('accounts.detail.loading') : i18n.t('accounts.detail.empty') }}
            </p>
          } @else {
            <div
              role="table"
              [attr.aria-label]="fachada.tituloDeMovimientos()"
              [class]="compacto() ? 'grid min-h-0 grid-rows-[auto_minmax(0,1fr)]' : ''"
              data-slot="tabla-de-movimientos-cuenta"
              data-tour="cuentas-tabla"
            >
              <div role="rowgroup">
                <div
                  role="row"
                  class="grid grid-cols-[3.5rem_minmax(0,1fr)_7rem] items-center gap-x-3 px-2 pb-1 text-xs font-semibold text-muted-foreground"
                >
                  <span role="columnheader">{{ i18n.t('movements.column.date') }}</span>
                  <span role="columnheader">{{ i18n.t('movements.column.description') }}</span>
                  <span role="columnheader" class="text-end">{{ i18n.t('movements.column.amount') }}</span>
                </div>
              </div>
              <div
                role="rowgroup"
                class="divide-y divide-border"
                [class]="compacto() ? 'min-h-0 overflow-y-auto overscroll-contain' : ''"
                data-slot="movimientos-de-cuenta-filas"
              >
                @for (fila of filas(); track fila.id) {
                  <div
                    role="row"
                    data-slot="fila-de-movimiento-cuenta"
                    class="grid min-h-12 cursor-pointer grid-cols-[3.5rem_minmax(0,1fr)_7rem] items-center gap-x-3 rounded-lg px-2 py-1.5 hover:bg-accent/60"
                    (click)="fachada.abrirMovimiento(fila.id)"
                  >
                    <span role="cell" class="text-sm text-muted-foreground tabular-nums">{{
                      fechaCorta(fila.date)
                    }}</span>
                    <span role="cell" class="grid min-w-0">
                      <span class="truncate text-base font-semibold" [hlmTooltip]="fila.description" tabindex="0">{{
                        fila.description
                      }}</span>
                      <span class="truncate text-sm text-muted-foreground">{{ fila.category }}</span>
                    </span>
                    <span
                      role="cell"
                      class="text-end text-base font-bold whitespace-nowrap tabular-nums"
                      [class.text-success]="fila.tipo === 'ingreso'"
                      [class.text-destructive]="fila.tipo === 'gasto'"
                      >{{ signoDeTono(fila.tipo) }}{{ fila.importe }}</span
                    >
                  </div>
                }
              </div>
            </div>
          }
        </section>
      }
      @if (!soloActividad() && (!sinMovimientos() || (esTarjeta() && fachada.puedePagar()))) {
        <footer class="flex shrink-0 flex-wrap gap-2" data-slot="acciones-de-cuenta">
          @if (esTarjeta() && fachada.puedePagar()) {
            <button
              hlmBtn
              type="button"
              class="rounded-lg"
              [class]="compacto() ? 'min-h-9' : 'min-h-11'"
              data-tour="cuentas-abono"
              data-slot="abonar"
              (click)="fachada.registrarAbono(cuenta.id)"
            >
              {{ i18n.t('accounts.selected.payment') }}
            </button>
          }
          @if (!sinMovimientos()) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="rounded-lg"
              [class]="compacto() ? 'min-h-9' : 'min-h-11'"
              data-slot="ver-extracto"
              (click)="fachada.verDetalle(cuenta)"
            >
              {{ i18n.t('accounts.selected.detail') }}<span class="sr-only"> · {{ cuenta.name }}</span>
            </button>
          }
        </footer>
      }
    } @else {
      <p class="py-10 text-center text-base text-muted-foreground">{{ i18n.t('accounts.detail.hint') }}</p>
    }
  `,
})
export class CuentasDetalleComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
  protected readonly signoDeTono = signoDeTono;
  private readonly tema = inject(ChartThemeService);
  private readonly capacidades = inject(CAPABILITIES);
  readonly conCierre = input(false);
  readonly soloActividad = input(false);
  readonly sinMovimientos = input(false);
  readonly compacto = input(false);
  readonly altoActividad = input(104);
  protected readonly barrasDeSilueta = [30, 55, 45, 65, 55, 75, 60, 80] as const;
  readonly cerrar = output<void>();

  protected readonly puedeVerMovimientos = computed(() => this.capacidades.allows(P.movimientos.ver));
  protected readonly esTarjeta = computed(() => this.fachada.cuentaSeleccionada()?.type === 'credit');
  protected readonly filas = computed(() => this.fachada.filasDeMovimientos().slice(0, 8));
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
