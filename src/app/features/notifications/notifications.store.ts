import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { NotificationsApi } from '@core/api';
import { I18nService } from '@core/i18n';
import { toViewNotification } from '@core/modelo';
import { AppStore, crearRecursoRemoto } from '@core/state';

@Injectable({ providedIn: 'root' })
export class NotificationsStore {
  private readonly api = inject(NotificationsApi);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);

  readonly contexto = computed(() => [this.store.user()?.id, this.store.organization()?.id].join('|'));
  // Una lectura anterior al PUT no debe borrar un estado confirmado por el servidor.
  private readonly confirmadas = signal<{
    contexto: string;
    estados: ReadonlyMap<string, string | null>;
  }>({ contexto: '', estados: new Map() });

  private readonly recurso = crearRecursoRemoto({
    cargar: () => {
      const contexto = this.contexto();
      const confirmadasAlPedir = this.confirmadas();
      return this.api.notifications().pipe(
        tap((avisos) => {
          if (confirmadasAlPedir.contexto !== contexto || this.confirmadas() !== confirmadasAlPedir) return;
          const estados = new Map(confirmadasAlPedir.estados);
          for (const aviso of avisos) {
            if (estados.has(aviso.id) && Boolean(aviso.readAt) === Boolean(estados.get(aviso.id)))
              estados.delete(aviso.id);
          }
          if (estados.size !== confirmadasAlPedir.estados.size) this.confirmadas.set({ contexto, estados });
        }),
      );
    },
    dependencia: () => this.store.sinLeerDelArranque(),
  });

  readonly estado = this.recurso.estado;
  readonly cargando = computed(
    () => this.recurso.estado() === 'cargando' || this.recurso.estado() === 'inactivo' || this.recurso.refrescando(),
  );
  readonly fallo = computed(() => this.recurso.estado() === 'error');
  readonly items = computed(() => {
    const confirmadas = this.confirmadas();
    const estados = confirmadas.contexto === this.contexto() ? confirmadas.estados : null;
    return (this.recurso.valor() ?? this.store.avisosRecientes()).map((aviso) =>
      toViewNotification(
        this.i18n,
        estados?.has(aviso.id) ? { ...aviso, readAt: estados.get(aviso.id) ?? null } : aviso,
      ),
    );
  });

  solicitar(destruccion?: DestroyRef): void {
    this.recurso.solicitar(destruccion);
  }

  soltar(destruccion?: DestroyRef): void {
    this.recurso.soltar(destruccion);
  }

  marcarLeidas(ids: ReadonlySet<string>): void {
    const leidaEn = new Date().toISOString();
    this.store.sinLeerMarcadas.update((marcadas) => new Set([...marcadas, ...ids]));
    this.registrarEstado(ids, leidaEn);
  }

  marcarNoLeida(id: string): void {
    if (this.store.sinLeerMarcadas().has(id)) {
      this.store.sinLeerMarcadas.update((marcadas) => new Set([...marcadas].filter((marcada) => marcada !== id)));
    } else {
      this.store.sinLeerDelArranque.update((total) => total + 1);
    }
    this.registrarEstado([id], null);
  }

  private registrarEstado(ids: Iterable<string>, leidaEn: string | null): void {
    const contexto = this.contexto();
    const confirmadas = new Set(ids);
    this.confirmadas.update((actual) => {
      const estados = new Map(actual.contexto === contexto ? actual.estados : []);
      for (const id of confirmadas) estados.set(id, leidaEn);
      return { contexto, estados };
    });
    // El resumen del arranque también alimenta la bandeja si falla una recarga posterior.
    this.store.avisosRecientes.update((avisos) =>
      avisos.map((aviso) => (confirmadas.has(aviso.id) ? { ...aviso, readAt: leidaEn } : aviso)),
    );
  }

  recargar(): void {
    this.recurso.recargar();
  }
}
