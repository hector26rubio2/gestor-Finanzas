import { Component, computed, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';

import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented';
import { PeopleFachada } from '../../people.fachada';
import { AltaDePersonasComponent } from '../alta-de-personas/alta-de-personas';

@Component({
  selector: 'fin-directorio-de-personas',
  imports: [
    HlmButton,
    AvatarInicialesComponent,
    AltaDePersonasComponent,
    ChipEstadoComponent,
    SearchFieldComponent,
    SegmentedComponent,
    FormsModule,
    UiSelectComponent,
  ],
  templateUrl: './directorio-de-personas.html',
  host: {
    class: 'block min-w-0 rounded-card bg-card shadow-card',
    'data-slot': 'directorio-de-personas',
    'data-tour': 'personas-tabla',
  },
})
export class DirectorioDePersonasComponent {
  protected readonly f = inject(PeopleFachada);
  protected readonly consulta = signal('');
  protected readonly personas = computed(() => this.f.buscarPersonas(this.consulta()));
  private readonly paginaPedida = signal(1);
  protected readonly porPagina = signal(20);
  protected readonly tamanos = [10, 20, 50].map((cantidad) => ({ value: String(cantidad), label: String(cantidad) }));
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.personas().length / this.porPagina())));
  protected readonly pagina = computed(() => Math.min(this.paginaPedida(), this.paginas()));
  protected readonly inicio = computed(() => (this.pagina() - 1) * this.porPagina());
  protected readonly filas = computed(() => this.personas().slice(this.inicio(), this.inicio() + this.porPagina()));
  protected readonly mostrarPaginacion = computed(
    () => this.personas().length > 20 || (this.porPagina() !== 20 && this.personas().length > 0),
  );

  protected buscar(consulta: string): void {
    this.consulta.set(consulta);
    this.paginaPedida.set(1);
  }

  protected verOtraVista(vista: string): void {
    this.f.cambiarVista(vista);
    this.paginaPedida.set(1);
  }

  protected cambiarTamano(valor: string): void {
    const cantidad = Number(valor);
    if (![10, 20, 50].includes(cantidad)) return;
    this.porPagina.set(cantidad);
    this.paginaPedida.set(1);
  }

  protected mover(delta: number): void {
    this.paginaPedida.set(Math.min(this.paginas(), Math.max(1, this.pagina() + delta)));
  }
}
