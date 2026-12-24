import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, DestroyRef, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { visibleTrasDesplazar } from '@app/shell/fab-al-desplazar';
import { seccionesPermitidas } from '@app/shell/secciones-permitidas';
import { I18nService } from '@core/i18n';
import { notifier } from '@core/notifications/notifier';
import { InstalacionPwa } from '@core/pwa/instalacion.service';
import { CargaDePagina } from '@core/routing/carga-de-pagina';
import { PrecargaBajoDemanda } from '@core/routing/precarga';
import { P } from '@core/modelo/permissions';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { CAPABILITIES, AppStore, navigation } from '@core/state/store';
import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { BugReportButtonComponent } from '@features/bug-report/bug-report';
import { SelectorDeOrganizacionComponent } from '@features/cambiar-organizacion/selector-de-organizacion';
import { DebtPaymentComponent } from '@features/debt-payment/debt-payment';
import { MovementFormComponent } from '@shared/movement-form/movement-form';
import { DEUDAS_DEL_FORMULARIO } from '@shared/movement-form/deudas-del-formulario';
import { PeopleStore } from '@features/people/people.store';
import { pestanasDisponibles } from '@pages/admin/admin-tabs';
import { TablerosService } from '@pages/dashboard/tableros/tableros.service';
import { CommandPaletteService } from '@shared/command-palette/command-palette.service';
import { MobileNavigationComponent } from '@shared/mobile-navigation';
import { TutorialService } from '@shared/tutorial';
import { HlmAvatar, HlmAvatarFallback, HlmAvatarImage } from '@spartan-ng/helm/avatar';
import { HlmButton } from '@spartan-ng/helm/button';
import {
  HlmDropdownMenu,
  HlmDropdownMenuItem,
  HlmDropdownMenuLabel,
  HlmDropdownMenuTrigger,
} from '@spartan-ng/helm/dropdown-menu';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';
import {
  HlmSidebar,
  HlmSidebarGroup,
  HlmSidebarGroupContent,
  HlmSidebarGroupLabel,
  HlmSidebarWrapper,
  HlmSidebarMenu,
  HlmSidebarMenuAction,
  HlmSidebarMenuBadge,
  HlmSidebarMenuButton,
  HlmSidebarMenuItem,
  HlmSidebarMenuSub,
  HlmSidebarMenuSubButton,
  HlmSidebarMenuSubItem,
} from '@spartan-ng/helm/sidebar';
import { IconComponent } from '@ui/icon/icon';
import { LogoComponent } from '@ui/logo';
import { HlmSidebarService } from '@app/ui/helm/sidebar/src/lib/hlm-sidebar.service';

const FORM_KINDS_SIN_MOVIMIENTO: readonly string[] = [
  'account',
  'category',
  'person',
  'investment',
  'investment-operation',
  'investment-valuation',
  'balance-transfer',
  'recurrence',
];

const GRUPOS_CERRADOS_KEY = 'finanzas.sidebar.grupos-cerrados';
const RANGO_DE_TABLETA = '(min-width: 600px) and (max-width: 1279.98px), (min-width: 1280px) and (pointer: coarse)';

function leerGruposCerrados(): ReadonlySet<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(GRUPOS_CERRADOS_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

function guardarGruposCerrados(grupos: ReadonlySet<string>): void {
  try {
    localStorage.setItem(GRUPOS_CERRADOS_KEY, JSON.stringify([...grupos]));
  } catch {
    return;
  }
}

import { HeaderActionsService } from '@shared/header-actions.service';
@Component({
  selector: 'fin-shell',
  host: {
    class: 'contents',
    '(document:keydown.escape)': 'closeMobileMenu()',
  },
  imports: [
    HlmTooltip,
    HlmAvatar,
    HlmAvatarFallback,
    HlmAvatarImage,
    HlmButton,
    HlmSidebarGroup,
    HlmSidebarGroupContent,
    HlmSidebarGroupLabel,
    HlmSidebarMenu,
    HlmSidebarMenuAction,
    HlmSidebarMenuBadge,
    HlmSidebarMenuItem,
    HlmSidebarMenuSub,
    HlmSidebarMenuSubButton,
    HlmSidebarMenuSubItem,
    MobileNavigationComponent,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MovementFormComponent,
    DebtPaymentComponent,
    IconComponent,
    LogoComponent,
    BugReportButtonComponent,
    SelectorDeOrganizacionComponent,
    HlmKbdImports,
    HlmSidebar,
    HlmSidebarWrapper,
    HlmSidebarMenuButton,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuLabel,
    HlmDropdownMenuTrigger,
  ],
  providers: [{ provide: DEUDAS_DEL_FORMULARIO, useExisting: PeopleStore }],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class ShellComponent {
  readonly store = inject(AppStore);
  readonly caps = inject(CAPABILITIES);
  private readonly alcanceAdmin = inject(AlcanceAdministrativo);
  readonly paleta = inject(CommandPaletteService);
  readonly accionesDeCabecera = inject(HeaderActionsService);
  readonly tutorial = inject(TutorialService);
  readonly precarga = inject(PrecargaBajoDemanda);
  readonly carga = inject(CargaDePagina);
  readonly P = P;
  private router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly arranque = inject(RemoteBootstrap);
  readonly i18n = inject(I18nService);
  readonly instalacion = inject(InstalacionPwa);
  readonly espacioActivo = computed(() => this.store.organization()?.name ?? this.i18n.t('shell.personal'));
  readonly sidebar = inject(HlmSidebarService);
  readonly collapsed = computed(() => !this.sidebar.isMobile() && !this.sidebar.open());
  readonly mobileOpen = this.sidebar.openMobile;

  readonly menuAbierto = computed(() => (this.sidebar.isMobile() ? this.mobileOpen() : this.sidebar.open()));

  readonly actualizando = signal(false);
  readonly panel = signal<{ actualizarPanel?: () => Promise<void>; actualizacionBloqueada?: () => boolean } | null>(
    null,
  );

  async actualizar(): Promise<void> {
    const panel = this.panel();
    if (this.actualizando() || panel?.actualizacionBloqueada?.()) return;
    this.actualizando.set(true);
    try {
      if (panel?.actualizarPanel) await panel.actualizarPanel();
      else await this.arranque.actualizarDatos();
    } catch {
      this.store.toast.set(this.i18n.t('shell.partialLoad'));
    } finally {
      this.actualizando.set(false);
    }
  }

  private readonly rutaActual = signal('');
  readonly mostrarAccionMovimientoMovil = computed(() => ['/dashboard', '/movements'].includes(this.rutaActual()));
  readonly ocultarCampanaMovil = computed(() => this.rutaActual().split('/')[1] === 'notifications');
  readonly tituloMovil = computed(() => {
    const seccion = this.rutaActual().split('/')[1];
    return navigation.some((item) => item.path === seccion) ? this.i18n.t('nav.' + seccion) : 'Finanzas';
  });
  private readonly reporte = viewChild<BugReportButtonComponent>('reporte');
  readonly reporteSolicitado = signal(false);
  readonly preparandoReporte = computed(() => this.reporteSolicitado() || !!this.reporte()?.preparando());
  private readonly abrirReporte = effect(() => {
    const dialogo = this.reporte();
    if (!this.reporteSolicitado() || !dialogo) return;
    this.reporteSolicitado.set(false);
    void dialogo.launch();
  });

  constructor() {
    this.seguirRuta(this.router.url);
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((evento) => {
      if (evento instanceof NavigationEnd) this.seguirRuta(evento.urlAfterRedirects);
    });
    afterNextRender(() => {
      this.usarRielEnTableta();
      this.seguirDesplazamiento();
    });
  }

  readonly fabVisible = signal(true);
  private posicionAnterior = 0;

  private seguirDesplazamiento(): void {
    const alDesplazar = () => {
      const actual = window.scrollY;
      this.fabVisible.update((visible) => visibleTrasDesplazar(this.posicionAnterior, actual, visible));
      this.posicionAnterior = actual;
    };
    this.posicionAnterior = window.scrollY;
    window.addEventListener('scroll', alDesplazar, { passive: true });
    this.destroyRef.onDestroy(() => window.removeEventListener('scroll', alDesplazar));
  }

  private seguirRuta(url: string): void {
    const ruta = url.split(/[?#]/)[0].replace(/\/$/, '');
    this.rutaActual.set(ruta);
    this.fabVisible.set(true);
    this.pestanaAdmin.set(this.router.parseUrl(url).queryParams['tab'] ?? 'summary');
    if (ruta === '/admin') this.adminAbierto.set(true);
  }

  private usarRielEnTableta(): void {
    if (typeof window.matchMedia !== 'function') return;
    const tableta = window.matchMedia(RANGO_DE_TABLETA);
    const aplicar = () => this.sidebar.applyWithoutPersisting(tableta.matches ? false : this.sidebar.persistedOpen());
    if (tableta.matches) aplicar();
    tableta.addEventListener('change', aplicar);
    this.destroyRef.onDestroy(() => tableta.removeEventListener('change', aplicar));
  }

  readonly pestanaAdmin = signal('summary');
  readonly adminAbierto = signal(false);
  readonly pestanasAdmin = computed(() => pestanasDisponibles(this.alcanceAdmin));
  readonly administracionAcotada = computed(
    () => ['/admin', '/organization-admin'].includes(this.rutaActual()) && !this.alcanceAdmin.superadministrador(),
  );
  private readonly gruposCerrados = signal<ReadonlySet<string>>(leerGruposCerrados());

  grupoCerrado(group: string): boolean {
    return !this.collapsed() && this.gruposCerrados().has(group);
  }

  alternarGrupo(group: string): void {
    this.gruposCerrados.update((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(group)) siguiente.delete(group);
      else siguiente.add(group);
      guardarGruposCerrados(siguiente);
      return siguiente;
    });
  }

  enAdmin(pestana: string): boolean {
    return this.rutaActual() === '/admin' && this.pestanaAdmin() === pestana;
  }

  alternarMenu(): void {
    this.sidebar.toggleSidebar();
  }

  readonly abreFormularioDeMovimiento = computed(() => {
    const formulario = this.store.form();
    return !!formulario && !FORM_KINDS_SIN_MOVIMIENTO.includes(formulario.kind ?? '');
  });
  readonly tableros = inject(TablerosService);
  readonly allowed = seccionesPermitidas();
  readonly puedeAbrirPreferencias = computed(() => this.allowed().some((entrada) => entrada.path === 'settings'));
  readonly groups = computed(() => [...new Set(this.allowed().map((n) => n.group))]);
  items(group: string) {
    return this.allowed().filter((i) => i.group === group);
  }
  readonly usuario = computed(() => ({
    name: this.store.user()?.name ?? '',
    email: this.store.user()?.email ?? '',
    initials: this.userInitials(),
    photoUrl: this.store.user()?.photoUrl,
  }));
  userInitials(): string {
    return (this.store.user()?.name ?? 'Usuario')
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }
  verTutorial(): void {
    setTimeout(() => this.tutorial.abrirCentro());
  }
  reportarProblema(): void {
    if (!this.preparandoReporte()) this.reporteSolicitado.set(true);
  }
  closeMobileMenu(): void {
    this.sidebar.setOpenMobile(false);
  }
  async instalarApp(): Promise<void> {
    if (await this.instalacion.instalar()) return;
    if (this.instalacion.instruccionIos()) void notifier().then((toast) => toast(this.i18n.t('pwa.installIos')));
  }
  async logout(): Promise<void> {
    await this.arranque.cerrarSesion();
  }
}
