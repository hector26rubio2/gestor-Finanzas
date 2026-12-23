import { NgTemplateOutlet } from '@angular/common';
import { Component, forwardRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { IconComponent } from '@ui/icon';
import { LogoComponent } from '@ui/logo';
import { UiSelectComponent } from '@ui/select';
import { HojaDeOpcionesComponent } from './hoja-de-opciones';
import { ACCESO_DE_LOGIN } from './dispositivos/login.token';
import { LoginTabletaComponent } from './dispositivos/login-tableta';
import { LoginRecordarDispositivoComponent } from './dispositivos/login-recordar-dispositivo';
import { LoginFachada } from './login.fachada';

@Component({
  imports: [
    NgTemplateOutlet,
    FormsModule,
    HlmButton,
    HlmInput,
    HlmLabel,
    HojaDeOpcionesComponent,
    IconComponent,
    LoginTabletaComponent,
    LoginRecordarDispositivoComponent,
    LogoComponent,
    UiSelectComponent,
  ],
  providers: [LoginFachada, { provide: ACCESO_DE_LOGIN, useExisting: forwardRef(() => LoginFachada) }],
  templateUrl: './login.html',
})
export class LoginComponent {
  readonly f = inject(LoginFachada);
}
