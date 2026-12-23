import { computed, Inject, Injectable, OnDestroy, signal } from '@angular/core';
import { firstValueFrom, retry, throwError, timer } from 'rxjs';
import { API_ROUTES } from '@core/api/api-routes';
import type { ApiObligation } from '@core/api/obligations.api';
import { API_TRANSPORT, ApiTransport } from '@core/http/api-http-client';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { Campo, Fila, Lote, Modo, Plan } from './borrador';
import { CargaAcceso } from './carga.acceso';
import { conciliaSaldo } from './conciliacion';
import { ContextoDeCarga, prepararLoteDeCarga } from './dominio/preparar-lote-de-carga';
import { leerTextoDeArchivo } from './entrada-tabular';

interface SolicitudDeCarga {
  method: 'POST';
  body: Fila;
  params: { modalidad: string };
}

interface BorradorEnviado {
  request: SolicitudDeCarga;
  documento: string;
}

export type AccesoDeCarga = Pick<CargaAcceso, 'acceso' | 'preview' | 'permite' | 'permiteModo'>;

export interface ReciboDeCarga {
  hashDelArchivo?: string;
  destinos?: { coleccion: string; ref: string; id: string; estado: string }[];
  creados: number;
  enlazados: number;
  omitidos: number;
}

type ResultadoDeEnvio =
  | { tipo: 'omitido' | 'confirmar' | 'borrador-cambio' }
  | { tipo: 'vista-previa'; plan: Plan }
  | { tipo: 'aplicado'; recibo: ReciboDeCarga }
  | { tipo: 'error'; estado?: number };

@Injectable()
export class CargaFachada implements OnDestroy {
  private readonly estadoLotes = signal<Lote[]>([]);
  private readonly estadoDocumento = signal<Fila>({});
  readonly lotes = this.estadoLotes.asReadonly();
  readonly doc = this.estadoDocumento.asReadonly();
  readonly plan = signal<Plan | null>(null);
  private readonly estadoOcupado = signal(false);
  readonly ocupado = this.estadoOcupado.asReadonly();
  private readonly estadoAplicando = signal(false);
  readonly aplicando = this.estadoAplicando.asReadonly();
  readonly descuadres = computed(() => this.plan()?.grafo.nodos.filter((n) => !conciliaSaldo(n)) ?? []);
  readonly planConfirmable = computed(() => !!this.plan()?.puedeConfirmar && !this.descuadres().length);
  readonly loteYaGuardadoSinCambios = computed(() => {
    const plan = this.plan();
    return !!plan?.aplicadoAntes && !plan.totales['nuevos'] && !plan.totales['errores'] && !plan.totales['sinPermiso'];
  });
  readonly mensaje = signal('');
  readonly editando = signal<number | null>(null);
  readonly esquema = signal<Record<string, Campo>>({});
  readonly tipos = computed(() => Object.keys(this.esquema()).filter((k) => this.esquema()[k].items?.properties));
  readonly deudas = signal<readonly ApiObligation[]>([]);
  private readonly estadoCargandoFormato = signal(false);
  readonly cargandoFormato = this.estadoCargandoFormato.asReadonly();

  private documentoValidado = '';
  private vigente = true;

  constructor(
    @Inject(API_TRANSPORT) private readonly api: ApiTransport,
    @Inject(CargaAcceso) private readonly acceso: AccesoDeCarga,
    @Inject(I18nService) private readonly i18n: Pick<I18nService, 't'> = { t: (clave: string) => clave },
  ) {}

  ngOnDestroy(): void {
    this.vigente = false;
  }

  actualizar(lotes: Lote[], contexto: ContextoDeCarga): void {
    const doc = prepararLoteDeCarga(lotes, contexto);
    this.plan.set(null);
    this.estadoLotes.set(lotes);
    this.estadoDocumento.set(doc);
  }

  async cargarFormato(): Promise<void> {
    if (this.cargandoFormato()) return;
    this.estadoCargandoFormato.set(true);
    this.mensaje.set('');
    try {
      const formato = await firstValueFrom(
        this.api.request<Campo>({ method: 'GET', path: API_ROUTES.meImport + '/schema' }).pipe(
          retry({
            count: 2,
            delay: (error: { status?: number }, intento) => {
              const estado = error?.status;
              const transitorio = estado === 0 || estado === 408 || (estado != null && estado >= 500);
              return transitorio ? timer(400 * intento) : throwError(() => error);
            },
          }),
        ),
      );
      if (!this.sigueDisponible()) return;
      this.esquema.set(formato.properties ?? {});
      await this.cargarDeudas();
    } catch (e) {
      this.mensaje.set(
        this.i18n.t(
          (e as { status?: number })?.status === 429
            ? 'carga.error.demasiadasConsultas'
            : 'carga.error.formatoNoConsultado',
        ),
      );
    } finally {
      this.estadoCargandoFormato.set(false);
    }
  }

  private sigueDisponible(): boolean {
    return this.acceso.acceso() && this.vigente;
  }

  private async cargarDeudas(): Promise<void> {
    const permisos = [P.importacion.manual, P.personas.ver, P.personas.obligaciones.listar];
    if (!permisos.every((permiso) => this.acceso.permite(permiso))) return;
    try {
      const deudas = await firstValueFrom(
        this.api.request<readonly ApiObligation[]>({ method: 'GET', path: API_ROUTES.obligations }),
      );
      if (this.sigueDisponible()) this.deudas.set(deudas);
    } catch {
      this.mensaje.set(this.i18n.t('carga.error.deudasNoConsultadas'));
    }
  }

  async leerArchivo(archivo: File): Promise<string | undefined> {
    if (this.ocupado()) return;
    this.estadoOcupado.set(true);
    try {
      if (!/\.(json|csv|tsv)$/i.test(archivo.name)) throw Error(this.i18n.t('carga.error.formatoNoAdmitido'));
      if (archivo.size > 10485760) throw Error(this.i18n.t('carga.error.supera10'));
      const texto = await leerTextoDeArchivo(archivo);
      if (!texto.trim()) throw Error(this.i18n.t('carga.error.vacio'));
      return texto;
    } finally {
      this.estadoOcupado.set(false);
    }
  }

  private solicitud(): BorradorEnviado {
    const modalidad = [...new Set(this.lotes().map((lote) => lote.modo))].join(',');
    const request: SolicitudDeCarga = { method: 'POST', body: this.doc(), params: { modalidad } };
    return { request, documento: JSON.stringify(request) };
  }

  private coincideConVistaPrevia({ documento }: BorradorEnviado): boolean {
    return documento === this.documentoValidado;
  }

  private aceptarVistaPrevia({ request, documento }: BorradorEnviado, plan: Plan): boolean {
    if (request.body !== this.doc()) return false;
    this.documentoValidado = documento;
    this.plan.set(plan);
    return true;
  }

  private puedeEnviar(ver: boolean): boolean {
    const modoRevocado = (modo: Modo) => !this.acceso.permiteModo(modo);
    if (!this.acceso.acceso() || this.ocupado() || this.editando() !== null) return false;
    if (!this.lotes().length || this.lotes().some((lote) => modoRevocado(lote.modo))) return false;
    if (ver) return this.acceso.preview();
    return !this.acceso.preview() || (this.planConfirmable() && !this.loteYaGuardadoSinCambios());
  }

  async enviar(ver: boolean, confirmado = false): Promise<ResultadoDeEnvio> {
    if (!this.puedeEnviar(ver)) return { tipo: 'omitido' };

    const borrador = this.solicitud();
    if (!ver && this.acceso.preview() && !this.coincideConVistaPrevia(borrador)) {
      this.plan.set(null);
      return { tipo: 'borrador-cambio' };
    }
    if (!ver && !confirmado) return { tipo: 'confirmar' };

    this.estadoOcupado.set(true);
    this.estadoAplicando.set(!ver);
    try {
      this.mensaje.set('');
      this.plan.set(null);
      if (ver) {
        const plan = await firstValueFrom(
          this.api.request<Plan>({ ...borrador.request, path: API_ROUTES.meImport + '/preview' }),
        );
        if (this.acceso.preview() && this.vigente && this.aceptarVistaPrevia(borrador, plan))
          return { tipo: 'vista-previa', plan };
      } else {
        const recibo = await firstValueFrom(
          this.api.request<ReciboDeCarga>({ ...borrador.request, path: API_ROUTES.meImport }),
        );
        if (this.acceso.acceso()) return { tipo: 'aplicado', recibo };
      }
      return { tipo: 'omitido' };
    } catch (e) {
      return { tipo: 'error', estado: (e as { status?: number } | null)?.status };
    } finally {
      this.estadoAplicando.set(false);
      this.estadoOcupado.set(false);
    }
  }
}
