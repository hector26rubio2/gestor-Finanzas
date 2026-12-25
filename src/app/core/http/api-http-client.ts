import { HttpClient, HttpContext, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable, InjectionToken, Injector } from '@angular/core';
import { Observable, catchError, filter, from, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { API_ROUTES } from '@core/api/api-routes';
import { IR_AL_INICIO } from '@core/session/ir-al-inicio';
import { ColaDeEnvios } from '@core/pwa/cola-de-envios';
import { ConsultaOffline } from '@core/pwa/consulta-offline.service';
import { CABECERA_DE_ORGANIZACION, OrganizacionDeLaSesion } from './organizacion-de-la-sesion';

export interface ApiRequest<TBody = unknown> {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: TBody;
  params?: Readonly<Record<string, string | number | boolean | undefined>>;
  headers?: Readonly<Record<string, string>>;
  responseType?: 'blob';
}

export interface ApiTransport {
  request<TResponse, TBody = unknown>(request: ApiRequest<TBody>): Observable<TResponse>;
}

export const API_TRANSPORT = new InjectionToken<ApiTransport>('API_TRANSPORT');

export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  errors?: Readonly<Record<string, readonly string[]>>;
}

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly problem: ApiProblem,
  ) {
    super(problem.detail || problem.title || `La API respondió ${status}.`);
  }
}

export class GuardadoParaEnviar extends Error {}

export function erroresPorCampo(
  error: unknown,
  alias: Readonly<Record<string, string>> = {},
): Readonly<Record<string, string>> {
  const bruto = error instanceof ApiRequestError ? error.problem.errors : undefined;
  if (!bruto || typeof bruto !== 'object') return {};
  const resultado: Record<string, string> = {};
  for (const [clave, mensajes] of Object.entries(bruto)) {
    const mensaje = Array.isArray(mensajes) ? mensajes.find((texto) => typeof texto === 'string' && texto) : undefined;
    if (!mensaje) continue;
    const campo = nombreDeCampo(clave);
    resultado[alias[campo] ?? campo] ??= mensaje;
  }
  return resultado;
}

function nombreDeCampo(clave: string): string {
  const limpio = clave.replace(/^\$\.?/, '').replace(/\[\d+\]/g, '');
  return limpio.length === 0 ? limpio : limpio.charAt(0).toLowerCase() + limpio.slice(1);
}

const REQUEST_TIMEOUT_MS = 30_000;
const SIN_RESPUESTA_DEL_SERVIDOR = new Set([0, 408, 502, 503, 504]);

function isTimeoutCause(cause: unknown): boolean {
  return cause instanceof DOMException && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
}

@Injectable()
export class HttpApiTransport implements ApiTransport {
  private readonly http = inject(HttpClient);
  private readonly config = inject(RUNTIME_CONFIG);
  private readonly i18n = inject(I18nService);
  private readonly organizacion = inject(OrganizacionDeLaSesion);
  private readonly irAlInicio = inject(IR_AL_INICIO);
  private readonly consultaOffline = inject(ConsultaOffline);
  private readonly injector = inject(Injector);
  private csrfToken: string | null = null;
  private csrfInFlight: Observable<string> | null = null;

  request<TResponse, TBody = unknown>(request: ApiRequest<TBody>): Observable<TResponse> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(request.params ?? {})) {
      if (value !== undefined) params = params.set(key, String(value));
    }
    if (!this.config.apiBaseUrl)
      return throwError(() => new Error('Falta la dirección de la API en la configuración.'));

    const unsafe = request.method !== 'GET';
    const organizacion = this.organizacion.para(request.path);
    const version = this.organizacion.version;
    const vigente = () => !organizacion || version === this.organizacion.version;
    const sincronizacion = request.path === API_ROUTES.movementSync;
    const errorDeAlcance = () => new ApiRequestError(409, { code: 'authentication.session_changed' });
    if (
      sincronizacion &&
      (request.method !== 'POST' ||
        !organizacion ||
        request.headers?.[CABECERA_DE_ORGANIZACION] !== organizacion ||
        !/^[a-f0-9]{32}$/.test(request.headers?.['X-Finanzas-Session-Instance'] ?? ''))
    )
      return throwError(() => errorDeAlcance());
    const send = (csrfToken?: string) => {
      if (sincronizacion && !vigente()) return throwError(() => errorDeAlcance());
      let headers = new HttpHeaders({ Accept: 'application/json', ...request.headers });
      if (csrfToken) headers = headers.set('X-CSRF-Token', csrfToken);
      if (organizacion) headers = headers.set(CABECERA_DE_ORGANIZACION, organizacion);
      const options = {
        body: request.body,
        params,
        headers,
        context: new HttpContext(),
        withCredentials: true,
        timeout: REQUEST_TIMEOUT_MS,
      };
      const url = `${this.config.apiBaseUrl}${request.path}`;
      return request.responseType === 'blob'
        ? (this.http.request(request.method, url, { ...options, responseType: 'blob' }) as Observable<TResponse>)
        : this.http.request<TResponse>(request.method, url, options);
    };

    const response$ = unsafe
      ? this.csrf().pipe(
          switchMap((token) =>
            send(token).pipe(
              catchError((error: HttpErrorResponse) =>
                request.path !== API_ROUTES.logout && this.isStaleCsrf(error)
                  ? this.csrf(true).pipe(switchMap((renewed) => send(renewed)))
                  : throwError(() => error),
              ),
            ),
          ),
        )
      : send();

    return response$.pipe(
      filter(vigente),
      tap(() => {
        if (request.path === API_ROUTES.sessionOrganization && request.method === 'PUT')
          this.consultaOffline.invalidar();
      }),
      catchError((error: HttpErrorResponse | ApiRequestError) => {
        if (error instanceof ApiRequestError) return throwError(() => error);
        if (vigente() && (error.status === 401 || error.status === 403)) this.consultaOffline.invalidar();
        if (vigente() && organizacion && this.esDeOtraOrganizacion(error)) this.irAlInicio();
        return this.guardarSiNoHuboRespuesta(request, this.toRequestError(error));
      }),
    );
  }

  private guardarSiNoHuboRespuesta(request: ApiRequest, fallo: ApiRequestError): Observable<never> {
    if (!SIN_RESPUESTA_DEL_SERVIDOR.has(fallo.status)) return throwError(() => fallo);
    const cola = this.injector.get(ColaDeEnvios);
    if (!cola.admite(request)) return throwError(() => fallo);
    return from(cola.guardar(request)).pipe(
      catchError(() => throwError(() => fallo)),
      switchMap(() => throwError(() => new GuardadoParaEnviar(this.i18n.t('pwa.queue.saved')))),
    );
  }

  private esDeOtraOrganizacion(error: HttpErrorResponse): boolean {
    return error.status === 403 && (error.error as ApiProblem | null)?.code === 'organization.denied';
  }

  private toRequestError(error: HttpErrorResponse): ApiRequestError {
    if (error.status === 0 && isTimeoutCause(error.error)) {
      return new ApiRequestError(error.status, {
        code: 'transport.timeout',
        detail: this.i18n.t('errors.timeout'),
      });
    }
    if (error.status === 0)
      return new ApiRequestError(0, { code: 'transport.unreachable', detail: this.i18n.t('errors.unreachable') });
    const problem = (error.error ?? {}) as ApiProblem;
    const denied = error.status === 403 && (!problem.code || problem.code === 'authorization.denied');
    return new ApiRequestError(
      error.status,
      denied ? { ...problem, detail: this.i18n.t('errors.forbidden') } : problem,
    );
  }

  forgetCsrfToken(): void {
    this.csrfToken = null;
    this.csrfInFlight = null;
  }

  private csrf(renew = false): Observable<string> {
    if (renew) this.forgetCsrfToken();
    if (this.csrfToken) return of(this.csrfToken);
    if (this.csrfInFlight) return this.csrfInFlight;

    this.csrfInFlight = this.http
      .get<{ token: string }>(`${this.config.apiBaseUrl}${API_ROUTES.csrf}`, {
        withCredentials: true,
        timeout: REQUEST_TIMEOUT_MS,
      })
      .pipe(
        switchMap(({ token }) => {
          this.csrfToken = token;
          this.csrfInFlight = null;
          return of(token);
        }),
        catchError((error) => {
          this.csrfInFlight = null;
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
    return this.csrfInFlight;
  }

  private isStaleCsrf(error: HttpErrorResponse): boolean {
    return error.status === 403 && (error.error as ApiProblem | null)?.code === 'security.csrf_invalid';
  }
}
