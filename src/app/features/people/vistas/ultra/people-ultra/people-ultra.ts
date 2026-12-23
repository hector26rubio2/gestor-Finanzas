import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import type { Person } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';

import { AvatarInicialesComponent } from '@ui/avatar';
import { IconComponent } from '@ui/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { IndicadoresDePersonasComponent } from '../../../componentes/indicadores-de-personas/indicadores-de-personas';
import { PeopleFachada } from '../../../people.fachada';

const normalizar = (valor: string) =>
  valor
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase()
    .trim();

@Component({
  selector: 'app-people-ultra',
  imports: [
    NgTemplateOutlet,
    HlmButton,
    HlmTooltip,
    GraficaDeSaldosComponent,
    AvatarInicialesComponent,
    IconComponent,
    SearchFieldComponent,
    SegmentedComponent,
    AvisoOtrasMonedasComponent,
    IndicadoresDePersonasComponent,
    FormsModule,
    UiSelectComponent,
  ],
  templateUrl: './people-ultra.html',
  host: {
    class: 'flex h-full min-h-0 min-w-0 flex-1 flex-col',
    '[class.gap-3]': 'compacto()',
    '[class.gap-4]': '!compacto()',
    '[attr.data-slot]': "compacto() ? 'personas-directorio-compacto' : 'personas-ultra'",
  },
})
export class PeopleUltraComponent {
  readonly compacto = input(false);
  readonly orientacionTableta = input<'vertical' | 'horizontal' | null>(null);
  protected readonly enTableta = computed(() => this.orientacionTableta() !== null);
  protected readonly tabletaHorizontal = computed(() => this.orientacionTableta() === 'horizontal');
  protected readonly f = inject(PeopleFachada);
  protected readonly consulta = signal('');
  protected readonly personas = computed(() => {
    const busqueda = normalizar(this.consulta());
    return this.f.personasVisibles().filter((p) => !busqueda || normalizar(p.name).includes(busqueda));
  });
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

  protected readonly directorioCorto = computed(
    () => !this.f.cargando() && !this.mostrarPaginacion() && this.personas().length <= 5,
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

  protected readonly columnas = computed(
    () =>
      3 +
      Number(this.f.puedeVerDeudas()) +
      Number(this.f.puedeVerObligaciones()) +
      Number(this.f.puedeVerDeudas() && this.f.puedeVerObligaciones()),
  );

  protected abrir(persona: Person): void {
    this.f.elegir(persona.id);
    this.f.editar(persona.id);
  }
}
