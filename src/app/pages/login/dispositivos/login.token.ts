import { InjectionToken } from '@angular/core';
import type { LoginFachada } from '../login.fachada';

export const ACCESO_DE_LOGIN = new InjectionToken<LoginFachada>('ACCESO_DE_LOGIN');
