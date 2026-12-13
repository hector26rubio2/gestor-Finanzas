import { Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Account } from '@core/state';
import { IconComponent } from '@ui/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { UiSelectComponent } from '@ui/select';
import { AccountsFachada } from '../../accounts-fachada';
import { agruparCuentasPorTipo } from './cuentas-tableta-logica';

@Component({
  selector: 'app-cuentas-tableta-lista',
  imports: [FormsModule, IconComponent, SearchFieldComponent, UiSelectComponent],
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'cuentas-tableta-lista' },
  template: `
    <div
      class="flex min-w-0 flex-wrap items-center gap-2"
      role="search"
      [attr.aria-label]="i18n.t('accounts.filters.ariaLabel')"
    >
      <fin-search-field
        class="min-w-40 basis-full [&_[data-slot=input-group]]:min-h-11 [&_[data-slot=input-group]]:rounded-xl [&_[data-slot=input-group]]:border-transparent [&_[data-slot=input-group]]:bg-muted"
        [value]="fachada.accountQuery()"
        (valueChange)="fachada.setAccountQuery($event)"
        [placeholder]="i18n.t('accounts.filters.search.placeholder')"
        [ariaLabel]="i18n.t('accounts.filters.search.label')"
      />
      <fin-select
        class="w-full"
        [ngModel]="fachada.accountType()"
        (ngModelChange)="fachada.setAccountType($event)"
        [options]="fachada.book.accountTypeOptions()"
        [ariaLabel]="i18n.t('accounts.filters.type.label')"
      />
    </div>
    @if (!grupos().length) {
      <p class="rounded-card bg-card p-6 text-center text-base text-muted-foreground shadow-card">
        {{ i18n.t('accounts.section.accountsEmpty') }}
      </p>
    }
    @for (grupo of grupos(); track grupo.tipo) {
      <section
        class="grid min-w-0 gap-1 overflow-hidden rounded-card bg-card pb-1 shadow-card"
        data-slot="grupo-de-cuentas"
        [attr.aria-label]="i18n.t('form.account.type.' + grupo.tipo)"
      >
        <header class="flex items-baseline justify-between gap-3 bg-muted/60 px-4 py-2">
          <h2 class="text-sm font-semibold">{{ i18n.t('form.account.type.' + grupo.tipo) }}</h2>
          <span class="text-sm font-semibold tabular-nums" [class.text-destructive]="grupo.subtotal < 0">{{
            fachada.store.money(grupo.subtotal)
          }}</span>
        </header>
        @for (cuenta of grupo.cuentas; track cuenta.id) {
          <button
            type="button"
            data-slot="fila-de-cuenta"
            class="grid min-h-16 w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2 text-start transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            [class.bg-accent]="seleccionada() === cuenta.id"
            [attr.aria-pressed]="seleccionada() === cuenta.id"
            (click)="elegir.emit(cuenta)"
          >
            <span class="grid size-10 place-items-center rounded-xl bg-accent text-primary">
              <fin-icon [name]="fachada.iconoDeCuenta(cuenta.type)" class="[--icon-size:20px]" />
            </span>
            <span class="grid min-w-0">
              <span class="truncate text-base font-semibold" [attr.title]="cuenta.name">{{ cuenta.name }}</span>
              <span class="truncate text-sm text-muted-foreground">{{ subtitulo(cuenta) }}</span>
            </span>
            <span class="text-end text-base font-bold whitespace-nowrap tabular-nums">{{ saldoTexto(cuenta) }}</span>
          </button>
        }
      </section>
    }
  `,
})
export class CuentasTabletaListaComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
  readonly seleccionada = input<string | null>(null);
  readonly elegir = output<Account>();

  protected readonly grupos = computed(() =>
    agruparCuentasPorTipo(this.fachada.filteredAccounts(), (cuenta) => this.saldoDe(cuenta)),
  );

  private saldoDe(cuenta: Account): number {
    return cuenta.type === 'credit' ? 0 - this.fachada.deudaDe(cuenta) || 0 : this.fachada.store.balance(cuenta);
  }

  protected saldoTexto(cuenta: Account): string {
    return this.fachada.store.money(this.saldoDe(cuenta), cuenta.currency);
  }

  protected subtitulo(cuenta: Account): string {
    const base = cuenta.institution || this.i18n.t('form.account.type.' + cuenta.type);
    return `${base}${cuenta.lastFour ? ' · •••• ' + cuenta.lastFour : ''}`;
  }
}
