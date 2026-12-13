import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leer = (ruta: string) => readFileSync(join(process.cwd(), 'src', 'app', 'features', 'planning', ruta), 'utf8');

describe('diseño de planificación', () => {
  const plantilla = leer('partes/metricas-del-simulador.html');

  it('el panel de parámetros se apila bajo 1024 px y no tiene scroll propio', () => {
    expect(leer('dispositivos/planning-movil.ts')).toContain('fin-hoja');
    expect(plantilla).not.toContain('overflow-y-auto');
    expect(plantilla).not.toContain('max-h-');
    expect(leer('partes/parametros-del-simulador.html')).not.toContain('max-height');
  });

  it('los chips de escenarios guardados usan rounded-md', () => {
    expect(plantilla).not.toContain('rounded-full');
    expect(plantilla).not.toContain('rounded-2xl');
  });

  it('las métricas permiten dos líneas en la etiqueta', () => {
    expect(plantilla).toContain('line-clamp-2 text-xs text-muted-foreground">{{ metrica.label }}');
  });

  it('las pestañas no llevan subrayado ni borde inferior', () => {
    expect(leer('partes/selector-de-objetivo.ts')).not.toContain('variant="line"');
    expect(plantilla).not.toContain('border-b border-border');
  });

  it('el flujo mensual es una sección plana con borde superior', () => {
    const flujo = leer('partes/flujo-del-plan.html');
    expect(flujo).toContain('border-t border-border');
    expect(flujo).not.toContain('bg-accent');
  });

  it.each([
    'partes/parametros-del-simulador.html',
    'partes/deudas-del-plan.html',
    'partes/eventos-del-plan.html',
    'partes/flujo-del-plan.html',
  ])('los botones de %s miden 44 px en móvil', (archivo) => {
    const botones = leer(archivo).match(/<button[^>]*hlmBtn[^>]*>/gs) ?? [];
    for (const boton of botones)
      expect(boton.includes('max-[599.98px]:min-h-11') || boton.includes('max-[599.98px]:h-11')).toBe(true);
  });
});
