import { Component, computed, inject } from '@angular/core';
import { HlmSkeleton } from '@spartan-ng/helm/skeleton';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-cifras-de-personas',
  imports: [HlmSkeleton, ZonaDeCargaComponent],
  host: { class: 'block min-w-0', 'data-slot': 'resumen-de-personas' },
  template: `
    <fin-zona-de-carga
      [cargando]="fachada.cargandoOActualizando()"
      [hayDatos]="fachada.posicionesListas() || fachada.cargandoOActualizando()"
    >
      <dl
        class="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4 min-[900px]:gap-0 min-[900px]:rounded-card min-[900px]:bg-card min-[900px]:p-1 min-[900px]:shadow-card"
        [attr.aria-label]="fachada.i18n.t('people.overview.title')"
      >
        @for (cifra of cifras(); track cifra.etiqueta; let dependeDelDato = $last) {
          <div
            class="@container min-w-0 rounded-card px-4 py-3 shadow-card min-[900px]:bg-transparent min-[900px]:shadow-none"
            [class]="cifra.fondo"
          >
            <dt class="text-sm text-foreground">{{ cifra.etiqueta }}</dt>
            <dd
              class="text-[clamp(1rem,11cqi,1.5rem)] leading-snug font-bold tabular-nums wrap-anywhere"
              [class]="cifra.tono"
            >
              @if (fachada.posicionesListas()) {
                {{ cifra.valor }}
              } @else {
                <span hlmSkeleton class="block h-[1lh] w-3/4"></span>
              }
            </dd>
            <dd class="text-xs text-foreground">
              @if (fachada.posicionesListas() || !dependeDelDato) {
                {{ cifra.pista }}
              } @else {
                <span hlmSkeleton class="block h-[2lh] w-3/4 min-[600px]:h-[1lh]"></span>
              }
            </dd>
          </div>
        }
      </dl>
    </fin-zona-de-carga>
  `,
})
export class CifrasDePersonasComponent {
  protected readonly fachada = inject(PeopleFachada);
  protected readonly cifras = computed(() => {
    const f = this.fachada;
    const t = (clave: string, datos?: Record<string, string | number>) => f.i18n.t(clave, datos);
    const verDeudas = f.puedeVerDeudas();
    const verObligaciones = f.puedeVerObligaciones();
    const neto = f.neto();
    const lento = f.slowestPayer();
    return [
      ...(verDeudas
        ? [
            {
              etiqueta: t('people.kpi.owed.label'),
              valor: f.conSigno(f.peopleOwed()),
              pista: t('people.kpi.owed.hint'),
              tono: 'text-success',
              fondo: 'bg-success-soft',
            },
          ]
        : []),
      ...(verObligaciones
        ? [
            {
              etiqueta: t('people.kpi.owing.label'),
              valor: f.conSigno(-f.peopleOwing()),
              pista: t('people.kpi.owing.hint'),
              tono: 'text-destructive',
              fondo: 'bg-danger-soft',
            },
          ]
        : []),
      ...(verDeudas && verObligaciones
        ? [
            {
              etiqueta: t('people.summary.net'),
              valor: f.conSigno(neto),
              pista: `${t('people.kpi.count.hint')}: ${f.cantidadDePersonas()}`,
              tono: neto < 0 ? 'text-destructive' : 'text-success',
              fondo: 'bg-card',
            },
          ]
        : []),
      {
        etiqueta: t('people.kpi.slowest.label'),
        valor: lento.name,
        pista: t(lento.hintKey, { days: lento.days }),
        tono: '',
        fondo: 'bg-card',
      },
    ];
  });
}
