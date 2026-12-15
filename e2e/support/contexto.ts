import type { BrowserContext } from '@playwright/test';
import { apiUrl } from './entorno';

export async function prepararContexto(contexto: BrowserContext): Promise<void> {
  if (process.env.UI_TEST_OFFLINE_FONTS === '1') {
    await contexto.route('https://fonts.googleapis.com/**', (ruta) =>
      ruta.fulfill({ contentType: 'text/css', body: '' }),
    );
  }
  await contexto.addInitScript(() => {
    try {
      if (localStorage.getItem('finanzas.tutorial.al-entrar') === null)
        localStorage.setItem('finanzas.tutorial.al-entrar', 'false');
    } catch {
      return;
    }
  });
  await contexto.route('**/config.js', (ruta) =>
    ruta.fulfill({
      contentType: 'application/javascript',
      body: `window.__FINANZAS_CONFIG__ = { apiBaseUrl: '${apiUrl}' };`,
    }),
  );
}
