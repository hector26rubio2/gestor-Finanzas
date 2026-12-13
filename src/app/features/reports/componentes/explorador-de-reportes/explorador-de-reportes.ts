import { Component, inject } from '@angular/core';
import { EditorDeVistaComponent } from '@shared/graficas';
import { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { ExploradorFachada } from '../../explorador.fachada';
import { ExploradorTabletaComponent } from '../explorador-tableta/explorador-tableta';
import { FiltrosDelExploradorComponent } from '../filtros-del-explorador/filtros-del-explorador';
import { FiltrosDelExploradorMovilComponent } from '../filtros-del-explorador-movil/filtros-del-explorador-movil';
import { TarjetasDelExploradorComponent } from '../tarjetas-del-explorador/tarjetas-del-explorador';

@Component({
  selector: 'fin-explorador-de-reportes',
  imports: [
    EditorDeVistaComponent,
    ExploradorTabletaComponent,
    FiltrosDelExploradorComponent,
    FiltrosDelExploradorMovilComponent,
    TarjetasDelExploradorComponent,
    VistasGuardadasComponent,
  ],
  templateUrl: './explorador-de-reportes.html',
  providers: [ExploradorFachada],
  host: { class: 'flex flex-col gap-3.5' },
})
export class ExploradorDeReportesComponent {
  protected readonly e = inject(ExploradorFachada);
}
