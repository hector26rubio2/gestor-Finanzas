import { Component, effect, inject, viewChildren } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { ChartComponent, GraficaFantasmaComponent, tipoFantasmaDe } from '@ui/chart';
import { IconComponent } from '@ui/icon';
import { ExploradorFachada } from '../../explorador.fachada';

@Component({
  selector: 'app-tarjetas-del-explorador',
  imports: [
    ChartComponent,
    GraficaFantasmaComponent,
    HlmButton,
    HlmCard,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuTrigger,
    IconComponent,
  ],
  templateUrl: './tarjetas-del-explorador.html',
  host: { class: 'contents' },
})
export class TarjetasDelExploradorComponent {
  protected readonly e = inject(ExploradorFachada);
  protected readonly tipoFantasmaDe = tipoFantasmaDe;
  private readonly graficas = viewChildren(ChartComponent);

  constructor() {
    effect(() => this.e.graficas.set(this.graficas()));
  }
}
