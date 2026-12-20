import { Component, effect, inject, viewChildren } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartComponent, GraficaFantasmaComponent, tipoFantasmaDe } from '@ui/chart';
import { IconComponent } from '@ui/icon';
import { ExploradorFachada } from '../../explorador.fachada';

@Component({
  selector: 'app-vistas-del-explorador-tableta',
  imports: [ChartComponent, GraficaFantasmaComponent, HlmButton, IconComponent],
  templateUrl: './vistas-del-explorador-tableta.html',
  host: { class: 'contents' },
})
export class VistasDelExploradorTabletaComponent {
  protected readonly e = inject(ExploradorFachada);
  protected readonly tipoFantasmaDe = tipoFantasmaDe;
  private readonly graficas = viewChildren(ChartComponent);

  constructor() {
    effect(() => this.e.graficas.set(this.graficas()));
  }
}
