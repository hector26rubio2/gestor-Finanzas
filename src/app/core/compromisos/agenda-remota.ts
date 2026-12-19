import { Injectable, Injector, inject } from '@angular/core';
import { type ApiProjectedOccurrence, type ApiRecurrence, RecurrencesApi } from '@core/api';
import { ApiWritesBus } from '@core/api/api-writes';
import { AppStore } from '@core/state';
import { Observable, defer, finalize, shareReplay, tap } from 'rxjs';

// Comparte solo lecturas en curso. Una recarga posterior vuelve a la API, y
// cambiar de sesión, organización o versión de escritura separa las peticiones.
function compartirEnCurso<T>() {
  const enCurso = new Map<string, Observable<T>>();
  return (clave: string, cargar: () => Observable<T>): Observable<T> =>
    defer(() => {
      const existente = enCurso.get(clave);
      if (existente) return existente;
      const liberar = () => {
        if (enCurso.get(clave) === peticion) enCurso.delete(clave);
      };
      const peticion: Observable<T> = defer(cargar).pipe(
        tap({ complete: liberar, error: liberar }),
        finalize(liberar),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
      enCurso.set(clave, peticion);
      return peticion;
    });
}

@Injectable({ providedIn: 'root' })
export class AgendaRemota {
  private readonly injector = inject(Injector);
  private readonly store = inject(AppStore);
  private readonly escrituras = inject(ApiWritesBus);
  private readonly leerProyeccion = compartirEnCurso<readonly ApiProjectedOccurrence[]>();
  private readonly leerRecurrentes = compartirEnCurso<readonly ApiRecurrence[]>();

  proyeccion(desde: string, hasta: string) {
    return defer(() =>
      this.leerProyeccion(this.clave(desde, hasta), () =>
        this.injector.get(RecurrencesApi).projectedCalendar(desde, hasta),
      ),
    );
  }

  recurrentes() {
    return defer(() =>
      this.leerRecurrentes(this.clave('activos'), () => this.injector.get(RecurrencesApi).recurrences()),
    );
  }

  inactivos() {
    return defer(() =>
      this.leerRecurrentes(this.clave('inactivos'), () => this.injector.get(RecurrencesApi).inactiveRecurrences()),
    );
  }

  private clave(...partes: string[]): string {
    return JSON.stringify([this.store.user()?.id, this.store.organization()?.id, this.escrituras.version(), ...partes]);
  }
}
