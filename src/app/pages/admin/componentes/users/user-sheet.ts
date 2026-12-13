import { Component, input, output } from '@angular/core';
import { ApiAdminUser } from '@core/api';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { FichaUsuarioComponent } from '@pages/admin/componentes/ficha-usuario/ficha-usuario';
@Component({
  selector: 'app-user-sheet',
  imports: [SheetPanelComponent, FichaUsuarioComponent],
  template: `<fin-sheet-panel [open]="!!user()" [title]="user()?.displayName ?? ''" (closed)="closed.emit()"
    ><app-ficha-usuario [usuario]="user()"
  /></fin-sheet-panel>`,
})
export class UserSheetComponent {
  readonly user = input.required<ApiAdminUser | null>();
  readonly closed = output<void>();
}
