import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Observable, catchError, from, of, switchMap, tap, throwError } from 'rxjs';
import { ApiWritesBus } from '@core/api/api-writes';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore } from '@core/state/store';
import {
  CABECERA_CIFRADO,
  CODIGO_LLAVE_VIEJA,
  CifradoService,
  RUTA_LLAVE_PUBLICA,
  TIPO_CIFRADO,
  esSobre,
} from './cifrado';

const BANDERA_CIFRADO = 'security.payloadEncryption';

const esConsultaPorPost = (url: string) => /\/search(\?|$)/.test(url);

export const esEscritura = (metodo: string, url = '') =>
  metodo !== 'GET' && metodo !== 'HEAD' && metodo !== 'OPTIONS' && !esConsultaPorPost(url);

export const escriturasInterceptor: HttpInterceptorFn = (req, next) => {
  const bus = inject(ApiWritesBus);
  return next(req).pipe(
    tap((evento) => {
      if (evento instanceof HttpResponse && esEscritura(req.method, req.url)) bus.notify();
    }),
  );
};

export const cifradoInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(RUNTIME_CONFIG);
  const store = inject(AppStore);
  const cifrado = inject(CifradoService);
  const aplica =
    !!config.apiBaseUrl &&
    req.url.startsWith(config.apiBaseUrl) &&
    !req.url.endsWith(RUTA_LLAVE_PUBLICA) &&
    (!store.featureFlagsLoaded() || store.featureFlags()[BANDERA_CIFRADO] === true);
  if (!aplica) return next(req);

  const enviar = (renovar: boolean): Observable<HttpEvent<unknown>> =>
    from(cifrado.preparar(req.body, renovar).catch(() => null)).pipe(
      switchMap((preparada) => {
        if (!preparada) {
          if (!store.featureFlagsLoaded()) return next(req);
          return throwError(
            () => new HttpErrorResponse({ status: 0, statusText: 'cifrado.no_disponible', url: req.url }),
          );
        }
        const { cabecera, cuerpo, llave } = preparada;
        const cifrada: HttpRequest<unknown> =
          cuerpo === null
            ? req.clone({ setHeaders: { [CABECERA_CIFRADO]: cabecera } })
            : req.clone({ body: cuerpo, setHeaders: { [CABECERA_CIFRADO]: cabecera, 'Content-Type': TIPO_CIFRADO } });
        return next(cifrada).pipe(
          switchMap((evento) => {
            if (!(evento instanceof HttpResponse)) return of(evento);
            const cuerpo = evento.body;
            if (cuerpo instanceof Blob && cuerpo.type.split(';', 1)[0] === TIPO_CIFRADO) {
              return from(
                cuerpo.text().then((texto) => {
                  const sobre: unknown = JSON.parse(texto);
                  if (!esSobre(sobre)) throw Error('La descarga protegida no tiene un formato válido.');
                  return cifrado.abrirArchivoJson(sobre, llave);
                }),
              ).pipe(
                switchMap((archivo) =>
                  of(evento.clone({ body: archivo, headers: evento.headers.set('Content-Type', archivo.type) })),
                ),
              );
            }
            return esSobre(cuerpo)
              ? from(cifrado.abrir(cuerpo, llave)).pipe(
                  switchMap((cuerpoAbierto) => of(evento.clone({ body: cuerpoAbierto }))),
                )
              : of(evento);
          }),
          catchError((error: unknown) => {
            if (!(error instanceof HttpErrorResponse)) return throwError(() => error);
            if (
              !renovar &&
              error.status === 409 &&
              (error.error as { code?: string } | null)?.code === CODIGO_LLAVE_VIEJA
            )
              return enviar(true);
            if (!esSobre(error.error)) return throwError(() => error);
            return from(cifrado.abrir(error.error, llave)).pipe(
              switchMap((detalle) =>
                throwError(
                  () =>
                    new HttpErrorResponse({
                      error: detalle,
                      headers: error.headers,
                      status: error.status,
                      statusText: error.statusText,
                      url: error.url ?? undefined,
                    }),
                ),
              ),
            );
          }),
        );
      }),
    );

  return enviar(false);
};

const RUTA_DE_ACCESO = '/api/v1/auth/';

export const sesionVencidaInterceptor: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);
  const config = inject(RUNTIME_CONFIG);
  return next(req).pipe(
    catchError((error: unknown) => {
      const propia = !!config.apiBaseUrl && req.url.startsWith(config.apiBaseUrl);
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        propia &&
        esEscritura(req.method, req.url) &&
        !req.url.includes(RUTA_DE_ACCESO)
      )
        void injector.get(RemoteBootstrap).pollSession();
      return throwError(() => error);
    }),
  );
};
