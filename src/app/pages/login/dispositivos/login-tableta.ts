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
import { LoginBotonGoogleComponent } from './login-boton-google';
import { LoginRecordarDispositivoComponent } from './login-recordar-dispositivo';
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
    LoginBotonGoogleComponent,
    LoginRecordarDispositivoComponent,
    NgTemplateOutlet,
    UiSelectComponent,
  ],
  host: { class: 'block', 'data-slot': 'login-tableta' },
  templateUrl: './login-tableta.html',
})
export class LoginTabletaComponent {
  protected readonly l = inject(ACCESO_DE_LOGIN);
  private readonly pantalla = inject(Pantalla);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly barras = BARRAS_DE_MARCA;
}
