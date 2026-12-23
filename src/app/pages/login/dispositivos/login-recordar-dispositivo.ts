import { Component, inject } from '@angular/core';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { ACCESO_DE_LOGIN } from './login.token';

@Component({
  selector: 'app-login-recordar-dispositivo',
  imports: [HlmCheckbox],
  template: `
    @if (l.puedeRecordarDispositivo()) {
      <label for="login-recordar-dispositivo" class="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <hlm-checkbox
          inputId="login-recordar-dispositivo"
          [checked]="l.recordarDispositivo()"
          [disabled]="l.signingIn()"
          (checkedChange)="l.recordarDispositivo.set($event)"
          [aria-label]="l.i18n.t('login.rememberDevice')"
          aria-describedby="login-recordar-dispositivo-ayuda"
        />
        <span class="grid min-w-0">
          <span class="font-medium">{{ l.i18n.t('login.rememberDevice') }}</span>
          <small id="login-recordar-dispositivo-ayuda" class="text-xs text-muted-foreground">{{
            l.i18n.t('login.rememberDeviceHelp')
          }}</small>
        </span>
      </label>
    }
  `,
})
export class LoginRecordarDispositivoComponent {
  protected readonly l = inject(ACCESO_DE_LOGIN);
}
