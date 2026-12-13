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
import { ExtractoParseado, FilaDelExtracto, interpretarExtracto, normalizar } from '../dominio/extracto-parse';

export function clavesDelLibro(movimientos: readonly Movement[]): ReadonlySet<string> {
  return new Set(movimientos.map((m) => `${m.date}|${m.amount}|${normalizar(m.description ?? '')}`));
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
  readonly cerrado = output<void>();

  readonly extracto = signal<ExtractoParseado | null>(null);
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
    this.extracto()?.filas.filter((fila) => fila.importe > 0 || this.cuentaSeleccionada()?.type !== 'credit'),
  );
  readonly filasDescartadas = computed(
    () =>
      this.cuentaSeleccionada()?.type === 'credit' &&
      (this.extracto()?.filas.some((fila) => fila.importe > 0) ?? false),
  );
  readonly filasNuevas = computed(() => this.filasImportables()?.filter((fila) => !fila.duplicada) ?? []);
  readonly duplicadasEnElArchivo = computed(() => this.extracto()?.filas.filter((fila) => fila.duplicada).length ?? 0);
  readonly vistaPrevia = computed(() => (this.extracto()?.filas ?? []).slice(0, 25));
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
      amount: this.store.money(fila.importe),
      duplicada: fila.duplicada ? this.i18n.t('movements.import.duplicate') : '—',
    })),
  );

  elegirCuenta(value: string): void {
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
      this.extracto.set(interpretarExtracto(texto, clavesDelLibro(this.store.data().movements)));
      if (!this.cuentaId())
        this.cuentaId.set(this.cuentas().find((cuenta) => cuenta.isDefault)?.id ?? this.cuentas()[0]?.id ?? '');
    };
    lector.readAsText(archivo, 'utf-8');
    input.value = '';
  }

  soltarArchivo(): void {
    this.extracto.set(null);
    this.nombreArchivo.set('');
    this.cifraDeCreados.set(null);
    this.cifraDeFallos.set(0);
  }

  confirmar(event?: Event): void {
    event?.preventDefault();
    const cuenta = this.cuentaSeleccionada();
    if (!cuenta || this.importando() || !this.capabilities.allows(P.movimientos.crear)) return;
    const filas = this.filasNuevas();
    if (!filas.length) return;
    this.importando.set(true);
    void this.importar(filas, cuenta);
  }

  private async importar(filas: readonly FilaDelExtracto[], cuenta: Account): Promise<void> {
    let creadas = 0;
    let fallos = 0;
    const porLote = 4;
    for (let inicio = 0; inicio < filas.length; inicio += porLote) {
      const lote = filas.slice(inicio, inicio + porLote);
      const resultados = await Promise.allSettled(
        lote.map((fila, dentroDelLote) => {
          const cuerpo = cuerpoDeMovimientoImportado(fila, cuenta, inicio + dentroDelLote);
          return firstValueFrom(this.api.createMovement(cuerpo));
        }),
      );
      for (const resultado of resultados) {
        if (resultado.status === 'fulfilled') creadas++;
        else fallos++;
      }
      this.cifraDeCreados.set(creadas);
    }
    this.importando.set(false);
    if (creadas) {
      this.store.toast.set(this.i18n.t('movements.import.doneToast', { count: creadas, failed: fallos }));
      await this.book.loadMovementPage(1);
      this.soltarArchivo();
      this.cerrado.emit();
    } else {
      this.store.toast.set(this.i18n.t('movements.import.failedToast', { count: fallos }));
    }
  }
}
