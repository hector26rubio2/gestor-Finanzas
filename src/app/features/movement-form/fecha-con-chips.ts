import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChipFiltroComponent } from '@ui/chips';
import { DateFieldComponent } from '@ui/date-field';
import { I18nService } from '@core/i18n';
import { inject } from '@angular/core';
import { type ChipDeFecha, type ChipDeFechaRapida, chipDeFecha, fechaDeChip } from './chips-de-fecha';

let contador = 0;

@Component({
  selector: 'fin-fecha-con-chips',
  imports: [ChipFiltroComponent, DateFieldComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-2', 'data-slot': 'fecha-con-chips' },
  template: `
    <span class="text-xs font-medium text-muted-foreground" [id]="idEtiqueta">{{ etiqueta() }}</span>
    <div role="group" class="flex flex-wrap gap-2" data-slot="chips-de-fecha" [attr.aria-labelledby]="idEtiqueta">
      <fin-chip-filtro [activo]="activo() === 'hoy'" (pulsado)="elegirRapida('hoy')">{{
        i18n.t('day.today')
      }}</fin-chip-filtro>
      <fin-chip-filtro [activo]="activo() === 'ayer'" (pulsado)="elegirRapida('ayer')">{{
        i18n.t('day.yesterday')
      }}</fin-chip-filtro>
      <fin-chip-filtro [activo]="activo() === 'otra'" (pulsado)="otraPedida.set(true)">{{
        i18n.t('form.movement.date.other')
      }}</fin-chip-filtro>
    </div>
    @if (activo() === 'otra') {
      <fin-date-field
        [ariaLabel]="etiqueta()"
        [ngModel]="valor()"
        [ngModelOptions]="{ standalone: true }"
        (ngModelChange)="elegida.emit($event)"
      />
    }
    @if (error()) {
      <p class="text-xs text-destructive" role="alert">{{ error() }}</p>
    }
  `,
})
export class FechaConChipsComponent {
  protected readonly i18n = inject(I18nService);
  readonly valor = input.required<string>();
  readonly hoy = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly error = input('');
  readonly elegida = output<string>();

  protected readonly idEtiqueta = `fin-fecha-con-chips-${++contador}`;
  protected readonly otraPedida = signal(false);
  protected readonly activo = computed<ChipDeFecha>(() =>
    this.otraPedida() ? 'otra' : chipDeFecha(this.valor(), this.hoy()),
  );

  protected elegirRapida(chip: ChipDeFechaRapida): void {
    this.otraPedida.set(false);
    this.elegida.emit(fechaDeChip(chip, this.hoy()));
  }
}
