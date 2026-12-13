import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { IconComponent } from '@ui/icon';
import { LogoComponent } from '@ui/logo';
import { Pantalla } from '@ui/pantalla';
import { UiSelectComponent } from '@ui/select';
import { ACCESO_DE_LOGIN } from './login.token';

const BARRAS_DE_MARCA = [30, 52, 40, 80, 67, 100];

@Component({
  selector: 'app-login-tableta',
  imports: [
    FormsModule,
    HlmButton,
    HlmInput,
    HlmLabel,
    IconComponent,
    LogoComponent,
    NgTemplateOutlet,
    UiSelectComponent,
  ],
  host: { class: 'block', 'data-slot': 'login-tableta' },
  template: `
    <main
      class="min-h-dvh bg-background"
      [class]="horizontal() ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,28rem)]' : 'grid place-items-center p-8'"
      [attr.data-orientacion]="orientacion()"
    >
      @if (horizontal()) {
        <section
          class="relative flex flex-col justify-between overflow-hidden bg-hero px-12 py-12"
          data-slot="marca-de-login"
        >
          <b class="flex items-center gap-2 text-xl text-white"><fin-logo class="text-2xl" /> Finanzas</b>
          <div class="grid max-w-xl gap-4">
            <h2 class="font-display text-5xl leading-none font-semibold tracking-tight text-white">
              {{ l.i18n.t('login.title') }}
            </h2>
            <p class="text-lg leading-relaxed text-white/90">{{ l.i18n.t('login.subtitle') }}</p>
            <div class="mt-6 flex h-40 items-end gap-3" aria-hidden="true">
              @for (alto of barras; track $index) {
                <i
                  class="block w-9 rounded-t-md"
                  [class]="$index % 2 ? 'bg-white' : 'bg-white/50'"
                  [style.height.%]="alto"
                ></i>
              }
            </div>
          </div>
          <small class="text-sm text-white/90">{{ l.i18n.t('login.localAccessShort') }}</small>
        </section>
        <section class="grid place-items-center p-10" data-slot="formulario-de-login">
          <div class="w-full max-w-md"><ng-container [ngTemplateOutlet]="acceso" /></div>
        </section>
      } @else {
        <section
          class="grid w-full max-w-[34rem] gap-6 rounded-card bg-card p-10 shadow-card"
          data-slot="formulario-de-login"
        >
          <header class="grid gap-3">
            <b class="flex items-center gap-2 text-xl text-primary"><fin-logo class="text-2xl" /> Finanzas</b>
            <p class="text-base leading-relaxed text-muted-foreground">{{ l.i18n.t('login.subtitle') }}</p>
          </header>
          <ng-container [ngTemplateOutlet]="acceso" />
        </section>
      }
    </main>
    <ng-template #acceso>
      <div class="grid gap-5">
        <header class="grid gap-1">
          <h1 class="text-3xl font-bold">{{ l.i18n.t('login.welcome') }}</h1>
          @if (l.store.remoteState() === 'loading') {
            <p class="text-base text-muted-foreground" role="status">{{ l.i18n.t('login.connecting') }}</p>
          } @else if (l.store.remoteState() === 'anonymous') {
            <p class="text-base text-muted-foreground">
              {{ l.i18n.t(l.showPassword() ? 'login.signInToContinueAny' : 'login.signInToContinue') }}
            </p>
          } @else {
            <p class="text-base text-destructive" role="alert">{{ l.store.remoteError() }}</p>
          }
        </header>
        @if (l.store.remoteState() !== 'loading') {
          @if (l.showPassword()) {
            <form class="grid gap-4" (ngSubmit)="l.loginWithPassword()">
              <label hlmLabel class="grid gap-1.5 text-sm font-medium"
                >{{ l.i18n.t('login.password.user')
                }}<input
                  hlmInput
                  class="h-12"
                  name="userName"
                  autocomplete="username"
                  autocapitalize="none"
                  spellcheck="false"
                  [placeholder]="l.i18n.t('login.password.userPlaceholder')"
                  [(ngModel)]="l.userName"
                  [disabled]="l.signingIn()"
                  required
              /></label>
              <label hlmLabel class="grid gap-1.5 text-sm font-medium"
                >{{ l.i18n.t('login.password.password')
                }}<span class="relative block"
                  ><input
                    hlmInput
                    class="h-12 w-full pe-12"
                    name="password"
                    autocomplete="current-password"
                    [type]="l.verPassword() ? 'text' : 'password'"
                    [placeholder]="l.i18n.t('login.password.passwordPlaceholder')"
                    [(ngModel)]="l.password"
                    [disabled]="l.signingIn()"
                    required /><button
                    type="button"
                    class="absolute end-0 top-0 grid size-12 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    [attr.aria-pressed]="l.verPassword()"
                    [attr.aria-label]="l.i18n.t('login.password.toggle')"
                    (click)="l.verPassword.set(!l.verPassword())"
                  >
                    <fin-icon [name]="l.verPassword() ? 'eyeOff' : 'eye'" /></button
                ></span>
              </label>
              @if (l.passwordError()) {
                <p class="text-sm text-destructive" role="alert">{{ l.passwordError() }}</p>
              }
              <button hlmBtn type="submit" class="h-12 w-full text-base" [disabled]="l.signingIn()">
                {{ l.signingIn() ? l.i18n.t('login.password.signingIn') : l.i18n.t('login.password.submit') }}
              </button>
            </form>
          }
          @if (l.showGoogle()) {
            @if (l.showPassword()) {
              <p class="flex items-center gap-3 text-sm text-muted-foreground">
                <span class="h-px flex-1 bg-border"></span>{{ l.i18n.t('login.divider.or')
                }}<span class="h-px flex-1 bg-border"></span>
              </p>
            }
            <a
              hlmBtn
              [variant]="l.showPassword() ? 'outline' : 'default'"
              class="api-login h-12 w-full text-base"
              [href]="l.googleLoginUrl()"
              ><svg viewBox="0 0 48 48" class="mr-2.5 size-5" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                /></svg
              >{{ l.i18n.t('login.google') }}</a
            >
          }
          @if (l.store.remoteState() === 'error') {
            <button hlmBtn variant="outline" class="h-12 w-full" (click)="l.retry()">
              <fin-icon name="undo" /> {{ l.i18n.t('login.retry') }}
            </button>
          }
        }
        <div class="grid grid-cols-2 gap-3 border-t border-border pt-5" data-slot="idioma-y-tema">
          <label hlmLabel class="grid gap-1.5 text-sm text-muted-foreground"
            >{{ l.i18n.t('login.language')
            }}<fin-select
              [options]="l.languages"
              [(ngModel)]="l.selectedLocale"
              (ngModelChange)="l.locale($event)"
              [ariaLabel]="l.i18n.t('login.language')"
          /></label>
          <label hlmLabel class="grid gap-1.5 text-sm text-muted-foreground"
            >{{ l.i18n.t('login.theme')
            }}<fin-select
              [options]="l.temasMovil()"
              [(ngModel)]="l.selectedTheme"
              (ngModelChange)="l.theme($event)"
              [ariaLabel]="l.i18n.t('login.theme')"
          /></label>
        </div>
        <small class="text-center text-sm text-muted-foreground">{{ l.i18n.t('login.localAccessNote') }}</small>
      </div>
    </ng-template>
  `,
})
export class LoginTabletaComponent {
  protected readonly l = inject(ACCESO_DE_LOGIN);
  private readonly pantalla = inject(Pantalla);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly barras = BARRAS_DE_MARCA;
}
