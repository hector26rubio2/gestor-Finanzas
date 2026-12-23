import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { DateFieldComponent } from '@ui/date-field';
import { FieldComponent } from '@ui/field';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { ExploradorFachada } from '../../explorador.fachada';

@Component({
  selector: 'app-filtros-del-explorador-movil',
  imports: [DateFieldComponent, FieldComponent, FormsModule, HlmButton, HojaComponent, IconComponent],
  templateUrl: './filtros-del-explorador-movil.html',
  host: { class: 'contents' },
})
export class FiltrosDelExploradorMovilComponent {
  protected readonly e = inject(ExploradorFachada);
  protected readonly ultimoTramo = signal(false);

  protected actualizarTramo(carril: HTMLElement): void {
    this.ultimoTramo.set(carril.scrollLeft >= carril.scrollWidth - carril.clientWidth - 2);
  }

  protected moverFiltros(carril: HTMLElement): void {
    if (this.ultimoTramo()) {
      carril.scrollTo({ left: 0 });
    } else {
      carril.scrollBy({ left: carril.clientWidth * 0.8 });
    }
    this.actualizarTramo(carril);
  }
}
