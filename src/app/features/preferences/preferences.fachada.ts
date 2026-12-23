import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TutorialService } from '@shared/tutorial';
import { ApiCategory, ApiOrganizationMember, FinanceApiClient } from '@core/api';
import { UiOption } from '@ui/select';
import type { SegmentedOption } from '@ui/segmented';
import { P } from '@core/modelo';
import { RemoteBootstrap } from '@core/session';
import {
  CAPABILITIES,
  AppStore,
  CatalogCommands,
  DEFAULT_PALETTE,
  FEATURES,
  PreferencesActions,
  StoredPalette,
} from '@core/state';
import { I18nService } from '@core/i18n';
import { crearLecturaDeMovimientos } from '@shared/movements/lectura-de-movimientos';
import { Pantalla } from '@ui/pantalla';
import { describirTema } from './dominio/tema-actual';
import { PUNTOS_DE_PARTIDA, type Borrador } from './dominio/puntos-de-partida';
import {
  SECCIONES,
  SECCIONES_DE_DATOS_Y_AYUDA,
  SECCIONES_DE_FINANZAS,
  SUBTITULOS_DE_SECCION,
  type Seccion,
} from './dominio/secciones';

export { SECCIONES, type Seccion };
export type Ajuste = 'idioma' | 'moneda' | 'fuente' | 'densidad';
const MODOS: readonly string[] = ['system', 'light', 'dark'];

@Injectable()
export class PreferencesFachada {
  private readonly store = inject(AppStore);
  private readonly pantalla = inject(Pantalla);
  private readonly preferencesActions = inject(PreferencesActions);
  private readonly capabilities = inject(CAPABILITIES);
  readonly features = inject(FEATURES);
  readonly tutorial = inject(TutorialService);
  private readonly arranque = inject(RemoteBootstrap);
  private api = inject(FinanceApiClient);
  readonly i18n = inject(I18nService);
  readonly P = P;
  readonly preferencias = computed(() => this.store.preferences());
  readonly usuario = computed(() => this.store.user());
  readonly monedaBase = computed(() => this.store.baseCurrency());
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  readonly categoriasActivas = computed(() =>
    this.store
      .categories()
      .filter((category) => category.isActive)
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  readonly categoryGroups = computed(() =>
    [
      { type: 2, label: this.i18n.t('preferences.categories.expense') },
      { type: 1, label: this.i18n.t('preferences.categories.income') },
    ]
      .map((grupo) => ({
        ...grupo,
        items: this.categoriasActivas().filter((category) => category.type === grupo.type),
      }))
      .filter((grupo) => grupo.items.length),
  );
  readonly tipoDeCategoria = signal<'2' | '1'>('2');
  readonly categoriasDelTipo = computed(() =>
    this.categoriasActivas().filter((category) => String(category.type) === this.tipoDeCategoria()),
  );
  readonly pestanasDeCategoria = computed<readonly SegmentedOption[]>(() => [
    {
      value: '2',
      label: this.i18n.t('preferences.categories.expense'),
      insignia: this.categoriasActivas().filter((category) => category.type === 2).length,
    },
    {
      value: '1',
      label: this.i18n.t('preferences.categories.income'),
      insignia: this.categoriasActivas().filter((category) => category.type === 1).length,
    },
  ]);

  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }
  readonly canCustomize = computed(() => this.capabilities.allows(P.preferencias.tema.editar));

  readonly seccion = signal<Seccion>('appearance');
  readonly detalleAbierto = signal(false);

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const destino = params.get('section');
        const pedida = destino === 'budgets' ? 'categories' : destino;
        if (pedida && SECCIONES.includes(pedida as Seccion)) {
          this.seccion.set(pedida as Seccion);
          this.detalleAbierto.set(true);
        }
      });
  }
  abrirSeccion(id: Seccion): void {
    this.seccion.set(id);
    this.detalleAbierto.set(true);
  }

  readonly secciones = computed(() =>
    [
      { id: 'appearance', label: 'preferences.sections.appearance', icon: 'palette', visible: true },
      { id: 'studio', label: 'preferences.sections.studio', icon: 'edit', visible: this.canCustomize() },
      {
        id: 'organization',
        label: 'preferences.sections.organization',
        icon: 'people',
        visible: this.can(P.organizacion.miembros.listar),
      },
      {
        id: 'categories',
        label: 'preferences.sections.categories',
        icon: 'tag',
        visible: this.can(P.cuentas.categorias.listar) && this.features.enabled('settings.categories'),
      },
      { id: 'data', label: 'preferences.sections.data', icon: 'settings', visible: true },
      { id: 'privacy', label: 'preferences.sections.privacy', icon: 'shield', visible: true },
      { id: 'tutorial', label: 'preferences.sections.tutorial', icon: 'info', visible: true },
    ].filter((item) => item.visible),
  );

  readonly miembros = signal<readonly ApiOrganizationMember[]>([]);
  readonly cargandoMiembros = signal(false);
  readonly rolesDisponibles = signal<readonly { id: string; name: string }[]>([]);
  readonly roleOptions = computed<readonly UiOption[]>(() =>
    this.rolesDisponibles().map((role) => ({ value: role.id, label: role.name })),
  );
  readonly errorDeInvitacion = signal('');
  correoInvitado = '';
  nombreInvitado = '';
  rolInvitado = '';

  private readonly themeDefs = [
    { id: 'system', key: 'preferences.theme.system', fondo: '#fff', acento: '#161a1a' },
    { id: 'light', key: 'preferences.theme.light', fondo: '#fff', acento: '#6234e0' },
    { id: 'dark', key: 'preferences.theme.dark', fondo: '#1a1924', acento: '#a78bfa' },
    { id: 'ocean', key: 'preferences.theme.ocean', fondo: '#0a2033', acento: '#38bdf8' },
    { id: 'sand', key: 'preferences.theme.sand', fondo: '#fffaf2', acento: '#a24f2a' },
    { id: 'berry', key: 'preferences.theme.berry', fondo: '#301a37', acento: '#f0abfc' },
  ] as const;
  readonly themes = computed(() =>
    this.themeDefs
      .filter((theme) => !MODOS.includes(theme.id))
      .map((theme) => ({ id: theme.id, label: this.i18n.t(theme.key), fondo: theme.fondo, acento: theme.acento })),
  );
  readonly temasDeRejilla = computed(() =>
    this.themeDefs
      .filter((theme) => theme.id !== 'system')
      .map((theme) => ({ id: theme.id, label: this.i18n.t(theme.key), fondo: theme.fondo, acento: theme.acento })),
  );
  readonly modoActual = computed(() => {
    const { theme, custom } = this.store.preferences();
    return !custom && MODOS.includes(theme) ? theme : '';
  });
  readonly modoOptions = computed<readonly SegmentedOption[]>(() => [
    { value: 'light', label: this.i18n.t('preferences.quick.light') },
    { value: 'dark', label: this.i18n.t('preferences.quick.dark') },
    { value: 'system', label: this.i18n.t('preferences.quick.system') },
  ]);
  readonly fonts = [
    { label: 'Public Sans', value: 'Public Sans, system-ui, sans-serif' },
    { label: 'Inter', value: 'Inter, system-ui, sans-serif' },
    { label: 'DM Sans', value: "'DM Sans', system-ui, sans-serif" },
    { label: 'Manrope', value: 'Manrope, system-ui, sans-serif' },
    { label: 'Arial', value: 'Arial, sans-serif' },
    { label: 'Verdana', value: 'Verdana, sans-serif' },
    { label: 'Trebuchet', value: "'Trebuchet MS', sans-serif" },
    { label: 'Georgia', value: 'Georgia, serif' },
    { label: 'Palatino', value: "'Palatino Linotype', serif" },
    { label: 'Courier', value: "'Courier New', monospace" },
    { label: 'System UI', value: 'system-ui, sans-serif' },
  ];
  readonly fontOptions = computed<readonly UiOption[]>(() => {
    const actual = this.store.preferences().font;
    if (this.fonts.some((fuente) => fuente.value === actual)) return this.fonts;
    const etiqueta = actual
      .split(',')[0]
      .trim()
      .replace(/^['"]|['"]$/g, '');
    return [{ value: actual, label: etiqueta || actual }, ...this.fonts];
  });
  readonly languageOptions: readonly UiOption[] = [
    { value: 'es-CO', label: 'Español (Colombia)' },
    { value: 'en-US', label: 'English (United States)' },
    { value: 'pt-BR', label: 'Português (Brasil)' },
    { value: 'fr-FR', label: 'Français' },
  ];
  readonly densityOptions = computed<readonly UiOption[]>(() => [
    { value: 'comfortable', label: this.i18n.t('preferences.density.comfortable') },
    { value: 'compact', label: this.i18n.t('preferences.density.compact') },
  ]);

  readonly temaActual = computed(() => {
    const { theme, custom, name, background } = this.store.preferences();
    return describirTema({ theme, custom, name, background }, (clave) => this.i18n.t(`preferences.theme.${clave}`));
  });
  readonly nombreDeFuente = computed(
    () =>
      this.fontOptions().find((fuente) => fuente.value === this.store.preferences().font)?.label ??
      this.store.preferences().font,
  );
  readonly nombreDeDensidad = computed(
    () => this.densityOptions().find((opcion) => opcion.value === this.store.preferences().density)?.label ?? '',
  );
  readonly nombreDeIdioma = computed(
    () => this.languageOptions.find((opcion) => opcion.value === this.store.preferences().locale)?.label ?? '',
  );
  readonly paletaActual = computed<StoredPalette>(() => {
    const p = this.store.preferences();
    if (!p.custom) return { custom: false, name: this.i18n.t(`preferences.theme.${p.theme}`) };
    return {
      custom: true,
      name: p.name,
      primary: p.primary,
      accent: p.primary,
      secondary: p.secondary,
      text: p.text,
      surface: p.surface,
      border: p.border,
      background: p.background ?? DEFAULT_PALETTE.background,
      radius: p.radius,
    };
  });

  ngOnInit(): void {
    void this.cargarMiembros();
  }

  async invitar(evento: Event): Promise<void> {
    evento.preventDefault();
    this.errorDeInvitacion.set('');
    const email = this.correoInvitado.trim();
    if (!email || !this.rolesDisponibles().some((role) => role.id === this.rolInvitado)) return;
    try {
      const miembro = await firstValueFrom(
        this.api.inviteOrganizationMember({
          email,
          displayName: this.nombreInvitado.trim() || undefined,
          roleIds: [this.rolInvitado],
        }),
      );
      this.miembros.update((xs) => [...xs, miembro]);
      this.correoInvitado = '';
      this.nombreInvitado = '';
      this.rolInvitado = '';
      this.store.toast.set(this.i18n.t('preferences.invite.successToast', { email: miembro.email }));
    } catch (error) {
      this.errorDeInvitacion.set(error instanceof Error ? error.message : this.i18n.t('preferences.invite.error'));
    }
  }

  private async cargarMiembros(): Promise<void> {
    if (!this.can(P.organizacion.miembros.listar)) return;
    this.cargandoMiembros.set(true);
    try {
      const [gente, roles] = await Promise.all([
        firstValueFrom(this.api.organizationMembers()),
        this.can(P.organizacion.miembros.crear)
          ? firstValueFrom(this.api.rolesParaInvitarMiembro()).catch(() => [])
          : Promise.resolve([]),
      ]);
      this.miembros.set(gente);
      this.rolesDisponibles.set(roles);
      if (!roles.some((role) => role.id === this.rolInvitado)) this.rolInvitado = '';
    } catch {
    } finally {
      this.cargandoMiembros.set(false);
    }
  }

  readonly porDesactivar = signal<ApiCategory | null>(null);
  private readonly catalogo = inject(CatalogCommands);
  readonly textoDeDesactivar = computed(() => {
    const categoria = this.porDesactivar();
    if (!categoria) return '';
    const base = this.i18n.t('preferences.categories.deactivateDetail');
    const estado = this.lecturaDeUsos.estado();
    if (estado === 'cargando') return `${base} ${this.i18n.t('preferences.categories.deactivateChecking')}`;
    if (estado !== 'completa') return `${base} ${this.i18n.t('preferences.categories.deactivateUnknown')}`;
    const usos = this.lecturaDeUsos.movimientos().length;
    return usos > 0 ? `${base} ${this.i18n.t('preferences.categories.deactivateInUse', { count: usos })}` : base;
  });
  private readonly lecturaDeUsos = crearLecturaDeMovimientos(
    computed(() => {
      const categoria = this.porDesactivar();
      return categoria ? { filter: { categories: [categoria.id] } } : null;
    }),
  );
  async desactivarCategoria(): Promise<void> {
    const categoria = this.porDesactivar();
    this.porDesactivar.set(null);
    if (!categoria) return;
    try {
      await this.catalogo.desactivarCategoria(categoria.id);
    } catch (error) {
      this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('preferences.saveError'));
    }
  }
  setTheme(theme: (typeof this.themeDefs)[number]['id']): void {
    this.preferencesActions.usarTema(theme);
  }
  borrarMiTema(): void {
    const nombre = this.store.preferences().customSaved?.name ?? '';
    this.preferencesActions.borrarTemaPropio();
    this.store.toast.set(this.i18n.t('preferences.themeDeletedLog', { name: nombre }));
  }
  usarMiTema(): void {
    const guardado = this.store.preferences().customSaved;
    if (guardado) this.preferencesActions.usarTemaPropio(guardado);
  }
  setFont(font: string): void {
    this.store.preferences.update((p) => ({ ...p, font }));
    document.documentElement.style.setProperty('--font', font);
    this.persistPreferences();
  }
  async setLocale(locale: string): Promise<void> {
    this.store.preferences.update((value) => ({ ...value, locale }));
    await this.i18n.load(locale);
    this.store.toast.set(this.i18n.t('preferences.localeUpdatedLog'));
    this.persistPreferences();
  }
  setDensity(density: 'comfortable' | 'compact'): void {
    this.store.preferences.update((value) => ({ ...value, density }));
    document.documentElement.dataset['density'] = density;
    this.persistPreferences();
  }
  private persistPreferences(): void {
    void this.preferencesActions
      .persistPreferences()
      .catch((error) =>
        this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('preferences.saveError')),
      );
  }
  verTutorial(): void {
    void this.tutorial.iniciar();
  }
  ofrecerAlEntrar(valor: boolean): void {
    this.tutorial.cambiarAlEntrar(valor);
  }
  async logout(): Promise<void> {
    await this.arranque.cerrarSesion();
  }

  readonly puedeEditar = computed(() => this.capabilities.allows(P.preferencias.editar));
  readonly puedeEliminarCuenta = computed(() => this.capabilities.allows(P.preferencias.datos.eliminar));
  readonly tituloDeSeccion = computed(() => {
    const actual = this.secciones().find((item) => item.id === this.seccion());
    return actual ? this.i18n.t(actual.label) : '';
  });
  readonly subtituloDeSeccion = computed(() => {
    const clave = SUBTITULOS_DE_SECCION[this.seccion()];
    return clave ? this.i18n.t(clave) : '';
  });
  readonly seccionVisibleEnUltra = computed<Seccion>(() =>
    this.seccion() === 'studio' ? 'appearance' : this.seccion(),
  );
  readonly seccionesDeFinanzas = SECCIONES_DE_FINANZAS;
  readonly seccionesDeDatosYAyuda = SECCIONES_DE_DATOS_Y_AYUDA;
  readonly hayFinanzas = computed(() =>
    this.secciones().some((item) => SECCIONES_DE_FINANZAS.includes(item.id as Seccion)),
  );
  readonly hojaDeTema = signal(false);
  readonly ajusteAbierto = signal<Ajuste | null>(null);
  readonly temaAbierto = computed(
    () => this.hojaDeTema() || (this.detalleAbierto() && this.seccion() === 'appearance'),
  );
  readonly detalleVisible = computed(() => this.detalleAbierto() && this.seccion() !== 'appearance');
  readonly valorDeFuente = computed(() => this.store.preferences().font);
  readonly temaGuardado = computed<Borrador>(() => {
    const p = this.store.preferences();
    if (p.customSaved) return { ...p.customSaved };
    return {
      name: p.name,
      primary: p.primary,
      secondary: p.custom ? p.secondary : PUNTOS_DE_PARTIDA[0].paleta.secondary,
      text: p.text,
      surface: p.surface,
      border: p.border,
      background: p.background ?? DEFAULT_PALETTE.background,
      radius: p.radius,
    };
  });

  cambiarDetalle(abierta: boolean): void {
    if (!abierta && this.detalleVisible()) this.detalleAbierto.set(false);
  }
  cambiarTema(abierta: boolean): void {
    if (abierta) return;
    this.hojaDeTema.set(false);
    if (this.seccion() === 'appearance') this.detalleAbierto.set(false);
  }
  cambiarAjuste(ajuste: Ajuste, abierta: boolean): void {
    if (!abierta && this.ajusteAbierto() === ajuste) this.ajusteAbierto.set(null);
  }
  crearMiTema(): void {
    this.hojaDeTema.set(false);
    this.abrirSeccion('studio');
  }
  cambiarModo(valor: string): void {
    if (!this.puedeEditar()) return;
    if (valor === 'light' || valor === 'dark' || valor === 'system') this.setTheme(valor);
  }
  cambiarDensidad(valor: string): void {
    if (!this.puedeEditar()) return;
    if (valor === 'comfortable' || valor === 'compact') this.setDensity(valor);
  }
  async elegirIdiomaYCerrar(locale: string): Promise<void> {
    await this.setLocale(locale);
    this.ajusteAbierto.set(null);
  }
  elegirFuenteYCerrar(fuente: string): void {
    this.setFont(fuente);
    this.ajusteAbierto.set(null);
  }
  elegirDensidadYCerrar(densidad: string): void {
    if (densidad === 'comfortable' || densidad === 'compact') this.setDensity(densidad);
    this.ajusteAbierto.set(null);
  }
  elegirTipoDeCategoria(valor: string): void {
    this.tipoDeCategoria.set(valor === '1' ? '1' : '2');
  }
  nuevaCategoria(): void {
    this.store.form.set({ kind: 'category' });
  }
  crearCategoria(): void {
    this.store.form.set({
      kind: 'category',
      categoryType: this.tipoDeCategoria() === '1' ? 'income' : 'expense',
    });
  }
  editarCategoria(id: string): void {
    this.store.form.set({ kind: 'category', targetId: id });
  }
  guardarTemaPropio(tema: Borrador): void {
    this.preferencesActions.usarTemaPropio(tema);
    this.store.toast.set(this.i18n.t('preferences.themeSavedLog', { name: tema.name }));
  }
  avisar(texto: string): void {
    this.store.toast.set(texto);
  }
  readonly correoDeLaCuenta = computed(() => this.store.user()?.email ?? '');
  exportarMisDatos(formato?: 'v1'): Promise<Blob> {
    return firstValueFrom(this.api.exportMyData(formato));
  }
  eliminarMiCuenta(correo: string): Promise<unknown> {
    if (!this.puedeEliminarCuenta()) return Promise.reject(new Error('Sin permiso para eliminar la cuenta'));
    return firstValueFrom(this.api.deleteMyAccount(correo));
  }
}
