import { Component, computed, inject, input, output } from '@angular/core';
import { Account } from '@core/state';
import { IconComponent } from '@ui/icon';
import { AccountsFachada } from '../../accounts-fachada';

@Component({
  selector: 'app-cuentas-tableta-tarjeta',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'tarjeta-de-cuenta-tableta' },
  template: `
    <button
      type="button"
      data-slot="fila-de-cuenta"
      class="grid h-full min-h-36 w-full min-w-0 content-between gap-3 rounded-card bg-card p-4 text-start shadow-card transition-colors hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      [class.ring-2]="seleccionada()"
      [class.ring-primary]="seleccionada()"
      [attr.aria-pressed]="seleccionada()"
      (click)="elegir.emit(cuenta())"
    >
      <span class="flex min-w-0 items-center gap-3">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <fin-icon [name]="fachada.iconoDeCuenta(cuenta().type)" class="[--icon-size:20px]" />
        </span>
        <span class="grid min-w-0">
          <span class="truncate text-base font-semibold" [attr.title]="cuenta().name">{{ cuenta().name }}</span>
          <span class="truncate text-sm text-muted-foreground">{{ subtitulo() }}</span>
        </span>
      </span>
      <span class="grid gap-1.5">
        <span class="text-xl font-bold whitespace-nowrap tabular-nums">{{ saldo() }}</span>
        @if (esTarjeta() && cuenta().limit) {
          <span class="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <i class="block h-full rounded-full bg-primary" [style.width.%]="uso().porcentaje"></i>
          </span>
          <span class="text-sm text-muted-foreground">{{
            fachada.i18n.t('accounts.card.usageValue', { percent: uso().porcentaje })
          }}</span>
        }
      </span>
    </button>
  `,
})
export class CuentasTabletaTarjetaComponent {
  protected readonly fachada = inject(AccountsFachada);
  readonly cuenta = input.required<Account>();
  readonly seleccionada = input(false);
  readonly elegir = output<Account>();

  protected readonly esTarjeta = computed(() => this.cuenta().type === 'credit');
  protected readonly uso = computed(() => this.fachada.usoDe(this.cuenta()));
  protected readonly saldo = computed(() => {
    const cuenta = this.cuenta();
    return this.fachada.store.money(
      cuenta.type === 'credit' ? 0 - this.fachada.deudaDe(cuenta) || 0 : this.fachada.store.balance(cuenta),
      cuenta.currency,
    );
  });
  protected readonly subtitulo = computed(() => {
    const cuenta = this.cuenta();
    const base = cuenta.institution || this.fachada.i18n.t('form.account.type.' + cuenta.type);
    return `${base}${cuenta.lastFour ? ' · •••• ' + cuenta.lastFour : ''}`;
  });
}
