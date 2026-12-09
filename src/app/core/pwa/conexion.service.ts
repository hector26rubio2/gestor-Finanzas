import { DestroyRef, Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Conexion {
  readonly enLinea = signal(true);
  private iniciado = false;
  private readonly destroyRef = inject(DestroyRef);

  iniciar(): void {
    if (this.iniciado) return;
    this.iniciado = true;
    this.enLinea.set(window.navigator.onLine);
    const conectar = () => this.enLinea.set(true);
    const desconectar = () => this.enLinea.set(false);
    window.addEventListener('online', conectar);
    window.addEventListener('offline', desconectar);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('online', conectar);
      window.removeEventListener('offline', desconectar);
    });
  }
}
