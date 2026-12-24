import { Component, computed, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { AjusteDeAparienciaComponent } from '../ajuste-de-apariencia/ajuste-de-apariencia';
import { DetalleDeSeccionComponent } from '../detalle-de-seccion/detalle-de-seccion';
import { NavegacionDePreferenciasComponent } from '../navegacion-de-preferencias/navegacion-de-preferencias';
import { ThemePreviewComponent } from '../theme-preview/theme-preview';
import { ThemeStudioComponent } from '../theme-studio/theme-studio';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-preferencias-en-columnas',
  imports: [
    AjusteDeAparienciaComponent,
    DetalleDeSeccionComponent,
    NavegacionDePreferenciasComponent,
    ThemePreviewComponent,
    ThemeStudioComponent,
  ],
  host: { class: 'block min-w-0 pb-8', '[attr.data-orientacion]': 'fachada.orientacion()' },
  template: `
    <div class="grid min-w-0 items-start gap-3.5" [class]="columnas()">
      <app-navegacion-de-preferencias
        class="sticky top-0 max-h-[calc(100dvh-7rem)] overflow-y-auto"
        [soloIconos]="angosta()"
      />
      <div class="@container min-w-0" data-slot="seccion-abierta">
        @if (!enTema()) {
          <app-detalle-de-seccion [seccion]="fachada.seccion()" [amplio]="!tableta()" />
        } @else if (ultra()) {
          <div class="grid items-start gap-3.5 grid-cols-[minmax(20rem,1fr)_minmax(0,2.4fr)]">
            <app-ajuste-de-apariencia [conAccesoAEstudio]="false" />
            <fin-theme-studio />
          </div>
        } @else if (fachada.seccion() === 'studio') {
          <fin-theme-studio />
        } @else {
          <div class="grid items-start gap-3.5 @min-[42rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <app-ajuste-de-apariencia />
            <fin-theme-preview [palette]="fachada.paletaActual()" />
          </div>
        }
      </div>
    </div>
  `,
})
export class PreferenciasEnColumnasComponent {
  private readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly ultra = computed(() => this.pantalla.dispositivo() === 'ultra');
  protected readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  protected readonly angosta = computed(() => this.tableta() && !this.fachada.horizontal());
  protected readonly enTema = computed(() => ['appearance', 'studio'].includes(this.fachada.seccion()));
  protected readonly columnas = computed(() =>
    this.angosta() ? 'grid-cols-[4.5rem_minmax(0,1fr)]' : 'grid-cols-[clamp(13rem,18vw,17rem)_minmax(0,1fr)]',
  );
}
