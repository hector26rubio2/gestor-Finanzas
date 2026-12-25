import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FinanceApiClient, monthRange, periodRange, type MovementQuery } from '@core/api';
import { UiOption } from '@ui/select';
import { P, toMovement } from '@core/modelo';
import { CompromisosService, describirNumeroDeCuota, pagosQueCubrenCuotas } from '@core/compromisos';
import { CAPABILITIES, AppStore } from '@core/state';
import { estadoDeMovimiento, presentarFilaDeMovimiento } from './movimiento-presentacion';
import { recorrerMovimientos } from './recorrer-movimientos';
import { isForeignCurrency, parseMoney } from '@core/utils';

import { EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { TABLE_ALL_FIELDS, TableColumn, TableFilter } from '@ui/data-table';
import { fechaCompleta } from '@shared/utils/fecha-corta';
import { I18nService } from '@core/i18n';
import type { Dispositivo } from '@ui/pantalla';
import type { Account, Movement } from '@core/state';

const ULTRA: readonly Dispositivo[] = ['ultra'];
const NINGUNO: readonly Dispositivo[] = [];
const ID_INEXISTENTE = '00000000-0000-0000-0000-000000000000';

const ACCOUNT_TYPE_LABEL_KEYS: Record<Account['type'], string> = {
  savings: 'movements.filters.accountType.savings',
  checking: 'movements.filters.accountType.checking',
  cash: 'movements.filters.accountType.cash',
  wallet: 'movements.filters.accountType.wallet',
  other: 'movements.filters.accountType.other',
  credit: 'movements.filters.accountType.credit',
};

@Injectable({ providedIn: 'root' })
export class MovementsBookService {
  private readonly store = inject(AppStore);
  private readonly capabilities = inject(CAPABILITIES);
  private readonly api = inject(FinanceApiClient);
  private readonly compromisos = inject(CompromisosService);
  private readonly prestamosPorId = computed(
    () =>
      new Map(
        (this.can(P.personas.obligaciones.listar) ? (this.compromisos.obligaciones.valor() ?? []) : []).map((deuda) => [
          deuda.id,
          deuda,
        ]),
      ),
  );
  private readonly cuotasPorMovimiento = computed(() => {
    const resultado = new Map<string, { numero: number; total: number }[]>();

    for (const deuda of this.prestamosPorId().values()) {
      const total = deuda.terms?.capitalSchedule?.plan.remainingPayments ?? deuda.terms?.termMonths;
      if (!total) continue;
      for (const [numero, pago] of pagosQueCubrenCuotas(deuda)) {
        if (!pago.movement) continue;
        const cuotas = resultado.get(pago.movement) ?? [];
        cuotas.push({ numero, total });
        resultado.set(pago.movement, cuotas);
      }
    }
    return resultado;
  });
  private readonly i18n = inject(I18nService);
  private can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }
  /** Activo solo mientras vive la vista que muestra el libro (contexto de inyección del llamador). */
  mantenerListadoAlDia(): void {
    let vista = this.store.revisionDeMovimientos();
    effect(() => {
      const revision = this.store.revisionDeMovimientos();
      if (revision === vista || this.store.remoteState() !== 'ready') return;
      vista = revision;
      untracked(() => void this.loadMovementPage(1));
    });
  }

  private movementRequest = 0;
  private readonly cursores = new Map<number, string>();

  readonly pinned = signal<readonly TableFilter[]>([]);
  readonly filtroDeVista = signal<{
    tipo: 'todos' | 'ingreso' | 'gasto';
    categoria: string | null;
    contraparte?: string | null;
    prestamo?: string | null;
    posiciones?: readonly string[];
  }>({
    tipo: 'todos',
    categoria: null,
  });
  readonly accountTypeOptions = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('movements.filters.accountType.all') },
    ...Object.entries(ACCOUNT_TYPE_LABEL_KEYS).map(([value, key]) => ({
      value,
      label: this.i18n.t(key),
    })),
  ]);
  readonly movementColumns = computed<TableColumn[]>(() => [
    { key: 'date', label: this.i18n.t('movements.column.date'), filter: 'date' as const, rawKey: 'dateIso' },
    { key: 'description', wrap: true, hideable: false, label: this.i18n.t('movements.column.description') },
    {
      key: 'category',
      prioridad: 2 as const,
      visibleEn: ULTRA,
      label: this.i18n.t('movements.column.category'),
    },
    {
      key: 'account',
      wrap: true,
      label: this.i18n.t('movements.column.account'),
      options: this.store.data().accounts.map((account) => account.name),
    },
    {
      key: 'product',
      prioridad: 2 as const,
      visibleEn: NINGUNO,
      label: this.i18n.t('movements.column.product'),
      options: ['credit', 'debit'].map((clave) => this.i18n.t(`movements.column.product.${clave}`)),
    },
    {
      key: 'effect',
      prioridad: 2 as const,
      visibleEn: NINGUNO,
      label: this.i18n.t('movements.column.effect'),
      essential: false,
      options: ['debit', 'credit', 'pending'].map((clave) => this.i18n.t(`movements.column.effect.${clave}`)),
    },
    {
      key: 'currency',
      hidden: true,
      prioridad: 2 as const,
      visibleEn: NINGUNO,
      label: this.i18n.t('movements.column.currency'),
      essential: false,
    },
    {
      key: 'financing',
      prioridad: 2 as const,
      visibleEn: ULTRA,
      label: this.i18n.t('movements.column.financing'),
      essential: false,
    },
    {
      key: 'counterparty',
      wrap: true,
      prioridad: 2 as const,
      visibleEn: ULTRA,
      label: this.i18n.t('movements.column.counterparty'),
      essential: false,
    },
    {
      key: 'responsibility',
      wrap: true,
      prioridad: 2 as const,
      visibleEn: ULTRA,
      label: this.i18n.t('movements.column.responsibility'),
      essential: false,
    },
    {
      key: 'recurrence',
      prioridad: 2 as const,
      visibleEn: NINGUNO,
      label: this.i18n.t('movements.column.recurrence'),
      essential: false,
    },
    {
      key: 'status',
      searchable: false,
      label: this.i18n.t('movements.column.status'),
      options: ['confirmed', 'pending', 'reversed', 'reversal'].map((clave) =>
        this.i18n.t(`movements.column.status.${clave}`),
      ),
    },
    { key: 'amount', numerica: true, label: this.i18n.t('movements.column.amount') },
  ]);
  private nombreDeEntidadDeInversion(id: string | undefined): string | undefined {
    if (!id || !this.can(P.patrimonio.ver)) return undefined;
    const inversion = this.store.data().investments.find((inversion) => inversion.id === id);
    return inversion?.institutionId ? inversion.institution : undefined;
  }

  private valoresDe(...campos: string[]): string[] {
    return this.pinned()
      .filter((filtro) => campos.includes(filtro.field))
      .map((filtro) => filtro.value.trim())
      .filter(Boolean);
  }

  private rangoDe(valor: string): { start: string; end: string } | null {
    const iso = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(valor);
    const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(valor);
    if (local) {
      const dia = `${local[3]}-${local[2].padStart(2, '0')}-${local[1].padStart(2, '0')}`;
      return { start: dia, end: dia };
    }
    if (!iso) return null;
    if (iso[3]) return { start: valor, end: valor };
    return monthRange(iso[2] ? `${iso[1]}-${iso[2]}` : iso[1]);
  }

  private aplicarCategoriasFijadas(filtro: Record<string, unknown>): void {
    const buscadas = this.valoresDe('category').map((valor) => valor.toLocaleLowerCase());
    if (!buscadas.length) return;
    const coincide = (nombre: string) => buscadas.some((buscada) => nombre.toLocaleLowerCase().includes(buscada));
    const yaElegidas = filtro['categories'] as string[] | undefined;
    const ids = this.store
      .categories()
      .filter((item) => coincide(item.name))
      .map((item) => item.id)
      .filter((id) => !yaElegidas || yaElegidas.includes(id));
    const pideSinCategoria = !ids.length && coincide(this.i18n.t('movements.fallback.noCategory'));
    if (pideSinCategoria && !yaElegidas) filtro['uncategorized'] = true;
    else filtro['categories'] = ids.length && !filtro['uncategorized'] ? ids : [ID_INEXISTENTE];
  }

  private filtroDelServidor(): Record<string, unknown> {
    const filtro: Record<string, unknown> = {};
    const { tipo, categoria, contraparte, prestamo, posiciones } = this.filtroDeVista();
    if (posiciones?.length) filtro['positions'] = posiciones;
    if (contraparte) filtro['counterparties'] = [contraparte];
    if (prestamo) {
      filtro['obligations'] = [prestamo];
      filtro['kinds'] = [MovementKind.loanRepayment];
    }
    if (tipo !== 'todos') filtro['effects'] = [tipo === 'ingreso' ? EconomicEffect.income : EconomicEffect.expense];
    if (categoria) {
      const ids = this.store
        .categories()
        .filter((item) => item.name === categoria)
        .map((item) => item.id);
      if (ids.length) filtro['categories'] = ids;
      else if (categoria === this.i18n.t('movements.fallback.noCategory')) filtro['uncategorized'] = true;
      else filtro['categories'] = [ID_INEXISTENTE];
    }
    this.aplicarCategoriasFijadas(filtro);
    const textos = this.valoresDe(
      TABLE_ALL_FIELDS,
      'description',
      'currency',
      'financing',
      'responsibility',
      'counterparty',
      'recurrence',
    );
    if (textos.length) filtro['text'] = textos.join(' ');
    const importes = this.valoresDe('amount')
      .map((valor) => Number(valor.replace(/[^\d,]/g, '').replace(',', '.')))
      .filter((valor) => Number.isFinite(valor) && valor > 0);
    if (importes.length) {
      filtro['minAmountBase'] = String(Math.min(...importes));
      filtro['maxAmountBase'] = String(Math.max(...importes));
    }
    const rangos = this.valoresDe('date')
      .map((valor) => this.rangoDe(valor))
      .filter((rango) => rango !== null);
    if (rangos.length) {
      const periodo = this.store.period();
      const base = periodo === 'all' ? null : periodRange(periodo);
      const inicio = [base?.start ?? '', ...rangos.map((rango) => rango.start)].sort().at(-1)!;
      const fin = [base?.end ?? '9999-12-31', ...rangos.map((rango) => rango.end)].sort()[0];
      filtro['range'] = { start: inicio, end: fin };
    }
    const nombres = this.valoresDe('account').map((valor) => valor.toLocaleLowerCase());
    if (nombres.length) {
      const cuentas = this.store
        .data()
        .accounts.filter((cuenta) => nombres.some((nombre) => cuenta.name.toLocaleLowerCase().includes(nombre)));
      filtro['accounts'] = cuentas.filter((cuenta) => cuenta.type !== 'credit').map((cuenta) => cuenta.id);
      filtro['cards'] = cuentas.filter((cuenta) => cuenta.type === 'credit').map((cuenta) => cuenta.id);
      if (!cuentas.length) filtro['accounts'] = [ID_INEXISTENTE];
    }
    const productos = this.valoresDe('product').map((valor) => valor.toLocaleLowerCase());
    const credito = this.i18n.t('movements.column.product.credit').toLocaleLowerCase();
    if (productos.length === 1 && !nombres.length) {
      const soloCredito = credito.includes(productos[0]);
      const cuentas = this.store.data().accounts.filter((cuenta) => (cuenta.type === 'credit') === soloCredito);
      filtro[soloCredito ? 'cards' : 'accounts'] = cuentas.length
        ? cuentas.map((cuenta) => cuenta.id)
        : [ID_INEXISTENTE];
    }
    const debito = this.i18n.t('movements.column.effect.debit').toLocaleLowerCase();
    const flujos = this.valoresDe('effect').map((valor) => (debito.includes(valor.toLocaleLowerCase()) ? 2 : 1));
    if (flujos.length) filtro['flows'] = [...new Set(flujos)];
    return filtro;
  }
  private readonly categoriasPorNombre = computed(
    () => new Map(this.store.categories().map((categoria) => [categoria.name, categoria])),
  );
  readonly movementRows = computed(() => this.filasDe(this.store.movements()));

  private filasDe(movimientos: readonly Movement[]) {
    return movimientos.map((m) => {
      const fila = presentarFilaDeMovimiento(m, {
        categoria: this.categoriasPorNombre().get(m.category),
        formatearImporte: (valor) => this.store.money(valor),
      });
      return {
        id: fila.id,
        date: this.formatDate(fila.date),
        dateIso: fila.date,
        description: fila.descripcion,
        category: fila.categoria,
        status: this.i18n.t(`movements.column.status.${estadoDeMovimiento(m)}`),
        account: this.accountLabel(m.accountId, m.accountName),
        product: this.i18n.t(
          `movements.column.product.${this.store.account(m.accountId)?.type === 'credit' ? 'credit' : 'debit'}`,
        ),
        effect: this.i18n.t(`movements.column.effect.${fila.efecto}`),
        financing:
          m.loanRole === 'repayment'
            ? this.cuotasDePago(m.id)
            : m.installmentTotal
              ? this.i18n.t('movements.column.financing.installment', {
                  current: m.installmentCurrent ?? 0,
                  total: m.installmentTotal,
                })
              : m.loanRole === 'lent'
                ? this.i18n.t('movements.column.financing.loanGiven')
                : m.loanRole === 'borrowed'
                  ? this.i18n.t('movements.column.financing.loanReceived')
                  : m.loanRole === 'charge'
                    ? this.i18n.t('workspace.inspector.facts.loanCharge')
                    : fila.flujo === 'sale' && this.store.account(m.accountId)?.type === 'credit'
                      ? this.i18n.t('movements.column.financing.singleInstallment')
                      : this.i18n.t('movements.column.financing.none'),
        counterparty: m.person ?? m.entidadDeInversion?.nombre ?? this.nombreDeEntidadDeInversion(m.inversionId) ?? '—',
        responsibility:
          m.loanRole === 'borrowed' || (m.loanRole === 'repayment' && m.amount < 0)
            ? this.i18n.t('movements.column.responsibility.self')
            : m.loanRole
              ? (m.person ?? '—')
              : m.person
                ? this.i18n.t('movements.column.responsibility.loaned', { person: m.person })
                : this.i18n.t('movements.column.responsibility.own'),
        recurrence: m.recurring
          ? `✓ ${this.i18n.t(`movements.column.recurrence.${m.recurrence ?? 'unknown'}`)}`
          : this.i18n.t('movements.column.financing.none'),
        currency: isForeignCurrency(m.originalCurrency)
          ? this.i18n.t('movements.column.currency.usdRate', {
              currency: m.originalCurrency ?? '',
              amount: m.originalAmount === undefined ? '' : this.store.number(m.originalAmount, 2),
              rate: m.exchangeRate === undefined ? '' : this.store.number(m.exchangeRate, 2),
            })
          : this.monedaYTasaDe(m),
        amount: this.store.money(m.amount),
        amountAbs: fila.importe,
        tipo: fila.tipo,
        categoryIcon: fila.icono,
        categoryColor: fila.color,
        raw: m,
      };
    });
  }

  private monedaYTasaDe(movimiento: Movement): string {
    const moneda =
      movimiento.originalCurrency ?? this.store.account(movimiento.accountId)?.currency ?? this.store.baseCurrency();
    const tasa = movimiento.obligationId
      ? this.prestamosPorId().get(movimiento.obligationId)?.terms?.monthlyRate
      : null;
    return tasa != null
      ? this.i18n.t('movements.column.currency.loanRate', {
          currency: moneda,
          monthly: this.store.number(tasa * 100, 2),
        })
      : moneda;
  }

  private cuotasDePago(id: string): string {
    return (
      (this.cuotasPorMovimiento().get(id) ?? [])
        .map(({ numero, total }) =>
          describirNumeroDeCuota(numero, total, (clave, params) => this.i18n.t(clave, params)),
        )
        .join(' · ') || '—'
    );
  }

  private accountLabel(accountId: string, fallback?: string): string {
    const account = this.store.account(accountId);
    if (!account) return fallback ?? '—';
    return `${account.name} · ${this.i18n.t(`form.account.type.${account.type}`)}`;
  }
  formatDate(value: string): string {
    return fechaCompleta(value, this.store.preferences().locale);
  }
  readonly movementsLoading = signal(false);
  readonly errorDeCarga = signal<string | null>(null);
  private ultimaPaginaPedida = 1;
  private ultimaAcumulaba = false;
  private cuentaFiltrada() {
    const id = this.store.accountFilter();
    return id === 'all' ? null : (this.store.account(id) ?? { id, type: 'savings' as const });
  }

  private cursorPara(page: number): string | undefined {
    const siguiente = page === this.store.remoteMovementPage() + 1 ? this.store.remoteMovementCursor() : null;
    return this.cursores.get(page) ?? siguiente ?? undefined;
  }

  private consultaDeLista(): Omit<MovementQuery, 'page' | 'pageSize' | 'after'> {
    const periodo = this.store.period();
    const cuenta = this.cuentaFiltrada();
    return {
      search: this.store.query() || undefined,
      accountId: cuenta?.type === 'credit' ? undefined : cuenta?.id,
      period: periodo === 'all' ? undefined : periodo,
      filter:
        cuenta?.type === 'credit' ? { ...this.filtroDelServidor(), cards: [cuenta.id] } : this.filtroDelServidor(),
    };
  }

  async obtenerFilasParaExportar() {
    if (!this.can(P.movimientos.exportar)) throw new Error(this.i18n.t('movements.exportIncomplete'));
    const organizacion = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    const catalogo = this.store.kindCatalog();
    const resultado = await recorrerMovimientos(this.api, this.consultaDeLista(), {
      maximoDePaginas: 40,
      vigente: () =>
        organizacion === this.store.organization()?.id &&
        usuario === this.store.user()?.id &&
        this.can(P.movimientos.exportar),
    });
    if (!resultado.completos) throw new Error(this.i18n.t('movements.exportIncomplete'));
    return this.filasDe(resultado.movs.map((fila) => toMovement(this.i18n, catalogo, fila)));
  }

  async loadMovementPage(page: number, acumular = false): Promise<void> {
    if (!this.can(P.movimientos.ver)) return;
    const request = ++this.movementRequest;
    this.movementsLoading.set(true);
    this.errorDeCarga.set(null);
    this.ultimaPaginaPedida = page;
    this.ultimaAcumulaba = acumular;
    if (page === 1) this.cursores.clear();
    try {
      const result = await firstValueFrom(
        this.api.movements({
          ...this.consultaDeLista(),
          page,
          after: this.cursorPara(page),
          pageSize: this.store.remoteMovementSize(),
        }),
      );
      if (request !== this.movementRequest) return;
      const catalogo = this.store.kindCatalog();
      const pagina = result.items.map((item) => toMovement(this.i18n, catalogo, item));
      this.store.data.update((data) => ({
        ...data,
        movements: acumular
          ? this.sumarPagina(data.movements, pagina)
          : this.fusionarSiRefetchInvalidado(data.movements, pagina),
      }));
      if (result.nextCursor) this.cursores.set(page + 1, result.nextCursor);
      this.store.remoteMovementCursor.set(result.nextCursor ?? null);
      this.store.remoteMovementPage.set(page);
      this.store.movimientosListos.set(true);
      this.store.remoteMovementSize.set(result.size);
      if (result.total !== null) this.store.remoteMovementTotal.set(result.total);
      if (result.totals)
        this.store.remoteMovementTotals.set({
          income: parseMoney(result.totals.income),
          expense: parseMoney(result.totals.expense),
          ...(result.totals.activeCount !== undefined ? { activeCount: result.totals.activeCount } : {}),
          ...(result.totals.cashIn && result.totals.cashOut && result.totals.cashNet
            ? {
                flujoDeCuentas: {
                  entradas: parseMoney(result.totals.cashIn),
                  salidas: parseMoney(result.totals.cashOut),
                  neto: parseMoney(result.totals.cashNet),
                },
              }
            : {}),
        });
      else if (page === 1) this.store.remoteMovementTotals.set(null);
    } catch (error) {
      if (request !== this.movementRequest) return;
      const motivo = error instanceof Error ? error.message : this.i18n.t('movements.error.loadPage');
      this.errorDeCarga.set(motivo);
      this.store.toast.set(motivo);
    } finally {
      if (request === this.movementRequest) this.movementsLoading.set(false);
    }
  }

  cargarMasMovimientos(): Promise<void> {
    return this.loadMovementPage(this.store.remoteMovementPage() + 1, true);
  }
  private sumarPagina(actuales: readonly Movement[], pagina: readonly Movement[]): Movement[] {
    const enPagina = new Set(pagina.map((movimiento) => movimiento.id));
    return [...actuales.filter((movimiento) => !enPagina.has(movimiento.id)), ...pagina];
  }

  reintentarCarga(): Promise<void> {
    return this.loadMovementPage(this.ultimaPaginaPedida, this.ultimaAcumulaba);
  }
  /**
   * Ticket 27: un refetch NUNCA debe borrar del libro un movimiento que acababa de
   * verse en la sesión (alta con fecha vieja: no entra en la página 1 remota y el
   * reemplazo directo lo hacía desaparecer, aunque los KPIs del servidor sí lo
   * contaban). Si el refetch es por listado invalidado (tras un comando, el guard de
   * navegación) y la vista no filtra en servidor (sin pinned/search/cuenta), conserva
   * id-único los movimientos que ya estaban junto a la página nueva. La página remota
   * manda sobre cualquier id repetido.
   *
   * La navegación normal (paginación con cursor, cambio de filtros/periodo/tamaño)
   * pide con `movimientosListos` activo: ahí la página remota manda sola.
   */
  private fusionarSiRefetchInvalidado(actuales: readonly Movement[], pagina: readonly Movement[]): Movement[] {
    if (this.listadoFiltradoEnServidor()) return [...pagina];
    const enPagina = new Set(pagina.map((movimiento) => movimiento.id));
    const conservados = actuales.filter((movimiento) => !enPagina.has(movimiento.id));
    return conservados.length ? [...pagina, ...conservados] : [...pagina];
  }
  private listadoFiltradoEnServidor(): boolean {
    return (
      this.store.movimientosListos() ||
      this.pinned().length > 0 ||
      this.filtroDeVista().tipo !== 'todos' ||
      this.filtroDeVista().categoria !== null ||
      !!this.filtroDeVista().contraparte ||
      !!this.filtroDeVista().prestamo ||
      !!this.filtroDeVista().posiciones?.length ||
      !!this.store.query() ||
      this.store.accountFilter() !== 'all'
    );
  }
  async asegurarPrimeraPagina(): Promise<void> {
    if (!this.store.movimientosListos()) await this.loadMovementPage(1);
  }
  changeMovementPageSize(size: number): void {
    this.store.remoteMovementSize.set(size);
    void this.loadMovementPage(1);
  }
  inspectMovement(row: Record<string, unknown>): void {
    this.store.inspect('movement', String(row['id']));
  }
}
