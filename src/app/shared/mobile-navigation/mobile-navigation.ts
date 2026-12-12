import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from '@core/i18n';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { IconComponent } from '@ui/icon';
import { composicionBarraMovil } from './composicion-barra-movil';

@Component({
  selector: 'fin-mobile-navigation',
  imports: [RouterLink, RouterLinkActive, IconComponent, HlmSheetImports],
  templateUrl: './mobile-navigation.html',
  styleUrl: './mobile-navigation.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileNavigationComponent {
  readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  readonly items = input.required<readonly { path: string; icon: string }[]>();
  readonly usuario = input<{ name: string; email: string; initials: string; photoUrl?: string } | null>(null);
  readonly puedeInstalar = input(false);
  readonly verTutorial = output<void>();
  readonly instalar = output<void>();
  readonly reportarProblema = output<void>();
  readonly cerrarSesion = output<void>();
  readonly composicion = computed(() => composicionBarraMovil(this.items()));
  readonly accesos = computed(() => this.composicion().accesos);
  readonly resto = computed(() => this.composicion().resto);
  readonly masAbierto = signal(false);
  readonly masActivo = computed(() => {
    const ruta = this.router.url.split(/[?#]/)[0];
    return this.resto().some((seccion) => ruta === `/${seccion.path}`);
  });

  etiqueta(path: string): string {
    const corta = this.i18n.t('nav.short.' + path);
    return corta === 'nav.short.' + path ? this.i18n.t('nav.' + path) : corta;
  }

  abrirMas(): void {
    this.masAbierto.set(true);
  }

  cerrarMas(): void {
    this.masAbierto.set(false);
  }

  accion(salida: { emit: () => void }): void {
    this.cerrarMas();
    salida.emit();
  }

  alCambiarEstado(estado: 'open' | 'closed'): void {
    this.masAbierto.set(estado === 'open');
  }
}
