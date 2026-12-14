import {
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { BrnCommand } from '@spartan-ng/brain/command';
import { CommandPaletteService } from './command-palette.service';
import { Router } from '@angular/router';
import { HlmCommandImports } from '@spartan-ng/helm/command';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { navigation } from '@core/state/navigation';
import { CAPABILITIES, AppStore, FEATURES } from '@core/state/store';
import { PreferencesActions } from '@core/state/preferences-actions';
import { TutorialService } from '@shared/tutorial';
import { guiasDisponibles } from '@shared/tutorial/catalogo-de-guias';
import { IconComponent, IconName } from '@ui/icon/icon';
import { Pantalla } from '@ui/pantalla';
import {
  Comando,
  ContextoDeComandos,
  comandosDeApariencia,
  comandosDeMovimiento,
  comandosDeRegistro,
  normalizar,
} from './command-registry';

const MAX_MOVIMIENTOS = 8;

const ATAJOS_DE_SECCION: Readonly<Record<string, string>> = {
  dashboard: 'g d',
  movements: 'g m',
  calendar: 'g c',
  accounts: 'g a',
  people: 'g p',
  portfolio: 'g i',
  planning: 'g l',
  reports: 'g r',
  notifications: 'g n',
  admin: 'g x',
  settings: 'g s',
};

const TONOS_DE_GRUPO: Readonly<Record<string, string>> = {
  crear: 'bg-success-soft text-success',
  registrar: 'bg-info-soft text-primary',
  secciones: 'bg-accent text-primary',
  herramientas: 'bg-warning-soft text-warning',
  tutoriales: 'bg-warning-soft text-warning',
  apariencia: 'bg-warning-soft text-warning',
  cuentas: 'bg-info-soft text-primary',
  pagos: 'bg-danger-soft text-danger',
  personas: 'bg-info-soft text-primary',
  movimientos: 'bg-accent text-primary',
};

const PREFIJOS = new Set(['g', 'n']);
const ESPERA_DEL_PREFIJO_MS = 1500;

function escribiendo(destino: EventTarget | null): boolean {
  if (!(destino instanceof HTMLElement)) return false;
  return (
    destino.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(destino.tagName) ||
    !!destino.closest('[role=dialog], [role=combobox], [role=listbox], [role=menu]')
  );
}

@Component({
  selector: 'fin-command-palette',
  imports: [HlmButton, HlmCommandImports, HlmKbdImports, HlmSheetImports, IconComponent, NgTemplateOutlet],
  host: { '(document:keydown)': 'alPulsar($event)' },
  templateUrl: './command-palette.html',
})
export class CommandPaletteComponent {
  readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly store = inject(AppStore);
  private readonly preferencesActions = inject(PreferencesActions);
  private readonly tutorial = inject(TutorialService);
  private readonly caps = inject(CAPABILITIES);
  private readonly features = inject(FEATURES);
  private readonly servicio = inject(CommandPaletteService);
  private readonly pantalla = inject(Pantalla);
  readonly movil = computed(() => this.pantalla.dispositivo() === 'movil');
  readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  readonly horizontal = computed(() => this.pantalla.orientacion() === 'horizontal');
  readonly conVistaPrevia = computed(() => this.tableta() && this.horizontal());
  readonly anchoDelDialogo = computed(() => {
    if (!this.tableta()) return 'w-[min(40rem,calc(100vw-2rem))]';
    return this.horizontal()
      ? 'w-[min(58rem,calc(100vw-2rem))] max-w-none sm:max-w-none'
      : 'w-[min(44rem,calc(100vw-2rem))] max-w-none sm:max-w-none';
  });
  readonly activoId = signal<string | null>(null);
  readonly abierto = this.servicio.abierto;
  readonly buscado = signal('');

  private readonly comando = viewChild(BrnCommand);
  private readonly inyector = inject(Injector);

  constructor() {
    effect(() => {
      const comando = this.comando();
      if (!comando) return;
      if (!this.hayResultados()) {
        comando.keyManager.setActiveItem(-1);
        return;
      }
      afterNextRender(
        () => {
          if (!comando.keyManager.activeItem) comando.keyManager.setFirstItemActive();
        },
        { injector: this.inyector },
      );
    });
    effect(() => {
      if (this.abierto()) untracked(() => this.buscado.set(''));
    });
    effect((alLimpiar) => {
      const comando = this.comando();
      if (!comando) {
        untracked(() => this.activoId.set(null));
        return;
      }
      const suscripcion = comando.keyManager.change.subscribe(() =>
        this.activoId.set(comando.keyManager.activeItem?.value() ?? null),
      );
      alLimpiar(() => suscripcion.unsubscribe());
    });
  }

  private ir(ruta: string, despues?: () => void, params?: Record<string, string>): void {
    void this.router.navigate(['/' + ruta], params ? { queryParams: params } : {}).then(() => despues?.());
  }

  private readonly contexto = computed<ContextoDeComandos>(() => {
    const miTema = this.store.preferences().customSaved;
    return {
      t: (clave) => this.i18n.t(clave),
      permite: (permiso) => this.caps.allows(permiso),
      bandera: (clave) => this.features.enabled(clave),
      abrirMovimiento: (kind, operationType) => this.store.form.set({ kind, operationType }),
      abrirPago: () => this.pagarTarjeta(this.tarjetaConMasDeuda()),
      abrirCuenta: (tipo) => this.ir('accounts', () => this.store.form.set({ kind: 'account', accountType: tipo })),
      abrirGestion: (kind, personKind) => {
        const destino =
          kind === 'person'
            ? 'people'
            : kind === 'investment'
              ? 'portfolio'
              : kind === 'recurrence'
                ? 'calendar'
                : 'movements';
        this.ir(destino, () => this.store.form.set({ kind, personKind }));
      },
      irA: (ruta, params) => this.ir(ruta, undefined, params),
      usarTema: (tema) => this.preferencesActions.usarTema(tema),
      usarMiTema:
        miTema && this.caps.allows(P.preferencias.tema.editar)
          ? () => this.preferencesActions.usarTemaPropio(miTema)
          : undefined,
    };
  });

  private tarjetaConMasDeuda(): string | undefined {
    return [...this.store.data().accounts]
      .filter((cuenta) => cuenta.type === 'credit')
      .sort((a, b) => this.store.balance(a) - this.store.balance(b))[0]?.id;
  }

  private pagarTarjeta(id: string | undefined): void {
    if (!id) return this.ir('accounts');
    this.ir('accounts', () => {
      this.store.inspect('card', id);
      this.store.cardPaymentMode.set(true);
    });
  }

  private readonly secciones = computed<Comando[]>(() =>
    navigation
      .filter((item) => this.caps.allows(item.capability) && this.features.enabled(item.path))
      .map((item) => ({
        id: `nav-${item.path}`,
        label: this.i18n.t('nav.' + item.path),
        palabras: item.path,
        atajo: ATAJOS_DE_SECCION[item.path],
        icon: item.icon as IconName,
        run: () => this.ir(item.path),
      })),
  );

  private readonly herramientas = computed<Comando[]>(() => {
    const lista: Comando[] = [];
    if (this.caps.allows(P.movimientos.ver))
      lista.push({
        id: 'accion-buscar',
        label: this.i18n.t('command.searchMovements'),
        palabras: 'buscar filtrar search',
        icon: 'search',
        run: () => void this.router.navigate(['/movements'], { queryParams: { focus: 'search' } }),
      });
    if (this.caps.allows(P.movimientos.exportar))
      lista.push({
        id: 'accion-exportar',
        label: this.i18n.t('command.exportMovements'),
        palabras: 'exportar csv descargar export',
        icon: 'download',
        run: () => this.ir('movements'),
      });
    lista.push({
      id: 'accion-tutoriales',
      label: this.i18n.t('tutorial.center.open'),
      palabras: 'tutorial tutoriales guias ayuda aprender help learn',
      icon: 'play',
      run: () => setTimeout(() => this.tutorial.abrirCentro()),
    });
    lista.push({
      id: 'accion-tutorial',
      label: this.i18n.t('tutorial.command'),
      palabras: 'tutorial ayuda recorrido guia tour help',
      icon: 'play',
      run: () => {
        const origen = document.querySelector<HTMLElement>('[data-tour="buscar"]') ?? undefined;
        setTimeout(() => void this.tutorial.iniciar(undefined, origen));
      },
    });
    return lista;
  });

  private readonly tutoriales = computed<Comando[]>(() =>
    guiasDisponibles({
      t: (clave) => this.i18n.t(clave),
      puede: (permiso) => this.caps.allows(permiso),
      activa: (bandera) => this.features.enabled(bandera),
    }).map((guia) => ({
      id: `tutorial-${guia.id}`,
      label: this.i18n.t('tutorial.command.guide', { title: guia.titulo }),
      hint: guia.categoria,
      palabras: `tutorial guia ayuda ${guia.resumen}`,
      icon: 'play' as IconName,
      run: () => setTimeout(() => void this.tutorial.iniciarGuia(guia.id), 150),
    })),
  );

  private readonly cuentas = computed<Comando[]>(() => {
    if (!this.caps.allows(P.cuentas.ver)) return [];
    return this.store.data().accounts.map((cuenta) => ({
      id: `cuenta-${cuenta.id}`,
      label: cuenta.name,
      hint: this.store.money(this.store.balance(cuenta)),
      icon: cuenta.type === 'credit' ? 'accounts' : 'wallet',
      run: () =>
        this.ir('accounts', () => this.store.inspect(cuenta.type === 'credit' ? 'card' : 'account', cuenta.id)),
    }));
  });

  private readonly pagos = computed<Comando[]>(() => {
    if (!this.caps.allows(P.movimientos.pagos.crear)) return [];
    return this.store
      .data()
      .accounts.filter((cuenta) => cuenta.type === 'credit')
      .map((cuenta) => ({
        id: `pagar-${cuenta.id}`,
        label: this.i18n.t('command.payCard', { name: cuenta.name }),
        hint: this.store.money(this.store.deudaDe(cuenta)),
        palabras: 'pagar abonar tarjeta pay card',
        icon: 'check',
        run: () => this.pagarTarjeta(cuenta.id),
      }));
  });

  private readonly personas = computed<Comando[]>(() => {
    if (!this.caps.allows(P.personas.ver)) return [];
    return this.store.data().people.map((persona) => ({
      id: `persona-${persona.id}`,
      label: persona.name,
      hint: persona.kind === 'institution' ? this.i18n.t('people.kind.institution') : undefined,
      icon: persona.kind === 'institution' ? 'bank' : 'people',
      run: () => this.ir('people', () => this.store.inspect('person', persona.id)),
    }));
  });

  private readonly movimientos = computed<Comando[]>(() => {
    const texto = normalizar(this.buscado().trim());
    if (texto.length < 2 || !this.caps.allows(P.movimientos.ver)) return [];
    return this.store
      .data()
      .movements.filter((m) => normalizar(m.description).includes(texto))
      .slice(0, MAX_MOVIMIENTOS)
      .map((m) => ({
        id: `mov-${m.id}`,
        label: m.description,
        hint: `${m.date} · ${this.store.money(m.amount)}`,
        icon: 'movements',
        run: () => this.ir('movements', () => this.store.inspect('movement', m.id)),
      }));
  });

  readonly aceptarTodo = () => true;
  private coincide(item: Comando): boolean {
    const palabras = normalizar(this.buscado().trim()).split(/\s+/).filter(Boolean);
    const texto = normalizar(`${item.label} ${item.hint ?? ''} ${item.palabras ?? ''}`);
    return palabras.every((palabra) => texto.includes(palabra));
  }
  private filtrar(items: readonly Comando[], limite = Infinity): Comando[] {
    return items.filter((item) => this.coincide(item)).slice(0, limite);
  }
  readonly activo = computed(() => {
    const id = this.activoId();
    if (!id) return null;
    for (const grupo of this.grupos()) {
      const item = grupo.items.find((candidato) => candidato.id === id);
      if (item) return { item, grupo: grupo.label, tono: grupo.tono };
    }
    return null;
  });
  readonly hayResultados = computed(() => this.grupos().some((grupo) => grupo.items.length > 0));
  readonly grupos = computed(() => {
    const hayTexto = this.buscado().trim().length > 0;
    const contexto = this.contexto();
    const grupos = [
      { id: 'crear', label: this.i18n.t('command.group.create'), items: this.filtrar(comandosDeMovimiento(contexto)) },
      {
        id: 'registrar',
        label: this.i18n.t('command.group.register'),
        items: this.filtrar(comandosDeRegistro(contexto)),
      },
      { id: 'secciones', label: this.i18n.t('command.group.sections'), items: this.filtrar(this.secciones()) },
      { id: 'herramientas', label: this.i18n.t('command.group.tools'), items: this.filtrar(this.herramientas()) },
      {
        id: 'tutoriales',
        label: this.i18n.t('command.group.tutorials'),
        items: hayTexto ? this.filtrar(this.tutoriales(), 8) : [],
      },
      {
        id: 'apariencia',
        label: this.i18n.t('command.group.appearance'),
        items: hayTexto ? this.filtrar(comandosDeApariencia(contexto)) : [],
      },
      {
        id: 'cuentas',
        label: this.i18n.t('command.group.accounts'),
        items: this.filtrar(this.cuentas(), hayTexto ? 8 : 4),
      },
      {
        id: 'pagos',
        label: this.i18n.t('command.group.payments'),
        items: hayTexto ? this.filtrar(this.pagos(), 6) : [],
      },
      {
        id: 'personas',
        label: this.i18n.t('command.group.people'),
        items: hayTexto ? this.filtrar(this.personas(), 8) : [],
      },
      { id: 'movimientos', label: this.i18n.t('command.group.movements'), items: this.movimientos() },
    ];
    return grupos.map((grupo) => ({ ...grupo, tono: TONOS_DE_GRUPO[grupo.id] }));
  });

  private readonly porAtajo = computed(() => {
    const contexto = this.contexto();
    const mapa = new Map<string, Comando>();
    for (const comando of [...comandosDeMovimiento(contexto), ...comandosDeRegistro(contexto), ...this.secciones()])
      if (comando.atajo) mapa.set(comando.atajo, comando);
    return mapa;
  });

  private prefijo: string | null = null;
  private relojDelPrefijo: ReturnType<typeof setTimeout> | undefined;

  private soltarPrefijo(): void {
    this.prefijo = null;
    clearTimeout(this.relojDelPrefijo);
  }

  alPulsar(evento: KeyboardEvent): void {
    if (evento.defaultPrevented || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (this.abierto() || this.store.form() || escribiendo(evento.target)) return this.soltarPrefijo();
    const tecla = evento.key.toLowerCase();
    if (this.prefijo) {
      const comando = this.porAtajo().get(`${this.prefijo} ${tecla}`);
      this.soltarPrefijo();
      if (!comando) return;
      evento.preventDefault();
      comando.run();
      return;
    }
    if (PREFIJOS.has(tecla)) {
      this.prefijo = tecla;
      this.relojDelPrefijo = setTimeout(() => this.soltarPrefijo(), ESPERA_DEL_PREFIJO_MS);
      return;
    }
    if (evento.key === '/' || evento.key === '?') {
      evento.preventDefault();
      this.servicio.abrir();
    }
  }

  confirmar(evento: Event): void {
    evento.stopPropagation();
    const activo = document.querySelector('[data-slot=command-item][data-selected]')?.getAttribute('data-value');
    const items = this.grupos().flatMap((grupo) => grupo.items);
    const elegido = items.find((item) => item.id === activo) ?? items[0];
    if (elegido) this.elegir(elegido);
  }

  elegir(item: Comando): void {
    this.abierto.set(false);
    item.run();
  }
}
