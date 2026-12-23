import { Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '@pages/admin/admin.fachada';
import { AppStore } from '@core/state';

@Component({
  selector: 'app-selector-de-organizacion',
  imports: [FormsModule, IconComponent, UiSelectComponent],
  host: { class: 'block min-w-0', 'data-slot': 'selector-organizacion' },
  template: `
    @if (tableta()) {
      <div class="grid min-w-0 gap-0.5" data-slot="organizacion-en-tableta">
        <div class="flex min-w-0 items-center justify-end gap-1.5 text-xs font-medium text-muted-foreground">
          <fin-icon name="organization" class="shrink-0" aria-hidden="true" />
          <span>{{ i18n.t('admin.managedOrganization') }}</span>
        </div>
        @if (fachada.esSuperadmin()) {
          <fin-select
            class="min-w-0 [&_[data-slot=select-trigger]]:h-auto! [&_[data-slot=select-trigger]]:min-h-11 [&_[data-slot=select-value]]:line-clamp-none! [&_[data-slot=select-value]]:block! [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:text-start [&_[data-slot=select-value]]:whitespace-normal! [&_[data-slot=select-value]]:[overflow-wrap:anywhere]"
            [ariaLabel]="i18n.t('admin.managedOrganization')"
            [options]="fachada.organizationOptions()"
            [ngModel]="fachada.organizacionActual()?.id ?? ''"
            (ngModelChange)="fachada.elegirOrganizacion($event)"
          />
        } @else {
          <strong
            class="block min-w-0 text-sm leading-snug whitespace-normal [overflow-wrap:anywhere]"
            data-slot="nombre-organizacion-tableta"
          >
            {{ nombreOrganizacionDeTableta() }}
          </strong>
        }
      </div>
    } @else if (!fachada.esSuperadmin()) {
      <div class="flex min-w-0 items-center gap-2 max-[599.98px]:flex-wrap" data-slot="organizacion-administrada-fija">
        <fin-icon name="organization" class="shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="shrink-0 text-xs font-medium text-muted-foreground">{{
          i18n.t('admin.managedOrganization')
        }}</span>
        <strong class="min-w-0 text-sm [overflow-wrap:anywhere] min-[600px]:truncate">{{
          nombreOrganizacionDeTableta()
        }}</strong>
      </div>
    } @else if (barra()) {
      <div class="flex min-w-0 items-center gap-2">
        <fin-icon name="organization" class="shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="shrink-0 text-xs font-medium text-muted-foreground">{{
          i18n.t('admin.managedOrganization')
        }}</span>
        <fin-select
          class="min-w-0 flex-1"
          [ariaLabel]="i18n.t('admin.managedOrganization')"
          [options]="fachada.organizationOptions()"
          [ngModel]="fachada.organizacionActual()?.id ?? ''"
          (ngModelChange)="fachada.elegirOrganizacion($event)"
        />
      </div>
    } @else if (compacto()) {
      <div
        data-slot="cabecera-organizacion"
        class="grid min-w-0 gap-1 rounded-xl border border-border bg-card px-3 py-2.5"
      >
        <div class="flex min-w-0 flex-wrap items-center justify-between gap-x-2 text-xs text-muted-foreground">
          <span>{{ i18n.t('admin.managedOrganization') }}</span>
          <span>{{ i18n.t('admin.overview.members') }}: {{ cantidadDeMiembros() }}</span>
        </div>
        <fin-select
          class="min-w-0 [&_[data-slot=select-trigger]]:h-auto! [&_[data-slot=select-trigger]]:min-h-11 [&_[data-slot=select-value]]:line-clamp-none! [&_[data-slot=select-value]]:block! [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:text-start [&_[data-slot=select-value]]:whitespace-normal! [&_[data-slot=select-value]]:[overflow-wrap:anywhere]"
          [ariaLabel]="i18n.t('admin.managedOrganization')"
          [options]="fachada.organizationOptions()"
          [disabled]="!fachada.organizationOptions().length"
          [ngModel]="fachada.organizacionActual()?.id ?? ''"
          (ngModelChange)="fachada.elegirOrganizacion($event)"
        />
      </div>
    } @else {
      <label class="grid gap-1.5 text-sm font-semibold">
        <span class="text-muted-foreground">{{ i18n.t('admin.managedOrganization') }}</span>
        <span
          class="grid min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-3"
        >
          <fin-icon name="organization" />
          <select
            class="min-h-11 w-full appearance-none bg-transparent font-semibold outline-none"
            [value]="fachada.organizacionActual()?.id ?? ''"
            (change)="fachada.elegirOrganizacion($any($event.target).value)"
          >
            @for (organizacion of fachada.organizations(); track organizacion.id) {
              <option [value]="organizacion.id" [selected]="organizacion.id === fachada.organizacionActual()?.id">
                {{ organizacion.name }}
              </option>
            }
          </select>
          <fin-icon name="chevronDown" />
        </span>
      </label>
    }
  `,
})
export class SelectorDeOrganizacionComponent {
  readonly compacto = input(false);
  readonly barra = input(false);
  readonly tableta = input(false);
  private readonly app = inject(AppStore);
  protected readonly nombreOrganizacionDeTableta = computed(
    () => this.fachada.organizacionActual()?.name ?? this.app.organization()?.name ?? '',
  );
  protected readonly cantidadDeMiembros = computed(
    () => this.fachada.organizacionActual()?.memberCount ?? this.fachada.miembrosDeOrganizacion().length,
  );
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
}
