import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { TutorialService } from '@shared/tutorial';
import { FieldComponent } from '@ui/field';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { BudgetsPanelComponent } from '@features/budgets/budgets-panel';
import { PrivacySectionComponent } from './privacy/privacy-section';
import { ThemeStudioComponent } from './theme-studio/theme-studio';
import { CategoryIconComponent } from '@ui/category-icon';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { ApiAdminRole, ApiCategory, ApiOrganizationMember, FinanceApiClient } from '@core/api';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { IconComponent } from '@ui/icon';
import { UiOption, UiSelectComponent } from '@ui/select';
import { P, RemoteBootstrap } from '@core/session';
import { CAPABILITIES, AppStore, CatalogCommands, FEATURES, PreferencesActions } from '@core/state';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { SegmentedComponent, SegmentedOption } from '@ui/segmented';

const SECCIONES = [
  'appearance',
  'studio',
  'organization',
  'categories',
  'budgets',
  'data',
  'privacy',
  'tutorial',
] as const;
type Seccion = (typeof SECCIONES)[number];
const MODOS: readonly string[] = ['system', 'light', 'dark'];

@Component({
  selector: 'app-preferences-tab',
  imports: [
    ConfirmDialogComponent,
    ZonaDeCargaComponent,
    BudgetsPanelComponent,
    CategoryIconComponent,
    FormsModule,
    HlmButton,
    HlmCard,
    HlmInput,
    HlmTabsImports,
    TiraDePestanasDirective,
    HlmSwitchImports,
    FieldComponent,
    ThemeStudioComponent,
    PrivacySectionComponent,
    IconComponent,
    UiSelectComponent,
    AvatarInicialesComponent,
    SegmentedComponent,
  ],
  templateUrl: './preferences-tab.html',
  styleUrl: './preferences-tab.css',
  host: { class: TAB_PAGE_HOST_CLASS },
})
export class PreferencesTabComponent implements OnInit {
  readonly store = inject(AppStore);
  private readonly preferencesActions = inject(PreferencesActions);
  private readonly capabilities = inject(CAPABILITIES);
  readonly features = inject(FEATURES);
  readonly tutorial = inject(TutorialService);
  private readonly arranque = inject(RemoteBootstrap);
  private api = inject(FinanceApiClient);
  readonly i18n = inject(I18nService);
  readonly P = P;
  readonly categoryGroups = computed(() =>
    [
      { type: 2, label: this.i18n.t('preferences.categories.expense') },
      { type: 1, label: this.i18n.t('preferences.categories.income') },
    ]
      .map((grupo) => ({
        ...grupo,
        items: this.store
          .categories()
          .filter((category) => category.type === grupo.type && category.isActive)
          .slice()
          .sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((grupo) => grupo.items.length),
  );

  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }
  readonly canCustomize = computed(() => this.capabilities.allows(P.preferencias.tema.editar));

  readonly seccion = signal<Seccion>('appearance');

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const pedida = params.get('section');
        if (pedida && SECCIONES.includes(pedida as Seccion)) this.seccion.set(pedida as Seccion);
      });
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
      {
        id: 'budgets',
        label: 'preferences.sections.budgets',
        icon: 'percent',
        visible: this.can(P.cuentas.categorias.listar) && this.features.enabled('settings.categories'),
      },
      { id: 'data', label: 'preferences.sections.data', icon: 'settings', visible: true },
      { id: 'privacy', label: 'preferences.sections.privacy', icon: 'shield', visible: true },
      { id: 'tutorial', label: 'preferences.sections.tutorial', icon: 'info', visible: true },
    ].filter((item) => item.visible),
  );

  readonly miembros = signal<readonly ApiOrganizationMember[]>([]);
  readonly cargandoMiembros = signal(false);
  readonly rolesDisponibles = signal<readonly ApiAdminRole[]>([]);
  readonly roleOptions = computed<readonly UiOption[]>(() =>
    this.rolesDisponibles().map((role) => ({ value: role.id, label: role.name })),
  );
  readonly errorDeInvitacion = signal('');
  correoInvitado = '';
  nombreInvitado = '';
  rolInvitado = '';

  private readonly themeDefs = [
    { id: 'system', key: 'preferences.theme.system', fondo: '#fff', acento: '#161a1a' },
    { id: 'light', key: 'preferences.theme.light', fondo: '#fff', acento: '#115e59' },
    { id: 'dark', key: 'preferences.theme.dark', fondo: '#161a1a', acento: '#6cc7b8' },
    { id: 'ocean', key: 'preferences.theme.ocean', fondo: '#0a2033', acento: '#38bdf8' },
    { id: 'sand', key: 'preferences.theme.sand', fondo: '#fffaf2', acento: '#a24f2a' },
    { id: 'berry', key: 'preferences.theme.berry', fondo: '#301a37', acento: '#f0abfc' },
  ] as const;
  readonly themes = computed(() =>
    this.themeDefs
      .filter((theme) => !MODOS.includes(theme.id))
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
  readonly fontOptions: readonly UiOption[] = this.fonts.map((font) => ({ value: font.value, label: font.label }));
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

  ngOnInit(): void {
    void this.cargarMiembros();
  }

  async invitar(evento: Event): Promise<void> {
    evento.preventDefault();
    this.errorDeInvitacion.set('');
    const email = this.correoInvitado.trim();
    if (!email || !this.rolInvitado) return;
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
        this.can(P.administracion.roles.listar)
          ? firstValueFrom(this.api.adminRoles(1, 100, this.store.organization()?.id)).then((pagina) => pagina.items)
          : Promise.resolve([]),
      ]);
      this.miembros.set(gente);
      this.rolesDisponibles.set(roles);
      if (!this.rolInvitado && roles.length) this.rolInvitado = roles[0].id;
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
    const usos = this.usosDe(categoria);
    const base = this.i18n.t('preferences.categories.deactivateDetail');
    return usos > 0 ? `${base} ${this.i18n.t('preferences.categories.deactivateInUse', { count: usos })}` : base;
  });
  usosDe(categoria: ApiCategory): number {
    return this.store.data().movements.filter((movimiento) => movimiento.category === categoria.name).length;
  }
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
  elegirModo(modo: string): void {
    if (MODOS.includes(modo)) this.setTheme(modo as (typeof this.themeDefs)[number]['id']);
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
}
