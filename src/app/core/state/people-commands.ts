import { toViewPeople } from '@core/modelo/mappers/people.mapper';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Person, PersonKind } from '../modelo/view-model';
import { FinanceApiClient } from '@core/api/api-client';
import { I18nService } from '@core/i18n';
import { COUNTERPARTY_KIND } from '@core/api/people.api';
import type { ApiSettlement } from '@core/api/settlements.api';
import type { CapitalPrepaymentSelectionBody } from '@core/api/obligations.api';
import { P } from '@core/modelo/permissions';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { decimalsFor, importeEnBaseMenor } from '@core/utils/money';
import { AppStore, CAPABILITIES } from './store';
import { renombrarEnMovimientos } from './catalog-mappers';

/** Comandos de contrapartes (personas/instituciones) con renombrado en movimientos. */
@Injectable({ providedIn: 'root' })
export class PeopleCommands {
  private readonly capabilities = inject(CAPABILITIES);

  constructor(
    private readonly store: AppStore,
    private readonly client: FinanceApiClient,
    private readonly i18n: I18nService,
  ) {}

  async createCounterparty(
    name: string,
    kind: PersonKind = 'person',
    email?: string,
    relationship?: Person['relationship'],
  ): Promise<Person> {
    const nombre = name.trim();
    if (!nombre) throw new Error(this.i18n.t('form.error.nameRequired'));
    const creada: Person = await firstValueFrom(
      this.client.createPerson({
        displayName: nombre,
        email: email || null,
        kind: kind === 'institution' ? COUNTERPARTY_KIND.institution : COUNTERPARTY_KIND.person,
        ...(relationship ? { relationship } : {}),
      }),
    ).then((respuesta) => ({
      id: respuesta.id,
      name: respuesta.displayName,
      owed: 0,
      owing: 0,
      kind,
      email,
      ...(relationship ? { relationship } : {}),
    }));
    this.store.data.update((data) => ({ ...data, people: [...data.people, creada] }));
    return creada;
  }

  async createPerson(
    name: string,
    email?: string,
    relationship: Person['relationship'] = 'Otro',
    kind: PersonKind = 'person',
  ) {
    await this.createCounterparty(name, kind, email || undefined, relationship);
    this.store.form.set(null);
    this.store.toast.set(
      this.i18n.t(kind === 'institution' ? 'toast.institution.created' : 'toast.person.created', { name }),
    );
  }

  async updatePerson(
    inicial: Person,
    changes: { name: string; email?: string; relationship?: Person['relationship']; kind?: PersonKind },
  ) {
    const name = changes.name.trim();
    if (!name) throw new Error(this.i18n.t('form.management.error.nameRequired'));
    const { id } = inicial;
    const actual = this.store.data().people.find((person) => person.id === id);
    if (!actual) throw new Error(this.i18n.t('form.error.notFound'));
    const email = changes.email?.trim() || undefined;
    const remota = (await firstValueFrom(this.client.people())).find((person) => person.id === id);
    if (!remota) throw new Error(this.i18n.t('form.error.notFound'));
    const [persona] = toViewPeople([remota]);
    if (
      persona.name !== inicial.name ||
      (persona.email ?? '') !== (inicial.email ?? '') ||
      (persona.relationship ?? '') !== (inicial.relationship ?? '') ||
      persona.kind !== (inicial.kind ?? 'person')
    )
      throw new Error(this.i18n.t('form.error.changedElsewhere'));
    await firstValueFrom(
      this.client.updatePerson(id, {
        displayName: name,
        alias: remota.alias,
        email: email ?? null,
        phone: remota.phone,
        notes: remota.notes,
        isActive: remota.isActive,
        ...(changes.relationship ? { relationship: changes.relationship } : {}),
        ...(changes.kind
          ? { kind: changes.kind === 'institution' ? COUNTERPARTY_KIND.institution : COUNTERPARTY_KIND.person }
          : {}),
      }),
    );

    this.store.data.update((data) => ({
      ...data,
      people: data.people.map((person) =>
        person.id === id
          ? {
              ...person,
              name,
              email,
              relationship: changes.relationship ?? person.relationship,
              kind: changes.kind ?? person.kind,
            }
          : person,
      ),
      movements: renombrarEnMovimientos(data.movements, 'person', actual.name, name),
    }));
    this.store.form.set(null);
    this.store.toast.set(this.i18n.t('toast.person.updated', { name }));
  }

  async cambiarEstado(id: string, isActive: boolean, vigente: () => boolean): Promise<boolean> {
    if (!this.capabilities.allows(P.personas.editar) || !vigente()) return false;
    const remota = (await firstValueFrom(this.client.people())).find((persona) => persona.id === id);
    if (!remota) throw new Error(this.i18n.t('form.error.notFound'));
    if (!vigente() || !this.capabilities.allows(P.personas.editar)) return false;
    const actualizada = await firstValueFrom(
      this.client.updatePerson(id, {
        displayName: remota.displayName,
        alias: remota.alias,
        email: remota.email,
        phone: remota.phone,
        notes: remota.notes,
        kind: remota.kind,
        relationship: remota.relationship,
        isActive,
      }),
    );
    if (!vigente() || !this.capabilities.allows(P.personas.editar)) return false;
    if (actualizada.id !== id || actualizada.isActive !== isActive)
      throw new Error(this.i18n.t('people.archive.error'));
    this.store.data.update((data) => ({
      ...data,
      people: data.people.map((p) => (p.id === id ? { ...p, isActive } : p)),
    }));
    return true;
  }

  async liquidar(personaId: string, hoy: string): Promise<ApiSettlement> {
    if (!this.capabilities.allows(P.personas.liquidaciones.crear)) throw new Error(this.i18n.t('form.error.forbidden'));
    return firstValueFrom(
      this.client.issueSettlement({
        counterparty: personaId,
        period: { start: `${hoy.slice(0, 7)}-01`, end: hoy },
        cutOff: hoy,
        currency: this.store.baseCurrency(),
      }),
    );
  }

  async abonarDeuda(solicitud: SolicitudDeAbono): Promise<string> {
    const puede = this.capabilities.allows(P.movimientos.pagos.crear) || this.capabilities.allows(P.movimientos.crear);
    if (!puede || (solicitud.capitalPrepayment && !this.capabilities.allows(P.movimientos.pagos.crear)))
      throw new Error(this.i18n.t('form.error.forbidden'));
    if (!(solicitud.amount > 0)) throw new Error(this.i18n.t('form.movement.error.amountPositive'));
    const base = this.store.baseCurrency();
    const extranjera = solicitud.currency !== base;
    if (
      extranjera &&
      (!solicitud.rate ||
        solicitud.rateAsOf !== solicitud.date ||
        !/^\d+(?:\.\d{1,12})?$/.test(solicitud.rate) ||
        (importeEnBaseMenor(solicitud.amount, solicitud.currency, base, Number(solicitud.rate), solicitud.rate) ??
          0n) <= 0n)
    )
      throw new Error(this.i18n.t('form.exchangeRate.error.invalidRate'));
    const pago = await firstValueFrom(
      this.client.registerObligationPayment(solicitud.obligationId, {
        date: solicitud.date,
        amount: { amount: String(solicitud.amount), currency: solicitud.currency },
        account: solicitud.accountId,
        ...(solicitud.interest !== undefined
          ? {
              principal: { amount: restarImportes(solicitud), currency: solicitud.currency },
              interest: { amount: String(solicitud.interest), currency: solicitud.currency },
            }
          : {}),
        ...(extranjera ? { rate: solicitud.rate!, rateAsOf: solicitud.rateAsOf! } : {}),
        ...(solicitud.categoryId ? { category: solicitud.categoryId } : {}),
        ...(solicitud.note?.trim() ? { note: solicitud.note.trim() } : {}),
        idempotencyKey: solicitud.idempotencyKey ?? crypto.randomUUID(),
        ...(solicitud.capitalPrepayment ? { capitalPrepayment: solicitud.capitalPrepayment } : {}),
        ...(solicitud.lateInterestQuote ? { lateInterestQuote: solicitud.lateInterestQuote } : {}),
      }),
    );
    const movimiento = toMovement(this.i18n, this.store.kindCatalog(), pago.movement);
    this.store.data.update((data) => ({
      ...data,
      movements: [movimiento, ...data.movements.filter((item) => item.id !== movimiento.id)],
    }));
    this.store.invalidarListadoDeMovimientos();
    return pago.movement.id;
  }
}

function restarImportes({ amount, interest = 0, currency }: SolicitudDeAbono): string {
  const escala = 10 ** decimalsFor(currency);
  return String((Math.round(amount * escala) - Math.round(interest * escala)) / escala);
}

export interface SolicitudDeAbono {
  obligationId: string;
  date: string;
  amount: number;
  currency: string;
  accountId: string;
  interest?: number;
  note?: string;
  idempotencyKey?: string;
  capitalPrepayment?: CapitalPrepaymentSelectionBody;
  lateInterestQuote?: string;
  categoryId?: string;
  rate?: string;
  rateAsOf?: string;
}
