import { inject, Injectable } from '@angular/core';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from './api-routes';

export interface ApiUser {
  id: string;
  displayName: string;
  email: string;
  isActive: boolean;
  pictureUrl?: string | null;
}

export interface ApiOrganization {
  id: string;
  name: string;
  slug: string;
  baseCurrency: string;
  isActive: boolean;
  createdAt: string;
}

export interface ApiInvitation {
  organizationId: string;
  organizationName: string;
  roleName: string;
}

export interface ApiAuthMethods {
  google: boolean;
  password: boolean;
  rememberDevice?: boolean;
}

export interface ApiSession {
  user: ApiUser;
  organization: ApiOrganization;
  capabilities: readonly number[];
  organizations: readonly ApiOrganization[];
  expiresAt: string;
  isSuperAdmin?: boolean;
  permissions?: readonly string[];
  sessionInstance?: string | null;
  loginAttempt?: string | null;
}

export interface ApiCurrency {
  code: string;
  minorUnits: number;
  isBase: boolean;
}

@Injectable({ providedIn: 'root' })
export class SessionApi {
  private readonly transport = inject(API_TRANSPORT);

  session() {
    return this.transport.request<ApiSession>({ method: 'GET', path: API_ROUTES.session });
  }

  switchOrganization(organizationId: string) {
    return this.transport.request<ApiSession>({
      method: 'PUT',
      path: API_ROUTES.sessionOrganization,
      body: { organizationId },
    });
  }

  pendingInvitations() {
    return this.transport.request<readonly ApiInvitation[]>({ method: 'GET', path: API_ROUTES.sessionInvitations });
  }

  acceptInvitation(organizationId: string) {
    return this.transport.request<ApiSession>({
      method: 'POST',
      path: `${API_ROUTES.sessionInvitations}/${organizationId}/accept`,
    });
  }

  rejectInvitation(organizationId: string) {
    return this.transport.request<void>({
      method: 'POST',
      path: `${API_ROUTES.sessionInvitations}/${organizationId}/reject`,
    });
  }

  currencies() {
    return this.transport.request<readonly ApiCurrency[]>({ method: 'GET', path: API_ROUTES.currencies });
  }

  csrf() {
    return this.transport.request<{ token: string }>({ method: 'GET', path: API_ROUTES.csrf });
  }

  logout(sessionInstance?: string) {
    return this.transport.request<void>({
      method: 'POST',
      path: API_ROUTES.logout,
      ...(sessionInstance ? { headers: { 'X-Finanzas-Session-Instance': sessionInstance } } : {}),
    });
  }

  authMethods() {
    return this.transport.request<ApiAuthMethods>({ method: 'GET', path: API_ROUTES.authMethods });
  }

  loginWithPassword(userName: string, password: string, loginAttempt?: string, rememberDevice = false) {
    return this.transport.request<void>({
      method: 'POST',
      path: API_ROUTES.passwordLogin,
      body: {
        userName,
        password,
        ...(loginAttempt ? { loginAttempt } : {}),
        ...(rememberDevice ? { rememberDevice } : {}),
      },
    });
  }
}
