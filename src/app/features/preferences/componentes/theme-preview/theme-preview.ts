import { Component, computed, inject, input } from '@angular/core';
import { buttonVariants } from '@spartan-ng/helm/button';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { I18nService } from '@core/i18n';
import { StoredPalette, variablesDePaleta } from '@core/state';
import { IconComponent } from '@ui/icon';

const BARRAS = [42, 68, 55, 80, 47, 90, 62];

@Component({
  selector: 'fin-theme-preview',
  imports: [HlmBadge, IconComponent],
  host: { class: '@container block min-w-0' },
  template: `
    <div
      class="grid grid-cols-[148px_minmax(0,1fr)] overflow-hidden rounded-lg bg-background font-sans text-foreground @max-[33rem]:grid-cols-1"
      [class]="ampliada() ? 'h-full min-h-0' : 'min-h-[340px]'"
      [style]="estilo()"
      role="img"
      [attr.aria-label]="i18n.t('preferences.preview.ariaLabel')"
    >
      <aside class="flex flex-col gap-1 border-r border-border bg-sidebar p-3 text-xs @max-[33rem]:hidden">
        <b class="mb-2 flex items-center gap-1.5 font-display text-xs"><fin-icon name="dashboard" /> Finanzas</b>
        <span
          class="rounded-md bg-sidebar-accent px-2 py-1.5 [overflow-wrap:anywhere] font-semibold text-sidebar-accent-foreground"
        >
          {{ i18n.t('preferences.preview.dashboard') }}
        </span>
        <span class="px-2 py-1.5 [overflow-wrap:anywhere] text-muted-foreground">{{
          i18n.t('preferences.preview.movements')
        }}</span>
        <span class="px-2 py-1.5 [overflow-wrap:anywhere] text-muted-foreground">{{
          i18n.t('preferences.preview.accounts')
        }}</span>
      </aside>
      <div
        class="flex min-w-0 flex-col gap-3 p-3.5"
        [class]="ampliada() ? '[@media(max-height:850px)]:gap-2 [@media(max-height:850px)]:p-2.5' : ''"
      >
        <header class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <small class="text-xs text-muted-foreground">{{ i18n.t('preferences.preview.label') }}</small>
            <h3 class="[overflow-wrap:anywhere] font-display text-sm font-semibold">{{ nombre() }}</h3>
          </div>
          <span [class]="botonPrincipal">
            <fin-icon name="plus" /> {{ i18n.t('preferences.preview.actionButton') }}
          </span>
        </header>
        <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2">
          <div class="rounded-lg border border-border bg-card p-2.5">
            <small class="text-xs text-muted-foreground">{{ i18n.t('preferences.preview.balance') }}</small>
            <b class="block text-sm">$12,4 M</b>
            <span hlmBadge class="mt-1 rounded-md text-xs">+8,4 %</span>
          </div>
          <div class="rounded-lg border border-border bg-card p-2.5">
            <small class="text-xs text-muted-foreground">{{ i18n.t('preferences.preview.expenses') }}</small>
            <b class="block text-sm text-destructive">$3,1 M</b>
            <span hlmBadge variant="secondary" class="mt-1 rounded-md text-xs">-2,1 %</span>
          </div>
          <div class="rounded-lg border border-border bg-muted p-2.5">
            <small class="text-xs text-muted-foreground">{{ i18n.t('preferences.preview.savings') }}</small>
            <b class="block text-sm text-success">32 %</b>
          </div>
        </div>
        <div
          data-slot="grafica-vista-previa-de-tema"
          class="flex h-[92px] items-end gap-1.5 rounded-lg border border-border bg-card p-2.5"
          [class]="
            ampliada() ? 'min-h-[92px] flex-1 [@media(max-height:850px)]:h-14 [@media(max-height:850px)]:min-h-14' : ''
          "
        >
          @for (alto of barras; track $index) {
            <i
              class="flex-1 rounded-t-sm"
              [class]="$index % 2 ? 'bg-primary' : 'bg-accent'"
              [style.height.%]="alto"
            ></i>
          }
        </div>
        <ul class="grid divide-y divide-border rounded-lg border border-border bg-card text-xs">
          <li class="flex justify-between px-2.5 py-1.5">
            <span>{{ i18n.t('preferences.preview.rowIncome') }}</span><b class="text-success">+$4,2 M</b>
          </li>
          <li class="flex justify-between px-2.5 py-1.5">
            <span>{{ i18n.t('preferences.preview.rowExpense') }}</span><b>-$180.000</b>
          </li>
        </ul>
        <div class="flex flex-wrap gap-2">
          <span class="flex-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-muted-foreground">
            {{ i18n.t('preferences.preview.search') }}
          </span>
          <span [class]="botonSecundario">
            {{ i18n.t('preferences.preview.secondaryButton') }}
          </span>
        </div>
      </div>
    </div>
  `,
})
export class ThemePreviewComponent {
  readonly i18n = inject(I18nService);
  readonly palette = input.required<StoredPalette>();
  readonly ampliada = input(false);
  readonly nombre = computed(() => this.palette().name ?? '');
  readonly barras = BARRAS;
  protected readonly botonPrincipal = buttonVariants({ size: 'sm' });
  protected readonly botonSecundario = buttonVariants({ variant: 'outline', size: 'sm' });
  readonly estilo = computed(() =>
    this.palette().custom === false ? {} : variablesDePaleta({ ...this.palette(), custom: true }),
  );
}
