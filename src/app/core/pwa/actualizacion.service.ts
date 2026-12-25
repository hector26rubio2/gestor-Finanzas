import {
  DestroyRef,
  EnvironmentInjector,
  Injectable,
  InjectionToken,
  createEnvironmentInjector,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter, fromEvent, merge, mergeMap, timer } from 'rxjs';

const MEDIA_HORA = 30 * 60_000;

export const RECARGAR_PAGINA = new InjectionToken<() => void>('RECARGAR_PAGINA', {
  providedIn: 'root',
  factory: () => () => window.location.reload(),
});

export const BUSCAR_VERSION = new InjectionToken<() => Promise<boolean>>('BUSCAR_VERSION', {
  providedIn: 'root',
  factory: () => {
    const inyector = inject(EnvironmentInjector);
    const instanciaSinBusquedasColgadas = () => createEnvironmentInjector([SwUpdate], inyector).get(SwUpdate);
    return () => instanciaSinBusquedasColgadas().checkForUpdate();
  },
});

@Injectable({ providedIn: 'root' })
export class ActualizacionPwa {
  private readonly sw = inject(SwUpdate);
  private readonly recargar = inject(RECARGAR_PAGINA);
  private readonly buscar = inject(BUSCAR_VERSION);
  private readonly destroyRef = inject(DestroyRef);
  private iniciado = false;

  readonly versionNueva = signal(false);
  readonly falloDeInstalacion = signal(false);

  iniciar(): void {
    if (this.iniciado || !this.sw.isEnabled) return;
    this.iniciado = true;
    this.sw.versionUpdates.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((evento) => {
      if (evento.type === 'VERSION_READY') {
        this.falloDeInstalacion.set(false);
        this.versionNueva.set(true);
      } else if (evento.type === 'VERSION_INSTALLATION_FAILED') {
        this.versionNueva.set(false);
        this.falloDeInstalacion.set(true);
      }
    });
    this.sw.unrecoverable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.recargar());
    this.buscarVersionNueva();
  }

  async actualizar(): Promise<void> {
    try {
      await this.sw.activateUpdate();
    } catch {
      this.falloDeInstalacion.set(true);
    }
    this.recargar();
  }

  descartarFallo(): void {
    this.falloDeInstalacion.set(false);
  }

  private buscarVersionNueva(): void {
    merge(
      timer(0, MEDIA_HORA),
      fromEvent(document, 'visibilitychange').pipe(filter(() => document.visibilityState === 'visible')),
      fromEvent(window, 'online'),
    )
      .pipe(
        mergeMap(() => this.buscar().catch(() => false)),
        filter(Boolean),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.versionNueva.set(true));
  }
}
