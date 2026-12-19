import { Component, computed, inject, input, signal } from '@angular/core';
import { FinanceApiClient } from '@core/api';
import { LOAN_CARD_MODE, LOAN_PRODUCT } from '@core/api/obligations.api';
import { CompromisosService } from '@core/compromisos';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { AppStore } from '@core/state';
import { PeopleStore } from '@features/people';
import type { DeudaConPersona } from '@features/people/dominio/deudas';
import type { Person } from '@core/modelo/view-model';
import { HlmButton } from '@spartan-ng/helm/button';
import { firstValueFrom } from 'rxjs';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorHistorialPersonaComponent } from './inspector-historial-persona';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-persona-ultra',
  imports: [HlmButton, InspectorHistorialPersonaComponent, InspectorAccionesComponent],
  host: { class: 'grid min-w-0 content-start gap-4', 'data-slot': 'inspector-persona-ultra' },
  templateUrl: './inspector-persona-ultra.html',
})
export class InspectorPersonaUltraComponent {
  readonly persona = input.required<Person>();
  protected readonly f = inject(InspectorFachada);
  private readonly store = inject(AppStore);
  private readonly api = inject(FinanceApiClient);
  private readonly people = inject(PeopleStore);
  private readonly compromisos = inject(CompromisosService);
  private readonly seleccion = this.f.prestamoEnInspector;
  protected readonly abriendo = signal<string | null>(null);
  protected readonly estado = this.compromisos.obligaciones.estado;
  protected readonly deudas = computed(() => this.people.deudas().filter((d) => d.personaId === this.persona().id));
  protected readonly deuda = computed(() => {
    const elegida = this.seleccion();
    return elegida?.persona === this.persona().id ? this.deudas().find((d) => d.id === elegida.deuda) : undefined;
  });

  private readonly obligacionElegida = computed(() => {
    const id = this.deuda()?.id;
    return id
      ? this.compromisos.obligaciones.valor()?.find((d) => d.id === id && d.counterparty.id === this.persona().id)
      : undefined;
  });

  protected readonly condiciones = computed(() => {
    const deuda = this.deuda();
    const obligacion = this.obligacionElegida();
    if (!deuda || !obligacion) return [];
    const t = (clave: string) => this.f.i18n.t(clave);
    const sinDato = t('workspace.inspector.facts.undefined');
    const producto = Object.entries(LOAN_PRODUCT).find(([, valor]) => valor === obligacion.terms?.product)?.[0];
    const modoTarjeta = Object.entries(LOAN_CARD_MODE).find(([, valor]) => valor === obligacion.terms?.cardMode)?.[0];
    const politica = (obligacion.interestPolicies ?? [])
      .filter((v) => v.effectiveFrom <= this.store.hoy())
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0]?.policy;
    const tasa = obligacion.terms?.monthlyRate ?? (politica?.rate.rate ? Number(politica.rate.rate) : null);
    const periodo = obligacion.terms?.monthlyRate != null ? 2 : politica?.period;
    const sufijo =
      periodo === 1
        ? ' E. A.'
        : periodo === 2
          ? ' E. M.'
          : periodo === 3
            ? ' ' + t('people.inspector.dailySuffix')
            : '';
    const etiquetaTasa =
      politica?.kind === 3
        ? 'people.inspector.cardRate'
        : tasa === 0 || politica?.kind === 0
          ? 'people.inspector.noInterest'
          : politica?.kind === 1
            ? 'people.inspector.fixedRate'
            : politica?.kind === 2 || obligacion.terms?.monthlyRate != null
              ? 'people.inspector.periodicRate'
              : null;
    const tasaTexto =
      tasa !== null && Number.isFinite(tasa)
        ? new Intl.NumberFormat(this.store.preferences().locale, { style: 'percent', maximumFractionDigits: 4 }).format(
            tasa,
          ) + sufijo
        : sinDato;
    const cuotaFijaGuardada = obligacion.terms?.capitalSchedule != null;
    return [
      {
        id: 'tipo',
        nombre: t('form.movement.field.loanProduct'),
        valor:
          producto === 'informal'
            ? t('people.inspector.informalLoan')
            : producto
              ? t('form.movement.loanProduct.' + producto)
              : sinDato,
        pista: modoTarjeta ? t('form.movement.cardMode.' + modoTarjeta) : undefined,
      },
      {
        id: 'tasa',
        nombre: t('people.inspector.interestRate'),
        valor: tasaTexto,
        pista: etiquetaTasa ? t(etiquetaTasa) : undefined,
      },
      {
        id: 'cuota',
        nombre: t(cuotaFijaGuardada ? 'people.inspector.fixedInstallment' : 'people.debts.column.installment'),
        valor: deuda.cuota !== null ? this.f.money(deuda.cuota, deuda.moneda) : t('people.inspector.noInstallmentPlan'),
        pista: deuda.cuota !== null && !cuotaFijaGuardada ? t('people.inspector.installmentEstimate') : undefined,
      },
    ];
  });

  protected readonly avance = computed(() => {
    const deuda = this.deuda();
    const total = deuda?.totalCuotas ?? 0;
    if (!deuda || total < 1) return null;
    const pagadas = Math.max(0, Math.min(total, deuda.pagos));
    const siguiente = deuda.cronograma.find((c) => c.estado !== 'pagado' && c.numeroDeCuota);
    return {
      pagadas,
      total,
      faltan: total - pagadas,
      actual: pagadas < total ? (siguiente?.numeroDeCuota ?? pagadas + 1) : null,
    };
  });
  protected readonly relacionados = computed(() => {
    const deuda = this.deuda();
    if (!deuda) return [];
    const pagos = new Set(deuda.abonos.map((pago) => pago.movimientoId));
    const exacta = this.obligacionElegida();
    const movimientos = new Map<string, { id: string; fecha: string; desembolso: boolean }>();
    for (const entrada of exacta?.entries ?? []) {
      if (!entrada.movement || pagos.has(entrada.movement) || movimientos.has(entrada.movement)) continue;
      movimientos.set(entrada.movement, { id: entrada.movement, fecha: entrada.date, desembolso: entrada.type === 1 });
    }
    return [...movimientos.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
  });
  protected nombre(d: DeudaConPersona): string {
    return d.descripcion?.trim() || d.tarjeta || this.f.i18n.t('people.ficha.debts');
  }
  protected direccion(d: DeudaConPersona): string {
    return this.f.i18n.t(d.direccion === 'owed' ? 'people.column.owed' : 'people.column.owing');
  }
  protected ver(d: DeudaConPersona): void {
    this.seleccion.set({ persona: this.persona().id, deuda: d.id, nombre: this.nombre(d) });
  }
  protected volver(): void {
    this.seleccion.set(null);
  }
  protected puedeAbonar(d: DeudaConPersona): boolean {
    return !d.saldada && (this.f.can(this.f.P.movimientos.pagos.crear) || this.f.can(this.f.P.movimientos.crear));
  }
  protected abonar(d: DeudaConPersona): void {
    if (this.puedeAbonar(d)) this.store.form.set({ kind: 'debt-payment', targetId: d.id });
  }
  protected async abrirMovimiento(id: string): Promise<void> {
    if (this.abriendo() || !this.f.can(this.f.P.movimientos.ver)) return;
    const contexto = this.store.inspector();
    const org = this.store.organization()?.id;
    const deuda = this.deuda()?.id;
    const vigente = () =>
      this.store.inspector() === contexto && this.store.organization()?.id === org && this.deuda()?.id === deuda;
    this.abriendo.set(id);
    try {
      if (!this.store.movimiento(id)) {
        const movimiento = await firstValueFrom(this.api.movement(id));
        if (!vigente()) return;
        this.store.recordarMovimientos([toMovement(this.f.i18n, this.store.kindCatalog(), movimiento)]);
      }
      const origen = this.seleccion();
      if (vigente() && origen) {
        this.seleccion.set({ ...origen, movimiento: id });
        this.store.inspect('movement', id);
      }
    } catch {
      if (vigente()) this.store.toast.set(this.f.i18n.t('calendar.loan.paymentUnavailable'));
    } finally {
      this.abriendo.set(null);
    }
  }
}
