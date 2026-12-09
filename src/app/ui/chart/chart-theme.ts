import { DestroyRef, Injectable, inject, signal } from '@angular/core';

export interface ChartPalette {
  accent: string;
  danger: string;
  warn: string;
  success: string;
  text: string;
  muted: string;
  line: string;
  surface: string;
  categorical: readonly string[];
}

const leer = (estilo: CSSStyleDeclaration, nombre: string, respaldo: string) =>
  estilo.getPropertyValue(nombre).trim() || respaldo;

@Injectable({ providedIn: 'root' })
export class ChartThemeService {
  private readonly interna = signal<ChartPalette>(this.medir());
  readonly palette = this.interna.asReadonly();

  constructor() {
    const destroyRef = inject(DestroyRef);
    if (typeof document === 'undefined') return;
    const actualizar = () => this.interna.set(this.medir());
    const observer = new MutationObserver(actualizar);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style', 'data-density'],
    });
    const consulta = window.matchMedia?.('(prefers-color-scheme: dark)');
    consulta?.addEventListener('change', actualizar);
    destroyRef.onDestroy(() => {
      observer.disconnect();
      consulta?.removeEventListener('change', actualizar);
    });
  }

  private medir(): ChartPalette {
    if (typeof document === 'undefined' || typeof getComputedStyle !== 'function')
      return {
        accent: '#115e59',
        danger: '#e11d48',
        warn: '#d97706',
        success: '#157236',
        text: '#1a1f1e',
        muted: '#64748b',
        line: '#e4e7ec',
        surface: '#ffffff',
        categorical: ['#115e59', '#b45309', '#4d6f7a', '#9a3412', '#5f6f3a', '#64748b'],
      };
    const estilo = getComputedStyle(document.documentElement);
    const accent = leer(estilo, '--accent', '#115e59');
    const danger = leer(estilo, '--danger', '#e11d48');
    const warn = leer(estilo, '--warning', '#d97706');
    const success = leer(estilo, '--success', '#157236');
    return {
      accent,
      danger,
      warn,
      success,
      text: leer(estilo, '--text', '#1a1f1e'),
      muted: leer(estilo, '--muted', '#64748b'),
      line: leer(estilo, '--line', '#e4e7ec'),
      surface: leer(estilo, '--surface', '#ffffff'),
      categorical: [accent, '#b45309', '#4d6f7a', '#9a3412', '#5f6f3a', '#64748b'],
    };
  }
}
