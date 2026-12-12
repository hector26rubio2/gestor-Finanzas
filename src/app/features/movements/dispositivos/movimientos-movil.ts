import { AfterViewInit, Component, ElementRef, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipFiltroComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { P } from '@core/session';
import { OpcionDeCabecera, ponerAccionDeCabecera } from '@shared/header-actions.service';
import { MovimientosFachada, enfocarBusquedaSiPiden } from '../movimientos-fachada';
import { MovimientosHojaFiltrosComponent } from './movimientos-hoja-filtros';
import { MovimientosListaMovilComponent } from './movimientos-lista-movil';

@Component({
  selector: 'app-movimientos-movil',
  imports: [
    HlmButton,
    ChipFiltroComponent,
    IconComponent,
    SearchFieldComponent,
    SelectorPeriodoComponent,
    TiraDePestanasDirective,
    MovimientosHojaFiltrosComponent,
    MovimientosListaMovilComponent,
  ],
  templateUrl: './movimientos-movil.html',
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'movimientos-movil' },
})
export class MovimientosMovilComponent implements AfterViewInit {
  protected readonly f = inject(MovimientosFachada);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    ponerAccionDeCabecera(() => {
      const opciones = this.opcionesDeCabecera();
      return opciones.length
        ? {
            icono: 'more',
            etiqueta: this.f.i18n.t('movements.menu.label'),
            ejecutar: () => undefined,
            opciones,
          }
        : null;
    });
  }

  private opcionesDeCabecera(): OpcionDeCabecera[] {
    const t = (clave: string) => this.f.i18n.t(clave);
    const candidatas: (OpcionDeCabecera | false)[] = [
      this.f.can(P.movimientos.crear) && {
        icono: 'upload',
        etiqueta: t('workspace.actions.importCsv'),
        ejecutar: () => this.f.abrirImportar(),
      },
      this.f.can(P.movimientos.exportar) && {
        icono: 'download',
        etiqueta: t('workspace.actions.exportCsv'),
        ejecutar: () => this.f.exportMovements(),
      },
      this.f.can(P.cuentas.categorias.crear) && {
        icono: 'plus',
        etiqueta: t('workspace.actions.newCategory'),
        ejecutar: () => this.f.store.form.set({ kind: 'category' }),
      },
    ];
    return candidatas.filter((opcion): opcion is OpcionDeCabecera => !!opcion);
  }

  ngAfterViewInit(): void {
    enfocarBusquedaSiPiden(this.host.nativeElement, this.f);
  }
}
