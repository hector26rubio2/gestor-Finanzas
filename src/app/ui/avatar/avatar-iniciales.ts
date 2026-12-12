import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const COLORES = ['bg-accent text-primary', 'bg-muted text-foreground'] as const;

const TAMANOS = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-12 text-base' } as const;

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  const letras = partes.length === 1 ? [partes[0]] : [partes[0], partes[partes.length - 1]];
  return letras
    .map((parte) => [...parte][0])
    .join('')
    .toLocaleUpperCase();
}

export function indiceDeColor(nombre: string): number {
  let suma = 0;
  for (const caracter of nombre.trim().toLocaleLowerCase()) suma = (suma * 31 + caracter.charCodeAt(0)) % 9973;
  return suma % COLORES.length;
}

@Component({
  selector: 'fin-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'data-slot': 'avatar',
    class: 'inline-grid shrink-0 place-items-center rounded-full font-bold',
    '[class]': 'clase()',
  },
  template: `@if (foto(); as url) {
      <img
        class="size-full rounded-full object-cover"
        [src]="url"
        alt=""
        decoding="async"
        referrerpolicy="no-referrer"
      />
    } @else {
      <span aria-hidden="true">{{ texto() }}</span>
    }`,
})
export class AvatarInicialesComponent {
  readonly nombre = input.required<string>();
  readonly foto = input<string | undefined>(undefined);
  readonly tamano = input<keyof typeof TAMANOS>('md');
  readonly texto = computed(() => iniciales(this.nombre()));
  readonly clase = computed(
    () =>
      `${COLORES[indiceDeColor(this.nombre())]} ${TAMANOS[this.tamano()]} inline-grid shrink-0 place-items-center rounded-full font-bold`,
  );
}
