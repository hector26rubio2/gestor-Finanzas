import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_TRANSPORT, type ApiRequest, ApiRequestError } from '@core/http/api-http-client';
import { OrganizacionDeLaSesion } from '@core/http/organizacion-de-la-sesion';
import { I18nService } from '@core/i18n/i18n.service';
import { AppStore } from '@core/state/store';
import { type EnvioPendiente, RepositorioDeEnvios } from './repositorio-de-envios';

const API = '/api/v1';
const SINCRONIZACION = '/api/v1/sync';
const OPERACION_CON_CLAVE =
  /^\/api\/v1\/(movements|loans|recurrences\/registration|operations\/(transfers|card-payments|cash-advances|shared-purchases)|obligations\/[0-9a-f-]{36}\/payments)$/;
const ESPERA_INICIAL_MS = 5_000;
const ESPERA_MAXIMA_MS = 300_000;
const ERRORES_DE_SESION = new Set(['authentication.session_changed', 'organization.denied', 'security.csrf_invalid']);

type Desenlace = 'enviado' | 'rechazado' | 'despues' | 'detener';

@Injectable({ providedIn: 'root' })
export class ColaDeEnvios {
  private readonly injector = inject(Injector);
  private readonly store = inject(AppStore);
  private readonly organizacion = inject(OrganizacionDeLaSesion);
  private readonly i18n = inject(I18nService);
  private readonly repositorio = inject(RepositorioDeEnvios);
  private readonly todos = signal<readonly EnvioPendiente[]>([]);
  private espera = ESPERA_INICIAL_MS;
  private temporizador?: ReturnType<typeof setTimeout>;
  readonly enviando = signal(false);
  readonly confirmados = signal(0);
  readonly envios = computed(() => {
    const usuario = this.store.user()?.id;
    const organizacion = this.store.organization()?.id;
    return this.todos().filter((envio) => envio.usuario === usuario && envio.organizacion === organizacion);
  });

  admite({ method, path, body }: ApiRequest): boolean {
    return (
      method === 'POST' &&
      OPERACION_CON_CLAVE.test(path) &&
      claveDe(body) !== null &&
      !!this.store.user() &&
      !!this.organizacion.actual
    );
  }

  async guardar({ path, body }: ApiRequest): Promise<void> {
    await this.repositorio.guardar({
      id: claveDe(body)!,
      usuario: this.store.user()!.id,
      organizacion: this.organizacion.actual!,
      ruta: path,
      cuerpo: body,
      creado: Date.now(),
    });
    await this.refrescar();
    this.programar();
  }

  async enviar(): Promise<void> {
    clearTimeout(this.temporizador);
    if (this.enviando()) return;
    if (!this.lista()) {
      this.programar();
      return;
    }
    this.enviando.set(true);
    let confirmados = 0;
    try {
      await enUnaSolaPestana(async () => {
        await this.refrescar();
        for (const envio of this.envios().filter((e) => !e.rechazo)) {
          if (!this.lista()) break;
          const desenlace = await this.intentar(envio);
          if (desenlace === 'enviado') confirmados++;
          if (desenlace === 'detener') break;
        }
      });
      await this.refrescar();
    } catch {
      this.espera = ESPERA_MAXIMA_MS;
    } finally {
      this.enviando.set(false);
    }
    if (confirmados > 0) {
      this.espera = ESPERA_INICIAL_MS;
      this.confirmados.update((total) => total + confirmados);
      this.store.toast.set(this.i18n.t('pwa.queue.sent', { count: confirmados }));
    }
    this.programar();
  }

  async reintentar(envio: EnvioPendiente): Promise<void> {
    await this.repositorio.guardar({ ...envio, rechazo: undefined });
    await this.enviar();
  }

  async descartar(envio: EnvioPendiente): Promise<void> {
    await this.repositorio.borrar(envio.id);
    await this.refrescar();
  }

  private async intentar(envio: EnvioPendiente): Promise<Desenlace> {
    try {
      await firstValueFrom(
        this.injector
          .get(API_TRANSPORT)
          .request({ method: 'POST', path: envio.ruta.replace(API, SINCRONIZACION), body: envio.cuerpo }),
      );
    } catch (error) {
      const desenlace = desenlaceDe(error);
      if (desenlace === 'rechazado')
        await this.repositorio.guardar({ ...envio, rechazo: error instanceof Error ? error.message : String(error) });
      return desenlace;
    }
    await this.repositorio.borrar(envio.id);
    return 'enviado';
  }

  private lista(): boolean {
    return navigator.onLine !== false && this.store.remoteState() === 'ready' && !!this.store.user();
  }

  private async refrescar(): Promise<void> {
    this.todos.set(await this.repositorio.listar());
  }

  private programar(): void {
    clearTimeout(this.temporizador);
    if (!this.envios().some((envio) => !envio.rechazo)) return;
    this.temporizador = setTimeout(() => void this.enviar(), this.espera);
    this.espera = Math.min(this.espera * 2, ESPERA_MAXIMA_MS);
  }
}

export function claveDe(cuerpo: unknown): string | null {
  const { idempotencyKey, movement, purchase } = (cuerpo ?? {}) as Record<string, unknown>;
  if (typeof idempotencyKey === 'string' && idempotencyKey) return idempotencyKey;
  const interno = movement ?? purchase;
  return interno && typeof interno === 'object' ? claveDe(interno) : null;
}

function desenlaceDe(error: unknown): Desenlace {
  if (!(error instanceof ApiRequestError)) return 'detener';
  if (error.status === 0 || error.status === 401 || error.status === 429) return 'detener';
  if (ERRORES_DE_SESION.has(error.problem.code ?? '')) return 'detener';
  return error.status === 408 || error.status >= 500 ? 'despues' : 'rechazado';
}

async function enUnaSolaPestana(trabajo: () => Promise<void>): Promise<void> {
  if (!navigator.locks) return trabajo();
  await navigator.locks.request('finanzas.envios', { ifAvailable: true }, (turno) => (turno ? trabajo() : undefined));
}
