import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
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
  readonly espacioActivo = input('');
  readonly puedeCrear = input(false);
  readonly actualizando = input(false);
  readonly nuevoMovimiento = output<void>();
  readonly actualizar = output<void>();
  readonly verTutorial = output<void>();
  readonly instalar = output<void>();
  readonly reportarProblema = output<void>();
  readonly cerrarSesion = output<void>();
  readonly composicion = computed(() => composicionBarraMovil(this.items()));
  readonly accesos = computed(() => this.composicion().accesos);
  readonly antesDelBoton = computed(() => this.accesos().slice(0, 2));
  readonly despuesDelBoton = computed(() => this.accesos().slice(2));
  readonly resto = computed(() => this.composicion().resto);
  readonly masAbierto = signal(false);
  private readonly rutaActual = toSignal(
    this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly masActivo = computed(() => {
    const ruta = this.rutaActual().split(/[?#]/)[0];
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
