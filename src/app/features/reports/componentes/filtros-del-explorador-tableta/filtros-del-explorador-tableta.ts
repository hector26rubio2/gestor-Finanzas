import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { DateFieldComponent } from '@ui/date-field';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { UiSelectComponent } from '@ui/select';
import { ExploradorFachada } from '../../explorador.fachada';

@Component({
  selector: 'app-filtros-del-explorador-tableta',
  imports: [DateFieldComponent, FieldComponent, FormsModule, HlmButton, IconComponent, UiSelectComponent],
  templateUrl: './filtros-del-explorador-tableta.html',
  host: { class: 'contents' },
})
export class FiltrosDelExploradorTabletaComponent {
  protected readonly e = inject(ExploradorFachada);
}
