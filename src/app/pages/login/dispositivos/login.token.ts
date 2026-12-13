import { InjectionToken } from '@angular/core';
import type { LoginComponent } from '../login';

export const ACCESO_DE_LOGIN = new InjectionToken<LoginComponent>('ACCESO_DE_LOGIN');
