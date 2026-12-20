import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { abrir, CifradoService, esSobre, sellar } from './cifrado';

const nuevaLlave = () => crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);

describe('sobre cifrado', () => {
  it('sella y abre el mismo JSON con la misma llave', async () => {
    const llave = await nuevaLlave();
    const sobre = await sellar(llave, JSON.stringify({ monto: '1500.00', moneda: 'COP' }));

    expect(esSobre(sobre)).toBe(true);
    expect(sobre.datos).not.toContain('1500');
    expect(await abrir(llave, sobre)).toEqual({ monto: '1500.00', moneda: 'COP' });
  });

  it('devuelve el archivo JSON exacto sin redondear números ni volver a serializarlo', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test' } },
      ],
    });
    const cifrado = TestBed.inject(CifradoService);
    const llave = await nuevaLlave();
    const original = '{ "monto": 1234567890123456789.01, "descripción": "cuota" }\n';
    const sobre = await sellar(llave, original);
    const archivo = await cifrado.abrirArchivoJson(sobre, llave);
    expect(archivo.type).toBe('application/json');
    const texto = await new Promise((resolver, rechazar) => {
      const lector = new FileReader();
      lector.onload = () => resolver(lector.result);
      lector.onerror = rechazar;
      lector.readAsText(archivo);
    });
    expect(texto).toBe(original);
  });

  it('otra llave no abre el sobre', async () => {
    const sobre = await sellar(await nuevaLlave(), '{"secreto":true}');

    await expect(abrir(await nuevaLlave(), sobre)).rejects.toBeDefined();
  });
});
