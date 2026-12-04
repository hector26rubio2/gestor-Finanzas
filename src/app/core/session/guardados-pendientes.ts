import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class GuardadosPendientes {
  private readonly guardados = new Set<() => Promise<unknown>>();

  registrar(guardar: () => Promise<unknown>): void {
    this.guardados.add(guardar);
  }

  async terminar(): Promise<void> {
    await Promise.allSettled([...this.guardados].map((guardar) => guardar()));
  }
}
