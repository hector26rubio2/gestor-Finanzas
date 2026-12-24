import { Component, computed, inject, input } from '@angular/core';
import { buttonVariants } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { StoredPalette, variablesDePaleta } from '@core/state';
import { IconComponent } from '@ui/icon';

@Component({
  selector: 'fin-theme-preview',
  imports: [IconComponent],
  host: {
    class: 'grid min-w-0 content-start gap-3',
    '[class]': "plano() ? '' : 'rounded-card bg-card p-5 shadow-card'",
  },
  template: `
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-base font-bold">{{ i18n.t('preferences.preview.title') }}</h2>
      <span class="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary wrap-anywhere">{{
        nombre()
      }}</span>
    </header>
    <div
      class="grid min-w-0 gap-3 rounded-card bg-background p-3.5 font-sans text-foreground"
      [style]="estilo()"
      role="img"
      [attr.aria-label]="i18n.t('preferences.preview.ariaLabel')"
    >
      <b class="flex items-center gap-2 font-display text-sm text-foreground"
        ><fin-icon name="dashboard" class="text-primary" /> Finanzas</b
      >
      <div class="grid gap-2 rounded-card bg-card p-3.5 shadow-card">
        <small class="text-xs text-muted-foreground">{{ i18n.t('preferences.preview.balance') }}</small>
        <b class="text-xl tabular-nums">$ 6.420.300</b>
        <div class="grid grid-cols-2 gap-2 text-sm">
          <span class="grid"
            ><small class="text-xs text-muted-foreground">{{ i18n.t('preferences.categories.income') }}</small
            ><b class="text-success tabular-nums">+$ 5.000.000</b></span
          >
          <span class="grid"
            ><small class="text-xs text-muted-foreground">{{ i18n.t('preferences.preview.expenses') }}</small
            ><b class="text-destructive tabular-nums">−$ 1.840.200</b></span
          >
        </div>
      </div>
      <b class="text-sm">{{ i18n.t('preferences.preview.movements') }}</b>
      <ul class="grid divide-y divide-border rounded-card bg-card px-3.5 text-sm shadow-card">
        <li class="flex items-center gap-3 py-2.5">
          <span class="grid size-9 flex-none place-items-center rounded-xl bg-success/10 text-success"
            ><fin-icon name="cash"
          /></span>
          <span class="min-w-0 flex-1">{{ i18n.t('preferences.preview.rowIncome') }}</span><b
            class="text-success tabular-nums"
            >+$ 5.000.000</b
          >
        </li>
        <li class="flex items-center gap-3 py-2.5">
          <span class="grid size-9 flex-none place-items-center rounded-xl bg-destructive/10 text-destructive"
            ><fin-icon name="tag"
          /></span>
          <span class="min-w-0 flex-1">{{ i18n.t('preferences.preview.rowExpense') }}</span><b
            class="text-destructive tabular-nums"
            >−$ 184.200</b
          >
        </li>
      </ul>
      <div class="grid grid-cols-2 gap-2">
        <span [class]="botonSecundario">{{ i18n.t('preferences.preview.secondaryButton') }}</span>
        <span [class]="botonPrincipal"><fin-icon name="plus" /> {{ i18n.t('preferences.preview.actionButton') }}</span>
      </div>
    </div>
  `,
})
export class ThemePreviewComponent {
  readonly i18n = inject(I18nService);
  readonly palette = input.required<StoredPalette>();
  readonly plano = input(false);
  readonly nombre = computed(() => this.palette().name ?? '');
  protected readonly botonPrincipal = buttonVariants({ class: 'min-h-11 rounded-xl whitespace-normal' });
  protected readonly botonSecundario = buttonVariants({
    variant: 'secondary',
    class: 'min-h-11 rounded-xl whitespace-normal',
  });
  readonly estilo = computed(() =>
    this.palette().custom === false ? {} : variablesDePaleta({ ...this.palette(), custom: true }),
  );
}
