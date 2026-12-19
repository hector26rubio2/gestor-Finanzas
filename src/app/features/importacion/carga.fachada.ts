import { Injectable, signal } from '@angular/core';
import { Fila, Lote, Plan } from './borrador';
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

/** Una instancia por pantalla: los borradores y su vista previa no se comparten entre cargas. */
@Injectable()
export class CargaFachada {
  private readonly estadoLotes = signal<Lote[]>([]);
  private readonly estadoDocumento = signal<Fila>({});
  readonly lotes = this.estadoLotes.asReadonly();
  readonly doc = this.estadoDocumento.asReadonly();
  readonly plan = signal<Plan | null>(null);
  private documentoValidado = '';

  actualizar(lotes: Lote[], contexto: ContextoDeCarga): void {
    const doc = prepararLoteDeCarga(lotes, contexto);
    this.plan.set(null);
    this.estadoLotes.set(lotes);
    this.estadoDocumento.set(doc);
  }

  async leerArchivo(archivo: File): Promise<string> {
    if (!/\.(json|csv|tsv)$/i.test(archivo.name))
      throw Error(
        'Formato no admitido. Sube un archivo JSON, CSV o TSV. Para Excel, guarda la hoja como CSV o TSV, o copia y pega sus celdas.',
      );
    if (archivo.size > 10485760) throw Error('El archivo supera 10 MB.');
    const texto = await leerTextoDeArchivo(archivo);
    if (!texto.trim()) throw Error('El archivo está vacío.');
    return texto;
  }

  solicitud(): BorradorEnviado {
    const modalidad = [...new Set(this.lotes().map((lote) => lote.modo))].join(',');
    const request: SolicitudDeCarga = { method: 'POST', body: this.doc(), params: { modalidad } };
    return { request, documento: JSON.stringify(request) };
  }

  coincideConVistaPrevia({ documento }: BorradorEnviado): boolean {
    return documento === this.documentoValidado;
  }

  aceptarVistaPrevia({ request, documento }: BorradorEnviado, plan: Plan): boolean {
    if (request.body !== this.doc()) return false;
    this.documentoValidado = documento;
    this.plan.set(plan);
    return true;
  }
}
