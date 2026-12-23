import { A11yModule } from '@angular/cdk/a11y';
import { MovimientosCompromisosComponent } from '../../../componentes/movimientos-compromisos/movimientos-compromisos';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PREFERENCES } from '@core/utils/preferencias';
import { textoDetalladoDelPeriodo } from '@ui/selector-periodo/periodo';
import { UiSelectComponent } from '@ui/select';
import { AfterViewInit, Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IconComponent } from '@ui/icon/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { MovementsFachada, enfocarBusquedaSiPiden } from '../../../movements.fachada';
import { MovimientosDetalleComponent } from '../../../componentes/movimientos-detalle/movimientos-detalle';
import { MovimientosFiltrosComponent } from '../../../componentes/movimientos-filtros/movimientos-filtros';
import { MovimientosTablaComponent } from '../../../componentes/tabla-de-movimientos/tabla-de-movimientos';
import { MovimientosResumenComponent } from '../../../componentes/movimientos-resumen/movimientos-resumen';

import { MovimientosFlujoDeCuentasComponent } from '../../../componentes/movimientos-flujo-de-cuentas/movimientos-flujo-de-cuentas';

@Component({
  selector: 'app-movimientos-tableta',
  imports: [
    A11yModule,
    MovimientosFlujoDeCuentasComponent,
    MovimientosCompromisosComponent,
    HlmButton,
    NgTemplateOutlet,
    FormsModule,
    UiSelectComponent,
    HlmPopoverImports,
    IconComponent,
    SearchFieldComponent,
    SegmentedComponent,
    MovimientosDetalleComponent,
    MovimientosFiltrosComponent,
    MovimientosTablaComponent,
    MovimientosResumenComponent,
  ],
  templateUrl: './movimientos-tableta.html',
  host: {
    class: 'flex min-h-0 min-w-0 flex-col',
    '[style.height.px]': 'altoDisponible()',
    '[style.max-height.px]': 'altoDisponible()',
    'data-slot': 'movimientos-tableta',
    '[attr.data-orientacion]': 'f.orientacion()',
  },
})
export class MovimientosTabletaComponent implements AfterViewInit {
  protected readonly f = inject(MovementsFachada);
  private readonly preferencias = inject(PREFERENCES);
  protected readonly periodoRapido = computed(() =>
    this.f.periodosRapidos().some((opcion) => opcion.value === this.f.periodo()),
  );
  protected readonly opcionesDePeriodo = computed(() => {
    const opciones = this.f.periodosRapidos();
    const actual = this.f.periodo();
    return this.periodoRapido()
      ? opciones
      : [
          ...opciones,
          {
            value: actual,
            label: textoDetalladoDelPeriodo(this.f.seleccion(), this.preferencias().locale, (n) =>
              this.f.i18n.t('periodSelector.weekLabel', { n }),
            ),
          },
        ];
  });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);
  protected readonly altoDisponible = signal<number | null>(null);

  constructor() {
    ponerAccionDeCabecera(() => this.f.accionDeCabecera());
  }

  ngAfterViewInit(): void {
    const elemento = this.host.nativeElement;
    enfocarBusquedaSiPiden(elemento, this.f);
    const area = elemento.closest('main') ?? elemento.parentElement;
    let frame = 0;
    const actualizar = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const inicio = elemento.getBoundingClientRect().top;
        const visor = window.visualViewport;
        const finPantalla = visor ? visor.offsetTop + visor.height : window.innerHeight;
        const fin = Math.min(finPantalla, area?.getBoundingClientRect().bottom ?? finPantalla);
        const margen = area ? parseFloat(getComputedStyle(area).paddingBottom) || 0 : 0;
        if (fin > inicio) this.altoDisponible.set(Math.floor(fin - inicio - margen));
      });
    };
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(actualizar);
    if (area) observador?.observe(area);
    if (elemento.parentElement && elemento.parentElement !== area) observador?.observe(elemento.parentElement);
    window.addEventListener('resize', actualizar);
    window.visualViewport?.addEventListener('resize', actualizar);
    this.destroy.onDestroy(() => {
      cancelAnimationFrame(frame);
      observador?.disconnect();
      window.removeEventListener('resize', actualizar);
      window.visualViewport?.removeEventListener('resize', actualizar);
    });
    actualizar();
  }
}
