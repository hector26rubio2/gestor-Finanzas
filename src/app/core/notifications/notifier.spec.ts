import { descargaUnica } from './notifier';

describe('descargaUnica', () => {
  it('descarga una sola vez aunque se pida varias', async () => {
    const descargar = vi.fn().mockResolvedValue('avisos');
    const pedir = descargaUnica(descargar);

    await expect(Promise.all([pedir(), pedir()])).resolves.toEqual(['avisos', 'avisos']);
    expect(descargar).toHaveBeenCalledTimes(1);
  });

  it('vuelve a intentar la descarga si la primera falló sin red', async () => {
    const descargar = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue('avisos');
    const pedir = descargaUnica(descargar);

    await expect(pedir()).rejects.toThrow('Failed to fetch');
    await expect(pedir()).resolves.toBe('avisos');
  });
});
