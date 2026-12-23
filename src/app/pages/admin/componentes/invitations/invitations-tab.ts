import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { AdministrationApi } from '@core/api';
import { I18nService } from '@core/i18n';
import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { AppStore } from '@core/state';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';

@Component({
  selector: 'app-admin-invitations-tab',
  imports: [FormsModule, HlmButton, HlmInput, FieldComponent, UiSelectComponent],
  host: { class: 'block min-w-0 overflow-y-auto overscroll-contain' },
  template: `
    <section class="grid gap-4 rounded-card border border-border bg-card p-4" data-slot="admin-invitations">
      <h2 class="text-base font-semibold">{{ i18n.t('preferences.invite.submitButton') }}</h2>
      @if (cargando()) {
        <p role="status" class="text-sm text-muted-foreground">{{ i18n.t('skeleton.loading') }}</p>
      }
      <form class="grid max-w-4xl items-end gap-3 sm:grid-cols-2 lg:grid-cols-3" (ngSubmit)="invitar()">
        <fin-field [label]="i18n.t('preferences.invite.emailLabel')">
          <input hlmInput name="email" type="email" [(ngModel)]="correo" [disabled]="guardando()" required />
        </fin-field>
        <fin-field [label]="i18n.t('preferences.invite.nameLabel')">
          <input hlmInput name="nombre" [(ngModel)]="nombre" [disabled]="guardando()" />
        </fin-field>
        <fin-field [label]="i18n.t('preferences.invite.roleLabel')">
          <fin-select
            name="rol"
            [(ngModel)]="rol"
            [options]="opciones()"
            [disabled]="guardando() || cargando()"
            [ariaLabel]="i18n.t('preferences.invite.roleAriaLabel')"
          />
        </fin-field>
        <button hlmBtn type="submit" [disabled]="guardando() || cargando() || !correo.trim() || !rol">
          {{ i18n.t('preferences.invite.submitButton') }}
        </button>
      </form>
      @if (error()) {
        <p role="alert" class="text-sm text-destructive">{{ error() }}</p>
      }
      @if (resultado()) {
        <p role="status" class="text-sm">{{ resultado() }}</p>
      }
    </section>
  `,
})
export class InvitationsTabComponent {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(AdministrationApi);
  private readonly app = inject(AppStore);
  private readonly alcance = inject(AlcanceAdministrativo);
  private readonly roles = signal<readonly { id: string; name: string }[]>([]);
  protected readonly opciones = computed(() => this.roles().map((r) => ({ value: r.id, label: r.name })));
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly resultado = signal('');
  protected correo = '';
  protected nombre = '';
  protected rol = '';
  private version = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => ++this.version);
    effect(() => {
      const organizacion = this.app.organization()?.id;
      const permitido = this.alcance.puedeInvitar();
      untracked(() => {
        this.correo = this.nombre = this.rol = '';
        this.roles.set([]);
        this.error.set('');
        this.resultado.set('');
        this.guardando.set(false);
        this.cargando.set(false);
        const version = ++this.version;
        if (organizacion && permitido) void this.cargar(version);
      });
    });
  }

  private async cargar(version: number): Promise<void> {
    this.cargando.set(true);
    try {
      const roles = await firstValueFrom(this.api.invitableOrganizationRoles());
      if (version === this.version) this.roles.set(roles);
    } catch {
      if (version === this.version) this.error.set(this.i18n.t('admin.toast.loadFailed'));
    } finally {
      if (version === this.version) this.cargando.set(false);
    }
  }

  protected async invitar(): Promise<void> {
    if (
      !this.alcance.puedeInvitar() ||
      this.guardando() ||
      this.cargando() ||
      !this.correo.trim() ||
      !this.roles().some((r) => r.id === this.rol)
    )
      return;
    const version = this.version;
    this.guardando.set(true);
    this.error.set('');
    this.resultado.set('');
    try {
      const invitado = await firstValueFrom(
        this.api.inviteFromOrganizationConsole({
          email: this.correo.trim(),
          displayName: this.nombre.trim() || undefined,
          roleIds: [this.rol],
        }),
      );
      if (version !== this.version) return;
      this.correo = this.nombre = this.rol = '';
      this.resultado.set(this.i18n.t('preferences.invite.successToast', { email: invitado.email }));
    } catch (error) {
      if (version === this.version)
        this.error.set(error instanceof Error ? error.message : this.i18n.t('preferences.invite.error'));
    } finally {
      if (version === this.version) this.guardando.set(false);
    }
  }
}
