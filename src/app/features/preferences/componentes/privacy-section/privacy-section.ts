import { Component, computed, inject, input, signal } from '@angular/core';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { ApiRequestError } from '@core/api';
import { todayIso } from '@core/utils/dates';
import { TARJETA_PLANA } from '@ui/tarjeta-plana';
import { PreferencesFachada } from '../../preferences.fachada';

const ERROR_KEYS: Readonly<Record<string, string>> = {
  'account.delete.sole_owner': 'privacy.delete.error.soleOwner',
  'account.delete.super_admin': 'privacy.delete.error.superAdmin',
  'account.delete.confirmation_mismatch': 'privacy.delete.error.mismatch',
};

@Component({
  selector: 'app-privacy-section',
  imports: [HlmAlertDialogImports, HlmButton, HlmCard, HlmInput],
  templateUrl: './privacy-section.html',
})
export class PrivacySectionComponent {
  private readonly fachada = inject(PreferencesFachada);
  readonly i18n = this.fachada.i18n;
  readonly plano = input(false);
  protected readonly tarjetaPlana = TARJETA_PLANA;

  readonly exporting = signal<'personal' | 'historico' | null>(null);
  readonly deleting = signal(false);
  readonly dialogOpen = signal(false);
  readonly typedEmail = signal('');
  readonly errorMessage = signal('');
  readonly accountEmail = this.fachada.correoDeLaCuenta;
  readonly puedeEliminarCuenta = this.fachada.puedeEliminarCuenta;
  readonly confirmationMatches = computed(
    () => this.accountEmail() !== '' && this.typedEmail().trim().toLowerCase() === this.accountEmail().toLowerCase(),
  );

  async exportData(tipo: 'personal' | 'historico' = 'personal'): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(tipo);
    try {
      const blob = await this.fachada.exportarMisDatos(tipo === 'historico' ? 'v1' : undefined);
      const nombre = tipo === 'historico' ? 'finanzas-carga-historica-v1' : 'finanzas-datos';
      this.download(blob, `${nombre}-${todayIso()}.json`);
      this.fachada.avisar(this.i18n.t('privacy.export.done'));
    } catch {
      this.fachada.avisar(this.i18n.t('privacy.export.error'));
    } finally {
      this.exporting.set(null);
    }
  }

  openDialog(): void {
    if (!this.puedeEliminarCuenta()) return;
    this.typedEmail.set('');
    this.errorMessage.set('');
    this.dialogOpen.set(true);
  }

  onDialogState(state: 'open' | 'closed'): void {
    if (state === 'closed') this.dialogOpen.set(false);
  }

  onEmailInput(event: Event): void {
    this.typedEmail.set((event.target as HTMLInputElement).value);
  }

  async deleteAccount(context: { close: () => void }): Promise<void> {
    if (!this.puedeEliminarCuenta() || !this.confirmationMatches() || this.deleting()) return;
    this.deleting.set(true);
    this.errorMessage.set('');
    try {
      await this.fachada.eliminarMiCuenta(this.typedEmail().trim());
      context.close();
      await this.fachada.logout();
    } catch (error) {
      this.errorMessage.set(this.messageFor(error));
    } finally {
      this.deleting.set(false);
    }
  }

  private messageFor(error: unknown): string {
    const key = error instanceof ApiRequestError ? ERROR_KEYS[error.problem.code ?? ''] : undefined;
    return this.i18n.t(key ?? 'privacy.delete.error.generic');
  }

  private download(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
