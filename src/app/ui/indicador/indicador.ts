import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent, IconName } from '@ui/icon/icon';
import { rutasDeMinigrafica } from './minigrafica';

export type TonoDeIndicador = 'acento' | 'exito' | 'peligro' | 'aviso';

const PASTILLA: Readonly<Record<TonoDeIndicador, string>> = {
  acento: 'bg-accent text-primary',
  exito: 'bg-success-soft text-success',
  peligro: 'bg-danger-soft text-destructive',
  aviso: 'bg-warning-soft text-warning',
};

const FONDO: Readonly<Record<TonoDeIndicador, string>> = {
  acento: 'bg-accent',
  exito: 'bg-success-soft',
  peligro: 'bg-danger-soft',
  aviso: 'bg-warning-soft',
};

const TRAZO: Readonly<Record<TonoDeIndicador, string>> = {
  acento: 'text-primary',
  exito: 'text-success',
  peligro: 'text-destructive',
  aviso: 'text-warning',
};

const ANCHO_DE_MINIGRAFICA = 120;
const ALTO_DE_MINIGRAFICA = 44;

@Component({
  selector: 'fin-indicador',
  imports: [HlmTooltip, IconComponent],
  styles: `
    :host([data-compacto]) {
      position: relative;
      overflow: hidden;
    }

    :host([data-compacto]) > div {
      gap: 0.25rem;
    }

    :host([data-compacto]) :is([data-slot='etiqueta-del-indicador'], [data-slot='variacion-del-indicador']) {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    :host([data-compacto]) [data-slot='cifra-del-indicador'] {
      white-space: normal;
      overflow-wrap: anywhere;
      text-overflow: clip;
      font-size: 0.9375rem;
    }

    :host([data-compacto]):has([data-slot='minigrafica']) {
      padding-bottom: 1.275rem;
    }

    :host([data-compacto]) [data-slot='minigrafica'] {
      display: block;
      position: absolute;
      inset: auto 0 0;
      width: 100%;
      height: 1rem;
      pointer-events: none;
    }

    @container (width < 17rem) {
      :host([data-disposicion='horizontal']:not([data-compacto])) > div:has([data-slot='minigrafica']) {
        flex-wrap: wrap;
      }

      :host([data-disposicion='horizontal']:not([data-compacto])) [data-slot='minigrafica'] {
        display: block;
        width: 100%;
        height: 2rem;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'data-slot': 'indicador',
    '[attr.data-disposicion]': 'disposicion()',
    '[attr.data-compacto]': 'compacto() ? "" : null',
    '[class]': 'aspecto()',
  },
  template: `
    <div
      class="flex min-w-0 gap-3"
      [class.flex-col]="compacto() || disposicion() === 'apilada'"
      [class.items-center]="!compacto() && disposicion() === 'horizontal'"
    >
      @if (compacto()) {
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="grid size-6 shrink-0 place-items-center rounded-lg" [class]="pastilla()">
            <fin-icon [name]="icono()" class="[--icon-size:14px]" />
          </span>
          <span
            data-slot="etiqueta-del-indicador"
            class="min-w-0 text-xs"
            [class.text-foreground]="disposicion() === 'apilada'"
            [class.text-muted-foreground]="disposicion() !== 'apilada'"
            >{{ etiqueta() }}</span
          >
        </div>
      } @else if (disposicion() === 'apilada') {
        <div class="flex min-w-0 items-center gap-2">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-card/70" [class]="trazo()">
            <fin-icon [name]="icono()" class="[--icon-size:16px]" />
          </span>
          <span class="min-w-0 truncate text-xs font-semibold">{{ etiqueta() }}</span>
        </div>
      } @else {
        <span class="grid size-11 shrink-0 place-items-center rounded-xl" [class]="pastilla()">
          <fin-icon [name]="icono()" class="[--icon-size:22px]" />
        </span>
      }
      <div class="min-w-0 flex-1">
        @if (!compacto() && disposicion() === 'horizontal') {
          <p data-slot="etiqueta-del-indicador" class="truncate text-xs text-muted-foreground">{{ etiqueta() }}</p>
        }
        <p
          data-slot="cifra-del-indicador"
          class="truncate text-base leading-tight font-bold whitespace-nowrap tabular-nums @[14rem]:text-lg"
          [hlmTooltip]="valor()"
        >
          {{ valor() }}
        </p>
        @if (variacion() !== null) {
          <p
            data-slot="variacion-del-indicador"
            class="mt-0.5 truncate text-xs font-semibold"
            [class.text-success]="mejora()"
            [class.text-destructive]="empeora()"
            [class.text-muted-foreground]="!mejora() && !empeora()"
          >
            <span aria-hidden="true">{{ flecha() }}</span> {{ variacionTexto() }}
            <span class="font-normal text-muted-foreground">{{ comparacion() }}</span>
          </p>
        }
        @if (pista()) {
          <p
            data-slot="pista-del-indicador"
            class="mt-0.5 line-clamp-2 text-xs"
            [class.text-foreground]="disposicion() === 'apilada'"
            [class.text-muted-foreground]="disposicion() !== 'apilada'"
            [hlmTooltip]="pista()"
          >
            {{ pista() }}
          </p>
        }
      </div>
      @if (rutas(); as dibujo) {
        <svg
          data-slot="minigrafica"
          class="hidden h-10 w-16 shrink-0 @[17rem]:block"
          [class]="trazo()"
          [attr.viewBox]="'0 0 ' + ancho + ' ' + alto"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path [attr.d]="dibujo.area" fill="currentColor" fill-opacity="0.12" />
          <path
            [attr.d]="dibujo.linea"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>
      }
    </div>
  `,
})
export class IndicadorComponent {
  readonly i18n = inject(I18nService);
  readonly compacto = input(false, { transform: booleanAttribute });
  readonly etiqueta = input.required<string>();
  readonly valor = input.required<string>();
  readonly icono = input.required<IconName>();
  readonly tono = input<TonoDeIndicador>('acento');
  readonly serie = input<readonly number[]>([]);
  readonly pista = input('');
  readonly disposicion = input<'horizontal' | 'apilada'>('horizontal');
  readonly variacion = input<number | null>(null);
  readonly subirEsBueno = input(true);
  readonly comparacion = input('');
  readonly ancho = ANCHO_DE_MINIGRAFICA;
  readonly alto = ALTO_DE_MINIGRAFICA;

  readonly pastilla = computed(() => PASTILLA[this.tono()]);
  readonly aspecto = computed(() => {
    const base = 'block min-w-0 rounded-card text-foreground @container ' + (this.compacto() ? 'px-2.5 py-2' : 'p-3.5');
    return this.disposicion() === 'apilada'
      ? `${base} ${FONDO[this.tono()]}`
      : `${base} border border-border bg-card shadow-card`;
  });
  readonly trazo = computed(() => TRAZO[this.tono()]);
  readonly rutas = computed(() => rutasDeMinigrafica(this.serie(), this.ancho, this.alto));
  readonly mejora = computed(() => {
    const valor = this.variacion();
    return valor !== null && valor !== 0 && valor > 0 === this.subirEsBueno();
  });
  readonly empeora = computed(() => {
    const valor = this.variacion();
    return valor !== null && valor !== 0 && !(valor > 0 === this.subirEsBueno());
  });
  readonly flecha = computed(() => {
    const valor = this.variacion();
    if (valor === null || valor === 0) return '▬';
    return valor > 0 ? '▲' : '▼';
  });
  readonly variacionTexto = computed(() => {
    const valor = this.variacion();
    if (valor === null) return '';
    const magnitud = Math.abs(valor);
    return `${magnitud.toFixed(magnitud >= 10 ? 0 : 1)} %`;
  });
}
