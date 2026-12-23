import { Component, computed, inject, input, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';

@Component({
  selector: 'app-admin-heredar-bandera',
  imports: [HlmButton, ConfirmDialogComponent],
  template: `
    @if (disponible()) {
      <button
        hlmBtn
        type="button"
        variant="outline"
        size="sm"
        class="min-h-9 pointer-coarse:min-h-11 text-xs"
        [disabled]="ocupado()"
        (click)="pedir()"
      >
        {{ i18n.t('admin.flags.inherit') }}
      </button>
    }
    <fin-confirm-dialog
      [open]="!!destino()"
      [title]="i18n.t('admin.flags.inherit')"
      [description]="descripcion()"
      [confirmLabel]="i18n.t('admin.flags.inherit')"
      [cancelLabel]="i18n.t('admin.common.cancel')"
      tone="default"
      (confirmed)="confirmar()"
      (dismissed)="destino.set(null)"
    />
  `,
})
export class HeredarBanderaComponent {
  private readonly flags = inject(AdminFlagsStore);
  private readonly comandos = inject(AdminCommands);
  private readonly labels = inject(AdminLabels);
  readonly i18n = inject(I18nService);
  readonly key = input.required<string>();
  readonly organizationId = input.required<string>();
  readonly organizationName = input.required<string>();
  readonly ocupado = signal(false);
  readonly destino = signal<{ key: string; id: string; name: string; expected: boolean } | null>(null);
  readonly disponible = computed(() => this.flags.herenciaDisponible(this.key(), this.organizationId()));
  readonly descripcion = computed(() => {
    const destino = this.destino();
    return destino
      ? this.i18n.t('admin.flags.inheritConfirm', {
          name: this.labels.feature(destino.key),
          organization: destino.name,
          state: this.i18n.t(destino.expected ? 'admin.common.enabled' : 'admin.common.disabled'),
        })
      : '';
  });

  pedir(): void {
    const flag = this.disponible();
    if (flag?.inheritedEnabled !== undefined && !this.ocupado())
      this.destino.set({
        key: this.key(),
        id: this.organizationId(),
        name: this.organizationName(),
        expected: flag.inheritedEnabled,
      });
  }

  async confirmar(): Promise<void> {
    const destino = this.destino();
    this.destino.set(null);
    if (!destino || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.comandos.restaurarHerencia(destino.key, destino.id, destino.expected);
    } finally {
      this.ocupado.set(false);
    }
  }
}
