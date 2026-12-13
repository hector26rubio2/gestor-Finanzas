import { Component, computed, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada, type Seccion } from '../preferences-fachada';
import { DetalleDeSeccionComponent } from '../partes/detalle-de-seccion';
import { FilaDeAjusteComponent } from '../partes/fila-de-ajuste';
import { HojaDeSeleccionComponent } from '../partes/hoja-de-seleccion';
import { HojaDeTemaComponent } from '../partes/hoja-de-tema';
import { ListaDeSeccionesComponent } from '../partes/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../partes/perfil-de-usuario';

type Ajuste = 'idioma' | 'moneda' | 'fuente' | 'densidad';

const SUBTITULOS: Readonly<Partial<Record<Seccion, string>>> = {
  studio: 'preferences.studio.description',
  categories: 'preferences.categories.description',
  data: 'preferences.localData.description',
  tutorial: 'tutorial.settings.descriptionCenter',
};

@Component({
  selector: 'app-preferences-movil',
  imports: [
    DetalleDeSeccionComponent,
    FilaDeAjusteComponent,
    HlmButton,
    HojaComponent,
    HojaDeSeleccionComponent,
    HojaDeTemaComponent,
    IconComponent,
    ListaDeSeccionesComponent,
    PerfilDeUsuarioComponent,
  ],
  host: {
    class:
      'flex min-w-0 flex-col gap-5 min-[600px]:grid min-[600px]:grid-cols-2 min-[600px]:items-start min-[600px]:gap-x-6',
    'data-slot': 'preferencias-movil',
  },
  template: `
    <section class="flex flex-col gap-2" aria-labelledby="grupo-cuenta">
      <h2 id="grupo-cuenta" class="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {{ fachada.i18n.t('preferences.group.account') }}
      </h2>
      <app-perfil-de-usuario [conChevron]="true" />
    </section>
    <section class="flex flex-col gap-2" aria-labelledby="grupo-personalizacion">
      <h2 id="grupo-personalizacion" class="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {{ fachada.i18n.t('preferences.group.personalization') }}
      </h2>
      <ul class="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card" data-slot="ajustes-rapidos">
        <li data-tour="preferencias-tema">
          <app-fila-de-ajuste
            icono="sunMoon"
            [etiqueta]="fachada.i18n.t('preferences.quick.theme')"
            [valor]="fachada.temaActual().nombre"
            (pulsada)="hojaDeTema.set(true)"
          />
        </li>
        <li data-tour="preferencias-idioma">
          <app-fila-de-ajuste
            icono="globe"
            [etiqueta]="fachada.i18n.t('preferences.language.label')"
            [valor]="fachada.nombreDeIdioma()"
            (pulsada)="ajusteAbierto.set('idioma')"
          />
        </li>
        <li>
          <app-fila-de-ajuste
            icono="cash"
            [etiqueta]="fachada.i18n.t('preferences.quick.currency')"
            [valor]="fachada.store.baseCurrency()"
            (pulsada)="ajusteAbierto.set('moneda')"
          />
        </li>
        <li>
          <app-fila-de-ajuste
            icono="paintbrush"
            [etiqueta]="fachada.i18n.t('preferences.font.label')"
            [valor]="fachada.nombreDeFuente()"
            (pulsada)="ajusteAbierto.set('fuente')"
          />
        </li>
        <li data-tour="preferencias-densidad">
          <app-fila-de-ajuste
            icono="ruler"
            [etiqueta]="fachada.i18n.t('preferences.density.label')"
            [valor]="fachada.nombreDeDensidad()"
            (pulsada)="ajusteAbierto.set('densidad')"
          />
        </li>
      </ul>
    </section>
    @if (hayFinanzas()) {
      <section class="flex flex-col gap-2" aria-labelledby="grupo-finanzas">
        <h2 id="grupo-finanzas" class="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {{ fachada.i18n.t('preferences.group.finance') }}
        </h2>
        <app-lista-de-secciones
          [movil]="true"
          [solo]="seccionesDeFinanzas"
          [etiqueta]="fachada.i18n.t('preferences.group.finance')"
          (elegida)="fachada.abrirSeccion($event)"
        />
      </section>
    }
    <section class="flex flex-col gap-2" aria-labelledby="grupo-datos-y-ayuda">
      <h2 id="grupo-datos-y-ayuda" class="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {{ fachada.i18n.t('preferences.group.dataHelp') }}
      </h2>
      <app-lista-de-secciones
        [movil]="true"
        [solo]="seccionesDeDatosYAyuda"
        [etiqueta]="fachada.i18n.t('preferences.group.dataHelp')"
        (elegida)="fachada.abrirSeccion($event)"
      />
    </section>
    <fin-hoja
      [abierta]="detalleVisible()"
      (abiertaChange)="cambiarDetalle($event)"
      [titulo]="tituloDeLaHoja()"
      [subtitulo]="subtituloDeLaHoja()"
    >
      @if (detalleVisible()) {
        <app-detalle-de-seccion [seccion]="fachada.seccion()" [conSelectorDeModo]="false" [plano]="true" />
      }
      @if (fachada.seccion() === 'categories' && fachada.can(fachada.P.cuentas.categorias.crear)) {
        <button
          hojaPie
          hlmBtn
          type="button"
          class="min-h-11 w-full"
          data-testid="nueva-categoria"
          (click)="crearCategoria()"
        >
          <fin-icon name="plus" /> {{ fachada.i18n.t('preferences.categories.newButton') }}
        </button>
      }
      @if (fachada.seccion() === 'organization' && fachada.can(fachada.P.organizacion.miembros.crear)) {
        <button
          hojaPie
          hlmBtn
          type="submit"
          form="formulario-de-invitacion"
          class="min-h-11 w-full"
          [disabled]="!fachada.rolesDisponibles().length"
        >
          <fin-icon name="check" /> {{ fachada.i18n.t('preferences.invite.submitButton') }}
        </button>
      }
    </fin-hoja>
    <app-hoja-de-tema [abierta]="temaAbierto()" (abiertaChange)="cambiarTema($event)" (crearMiTema)="crearMiTema()" />
    <app-hoja-de-seleccion
      [abierta]="ajusteAbierto() === 'idioma'"
      (abiertaChange)="cambiarAjuste('idioma', $event)"
      [titulo]="fachada.i18n.t('preferences.language.label')"
      [opciones]="fachada.languageOptions"
      [valor]="fachada.store.preferences().locale"
      [deshabilitado]="!puedeEditar()"
      (elegida)="elegirIdioma($event)"
    />
    <app-hoja-de-seleccion
      [abierta]="ajusteAbierto() === 'moneda'"
      (abiertaChange)="cambiarAjuste('moneda', $event)"
      [titulo]="fachada.i18n.t('preferences.quick.currency')"
      [opciones]="[{ value: fachada.store.baseCurrency(), label: fachada.store.baseCurrency() }]"
      [valor]="fachada.store.baseCurrency()"
      [nota]="fachada.i18n.t('preferences.currency.note')"
      (elegida)="ajusteAbierto.set(null)"
    />
    <app-hoja-de-seleccion
      [abierta]="ajusteAbierto() === 'fuente'"
      (abiertaChange)="cambiarAjuste('fuente', $event)"
      [titulo]="fachada.i18n.t('preferences.font.label')"
      [opciones]="fachada.fontOptions"
      [valor]="valorDeFuente()"
      [deshabilitado]="!puedeEditar()"
      (elegida)="elegirFuente($event)"
    />
    <app-hoja-de-seleccion
      [abierta]="ajusteAbierto() === 'densidad'"
      (abiertaChange)="cambiarAjuste('densidad', $event)"
      [titulo]="fachada.i18n.t('preferences.density.label')"
      [opciones]="fachada.densityOptions()"
      [valor]="fachada.store.preferences().density"
      [deshabilitado]="!puedeEditar()"
      (elegida)="elegirDensidad($event)"
    />
  `,
})
export class PreferencesMovilComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly hojaDeTema = signal(false);
  protected readonly ajusteAbierto = signal<Ajuste | null>(null);
  protected readonly seccionesDeFinanzas: readonly Seccion[] = ['organization', 'categories', 'budgets'];
  protected readonly seccionesDeDatosYAyuda: readonly Seccion[] = ['data', 'privacy', 'tutorial'];

  protected readonly hayFinanzas = computed(() =>
    this.fachada.secciones().some((item) => this.seccionesDeFinanzas.includes(item.id as Seccion)),
  );
  protected readonly temaAbierto = computed(
    () => this.hojaDeTema() || (this.fachada.detalleAbierto() && this.fachada.seccion() === 'appearance'),
  );
  protected readonly detalleVisible = computed(
    () => this.fachada.detalleAbierto() && this.fachada.seccion() !== 'appearance',
  );
  protected readonly valorDeFuente = computed(
    () => this.fachada.fonts.find((fuente) => fuente.label === this.fachada.nombreDeFuente())?.value ?? '',
  );
  protected readonly tituloDeLaHoja = computed(() => {
    const actual = this.fachada.secciones().find((item) => item.id === this.fachada.seccion());
    return actual ? this.fachada.i18n.t(actual.label) : '';
  });
  protected readonly subtituloDeLaHoja = computed(() => {
    const clave = SUBTITULOS[this.fachada.seccion()];
    return clave ? this.fachada.i18n.t(clave) : '';
  });

  protected puedeEditar(): boolean {
    return this.fachada.can(this.fachada.P.preferencias.editar);
  }

  protected cambiarDetalle(abierta: boolean): void {
    if (!abierta && this.detalleVisible()) this.fachada.detalleAbierto.set(false);
  }

  protected cambiarTema(abierta: boolean): void {
    if (abierta) return;
    this.hojaDeTema.set(false);
    if (this.fachada.seccion() === 'appearance') this.fachada.detalleAbierto.set(false);
  }

  protected cambiarAjuste(ajuste: Ajuste, abierta: boolean): void {
    if (!abierta && this.ajusteAbierto() === ajuste) this.ajusteAbierto.set(null);
  }

  protected crearMiTema(): void {
    this.hojaDeTema.set(false);
    this.fachada.abrirSeccion('studio');
  }

  protected crearCategoria(): void {
    this.fachada.store.form.set({
      kind: 'category',
      categoryType: this.fachada.tipoDeCategoria() === '1' ? 'income' : 'expense',
    });
  }

  protected async elegirIdioma(locale: string): Promise<void> {
    await this.fachada.setLocale(locale);
    this.ajusteAbierto.set(null);
  }

  protected elegirFuente(fuente: string): void {
    this.fachada.setFont(fuente);
    this.ajusteAbierto.set(null);
  }

  protected elegirDensidad(densidad: string): void {
    if (densidad === 'comfortable' || densidad === 'compact') this.fachada.setDensity(densidad);
    this.ajusteAbierto.set(null);
  }
}
