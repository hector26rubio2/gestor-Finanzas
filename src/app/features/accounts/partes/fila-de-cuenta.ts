import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Account, AppStore } from '@core/state';
import { IconComponent } from '@ui/icon/icon';
import { AccountsFachada } from '../accounts-fachada';

@Component({
  selector: 'fin-cuenta-fila',
  imports: [IconComponent],
  host: { class: 'block min-w-0' },
  template: `
    <button
      type="button"
      data-slot="fila-de-cuenta"
      class="flex min-h-16 w-full items-center gap-3 px-3.5 py-2.5 text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      [class.bg-accent]="seleccionada()"
      [attr.aria-current]="seleccionada() ? 'true' : null"
      (click)="elegir.emit(cuenta())"
    >
      <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
        <fin-icon [name]="fachada.iconoDeCuenta(cuenta().type)" class="[--icon-size:22px]" />
      </span>
      <span class="grid min-w-0 flex-1">
        <span class="line-clamp-2 text-sm font-semibold break-words">{{ cuenta().name }}</span>
        <span class="truncate text-xs text-muted-foreground">{{ subtitulo() }}</span>
      </span>
      <span class="shrink-0 text-end text-sm font-bold tabular-nums">{{
        store.money(store.balance(cuenta()), cuenta().currency)
      }}</span>
      <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
    </button>
  `,
})
export class FilaDeCuentaComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  readonly cuenta = input.required<Account>();
  readonly elegir = output<Account>();
  protected readonly seleccionada = computed(() => this.fachada.selectedAccountFilter() === this.cuenta().id);
  protected readonly subtitulo = computed(() => {
    const cuenta = this.cuenta();
    return `${cuenta.institution || this.i18n.t('form.account.type.' + cuenta.type)}${cuenta.lastFour ? ' · •••• ' + cuenta.lastFour : ''}`;
  });
}
