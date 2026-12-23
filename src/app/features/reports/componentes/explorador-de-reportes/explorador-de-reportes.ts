import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { UiSelectComponent } from '@ui/select';
import { HojaComponent } from '@ui/hoja';
import { SkeletonComponent } from '@ui/skeleton';
import { ErrorDeReporteComponent } from '../error-de-reporte';
import { EditorDeVistaComponent } from '@shared/graficas';
import { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { ExploradorFachada } from '../../explorador.fachada';
import { HistorialDeCarteraComponent } from '../historial-de-cartera/historial-de-cartera';
import { ComparacionDelExploradorComponent } from '../comparacion-del-explorador/comparacion-del-explorador';
import { PuntualidadDeReportesComponent } from '../puntualidad-de-reportes/puntualidad-de-reportes';
import { DetalleDelExploradorComponent } from '../detalle-del-explorador/detalle-del-explorador';
import { ExploradorTabletaComponent } from '../explorador-tableta/explorador-tableta';
import { FiltrosDelExploradorComponent } from '../filtros-del-explorador/filtros-del-explorador';
import { FiltrosDelExploradorMovilComponent } from '../filtros-del-explorador-movil/filtros-del-explorador-movil';
import { TarjetasDelExploradorComponent } from '../tarjetas-del-explorador/tarjetas-del-explorador';

@Component({
  selector: 'fin-explorador-de-reportes',
  imports: [
    FormsModule,
    HlmInput,
    HlmButton,
    UiSelectComponent,
    HojaComponent,
    SkeletonComponent,
    ErrorDeReporteComponent,
    EditorDeVistaComponent,
    ExploradorTabletaComponent,
    FiltrosDelExploradorComponent,
    FiltrosDelExploradorMovilComponent,
    TarjetasDelExploradorComponent,
    DetalleDelExploradorComponent,
    PuntualidadDeReportesComponent,
    ComparacionDelExploradorComponent,
    HistorialDeCarteraComponent,
    VistasGuardadasComponent,
  ],
  templateUrl: './explorador-de-reportes.html',
  styles: [
    `
      [data-slot='explorador-busqueda']:focus-visible {
        outline: 2px solid var(--color-ring, var(--accent));
        outline-offset: -2px;
        box-shadow: none;
      }
    `,
  ],
  providers: [ExploradorFachada],
  host: {
    class: 'flex min-w-0 flex-col gap-3.5',
    '[class.min-h-0]': 'usarPaneles()',
    '[class.flex-1]': 'usarPaneles()',
    '[class.overflow-hidden]': 'usarPaneles()',
  },
})
export class ExploradorDeReportesComponent {
  readonly estructuraDeEscritorio = input(false);
  protected readonly e = inject(ExploradorFachada);
  protected readonly usarPaneles = computed(() => this.e.ultra() || this.estructuraDeEscritorio());
  protected readonly compacto = computed(() => this.e.escritorio() || this.estructuraDeEscritorio());
  protected readonly detalleMovil = signal(false);
  protected cerrarDetalleMovil(abierta: boolean): void {
    this.detalleMovil.set(abierta);
    if (!abierta) this.e.seleccion.set(null);
  }
  protected readonly apilado = computed(() => this.estructuraDeEscritorio() && !this.e.horizontal());

  constructor() {
    effect(() => this.e.estructuraDeEscritorio.set(this.estructuraDeEscritorio()));
    effect(() => {
      if (this.e.movil() && this.e.seleccion()) this.detalleMovil.set(true);
    });
  }
}
