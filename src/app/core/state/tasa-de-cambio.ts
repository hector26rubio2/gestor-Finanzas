import { computed, inject, Injectable, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, map, Observable, of, Subject, switchMap } from 'rxjs';
import { type ApiExchangeRate, ExchangeRatesApi, type ParDeTasa } from '@core/api/exchange-rates.api';
import { ApiRequestError } from '@core/http/api-http-client';
import { P } from '@core/session/permissions';
import { CAPABILITIES } from './store';

export type ConsultaDeTasa =
  | { readonly fase: 'inactiva' }
  | { readonly fase: 'cargando'; readonly par: ParDeTasa }
  | { readonly fase: 'lista'; readonly par: ParDeTasa; readonly tasa: ApiExchangeRate }
  | { readonly fase: 'sinDato'; readonly par: ParDeTasa; readonly clave: string };

export interface CampoDeTasa {
  readonly exchangeRate: number | null;
  readonly exchangeRateExact?: string;
  readonly exchangeRatePrefilled?: boolean;
}

const PERMISOS_DE_CORRECCION = [
  P.movimientos.crear,
  P.movimientos.editar,
  P.patrimonio.inversiones.crear,
  P.patrimonio.inversiones.editar,
];
const PERMISOS_DE_CONSULTA = [P.sesion.monedas.listar, ...PERMISOS_DE_CORRECCION];

const MENSAJE_POR_CODIGO: Readonly<Record<string, string>> = {
  'exchange_rate.date_unsupported': 'form.exchangeRate.error.dateUnsupported',
  'exchange_rate.currency_unsupported': 'form.exchangeRate.error.currencyUnsupported',
  'exchange_rate.provider_unavailable': 'form.exchangeRate.error.providerUnavailable',
  'exchange_rate.provider_disabled': 'form.exchangeRate.error.providerDisabled',
  'money.invalid_exchange_rate': 'form.exchangeRate.error.invalidRate',
  'money.invalid_currency': 'form.exchangeRate.error.invalidCurrency',
};

function claveDelError(error: unknown, porDefecto: string): string {
  const codigo = error instanceof ApiRequestError ? error.problem.code : undefined;
  return MENSAJE_POR_CODIGO[codigo ?? ''] ?? porDefecto;
}

const mismoPar = (a: ParDeTasa, b: ParDeTasa): boolean => a.from === b.from && a.to === b.to && a.date === b.date;

const esDeLaPersona = (campo: CampoDeTasa): boolean =>
  !!campo.exchangeRate && !(campo.exchangeRatePrefilled && Number(campo.exchangeRateExact) === campo.exchangeRate);

export function precargaDeTasa(campo: CampoDeTasa, consulta: ConsultaDeTasa): CampoDeTasa | null {
  if (consulta.fase === 'inactiva' || esDeLaPersona(campo)) return null;
  if (consulta.fase !== 'lista')
    return { exchangeRate: null, exchangeRateExact: undefined, exchangeRatePrefilled: false };
  return {
    exchangeRate: Number(consulta.tasa.rate),
    exchangeRateExact: consulta.tasa.rate,
    exchangeRatePrefilled: true,
  };
}

@Injectable()
export class TasaDeCambio {
  private readonly injector = inject(Injector);
  private readonly capacidades = inject(CAPABILITIES);
  private readonly pedidos = new Subject<ParDeTasa | null>();
  readonly consulta = signal<ConsultaDeTasa>({ fase: 'inactiva' });
  readonly guardando = signal(false);
  readonly errorAlGuardar = signal<string | null>(null);
  readonly puedeCorregir = computed(() => this.permiteAlguno(PERMISOS_DE_CORRECCION));

  constructor() {
    this.pedidos
      .pipe(
        switchMap((par) => this.respuestaDe(par)),
        takeUntilDestroyed(),
      )
      .subscribe((consulta) => this.consulta.set(consulta));
  }

  consultar(par: ParDeTasa | null): void {
    const actual = this.consulta();
    if (par && actual.fase !== 'inactiva' && mismoPar(actual.par, par)) return;
    this.errorAlGuardar.set(null);
    this.consulta.set(par ? { fase: 'cargando', par } : { fase: 'inactiva' });
    this.pedidos.next(par);
  }

  async corregir(rate: string): Promise<ApiExchangeRate | null> {
    const actual = this.consulta();
    if (actual.fase === 'inactiva' || actual.fase === 'cargando' || !this.puedeCorregir()) return null;
    const { par } = actual;
    const sigueVigente = () => {
      const ahora = this.consulta();
      return ahora.fase !== 'inactiva' && mismoPar(ahora.par, par);
    };
    this.guardando.set(true);
    this.errorAlGuardar.set(null);
    try {
      const tasa = await firstValueFrom(this.api().setExchangeRate({ ...par, rate }));
      if (!sigueVigente()) return null;
      this.consulta.set({ fase: 'lista', par, tasa });
      return tasa;
    } catch (error) {
      if (sigueVigente()) this.errorAlGuardar.set(claveDelError(error, 'form.exchangeRate.error.saveFailed'));
      return null;
    } finally {
      this.guardando.set(false);
    }
  }

  private respuestaDe(par: ParDeTasa | null): Observable<ConsultaDeTasa> {
    if (!par) return of<ConsultaDeTasa>({ fase: 'inactiva' });
    if (!this.permiteAlguno(PERMISOS_DE_CONSULTA))
      return of<ConsultaDeTasa>({ fase: 'sinDato', par, clave: 'form.exchangeRate.error.unavailable' });
    return this.api()
      .exchangeRate(par)
      .pipe(
        map((tasa): ConsultaDeTasa => ({ fase: 'lista', par, tasa })),
        catchError((error: unknown) =>
          of<ConsultaDeTasa>({
            fase: 'sinDato',
            par,
            clave: claveDelError(error, 'form.exchangeRate.error.unavailable'),
          }),
        ),
      );
  }

  private api(): ExchangeRatesApi {
    return this.injector.get(ExchangeRatesApi);
  }

  private permiteAlguno(permisos: readonly string[]): boolean {
    return permisos.some((permiso) => this.capacidades.allows(permiso));
  }
}
