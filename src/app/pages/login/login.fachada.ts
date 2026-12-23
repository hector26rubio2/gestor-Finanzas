import { Location } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiAuthMethods, FinanceApiClient } from '@core/api';
import { ApiRequestError } from '@core/http';
import { applyTheme, AppStore, Preferences } from '@core/state';
import { RemoteBootstrap, safeReturnPath } from '@core/session';
import { RETORNO_DE_INGRESO } from '@core/session/bloqueo-de-sesion';
import { Pantalla } from '@ui/pantalla';
import { UiOption } from '@ui/select';

import { I18nService } from '@core/i18n';
@Injectable()
export class LoginFachada {
  private readonly store = inject(AppStore);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private remote = inject(RemoteBootstrap);
  private location = inject(Location);
  private api = inject(FinanceApiClient);
  readonly i18n = inject(I18nService);
  readonly pantalla = inject(Pantalla);
  readonly estadoRemoto = this.store.remoteState;
  readonly errorRemoto = this.store.remoteError;
  readonly avisoDeCierre = computed(() => {
    const cierre = this.remote.bloqueo.estado();
    if (!cierre) return '';
    if (cierre.confirmado) return this.i18n.t('login.closedRemote');
    return this.i18n.t(cierre.compartido ? 'login.closedLocal' : 'login.closedThisTab');
  });
  readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  readonly ultra = computed(() => this.pantalla.dispositivo() === 'ultra');
  readonly compacta = computed(() => this.pantalla.dispositivo() === 'movil');
  readonly claseDeLaPagina = computed(() =>
    this.tableta()
      ? 'flex min-h-dvh flex-col items-center justify-center bg-background p-6'
      : 'flex min-h-dvh flex-col bg-background px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]',
  );
  readonly claseDeLaTarjeta = computed(() =>
    this.tableta() ? 'flex w-full max-w-[27.5rem] flex-col rounded-card bg-card px-8 py-8 shadow-card' : 'contents',
  );
  readonly verPassword = signal(false);
  readonly hojaIdioma = signal(false);
  readonly hojaTema = signal(false);
  readonly claseChip =
    'inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5 text-center text-sm leading-tight font-medium whitespace-normal text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
  readonly methods = signal<ApiAuthMethods | null>(null);
  readonly showGoogle = computed(() => this.methods()?.google ?? true);
  readonly showPassword = computed(() => this.methods()?.password ?? false);
  readonly puedeRecordarDispositivo = computed(() => this.methods()?.rememberDevice === true);
  readonly recordarDispositivo = signal(false);
  readonly passwordError = signal('');
  readonly signingIn = signal(false);
  userName = '';
  password = '';

  constructor() {
    void this.loadMethods();
  }

  private async loadMethods(): Promise<void> {
    try {
      this.methods.set(await firstValueFrom(this.api.authMethods()));
    } catch {
      this.methods.set(null);
    }
  }

  async loginWithPassword(): Promise<void> {
    if (this.signingIn()) return;
    this.passwordError.set('');
    if (!this.userName.trim() || !this.password) {
      this.passwordError.set(this.i18n.t('login.password.required'));
      return;
    }
    this.signingIn.set(true);
    const bloqueo = this.remote.bloqueo;
    const cerrado = bloqueo.sincronizar();
    const intento = bloqueo.inicioExplicito();
    try {
      await firstValueFrom(
        this.api.loginWithPassword(
          this.userName.trim(),
          this.password,
          cerrado ? intento.id : undefined,
          this.puedeRecordarDispositivo() && this.recordarDispositivo(),
        ),
      );
      this.password = '';
      if (cerrado || !bloqueo.sigueVigente(intento)) {
        const confirmada = cerrado && (await this.remote.confirmarInicioExplicito(intento));
        if (confirmada && this.router.url.startsWith('/login')) {
          await this.router.navigateByUrl(this.returnPath(), { replaceUrl: true });
        } else if (!confirmada) {
          this.passwordError.set(this.i18n.t('login.reopenNotConfirmed'));
        }
        this.signingIn.set(false);
        return;
      }
      window.location.assign(`${window.location.origin}${this.location.prepareExternalUrl(this.returnPath())}`);
    } catch (error) {
      this.password = '';
      this.passwordError.set(this.passwordErrorMessage(error));
      this.signingIn.set(false);
    }
  }

  private passwordErrorMessage(error: unknown): string {
    const status = error instanceof ApiRequestError ? error.status : 0;
    if (status === 401) return this.i18n.t('login.password.invalid');
    if (status === 429) return this.i18n.t('login.password.tooMany');
    if (status === 404 || status === 503) return this.i18n.t('login.password.unavailable');
    if (status >= 400 && status < 500) return this.i18n.t('login.password.rejected');
    return this.i18n.t('login.password.failed');
  }
  selectedLocale = this.store.preferences().locale;
  selectedTheme = this.store.preferences().theme;
  readonly languages: readonly UiOption[] = [
    { value: 'es-CO', label: 'Español (Colombia)' },
    { value: 'en-US', label: 'English (United States)' },
    { value: 'pt-BR', label: 'Português (Brasil)' },
    { value: 'fr-FR', label: 'Français' },
  ];
  readonly themes: readonly UiOption[] = [
    { value: 'system', label: 'Automático', description: 'Sigue la configuración del dispositivo' },
    { value: 'light', label: 'Luz editorial' },
    { value: 'dark', label: 'Noche índigo' },
    { value: 'ocean', label: 'Azul profundo' },
    { value: 'sand', label: 'Marfil cálido' },
    { value: 'berry', label: 'Ciruela' },
  ];
  readonly temasMovil = computed<readonly UiOption[]>(() =>
    this.themes.map((tema) => ({ value: tema.value, label: this.i18n.t(`preferences.theme.${tema.value}`) })),
  );
  idiomaCorto(): string {
    const actual = this.languages.find((idioma) => idioma.value === this.selectedLocale);
    return (actual?.label ?? this.selectedLocale).split(' (')[0];
  }
  temaActual(): string {
    return this.i18n.t(`preferences.theme.${this.selectedTheme}`);
  }
  elegirIdioma(valor: string): void {
    this.selectedLocale = valor;
    this.locale(valor);
    this.hojaIdioma.set(false);
  }
  elegirTema(valor: string): void {
    this.selectedTheme = valor as Preferences['theme'];
    this.theme(valor);
  }
  private returnPath(): string {
    return safeReturnPath(this.route.snapshot.queryParamMap.get('returnUrl')) ?? '/dashboard';
  }
  theme(value: string) {
    const theme = value as Preferences['theme'];
    this.store.preferences.update((p) => ({ ...p, theme }));
    applyTheme(theme);
  }
  locale(locale: string) {
    this.store.preferences.update((preferences) => ({ ...preferences, locale }));
    document.documentElement.lang = locale.slice(0, 2);
  }
  googleLoginUrl(): string {
    const returnUrl = encodeURIComponent(
      `${window.location.origin}${this.location.prepareExternalUrl(this.returnPath())}`,
    );
    const recordar = this.puedeRecordarDispositivo() && this.recordarDispositivo() ? '&rememberDevice=true' : '';
    return `${this.store.runtime.apiBaseUrl}/api/v1/auth/google?returnUrl=${returnUrl}${recordar}`;
  }
  entrarConGoogle(evento: MouseEvent): void {
    const bloqueo = this.remote.bloqueo;
    if (!bloqueo.sincronizar()) return;
    evento.preventDefault();
    const intento = bloqueo.inicioExplicito();
    if (!bloqueo.guardarRetornoGoogle(intento)) {
      this.store.remoteError.set(this.i18n.t('login.reopenNotConfirmed'));
      this.store.remoteState.set('error');
      return;
    }
    const retorno = new URL(this.location.prepareExternalUrl('/login'), window.location.origin);
    retorno.searchParams.set('returnUrl', this.returnPath());
    retorno.searchParams.set(RETORNO_DE_INGRESO, intento.id);
    const consulta = new URLSearchParams({ returnUrl: retorno.href, loginAttempt: intento.id });
    if (this.puedeRecordarDispositivo() && this.recordarDispositivo()) consulta.set('rememberDevice', 'true');
    window.location.assign(`${this.store.runtime.apiBaseUrl}/api/v1/auth/google?${consulta}`);
  }

  retry(): void {
    void this.remote.initialize();
  }
}
