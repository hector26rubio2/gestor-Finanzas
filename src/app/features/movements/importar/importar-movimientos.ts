import { Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { firstValueFrom } from 'rxjs';
import { EconomicEffect, CashFlow, MovementKind } from '@core/utils/movement-kinds';
import { I18nService } from '@core/i18n';
import { FinanceApiClient, type CreateMovementBody } from '@core/api';
import { CAPABILITIES, AppStore, type Account, type Movement } from '@core/state';
import { P } from '@core/modelo';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { OverlayComponent } from '@ui/overlay';
import { UiOption, UiSelectComponent } from '@ui/select';
import { TableZoneComponent } from '@ui/table-zone';
import { DataTableComponent } from '@ui/data-table';
import { MovementsBookService } from '@shared/movements';
import { crearLecturaDeMovimientos } from '@shared/movements/lectura-de-movimientos';
import { ExtractoParseado, FilaDelExtracto, interpretarExtracto, normalizar } from '../dominio/extracto-parse';
import { Router } from '@angular/router';
import { loteDesdeExtracto, type MotivoSinLote } from '@features/importacion/dominio/lote-desde-extracto';
import { EntregaDeExtracto } from '@features/importacion/entrega-de-extracto';

export function clavesDelLibro(movimientos: readonly Movement[], cuentaId: string): ReadonlyMap<string, number> {
  const claves = new Map<string, number>();
  for (const m of movimientos) {
    if (m.accountId !== cuentaId || m.anulado) continue;
    const clave = `${m.date}|${m.amount}|${normalizar(m.description ?? '')}`;
    claves.set(clave, (claves.get(clave) ?? 0) + 1);
  }
  return claves;
}

export function filasConOcurrencia(
  filas: readonly FilaDelExtracto[],
  existentes: ReadonlyMap<string, number>,
  invertir: boolean,
  fallidas: readonly string[] | null,
) {
  const repeticiones = new Map<string, number>();
  const reintentar = fallidas ? new Set(fallidas) : null;
  return filas
    .map((fila) => {
      const importe = invertir ? -fila.importe : fila.importe;
      const clave = `${fila.fecha}|${importe}|${normalizar(fila.descripcion)}`;
      const ocurrencia = repeticiones.get(clave) ?? 0;
      repeticiones.set(clave, ocurrencia + 1);
      // En un reintento, las filas fallidas conservan su clave; el servidor decide si ya se aplicaron.
      return { ...fila, importe, ocurrencia, duplicada: !reintentar && ocurrencia < (existentes.get(clave) ?? 0) };
    })
    .filter((fila) => !reintentar || reintentar.has(fila.id));
}

function llaveDeImportacion(texto: string): string {
  let hash = 5381;
  for (let i = 0; i < texto.length; i++) hash = (hash * 33) ^ texto.charCodeAt(i);
  return `importar:${(hash >>> 0).toString(36)}`;
}

export function cuerpoDeMovimientoImportado(
  fila: FilaDelExtracto,
  cuenta: Account,
  indice: number,
): CreateMovementBody {
  const esIngreso = fila.importe > 0;
  const esTarjeta = cuenta.type === 'credit';
  if (esTarjeta && esIngreso) throw new Error('El abono requiere una cuenta de origen');
  return {
    date: fila.fecha,
    kind: esIngreso ? MovementKind.income : esTarjeta ? MovementKind.cardPurchase : MovementKind.expense,
    effect: esIngreso ? EconomicEffect.income : EconomicEffect.expense,
    flow: esIngreso ? CashFlow.inflow : CashFlow.outflow,
    amount: { amount: String(Math.abs(fila.importe)), currency: cuenta.currency },
    links: esTarjeta ? { card: cuenta.id } : { account: cuenta.id },
    ...(fila.descripcion ? { description: fila.descripcion } : {}),
    idempotencyKey: llaveDeImportacion(`${cuenta.id}|${fila.fecha}|${fila.importe}|${fila.descripcion}|${indice}`),
  };
}

@Component({
  selector: 'fin-importar-movimientos',
  imports: [
    FormsModule,
    HlmButton,
    DataTableComponent,
    FieldComponent,
    IconComponent,
    OverlayComponent,
    TableZoneComponent,
    UiSelectComponent,
  ],
  templateUrl: './importar-movimientos.html',
})
export class ImportarMovimientosComponent {
  readonly i18n = inject(I18nService);
  readonly store = inject(AppStore);
  readonly Math = Math;
  private readonly api = inject(FinanceApiClient);
  private readonly capabilities = inject(CAPABILITIES);
  private readonly book = inject(MovementsBookService);
  private readonly entrega = inject(EntregaDeExtracto);
  private readonly router = inject(Router);
  readonly cerrado = output<void>();

  private readonly archivo = signal<ExtractoParseado | null>(null);
  readonly cargosPositivos = signal(false);
  readonly fallidas = signal<readonly string[] | null>(null);
  private readonly clavesCongeladas = signal<ReadonlyMap<string, number> | null>(null);
  private readonly consultaDelLibro = computed(() => {
    const filas = this.archivo()?.filas;
    const cuenta = this.cuentaSeleccionada();
    if (!filas?.length || !cuenta || this.importando() || this.fallidas()) return null;
    const fechas = filas.map((fila) => fila.fecha).sort();
    const range = { start: fechas[0], end: fechas[fechas.length - 1] };
    return { filter: cuenta.type === 'credit' ? { cards: [cuenta.id], range } : { accounts: [cuenta.id], range } };
  });
  readonly lectura = crearLecturaDeMovimientos(this.consultaDelLibro);
  readonly verificado = computed(
    () => this.fallidas() !== null || this.clavesCongeladas() !== null || this.lectura.estado() === 'completa',
  );
  readonly extracto = computed(() => {
    const archivo = this.archivo();
    if (!archivo) return null;
    const invertir = this.cuentaSeleccionada()?.type === 'credit' && this.cargosPositivos();
    const claves = this.clavesCongeladas() ?? clavesDelLibro(this.lectura.movimientos(), this.cuentaId());
    return { ...archivo, filas: filasConOcurrencia(archivo.filas, claves, invertir, this.fallidas()) };
  });
  readonly nombreArchivo = signal('');
  readonly importando = signal(false);
  readonly cuentaId = signal('');
  readonly cifraDeCreados = signal<number | null>(null);
  readonly cifraDeFallos = signal(0);

  readonly cuentas = computed(() => this.store.data().accounts);
  readonly cuentaOptions = computed<readonly UiOption[]>(() =>
    this.cuentas().map((cuenta) => ({
      value: cuenta.id,
      label: `${cuenta.name} · ${this.i18n.t(`form.account.type.${cuenta.type}`)}`,
    })),
  );
  readonly cuentaSeleccionada = computed(() => this.cuentas().find((cuenta) => cuenta.id === this.cuentaId()) ?? null);
  readonly filasImportables = computed(() =>
    this.extracto()?.filas.filter((fila) => fila.importe < 0 || this.cuentaSeleccionada()?.type !== 'credit'),
  );
  readonly filasDescartadas = computed(
    () =>
      this.cuentaSeleccionada()?.type === 'credit' &&
      (this.extracto()?.filas.some((fila) => fila.importe > 0) ?? false),
  );
  readonly filasNuevas = computed(() => this.filasImportables()?.filter((fila) => !fila.duplicada) ?? []);
  readonly duplicadasEnElArchivo = computed(() => this.extracto()?.filas.filter((fila) => fila.duplicada).length ?? 0);
  readonly vistaPrevia = computed(() => this.extracto()?.filas ?? []);
  readonly columnas = computed(() => [
    { key: 'date', label: this.i18n.t('movements.column.date') },
    { key: 'description', label: this.i18n.t('movements.column.description') },
    { key: 'amount', label: this.i18n.t('movements.column.amount') },
    { key: 'duplicada', label: this.i18n.t('movements.import.column.duplicate') },
  ]);
  readonly filasDeLaTabla = computed(() =>
    this.vistaPrevia().map((fila) => ({
      id: fila.id,
      date: fila.fecha,
      description: fila.descripcion || '—',
      amount: this.store.money(fila.importe, this.cuentaSeleccionada()?.currency),
      duplicada:
        this.cuentaSeleccionada()?.type === 'credit' && fila.importe > 0
          ? this.i18n.t('movements.import.summary.cardIncome')
          : fila.duplicada
            ? this.i18n.t('movements.import.duplicate')
            : this.verificado()
              ? '—'
              : this.i18n.t('movements.import.unverifiedRow'),
    })),
  );

  elegirCuenta(value: string): void {
    if (this.importando() || this.fallidas()) return;
    this.cargosPositivos.set(false);
    this.motivoSinCarga.set(null);
    this.cuentaId.set(value);
  }

  elegirArchivo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;
    this.nombreArchivo.set(archivo.name);
    this.cifraDeCreados.set(null);
    this.cifraDeFallos.set(0);
    const lector = new FileReader();
    lector.onload = () => {
      const texto = typeof lector.result === 'string' ? lector.result : '';
      this.fallidas.set(null);
      this.clavesCongeladas.set(null);
      this.cargosPositivos.set(false);
      this.archivo.set(interpretarExtracto(texto));
      if (!this.cuentaId())
        this.cuentaId.set(this.cuentas().find((cuenta) => cuenta.isDefault)?.id ?? this.cuentas()[0]?.id ?? '');
    };
    lector.readAsText(archivo, 'utf-8');
    input.value = '';
  }

  soltarArchivo(): void {
    if (this.importando()) return;
    this.archivo.set(null);
    this.fallidas.set(null);
    this.clavesCongeladas.set(null);
    this.nombreArchivo.set('');
    this.motivoSinCarga.set(null);
    this.cifraDeCreados.set(null);
    this.cifraDeFallos.set(0);
  }

  readonly puedeRevisarEnCarga = computed(
    () =>
      this.entrega.disponible() &&
      !this.importando() &&
      !this.fallidas() &&
      this.verificado() &&
      this.filasNuevas().length > 0,
  );
  readonly motivoSinCarga = signal<MotivoSinLote | null>(null);

  async revisarEnCarga(): Promise<void> {
    const cuenta = this.cuentaSeleccionada();
    if (!cuenta || !this.puedeRevisarEnCarga()) return;
    const resultado = loteDesdeExtracto(this.filasNuevas(), cuenta);
    if (resultado.tipo === 'no-representable') {
      this.motivoSinCarga.set(resultado.motivo);
      return;
    }
    this.entrega.entregar(resultado.lote);
    if (await this.router.navigateByUrl('/import').catch(() => false)) this.cerrado.emit();
    else this.entrega.recoger();
  }

  confirmar(event?: Event): void {
    event?.preventDefault();
    const cuenta = this.cuentaSeleccionada();
    if (!cuenta || this.importando() || !this.verificado() || !this.capabilities.allows(P.movimientos.crear)) return;
    const filas = this.filasNuevas();
    if (!filas.length) return;
    this.clavesCongeladas.set(clavesDelLibro(this.lectura.movimientos(), cuenta.id));
    this.importando.set(true);
    void this.importar(filas, cuenta);
  }

  private async importar(filas: readonly (FilaDelExtracto & { ocurrencia: number })[], cuenta: Account): Promise<void> {
    let creadas = 0;
    const errores: string[] = [];
    const porLote = 4;
    for (let inicio = 0; inicio < filas.length; inicio += porLote) {
      const lote = filas.slice(inicio, inicio + porLote);
      const resultados = await Promise.allSettled(
        lote.map(async (fila) => {
          const cuerpo = cuerpoDeMovimientoImportado(fila, cuenta, fila.ocurrencia);
          return firstValueFrom(this.api.createMovement(cuerpo));
        }),
      );
      for (const [indice, resultado] of resultados.entries()) {
        if (resultado.status === 'fulfilled') creadas++;
        else errores.push(lote[indice].id);
      }
      this.cifraDeCreados.set(creadas);
    }
    const fallos = errores.length;
    this.cifraDeFallos.set(fallos);
    if (fallos) this.fallidas.set(errores);
    this.importando.set(false);
    if (creadas) {
      this.store.toast.set(this.i18n.t('movements.import.doneToast', { count: creadas, failed: fallos }));
      await this.book.loadMovementPage(1);
      if (fallos) return;
      this.soltarArchivo();
      this.cerrado.emit();
    } else {
      this.store.toast.set(this.i18n.t('movements.import.failedToast', { count: fallos }));
    }
  }
}
