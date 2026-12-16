import { inject, Injectable, Injector } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FinanceApiClient } from '@core/api/api-client';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { AppStore } from './store';
import {
  DEFAULT_PALETTE,
  Preferences,
  TemaPropio,
  aplicarPaleta,
  applyTheme as aplicarTemaBase,
  clearPaletteOverrides,
  esColorOscuro,
  paletteOverrides,
} from './theme';

@Injectable({ providedIn: 'root' })
export class PreferencesActions {
  private readonly store = inject(AppStore);
  private readonly injector = inject(Injector);
  private readonly i18n = inject(I18nService);

  usarTema(theme: Preferences['theme']): void {
    this.store.preferences.update((p) => ({
      ...p,
      theme,
      accent: DEFAULT_PALETTE.accent,
      primary: DEFAULT_PALETTE.primary,
      secondary: DEFAULT_PALETTE.secondary,
      text: DEFAULT_PALETTE.text,
      surface: DEFAULT_PALETTE.surface,
      border: DEFAULT_PALETTE.border,
      background: DEFAULT_PALETTE.background,
      name: p.customSaved?.name ?? DEFAULT_PALETTE.name,
      radius: DEFAULT_PALETTE.radius,
      custom: false,
    }));
    clearPaletteOverrides();
    aplicarTemaBase(theme);
    this.guardarPreferenciasEnSegundoPlano();
  }

  usarTemaPropio(tema: TemaPropio): void {
    this.aplicarTemaPropio(this.conTemaPropio(tema));
    this.guardarPreferenciasEnSegundoPlano();
  }

  async guardarTemaPropio(tema: TemaPropio): Promise<void> {
    const usuario = this.store.user();
    if (!usuario?.capabilities.includes(P.preferencias.tema.editar)) return;
    const anteriores = this.store.preferences();
    const nuevas = this.conTemaPropio(tema);
    try {
      await this.persistPreferences(nuevas);
    } catch {
      if (this.store.user()?.id === usuario.id) this.store.toast.set(this.i18n.t('preferences.saveError'));
      return;
    }
    if (this.store.user()?.id !== usuario.id || this.store.preferences() !== anteriores) return;
    this.aplicarTemaPropio(nuevas);
    this.store.toast.set(this.i18n.t('preferences.themeSavedLog', { name: tema.name }));
  }

  private conTemaPropio(tema: TemaPropio): Preferences {
    return {
      ...this.store.preferences(),
      ...tema,
      accent: tema.primary,
      theme: esColorOscuro(tema.background) ? 'dark' : 'light',
      custom: true,
      customSaved: tema,
    };
  }

  private aplicarTemaPropio(preferencias: Preferences): void {
    this.store.preferences.set(preferencias);
    aplicarTemaBase(preferencias.theme);
    aplicarPaleta(preferencias);
  }

  borrarTemaPropio(): void {
    const preferencias = this.store.preferences();
    if (!preferencias.customSaved) return;
    const base: Preferences['theme'] = esColorOscuro(preferencias.background ?? DEFAULT_PALETTE.background)
      ? 'dark'
      : 'light';
    const enUso = preferencias.custom;
    this.store.preferences.update((p) => ({ ...p, customSaved: undefined }));
    if (enUso) this.usarTema(base);
    else this.guardarPreferenciasEnSegundoPlano();
  }

  private guardarPreferenciasEnSegundoPlano(): void {
    void this.persistPreferences().catch((error) =>
      this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('preferences.saveError')),
    );
  }

  async persistPreferences(value = this.store.preferences()) {
    const puedeTemaPropio = !!this.store.user()?.capabilities.includes(P.preferencias.tema.editar);
    await firstValueFrom(
      this.injector.get(FinanceApiClient).updatePreferences({
        language: value.locale,
        theme: value.theme,
        font: value.font,
        density: value.density,
        baseCurrency: this.store.baseCurrency(),
        customThemeJson: puedeTemaPropio ? JSON.stringify(paletteOverrides(value)) : null,
      }),
    );
  }
}
