import { Component, effect, inject, viewChildren } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { ChartComponent, GraficaFantasmaComponent, tipoFantasmaDe } from '@ui/chart';
import { AppStore } from '@core/state';
import type { VistaDeReporte } from '@shared/tablero/dashboard-layout.service';
import { BorradorDeInforme, MAX_GRAFICAS_DE_INFORME } from '../creador-de-informe/borrador-de-informe';
import { IconComponent } from '@ui/icon';
import { ExploradorFachada } from '../../explorador.fachada';

@Component({
  selector: 'app-tarjetas-del-explorador',
  imports: [
    HlmTooltip,
    ChartComponent,
    NgTemplateOutlet,
    FormsModule,
    UiSelectComponent,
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
  private readonly store = inject(AppStore);
  protected readonly borrador = inject(BorradorDeInforme);
  protected readonly maximoDeInforme = MAX_GRAFICAS_DE_INFORME;

  protected pasarAlInforme(vista: VistaDeReporte): void {
    if (!this.e.puedeCrearInforme() || !this.e.permiteGrafica(vista.config.tipo)) return;
    const primero = this.borrador.graficas().length === 0;
    if (!this.borrador.agregar(vista)) return;
    if (primero) {
      this.borrador.desde.set(this.e.rango().start);
      this.borrador.hasta.set(this.e.rango().end);
      this.borrador.cuenta.set(this.e.cuenta());
    }
    this.store.toast.set(this.e.i18n.t('reports.builder.added'));
  }

  constructor() {
    effect(() => this.e.graficas.set(this.graficas()));
  }
}
