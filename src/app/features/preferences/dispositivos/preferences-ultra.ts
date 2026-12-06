import { Component, computed, inject } from '@angular/core';
import { PreferencesFachada, Seccion } from '../preferences-fachada';
import { DetalleDeSeccionComponent } from '../partes/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../partes/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../partes/perfil-de-usuario';
import { ThemeStudioComponent } from '../theme-studio/theme-studio';

@Component({
  selector: 'app-preferences-ultra',
  imports: [DetalleDeSeccionComponent, ListaDeSeccionesComponent, PerfilDeUsuarioComponent, ThemeStudioComponent],
  host: {
    class: 'grid min-w-0 grid-cols-[16rem_minmax(0,36rem)_minmax(0,1fr)] items-start gap-6',
    'data-slot': 'preferencias-ultra',
  },
  template: `
    <div class="sticky top-4 flex min-w-0 flex-col gap-4">
      <app-perfil-de-usuario [grande]="false" />
      <app-lista-de-secciones
        [marcarActiva]="true"
        [conChevron]="false"
        [ocultas]="ocultas"
        (elegida)="fachada.seccion.set($event)"
      />
    </div>
    <app-detalle-de-seccion [seccion]="seccionVisible()" />
    <section
      class="sticky top-4 flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5"
      data-slot="estudio-en-vivo"
      [attr.aria-label]="fachada.i18n.t('preferences.studio.title')"
    >
      <header>
        <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.studio.title') }}</h2>
        <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.studio.description') }}</p>
      </header>
      <fin-theme-studio />
    </section>
  `,
})
export class PreferencesUltraComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly ocultas: readonly Seccion[] = ['studio'];
  protected readonly seccionVisible = computed<Seccion>(() =>
    this.fachada.seccion() === 'studio' ? 'appearance' : this.fachada.seccion(),
  );
}
