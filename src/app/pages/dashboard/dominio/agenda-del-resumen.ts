import { computed, inject } from '@angular/core';
import { CompromisosService } from '@core/compromisos';
import { CAPABILITIES } from '@core/state';
import { PresentadorDeCompromisos } from '@shared/compromisos';
import { DIAS_DE_AGENDA, visualesDelResumen } from './resumen-visuales';

export class AgendaDelResumen {
  private readonly caps = inject(CAPABILITIES);
  private readonly compromisos = inject(CompromisosService);
  private readonly presentador = inject(PresentadorDeCompromisos);

  readonly dias = DIAS_DE_AGENDA;

  readonly entradas = computed(() => {
    const conTarjetas = visualesDelResumen((permiso) => this.caps.allows(permiso)).tarjetas;
    const visibles = this.compromisos
      .proximos(this.dias)
      .filter((compromiso) => conTarjetas || !compromiso.tipo.endsWith('-tarjeta'));
    return this.presentador.presentarTodos(visibles);
  });
  readonly cargando = computed(() => this.compromisos.cargando());
  readonly fallo = computed(() => this.compromisos.fallo());

  solicitar(): void {
    this.compromisos.solicitar();
  }

  recargar(): void {
    this.compromisos.recargar();
  }
}
