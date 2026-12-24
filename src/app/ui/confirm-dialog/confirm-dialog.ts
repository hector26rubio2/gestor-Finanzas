import { Component, input, output } from '@angular/core';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';

@Component({
  selector: 'fin-confirm-dialog',
  imports: [HlmAlertDialogImports],
  template: `
    <hlm-alert-dialog
      [state]="open() ? 'open' : 'closed'"
      [disableClose]="busy()"
      (stateChanged)="onStateChanged($event)"
    >
      <hlm-alert-dialog-content *hlmAlertDialogPortal="let ctx" [attr.aria-busy]="busy() || null">
        <hlm-alert-dialog-header>
          <h2 hlmAlertDialogTitle>{{ title() }}</h2>
          <p hlmAlertDialogDescription>{{ description() }}</p>
        </hlm-alert-dialog-header>
        <ng-content />
        <hlm-alert-dialog-footer>
          <button hlmAlertDialogCancel [disabled]="busy()">{{ cancelLabel() }}</button>
          <button
            hlmAlertDialogAction
            [variant]="tone()"
            [disabled]="busy() || confirmDisabled()"
            (click)="confirm(ctx)"
          >
            {{ confirmLabel() }}
          </button>
        </hlm-alert-dialog-footer>
      </hlm-alert-dialog-content>
    </hlm-alert-dialog>
  `,
})
export class ConfirmDialogComponent {
  readonly open = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input.required<string>();
  readonly tone = input<'destructive' | 'default'>('destructive');
  readonly autoClose = input(true);
  readonly confirmDisabled = input(false);
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly dismissed = output<void>();

  private accepted = false;

  protected confirm(context: { close: () => void }): void {
    if (this.busy() || this.confirmDisabled()) return;
    this.accepted = this.autoClose();
    this.confirmed.emit();
    if (this.autoClose()) context.close();
  }

  protected onStateChanged(state: 'open' | 'closed'): void {
    if (state !== 'closed') return;
    const wasAccepted = this.accepted;
    this.accepted = false;
    if (!wasAccepted) this.dismissed.emit();
  }
}
