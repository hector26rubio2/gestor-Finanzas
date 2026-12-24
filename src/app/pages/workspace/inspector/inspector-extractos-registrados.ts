import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import {
  ApiWritesBus,
  CardStatementTraceApi,
  FinanceApiClient,
  type ApiCardStatementTrace,
  type ApiMoney,
  type ApiMovement,
} from '@core/api';
import { I18nService } from '@core/i18n';
import { P, toMovement } from '@core/modelo';
import { AppStore, CAPABILITIES, type Account } from '@core/state';
import { decimalsFor, parseMoney } from '@core/utils/money';
import { CashFlow, MovementKind } from '@core/utils/movement-kinds';
import { recorrerMovimientos } from '@shared/movements/recorrer-movimientos';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { MontoInputDirective } from '@ui/monto-input';
import { fechaCompleta } from '@shared/utils/fecha-corta';
import { UiSelectComponent, type UiOption } from '@ui/select';
import { Subject, firstValueFrom } from 'rxjs';

interface BorradorDeCorte {
  moneda: string;
  inicio: string;
  corte: string;
  vencimiento: string;
  saldo: string;
  facturado: string;
  minimo: string;
}

interface BorradorDeAplicacion {
  abono: string;
  importe: string;
  fecha: string;
}

type Carga<T> = {
  clave: string;
  estado: 'cargando' | 'error' | 'listo';
  filas: readonly T[];
};

@Component({
  selector: 'app-inspector-extractos-registrados',
  imports: [ConfirmDialogComponent, FormsModule, HlmButton, HlmInput, MontoInputDirective, UiSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inspector-extractos-registrados.html',
  styles: `
    [data-extractos-leyendo][hidden],
    [data-slot='corte-registrado'][hidden] {
      display: none;
    }
  `,
})
export class InspectorExtractosRegistradosComponent {
  readonly tarjeta = input.required<Account>();
  private readonly traza = inject(CardStatementTraceApi);
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly permisos = inject(CAPABILITIES);
  private readonly idioma = inject(I18nService);
  private readonly escritura = inject(ApiWritesBus);
  private readonly destruccion = inject(DestroyRef);
  private readonly inyector = inject(Injector);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly abrirCorte = viewChild<ElementRef<HTMLElement>>('abrirCorte');
  private readonly inicioCorte = viewChild<ElementRef<HTMLElement>>('inicioCorte');
  private readonly tituloVinculo = viewChild<ElementRef<HTMLElement>>('tituloVinculo');
  private readonly estadoMensaje = viewChild<ElementRef<HTMLElement>>('estadoMensaje');

  private enfocarAlMostrar(destino: () => HTMLElement | null | undefined): void {
    afterNextRender(() => destino()?.focus(), { injector: this.inyector });
  }

  protected fechaVisible(iso: string): string {
    return fechaCompleta(iso, this.store.preferences().locale);
  }
  protected readonly hoy = this.store.hoy;
  protected readonly t = (clave: string) => this.idioma.t('accounts.statementTrace.' + clave);
  protected readonly puedeVer = computed(() => this.permisos.allows(P.cuentas.extracto.ver));
  protected readonly puedeRegistrar = computed(
    () => this.puedeVer() && this.permisos.allows(P.cuentas.tarjetas.editar),
  );
  protected readonly puedeVerEvidencia = computed(() => this.permisos.allows(P.movimientos.detalle.ver));
  protected readonly puedeAplicar = computed(
    () => this.puedeRegistrar() && this.puedeVerEvidencia() && this.permisos.allows(P.movimientos.ver),
  );
  protected readonly abierto = signal(false);
  private readonly intento = signal(0);
  private readonly intentoAbonos = signal(0);
  private readonly estado = signal<Carga<ApiCardStatementTrace> | null>(null);
  private readonly estadoAbonos = signal<Carga<ApiMovement> | null>(null);
  private readonly clave = computed(() => {
    const organizacion = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    const tarjeta = this.tarjeta();
    return this.abierto() &&
      this.puedeVer() &&
      this.store.remoteState() === 'ready' &&
      organizacion &&
      usuario &&
      tarjeta.type === 'credit'
      ? JSON.stringify([organizacion, usuario, tarjeta.id])
      : null;
  });
  protected readonly lectura = computed(() => {
    const estado = this.estado();
    return estado?.clave === this.clave() ? estado : null;
  });
  protected readonly filas = computed(() => this.lectura()?.filas ?? []);
  protected readonly capturando = linkedSignal({ source: this.clave, computation: () => false });
  protected readonly objetivoId = linkedSignal({ source: this.clave, computation: (): string | null => null });
  protected readonly objetivo = computed(() => this.filas().find((x) => x.id === this.objetivoId()) ?? null);
  readonly editando = computed(
    () => (this.puedeRegistrar() && this.capturando()) || (this.puedeAplicar() && !!this.objetivoId()),
  );
  protected readonly guardando = signal(false);
  protected readonly abriendoEvidencia = signal(false);
  protected readonly mensaje = linkedSignal({ source: this.clave, computation: (): string | null => null });
  protected readonly monedas = computed<readonly UiOption[]>(() => {
    const principal = this.tarjeta().currency;
    const monedas =
      this.tarjeta().dualCurrency && (principal === 'COP' || principal === 'USD') ? ['COP', 'USD'] : [principal];
    return monedas.map((value) => ({ value, label: value }));
  });
  protected readonly borrador = linkedSignal({
    source: this.clave,
    computation: (): BorradorDeCorte => this.nuevoCorte(),
  });
  protected readonly borradorAplicacion = linkedSignal({
    source: this.objetivoId,
    computation: (): BorradorDeAplicacion => ({ abono: '', importe: '', fecha: this.hoy() }),
  });

  private readonly claveDeAbonos = computed(() => {
    const clave = this.clave();
    const corte = this.objetivo();
    return clave && corte && this.puedeAplicar() ? JSON.stringify([clave, corte.id]) : null;
  });
  protected readonly lecturaAbonos = computed(() => {
    const estado = this.estadoAbonos();
    return estado?.clave === this.claveDeAbonos() ? estado : null;
  });
  protected readonly candidatos = computed(() => {
    const corte = this.objetivo();
    if (!corte) return [];
    const usados = new Set(this.filas().flatMap((x) => x.payments.map((p) => p.paymentMovementId)));
    return (this.lecturaAbonos()?.filas ?? []).filter(
      (m) =>
        this.pataValida(m) &&
        !m.reversalOf &&
        !m.reversedBy &&
        !usados.has(m.id) &&
        m.date <= this.hoy() &&
        m.amount.original.currency === corte.billedAmount.currency,
    );
  });
  protected readonly opcionesAbonos = computed<readonly UiOption[]>(() => [
    { value: '', label: this.t('choosePayment') },
    ...this.candidatos().map((m) => ({
      value: m.id,
      label: [m.date, this.dinero(m.amount.original), m.description].filter(Boolean).join(' · '),
    })),
  ]);
  protected readonly candidato = computed(
    () => this.candidatos().find((m) => m.id === this.borradorAplicacion().abono) ?? null,
  );

  constructor() {
    effect((onCleanup) => {
      const clave = this.clave();
      this.intento();
      this.escritura.version();
      if (!clave) {
        this.estado.set(null);
        return;
      }
      let vigente = true;
      this.estado.set({ clave, estado: 'cargando', filas: [] });
      const peticion = this.traza.cardStatements(this.tarjeta().id).subscribe({
        next: (filas) => {
          if (vigente && this.clave() === clave) this.estado.set({ clave, estado: 'listo', filas });
        },
        error: () => {
          if (vigente && this.clave() === clave) this.estado.set({ clave, estado: 'error', filas: [] });
        },
      });
      onCleanup(() => {
        vigente = false;
        peticion.unsubscribe();
      });
    });
    effect((onCleanup) => {
      const clave = this.claveDeAbonos();
      this.intentoAbonos();
      if (!clave) {
        this.estadoAbonos.set(null);
        return;
      }
      const cancelacion = new Subject<void>();
      let vigente = true;
      const actual = () => vigente && this.claveDeAbonos() === clave;
      this.estadoAbonos.set({ clave, estado: 'cargando', filas: [] });
      onCleanup(() => {
        vigente = false;
        cancelacion.next();
        cancelacion.complete();
      });
      void recorrerMovimientos(
        this.api,
        {
          filter: {
            cards: [this.tarjeta().id],
            kinds: [MovementKind.cardPayment],
            flows: [CashFlow.inflow],
            reversals: 1,
          },
        },
        { cancelar: cancelacion, vigente: actual, maximoDePaginas: 12 },
      )
        .then(({ movs, completos }) => {
          if (actual())
            this.estadoAbonos.set({ clave, estado: completos ? 'listo' : 'error', filas: completos ? movs : [] });
        })
        .catch(() => {
          if (actual()) this.estadoAbonos.set({ clave, estado: 'error', filas: [] });
        });
    });
  }

  protected alternar(evento: Event): void {
    this.abierto.set(evento.currentTarget instanceof HTMLDetailsElement && evento.currentTarget.open);
  }

  protected reintentar(abonos = false): void {
    (abonos ? this.intentoAbonos : this.intento).update((x) => x + 1);
  }

  protected iniciarCorte(origen?: EventTarget | null): void {
    this.guardarPosicionDeLectura(origen);
    this.intentoCampos.set(null);
    this.mensaje.set(null);
    this.objetivoId.set(null);
    this.borrador.set(this.nuevoCorte());
    this.capturando.set(true);
    this.enfocarAlMostrar(() => this.inicioCorte()?.nativeElement);
  }

  protected cancelarCorte(): void {
    this.capturando.set(false);
    this.restaurarLectura(() => this.abrirCorte()?.nativeElement);
  }

  protected iniciarVinculo(corte: ApiCardStatementTrace, origen?: EventTarget | null): void {
    this.guardarPosicionDeLectura(origen);
    this.intentoCampos.set(null);
    this.mensaje.set(null);
    this.capturando.set(false);
    this.objetivoId.set(corte.id);
    this.enfocarAlMostrar(() => this.tituloVinculo()?.nativeElement);
  }

  protected cancelarVinculo(fila: HTMLElement): void {
    this.objetivoId.set(null);
    this.restaurarLectura(() => fila.querySelector<HTMLElement>('[data-slot="abrir-vinculo-de-extracto"]'));
  }

  private posicionDeLectura?: { panel: HTMLElement; top: number };

  private guardarPosicionDeLectura(origen?: EventTarget | null): void {
    for (let panel = origen instanceof HTMLElement ? origen.parentElement : null; panel; panel = panel.parentElement) {
      if (['auto', 'scroll'].includes(getComputedStyle(panel).overflowY)) {
        this.posicionDeLectura = { panel, top: panel.scrollTop };
        return;
      }
    }
    this.posicionDeLectura = undefined;
  }

  private restaurarLectura(destino: () => HTMLElement | null | undefined): void {
    const posicion = this.posicionDeLectura;
    this.posicionDeLectura = undefined;
    afterNextRender(
      () => {
        if (posicion?.panel.isConnected) posicion.panel.scrollTop = posicion.top;
        const control = destino();
        control?.focus({ preventScroll: !!posicion });
      },
      { injector: this.inyector },
    );
  }

  protected campoCorte(campo: keyof BorradorDeCorte, valor: string | number | null): void {
    this.borrador.update((x) => ({ ...x, [campo]: String(valor ?? '') }));
  }

  protected campoAbono(campo: keyof BorradorDeAplicacion, valor: string | number | null): void {
    this.borradorAplicacion.update((x) => ({ ...x, [campo]: String(valor ?? '') }));
  }

  protected elegirAbono(id: string): void {
    const elegido = this.candidatos().find((m) => m.id === id);
    const corte = this.objetivo();
    this.borradorAplicacion.set({
      abono: id,
      importe:
        elegido && corte ? String(Math.min(parseMoney(elegido.amount.original), parseMoney(corte.uncovered))) : '',
      fecha: elegido && corte && elegido.date >= corte.statementDate ? elegido.date : this.hoy(),
    });
  }

  private readonly intentoCampos = signal<'corte' | 'vinculo' | null>(null);

  private readonly validacionCorte = computed(() => {
    const b = this.borrador();
    const saldo = importeDelExtracto(b.saldo, b.moneda);
    const facturado = importeDelExtracto(b.facturado, b.moneda);
    const minimo = importeDelExtracto(b.minimo, b.moneda);
    const errores: Partial<Record<keyof BorradorDeCorte, string>> = {
      inicio: !b.inicio ? 'dateRequired' : b.corte && b.inicio > b.corte ? 'periodAfterCutoff' : undefined,
      corte: !b.corte ? 'dateRequired' : b.corte > this.hoy() ? 'futureCutoff' : undefined,
      vencimiento: !b.vencimiento ? 'dateRequired' : b.corte && b.vencimiento < b.corte ? 'dueBeforeCutoff' : undefined,
      saldo: !saldo ? 'amount' : undefined,
      facturado: !facturado ? 'amount' : Number(facturado.amount) < 0 ? 'nonNegative' : undefined,
      minimo: !minimo
        ? 'amount'
        : Number(minimo.amount) < 0
          ? 'nonNegative'
          : facturado && Number(minimo.amount) > Number(facturado.amount)
            ? 'minimumAboveBilled'
            : undefined,
    };
    return { saldo, facturado, minimo, errores };
  });

  private readonly validacionVinculo = computed(() => {
    const corte = this.objetivo();
    const pago = this.candidato();
    const b = this.borradorAplicacion();
    const importe = corte ? importeDelExtracto(b.importe, corte.billedAmount.currency) : null;
    const errores: Partial<Record<keyof BorradorDeAplicacion, string>> = {
      importe: !importe
        ? 'amount'
        : Number(importe.amount) <= 0
          ? 'paymentPositive'
          : (pago && Number(importe.amount) > parseMoney(pago.amount.original)) ||
              (corte && Number(importe.amount) > parseMoney(corte.uncovered))
            ? 'paymentAboveAvailable'
            : undefined,
      fecha: !b.fecha
        ? 'dateRequired'
        : (corte && b.fecha < corte.statementDate) || b.fecha > this.hoy()
          ? 'effectiveDateRange'
          : undefined,
    };
    return { importe, errores };
  });

  protected errorCorte(campo: keyof BorradorDeCorte): string | undefined {
    return this.intentoCampos() === 'corte' ? this.validacionCorte().errores[campo] : undefined;
  }

  protected errorVinculo(campo: keyof BorradorDeAplicacion): string | undefined {
    return this.intentoCampos() === 'vinculo' ? this.validacionVinculo().errores[campo] : undefined;
  }

  private mostrarErrorDeCampos(formulario: 'corte' | 'vinculo'): void {
    this.intentoCampos.set(formulario);
    this.mensaje.set(formulario === 'corte' ? 'invalidStatement' : 'invalidPayment');
    this.enfocarAlMostrar(
      () =>
        this.anfitrion.nativeElement.querySelector<HTMLElement>('input[aria-invalid="true"]') ??
        this.estadoMensaje()?.nativeElement,
    );
  }

  protected async guardarCorte(): Promise<void> {
    const b = this.borrador();
    const clave = this.clave();
    if (!clave || !this.puedeRegistrar() || this.guardando() || this.lectura()?.estado !== 'listo') return;
    const { saldo, facturado, minimo, errores } = this.validacionCorte();
    if (
      !this.monedas().some((m) => m.value === b.moneda) ||
      !saldo ||
      !facturado ||
      !minimo ||
      Object.values(errores).some(Boolean)
    ) {
      this.mostrarErrorDeCampos('corte');
      return;
    }
    this.intentoCampos.set(null);
    this.guardando.set(true);
    this.mensaje.set(null);
    try {
      const fila = await firstValueFrom(
        this.traza.recordCardStatement(this.tarjeta().id, {
          periodStart: b.inicio,
          statementDate: b.corte,
          dueDate: b.vencimiento,
          closingBalance: saldo,
          billedAmount: facturado,
          minimumPayment: minimo,
        }),
      );
      if (this.vigente(clave) && fila.cardId === this.tarjeta().id) {
        this.capturando.set(false);
        this.mensaje.set('statementSaved');
        this.enfocarAlMostrar(() => this.estadoMensaje()?.nativeElement);
        this.reintentar();
      }
    } catch {
      if (this.vigente(clave)) this.mensaje.set('saveError');
    } finally {
      if (!this.destruccion.destroyed) this.guardando.set(false);
    }
  }

  protected async guardarVinculo(): Promise<void> {
    const clave = this.clave();
    const corte = this.objetivo();
    const pago = this.candidato();
    const b = this.borradorAplicacion();
    if (!clave || !corte || !this.puedeAplicar() || this.guardando() || this.lecturaAbonos()?.estado !== 'listo')
      return;
    const { importe, errores } = this.validacionVinculo();
    if (!pago || !importe || Object.values(errores).some(Boolean)) {
      this.mostrarErrorDeCampos('vinculo');
      return;
    }
    this.intentoCampos.set(null);
    this.guardando.set(true);
    this.mensaje.set(null);
    try {
      const fila = await firstValueFrom(
        this.traza.applyCardStatementPayment(this.tarjeta().id, corte.id, {
          paymentMovementId: pago.id,
          amountApplied: importe,
          effectiveDate: b.fecha,
        }),
      );
      if (this.vigente(clave) && fila.id === corte.id) {
        this.objetivoId.set(null);
        this.mensaje.set('paymentLinked');
        this.enfocarAlMostrar(() => this.estadoMensaje()?.nativeElement);
        this.reintentar();
      }
    } catch {
      if (this.vigente(clave)) this.mensaje.set('saveError');
    } finally {
      if (!this.destruccion.destroyed) this.guardando.set(false);
    }
  }

  protected readonly anulando = linkedSignal({
    source: this.clave,
    computation: (): ApiCardStatementTrace | null => null,
  });
  protected readonly motivoDeAnulacion = linkedSignal({ source: this.anulando, computation: () => '' });
  protected readonly errorAnulacion = linkedSignal({ source: this.anulando, computation: (): string | null => null });
  protected readonly motivoValido = computed(() => {
    const motivo = this.motivoDeAnulacion().trim();
    return motivo.length > 0 && motivo.length <= 500;
  });

  protected puedeAnular(corte: ApiCardStatementTrace): boolean {
    return this.puedeRegistrar() && !corte.cancelledAt && corte.payments.every((pago) => !!pago.reversalMovementId);
  }

  protected async confirmarAnulacion(): Promise<void> {
    const clave = this.clave();
    const corte = this.anulando();
    const motivo = this.motivoDeAnulacion().trim();
    if (!clave || !corte || this.guardando() || !this.puedeAnular(corte) || !this.motivoValido()) return;
    this.guardando.set(true);
    this.errorAnulacion.set(null);
    this.mensaje.set(null);
    try {
      await firstValueFrom(this.traza.cancelCardStatement(this.tarjeta().id, corte.id, motivo));
      if (this.vigente(clave)) {
        this.anulando.set(null);
        this.mensaje.set('statementCancelled');
        this.enfocarAlMostrar(() => this.estadoMensaje()?.nativeElement);
        this.reintentar();
      }
    } catch {
      if (this.vigente(clave)) this.errorAnulacion.set('saveError');
    } finally {
      if (!this.destruccion.destroyed) this.guardando.set(false);
    }
  }

  protected async abrirEvidencia(id: string): Promise<void> {
    const clave = this.clave();
    if (
      !clave ||
      !this.puedeVerEvidencia() ||
      this.abriendoEvidencia() ||
      !this.filas().some((x) => x.payments.some((p) => p.paymentMovementId === id))
    )
      return;
    this.abriendoEvidencia.set(true);
    try {
      const movimiento = await firstValueFrom(this.api.movement(id));
      if (this.vigente(clave) && this.puedeVerEvidencia() && movimiento.id === id && this.pataValida(movimiento)) {
        this.store.recordarMovimientos([toMovement(this.idioma, this.store.kindCatalog(), movimiento)]);
        this.store.inspect('movement', id);
      }
    } catch {
      if (this.vigente(clave)) this.mensaje.set('evidenceError');
    } finally {
      if (!this.destruccion.destroyed) this.abriendoEvidencia.set(false);
    }
  }

  protected extractoPorCubrir(corte: ApiCardStatementTrace): boolean {
    return !corte.cancelledAt && parseMoney(corte.uncovered) > 0;
  }

  protected dinero(m: ApiMoney): string {
    return this.store.money(parseMoney(m), m.currency);
  }

  private pataValida(m: ApiMovement): boolean {
    return m.links['card'] === this.tarjeta().id && m.kind === MovementKind.cardPayment && m.flow === CashFlow.inflow;
  }

  private vigente(clave: string): boolean {
    return !this.destruccion.destroyed && this.clave() === clave;
  }

  private nuevoCorte(): BorradorDeCorte {
    const hoy = this.hoy();
    return {
      moneda: this.tarjeta().currency,
      inicio: hoy.slice(0, 7) + '-01',
      corte: hoy,
      vencimiento: '',
      saldo: '',
      facturado: '',
      minimo: '',
    };
  }
}

export function importeDelExtracto(entrada: string, moneda: string): ApiMoney | null {
  const valor = entrada.trim().replace(',', '.');
  if (
    !/^-?\d+(?:\.\d+)?$/.test(valor) ||
    (valor.split('.')[1]?.length ?? 0) > decimalsFor(moneda) ||
    !Number.isFinite(Number(valor)) ||
    Math.abs(Number(valor)) > 999_999_999_999_999
  )
    return null;
  return { amount: valor, currency: moneda };
}
