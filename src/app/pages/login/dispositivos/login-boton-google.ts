import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ACCESO_DE_LOGIN } from './login.token';

@Component({
  selector: 'app-login-boton-google',
  imports: [HlmButton],
  host: { class: 'contents' },
  templateUrl: './login-boton-google.html',
})
export class LoginBotonGoogleComponent {
  protected readonly l = inject(ACCESO_DE_LOGIN);
}
