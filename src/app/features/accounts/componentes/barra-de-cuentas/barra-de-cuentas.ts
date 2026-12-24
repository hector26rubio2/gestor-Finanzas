import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { UiSelectComponent } from '@ui/select';
import { AccountsFachada } from '../../accounts.fachada';
import { CuentasInactivasComponent } from '../cuentas-inactivas/cuentas-inactivas';

const UMBRAL_PARA_BUSCAR = 6;

@Component({
  selector: 'app-barra-de-cuentas',
  imports: [CuentasInactivasComponent, FormsModule, HlmButton, IconComponent, SearchFieldComponent, UiSelectComponent],
  host: {
    class: 'flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-2',
    'data-slot': 'barra-de-cuentas',
  },
  template: `
    <div
      class="flex min-w-0 flex-wrap items-center gap-2"
      role="search"
      [attr.aria-label]="i18n.t('accounts.filters.ariaLabel')"
    >
      <fin-select
        class="w-40 [&_[data-slot=select-trigger]]:min-h-11 [&_[data-slot=select-trigger]]:rounded-full"
        [ngModel]="fachada.accountType()"
        (ngModelChange)="fachada.setAccountType($event)"
        [options]="fachada.book.accountTypeOptions()"
        [ariaLabel]="i18n.t('accounts.filters.type.label')"
      />
      @if (hayMuchas()) {
        <fin-search-field
          class="w-56 max-w-full"
          [value]="fachada.accountQuery()"
          (valueChange)="fachada.setAccountQuery($event)"
          [placeholder]="i18n.t('accounts.filters.search.placeholder')"
          [ariaLabel]="i18n.t('accounts.filters.search.label')"
        />
      }
      <fin-cuentas-inactivas />
    </div>
    @if (fachada.puedeCrear()) {
      <div class="flex min-w-0 flex-wrap gap-2">
        <button
          hlmBtn
          variant="secondary"
          type="button"
          class="min-h-11 gap-2 rounded-xl px-4 font-semibold"
          data-slot="agregar-tarjeta"
          (click)="fachada.crearCuenta('credit')"
        >
          <fin-icon name="accounts" />{{ i18n.t('form.movement.account.addCard') }}
        </button>
        <button
          hlmBtn
          variant="secondary"
          type="button"
          class="min-h-11 gap-2 rounded-xl px-4 font-semibold"
          data-slot="agregar-cuenta"
          data-tour="cuentas-nueva"
          (click)="fachada.crearCuenta()"
        >
          <fin-icon name="plus" />{{ i18n.t('workspace.actions.newAccount') }}
        </button>
      </div>
    }
  `,
})
export class BarraDeCuentasComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
  protected readonly hayMuchas = computed(
    () => this.fachada.cantidadDeCuentas() > UMBRAL_PARA_BUSCAR || !!this.fachada.accountQuery(),
  );
}
