import { Component, ElementRef, computed, effect, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../../admin.fachada';
import { BarraDeUsuariosComponent } from '../barra-de-usuarios/barra-de-usuarios';
import { FichaUsuarioComponent } from '../ficha-usuario/ficha-usuario';
import { TablaDeUsuariosComponent } from '../tabla-de-usuarios/tabla-de-usuarios';

@Component({
  selector: 'app-admin-usuarios-ultra',
  imports: [
    AvatarInicialesComponent,
    BarraDeUsuariosComponent,
    FichaUsuarioComponent,
    HlmButton,
    IconComponent,
    TablaDeUsuariosComponent,
  ],
  host: {
    class: 'grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]',
    '[class]':
      "!compacto() ? 'grid-cols-[minmax(0,1.35fr)_minmax(26rem,1fr)] gap-3.5' : fachada.usuario() ? 'grid-cols-[minmax(0,1.55fr)_minmax(19rem,1fr)] gap-3.5' : 'grid-cols-1'",
    'data-slot': 'consola-ultra-de-usuarios',
  },
  template: `
    <section class="flex min-h-0 min-w-0 flex-col gap-3 rounded-card bg-card p-4 shadow-card">
      <header class="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-bold">{{ i18n.t('admin.users.title') }}</h2>
        @if (puedeInvitar()) {
          <button
            hlmBtn
            type="button"
            class="min-h-11 rounded-xl px-4 font-semibold"
            data-slot="ir-a-invitar"
            (click)="fachada.abrirSeccion('invitations')"
          >
            <fin-icon name="plus" /> {{ i18n.t('preferences.invite.submitButton') }}
          </button>
        }
      </header>
      <app-barra-de-usuarios class="shrink-0" />
      <app-tabla-de-usuarios [conOrganizacion]="false" [conActividad]="!compacto() || !fachada.usuario()" />
    </section>
    @if (!compacto() || fachada.usuario()) {
      <aside class="flex min-h-0 min-w-0 flex-col rounded-card bg-card shadow-card" data-slot="detalle-de-usuario">
        @if (fachada.usuario(); as usuario) {
          <header class="flex shrink-0 items-center gap-3 px-5 pt-4 pb-2">
            <fin-avatar [nombre]="usuario.displayName" tamano="md" />
            <div class="min-w-0 flex-1">
              <p class="text-xs text-muted-foreground">{{ i18n.t('admin.ficha.title') }}</p>
              <h2 class="text-base font-bold [overflow-wrap:anywhere]">{{ usuario.displayName }}</h2>
            </div>
            @if (compacto()) {
              <button
                hlmBtn
                type="button"
                variant="secondary"
                size="icon"
                class="size-11 shrink-0 rounded-full"
                [attr.aria-label]="i18n.t('overlay.close')"
                (click)="cerrarFicha()"
              >
                <fin-icon name="close" />
              </button>
            }
          </header>
          <section class="flex min-h-0 min-w-0 flex-1 flex-col" data-slot="ficha-del-usuario">
            <app-ficha-usuario
              class="min-h-0 flex-1"
              [usuario]="usuario"
              [ultrawide]="true"
              [actividad]="listaDeActividad"
            />
          </section>
        } @else {
          <section
            class="grid h-full content-center justify-items-center gap-2 p-6 text-center"
            data-slot="ficha-del-usuario"
          >
            <fin-icon name="users" class="text-muted-foreground [--icon-size:24px]" />
            <h2 class="text-base font-semibold">{{ i18n.t('admin.ficha.title') }}</h2>
            <p class="text-sm text-muted-foreground">{{ i18n.t('admin.ficha.selectHint') }}</p>
          </section>
        }
      </aside>
    }
    <ng-template #listaDeActividad>
      <section class="flex min-h-0 flex-1 flex-col" data-slot="actividad-del-usuario">
        <h3 class="shrink-0 text-sm font-semibold">{{ i18n.t('admin.ficha.activity') }}</h3>
        <ul
          data-slot="lista-actividad-del-usuario"
          tabindex="0"
          [attr.aria-label]="i18n.t('admin.ficha.activity')"
          class="mt-2 min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          @for (evento of fachada.actividad(); track evento.id) {
            <li class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
              <span class="min-w-0 [overflow-wrap:anywhere]">{{ evento.action }} · {{ evento.entityType }}</span>
              <time class="text-xs text-muted-foreground" [attr.datetime]="evento.createdAt">
                {{ fachada.labels.dateTime(evento.createdAt) }}
              </time>
            </li>
          } @empty {
            <li class="text-xs text-muted-foreground">{{ i18n.t('admin.ficha.noActivity') }}</li>
          }
        </ul>
      </section>
    </ng-template>
  `,
})
export class UsuariosUltraComponent {
  readonly compacto = input(false);
  protected readonly fachada = inject(AdminFachada);
  protected readonly puedeInvitar = computed(() =>
    this.fachada.secciones().some((seccion) => seccion.id === 'invitations'),
  );
  protected readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  constructor() {
    effect(() => void this.fachada.cargarActividad(this.fachada.usuarioId()));
  }

  protected cerrarFicha(): void {
    const host = this.host.nativeElement;
    const origen =
      host.querySelector<HTMLButtonElement>('[data-slot=tabla-de-usuarios] button[aria-pressed=true]') ??
      host.querySelector<HTMLInputElement>('[data-slot=barra-de-usuarios] input');
    origen?.focus({ preventScroll: true });
    this.fachada.elegirUsuario(null);
  }
}
