import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import type { Account } from '@core/state';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { AccountsFachada } from '../../accounts.fachada';

@Component({
  selector: 'app-lista-de-cuentas',
  imports: [BarraDeAvanceComponent, IconComponent, NgTemplateOutlet],
  host: {
    class: 'grid min-w-0 content-start gap-3.5',
    'data-slot': 'lista-de-cuentas',
    'data-tour': 'cuentas-tarjetas',
  },
  template: `
    @for (grupo of grupos(); track grupo.titulo) {
      <section
        class="min-w-0"
        [class]="enCuadricula() ? 'grid gap-3' : 'rounded-card bg-card p-3 shadow-card'"
        [attr.aria-label]="grupo.titulo"
      >
        <header class="flex items-baseline justify-between gap-3 px-2" [class.pb-2]="!enCuadricula()">
          <h2 class="text-base font-bold">{{ grupo.titulo }}</h2>
          <span class="text-sm font-semibold text-muted-foreground tabular-nums">{{ grupo.total }}</span>
        </header>
        <ul class="m-0 grid list-none p-0" [class]="enCuadricula() ? 'grid-cols-2 gap-3' : 'gap-1'">
          @for (cuenta of grupo.cuentas; track cuenta.id) {
            <li class="min-w-0">
              <button
                type="button"
                data-slot="seleccionar-tarjeta"
                class="grid w-full min-w-0 gap-2 text-start focus-visible:outline-2 focus-visible:outline-ring"
                [class]="
                  enCuadricula()
                    ? 'h-full content-start rounded-card bg-card p-4 shadow-card hover:bg-accent/40'
                    : 'min-h-14 rounded-xl px-2 py-2 hover:bg-accent/60 aria-pressed:bg-accent'
                "
                [attr.aria-pressed]="conSeleccion() ? cuenta.id === fachada.elegida() : null"
                (click)="elegir.emit(cuenta)"
              >
                <span class="flex w-full min-w-0 items-center gap-3">
                  <span
                    class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary"
                    aria-hidden="true"
                    ><fin-icon [name]="fachada.iconoDeCuenta(cuenta.type)" class="[--icon-size:20px]"
                  /></span>
                  <span class="grid min-w-0 flex-1">
                    <b class="text-sm font-semibold wrap-anywhere" data-slot="nombre-de-cuenta">{{ cuenta.name }}</b>
                    <small class="text-muted-foreground">{{ subtitulo(cuenta) }}</small>
                  </span>
                  @if (!enCuadricula()) {
                    <ng-container [ngTemplateOutlet]="importe" [ngTemplateOutletContext]="{ $implicit: cuenta }" />
                  }
                  @if (!conSeleccion()) {
                    <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
                  }
                </span>
                @if (enCuadricula()) {
                  <span class="grid">
                    <small class="text-muted-foreground">{{
                      i18n.t(cuenta.type === 'credit' ? 'accounts.selected.debt' : 'accounts.selected.balance')
                    }}</small>
                    <ng-container [ngTemplateOutlet]="importe" [ngTemplateOutletContext]="{ $implicit: cuenta }" />
                  </span>
                }
                @if (cuenta.type === 'credit' && cuenta.limit) {
                  @let uso = fachada.usoDe(cuenta);
                  <fin-barra-de-avance
                    grosor="fina"
                    [nivel]="fachada.nivelDeAvance(uso.nivel)"
                    [porcentaje]="uso.porcentaje"
                    [etiqueta]="i18n.t('accounts.card.usage', { name: cuenta.name })"
                  />
                  <span class="flex w-full flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                    <span>{{ i18n.t('accounts.card.usageValue', { percent: uso.porcentaje }) }}</span>
                    <span class="tabular-nums" data-slot="disponible-en-tarjeta"
                      >{{ i18n.t('accounts.selected.available') }}
                      {{ fachada.dinero(uso.disponible, cuenta.currency) }}</span
                    >
                  </span>
                }
              </button>
            </li>
          }
        </ul>
      </section>
    } @empty {
      <p class="rounded-card bg-card p-6 text-center text-sm text-muted-foreground shadow-card" role="status">
        {{ i18n.t('accounts.section.accountsEmpty') }}
      </p>
    }
    <ng-template #importe let-cuenta>
      <b
        class="shrink-0 tabular-nums"
        [class]="enCuadricula() ? 'text-lg' : 'text-sm'"
        [class.text-destructive]="cuenta.type !== 'credit' && fachada.saldoDe(cuenta) < 0"
        data-slot="saldo-en-tarjeta"
        >{{
          fachada.dinero(cuenta.type === 'credit' ? fachada.deudaDe(cuenta) : fachada.saldoDe(cuenta), cuenta.currency)
        }}</b
      >
    </ng-template>
  `,
})
export class ListaDeCuentasComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
  readonly enCuadricula = input(false);
  readonly conSeleccion = input(false);
  readonly elegir = output<Account>();

  protected readonly grupos = computed(() =>
    [
      {
        titulo: this.i18n.t('accounts.section.accounts'),
        total: this.fachada.totalDisponible(),
        cuentas: this.fachada.cuentasListadas(),
      },
      {
        titulo: this.i18n.t('accounts.carousel.cards'),
        total: `${this.i18n.t('accounts.selected.debt')} ${this.fachada.deudaTotal()}`,
        cuentas: this.fachada.tarjetasListadas(),
      },
    ].filter((grupo) => grupo.cuentas.length),
  );

  protected subtitulo(cuenta: Account): string {
    return [this.i18n.t('form.account.type.' + cuenta.type), cuenta.institution, cuenta.lastFour]
      .filter(Boolean)
      .join(' · ');
  }
}
