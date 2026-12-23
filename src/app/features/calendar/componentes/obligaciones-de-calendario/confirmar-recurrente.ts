import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import type { ApiProjectedOccurrence } from '@core/api';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { CalendarFachada } from '../../calendar.fachada';
import { I18nService } from '@core/i18n';
import { hoyContableEnColombia } from '../../dominio/fecha-de-ocurrencia';

@Component({
  selector: 'fin-confirmar-recurrente',
  imports: [HlmButton, HlmInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <form
      class="mx-1 mb-2 grid gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-2 text-[var(--text)]"
      novalidate
      (submit)="confirmar($event, campo)"
      data-slot="confirmar-recurrente"
    >
      <p class="m-0 text-xs">
        {{ t('materializeAccounting', { date: fechaContable(item().occurrence) }) }}
      </p>
      <label class="grid gap-1 text-xs font-semibold">
        {{ t('occurredDate') }}
        <input
          #campo
          hlmInput
          type="date"
          class="h-8 min-w-0 max-w-full"
          [attr.max]="maximo"
          [attr.aria-describedby]="ayudaId"
          [attr.aria-invalid]="invalida() || null"
          [disabled]="guardando()"
          (input)="invalida.set(false)"
        />
      </label>
      <p [id]="ayudaId" class="m-0 text-xs text-[var(--muted)]">{{ t('occurredDateHelp') }}</p>
      @if (invalida()) {
        <p role="alert" class="m-0 text-xs font-medium text-[var(--danger)]">{{ t('occurredDateInvalid') }}</p>
      }
      <div class="flex flex-wrap justify-end gap-1.5">
        <button hlmBtn variant="outline" size="sm" type="button" [disabled]="guardando()" (click)="cerrar.emit()">
          {{ t('materializeCancel') }}
        </button>
        <button hlmBtn size="sm" type="submit" [disabled]="guardando()">
          {{ t(guardando() ? 'materializeSaving' : 'materializeConfirm') }}
        </button>
      </div>
    </form>
  `,
})
export class ConfirmarRecurrenteComponent {
  readonly item = input.required<ApiProjectedOccurrence>();
  readonly cerrar = output<void>();
  readonly materializar = input<((item: ApiProjectedOccurrence, fecha?: string) => Promise<boolean>) | undefined>(
    undefined,
  );
  protected readonly fachada = inject(CalendarFachada, { optional: true });
  private readonly i18n = inject(I18nService);
  protected readonly maximo = hoyContableEnColombia();
  protected readonly invalida = signal(false);
  protected readonly guardando = signal(false);
  private static siguienteId = 0;
  protected readonly ayudaId = 'ocurrencia-confirmacion-ayuda-' + ConfirmarRecurrenteComponent.siguienteId++;

  protected t(clave: string, datos?: Record<string, string | number>): string {
    return (this.fachada?.i18n ?? this.i18n).t('calendar.agenda.' + clave, datos);
  }

  protected fechaContable(fecha: string): string {
    return this.fachada?.fechaCorta(fecha) ?? fecha;
  }

  protected async confirmar(evento: SubmitEvent, campo: HTMLInputElement): Promise<void> {
    evento.preventDefault();
    if (this.guardando()) return;
    if (!campo.validity.valid) {
      this.invalida.set(true);
      campo.focus();
      return;
    }
    this.guardando.set(true);
    try {
      const materializar = this.materializar() ?? this.fachada?.materialize.bind(this.fachada);
      if (materializar && (await materializar(this.item(), campo.value || undefined))) this.cerrar.emit();
    } finally {
      this.guardando.set(false);
    }
  }
}
