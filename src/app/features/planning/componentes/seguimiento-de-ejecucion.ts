import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { prepararRegistroDelPlan } from '../dominio/registro-de-ejecucion-del-plan';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { AppStore, type RegistroDesdePlan } from '@core/state';
import { FinEjecucionDelPlanComponent, type FilaEjecucion } from './panel-de-ejecucion-del-plan';
import {
  EjecucionDelPlanApi,
  uuidDeAccion,
  type ApiAccionDelPlan,
  type ObjetivoDeEjecucion,
} from './ejecucion-del-plan.api';
import type { AccionPrevistaDelPlan } from '../dominio/ejecucion-del-plan';

@Component({
  selector: 'fin-seguimiento-de-ejecucion',
  imports: [FinEjecucionDelPlanComponent, FormsModule, HlmButton, HlmInput],
  host: { class: 'grid min-w-0 gap-2' },
  template: `
    @if (previsualizando()) {
      <section class="grid gap-3 rounded-xl border border-border bg-card p-4" aria-label="Publicar plan">
        <h3 class="text-sm font-semibold">Publicar plan</h3>
        @if (!planId()) {
          <p class="text-sm">Guarda primero una copia propia del plan con los cambios actuales.</p>
        } @else if (!disponibles().length) {
          <p class="text-sm">No hay acciones nuevas que se puedan publicar.</p>
        } @else {
          <p class="text-xs text-muted-foreground">Se crean pendientes. No cambia la caja ni se registra un pago.</p>
          <div class="grid max-h-56 gap-1 overflow-y-auto">
            @for (accion of disponibles(); track accion.clave) {
              <label class="flex items-center gap-2 py-1 text-sm">
                <input
                  type="checkbox"
                  [checked]="elegidas().has(accion.clave)"
                  (change)="elegir(accion.clave, $any($event.target).checked)"
                />
                <span
                  >{{ mesVisible(accion.mes) }} · {{ accion.nombre }} · {{ monto(accion.monto, accion.moneda) }}</span
                >
              </label>
            }
          </div>
          <button
            hlmBtn
            type="button"
            class="justify-self-end"
            [disabled]="ocupada() || cargando() || !!error() || !elegidas().size"
            (click)="publicar()"
          >
            Crear pendientes
          </button>
        }
        <button hlmBtn type="button" variant="outline" class="justify-self-end" (click)="cerrarDetalle()">
          Cerrar
        </button>
      </section>
    }
    @if (detalle(); as accion) {
      <section class="grid gap-3 rounded-xl border border-border bg-card p-4" aria-label="Detalle de la acción">
        <h3 class="text-sm font-semibold">{{ accion.name }}</h3>
        <p class="text-sm">Previsto: {{ monto(accion.amount, accion.currency) }} en {{ mesVisible(accion.month) }}</p>
        <p class="text-xs text-muted-foreground">{{ explicacionContable(accion) }}</p>
        @if (modo() === 'reserva') {
          <p class="text-xs text-muted-foreground">Confirmar una reserva no crea un movimiento ni registra un gasto.</p>
          <label class="grid gap-1 text-sm"
            >Monto reservado
            <input hlmInput type="number" min="0.01" [ngModel]="reserva()" (ngModelChange)="reserva.set($event)" />
          </label>
          <button hlmBtn type="button" [disabled]="ocupada() || !(reserva() > 0)" (click)="confirmarReserva()">
            Confirmar reserva
          </button>
        } @else {
          @if (modo() === 'registro') {
            <p class="text-xs text-muted-foreground">
              Registra la operación en su formulario habitual. Si ya existe, vincúlala aquí en vez de crearla de nuevo.
            </p>
            @if (accion.type === 'inversion' && !accion.targetId) {
              <label class="grid gap-1 text-sm"
                >Inversión de destino
                <select
                  class="rounded-md border border-input bg-background p-2"
                  [ngModel]="inversionDeDestino()"
                  (ngModelChange)="inversionDeDestino.set($event)"
                >
                  <option value="">Elige una inversión en la misma moneda</option>
                  @for (inversion of inversionesDelPendiente(); track inversion.id) {
                    <option [value]="inversion.id">{{ inversion.name }}</option>
                  }
                </select>
              </label>
            }
            <button
              hlmBtn
              type="button"
              [disabled]="ocupada() || (accion.type === 'inversion' && !accion.targetId && !inversionDeDestino())"
              (click)="abrirFormulario(accion)"
            >
              Abrir formulario de registro
            </button>
          }
          <label class="grid gap-1 text-sm"
            >ID del movimiento registrado
            <input hlmInput type="text" [ngModel]="idMovimiento()" (ngModelChange)="cambiarMovimiento($event)" />
          </label>
          @if (movimientosRecientes().length) {
            <label class="grid gap-1 text-sm"
              >O elige de los movimientos recientes
              <select
                class="rounded-md border border-input bg-background p-2"
                [ngModel]="idMovimiento()"
                (ngModelChange)="cambiarMovimiento($event)"
              >
                <option value="">Seleccionar movimiento</option>
                @for (mov of movimientosRecientes(); track mov.id) {
                  <option [value]="mov.id">{{ mov.date }} · {{ mov.description }} · {{ mov.category }}</option>
                }
              </select>
            </label>
          }
          @if (!real()) {
            <button hlmBtn type="button" [disabled]="ocupada() || !idValido()" (click)="revisarMovimiento()">
              Revisar movimiento
            </button>
          } @else {
            <p class="text-sm">Real: {{ real()?.fecha }} · {{ real()?.monto }} · {{ real()?.categoria }}</p>
            <button hlmBtn type="button" [disabled]="ocupada()" (click)="vincularMovimiento()">
              Confirmar vínculo
            </button>
          }
        }
        <button hlmBtn type="button" variant="outline" (click)="cerrarDetalle()">Cerrar</button>
      </section>
    }
    @if (mensaje()) {
      <p class="text-sm text-destructive" role="alert">{{ mensaje() }}</p>
    }
    <fin-ejecucion-del-plan
      [filas]="filas()"
      [cargando]="cargando()"
      [ocupada]="ocupada()"
      [error]="error()"
      [puedeConfirmar]="api.puedeCrear()"
      (reintentar)="cargar()"
      (registrar)="verDetalle($event, 'registro')"
      (vincular)="verDetalle($event, 'vinculo')"
      (confirmarReserva)="verDetalle($event, 'reserva')"
      (verMovimiento)="abrirMovimiento($event)"
    />
  `,
})
export class SeguimientoDeEjecucionComponent {
  readonly tipo = input.required<ObjetivoDeEjecucion>();
  readonly planId = input('');
  readonly candidatas = input<readonly AccionPrevistaDelPlan[]>([]);
  readonly activo = input(false);
  protected readonly api = inject(EjecucionDelPlanApi);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly mensaje = signal('');
  protected readonly ocupada = signal(false);
  protected readonly previsualizando = signal(false);
  protected readonly elegidas = signal<ReadonlySet<string>>(new Set());
  protected readonly detalle = signal<ApiAccionDelPlan | null>(null);
  protected readonly modo = signal<'reserva' | 'registro' | 'vinculo'>('vinculo');
  protected readonly reserva = signal(0);
  protected readonly idMovimiento = signal('');
  protected readonly inversionDeDestino = signal('');
  protected readonly inversionesDelPendiente = computed(() =>
    this.store.data().investments.filter((x) => x.currency === this.detalle()?.currency),
  );
  protected readonly real = signal<{ id: string; fecha: string; monto: string; categoria: string } | null>(null);
  private readonly acciones = computed(() => this.api.acciones()[this.tipo()] ?? []);
  protected readonly disponibles = computed(() => {
    const existentes = new Set(
      this.acciones()
        .filter((a) => a.planId === this.planId())
        .map((a) => a.key),
    );
    return this.candidatas().filter(
      (a) => !existentes.has(a.clave) && (a.tipo !== 'abono' || !!uuidDeAccion(a.destinoId)),
    );
  });
  protected readonly idValido = computed(
    () => this.idMovimiento() && uuidDeAccion(this.idMovimiento()) === this.idMovimiento(),
  );
  protected readonly movimientosRecientes = computed(() =>
    this.api.puedeLeerMovimientos() ? this.store.data().movements.slice(0, 60) : [],
  );
  protected readonly filas = computed<readonly FilaEjecucion[]>(() =>
    this.acciones().map((a) => ({
      clave: a.id,
      nombre: a.name,
      mes: this.mesVisible(a.month),
      estado: a.confirmedAt ? 'cumplida' : a.month.slice(0, 7) < this.store.hoy().slice(0, 7) ? 'vencida' : 'pendiente',
      previsto: this.monto(a.amount, a.currency),
      real: a.actualAmount == null ? undefined : this.monto(a.actualAmount, a.currency),
      fechaReal: a.actualDate ?? undefined,
      movimientoId: this.api.puedeLeerMovimientos() ? (a.movementId ?? undefined) : undefined,
      soloReserva: a.type === 'ahorro',
    })),
  );
  private revision = 0;

  constructor() {
    effect(() => {
      this.store.organization();
      this.tipo();
      if (this.activo())
        untracked(() => {
          void this.cargar();
        });
    });
  }

  abrirPublicacion() {
    this.detalle.set(null);
    this.mensaje.set('');
    this.elegidas.set(new Set(this.disponibles().map((a) => a.clave)));
    this.previsualizando.set(true);
  }

  protected async cargar() {
    const revision = ++this.revision;
    this.cargando.set(true);
    this.error.set('');
    try {
      await this.api.actualizar(this.tipo());
    } catch (error) {
      if (revision === this.revision) this.error.set(this.api.mensaje(error));
    } finally {
      if (revision === this.revision) this.cargando.set(false);
    }
  }

  protected elegir(clave: string, elegida: boolean) {
    const next = new Set(this.elegidas());
    if (elegida) next.add(clave);
    else next.delete(clave);
    this.elegidas.set(next);
  }

  protected async publicar() {
    const seleccion = this.disponibles().filter((a) => this.elegidas().has(a.clave));
    if (!this.api.puedeCrear() || !this.planId() || !seleccion.length || this.cargando() || this.error()) return;
    await this.operar(async () => {
      await this.api.publicar(this.tipo(), this.planId(), seleccion);
      this.cerrarDetalle();
    });
  }

  protected verDetalle(id: string, modo: 'reserva' | 'registro' | 'vinculo') {
    const accion = this.acciones().find((a) => a.id === id && !a.confirmedAt);
    if (!accion || !this.api.puedeCrear()) return;
    this.cerrarDetalle();
    this.modo.set(modo);
    this.reserva.set(accion.amount);
    this.detalle.set(accion);
  }

  protected cambiarMovimiento(id: string) {
    this.idMovimiento.set(id.trim());
    this.real.set(null);
  }
  protected cerrarDetalle() {
    this.previsualizando.set(false);
    this.detalle.set(null);
    this.inversionDeDestino.set('');
    this.cambiarMovimiento('');
    this.mensaje.set('');
  }

  protected async revisarMovimiento() {
    if (!this.idValido() || !this.api.puedeLeerMovimientos()) return;
    await this.operar(async () => {
      const m = await this.api.consultarMovimiento(this.idMovimiento());
      this.real.set({
        id: m.id,
        fecha: m.date,
        monto: this.monto(Number(m.amount.original.amount), m.amount.original.currency),
        categoria: m.linkNames['category']?.name ?? 'Sin categoría',
      });
    });
  }
  protected async vincularMovimiento() {
    const accion = this.detalle(),
      real = this.real();
    if (!accion || !real || !this.api.puedeLeerMovimientos()) return;
    await this.operar(async () => {
      await this.api.confirmar(this.tipo(), accion.id, { movementId: real.id });
      this.cerrarDetalle();
    });
  }
  protected async confirmarReserva() {
    const accion = this.detalle();
    if (!accion || !(this.reserva() > 0)) return;
    await this.operar(async () => {
      await this.api.confirmar(this.tipo(), accion.id, { reservedAmount: this.reserva() });
      this.cerrarDetalle();
    });
  }
  protected async abrirMovimiento(id: string) {
    if (!this.api.puedeLeerMovimientos()) return;
    const encontrado = this.store.movimiento(id);
    if (encontrado) this.store.inspect('movement', id);
    else
      await this.operar(async () => {
        const remoto = await this.api.consultarMovimiento(id);
        this.store.recordarMovimientos([toMovement(this.i18n, this.store.kindCatalog(), remoto)]);
        this.store.inspect('movement', id);
      });
  }
  protected abrirFormulario(accion: ApiAccionDelPlan) {
    const tipo = this.tipo(),
      org = this.store.organization()?.id,
      usuario = this.store.user()?.id;
    const plan: RegistroDesdePlan = {
      clave: 'ejecucion-' + accion.id,
      nombre: accion.name,
      montoSugerido: accion.amount,
      tipo: accion.type,
      moneda: accion.currency,
      categoria: this.store.categories().find((c) => c.id === accion.categoryId && c.isActive && c.type === 2)?.name,
      alGuardar: async (movementId) => {
        if (org !== this.store.organization()?.id || usuario !== this.store.user()?.id) return;
        try {
          await this.api.confirmar(tipo, accion.id, { movementId });
          this.cerrarDetalle();
        } catch {
          this.cambiarMovimiento(movementId);
          this.modo.set('vinculo');
          this.mensaje.set(
            'El movimiento sí se guardó. Revisa y vincula ese mismo movimiento; no lo registres otra vez.',
          );
        }
      },
    };
    if (
      accion.type === 'abono' &&
      accion.targetId &&
      this.store.tarjetasCrudas().some((c) => c.id === accion.targetId)
    ) {
      this.store.abonoDesdePlan.set({ ...plan, tarjetaId: accion.targetId });
      this.store.inspect('card', accion.targetId);
      this.store.cardPaymentMode.set(true);
      return;
    }
    const targetId = (accion.targetId ?? this.inversionDeDestino()) || undefined;
    const kind =
      accion.type === 'compra'
        ? 'expense'
        : accion.type === 'abono'
          ? 'debt-payment'
          : accion.type === 'inversion'
            ? 'investment-operation'
            : '';
    if (!kind || (accion.type !== 'compra' && !targetId)) return;
    this.store.form.set({ kind, targetId, importeSugerido: accion.amount, ejecucionPlan: plan });
  }
  protected explicacionContable(accion: ApiAccionDelPlan): string {
    const ruta = prepararRegistroDelPlan(accion.type, this.store.categories()).ruta;
    if (ruta === 'expense')
      return 'La categoría se confirma en el formulario de Movimientos. Una compra con tarjeta afecta gasto y deuda; un gasto desde cuenta afecta gasto y caja.';
    if (ruta === 'pagoDeDeuda')
      return 'El abono reduce caja y deuda. El capital no se vuelve a contar como gasto; los cargos del crédito se mantienen aparte.';
    if (ruta === 'inversion') return 'El aporte mueve dinero de caja a patrimonio, no es un gasto de consumo.';
    return 'La reserva reduce caja libre, pero no registra una salida de dinero.';
  }
  protected monto(valor: number, moneda: string) {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: moneda, currencyDisplay: 'code' }).format(
      valor,
    );
  }
  protected mesVisible(mes: string) {
    return new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(mes.slice(0, 7) + '-01T00:00:00Z'),
    );
  }
  private async operar(accion: () => Promise<void>) {
    if (this.ocupada()) return;
    this.ocupada.set(true);
    this.mensaje.set('');
    try {
      await accion();
    } catch (error) {
      this.mensaje.set(this.api.mensaje(error));
    } finally {
      this.ocupada.set(false);
    }
  }
}
