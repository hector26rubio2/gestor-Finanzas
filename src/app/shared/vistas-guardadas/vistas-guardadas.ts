import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  Injector,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import {
  HlmDropdownMenu,
  HlmDropdownMenuItem,
  HlmDropdownMenuLabel,
  HlmDropdownMenuSeparator,
  HlmDropdownMenuTrigger,
} from '@spartan-ng/helm/dropdown-menu';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmInput } from '@spartan-ng/helm/input';
import { firstValueFrom } from 'rxjs';
import { type ApiSavedDashboard, type ApiDashboardMember, DashboardsApi, type TipoDeVista } from '@core/api';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES } from '@core/state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { UiSelectComponent, type UiOption } from '@ui/select';

export interface PlantillaDeVista {
  readonly id: string;
  readonly nombre: string;
  readonly json: string;
}

export interface VistaCargada {
  readonly json: string | null;
  readonly soloLectura: boolean;
}

const PERMISOS: Record<TipoDeVista, { crear: string; compartir: string }> = {
  dashboard: { crear: 'dashboard.tableros.crear', compartir: 'dashboard.tableros.accesos.editar' },
  'plan.deudas': { crear: 'planificacion.planes.crear', compartir: 'planificacion.planes.accesos.editar' },
  'plan.compras': { crear: 'planificacion.planes.crear', compartir: 'planificacion.planes.accesos.editar' },
  'plan.vacaciones': { crear: 'planificacion.planes.crear', compartir: 'planificacion.planes.accesos.editar' },
  'plan.inversiones': { crear: 'planificacion.planes.crear', compartir: 'planificacion.planes.accesos.editar' },
  reporte: { crear: 'reportes.propios.crear', compartir: 'reportes.propios.accesos.editar' },
};

const SIN_VISTA = '';
const PREFIJO_PLANTILLA = 'plantilla:';

type Panel = 'nuevo' | 'renombrar' | 'compartir' | null;

@Component({
  selector: 'fin-vistas-guardadas',
  imports: [
    FormsModule,
    HlmButton,
    HlmCheckbox,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuLabel,
    HlmDropdownMenuSeparator,
    HlmDropdownMenuTrigger,
    HlmInput,
    HlmTooltip,
    HlmPopoverImports,
    ConfirmDialogComponent,
    HojaComponent,
    IconComponent,
    NgTemplateOutlet,
    UiSelectComponent,
  ],
  host: { class: 'grid gap-2', '[class.gap-0!]': 'accionesCompactas()' },
  templateUrl: './vistas-guardadas.html',
})
export class VistasGuardadasComponent {
  readonly i18n = inject(I18nService);
  private readonly injector = inject(Injector);

  private get api(): DashboardsApi {
    return this.injector.get(DashboardsApi);
  }
  private readonly store = inject(AppStore);
  private readonly capabilities = inject(CAPABILITIES);

  readonly tipo = input.required<TipoDeVista>();
  readonly estado = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly vacia = input.required<string>();
  readonly plantillas = input<readonly PlantillaDeVista[]>([]);
  readonly movil = input(false);
  readonly formulariosFlotantes = input(false);
  readonly accionesCompactas = input(false);
  readonly cargar = output<VistaCargada>();
  readonly estadoGuardado = output<string>();

  readonly vistas = signal<readonly ApiSavedDashboard[]>([]);
  readonly miembros = signal<readonly ApiDashboardMember[]>([]);
  readonly seleccionInicial = input<{ readonly id: string; readonly base: string | null }>();
  readonly seleccion = linkedSignal(() => this.seleccionInicial()?.id ?? SIN_VISTA);
  readonly guardado = linkedSignal(() => this.seleccionInicial()?.base ?? null);
  readonly panel = signal<Panel>(null);
  readonly nombre = signal('');
  readonly elegidos = signal<ReadonlySet<string>>(new Set());
  readonly confirmarBorrado = signal(false);
  readonly error = signal('');
  readonly cargandoSeleccion = signal(false);
  private versionSeleccion = 0;
  private readonly fijarAlCargar = signal(false);
  private readonly fijarLineaBase = effect(() => {
    const estado = this.estado();
    if (!this.fijarAlCargar()) return;
    untracked(() => {
      this.guardado.set(estado);
      this.fijarAlCargar.set(false);
      this.cargandoSeleccion.set(false);
    });
  });

  readonly disponible = computed(() => this.store.remoteState() === 'ready');
  readonly puedeCrear = computed(() => this.disponible() && this.capabilities.allows(PERMISOS[this.tipo()].crear));
  readonly puedeCompartir = computed(
    () => this.disponible() && this.capabilities.allows(PERMISOS[this.tipo()].compartir),
  );
  readonly disparador = computed(
    () => this.opciones().find((o) => o.value === this.seleccion())?.label ?? this.vacia(),
  );
  readonly tituloDeHoja = computed(() => {
    const clave = {
      nuevo: 'savedViews.saveAsMenu',
      renombrar: 'savedViews.rename',
      compartir: 'savedViews.share',
    } as const;
    const panel = this.panel();
    return panel ? this.i18n.t(clave[panel]) : '';
  });
  readonly activa = computed(() => this.vistas().find((v) => v.id === this.seleccion()) ?? null);
  readonly esPropia = computed(() => this.activa()?.isMine === true);
  readonly sinGuardar = computed(
    () => this.esPropia() && this.guardado() !== null && this.guardado() !== this.estado(),
  );

  readonly opciones = computed<UiOption[]>(() => [
    { value: SIN_VISTA, label: this.vacia() },
    ...this.plantillas().map((p) => ({
      value: `${PREFIJO_PLANTILLA}${p.id}`,
      label: p.nombre,
      description: this.i18n.t('savedViews.template'),
    })),
    ...this.vistas()
      .filter((v) => v.isMine)
      .map((v) => ({
        value: v.id,
        label: v.name,
        description: v.sharedWith.length
          ? this.i18n.t('savedViews.sharedWithCount', { n: v.sharedWith.length })
          : undefined,
      })),
    ...this.vistas()
      .filter((v) => !v.isMine)
      .map((v) => ({
        value: v.id,
        label: v.name,
        description: this.i18n.t('savedViews.sharedBy', { name: v.owner.name }),
      })),
  ]);

  private readonly traer = effect(() => {
    const tipo = this.tipo();
    if (!this.disponible()) return;
    untracked(() => {
      this.versionSeleccion++;
      this.fijarAlCargar.set(false);
      this.cargandoSeleccion.set(false);
      void this.recargar(tipo);
    });
  });

  async elegir(valor: string): Promise<void> {
    this.error.set('');
    const version = ++this.versionSeleccion;
    const tipo = this.tipo();
    this.guardado.set(null);
    this.fijarAlCargar.set(false);
    this.cargandoSeleccion.set(false);
    this.seleccion.set(valor);
    if (valor === SIN_VISTA) {
      this.cargar.emit({ json: null, soloLectura: false });
      return;
    }
    if (valor.startsWith(PREFIJO_PLANTILLA)) {
      const plantilla = this.plantillas().find((p) => `${PREFIJO_PLANTILLA}${p.id}` === valor);
      this.cargar.emit({ json: plantilla?.json ?? null, soloLectura: false });
      return;
    }
    this.cargandoSeleccion.set(true);
    try {
      const vista = await firstValueFrom(this.api.una(tipo, valor));
      if (version !== this.versionSeleccion || tipo !== this.tipo()) return;
      this.cargar.emit({ json: vista.layoutJson, soloLectura: !vista.isMine });
      this.fijarAlCargar.set(vista.isMine);
      if (!vista.isMine) this.cargandoSeleccion.set(false);
    } catch (error) {
      if (version !== this.versionSeleccion || tipo !== this.tipo()) return;
      this.error.set(this.mensaje(error));
      this.cargandoSeleccion.set(false);
    }
  }
  alCambiarFlotante(accion: Exclude<Panel, null>, estado: 'open' | 'closed'): void {
    if (estado === 'open' && this.panel() !== accion) this.abrirPanel(accion);
    else if (estado === 'closed' && this.panel() === accion) this.panel.set(null);
  }

  abrirPanel(panel: Panel): void {
    this.error.set('');
    if (this.panel() === panel) {
      this.panel.set(null);
      return;
    }
    this.panel.set(panel);
    this.nombre.set(panel === 'renombrar' ? (this.activa()?.name ?? '') : '');
    if (panel === 'compartir') {
      this.elegidos.set(new Set(this.activa()?.sharedWith.map((p) => p.id) ?? []));
      void firstValueFrom(this.api.miembrosPara(this.tipo()))
        .then((lista) => this.miembros.set(lista))
        .catch(() => this.miembros.set([]));
    }
  }

  alternarMiembro(id: string, elegido: boolean): void {
    this.elegidos.update((actual) => {
      const siguiente = new Set(actual);
      if (elegido) siguiente.add(id);
      else siguiente.delete(id);
      return siguiente;
    });
  }

  async guardarCambios(): Promise<void> {
    const vista = this.activa();
    if (!vista?.isMine) return;
    const estado = this.estado();
    try {
      await firstValueFrom(
        this.api.actualizar(this.tipo(), vista.id, {
          name: vista.name,
          layoutJson: estado,
          isPinned: vista.isPinned,
        }),
      );
      this.guardado.set(estado);
      this.estadoGuardado.emit(estado);
      await this.recargar(this.tipo());
    } catch (error) {
      this.error.set(this.mensaje(error));
    }
  }

  async confirmar(): Promise<void> {
    this.error.set('');
    const estado = this.estado();
    try {
      const panel = this.panel();
      const vista = this.activa();
      if (panel === 'nuevo') {
        const creada = await firstValueFrom(this.api.crear(this.tipo(), { name: this.nombre(), layoutJson: estado }));
        await this.recargar(this.tipo());
        this.seleccion.set(creada.id);
        this.guardado.set(estado);
        this.estadoGuardado.emit(estado);
      }
      if (panel === 'renombrar' && vista?.isMine) {
        await firstValueFrom(
          this.api.actualizar(this.tipo(), vista.id, {
            name: this.nombre(),
            layoutJson: estado,
            isPinned: vista.isPinned,
          }),
        );
        this.guardado.set(estado);
        this.estadoGuardado.emit(estado);
        await this.recargar(this.tipo());
      }
      if (panel === 'compartir' && vista?.isMine) {
        await firstValueFrom(this.api.compartirCon(this.tipo(), vista.id, [...this.elegidos()]));
        await this.recargar(this.tipo());
      }
      this.panel.set(null);
    } catch (error) {
      this.error.set(this.mensaje(error));
    }
  }

  protected readonly esPlan = computed(() => this.tipo().startsWith('plan.'));
  protected readonly borrarPendientes = signal(false);

  protected cancelarBorrado(): void {
    this.confirmarBorrado.set(false);
    this.borrarPendientes.set(false);
  }

  async borrar(): Promise<void> {
    const pendientes = this.esPlan() ? (this.borrarPendientes() ? 'delete' : 'keep') : undefined;
    this.cancelarBorrado();
    const vista = this.activa();
    if (!vista?.isMine) return;
    try {
      await firstValueFrom(this.api.borrar(this.tipo(), vista.id, pendientes));
      await this.recargar(this.tipo());
      await this.elegir(SIN_VISTA);
    } catch (error) {
      this.error.set(this.mensaje(error));
    }
  }

  private async recargar(tipo: TipoDeVista): Promise<void> {
    try {
      this.vistas.set(await firstValueFrom(this.api.lista(tipo)));
    } catch {
      this.vistas.set([]);
    }
  }

  private mensaje(error: unknown): string {
    return (error as { error?: { detail?: string } })?.error?.detail ?? this.i18n.t('savedViews.error');
  }
}
