import { describe, expect, it } from 'vitest';
import en from '@core/i18n/en';
import es from '@core/i18n/es';
import fr from '@core/i18n/fr';
import pt from '@core/i18n/pt';
import type { I18nService } from '@core/i18n';
import type { ApiNotification } from '@core/api/api-client';
import { notificationTitle } from '@core/modelo/mappers/notifications.mapper';
import { ICONO_POR_TIPO } from './notifications.fachada';

const aviso = (kind: string): ApiNotification => ({
  id: 'n1',
  kind,
  title: 'Texto de la API',
  payloadJson: '{}',
  readAt: null,
  createdAt: '2026-01-01',
});

describe('avisos de permisos', () => {
  it('el título se traduce por clave en los cuatro idiomas', () => {
    const catalogos: Record<string, Record<string, string>> = { es, en, fr, pt };
    for (const [idioma, catalogo] of Object.entries(catalogos)) {
      const i18n = { t: (clave: string) => catalogo[clave] ?? clave } as unknown as I18nService;
      const titulo = notificationTitle(i18n, aviso('permissions.updated'));
      expect(titulo, idioma).not.toBe('Texto de la API');
      expect(titulo, idioma).toBeTruthy();
    }
  });

  it('los avisos de permisos y de roles comparten el icono de escudo', () => {
    expect(ICONO_POR_TIPO['permissions.updated']).toBe('shield');
    expect(ICONO_POR_TIPO['roles.updated']).toBe('shield');
  });
});
