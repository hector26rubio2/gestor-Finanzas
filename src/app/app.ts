import { CargaDePagina } from '@core/routing/carga-de-pagina';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  NgZone,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { P } from '@core/modelo/permissions';
import { safeReturnPath } from '@core/session/return-url';
import { I18nService } from '@core/i18n';
import { LogoDeArranqueComponent } from '@ui/icon/logo-de-arranque';
import { notifier } from '@core/notifications/notifier';
import { CAPABILITIES, AppStore, navigation } from '@core/state/store';
import { CommandPaletteComponent } from '@shared/command-palette/command-palette';
import { CommandPaletteService } from '@shared/command-palette/command-palette.service';
import { CentroDeTutorialesComponent } from '@shared/tutorial/centro-de-tutoriales';
import { OfertaDelTutorialComponent } from '@shared/tutorial/oferta-del-tutorial';
import { TutorialService } from '@shared/tutorial';
import { HlmToaster } from '@spartan-ng/helm/sonner';
import { HlmSkeleton } from '@spartan-ng/helm/skeleton';
import { SkeletonComponent } from '@ui/skeleton';
import { instalarPunteroDeCampo } from '@ui/field/puntero-de-campo';
import { AvisoPwaComponent } from '@shared/pwa/aviso-pwa';
import { ConsultaOfflineVista } from '@shared/pwa/consulta-offline-vista';
import { ConsultaOffline } from '@core/pwa/consulta-offline.service';
import { ShellComponent } from '@app/shell/shell';
import { seccionesPermitidas } from '@app/shell/secciones-permitidas';

@Component({
  selector: 'app-root',
  host: {
    '(document:keydown)': 'atajoDeBusqueda($event)',
  },
  imports: [
    AvisoPwaComponent,
    ConsultaOfflineVista,
    CommandPaletteComponent,
    CentroDeTutorialesComponent,
    OfertaDelTutorialComponent,
    NgTemplateOutlet,
    HlmSkeleton,
    SkeletonComponent,
    RouterOutlet,
    LogoDeArranqueComponent,
    HlmToaster,
    ShellComponent,
  ],
  templateUrl: './app.html',
})
export class AppComponent {
  readonly store = inject(AppStore);
  readonly consultaOffline = inject(ConsultaOffline);
  readonly soloCopiaGuardada = computed(
    () => this.consultaOffline.sinConexion() && !(this.store.remoteState() === 'ready' && this.store.user()),
  );
  readonly caps = inject(CAPABILITIES);
  readonly paleta = inject(CommandPaletteService);
  readonly tutorial = inject(TutorialService);
  readonly carga = inject(CargaDePagina);
  private router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly i18n = inject(I18nService);
  private readonly cargarIdioma = effect(() => void this.i18n.load(this.store.preferences().locale));

  constructor() {
    const documento = inject(DOCUMENT);
    const zona = inject(NgZone);
    afterNextRender(() => zona.runOutsideAngular(() => this.destroyRef.onDestroy(instalarPunteroDeCampo(documento))));
    afterNextRender(() => void notifier().catch(() => undefined));
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((evento) => {
      if (evento instanceof NavigationEnd) {
        const ruta = evento.urlAfterRedirects.split(/[?#]/)[0].replace(/\/$/, '');
        this.enLogin.set(ruta.endsWith('/login'));
        this.rutaActual.set(ruta);
        this.pideNuevoMovimiento.set(this.router.parseUrl(evento.urlAfterRedirects).queryParams['nuevo'] === '1');
      }
    });
  }

  readonly enLogin = signal(false);
  private readonly pideNuevoMovimiento = signal(false);

  private readonly abrirNuevoDesdeAtajo = effect(() => {
    if (!this.pideNuevoMovimiento() || this.enLogin()) return;
    if (this.store.remoteState() !== 'ready' || !this.store.user()) return;
    untracked(() => {
      this.pideNuevoMovimiento.set(false);
      if (this.caps.allows(P.movimientos.crear)) this.store.open();
      void this.router.navigate([], { queryParams: { nuevo: null }, queryParamsHandling: 'merge', replaceUrl: true });
    });
  });
  private readonly rutaActual = signal('');

  readonly esqueletoDelMenu = [1, 2, 3, 4, 5, 6, 7, 8];
  readonly cargandoSesion = computed(() => this.store.remoteState() === 'loading');

  private readonly primeraRutaPermitida = computed(() => this.allowed()[0]?.path ?? 'dashboard');

  private readonly salirDeLaEntrada = effect(() => {
    if (!this.store.user() || !this.enLogin()) return;
    const volver = safeReturnPath(this.router.parseUrl(this.router.url).queryParams['returnUrl']);
    void this.router.navigateByUrl(volver ?? '/' + this.primeraRutaPermitida());
  });

  private readonly ofrecerTutorial = effect(() => {
    if (this.store.remoteState() !== 'ready' || !this.store.user() || this.enLogin()) return;
    untracked(() => this.tutorial.ofrecerSiEsPrimeraVez());
  });

  private readonly reubicarSiSeCierraLaRuta = effect(() => {
    if (this.store.remoteState() !== 'ready' || !this.store.user() || this.enLogin()) return;
    const abiertas = this.allowed().map((entrada) => entrada.path);
    const seccion = this.rutaActual().split('/')[1];
    if (!seccion || seccion === 'sin-acceso') return;
    if (!navigation.some((entrada) => entrada.path === seccion) || abiertas.includes(seccion)) return;
    void this.router.navigateByUrl(abiertas[0] ? '/' + abiertas[0] : '/sin-acceso');
  });
  private readonly allowed = seccionesPermitidas();
  atajoDeBusqueda(evento: KeyboardEvent): void {
    if (this.soloCopiaGuardada()) return;
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
      evento.preventDefault();
      this.paleta.alternar();
    }
  }
}
