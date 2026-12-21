import { computed, Inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_ROUTES } from '@core/api/api-routes';
import { API_TRANSPORT, ApiTransport } from '@core/http/api-http-client';
import { Fila, Lote, Modo, Plan } from './borrador';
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

interface ReglasDeEnvio {
  acceso(): boolean;
  vistaPrevia(): boolean;
  permiteModo(modo: Modo): boolean;
  editando(): boolean;
  vigente(): boolean;
  alComenzar(): void;
}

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

/** Una instancia por pantalla: los borradores y su vista previa no se comparten entre cargas. */
@Injectable()
export class CargaFachada {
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

  private documentoValidado = '';

  constructor(@Inject(API_TRANSPORT) private readonly api: ApiTransport) {}

  actualizar(lotes: Lote[], contexto: ContextoDeCarga): void {
    const doc = prepararLoteDeCarga(lotes, contexto);
    this.plan.set(null);
    this.estadoLotes.set(lotes);
    this.estadoDocumento.set(doc);
  }

  async leerArchivo(archivo: File): Promise<string | undefined> {
    if (this.ocupado()) return;
    this.estadoOcupado.set(true);
    try {
      if (!/\.(json|csv|tsv)$/i.test(archivo.name))
        throw Error(
          'Formato no admitido. Sube un archivo JSON, CSV o TSV. Para Excel, guarda la hoja como CSV o TSV, o copia y pega sus celdas.',
        );
      if (archivo.size > 10485760) throw Error('El archivo supera 10 MB.');
      const texto = await leerTextoDeArchivo(archivo);
      if (!texto.trim()) throw Error('El archivo está vacío.');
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

  async enviar(ver: boolean, confirmado: boolean, reglas: ReglasDeEnvio): Promise<ResultadoDeEnvio> {
    if (
      !reglas.acceso() ||
      this.ocupado() ||
      reglas.editando() ||
      !this.lotes().length ||
      this.lotes().some((lote) => !reglas.permiteModo(lote.modo))
    )
      return { tipo: 'omitido' };

    if (
      ver ? !reglas.vistaPrevia() : reglas.vistaPrevia() && (!this.planConfirmable() || this.loteYaGuardadoSinCambios())
    )
      return { tipo: 'omitido' };

    const borrador = this.solicitud();
    if (!ver && reglas.vistaPrevia() && !this.coincideConVistaPrevia(borrador)) {
      this.plan.set(null);
      return { tipo: 'borrador-cambio' };
    }
    if (!ver && !confirmado) return { tipo: 'confirmar' };

    this.estadoOcupado.set(true);
    this.estadoAplicando.set(!ver);
    try {
      reglas.alComenzar();
      this.plan.set(null);
      if (ver) {
        const plan = await firstValueFrom(
          this.api.request<Plan>({ ...borrador.request, path: API_ROUTES.meImport + '/preview' }),
        );
        if (reglas.vistaPrevia() && reglas.vigente() && this.aceptarVistaPrevia(borrador, plan))
          return { tipo: 'vista-previa', plan };
      } else {
        const recibo = await firstValueFrom(
          this.api.request<ReciboDeCarga>({ ...borrador.request, path: API_ROUTES.meImport }),
        );
        if (reglas.acceso()) return { tipo: 'aplicado', recibo };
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
