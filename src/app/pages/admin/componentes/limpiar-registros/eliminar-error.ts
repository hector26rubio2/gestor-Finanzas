import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ApiClientError } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { IconComponent } from '@ui/icon';
import { LimpiezaRegistrosApi } from './limpieza-registros.api';

@Component({
  selector: 'app-admin-eliminar-error',
  imports: [ConfirmDialogComponent, HlmButton, IconComponent],
  template: `
    @if (permitido() && error().organizationId) {
      <button hlmBtn type="button" variant="outline" size="sm" [disabled]="ocupado()" (click)="pedir()">
        <fin-icon name="trash" /> {{ i18n.t('admin.cleanup.error.action') }}
      </button>
    }
    <fin-confirm-dialog
      [open]="!!destino()"
      [title]="i18n.t('admin.cleanup.error.action')"
      [description]="i18n.t('admin.cleanup.error.description', { error: destino()?.nombre ?? '' })"
      [confirmLabel]="i18n.t('admin.cleanup.error.confirm')"
      [cancelLabel]="i18n.t('admin.common.cancel')"
      (dismissed)="destino.set(null)"
      (confirmed)="borrar()"
    />
  `,
})
export class EliminarErrorComponent {
  private readonly api = inject(LimpiezaRegistrosApi);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly app = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly error = input.required<ApiClientError>();
  readonly eliminado = output<string>();
  readonly permitido = computed(() => this.caps.allows(P.administracion.errores.eliminar));
  readonly destino = signal<{ id: string; organizationId: string; nombre: string } | null>(null);
  readonly ocupado = signal(false);

  pedir(): void {
    const error = this.error();
    if (this.permitido() && error.organizationId) {
      this.destino.set({ id: error.id, organizationId: error.organizationId, nombre: error.title || error.message });
    }
  }

  async borrar(): Promise<void> {
    const destino = this.destino();
    this.destino.set(null);
    if (!destino || !this.permitido() || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.api.eliminarError(destino.id, destino.organizationId);
      this.app.toast.set(this.i18n.t('admin.cleanup.error.done'));
      this.eliminado.emit(destino.id);
    } catch {
      this.app.toast.set(this.i18n.t('admin.cleanup.error.failed'));
    } finally {
      this.ocupado.set(false);
    }
  }
}
