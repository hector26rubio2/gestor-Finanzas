import { notifier } from './notifier';

const descarga = vi.hoisted(() => ({ sinRed: true }));

vi.mock('@spartan-ng/brain/sonner', () => ({
  get toast() {
    if (descarga.sinRed) throw new TypeError('Failed to fetch dynamically imported module');
    return 'avisos';
  },
}));

describe('notifier', () => {
  it('vuelve a intentar la descarga si la primera falló sin red', async () => {
    await expect(notifier()).rejects.toThrow('Failed to fetch');
    descarga.sinRed = false;
    await expect(notifier()).resolves.toBe('avisos');
  });
});
