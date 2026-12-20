import { Component, computed, inject, signal, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmSliderImports } from '@spartan-ng/helm/slider';
import { PreferencesActions, StoredPalette, contraste } from '@core/state';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { PUNTOS_DE_PARTIDA, type Borrador } from '../../dominio/puntos-de-partida';
import { PreferencesFachada } from '../../preferences.fachada';
import { ThemePreviewComponent } from '../theme-preview/theme-preview';

type ColorKey = 'primary' | 'background' | 'surface' | 'text' | 'border' | 'secondary';

@Component({
  selector: 'fin-theme-studio',
  imports: [FormsModule, HlmButton, HlmInput, HlmSliderImports, FieldComponent, IconComponent, ThemePreviewComponent],
  templateUrl: './theme-studio.html',
  host: { class: 'block h-full @container' },
})
export class ThemeStudioComponent {
  readonly acotado = input(false);
  private readonly acciones = inject(PreferencesActions);
  private guardando = false;
  protected readonly fachada = inject(PreferencesFachada);
  readonly i18n = this.fachada.i18n;
  readonly puedeEditar = this.fachada.canCustomize;
  readonly puntosDePartida = PUNTOS_DE_PARTIDA;

  readonly colores: readonly { key: ColorKey; label: string }[] = [
    { key: 'primary', label: 'preferences.studio.color.primary' },
    { key: 'background', label: 'preferences.studio.color.background' },
    { key: 'surface', label: 'preferences.studio.color.surface' },
    { key: 'secondary', label: 'preferences.studio.color.secondary' },
    { key: 'text', label: 'preferences.studio.color.text' },
    { key: 'border', label: 'preferences.studio.color.border' },
  ];

  private readonly guardado = this.fachada.temaGuardado;

  readonly borrador = signal<Borrador>(this.guardado());
  readonly paletaDeVista = computed<StoredPalette>(() => ({ ...this.borrador(), accent: this.borrador().primary }));
  readonly hayCambios = computed(() => JSON.stringify(this.borrador()) !== JSON.stringify(this.guardado()));
  readonly contrasteTexto = computed(() => contraste(this.borrador().text, this.borrador().surface));
  readonly contrasteBajo = computed(() => this.contrasteTexto() < 4.5);

  cambiarColor(key: ColorKey, valor: string): void {
    this.borrador.update((b) => ({ ...b, [key]: valor }));
  }

  cambiarNombre(valor: string): void {
    this.borrador.update((b) => ({ ...b, name: valor }));
  }

  cambiarRadio(valor: number | string): void {
    this.borrador.update((b) => ({ ...b, radius: Number(valor) }));
  }

  partirDe(id: string): void {
    const punto = PUNTOS_DE_PARTIDA.find((p) => p.id === id);
    if (punto) this.borrador.update((b) => ({ ...b, ...punto.paleta }));
  }

  descartar(): void {
    this.borrador.set(this.guardado());
  }

  async guardarYAplicar(): Promise<void> {
    if (!this.puedeEditar() || this.guardando) return;
    this.guardando = true;
    try {
      await this.acciones.guardarTemaPropio(this.borrador());
    } finally {
      this.guardando = false;
    }
  }
}
