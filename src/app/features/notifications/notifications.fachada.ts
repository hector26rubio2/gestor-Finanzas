import {
  DOCUMENT,
  Injectable,
  Injector,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { FinanceApiClient } from '@core/api';
import { P } from '@core/modelo';
import { CAPABILITIES, AppStore } from '@core/state';
import { NotificationsStore } from './notifications.store';
import type { AppNotification } from '@core/modelo/view-model';
import { I18nService } from '@core/i18n';
import { HeaderActionsService, ponerAccionDeCabecera, type AccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';

import { IconName } from '@ui/icon';
import { presentacionDeAviso, tipoDeAviso, type PresentacionDeAviso } from './dominio/notification-presentation';
import { type CategoriaDeAviso, contarPorCategoria, filtrarPorCategoria } from './dominio/notification-categorias';
import { agruparPorFecha, etiquetaDeGrupo, haceCuanto, horaDeAviso } from './dominio/notification-dates';
import { SegmentedOption } from '@ui/segmented';

export const ICONO_POR_TIPO: Readonly<Record<string, IconName>> = {
  'permissions.updated': 'shield',
  'roles.updated': 'shield',
  'organization.updated': 'organization',
};

type Filtro = 'all' | 'unread';

export const TAMANO_DE_PAGINA_DE_AVISOS = 20;

@Injectable()
export class NotificationsFachada implements OnInit, OnDestroy {
  private readonly store = inject(AppStore);
  private readonly pantalla = inject(Pantalla);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly capabilities = inject(CAPABILITIES);
  private api = inject(FinanceApiClient);
  private readonly notifications = inject(NotificationsStore);
  readonly cargando = this.notifications.cargando;
  readonly fallo = this.notifications.fallo;
  private readonly headerActions = inject(HeaderActionsService);
  readonly i18n = inject(I18nService);
  readonly puedeMarcar = this.capabilities.allows(P.notificaciones.editar);
  readonly filtro = signal<Filtro>('unread');
  readonly marcando = signal<ReadonlySet<string>>(new Set());

  private readonly todas = computed(() =>
    [...this.notifications.items()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  readonly sinLeer = computed(() => this.todas().filter((n) => !n.read).length);
  private readonly publicarSinLeer = effect(() => this.headerActions.sinLeer.set(this.sinLeer()));
  readonly opciones = computed<readonly { value: Filtro; label: string; total: number }[]>(() => [
    { value: 'unread', label: this.i18n.t('notifications.filter.unread'), total: this.sinLeer() },
    { value: 'all', label: this.i18n.t('notifications.filter.all'), total: this.todas().length },
  ]);
  readonly opcionesSegmentadas = computed<readonly SegmentedOption[]>(() =>
    this.opciones().map((opcion) => ({
      value: opcion.value,
      label: opcion.label,
      insignia: opcion.value === 'unread' ? opcion.total : undefined,
    })),
  );
  readonly mostrados = signal(TAMANO_DE_PAGINA_DE_AVISOS);
  readonly categoria = signal<CategoriaDeAviso>('all');
  private readonly porEstado = computed(() =>
    this.filtro() === 'unread' ? this.todas().filter((n) => !n.read) : this.todas(),
  );
  readonly categorias = computed(() => contarPorCategoria(this.porEstado()));
  private readonly filtradas = computed(() => filtrarPorCategoria(this.porEstado(), this.categoria()));
  readonly avisoAbiertoId = signal<string | null>(null);
  readonly avisoAbierto = computed(() => this.todas().find((n) => n.id === this.avisoAbiertoId()) ?? null);
  readonly seleccionId = signal<string | null>(null);
  readonly seleccionada = computed(
    () => this.filtradas().find((n) => n.id === this.seleccionId()) ?? this.filtradas()[0] ?? null,
  );
  readonly relacionados = computed(() => {
    const actual = this.seleccionada();
    return this.todas()
      .filter((n) => n.id !== actual?.id)
      .slice(0, 6);
  });
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(
    () => this.orientacion() === 'horizontal' || ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()),
  );
  readonly panelAbierto = signal(false);
  private readonly cabecera = ponerAccionDeCabecera(() => this.accionDeCabecera());
  seleccionar(id: string): void {
    this.seleccionId.set(id);
  }
  elegirRelacionado(id: string): void {
    if (!this.filtradas().some((aviso) => aviso.id === id)) {
      if (!this.porEstado().some((aviso) => aviso.id === id)) this.cambiarFiltro('all');
      if (!this.filtradas().some((aviso) => aviso.id === id)) this.elegirCategoria('all');
    }
    this.seleccionar(id);
  }

  elegirEnLista(id: string): void {
    this.seleccionar(id);
    if (!this.horizontal()) this.panelAbierto.set(true);
  }
  cerrarPanel(): void {
    this.panelAbierto.set(false);
  }
  readonly opcionesDeCategoria = computed(() => [
    { value: 'all', label: this.i18n.t('notifications.category.all') },
    ...this.categorias().map((c) => ({ value: c.tipo, label: this.i18n.t('notifications.category.' + c.tipo) })),
    ...(this.categoria() !== 'all' && !this.categorias().some((c) => c.tipo === this.categoria())
      ? [{ value: this.categoria(), label: this.i18n.t('notifications.category.' + this.categoria()) }]
      : []),
  ]);
  readonly totalFiltradas = computed(() => this.filtradas().length);
  readonly restantes = computed(() => Math.max(0, this.totalFiltradas() - this.mostrados()));
  readonly grupos = computed(() => {
    const visibles = this.filtradas().slice(0, this.mostrados());
    return agruparPorFecha(visibles, new Date()).map((grupo) => ({
      ...grupo,
      titulo: etiquetaDeGrupo(
        this.i18n.t(`notifications.group.${grupo.clave}`),
        grupo.elementos[0].createdAt,
        this.store.preferences().locale,
      ),
    }));
  });

  constructor() {
    this.notifications.solicitar();
  }

  ngOnInit(): void {
    if (this.puedeMarcar) this.headerActions.readAll.set(() => void this.readAll());
  }
  ngOnDestroy(): void {
    this.headerActions.readAll.set(null);
    this.headerActions.sinLeer.set(0);
  }

  private accionDeCabecera(): AccionDeCabecera | null {
    const dispositivo = this.pantalla.dispositivo();
    if ((dispositivo !== 'movil' && dispositivo !== 'tableta') || !this.headerActions.puedeMarcarTodas()) return null;
    return {
      icono: 'more',
      etiqueta: this.i18n.t('notifications.options'),
      ejecutar: () => undefined,
      opciones: [
        {
          icono: 'check',
          etiqueta: this.i18n.t('notifications.markAll'),
          ejecutar: () => this.headerActions.readAll()?.(),
        },
      ],
    };
  }

  elegirCategoria(valor: CategoriaDeAviso): void {
    this.categoria.set(valor);
    this.mostrados.set(TAMANO_DE_PAGINA_DE_AVISOS);
  }

  cambiarFiltro(valor: string): void {
    this.filtro.set(valor === 'unread' ? 'unread' : 'all');
    this.mostrados.set(TAMANO_DE_PAGINA_DE_AVISOS);
  }

  mostrarMas(): void {
    this.mostrados.update((actual) => actual + TAMANO_DE_PAGINA_DE_AVISOS);
  }

  reintentar(): void {
    this.notifications.recargar();
  }

  icono(notificacion: AppNotification): IconName {
    return ICONO_POR_TIPO[notificacion.kind] ?? presentacionDeAviso(notificacion.kind).icono;
  }

  presentacion(notificacion: AppNotification): PresentacionDeAviso {
    return { ...presentacionDeAviso(notificacion.kind), icono: this.icono(notificacion) };
  }

  abrirAviso(id: string): void {
    this.avisoAbiertoId.set(id);
    const aviso = this.todas().find((n) => n.id === id);
    if (aviso && !aviso.read) void this.mark(id);
  }

  cerrarAviso(): void {
    this.avisoAbiertoId.set(null);
  }

  cuando(notificacion: AppNotification): string {
    return haceCuanto(notificacion.createdAt, new Date(), this.store.preferences().locale);
  }

  categoriaDe(notificacion: AppNotification): string {
    return this.i18n.t(`notifications.category.${tipoDeAviso(notificacion.kind)}`);
  }

  hora(notificacion: AppNotification): string {
    return horaDeAviso(notificacion.createdAt, this.store.preferences().locale);
  }

  fechaCompleta(notificacion: AppNotification): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, { dateStyle: 'long', timeStyle: 'short' }).format(
      new Date(notificacion.createdAt),
    );
  }

  async readAll(): Promise<void> {
    if (!this.puedeMarcar) return;
    const ids = this.notifications
      .items()
      .filter((item) => !item.read && !this.marcando().has(item.id))
      .map((item) => item.id);
    if (ids.length === 0) return;
    const contexto = this.notifications.contexto();
    this.marcando.update((actual) => new Set([...actual, ...ids]));
    try {
      const resultados = await Promise.allSettled(ids.map((id) => firstValueFrom(this.api.markNotificationRead(id))));
      if (contexto !== this.notifications.contexto()) return;
      const exitosas = ids.filter((_, indice) => resultados[indice].status === 'fulfilled');
      if (exitosas.length > 0) this.notifications.marcarLeidas(new Set(exitosas));
      if (exitosas.length < ids.length) this.store.toast.set(this.i18n.t('notifications.updateError'));
    } finally {
      this.liberarMarcas(ids);
    }
  }

  mark(id: string, evento?: Event): Promise<void> {
    return this.cambiarLectura(id, true, evento);
  }

  marcarNoLeida(id: string, evento?: Event): Promise<void> {
    return this.cambiarLectura(id, false, evento);
  }

  private async cambiarLectura(id: string, leida: boolean, evento?: Event): Promise<void> {
    if (!this.puedeMarcar || this.marcando().has(id)) return;
    const contexto = this.notifications.contexto();
    const boton = evento?.currentTarget as HTMLElement | null;
    const raiz = boton?.closest('app-notifications-tab');
    this.marcando.update((actual) => new Set(actual).add(id));
    try {
      await firstValueFrom(leida ? this.api.markNotificationRead(id) : this.api.markNotificationRead(id, false));
      if (contexto !== this.notifications.contexto()) return;
      const teniaFoco = boton === this.document.activeElement;
      if (leida) this.notifications.marcarLeidas(new Set([id]));
      else this.notifications.marcarNoLeida(id);
      if (teniaFoco && raiz) {
        afterNextRender(
          () => {
            if (boton?.isConnected || this.document.activeElement !== this.document.body) return;
            const destino =
              raiz.querySelector<HTMLElement>('[data-slot="aviso-tableta"][aria-pressed="true"]') ??
              raiz.querySelector<HTMLElement>('[data-slot="cambiar-lectura"]:not([aria-disabled="true"])') ??
              raiz.querySelector<HTMLElement>(
                '[data-tour="notificaciones-filtro"] [aria-checked="true"], [data-tour="notificaciones-filtro"] [aria-selected="true"]',
              );
            destino?.focus();
          },
          { injector: this.injector },
        );
      }
    } catch (error) {
      if (contexto === this.notifications.contexto()) {
        this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('notifications.updateError'));
      }
    } finally {
      this.liberarMarcas([id]);
    }
  }

  private liberarMarcas(ids: readonly string[]): void {
    this.marcando.update((actual) => {
      const siguiente = new Set(actual);
      for (const id of ids) siguiente.delete(id);
      return siguiente;
    });
  }
}
