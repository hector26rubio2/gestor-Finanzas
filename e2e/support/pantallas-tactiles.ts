import type { Page } from '@playwright/test';
import { expect } from './fixtures';
import { dialogo, ir } from './ui';

export interface Pantalla {
  nombre: string;
  abrir: (page: Page) => Promise<void>;
}

const quieta = async (page: Page) => {
  await expect(page.locator('hlm-spinner, .animate-spin')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
};

const ruta = (nombre: string): Pantalla => ({
  nombre,
  abrir: async (page) => {
    await ir(page, nombre);
    await quieta(page);
  },
});

const rutas = [
  'dashboard',
  'dashboard?vista=tablero',
  'movements',
  'calendar',
  'calendar?vista=day',
  'calendar?vista=month',
  'calendar?vista=week',
  'calendar?vista=year',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'planning?tab=purchase',
  'planning?tab=vacation',
  'planning?tab=investment',
  'reports',
  'notifications',
  'settings?section=appearance',
  'settings?section=studio',
  'settings?section=organization',
  'settings?section=categories',
  'settings?section=budgets',
  'settings?section=data',
  'settings?section=privacy',
  'settings?section=tutorial',
  'admin?tab=summary',
  'admin?tab=users',
  'admin?tab=roles',
  'admin?tab=organizations',
  'admin?tab=flags',
  'admin?tab=audit',
  'admin?tab=errors',
];

export const pantallas: Pantalla[] = [
  ...rutas.map(ruta),
  {
    nombre: 'tablero en modo personalizar',
    abrir: async (page) => {
      await ir(page, 'dashboard?vista=tablero');
      await quieta(page);
      await page.locator('[data-tour=dashboard-personalizar]').first().click();
      await quieta(page);
    },
  },
  {
    nombre: 'paleta de comandos',
    abrir: async (page) => {
      await ir(page, 'movements');
      await quieta(page);
      await page.keyboard.press('Control+k');
      await expect(dialogo(page).locator('input').first()).toBeFocused();
      await page.waitForTimeout(400);
    },
  },
  {
    nombre: 'formulario de gasto',
    abrir: async (page) => {
      await ir(page, 'movements');
      await quieta(page);
      await page.keyboard.press('Control+k');
      await dialogo(page).locator('input').first().fill('nuevo gasto');
      await page.keyboard.press('Enter');
      await expect(page.locator('input[name=amount]')).toBeVisible();
      await page.waitForTimeout(500);
    },
  },
];
