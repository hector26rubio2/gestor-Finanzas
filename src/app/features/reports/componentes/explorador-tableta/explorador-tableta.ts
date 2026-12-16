import { Component, inject } from '@angular/core';
import { SkeletonComponent } from '@ui/skeleton';
import { ErrorDeReporteComponent } from '../error-de-reporte';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { IconComponent } from '@ui/icon';
import { ExploradorFachada } from '../../explorador.fachada';
import { FiltrosDelExploradorTabletaComponent } from '../filtros-del-explorador-tableta/filtros-del-explorador-tableta';
import { VistasDelExploradorTabletaComponent } from '../vistas-del-explorador-tableta/vistas-del-explorador-tableta';

@Component({
  selector: 'app-explorador-tableta',
  imports: [
    SkeletonComponent,
    ErrorDeReporteComponent,
    FiltrosDelExploradorTabletaComponent,
    HlmButton,
    HlmPopoverImports,
    IconComponent,
    VistasDelExploradorTabletaComponent,
    VistasGuardadasComponent,
  ],
  templateUrl: './explorador-tableta.html',
  host: { class: 'block min-w-0', 'data-slot': 'explorador-tableta', '[attr.data-orientacion]': 'e.orientacion()' },
})
export class ExploradorTabletaComponent {
  protected readonly e = inject(ExploradorFachada);
}
