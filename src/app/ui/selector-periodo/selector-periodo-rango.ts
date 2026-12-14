import { Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { DateFieldComponent } from '@ui/date-field/date-field';

@Component({
  selector: 'app-selector-periodo-rango',
  imports: [FormsModule, DateFieldComponent],
  host: { class: 'grid gap-3 sm:grid-cols-2' },
  templateUrl: './selector-periodo-rango.html',
})
export class SelectorPeriodoRangoComponent {
  protected readonly i18n = inject(I18nService);
  readonly desde = input.required<string>();
  readonly hasta = input.required<string>();
  readonly desdeChange = output<string>();
  readonly hastaChange = output<string>();
}
