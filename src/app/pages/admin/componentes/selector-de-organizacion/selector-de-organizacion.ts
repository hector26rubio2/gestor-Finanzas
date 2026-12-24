import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { AdminFachada } from '@pages/admin/admin.fachada';
import { UiSelectComponent } from '@ui/select';

@Component({
  selector: 'app-selector-de-organizacion',
  imports: [FormsModule, UiSelectComponent],
  host: { class: 'grid min-w-0 gap-1', 'data-slot': 'selector-organizacion' },
  template: `
    <div class="flex min-w-0 flex-wrap items-center justify-between gap-x-2 text-xs text-muted-foreground">
      <span>{{ i18n.t('admin.managedOrganization') }}</span>
      @if (conMiembros()) {
        <span>{{ i18n.t('admin.overview.members') }}: {{ cantidadDeMiembros() }}</span>
      }
    </div>
    @if (fachada.esSuperadmin()) {
      <fin-select
        class="min-w-0 [&_[data-slot=select-trigger]]:h-auto! [&_[data-slot=select-trigger]]:min-h-11 [&_[data-slot=select-value]]:line-clamp-none! [&_[data-slot=select-value]]:block! [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:text-start [&_[data-slot=select-value]]:whitespace-normal! [&_[data-slot=select-value]]:wrap-anywhere"
        [ariaLabel]="i18n.t('admin.managedOrganization')"
        [options]="fachada.organizationOptions()"
        [disabled]="!fachada.organizationOptions().length"
        [ngModel]="fachada.organizacionActual()?.id ?? ''"
        (ngModelChange)="fachada.elegirOrganizacion($event)"
      />
    } @else {
      <strong class="min-w-0 text-sm leading-snug wrap-anywhere" data-slot="nombre-organizacion">{{ nombre() }}</strong>
    }
  `,
})
export class SelectorDeOrganizacionComponent {
  readonly conMiembros = input(false);
  private readonly app = inject(AppStore);
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly nombre = computed(
    () => this.fachada.organizacionActual()?.name ?? this.app.organization()?.name ?? '',
  );
  protected readonly cantidadDeMiembros = computed(
    () => this.fachada.organizacionActual()?.memberCount ?? this.fachada.miembrosDeOrganizacion().length,
  );
}
