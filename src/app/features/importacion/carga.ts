import { ApiObligation, OBLIGATION_DIRECTION } from '@core/api/obligations.api';
import { Component, inject, signal, computed, effect, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from '@core/api/api-routes';
import { P } from '@core/modelo/permissions';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state/store';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { Campo, Fila, Modo, Lote, Plan, leer, unir, valor } from './borrador';

const nombres: Record<string, string> = {
  purchaseRef: 'Compra compartida a la que corresponde el cargo',
  shares: 'Reparto por personas',
  capitalPagado: 'Abono a capital',
  interesesPagados: 'Intereses pagados',
  people: 'Personas',
  cards: 'Tarjetas',
  accounts: 'Cuentas',
  categories: 'Categorías',
  obligations: 'Deudas y préstamos',
  movements: 'Movimientos',
  investments: 'Inversiones',
  budgets: 'Presupuestos',
  recurrences: 'Recurrencias',
  name: 'Nombre',
  ref: 'Referencia única',
  kind: 'Clase',
  currency: 'Moneda',
  amount: 'Monto',
  date: 'Fecha',
  description: 'Descripción',
  type: 'Tipo',
  principal: 'Capital',
  counterpartyRef: 'Persona',
  accountRef: 'Cuenta',
  cardRef: 'Tarjeta',
  categoryRef: 'Categoría',
  obligationRef: 'Deuda',
  issuerRef: 'Emisor',
  direction: 'Dirección',
  openedOn: 'Apertura',
  dueOn: 'Vencimiento',
  creditLimit: 'Cupo',
  paymentDueDay: 'Día de pago',
  statementDay: 'Día de corte',
  purchaseApr: 'Tasa anual de compras',
  flow: 'Flujo',
  effect: 'Efecto',
  status: 'Estado',
  entries: 'Abonos y ajustes',
  operations: 'Operaciones',
  valuations: 'Valorizaciones',
  nuevos: 'Nuevos',
  enlazan: 'Vinculados',
  duplicados: 'Duplicados',
  errores: 'Errores',
  sinPermiso: 'Sin permiso',
  monthlyLimit: 'Límite mensual',
  instrumentType: 'Instrumento',
  risk: 'Riesgo',
  frequency: 'Frecuencia',
  interval: 'Intervalo',
  start: 'Inicio',
  end: 'Fin',
  installments: 'Cuotas totales',
  paidInstallments: 'Cuotas pagadas al corte (no genera pagos)',
  isActive: 'Activo',
  institution: 'Entidad',
  lastFour: 'Últimos cuatro dígitos',
};
@Component({
  selector: 'fin-carga',
  host: { 'data-page': 'import' },
  imports: [FormsModule],
  templateUrl: './carga.html',
  styleUrl: './carga.css',
})
export class CargaComponent {
  private api = inject(API_TRANSPORT);
  private store = inject(AppStore);
  private boot = inject(RemoteBootstrap);
  private destroy = inject(DestroyRef);
  private flags = inject(FEATURES);
  private caps = inject(CAPABILITIES);
  private contexto = computed(() =>
    JSON.stringify([this.store.user()?.id, this.store.organization()?.id, this.store.user()?.capabilities]),
  );
  private origen = this.contexto();
  readonly acceso = () =>
    this.flags.enabled('import') && this.caps.allows(P.importacion.ver) && this.origen === this.contexto();
  readonly preview = () => this.acceso() && this.caps.allows(P.importacion.previsualizar);
  readonly modos: { id: Modo; nombre: string; permiso: string }[] = [
    { id: 'archivo', nombre: 'Subir archivo', permiso: P.importacion.archivos },
    { id: 'manual', nombre: 'Crear manualmente', permiso: P.importacion.manual },
    { id: 'pegar', nombre: 'Pegar datos', permiso: P.importacion.pegar },
  ];
  disponibles = computed(() => this.modos.filter((m) => this.acceso() && this.caps.allows(m.permiso)));
  modo: Modo | undefined = this.disponibles()[0]?.id;
  esquema = signal<Record<string, Campo>>({});
  tipos = computed(() => Object.keys(this.esquema()).filter((k) => this.esquema()[k].items?.properties));
  tipo = 'people';
  campos = (): Record<string, Campo> => {
    const campos = this.esquema()[this.tipo]?.items?.properties ?? {};
    return this.tipo === 'movements' &&
      this.modo === 'manual' &&
      this.fila['kind'] === 'LoanRepayment' &&
      this.fila['obligationRef']?.startsWith('vinculo:')
      ? { ...campos, capitalPagado: { type: 'string' }, interesesPagados: { type: 'string' } }
      : campos;
  };
  keys = Object.keys;
  entries = Object.entries;
  nombre = (k: string) => nombres[k] ?? k;
  texto = '';
  fila: Record<string, string> = {};
  lotes = signal<Lote[]>([]);
  doc = signal<Fila>({});
  plan = signal<Plan | null>(null);
  ocupado = signal(false);
  mensaje = signal('');
  resultado = signal('');
  seleccionado = signal('');
  nodo = computed(() => this.plan()?.grafo.nodos.find((n) => n.ref === this.seleccionado()));
  enlaces = computed(() =>
    this.plan()
      ?.grafo.enlaces.filter((e) => [e.desde, e.hacia].includes(this.seleccionado()))
      .slice(0, 100),
  );
  movimientos = computed(() =>
    this.plan()
      ?.detalles.find((d) => d.ref === this.seleccionado())
      ?.movimientos.slice(0, 100),
  );
  filtro = signal('');
  pagina = signal(0);
  registros = computed(() => this.plan()?.registros.filter((r) => !this.filtro() || r.estado === this.filtro()) ?? []);
  filas = computed(() => this.registros().slice(100 * this.pagina(), 100 * (this.pagina() + 1)));
  readonly deudas = signal<readonly ApiObligation[]>([]);
  readonly existentes = computed<Partial<Record<string, Fila[]>>>(() => {
    if (!this.disponibles().some((m) => m.id === 'manual')) return {};
    const datos = this.store.data();
    const base = (p: { id: string; name: string }) => ({ ref: 'vinculo:' + p.id, name: p.name });
    return {
      obligations:
        this.caps.allows(P.personas.obligaciones.listar) && this.caps.allows(P.personas.ver)
          ? this.deudas()
              .filter((d) => d.description && datos.people.some((p) => p.id === d.counterparty.id))
              .map((d) => ({
                ref: 'vinculo:' + d.id,
                name: d.description,
                currency: d.currency,
                openedOn: d.openedOn,
                direction: d.direction === OBLIGATION_DIRECTION.payable ? 'Payable' : 'Receivable',
                counterpartyRef: 'vinculo:' + d.counterparty.id,
                principal: '0',
              }))
          : [],
      people: this.caps.allows(P.personas.ver) ? datos.people.map(base) : [],
      categories: this.caps.allows(P.cuentas.categorias.listar)
        ? this.store.categories().map((c) => ({ ...base(c), type: c.type === 1 ? 'Income' : 'Expense' }))
        : [],
      accounts: this.caps.allows(P.cuentas.ver)
        ? datos.accounts
            .filter((a) => a.type !== 'credit')
            .map((a) => ({ ...base(a), currency: a.currency, kind: a.type[0].toUpperCase() + a.type.slice(1) }))
        : [],
      cards: this.caps.allows(P.cuentas.tarjetas.listar)
        ? datos.accounts
            .filter((a) => a.type === 'credit' && a.limit && a.cutDay && a.dueDay)
            .map((a) => ({
              ...base(a),
              currency: a.currency,
              creditLimit: a.limit,
              statementDay: a.cutDay,
              paymentDueDay: a.dueDay,
              purchaseApr: a.annualRate ?? 0,
            }))
        : [],
    };
  });

  private vincular(doc: Fila): void {
    const incluir = (destino: string, ref: unknown) => {
      if (typeof ref !== 'string' || !ref.startsWith('vinculo:')) return;
      const lista = (doc[destino] ?? []) as Fila[];
      if (lista.some((r) => r['ref'] === ref)) return;
      const registro = this.existentes()[destino]?.find((r) => r['ref'] === ref);
      if (!registro) throw Error('El registro seleccionado ya no está disponible.');
      doc[destino] = [...lista, { ...registro }];
      if (destino === 'obligations') incluir('people', registro['counterpartyRef']);
    };
    for (const [tipo, filas] of Object.entries(doc)) {
      if (!Array.isArray(filas)) continue;
      for (const [k, c] of Object.entries(this.esquema()[tipo]?.items?.properties ?? {})) {
        const destino = c['x-ref'];
        for (const fila of filas) {
          if (destino) incluir(destino, fila[k]);
          if (k === 'shares' && Array.isArray(fila[k]))
            for (const parte of fila[k]) incluir('people', parte?.counterpartyRef);
        }
      }
    }
  }

  private prepararPagos(doc: Fila) {
    const movimientos = (doc['movements'] ?? []) as Fila[];
    const deudas = (doc['obligations'] ?? []) as Fila[];
    for (const [i, m] of movimientos.entries()) {
      if (m['capitalPagado'] == null && m['interesesPagados'] == null) continue;
      const deuda = deudas.find((d) => d['ref'] === m['obligationRef']);
      const capital = String(m['capitalPagado'] ?? '');
      const intereses = String(m['interesesPagados'] ?? '');
      if (!deuda || m['kind'] !== 'LoanRepayment' || ![capital, intereses].every((v) => /^\d+(?:\.\d+)?$/.test(v)))
        throw Error('Indica capital e intereses por separado. Si no hubo intereses escribe 0.');
      const asiento = {
        ref: 'abono-' + i,
        type: 'Payment',
        date: m['date'],
        principalDelta: '-' + capital,
        interestDelta: '-' + intereses,
        movementRef: m['ref'],
      };
      const indice = deudas.indexOf(deuda);
      deudas[indice] = { ...deuda, entries: [...((deuda['entries'] ?? []) as Fila[]), asiento] };
      const pago = { ...m, counterpartyRef: deuda['counterpartyRef'] } as Fila;
      delete pago['capitalPagado'];
      delete pago['interesesPagados'];
      movimientos[i] = pago;
    }
  }

  // Las sugerencias de la organización no dependen del permiso de previsualizar el archivo.
  referencias(destino: string): Fila[] {
    if (!this.preview()) return this.existentes()[destino] ?? [];
    const [tipo, sub] = destino.split('.');
    const filas = (this.doc()[tipo] ?? []) as Fila[];
    return sub
      ? filas
          .flatMap((r) => (Array.isArray(r[sub]) ? (r[sub] as Fila[]) : []))
          .filter((r) => !!r && typeof r === 'object')
      : [...filas, ...(this.existentes()[tipo] ?? []).filter((r) => !filas.some((f) => f['ref'] === r['ref']))];
  }
  puedeEditar = computed(() => this.preview() && this.disponibles().some((m) => m.id === 'manual'));
  editando = signal<number | null>(null);
  cancelar() {
    this.editando.set(null);
    this.fila = {};
  }
  editar(i: number) {
    const lote = this.lotes()[i];
    if (!this.puedeEditar() || lote?.modo !== 'manual' || this.ocupado()) return;
    const tipo = this.tipos().find((k) => lote.datos[k]);
    if (!tipo) return;
    if (Object.values(this.fila).some(Boolean) && !window.confirm('¿Reemplazar los campos sin agregar?')) return;
    this.modo = 'manual';
    this.tipo = tipo;
    this.fila = Object.fromEntries(
      Object.entries((lote.datos[tipo] as Fila[])[0]).map(([k, v]) => [
        k,
        typeof v === 'string' ? v : JSON.stringify(v),
      ]),
    );
    this.plan.set(null);
    this.editando.set(i);
  }
  plantilla() {
    const enlace = document.createElement('a');
    enlace.download = this.tipo + '.csv';
    enlace.href = URL.createObjectURL(new Blob([Object.keys(this.campos()).join(';') + '\r\n'], { type: 'text/csv' }));
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
  }
  constructor() {
    effect(() => {
      if (!this.acceso()) this.limpiar();
    });
    if (this.acceso()) void this.iniciar();
  }
  async iniciar() {
    this.mensaje.set('');
    try {
      const s = await firstValueFrom(this.api.request<Campo>({ method: 'GET', path: API_ROUTES.meImport + '/schema' }));
      if (!this.acceso() || this.destroy.destroyed) return;
      this.esquema.set(s.properties ?? {});
      if (
        this.caps.allows(P.importacion.manual) &&
        this.caps.allows(P.personas.ver) &&
        this.caps.allows(P.personas.obligaciones.listar)
      ) {
        try {
          const deudas = await firstValueFrom(
            this.api.request<readonly ApiObligation[]>({ method: 'GET', path: API_ROUTES.obligations }),
          );
          if (this.acceso() && !this.destroy.destroyed) this.deudas.set(deudas);
        } catch {
          this.mensaje.set('No se pudieron consultar las deudas existentes.');
        }
      }
    } catch {
      this.mensaje.set('No se pudo consultar el formato de carga.');
    }
  }
  limpiar() {
    this.cancelar();
    this.actualizar([]);
    this.texto = '';
    this.fila = {};
  }
  actualizar(lotes: Lote[]) {
    const doc = lotes.length ? unir(lotes, this.tipos()) : {};
    if (lotes.some((l) => l.modo === 'manual')) {
      this.vincular(doc);
      this.prepararPagos(doc);
    }
    this.plan.set(null);
    this.pagina.set(0);
    this.filtro.set('');
    this.seleccionado.set('');
    this.lotes.set(lotes);
    this.doc.set(doc);
    this.resultado.set('');
    this.mensaje.set('');
  }
  agregar(modo: Modo, datos: Fila) {
    if (!this.disponibles().some((m) => m.id === modo)) return;
    this.actualizar([...this.lotes(), { modo, datos }]);
  }
  async archivo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.ocupado.set(true);
    try {
      if (file.size > 10485760) throw Error('El archivo supera 10 MB.');
      const texto = await file.text();
      this.agregar('archivo', leer(texto, this.tipo, this.campos()));
    } catch (e) {
      this.error(e);
    } finally {
      this.ocupado.set(false);
    }
  }
  error(e: unknown) {
    this.mensaje.set(
      e instanceof SyntaxError ? 'Revisa la sintaxis JSON.' : e instanceof Error ? e.message : 'Datos inválidos',
    );
  }
  agregarEntrada() {
    try {
      if (this.modo === 'manual') {
        const fila = Object.fromEntries(
          Object.entries(this.fila)
            .filter(([k, v]) => v?.trim() && Object.hasOwn(this.campos(), k))
            .map(([k, v]) => [k, valor(v.trim(), this.campos()[k])]),
        );
        if ('capitalPagado' in this.campos() && (!fila['capitalPagado'] || !fila['interesesPagados']))
          throw Error('Indica capital e intereses. Usa 0 cuando corresponda.');
        const datos = { schemaVersion: 1, [this.tipo]: [fila] };
        const i = this.editando();
        if (i === null) this.agregar('manual', datos);
        else if (this.puedeEditar())
          this.actualizar(this.lotes().map((l, j) => (i === j ? { modo: 'manual', datos } : l)));
        this.cancelar();
      } else if (this.modo === 'pegar') {
        this.agregar('pegar', leer(this.texto, this.tipo, this.campos()));
        this.texto = '';
      }
    } catch (e) {
      this.error(e);
    }
  }
  async enviar(ver: boolean) {
    if (
      !this.acceso() ||
      this.ocupado() ||
      this.editando() !== null ||
      !this.lotes().length ||
      this.lotes().some((l) => !this.disponibles().some((m) => m.id === l.modo))
    )
      return;
    if (ver ? !this.preview() : this.preview() && !this.plan()?.puedeConfirmar) return;
    if (!ver && !window.confirm('¿Aplicar todos los lotes agregados? Se guardarán juntos en tu organización.')) return;
    const modalidad = [...new Set(this.lotes().map((l) => l.modo))].join(',');
    const request = { method: 'POST' as const, body: this.doc(), params: { modalidad } };
    this.ocupado.set(true);
    this.mensaje.set('');
    this.plan.set(null);
    try {
      if (ver) {
        const plan = await firstValueFrom(
          this.api.request<Plan>({ ...request, path: API_ROUTES.meImport + '/preview' }),
        );
        if (this.preview() && !this.destroy.destroyed) {
          this.pagina.set(0);
          this.plan.set(plan);
          this.seleccionado.set(plan.grafo.nodos[0]?.ref ?? '');
        }
      } else {
        const r = await firstValueFrom(
          this.api.request<{ creados: number; enlazados: number; omitidos: number }>({
            ...request,
            path: API_ROUTES.meImport,
          }),
        );
        if (!this.acceso()) return;
        this.limpiar();
        this.resultado.set(
          'Carga completada · ' + r.creados + ' creados · ' + r.enlazados + ' vinculados · ' + r.omitidos + ' omitidos',
        );
        void this.boot.initialize();
      }
    } catch (e) {
      this.mensaje.set(
        (e as { status?: number }).status === 403
          ? 'Faltan permisos para la operación o los registros.'
          : 'No se pudo verificar la carga. Revisa los datos y la conexión antes de reintentar.',
      );
    } finally {
      this.ocupado.set(false);
    }
  }
}
