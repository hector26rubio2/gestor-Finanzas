import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { IconComponent } from '@ui/icon';
import { MontoInputDirective } from '@ui/monto-input';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-abono',
  imports: [
    HlmTooltip,
    FormsModule,
    HlmButton,
    HlmInput,
    IconComponent,
    MontoInputDirective,
    UiSelectOrCreateComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './inspector-abono.html',
})
export class InspectorAbonoComponent {
  readonly f = inject(InspectorFachada);
  readonly Math = Math;
  readonly volver = output<void>();
}
